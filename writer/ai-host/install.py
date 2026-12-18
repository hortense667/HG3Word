"""HG3ワードのAI機能を段階ごとに設定する（setup.cmd / setup.command から実行する）。

エディターとしては、このセットアップなしですべて使える。AIは使いたくなったら段階を追って足す。
  ステップ1　クラウドのAI（GPT・Gemini）：APIキーを入れる
  ステップ2　AI対応のPC：このPCの Ollama を使う
  ステップ3　AIサーバー：Ollama や Open WebUI を動かしている別の機械を使う
毎回、ブラウザーへの登録を確かめ、今の段階を調べて、足りないものと次のステップを案内する。
次の段階の用意ができたら、もう一度実行すればよい。前回の答えは設定ファイルに残り、Enter だけでそのまま使える。"""
import getpass
import glob
import json
import os
from pathlib import Path
import re
import runpy
import shlex
import shutil
import subprocess
import sys
import tempfile
import urllib.error
import urllib.parse
import urllib.request

HOST = "jp.ascii.writer_ai"
HERE = Path(__file__).resolve().parent
WRITER = HERE.parent
LOCAL = "http://127.0.0.1:11434"
LOOPBACK = ("127.0.0.1", "localhost", "::1")


def write_file(path, data, mode=0o600):
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as stream:
        temp = Path(stream.name)
    try:
        temp.write_bytes(data)
        temp.chmod(mode)
        temp.replace(path)
    finally:
        if temp.exists():
            temp.unlink()


def ask(prompt, default=""):
    """入力を求める。入力できないとき（Enter だけのときも）は default を返す。"""
    try:
        answer = input("    " + prompt + (" [" + default + "]" if default else "") + ": ").strip()
    except EOFError:
        print()
        answer = ""
    return answer or default


def ask_secret(prompt):
    try:
        return getpass.getpass("    " + prompt + ": ").strip()
    except EOFError:
        print()
        return ""


# ---- 準備：ブラウザーへの登録 ----

def install(browser, extensions):
    if isinstance(extensions, str):
        extensions = [extensions]
    for extension in extensions:
        if not re.fullmatch("[a-p]{32}", extension):
            raise ValueError("拡張機能IDは a～p の32文字です。ブラウザーの拡張機能画面からコピーしてください。")
    if sys.platform == "win32":
        folder = Path(os.environ["LOCALAPPDATA"]) / "HG3Word" / "NativeHost" / browser
        launcher = folder / "launch.cmd"
        def batch_path(path):
            return str(path).replace("%", "%%")
        command = '@echo off\r\nsetlocal DisableDelayedExpansion\r\nchcp 65001 >nul\r\n"%s" -I "%s"\r\n' % (
            batch_path(sys.executable), batch_path(HERE / "host.py"))
        manifest = folder / "host.json"
    elif sys.platform == "darwin":
        support = Path.home() / "Library" / "Application Support"
        folder = support / "HG3Word" / "NativeHost" / browser
        launcher = folder / "launch"
        command = "#!/bin/sh\nexec %s -I %s\n" % (shlex.quote(sys.executable), shlex.quote(str(HERE / "host.py")))
        product = "Google/Chrome" if browser == "Chrome" else "Microsoft Edge"
        manifest = support / product / "NativeMessagingHosts" / (HOST + ".json")
    else:
        raise ValueError("セットアップは Windows または macOS で実行してください。")
    write_file(launcher, command.encode("utf-8"), 0o700)
    config = {"name": HOST, "description": "HG3 Word AI", "path": str(launcher), "type": "stdio",
              "allowed_origins": ["chrome-extension://" + e + "/" for e in extensions]}
    write_file(manifest, json.dumps(config, ensure_ascii=False, indent=2).encode("utf-8"))
    if sys.platform == "win32":
        import winreg
        product = r"Google\Chrome" if browser == "Chrome" else r"Microsoft\Edge"
        key = "Software\\" + product + "\\NativeMessagingHosts\\" + HOST
        with winreg.CreateKey(winreg.HKEY_CURRENT_USER, key) as handle:
            winreg.SetValueEx(handle, "", 0, winreg.REG_SZ, str(manifest))


def user_data(browser):
    if sys.platform == "win32":
        local = Path(os.environ["LOCALAPPDATA"])
        return local / ("Google/Chrome" if browser == "Chrome" else "Microsoft/Edge") / "User Data"
    support = Path.home() / "Library" / "Application Support"
    return support / ("Google/Chrome" if browser == "Chrome" else "Microsoft Edge")


