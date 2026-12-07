"""HG3ワードの「進化ホスト」を Chrome / Edge に登録する（今のユーザーだけ）。

隣の writer/ フォルダーを、指定した拡張機能IDから進化させられるようにする。
何度実行しても、別のフォルダー・別のIDの登録は残したまま追加・更新する。
"""
import json
import os
from pathlib import Path
import re
import shutil
import sys

import evolve_host as eh

HOST = "jp.ascii.writer_evolve"
AI_HOST = "jp.ascii.writer_ai"
HERE = Path(__file__).resolve().parent
WRITER = HERE.parent / "writer"


def find_claude():
    path = shutil.which("claude")
    if not path:
        return None
    p = Path(path)
    # npm の claude.cmd は中で claude.exe を呼んでいるだけなので、実体を直接使う（窓が出ず、中止も確実）
    exe = p.parent / "node_modules" / "@anthropic-ai" / "claude-code" / "bin" / "claude.exe"
    return str(exe if exe.exists() else p)


def read_json(path):
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}


def write_json(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")


def ensure_generation_zero():
    """writer/ を git で世代管理していなければ、今の状態を第0世代にする。"""
    eh.WRITER = WRITER
    if (WRITER / ".git").exists():
        return False
    eh.git("init", "-q")
    eh.git("config", "core.autocrlf", "false")
    if not (WRITER / ".gitignore").exists():
        (WRITER / ".gitignore").write_text("__pycache__/\n*.pyc\n.DS_Store\nThumbs.db\n", encoding="utf-8")
    if not (WRITER / "evolve-history.md").exists():
        (WRITER / "evolve-history.md").write_text(
            "# 進化の履歴（自動で追記される）\n\n- 第0世代：HG3ワード %s から\n" % eh.version(), encoding="utf-8")
    eh.git("add", "-A")
    eh.git("commit", "-q", "-m", "原本")
    eh.guard()  # 「？」の読み込みなどを組み込む
    eh.git("add", "-A")
    eh.git("commit", "-q", "--amend", "-m", "第0世代（HG3ワード %s から）" % eh.version())
    return True


def install(browser, extension, share_ai):
    if not re.fullmatch("[a-p]{32}", extension):
        raise ValueError("拡張機能IDは a～p の32文字です。chrome://extensions からコピーしてください。")
    if sys.platform != "win32":
        raise ValueError("いまは Windows だけに対応しています。")
    claude, git = find_claude(), shutil.which("git")
    if not claude:
        raise ValueError("claude コマンドが見つかりません。Claude Code をインストールしてログインしてください。")
    if not git:
        raise ValueError("git が見つかりません。Git for Windows をインストールしてください。")

    conf = read_json(eh.CONFIG)
    conf.update({"claude": claude, "git": git})
    conf.setdefault("targets", {})[extension] = str(WRITER)
    write_json(eh.CONFIG, conf)
    if ensure_generation_zero():
        print("writer フォルダーの今の状態を「第0世代」として記録しました。")

    folder = eh.SHARED / browser
    launcher = folder / "launch.cmd"
    folder.mkdir(parents=True, exist_ok=True)
    launcher.write_text('@echo off\r\nsetlocal DisableDelayedExpansion\r\nchcp 65001 >nul\r\n"%s" -I "%s" %%*\r\n' % (
        sys.executable.replace("%", "%%"), str(HERE / "evolve_host.py").replace("%", "%%")), encoding="utf-8")
    manifest = folder / "host.json"
    host = read_json(manifest)
    origins = [o for o in host.get("allowed_origins", []) if o.startswith("chrome-extension://")]
    origin = "chrome-extension://" + extension + "/"
    if origin not in origins:
        origins.append(origin)
    write_json(manifest, {"name": HOST, "description": "HG3 Word evolve", "path": str(launcher), "type": "stdio",
                          "allowed_origins": origins})

    import winreg
    product = r"Google\Chrome" if browser == "Chrome" else r"Microsoft\Edge"
    with winreg.CreateKey(winreg.HKEY_CURRENT_USER, "Software\\" + product + "\\NativeMessagingHosts\\" + HOST) as h:
        winreg.SetValueEx(h, "", 0, winreg.REG_SZ, str(manifest))
    print("進化ホストを %s に登録しました。（進化させるフォルダー: %s）" % (browser, WRITER))

    if share_ai:  # AI 機能（jp.ascii.writer_ai）にも、この拡張機能IDを追加で許可する
        ai = eh.SHARED.parent / "NativeHost" / browser / "host.json"
        if ai.exists():
            conf = read_json(ai)
            if origin not in conf.get("allowed_origins", []):
                conf.setdefault("allowed_origins", []).append(origin)
                write_json(ai, conf)
            print("AI機能（%s）もこの拡張機能IDから使えるようにしました。" % AI_HOST)
        else:
            print("AI機能の登録が見つからないので、そちらは writer/ai-host/setup.cmd で別に登録してください。")


if __name__ == "__main__":
    try:
        choice = input("登録先を選んでください　1: Chrome　2: Edge [1]: ").strip() or "1"
        if choice not in ("1", "2"):
            raise ValueError("1 または 2 を入力してください。")
        browser = {"1": "Chrome", "2": "Edge"}[choice]
        ext = input(browser + " に読み込んだHG3ワードの拡張機能ID: ").strip()
        share = (input("AI機能（校正など）の登録にも、このIDを追加しますか？ [Y/n]: ").strip().lower() or "y") == "y"
        install(browser, ext, share)
        print("完了です。chrome://extensions で HG3ワードの「再読み込み」を押してから、書く画面を開いてください。")
    except (OSError, ValueError, EOFError, RuntimeError) as error:
        sys.exit("登録できませんでした。 " + str(error))
