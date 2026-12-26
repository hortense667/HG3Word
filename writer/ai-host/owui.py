"""Open WebUI のナレッジを検索する（AIサーバーに置いたもの）。標準ライブラリだけを使う。

設定は %LOCALAPPDATA%\\HG3Word\\ollama.json の "owui_url"（例 "http://my-server:3000"）。
画面での呼び名は "server_name"（既定「AIサーバー」）。どちらも ai-host の setup.cmd が書く。
トークンは "owui_key_file"（既定 %USERPROFILE%\\.owui_key）から読む。"""
import json
import os
import re
from pathlib import Path
import urllib.error
import urllib.parse
import urllib.request


def _config():
    folder = Path(os.getenv("LOCALAPPDATA") or Path.home() / "Library" / "Caches") / "HG3Word"
    try:
        data = json.loads((folder / "ollama.json").read_text(encoding="utf-8-sig"))
    except (OSError, ValueError):
        data = {}
    url = (data.get("owui_url") or "").rstrip("/")
    key_file = Path(os.path.expandvars(data.get("owui_key_file") or str(Path.home() / ".owui_key")))
    name = data.get("server_name") if isinstance(data.get("server_name"), str) else ""
    hosts = [h for h in data.get("hosts") or [] if isinstance(h, str)]
    return url, key_file, name.strip()[:40] or "AIサーバー", hosts


URL, KEY_FILE, SERVER, HOSTS = _config()


def settings():
    """画面に出す呼び名と、ナレッジ・資料と対話（Open WebUI）が設定されているか。通信はしない。"""
    remote = any(not re.match(r"https?://(127\.0\.0\.1|localhost|\[::1\])[:/]", h) for h in HOSTS)
    return {"server": SERVER, "owui": URL.startswith("http"), "remote": remote}


def _request(path, body=None, timeout=60):
    if not URL.startswith("http"):
        raise ValueError("ナレッジを使うAIサーバーが設定されていません。ai-host の setup.cmd（Macは setup.command）で設定してください。")
    try:
        key = KEY_FILE.read_text(encoding="utf-8-sig").strip().strip('"')
    except OSError:
        raise ValueError("Open WebUI のトークン（" + str(KEY_FILE) + "）が見つかりません。") from None
    request = urllib.request.Request(URL + path, None if body is None else json.dumps(body).encode(),
                                     {"Authorization": "Bearer " + key, "Content-Type": "application/json"})
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    try:
        with opener.open(request, timeout=timeout) as response:
            return json.load(response)
    except urllib.error.HTTPError as error:
        if error.code in (401, 403):
            raise ValueError("Open WebUI のトークンが使えません。ai-host の setup.cmd（Macは setup.command）を実行すると取り直せます。") from None
        raise ValueError("Open WebUI でエラーになりました（HTTP %d）。" % error.code) from None
    except OSError:
        raise ValueError(SERVER + "（" + URL + "）に接続できません。") from None


def knowledge():
    data = _request("/api/v1/knowledge/", timeout=8)
    items = data.get("items", []) if isinstance(data, dict) else data
    return {"url": URL, "items": [{"id": k["id"], "name": k["name"]} for k in items if k.get("id") and k.get("name")]}


def _collections(ids):
    if not isinstance(ids, list) or not ids or not all(isinstance(i, str) and 0 < len(i) <= 80 for i in ids):
        raise ValueError("ナレッジを選んでください。")
    if ids == ["*"]:
        ids = [k["id"] for k in knowledge()["items"]]
    return ids


def search(ids, query, k=30, per_file=1):
    """似ている断片を探し、ファイルごとに上位 per_file 件だけ残す。"""
    if not isinstance(query, str) or not query.strip():
        raise ValueError("検索する文章がありません。")
    data = _request("/api/v1/retrieval/query/collection",
                    {"collection_names": _collections(ids), "query": query[:4500], "k": int(k)}, timeout=90)
    results, count = [], {}
    rows = zip(data.get("distances", [[]])[0], data.get("metadatas", [[]])[0], data.get("documents", [[]])[0])
    for score, meta, text in sorted(rows, key=lambda r: -r[0]):
        name = meta.get("name") or meta.get("source") or "（名前なし）"
        fid = meta.get("file_id") or ""
        if count.get(fid or name, 0) >= per_file:
            continue
        count[fid or name] = count.get(fid or name, 0) + 1
        results.append({"name": name, "text": text, "score": score, "file_id": fid,
                        "url": URL + "/api/v1/files/" + fid + "/content" if fid else ""})
    return {"results": results}