def find_extensions(browser):
    """このフォルダーを「パッケージ化されていない拡張機能」として読み込んだプロフィールの拡張機能ID。"""
    found = set()
    for name in ("Secure Preferences", "Preferences"):
        for path in glob.glob(str(user_data(browser) / "*" / name)):
            try:
                data = json.loads(Path(path).read_text(encoding="utf-8"))
            except (OSError, ValueError):
                continue
            for extension, settings in ((data.get("extensions") or {}).get("settings") or {}).items():
                folder = (settings or {}).get("path") or ""
                try:
                    if folder and Path(folder).resolve() == WRITER:
                        found.add(extension)
                except OSError:
                    pass
    return sorted(found)


def register():
    browsers = [b for b in ("Chrome", "Edge") if find_extensions(b)]
    for browser in browsers:
        install(browser, find_extensions(browser))
    if browsers:
        print("    %s に登録しました" % "・".join(browsers))
        return
    print("    " + str(WRITER) + " を読み込んだブラウザーが見つかりません。")
    print("    先に拡張機能画面でこのフォルダーを読み込むと、次からは自動で見つけます。今は手で登録します。")
    choice = ask("登録先を選んでください　1: Chrome　2: Edge", "1")
    if choice not in ("1", "2"):
        raise ValueError("1 または 2 を入力してください。")
    browser = {"1": "Chrome", "2": "Edge"}[choice]
    extension = ask(browser + " のHG3ワードの拡張機能ID（「校正・書き換え」→「初回の接続設定」に表示）")
    if not extension:
        raise ValueError("拡張機能IDがないので登録できません。")
    install(browser, extension)
    print("    " + browser + " に登録しました")


# ---- 通信 ----

def request(url, path, token=None, body=None, timeout=8):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = "Bearer " + token
    req = urllib.request.Request(url + path, None if body is None else json.dumps(body).encode(), headers)
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    with opener.open(req, timeout=timeout) as response:
        return json.load(response)


def reachable(url, path):
    try:
        request(url, path, timeout=5)
        return True
    except (OSError, ValueError):
        return False


def ollama_models(url):
    """Ollama に入っているモデル名の集合。届かなければ None。"""
    try:
        return {m.get("name", "") for m in request(url, "/api/tags", timeout=5).get("models", [])}
    except (OSError, ValueError):
        return None


def has_model(models, name):
    return name in models or (":" not in name and name + ":latest" in models)


# ---- ステップ1：クラウドのAI（APIキー） ----

KEYS = (("GPT", "OPENAI_API_KEY", ("OPENAI_API_KEY",)),
        ("Gemini", "GEMINI_API_KEY", ("GEMINI_API_KEY", "GOOGLE_API_KEY", "GEMINI_FREE_API_KEY")))


def has_key(name):
    if os.environ.get(name):
        return True
    if sys.platform == "win32":
        import winreg
        try:
            with winreg.OpenKey(winreg.HKEY_CURRENT_USER, "Environment") as handle:
                return bool(winreg.QueryValueEx(handle, name)[0])
        except OSError:
            return False
    if sys.platform == "darwin":
        found = subprocess.run(["/usr/bin/security", "find-generic-password", "-s", "HG3Word." + name],
                               capture_output=True)
        return found.returncode == 0
    return False


def key_works(label, key):
    """APIキーをそのサービスに見せて確かめる。True＝使える、False＝断られた、None＝確かめられなかった。"""
    if label == "GPT":
        req = urllib.request.Request("https://api.openai.com/v1/models", headers={"Authorization": "Bearer " + key})
    else:
        req = urllib.request.Request("https://generativelanguage.googleapis.com/v1beta/models?pageSize=1",
                                     headers={"x-goog-api-key": key})
    try:
        with urllib.request.urlopen(req, timeout=15):
            return True
    except urllib.error.HTTPError as error:
        return False if error.code in (400, 401, 403) else None
    except OSError:
        return None


def save_key(name, key):
    """host.py が読む場所に保存する。Windows はユーザー環境変数、Mac はログインキーチェーン。"""
    if sys.platform == "win32":
        import ctypes
        import winreg
        with winreg.OpenKey(winreg.HKEY_CURRENT_USER, "Environment", 0, winreg.KEY_SET_VALUE) as handle:
            winreg.SetValueEx(handle, name, 0, winreg.REG_SZ, key)
        result = ctypes.c_ulong()
        ctypes.windll.user32.SendMessageTimeoutW(0xFFFF, 0x001A, 0, "Environment", 0x0002, 5000, ctypes.byref(result))
    elif sys.platform == "darwin":
        subprocess.run(["/usr/bin/security", "add-generic-password", "-U", "-a", getpass.getuser(),
                        "-s", "HG3Word." + name, "-w", key], check=True, capture_output=True)


