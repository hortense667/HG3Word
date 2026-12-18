"""Rank manuscript passages using Ollama (this computer, or a server set in ollama.json)."""
import hashlib
import json
import math
import os
from pathlib import Path
import sqlite3
import struct
import urllib.error
import urllib.request

def is_local(host):
    from urllib.parse import urlsplit
    return (urlsplit(host).hostname or "") in ("127.0.0.1", "localhost", "::1")


def _config():
    """%LOCALAPPDATA%\\HG3Word\\ollama.json があれば読む。例:
    {"hosts": ["http://my-server:11434", "http://127.0.0.1:11434"],
     "embed_model": "qwen3-embedding:0.6b", "chat_model": "qwen3:8b"}
    hosts は上から順に試し、つながらなければ次へ。ファイルがなければこのPCのOllamaだけを使う。"""
    folder = Path(os.getenv("LOCALAPPDATA") or Path.home() / "Library" / "Caches") / "HG3Word"
    try:
        data = json.loads((folder / "ollama.json").read_text(encoding="utf-8-sig"))
    except (OSError, ValueError):
        data = {}
    hosts = data.get("hosts") or ([data["host"]] if data.get("host") else ["http://127.0.0.1:11434"])
    hosts = [h.rstrip("/") for h in hosts if isinstance(h, str) and h.startswith("http")]
    # 画面の「AIの場所」：auto＝上から順に、local＝このPCだけ、spark＝このPC以外だけ
    place = os.getenv("HG3_OLLAMA_PLACE", "auto")
    if place in ("local", "spark"):
        hosts = [h for h in hosts if is_local(h) == (place == "local")] or (
            ["http://127.0.0.1:11434"] if place == "local" else [])
    return (hosts,
            data.get("embed_model") or "qwen3-embedding:0.6b", data.get("chat_model") or "qwen3:8b")


HOSTS, MODEL, CHAT_MODEL = _config()
LAST = {"host": ""}


def ollama(endpoint, body):
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    if not HOSTS:
        raise ValueError("AIサーバーのOllamaが設定されていません。ai-host の setup.cmd（Macは setup.command）で設定するか、"
                         "「資料検索の設定」の「ローカルAIの場所」を「このPC」にしてください。")
    for i, host in enumerate(HOSTS):
        request = urllib.request.Request(host + "/api/" + endpoint,
                                         json.dumps(body).encode(), {"Content-Type": "application/json"})
        try:
            with opener.open(request, timeout=150) as response:
                LAST["host"] = host
                return json.load(response)
        except urllib.error.HTTPError as error:
            raise ValueError("Ollama（" + host + "）でエラーになりました。ollama pull "
                             + body["model"] + " でモデルを準備してください。") from error
        except OSError as error:
            if i + 1 < len(HOSTS):
                continue
            raise ValueError("Ollamaに接続できません（" + "、".join(HOSTS) + "）。Ollamaを起動し、ollama pull "
                             + body["model"] + " でモデルを準備してください。このPCでAIを動かさない場合は、"
                             "ai-host の setup.cmd（Macは setup.command）でAIサーバーを設定するか、"
                             "GPT・Gemini・ウェブ検索を使ってください。") from error


def rank(query, passages):
    if not isinstance(query, str) or not isinstance(passages, list) or len(passages) > 32:
        raise ValueError("検索範囲を確認してください。")
    inputs = [query] + passages
    if any(not isinstance(s, str) or len(s) > 9000 for s in inputs):
        raise ValueError("検索する文章が長すぎます。")
    folder = Path(os.getenv("LOCALAPPDATA") or Path.home() / "Library" / "Caches") / "HG3Word"
    folder.mkdir(parents=True, exist_ok=True)
    db = sqlite3.connect(folder / "embeddings.sqlite", timeout=20)
    try:
        db.execute("CREATE TABLE IF NOT EXISTS vectors (id TEXT PRIMARY KEY, data BLOB)")
        keys = [hashlib.sha256((MODEL + "\0" + s).encode()).hexdigest() for s in inputs]
        vectors = {}
        missing = {}
        for key, s in zip(keys, inputs):
            row = db.execute("SELECT data FROM vectors WHERE id=?", (key,)).fetchone()
            if row:
                vectors[key] = struct.unpack("<%df" % (len(row[0]) // 4), row[0])
            else:
                missing[key] = s
        if missing:
            result = ollama("embed", {"model": MODEL, "input": list(missing.values())})["embeddings"]
            if len(result) != len(missing):
                raise ValueError("Ollamaから検索用の数値を取得できません。")
            for key, vec in zip(missing, result):
                vectors[key] = vec
                db.execute("INSERT OR REPLACE INTO vectors VALUES (?,?)",
                           (key, struct.pack("<%df" % len(vec), *vec)))
            db.commit()
        def cosine(a, b):
            return sum(x*y for x, y in zip(a, b)) / max(1e-12, math.sqrt(sum(x*x for x in a)*sum(x*x for x in b)))
        return {"scores": [cosine(vectors[keys[0]], vectors[key]) for key in keys[1:]]}
    finally:
        db.close()
