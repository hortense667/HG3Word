"""Rank manuscript passages using an Ollama instance on this computer."""
import hashlib
import json
import math
import os
from pathlib import Path
import sqlite3
import struct
import urllib.request

MODEL = "qwen3-embedding:0.6b"


def ollama(endpoint, body):
    request = urllib.request.Request("http://127.0.0.1:11434/api/" + endpoint,
                                     json.dumps(body).encode(), {"Content-Type": "application/json"})
    try:
        opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
        with opener.open(request, timeout=150) as response:
            return json.load(response)
    except OSError as error:
        raise ValueError("このPCのOllamaに接続できません。Ollamaを起動し、ollama pull "
                         + body["model"] + " でモデルを準備してください。") from error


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