def step_cloud():
    """足りないキーだけを聞く。戻り値は {"GPT": bool, "Gemini": bool}。"""
    state, saved = {}, False
    for label, name, names in KEYS:
        if any(has_key(n) for n in names):
            state[label] = True
            continue
        state[label] = False
        for _ in range(2):
            key = ask_secret(label + " のAPIキー（画面には出ません。使わなければ Enter）")
            if not key:
                break
            works = key_works(label, key)
            if works is False:
                print("    このキーは " + label + " に断られました。もう一度入力するか、Enter で飛ばしてください。")
                continue
            save_key(name, key)
            state[label], saved = True, True
            print("    保存しました" + ("" if works else "（今は確かめられませんでした）"))
            break
    if saved:
        print("    APIキーを使うには、ブラウザーをいったん完全に終了して開き直してください。")
    elif all(state.values()):
        print("    GPT・Gemini とも設定済みです")
    return state


# ---- ステップ2：このPCの Ollama ----

def ollama_installed():
    if shutil.which("ollama"):
        return True
    if sys.platform == "win32":
        return (Path(os.environ.get("LOCALAPPDATA", "")) / "Programs" / "Ollama" / "ollama.exe").exists()
    return Path("/Applications/Ollama.app").exists()


def step_local(config):
    """このPCの Ollama を調べる。戻り値は (使えるか, 足りないときの案内)。"""
    wanted = [config["chat_model"], config["embed_model"]]
    models = ollama_models(LOCAL)
    if models is None:
        if ollama_installed():
            return False, "Ollama を起動してから、もう一度実行してください。"
        return False, ("AI対応のPCなら、Ollama を入れると、ネットがなくても使えます（メモリ16GB以上が目安）。\n"
                       "      " + ("winget install Ollama.Ollama" if sys.platform == "win32" else "https://ollama.com から入れる")
                       + " のあと　" + "　".join("ollama pull " + m for m in wanted) + "（合わせて約6GB）")
    missing = [m for m in wanted if not has_model(models, m)]
    if missing:
        return False, "モデルが足りません：" + "　".join("ollama pull " + m for m in missing)
    return True, ""


# ---- ステップ3：AIサーバー ----

def host_of(config):
    """設定にあるAIサーバーの名前（ホスト名）。なければ空。"""
    for url in [config.get("owui_url") or ""] + list(config.get("hosts") or []):
        host = urllib.parse.urlsplit(url).hostname or ""
        if host and host not in LOOPBACK:
            return host
    return ""


def local_hosts(config):
    return [h for h in config.get("hosts") or [] if urllib.parse.urlsplit(h).hostname in LOOPBACK] or [LOCAL]


def choose_server(config):
    """AIサーバーを聞き、設定を書き換える。"""
    current = host_of(config)
    if current:
        answer = ask("AIサーバーのホスト名（使うのをやめるときは「なし」）", current)
    else:
        answer = ask("Ollama や Open WebUI を動かしている別の機械があれば、そのホスト名（なければ Enter）")
    if answer in ("なし", "-", "none"):
        config["hosts"] = local_hosts(config)
        config.pop("owui_url", None)
        config.pop("server_name", None)
        print("    AIサーバーを使わない設定にしました")
        return
    if not answer:
        return
    host = urllib.parse.urlsplit(answer).hostname if "//" in answer else answer.split("/")[0].split(":")[0]
    if not host or not re.fullmatch(r"[A-Za-z0-9.\-]{1,253}", host):
        raise ValueError("ホスト名を確かめてください：" + answer)
    has_ollama = reachable("http://%s:11434" % host, "/api/version")
    has_owui = reachable("http://%s:3000" % host, "/health")
    if host != current or not config.get("server_name"):
        config["server_name"] = ask("画面に出す呼び名", config.get("server_name") or "AIサーバー")
    if host != current:
        # 新しいサーバーにした。今つながらないときは、両方あるものとして書いておく（電源が切れているだけかもしれない）
        both = not has_ollama and not has_owui
        config["hosts"] = (["http://%s:11434" % host] if has_ollama or both else []) + local_hosts(config)
        if has_owui or both:
            config["owui_url"] = "http://%s:3000" % host
        else:
            config.pop("owui_url", None)
    if not has_ollama and not has_owui:
        print("    今はつながりません。Tailscale などのVPNと、サーバーの電源を確かめてください（設定は保存します）。")


def ensure_token(url, key_file):
    try:
        token = key_file.read_text(encoding="utf-8-sig").strip().strip('"')
        request(url, "/api/v1/auths/", token)
        return True
    except OSError:
        print("    Open WebUI にログインします（使わないときは Enter）。")
    except urllib.error.HTTPError:
        print("    Open WebUI のトークンが切れています。ログインし直します（使わないときは Enter）。")
    for _ in range(3):
        email = ask("メールアドレス")
        if not email:
            return False
        password = ask_secret("パスワード（画面には出ません）")
        try:
            data = request(url, "/api/v1/auths/signin", body={"email": email, "password": password})
        except urllib.error.HTTPError:
            print("    ログインできませんでした。もう一度入力してください。")
            continue
        token = data.get("token") or ""
        if not token:
            raise ValueError("Open WebUI からトークンを受け取れませんでした。")
        write_file(key_file, token.encode("utf-8"), 0o600)
        print("    ログインしました（パスワードは保存していません）")
        return True
    raise ValueError("ログインできませんでした。")