def file_text(fid, excerpt=""):
    """Open WebUI が取り出したファイルの本文。長すぎるときは断片の前後だけを返す。"""
    import re
    if not isinstance(fid, str) or not re.fullmatch(r"[0-9a-fA-F-]{8,64}", fid):
        raise ValueError("ファイルを特定できません。")
    text = _request("/api/v1/files/" + fid + "/data/content", timeout=60).get("content") or ""
    limit = 300000
    if len(text) <= limit:
        return {"text": text, "offset": 0}
    at = max(0, text.find((excerpt or "")[:40])) if excerpt else 0
    start = max(0, min(at - limit // 2, len(text) - limit))
    return {"text": text[start:start + limit], "offset": start}


def file_image(fid):
    """ナレッジの見出しの「原本：」に書いた画像ファイル（スキャン）。HG3ワードの「原本を見る」で表示する。"""
    import base64
    import re
    if not isinstance(fid, str) or not re.fullmatch(r"[0-9a-fA-F-]{8,64}", fid):
        raise ValueError("原本のファイルを特定できません。")
    try:
        key = KEY_FILE.read_text(encoding="utf-8-sig").strip().strip('"')
    except OSError:
        raise ValueError("Open WebUI のトークン（" + str(KEY_FILE) + "）が見つかりません。") from None
    request = urllib.request.Request(URL + "/api/v1/files/" + fid + "/content", None, {"Authorization": "Bearer " + key})
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    try:
        with opener.open(request, timeout=60) as response:
            kind = (response.headers.get("Content-Type") or "").split(";")[0].strip().lower()
            data = response.read(760001)
    except urllib.error.HTTPError as error:
        raise ValueError("原本を取り出せませんでした（HTTP %d）。" % error.code) from None
    except OSError:
        raise ValueError(SERVER + "（" + URL + "）に接続できません。") from None
    if kind not in ("image/jpeg", "image/png", "image/gif", "image/webp"):
        raise ValueError("原本が画像ではありません。")
    # 拡張機能へ返せるのは1回1MBまで。base64で増える分を見込んで、元の画像は約740KBまでにする
    if len(data) > 760000:
        raise ValueError("原本の画像が大きすぎて表示できません。")
    return {"mime": kind, "data": base64.b64encode(data).decode("ascii"), "url": URL + "/api/v1/files/" + fid + "/content"}


def models():
    """Open WebUI で使えるチャット用モデル。ワークスペースで作ったモデル（資料Q&A・叩き原稿など）を先に並べる。"""
    data = _request("/api/models", timeout=15)
    items = data.get("data", []) if isinstance(data, dict) else data
    out = [{"id": m["id"], "name": m.get("name") or m["id"], "custom": bool(m.get("info"))}
           for m in items if m.get("id") and "embed" not in m["id"].lower()]
    return {"items": sorted(out, key=lambda m: not m["custom"])}


GUIDE = """# 資料の使い方
下の「資料」は、質問に関係しそうな箇所を資料から抜き出したものです。抜き出しの先頭にある [n#m] が出典の番号です（n は資料、m はその資料の何番目の抜き出しか）。
- 資料に基づいて書いた文には、文末にその番号を [n#m] の形（半角の角かっこ）で付けてください。
- 質問がいくつかの話題を含むときは、話題ごとに関係する資料を使い、1つの資料に偏らないでください。
- 資料に書かれていないことは推測で補わず、そう書いてください。"""


def _model_settings(model):
    """ワークスペースで作ったモデルなら、元のモデル・指示文・ナレッジ・Temperature を読む。"""
    try:
        data = _request("/api/v1/models/model?id=" + urllib.parse.quote(model), timeout=15)
    except ValueError:
        data = None
    if not isinstance(data, dict) or not data.get("base_model_id"):
        return {"base": model, "system": "", "knowledge": [], "temperature": None}
    params = data.get("params") or {}
    meta = data.get("meta") or {}
    kn = [{"id": k["id"], "name": k.get("name") or ""} for k in meta.get("knowledge") or []
          if isinstance(k, dict) and k.get("id") and k.get("type", "collection") == "collection"]
    try:
        temperature = float(params["temperature"]) if params.get("temperature") not in (None, "") else None
    except (TypeError, ValueError):
        temperature = None
    return {"base": data["base_model_id"], "system": params.get("system") or "", "knowledge": kn,
            "temperature": temperature}


def _queries(messages):
    """最後の依頼から検索語を作る。元の文も必ず検索に使い、話題ごとの検索語を AI に作らせて足す。"""
    import re
    last = messages[-1]["content"]
    asked, attached = last, ""
    if "【依頼】" in last:
        head, asked = last.rsplit("【依頼】", 1)
        attached = head.replace("【選択した原稿】", "").strip()
    asked = asked.strip()
    queries = [asked[:1500]]
    recent = "\n".join(m["role"] + ": " + m["content"][:800] for m in messages[-5:-1])
    prompt = ("資料を検索して、次の依頼に答えます。検索語を3つ考え、JSON の文字列の配列だけを出力してください。"
              "依頼がいくつかの話題を含むときは、話題ごとに分けた検索語にしてください。説明は不要です。/no_think\n\n"
              + ("これまでの会話:\n" + recent + "\n\n" if recent else "")
              + ("依頼に添えた原稿:\n" + attached[:1200] + "\n\n" if attached else "") + "依頼:\n" + asked[:1500])
    try:
        data = _request("/api/chat/completions", {"model": QUERY_MODEL, "stream": False,
                        "messages": [{"role": "user", "content": prompt}]}, timeout=60)
        out = ((data.get("choices") or [{}])[0].get("message") or {}).get("content") or ""
        out = re.sub(r"<think>.*?</think>|<details[^>]*>.*?</details>", "", out, flags=re.S)
        found = re.search(r"\[.*?\]", out, re.S)
        for q in json.loads(found.group(0)) if found else []:
            if isinstance(q, str) and q.strip() and q.strip() not in queries:
                queries.append(q.strip()[:200])
    except (ValueError, KeyError, TypeError, IndexError):
        pass
    if attached:
        queries.append(attached[:1500])
    return queries[:5]


def _retrieve(collections, queries, total=20, per_file=4):
    """検索語ごと・ナレッジごとに探し、各検索語の上位から順に交互に取る。1つの資料からは per_file 個まで。"""
    from concurrent.futures import ThreadPoolExecutor

    def one(job):
        (cid, cname), query = job
        try:
            data = _request("/api/v1/retrieval/query/collection",
                            {"collection_names": [cid], "query": query, "k": total}, timeout=90)
        except ValueError:
            return []
        rows = zip(data.get("distances", [[]])[0], data.get("metadatas", [[]])[0], data.get("documents", [[]])[0])
        return [{"score": d, "meta": m or {}, "text": t or "", "knowledge": cname} for d, m, t in rows]

    jobs = [(c, q) for q in queries for c in collections]
    with ThreadPoolExecutor(max_workers=6) as pool:
        lists = [sorted(r, key=lambda x: -x["score"]) for r in pool.map(one, jobs)]
    picked, seen, count = [], set(), {}
    for rank in range(total):
        for rows in lists:
            if rank >= len(rows) or len(picked) >= total:
                continue
            row = rows[rank]
            meta = row["meta"]
            fid = meta.get("file_id") or meta.get("name") or ""
            key = (fid, row["text"][:120])
            if key in seen or count.get(fid, 0) >= per_file:
                continue
            seen.add(key)
            count[fid] = count.get(fid, 0) + 1
            picked.append(row)
    return picked


QUERY_MODEL = "qwen3:8b"


def chat(model, messages, knowledge=None):
    """Open WebUI のモデルに会話を送る。資料の検索はここで行う（検索語を話題ごとに分け、1つの資料に偏らないように選ぶ）。
    モデルの指示文・ナレッジ・Temperature は Open WebUI のワークスペースの設定を使う。knowledge を指定するとそのナレッジも加える。"""
    import re
    if not isinstance(model, str) or not re.fullmatch(r"[\w.:/-]{1,120}", model):
        raise ValueError("モデルを選んでください。")
    if not isinstance(messages, list) or not messages or len(messages) > 60:
        raise ValueError("会話の内容を確認してください。")
    clean = []
    for m in messages:
        if not isinstance(m, dict) or m.get("role") not in ("user", "assistant") or not isinstance(m.get("content"), str):
            raise ValueError("会話の内容を確認してください。")
        clean.append({"role": m["role"], "content": m["content"][:30000]})
    if clean[-1]["role"] != "user":
        raise ValueError("会話の内容を確認してください。")
    settings = _model_settings(model)
    collections = [(k["id"], k["name"]) for k in settings["knowledge"]]
    if knowledge:
        names = {k["id"]: k["name"] for k in globals()["knowledge"]()["items"]}
        for cid in _collections(knowledge):
            if cid not in [c for c, _ in collections]:
                collections.append((cid, names.get(cid, "")))
    queries, rows = [], []
    if collections:
        queries = _queries(clean)
        rows = _retrieve(collections, queries)
    files, order = {}, []
    for row in rows:
        meta = row["meta"]
        fid = meta.get("file_id") or meta.get("name") or ""
        if fid not in files:
            order.append(fid)
            files[fid] = {"n": len(order), "name": meta.get("name") or meta.get("source") or "",
                          "file_id": meta.get("file_id") or "", "knowledge": row["knowledge"], "chunks": []}
        files[fid]["chunks"].append(row["text"][:4000])
    system = settings["system"].strip()
    if files:
        blocks = []
        for fid in order:
            f = files[fid]
            for m, text in enumerate(f["chunks"], 1):
                blocks.append("[%d#%d] 資料名：%s\n%s" % (f["n"], m, f["name"], text))
        system = (system + "\n\n" if system else "") + GUIDE + "\n\n# 資料\n\n" + "\n\n---\n\n".join(blocks)
    body = {"model": settings["base"], "stream": False,
            "messages": ([{"role": "system", "content": system}] if system else []) + clean}
    if settings["temperature"] is not None:
        body["temperature"] = settings["temperature"]
    data = _request("/api/chat/completions", body, timeout=900)
    text = ((data.get("choices") or [{}])[0].get("message") or {}).get("content") or ""
    text = re.sub(r"<details[^>]*>.*?</details>\s*", "", text, flags=re.S).strip()
    text = re.sub(r"【(\d+(?:#\d+)?)(?:†[^】]*)?】", r"[\1]", text)
    if not text:
        raise ValueError("回答がありません。")
    return {"text": text, "model": model, "queries": queries, "sources": [files[f] for f in order]}
