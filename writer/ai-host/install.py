"""Register HG3 Word for one browser and the current user."""
import json
import os
from pathlib import Path
import re
import shlex
import sys
import tempfile

HOST = "jp.ascii.writer_ai"
HERE = Path(__file__).resolve().parent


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


def install(browser, extension):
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
              "allowed_origins": ["chrome-extension://" + extension + "/"]}
    write_file(manifest, json.dumps(config, ensure_ascii=False, indent=2).encode("utf-8"))
    if sys.platform == "win32":
        import winreg
        product = r"Google\Chrome" if browser == "Chrome" else r"Microsoft\Edge"
        key = "Software\\" + product + "\\NativeMessagingHosts\\" + HOST
        with winreg.CreateKey(winreg.HKEY_CURRENT_USER, key) as handle:
            winreg.SetValueEx(handle, "", 0, winreg.REG_SZ, str(manifest))


if __name__ == "__main__":
    try:
        choice = input("登録先を選んでください　1: Chrome　2: Edge [1]: ").strip() or "1"
        if choice not in ("1", "2"):
            raise ValueError("1 または 2 を入力してください。")
        browser = {"1": "Chrome", "2": "Edge"}[choice]
        install(browser, input(browser + " のHG3ワードの拡張機能ID: ").strip())
        print(browser + " に登録しました。両方を使う場合は、もう一度実行して別のブラウザーを選んでください。")
    except (OSError, ValueError, EOFError) as error:
        sys.exit("登録できませんでした。 " + str(error))
