"""HG3ワード 進化ホスト（Chrome Native Messaging）。

ブラウザーの「？」から来た注文を Claude Code に渡して writer/ を書き換えさせ、
1回ごとに git で「世代」として記録する。標準ライブラリだけで動く。

  ブラウザーから:  chrome.runtime.connectNative('jp.ascii.writer_evolve')
  非常用（手で）:  py -3 evolve_host.py --undo
"""
import json
import os
from pathlib import Path
import shutil
import struct
import subprocess
import sys
import threading

HERE = Path(__file__).resolve().parent
MASTER = HERE / "master"
# 設定はユーザーごとに1つ（どの拡張機能IDがどのフォルダーを進化させるか、claude と git の場所）
SHARED = Path(os.environ.get("LOCALAPPDATA") or Path.home() / ".config") / "HG3Word" / "EvolveHost"
CONFIG = SHARED / "config.json"
NO_WINDOW = 0x08000000 if sys.platform == "win32" else 0

# 進化させるフォルダー。呼び出し元の拡張機能IDから select_target() で決める（既定は隣の writer/）
WRITER = HERE.parent / "writer"
LOCK = WRITER / ".git" / "hg3-evolve.lock"


def select_target(argv):
    """Chrome はネイティブホストの引数に呼び出し元（chrome-extension://ID/）を渡す。それで進化先を選ぶ。"""
    global WRITER, LOCK
    origin = next((a for a in argv if a.startswith("chrome-extension://")), "")
    ext = origin[len("chrome-extension://"):].strip("/")
    target = (config().get("targets") or {}).get(ext)
    if target:
        WRITER = Path(target)
    LOCK = WRITER / ".git" / "hg3-evolve.lock"

# 進化させても書き換えさせないもの（番人が毎回元に戻す）
GUARDED_COPIES = ["evolve.js", "evolve-worker.js", "CLAUDE.md"]
GUARDED_DIRS = ["ai-host"]
SCRIPT_TAG = '<script src="evolve.js"></script>'
IMPORT_LINE = "importScripts('evolve-worker.js');"
NEEDED_PERMISSIONS = ["nativeMessaging", "contextMenus", "storage"]
# これらが変わったら拡張機能ごと読み直す（それ以外はページのリロードで足りる）
FULL_RELOAD = {"manifest.json", "worker.js", "evolve-worker.js"}

_out = threading.Lock()


def send(msg):
    raw = json.dumps(msg, ensure_ascii=False).encode("utf-8")
    with _out:
        try:
            sys.stdout.buffer.write(struct.pack("<I", len(raw)) + raw)
            sys.stdout.buffer.flush()
        except (OSError, ValueError):  # ブラウザー側が閉じていても進化は最後までやりきる
            pass


def config():
    for path in (CONFIG, HERE / "config.json"):  # 後者は以前の版の置き場所
        try:
            return json.loads(path.read_text(encoding="utf-8", newline=""))
        except (OSError, ValueError):
            continue
    return {}


def git(*args, check=True):
    exe = config().get("git") or shutil.which("git") or "git"
    r = subprocess.run([exe, "-c", "user.name=HG3 evolve", "-c", "user.email=evolve@localhost",
                        "-c", "core.autocrlf=false", "-c", "core.quotepath=false", *args],
                       cwd=WRITER, stdin=subprocess.DEVNULL, capture_output=True, creationflags=NO_WINDOW)
    if check and r.returncode != 0:
        raise RuntimeError("git " + " ".join(args) + ": " + r.stderr.decode("utf-8", "replace").strip())
    return r.stdout.decode("utf-8", "replace").strip()


def generation():
    return int(git("rev-list", "--count", "HEAD")) - 1


def version():
    try:
        return json.loads((WRITER / "manifest.json").read_text(encoding="utf-8", newline="")).get("version", "")
    except (OSError, ValueError):
        return ""


def changed_between(a, b):
    return [p for p in git("diff", "--name-only", a, b).splitlines() if p]


