"""HG3ワード 進化ホスト（Chrome Native Messaging）。

ブラウザーの「？」から来た注文を Claude Code に渡して writer/ を書き換えさせ、
1回ごとに git で「世代」として記録する。標準ライブラリだけで動く。

世代のコミットは「進化カード」を兼ねる：
  1行目＝注文、本文＝元の版・種類・変えたこと・起こりうること。
本体の新しい版が来たら、カードを新しい版の上に当て直す（取り込み）。
機械的に当たらないものは、カードの注文をもとに Claude Code が作り直す。

  ブラウザーから:  chrome.runtime.connectNative('jp.ascii.writer_evolve')
  非常用（手で）:  py -3 evolve_host.py --undo
  新しい版の取り込み:  py -3 evolve_host.py --update <新しい版の writer フォルダー>
  取り込みの取り消し:  py -3 evolve_host.py --rollback-update
"""
import datetime
import json
import os
from pathlib import Path
import re
import shutil
import struct
import subprocess
import sys
import tempfile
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
HISTORY = "evolve-history.md"
BACKUP_TAG = "hg3-before-update-"
PACK_FORMAT = "hg3word-evolutions"
MAX_DIFF = 60000  # 当て直しのときに Claude Code に見せる、以前の差分の上限（文字）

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


def git(*args, check=True, cwd=None, raw=False):
    exe = config().get("git") or shutil.which("git") or "git"
    r = subprocess.run([exe, "-c", "user.name=HG3 evolve", "-c", "user.email=evolve@localhost",
                        "-c", "core.autocrlf=false", "-c", "core.quotepath=false", *args],
                       cwd=cwd or WRITER, stdin=subprocess.DEVNULL, capture_output=True, creationflags=NO_WINDOW)
    if check and r.returncode != 0:
        raise RuntimeError("git " + " ".join(args) + ": " + r.stderr.decode("utf-8", "replace").strip())
    out = r.stdout.decode("utf-8", "replace")
    return out if raw else out.strip()  # 差分（パッチ）は行末の CR まで正確に要るので raw で受け取る


def git_ok(*args, cwd=None):
    try:
        git(*args, cwd=cwd)
        return True
    except RuntimeError:
        return False


# ---------- 世代と「元の版」 ----------
# いまの版の第0世代のコミットを hg3.base に覚えておく。未設定なら最初のコミット（以前の版からの引き継ぎ）
def base():
    b = git("config", "--get", "hg3.base", check=False)
    if b and git_ok("cat-file", "-e", b + "^{commit}"):
        return b
    return git("rev-list", "--max-parents=0", "HEAD").splitlines()[-1]


def generation():
    return int(git("rev-list", "--count", base() + "..HEAD"))


def manifest_version(text):
    try:
        return json.loads(text).get("version", "")
    except ValueError:
        return ""


def version():
    try:
        return manifest_version((WRITER / "manifest.json").read_text(encoding="utf-8-sig", newline=""))
    except OSError:
        return ""


def base_version():
    return manifest_version(git("show", base() + ":manifest.json", check=False))


def changed_between(a, b):
    return [p for p in git("diff", "--name-only", a, b).splitlines() if p]


def history_lines():
    """第0世代の見出し＋その後の注文（系譜）。"""
    first = git("log", "-1", "--format=%s", base())
    rest = git("log", "--format=%s", "--reverse", base() + "..HEAD")
    return [first] + [l for l in rest.splitlines() if l]


def write_history(extra=None):
    """evolve-history.md を git の記録から書き直す（取り込みのたびに食い違わないように）。"""
    lines = ["# 進化の履歴（自動で書かれる）", "", "- 第0世代：HG3ワード %s から" % base_version()]
    subjects = history_lines()[1:] + ([extra] if extra else [])
    lines += ["- 第%d世代：%s" % (i + 1, s) for i, s in enumerate(subjects)]
    (WRITER / HISTORY).write_text("\n".join(lines) + "\n", encoding="utf-8", newline="")