def step_server(config):
    """戻り値は (Ollama が使えるか, ナレッジ・資料と対話が使えるか, 足りないときの案内)。"""
    choose_server(config)
    if not host_of(config):
        return False, False, ""
    remote = [h for h in config["hosts"] if urllib.parse.urlsplit(h).hostname not in LOOPBACK]
    models = ollama_models(remote[0]) if remote else None
    ollama_ok = models is not None and all(has_model(models, m) for m in (config["chat_model"], config["embed_model"]))
    url = (config.get("owui_url") or "").rstrip("/")
    if not url:
        return ollama_ok, False, ""
    if not reachable(url, "/health"):
        return ollama_ok, False, "Open WebUI（" + url + "）につながりません。"
    key_file = Path(os.path.expandvars(config.get("owui_key_file") or str(Path.home() / ".owui_key")))
    if not ensure_token(url, key_file):
        return ollama_ok, False, "Open WebUI にログインすると、ナレッジと資料と対話が使えます。"
    return ollama_ok, True, ""


# ---- 設定ファイル ----

def config_path():
    return Path(os.getenv("LOCALAPPDATA") or Path.home() / "Library" / "Caches") / "HG3Word" / "ollama.json"


def load_config():
    path = config_path()
    try:
        return json.loads(path.read_text(encoding="utf-8-sig"))
    except OSError:
        return {}
    except ValueError:
        raise ValueError(str(path) + " の書き方が正しくありません。直すか消してから、もう一度実行してください。")


def mark(ok):
    return "○" if ok else "－"


def main():
    print("HG3ワードのAI設定")
    print("  エディターとしては、この設定なしですべて使えます。AIは段階を追って足せます。\n")
    print("準備　ブラウザーに登録")
    register()

    config = load_config()
    config.setdefault("hosts", [LOCAL])
    config.setdefault("embed_model", "qwen3-embedding:0.6b")
    config.setdefault("chat_model", "qwen3:8b")

    print("ステップ1　クラウドのAI（GPT・Gemini）")
    cloud = step_cloud()
    print("ステップ2　AI対応のPC（このPCの Ollama）")
    local_ok, local_hint = step_local(config)
    print("    " + ("動いています" if local_ok else local_hint))
    print("ステップ3　AIサーバー")
    server_ollama, server_owui, server_hint = step_server(config)
    if server_hint:
        print("    " + server_hint)

    write_file(config_path(), json.dumps(config, ensure_ascii=False, indent=2).encode("utf-8"), 0o644)

    name = config.get("server_name") or "AIサーバー"
    server = host_of(config)
    print("\n使える機能")
    print("  ○ エディター、ウェブ検索（インスピレーション）")
    print("  %s ステップ1　GPT %s・Gemini %s（校正・書き換え、インスピレーション）"
          % (mark(any(cloud.values())), mark(cloud["GPT"]), mark(cloud["Gemini"])))
    print("  %s ステップ2　このPCの Ollama（インスピレーション、過去原稿の意味検索。ネットなしでも）" % mark(local_ok))
    if server:
        print("  %s ステップ3　%s　Ollama %s・ナレッジと資料と対話 %s（つながるときだけ）"
              % (mark(server_ollama or server_owui), name, mark(server_ollama), mark(server_owui)))
    else:
        print("  － ステップ3　AIサーバー（ナレッジ、資料と対話）")
    if server_owui:
        owui = runpy.run_path(str(HERE / "owui.py"))
        print("    資料と対話のモデル %d 件、ナレッジ %d 件"
              % (len(owui["models"]()["items"]), len(owui["knowledge"]()["items"])))

    if not any(cloud.values()):
        step = "ステップ1：ChatGPT（OpenAI）か Gemini のAPIキーを用意すると、校正やインスピレーションにAIが使えます。"
    elif not local_ok and not server:
        step = "ステップ2：AI対応のPCなら Ollama を、AIサーバーがあればそのホスト名を用意すると、さらに使えます。"
    elif not server:
        step = "ステップ3：Ollama や Open WebUI を動かす別の機械があれば、ナレッジと資料と対話も使えます。"
    else:
        step = ""
    if step:
        print("\n次のステップ　" + step)
        print("  用意ができたら、もう一度この setup を実行してください。")
    print("\n終わりました。HG3ワードのタブを開き直してください。")


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError, KeyboardInterrupt, subprocess.CalledProcessError) as error:
        sys.exit("\nセットアップを終えられませんでした。 " + str(error))