# ---------- 番人：「？」まわりと AI ホストを守る ----------
def guard():
    for name in GUARDED_COPIES:
        shutil.copyfile(MASTER / name, WRITER / name)
    for d in GUARDED_DIRS:
        git("checkout", "HEAD", "--", d, check=False)
        git("clean", "-q", "-fd", "--", d, check=False)

    html = WRITER / "write.html"
    text = html.read_text(encoding="utf-8", newline="")
    if SCRIPT_TAG not in text:
        anchor = next((a for a in ('<meta charset="utf-8">', "<head>") if a in text), None)
        text = text.replace(anchor, anchor + SCRIPT_TAG, 1) if anchor else SCRIPT_TAG + text
        html.write_text(text, encoding="utf-8", newline="")

    worker = WRITER / "worker.js"
    text = worker.read_text(encoding="utf-8", newline="")
    if not text.startswith(IMPORT_LINE):
        nl = "\r\n" if "\r\n" in text else "\n"
        text = IMPORT_LINE + nl + text.replace(IMPORT_LINE + nl, "").replace(IMPORT_LINE, "")
        worker.write_text(text, encoding="utf-8", newline="")

    path = WRITER / "manifest.json"
    try:
        raw = path.read_text(encoding="utf-8-sig", newline="")
        manifest = json.loads(raw)
    except ValueError:  # 壊れた manifest は拡張機能が起動しなくなるので前の世代に戻す
        git("checkout", "HEAD", "--", "manifest.json")
        raw = path.read_text(encoding="utf-8-sig", newline="")
        manifest = json.loads(raw)
    perms = manifest.setdefault("permissions", [])
    missing = [p for p in NEEDED_PERMISSIONS if p not in perms]
    if missing:
        perms.extend(missing)
        nl = "\r\n" if "\r\n" in raw else "\n"  # 元の改行コードに合わせる
        text = json.dumps(manifest, ensure_ascii=False, indent=2).replace("\n", nl)
        path.write_text(text + (nl if raw.endswith(("\n", "\r")) else ""), encoding="utf-8", newline="")

    # manifest が指しているファイル（アイコン、Service Worker、画面）が消えていたら前の世代から戻す
    refs = [manifest.get("options_page"), (manifest.get("background") or {}).get("service_worker")]
    refs += list((manifest.get("icons") or {}).values())
    refs += list(((manifest.get("action") or {}).get("default_icon") or {}).values())
    for ref in filter(None, refs):
        if not (WRITER / ref).exists():
            git("checkout", "HEAD", "--", ref, check=False)

    # 名前が「_」で始まるファイルがあると Chrome が拡張機能を読み込めなくなる（_locales だけは正規）
    for path in sorted(WRITER.rglob("_*"), key=lambda p: len(p.parts), reverse=True):
        rel = path.relative_to(WRITER)
        if rel.parts[0] == ".git" or rel.parts[0] == "_locales":
            continue
        if path.is_dir():
            shutil.rmtree(path, ignore_errors=True)
        elif path.exists():
            path.unlink()

    # 履歴は番人が書くもの。いじられていたら戻す
    git("checkout", "HEAD", "--", "evolve-history.md", check=False)


# ---------- 同時に2つ進化させないための鍵 ----------
def pid_alive(pid):
    if not pid:
        return False
    if sys.platform == "win32":
        r = subprocess.run(["tasklist", "/FI", "PID eq %d" % pid, "/NH"], stdin=subprocess.DEVNULL, capture_output=True,
                           creationflags=NO_WINDOW)
        return str(pid) in r.stdout.decode("utf-8", "replace")
    try:
        os.kill(pid, 0)
        return True
    except OSError:
        return False


def kill_tree(pid):
    if sys.platform == "win32":
        subprocess.run(["taskkill", "/PID", str(pid), "/T", "/F"], stdin=subprocess.DEVNULL, capture_output=True, creationflags=NO_WINDOW)
    else:
        try:
            os.kill(pid, 9)
        except OSError:
            pass


def lock_info():
    try:
        return json.loads(LOCK.read_text(encoding="utf-8", newline=""))
    except (OSError, ValueError):
        return None


def running():
    info = lock_info()
    if not info:
        return False
    if pid_alive(info.get("host")):
        return True
    # 前の進化がタブを閉じるなどして途中で切れた → 置き去りの Claude Code を止めて片づける
    kill_tree(info.get("claude") or 0)
    LOCK.unlink(missing_ok=True)
    return False


def take_lock():
    if running():
        return False
    try:
        fd = os.open(LOCK, os.O_CREAT | os.O_EXCL | os.O_WRONLY)
    except FileExistsError:
        return False
    with os.fdopen(fd, "w", encoding="utf-8") as f:
        json.dump({"host": os.getpid()}, f)
    return True


def set_lock_claude(pid):
    LOCK.write_text(json.dumps({"host": os.getpid(), "claude": pid}), encoding="utf-8")


def release_lock():
    LOCK.unlink(missing_ok=True)


def discard_changes():
    git("reset", "-q", "--hard", "HEAD")
    git("clean", "-q", "-fd")


# ---------- 進化 ----------
class Evolution:
    proc = None


def describe_tool(t):
    i = t.get("input") or {}
    target = i.get("file_path") or i.get("pattern") or i.get("path") or ""
    if target:
        target = Path(target).name if "file_path" in i else target
    return ("🔧 " + t.get("name", "") + " " + target).strip()


