#!/bin/sh
cd "$(dirname "$0")" || exit 1
if ! command -v python3 >/dev/null 2>&1; then
    echo 'Python 3 をインストールしてから、もう一度開いてください。'
    exit 1
fi
exec python3 -I install.py