# ---------- 進化カード（コミットの本文） ----------
def parse_report(text):
    """Claude Code の最後の報告から【判定】【変えたこと】【起こりうること】を取り出す。"""
    text = (text or "").strip()
    out = {"verdict": "", "changed": "", "risks": ""}
    parts = re.split(r"【(判定|変えたこと|起こりうること)】", text)
    if len(parts) == 1:
        out["changed"] = text
        return out
    for key, body in zip(parts[1::2], parts[2::2]):
        out[{"判定": "verdict", "変えたこと": "changed", "起こりうること": "risks"}[key]] = body.strip()
    return out


def card_message(request, kind, report, note=""):
    subject = " ".join(request.split())[:500]
    body = ["HG3-Base: " + (base_version() or "?"), "HG3-Kind: " + kind]
    if note:
        body.append("HG3-Note: " + note)
    body.append("")
    body.append("【注文】\n" + request.strip())
    if report.get("changed"):
        body.append("\n【変えたこと】\n" + report["changed"])
    if report.get("risks"):
        body.append("\n【起こりうること】\n" + report["risks"])
    return subject, "\n".join(body)


def read_card(commit):
    msg = git("log", "-1", "--format=%B", commit)
    subject = msg.splitlines()[0] if msg else ""
    m = re.search(r"【注文】\n(.*?)(?=\n【|\Z)", msg, re.S)
    request = m.group(1).strip() if m else subject
    report = parse_report(msg[msg.find("【変えたこと】"):] if "【変えたこと】" in msg else "")
    bm = re.search(r"^HG3-Base: (.*)$", msg, re.M)
    return {"subject": subject, "request": request, "changed": report["changed"], "risks": report["risks"],
            "base": bm.group(1).strip() if bm else ""}


def commit_card(request, kind, report, note=""):
    write_history(" ".join(request.split())[:500])
    git("add", "-A")
    subject, body = card_message(request, kind, report, note)
    git("commit", "-q", "-m", subject, "-m", body)


def evolution_patch(commit):
    """世代の変更（履歴ファイルは除く）。"""
    return git("show", "--format=", "--binary", "--full-index", commit, "--", ".", ":(exclude)" + HISTORY, raw=True)


# ---------- 番人：「？」まわりと AI ホストを守る ----------
def guard(fresh=False):
    """fresh=True は新しい版の第0世代を作るとき（ai-host と履歴を前の世代から戻さない）。"""
    for name in GUARDED_COPIES:
        shutil.copyfile(MASTER / name, WRITER / name)
    if not fresh:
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
    if not fresh:
        git("checkout", "HEAD", "--", HISTORY, check=False)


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


# ---------- 上書きされた新しい版を見つける ----------
def pending_update():
    """writer/ に新しい版が上書きされていれば、その版番号を返す（いまの第0世代と版が違い、未記録の変更がある）。"""
    if not git("status", "--porcelain"):
        return ""
    v = version()
    return v if v and v != base_version() else ""


# ---------- Claude Code を1回動かす ----------
class Evolution:
    proc = None
    cancelled = False


def describe_tool(t):
    i = t.get("input") or {}
    target = i.get("file_path") or i.get("pattern") or i.get("path") or ""
    if target:
        target = Path(target).name if "file_path" in i else target
    return ("🔧 " + t.get("name", "") + " " + target).strip()


def run_claude(prompt):
    """writer/ で claude -p を動かし、経過をブラウザーに流す。（終了コード, 最後の報告）を返す。"""
    claude = config().get("claude") or shutil.which("claude") or "claude"
    args = [claude, "-p", "--output-format", "stream-json", "--verbose",
            "--permission-mode", "acceptEdits", "--allowedTools", "Read,Edit,Write,Glob,Grep"]
    proc = subprocess.Popen(args, cwd=WRITER, stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                            stderr=subprocess.PIPE, creationflags=NO_WINDOW)
    Evolution.proc = proc
    set_lock_claude(proc.pid)
    proc.stdin.write(prompt.encode("utf-8"))
    proc.stdin.close()

    err_lines, final = [], ""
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
                    final = c["text"].strip()
                    send({"type": "log", "text": final[:4000]})
                elif c.get("type") == "tool_use":
                    send({"type": "log", "text": describe_tool(c), "tool": True})
        elif ev.get("type") == "result":
            final = (ev.get("result") or final or "").strip()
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
    return code, final