def evolve(request, errors):
    if not take_lock():
        send({"type": "error", "text": "ほかのタブで進化の途中です。"})
        return
    try:
        if git("status", "--porcelain"):
            send({"type": "log", "text": "（前回の書きかけが残っていたので片づけました）", "sys": True})
            discard_changes()
        before = git("rev-parse", "HEAD")

        prompt = ("次の要求に従って、このフォルダの HG3ワード（Chrome拡張機能）を進化させてください。\n\n"
                  "【要求】\n" + request + "\n")
        if errors:
            prompt += "\n【参考：いまの HG3ワードの画面で発生しているエラー】\n" + "\n".join(errors[-10:]) + "\n"

        claude = config().get("claude") or shutil.which("claude") or "claude"
        args = [claude, "-p", "--output-format", "stream-json", "--verbose",
                "--permission-mode", "acceptEdits", "--allowedTools", "Read,Edit,Write,Glob,Grep"]
        proc = subprocess.Popen(args, cwd=WRITER, stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                                stderr=subprocess.PIPE, creationflags=NO_WINDOW)
        Evolution.proc = proc
        set_lock_claude(proc.pid)
        send({"type": "status", "running": True, "request": request})
        proc.stdin.write(prompt.encode("utf-8"))
        proc.stdin.close()

        err_lines = []
        t = threading.Thread(target=lambda: err_lines.extend(proc.stderr.read().decode("utf-8", "replace").splitlines()),
                             daemon=True)
        t.start()
        for raw in proc.stdout:
            line = raw.decode("utf-8", "replace").strip()
            if not line:
                continue
            try:
                ev = json.loads(line)
            except ValueError:
                continue
            if ev.get("type") == "assistant":
                for c in (ev.get("message") or {}).get("content") or []:
                    if c.get("type") == "text" and c.get("text", "").strip():
                        send({"type": "log", "text": c["text"].strip()[:4000]})
                    elif c.get("type") == "tool_use":
                        send({"type": "log", "text": describe_tool(c), "tool": True})
            elif ev.get("type") == "result":
                secs = round((ev.get("duration_ms") or 0) / 1000)
                cost = ev.get("total_cost_usd")
                send({"type": "log", "tool": True,
                      "text": "⏱ %d秒" % secs + (" / $%.3f" % cost if cost is not None else "")})
        code = proc.wait()
        t.join(timeout=2)
        Evolution.proc = None

        if code != 0:
            for l in err_lines[-5:]:
                send({"type": "log", "text": l, "error": True})
            discard_changes()
            send({"type": "done", "ok": False, "changed": False, "generation": generation()})
            return

        guard()
        git("add", "-A")
        changed = bool(git("status", "--porcelain"))  # 番人が片づけたあとに、実のある変更が残っているか
        if changed:
            with open(WRITER / "evolve-history.md", "a", encoding="utf-8", newline="") as f:
                f.write("- 第%d世代：%s\n" % (generation() + 1, request.replace("\n", " ")))
            git("add", "-A")
            git("commit", "-q", "-m", request[:500])
        files = changed_between(before, "HEAD") if changed else []
        send({"type": "done", "ok": True, "changed": changed, "generation": generation(),
              "version": version(), "files": files, "fullReload": any(f in FULL_RELOAD for f in files)})
    except Exception as e:  # noqa: BLE001  — 何があってもブラウザーに理由を返す
        try:
            discard_changes()
        except Exception:  # noqa: BLE001
            pass
        send({"type": "done", "ok": False, "changed": False, "error": str(e)})
    finally:
        Evolution.proc = None
        release_lock()


def undo():
    if running():
        return {"type": "error", "text": "進化の途中です。"}
    if generation() == 0:
        return {"type": "error", "text": "これ以上は戻れません（第0世代です）。"}
    files = changed_between("HEAD~1", "HEAD")
    git("reset", "-q", "--hard", "HEAD~1")
    return {"type": "done", "ok": True, "changed": True, "undo": True, "generation": generation(),
            "version": version(), "files": files, "fullReload": any(f in FULL_RELOAD for f in files)}


def handle(msg):
    cmd = msg.get("cmd")
    if cmd == "status":
        send({"type": "status", "running": running(), "generation": generation(), "version": version()})
    elif cmd == "history":
        send({"type": "history", "log": git("log", "--format=%s", "--reverse").splitlines()})
    elif cmd == "evolve":
        req = (msg.get("request") or "").strip()
        if not req:
            send({"type": "error", "text": "注文が空です。"})
        else:
            threading.Thread(target=evolve, args=(req, msg.get("errors") or []), daemon=True).start()
    elif cmd == "cancel":
        p = Evolution.proc
        if p:
            kill_tree(p.pid)
    elif cmd == "undo":
        send(undo())
    else:
        send({"type": "error", "text": "知らない命令です: %s" % cmd})


def main():
    stream = sys.stdin.buffer
    while True:
        head = stream.read(4)
        if len(head) < 4:
            break
        size, = struct.unpack("<I", head)
        try:
            handle(json.loads(stream.read(size).decode("utf-8")))
        except Exception as e:  # noqa: BLE001
            send({"type": "error", "text": str(e)})
    # ブラウザー側が切れた。進化中なら最後まで待って記録する
    p = Evolution.proc
    if p:
        p.wait()
    while LOCK.exists() and lock_info() and lock_info().get("host") == os.getpid():
        threading.Event().wait(0.5)


if __name__ == "__main__":
    select_target(sys.argv[1:])
    if "--undo" in sys.argv:
        r = undo()
        print(r.get("text") or "第%d世代に戻しました。chrome://extensions で HG3ワードの「再読み込み」を押してください。" % r["generation"])
    elif "--guard" in sys.argv:
        guard()
        print("番人の点検を済ませました。")
    else:
        main()