# ---------- 進化 ----------
def evolve(request, errors):
    if not take_lock():
        send({"type": "error", "text": "ほかのタブで進化の途中です。"})
        return
    try:
        newer = pending_update()
        if newer:  # 上書きされた新しい版を「書きかけ」として捨ててしまわないように
            send({"type": "error", "text": "HG3ワード %s が上書きされています。先に「新しい版に取り込む」を押してください。" % newer})
            send({"type": "status", "running": False, "pendingUpdate": newer})
            return
        if git("status", "--porcelain"):
            send({"type": "log", "text": "（前回の書きかけが残っていたので片づけました）", "sys": True})
            discard_changes()
        before = git("rev-parse", "HEAD")

        prompt = ("次の要求に従って、このフォルダの HG3ワード（Chrome拡張機能）を進化させてください。\n\n"
                  "【要求】\n" + request + "\n")
        if errors:
            prompt += "\n【参考：いまの HG3ワードの画面で発生しているエラー】\n" + "\n".join(errors[-10:]) + "\n"

        send({"type": "status", "running": True, "request": request})
        code, final = run_claude(prompt)

        if code != 0:
            discard_changes()
            send({"type": "done", "ok": False, "changed": False, "generation": generation()})
            return

        guard()
        git("add", "-A")
        changed = bool(git("status", "--porcelain"))  # 番人が片づけたあとに、実のある変更が残っているか
        report = parse_report(final)
        if changed:
            commit_card(request, "evolve", report)
        files = changed_between(before, "HEAD") if changed else []
        send({"type": "done", "ok": True, "changed": changed, "generation": generation(),
              "version": version(), "files": files, "fullReload": any(f in FULL_RELOAD for f in files),
              "risks": report["risks"] if changed else ""})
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
    newer = pending_update()
    if newer:
        return {"type": "error", "text": "HG3ワード %s が上書きされています。先に「新しい版に取り込む」を押してください。" % newer}
    if generation() == 0:
        return {"type": "error", "text": "これ以上は戻れません（第0世代です）。"}
    files = changed_between("HEAD~1", "HEAD")
    git("reset", "-q", "--hard", "HEAD~1")
    return {"type": "done", "ok": True, "changed": True, "undo": True, "generation": generation(),
            "version": version(), "files": files, "fullReload": any(f in FULL_RELOAD for f in files)}


# ---------- 当て直し（取り込み・読み込みで共通） ----------
REAPPLY_PROMPT = """HG3ワードは、いま版 {new} です。以前、版 {old} の上で、次の注文によって HG3ワードが進化させられていました。
その進化を、いまの HG3ワードの上でもう一度実現してください。

【注文】
{request}
{notes}
【参考：以前の版での変更（差分）】
{diff}

- いまの HG3ワードに、すでに同じ機能や修正が入っているなら、何も変更せず、報告の最初の行を「【判定】不要」にしてください。
- 実現できないなら、何も変更せず「【判定】できない」として、理由を書いてください。
- 実現したら「【判定】当て直した」とし、続けて【変えたこと】【起こりうること】を書いてください。
"""


def reapply(card, patch, kind):
    """1枚の進化カードを、いまの HEAD の上に当て直す。結果を「そのまま」「当て直した」「不要」「保留」で返す。"""
    request = card["request"]
    send({"type": "log", "text": "▶ " + card["subject"], "sys": True})
    # まず機械的に（3-way）当ててみる
    fd, tmp = tempfile.mkstemp(suffix=".patch")
    with os.fdopen(fd, "w", encoding="utf-8", newline="") as f:
        f.write(patch)
    try:
        # 逆向きにきれいに当たる＝その変更はもう入っている（新しい版に取り込まれた）
        if patch.strip() and git_ok("apply", "--reverse", "--check", "--whitespace=nowarn", tmp):
            return "不要"
        applied = bool(patch.strip()) and git_ok("apply", "--3way", "--index", "--whitespace=nowarn", tmp)
    finally:
        os.unlink(tmp)
    if applied:
        guard()
        git("add", "-A")
        if not git("diff", "--cached", "--name-only"):
            discard_changes()
            return "不要"
        commit_card(request, kind, card, "そのまま当てはまった")
        return "そのまま"
    discard_changes()

    # 当たらなければ、注文をもとに Claude Code に作り直してもらう
    notes = ""
    if card.get("changed"):
        notes += "\n【そのとき変えたこと】\n" + card["changed"] + "\n"
    if card.get("risks"):
        notes += "\n【そのとき起こりうると言われたこと】\n" + card["risks"] + "\n"
    diff = patch if len(patch) <= MAX_DIFF else patch[:MAX_DIFF] + "\n…（長いので省略）"
    code, final = run_claude(REAPPLY_PROMPT.format(new=version(), old=card.get("base") or "?",
                                                   request=request, notes=notes, diff=diff))
    if code != 0:
        discard_changes()
        return "保留"
    guard()
    git("add", "-A")
    report = parse_report(final)
    if not git("diff", "--cached", "--name-only"):
        discard_changes()
        return "不要" if "不要" in report["verdict"] else "保留"
    commit_card(request, kind, report, "Claude Code が当て直した")
    return "当て直した"


def report_results(results):
    for subject, r in results:
        mark = {"そのまま": "✔", "当て直した": "✎", "不要": "－", "保留": "✖"}[r]
        send({"type": "log", "text": "%s %s：%s" % (mark, r, subject), "error": r == "保留", "sys": r != "保留"})
    held = sum(1 for _, r in results if r == "保留")
    if held:
        send({"type": "log", "error": True,
              "text": "保留になった進化は、注文の文面を見て、もう一度「？」から頼んでください。"})


# ---------- 新しい版の取り込み ----------
def snapshot_overwrite():
    """writer/ に上書きされた新しい版を一時フォルダーに写し、writer/ は元の世代に戻す。"""
    tmp = Path(tempfile.mkdtemp(prefix="hg3word-new-"))
    old_base, head = base(), git("rev-parse", "HEAD")
    # 進化で足されたファイルが、上書き後も手つかずで残っているなら、新しい版のものではない
    added = set(git("diff", "--name-only", "--diff-filter=A", old_base, head).splitlines())
    modified = set(git("diff", "--name-only", "HEAD").splitlines())
    for p in WRITER.rglob("*"):
        rel = p.relative_to(WRITER)
        if rel.parts[0] == ".git" or not p.is_file():
            continue
        r = rel.as_posix()
        if r in added and r not in modified:
            continue
        dst = tmp / rel
        dst.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(p, dst)
    discard_changes()
    return tmp


def update_from(newdir):
    """新しい版（writer フォルダーの中身）の上に、これまでの進化を当て直す。"""
    newdir = Path(newdir)
    try:
        new_ver = manifest_version((newdir / "manifest.json").read_text(encoding="utf-8-sig", newline=""))
    except OSError:
        raise RuntimeError("新しい版の manifest.json が見つかりません: %s" % newdir)
    old_ver, old_base = base_version(), base()
    if new_ver == old_ver:
        raise RuntimeError("同じ版（%s）です。取り込むものはありません。" % new_ver)
    evolutions = git("rev-list", "--reverse", old_base + "..HEAD").splitlines()
    branch = git("rev-parse", "--abbrev-ref", "HEAD")
    stamp = datetime.datetime.now().strftime("%Y%m%d-%H%M%S")
    tag = BACKUP_TAG + stamp
    git("tag", "-a", tag, "-m", old_base, "HEAD")  # 取り消し用（中身は前の第0世代）
    send({"type": "log", "sys": True,
          "text": "HG3ワード %s → %s に、%d件の進化を取り込みます。" % (old_ver, new_ver, len(evolutions))})
    try:
        return _update_from(newdir, new_ver, old_ver, old_base, evolutions, branch)
    except BaseException:
        # 途中で失敗・中止したら、取り込む前にきっちり戻す
        git("reset", "-q", "--hard", check=False)
        git("checkout", "-q", "-f", branch if branch != "HEAD" else tag, check=False)
        git("reset", "-q", "--hard", tag, check=False)
        git("clean", "-q", "-fd", check=False)
        git("config", "hg3.base", old_base, check=False)
        git("tag", "-d", tag, check=False)
        raise


def _update_from(newdir, new_ver, old_ver, old_base, evolutions, branch):
    gitignore = (WRITER / ".gitignore").read_bytes() if (WRITER / ".gitignore").exists() else None
    # 新しい版の第0世代：前の第0世代の次に、新しい版の中身＋番人の組み込みを置く
    git("checkout", "-q", "--detach", old_base)
    for p in WRITER.iterdir():
        if p.name == ".git":
            continue
        shutil.rmtree(p) if p.is_dir() else p.unlink()
    shutil.copytree(newdir, WRITER, dirs_exist_ok=True, ignore=shutil.ignore_patterns(".git"))
    if gitignore is not None and not (WRITER / ".gitignore").exists():
        (WRITER / ".gitignore").write_bytes(gitignore)
    guard(fresh=True)
    git("add", "-A")
    git("commit", "-q", "--allow-empty", "-m", "第0世代（HG3ワード %s から）" % new_ver,
        "-m", "HG3-Base: %s\nHG3-Kind: base\nHG3-Note: %s からの更新" % (new_ver, old_ver))
    git("config", "hg3.base", git("rev-parse", "HEAD"))
    write_history()
    git("add", "-A")
    git("commit", "-q", "--amend", "--no-edit")
    git("config", "hg3.base", git("rev-parse", "HEAD"))

    results = []
    for c in evolutions:
        if Evolution.cancelled:
            raise RuntimeError("中止しました。取り込む前の状態に戻しました。")
        card = read_card(c)
        results.append((card["subject"], reapply(card, evolution_patch(c), "carried")))
    if Evolution.cancelled:
        raise RuntimeError("中止しました。取り込む前の状態に戻しました。")
    git("checkout", "-q", "-B", branch if branch != "HEAD" else "master")
    report_results(results)
    return results


def rollback_update():
    tags = sorted(t for t in git("tag", "--list", BACKUP_TAG + "*").splitlines() if t)
    if not tags:
        raise RuntimeError("取り消せる取り込みがありません。")
    tag = tags[-1]
    old_base = git("tag", "-l", "--format=%(contents)", tag).strip()
    git("reset", "-q", "--hard", tag)
    git("clean", "-q", "-fd")
    git("config", "hg3.base", old_base)
    git("tag", "-d", tag)
    return tag


# ---------- 進化パック（書き出し・読み込み） ----------
def export_pack():
    items = []
    for c in git("rev-list", "--reverse", base() + "..HEAD").splitlines():
        card = read_card(c)
        card["patch"] = evolution_patch(c)
        items.append(card)
    if not items:
        raise RuntimeError("書き出す進化がありません（第0世代のままです）。")
    folder = Path.home() / "Downloads"
    folder.mkdir(exist_ok=True)
    path = folder / ("HG3Word-進化パック-%s-%s.json" % (base_version(), datetime.datetime.now().strftime("%Y%m%d-%H%M")))
    path.write_text(json.dumps({"format": PACK_FORMAT, "version": 1, "base": base_version(), "items": items},
                               ensure_ascii=False, indent=1), encoding="utf-8")
    return path, len(items)


def import_pack(text):
    pack = json.loads(text)
    if pack.get("format") != PACK_FORMAT:
        raise RuntimeError("HG3ワードの進化パックではありません。")
    results = []
    for card in pack.get("items") or []:
        if Evolution.cancelled:
            break
        card.setdefault("base", pack.get("base", ""))
        results.append((card.get("subject", ""), reapply(card, card.get("patch") or "", "imported")))
    report_results(results)
    return results


def long_job(name, fn):
    """取り込み・読み込みなど時間のかかる仕事を、鍵をかけて1つだけ動かす。"""
    if not take_lock():
        send({"type": "error", "text": "ほかのタブで進化の途中です。"})
        return
    before = git("rev-parse", "HEAD")
    Evolution.cancelled = False
    try:
        send({"type": "status", "running": True, "request": name})
        fn()
        files = changed_between(before, "HEAD")
        send({"type": "done", "ok": True, "changed": bool(files), "generation": generation(), "version": version(),
              "files": files, "fullReload": True, "job": name})
    except Exception as e:  # noqa: BLE001
        try:
            discard_changes()
        except Exception:  # noqa: BLE001
            pass
        send({"type": "done", "ok": False, "changed": False, "error": str(e), "generation": generation()})
    finally:
        Evolution.proc = None
        release_lock()


def do_update_overwrite():
    tmp = snapshot_overwrite()
    try:
        update_from(tmp)
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def handle(msg):
    cmd = msg.get("cmd")
    if cmd == "status":
        send({"type": "status", "running": running(), "generation": generation(), "version": version(),
              "pendingUpdate": "" if running() else pending_update()})
    elif cmd == "history":
        send({"type": "history", "log": history_lines()})
    elif cmd == "evolve":
        req = (msg.get("request") or "").strip()
        if not req:
            send({"type": "error", "text": "注文が空です。"})
        else:
            threading.Thread(target=evolve, args=(req, msg.get("errors") or []), daemon=True).start()
    elif cmd == "cancel":
        Evolution.cancelled = True
        p = Evolution.proc
        if p:
            kill_tree(p.pid)
    elif cmd == "undo":
        send(undo())
    elif cmd == "update":
        if not pending_update():
            send({"type": "error", "text": "上書きされた新しい版が見つかりません。"})
        else:
            threading.Thread(target=long_job, args=("新しい版に進化を取り込む", do_update_overwrite), daemon=True).start()
    elif cmd == "export":
        try:
            path, n = export_pack()
            send({"type": "log", "sys": True, "text": "✔ %d件の進化を書き出しました：%s" % (n, path)})
        except Exception as e:  # noqa: BLE001
            send({"type": "error", "text": str(e)})
    elif cmd == "import":
        text = msg.get("text") or ""
        threading.Thread(target=long_job, args=("進化パックを読み込む", lambda: import_pack(text)), daemon=True).start()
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


def console_send(msg):
    """手で動かしたとき（update.cmd など）は、ブラウザーの代わりに画面へ出す。"""
    text = msg.get("text")
    if text:
        print(text, flush=True)


if __name__ == "__main__":
    select_target(sys.argv[1:])
    if "--undo" in sys.argv:
        r = undo()
        print(r.get("text") or "第%d世代に戻しました。chrome://extensions で HG3ワードの「再読み込み」を押してください。" % r["generation"])
    elif "--guard" in sys.argv:
        guard()
        print("番人の点検を済ませました。")
    elif "--update" in sys.argv or "--rollback-update" in sys.argv:
        send = console_send  # noqa: F811
        if not take_lock():
            sys.exit("進化の途中です。終わってからもう一度実行してください。")
        try:
            if "--rollback-update" in sys.argv:
                print("取り込む前の状態に戻しました（%s）。" % rollback_update())
            else:
                i = sys.argv.index("--update")
                src = Path(sys.argv[i + 1]) if len(sys.argv) > i + 1 else None
                if src is None:
                    if not pending_update():
                        sys.exit("新しい版の writer フォルダーを指定してください。")
                    do_update_overwrite()
                else:
                    if (src / "writer" / "manifest.json").exists():
                        src = src / "writer"
                    if git("status", "--porcelain"):
                        sys.exit("writer フォルダーに記録していない変更があります。先に片づけてください。")
                    update_from(src)
            print("chrome://extensions で HG3ワードの「再読み込み」を押してください。")
        except RuntimeError as e:
            sys.exit(str(e))
        finally:
            release_lock()
    else:
        main()
