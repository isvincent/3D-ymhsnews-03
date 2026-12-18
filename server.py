# -*- coding: utf-8 -*-
"""
楊梅高中歷年新聞剪輯 3D 典藏館 - 雲端硬碟同步與本地伺服器
支援即時從 Google 雲端硬碟公開資料夾同步新增的年份資料夾、日期_主題.pdf 檔案與校徽.jpg
"""
import os
import re
import json
import time
import urllib.request
from html import unescape
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from concurrent.futures import ThreadPoolExecutor

ROOT_FOLDER_ID = "13BCUSDr706Oahv922mA8EaUQfSoAPxsb"
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(BASE_DIR, "data")

CATEGORY_RULES = [
    ("繁星升學", ["繁星", "學測", "錄取", "放榜", "會考", "入學", "志願", "統測", "指考", "榜首", "台大", "免試", "薦送"]),
    ("體育競技", ["運", "田徑", "跆拳", "柔道", "角力", "棒球", "游泳", "標槍", "摘金", "金牌", "國手", "錦標賽", "球", "賽"]),
    ("藝文展演", ["管樂", "音樂", "畫家", "藝術", "美展", "發表會", "仙旅奇緣", "合唱", "表演", "儀隊", "閱讀", "棋士"]),
    ("科學雙語", ["科學", "骨牌", "雙語", "遠距", "線上學習", "外師", "創客", "科展", "資訊", "AI", "數位"]),
    ("校園建設", ["大樓", "完工", "校長", "專訪", "頂尖高中", "資源", "校慶", "畢業", "開學"]),
]


def classify_topic(title: str) -> str:
    for cat, keywords in CATEGORY_RULES:
        for kw in keywords:
            if kw in title:
                return cat
    return "校園綜合"


def parse_filename(filename: str, fallback_year: int):
    """解析『日期_主題.pdf』格式（相容各種分隔符號與無底線情況）"""
    stem, ext = os.path.splitext(filename.strip())
    ext_clean = ext.lstrip(".").lower() or "pdf"

    # 匹配開頭日期：例如 2024.01.01_主題、2026.11.8主題、20211018_主題、2019-03-16_主題
    m = re.match(r"^(\d{4})[.\-/年]?(\d{1,2})[.\-/月]?(\d{1,2})[日]?[_\s\-　]*(.*)$", stem)
    if m:
        y, mo, d, topic = m.group(1), int(m.group(2)), int(m.group(3)), m.group(4).strip()
        date_str = f"{y}.{mo:02d}.{d:02d}"
        topic_str = topic.lstrip("_- 　") if topic else stem
    else:
        # 次要匹配：底線分割
        if "_" in stem:
            parts = stem.split("_", 1)
            date_str = parts[0].strip()
            topic_str = parts[1].strip() or stem
        else:
            date_str = f"{fallback_year}"
            topic_str = stem

    # 清理多餘底線讓標題更易讀，同時保留原檔名
    display_title = re.sub(r"_+", " ", topic_str).strip()
    return {
        "date": date_str,
        "title": display_title,
        "category": classify_topic(display_title),
        "ext": ext_clean,
    }


def fetch_embedded_html(folder_id: str) -> str:
    url = f"https://drive.google.com/embeddedfolderview?id={folder_id}#list"
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)"})
    with urllib.request.urlopen(req, timeout=25) as resp:
        return resp.read().decode("utf-8", "ignore")


def parse_flip_entries(html: str):
    entries = []
    pattern = r'<div class="flip-entry" id="entry-([^"]+)"[^>]*>(.*?)(?=<div class="flip-entry"|<script|</body>)'
    for m in re.finditer(pattern, html, re.S):
        eid = m.group(1)
        block = m.group(2)
        href_m = re.search(r'href="([^"]+)"', block)
        title_m = re.search(r'<div class="flip-entry-title">(.*?)</div>', block, re.S)
        href = unescape(href_m.group(1)) if href_m else ""
        title = unescape(title_m.group(1)).strip() if title_m else ""
        is_folder = "/folders/" in href
        entries.append({
            "id": eid,
            "title": title,
            "href": href,
            "is_folder": is_folder
        })
    return entries


def build_archive_payload(raw_root_entries, year_folders_map):
    os.makedirs(DATA_DIR, exist_ok=True)

    # 檢查根目錄是否有公開的 校徽.jpg / 校徽.png，若有則自動下載更新本地校徽
    emblem_Drive_id = None
    for entry in raw_root_entries:
        if not entry["is_folder"] and "校徽" in entry["title"]:
            emblem_Drive_id = entry["id"]
            try:
                dl_url = f"https://drive.google.com/uc?export=download&id={emblem_Drive_id}"
                req = urllib.request.Request(dl_url, headers={"User-Agent": "Mozilla/5.0"})
                img_bytes = urllib.request.urlopen(req, timeout=15).read()
                if len(img_bytes) > 500:
                    with open(os.path.join(BASE_DIR, "校徽.jpg"), "wb") as ef:
                        ef.write(img_bytes)
            except Exception as exc:
                print(f"[提示] 雲端校徽下載略過，使用本地校徽.jpg: {exc}")

    years_list = []
    category_counts = {}
    total_articles = 0

    for folder_title, info in year_folders_map.items():
        ym = re.search(r"(\d{4})", folder_title)
        if not ym:
            continue
        year_num = int(ym.group(1))
        items_out = []
        for it in info["items"]:
            if it["is_folder"]:
                continue
            parsed = parse_filename(it["title"], year_num)
            fid = it["id"]
            cat = parsed["category"]
            category_counts[cat] = category_counts.get(cat, 0) + 1
            items_out.append({
                "id": fid,
                "fileName": it["title"],
                "date": parsed["date"],
                "title": parsed["title"],
                "category": cat,
                "ext": parsed["ext"],
                "previewUrl": f"https://drive.google.com/file/d/{fid}/preview",
                "viewUrl": f"https://drive.google.com/file/d/{fid}/view",
                "downloadUrl": f"https://drive.google.com/uc?export=download&id={fid}"
            })

        # 依日期排序
        items_out.sort(key=lambda x: (x["date"], x["fileName"]))
        total_articles += len(items_out)
        years_list.append({
            "year": year_num,
            "label": f"{year_num}年",
            "folderId": info["id"],
            "folderUrl": f"https://drive.google.com/drive/folders/{info['id']}",
            "isFuture": False,
            "count": len(items_out),
            "items": items_out
        })

    years_list.sort(key=lambda x: x["year"])

    # 自動補齊中間可能缺失的歷史年份，並永遠往後保留未來 10 年的預留抽屜
    if years_list:
        min_year = years_list[0]["year"]
        max_existing_year = years_list[-1]["year"]
    else:
        min_year = 2009
        max_existing_year = 2026

    existing_map = {y["year"]: y for y in years_list}
    complete_years = []
    for y in range(min_year, max_existing_year + 11):
        if y in existing_map:
            complete_years.append(existing_map[y])
        else:
            is_future = y > max_existing_year
            complete_years.append({
                "year": y,
                "label": f"{y}年",
                "folderId": None,
                "folderUrl": f"https://drive.google.com/drive/folders/{ROOT_FOLDER_ID}",
                "isFuture": is_future,
                "count": 0,
                "items": []
            })

    payload = {
        "schoolName": "桃園市立楊梅高級中等學校",
        "archiveTitle": "楊梅高中歷年新聞剪輯 3D 數位典藏館",
        "rootFolderId": ROOT_FOLDER_ID,
        "rootFolderUrl": f"https://drive.google.com/drive/folders/{ROOT_FOLDER_ID}",
        "emblemFile": "校徽.jpg",
        "emblemDriveId": emblem_Drive_id,
        "lastSyncedAt": time.strftime("%Y-%m-%d %H:%M:%S"),
        "minYear": min_year,
        "maxExistingYear": max_existing_year,
        "futureReserveYears": 10,
        "maxDrawerYear": max_existing_year + 10,
        "totalArticles": total_articles,
        "categoryStats": category_counts,
        "years": complete_years
    }

    json_path = os.path.join(DATA_DIR, "archive-data.json")
    js_path = os.path.join(DATA_DIR, "archive-data.js")
    with open(json_path, "w", encoding="utf-8") as jf:
        json.dump(payload, jf, ensure_ascii=False, indent=2)
    with open(js_path, "w", encoding="utf-8") as jsf:
        jsf.write("// 自動生成之楊梅高中歷年新聞剪輯資料庫（支援雲端動態擴充與未來10年預留抽屜）\n")
        jsf.write("window.YMHS_ARCHIVE_DATA = ")
        json.dump(payload, jsf, ensure_ascii=False, indent=2)
        jsf.write(";\n")

    return payload


def sync_from_google_drive():
    print(f"[同步] 正在連線至 Google 雲端硬碟資料夾 ({ROOT_FOLDER_ID})...")
    root_html = fetch_embedded_html(ROOT_FOLDER_ID)
    root_entries = parse_flip_entries(root_html)
    folders = [e for e in root_entries if e["is_folder"]]

    def _fetch_folder(f_entry):
        sub_html = fetch_embedded_html(f_entry["id"])
        sub_items = parse_flip_entries(sub_html)
        return f_entry["title"], {"id": f_entry["id"], "items": sub_items}

    year_folders_map = {}
    with ThreadPoolExecutor(max_workers=8) as pool:
        for title, data in pool.map(_fetch_folder, folders):
            year_folders_map[title] = data

    payload = build_archive_payload(root_entries, year_folders_map)
    print(f"[完成] 共同步 {len(payload['years'])} 個年份抽屜（含未來10年預留），總計 {payload['totalArticles']} 篇新聞剪輯。")
    return payload


class ArchiveHTTPRequestHandler(SimpleHTTPRequestHandler):
    extensions_map = {
        **SimpleHTTPRequestHandler.extensions_map,
        ".webmanifest": "application/manifest+json; charset=utf-8",
        ".js": "application/javascript; charset=utf-8",
        ".json": "application/json; charset=utf-8",
    }

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=BASE_DIR, **kwargs)

    def end_headers(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def do_GET(self):
        if self.path.startswith("/api/sync"):
            try:
                payload = sync_from_google_drive()
                body = json.dumps({"ok": True, "data": payload}, ensure_ascii=False).encode("utf-8")
                self.send_response(200)
                self.send_header("Content-Type", "application/json; charset=utf-8")
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                self.wfile.write(body)
            except Exception as exc:
                err = json.dumps({"ok": False, "error": str(exc)}, ensure_ascii=False).encode("utf-8")
                self.send_response(500)
                self.send_header("Content-Type", "application/json; charset=utf-8")
                self.send_header("Content-Length", str(len(err)))
                self.end_headers()
                self.wfile.write(err)
            return
        return super().do_GET()


if __name__ == "__main__":
    import argparse
    parser = argparse.ArgumentParser(description="楊梅高中新聞剪輯 3D 典藏館伺服器")
    parser.add_argument("--port", type=int, default=8090, help="HTTP 連接埠")
    parser.add_argument("--sync-only", action="store_true", help="僅執行一次雲端同步並更新資料檔")
    args = parser.parse_args()

    if args.sync_only:
        sync_from_google_drive()
    else:
        if not os.path.exists(os.path.join(DATA_DIR, "archive-data.js")):
            try:
                sync_from_google_drive()
            except Exception as e:
                print("[警告] 啟動同步失敗，將使用現有快取資料:", e)
        server = ThreadingHTTPServer(("0.0.0.0", args.port), ArchiveHTTPRequestHandler)
        print(f"楊梅高中 3D 新聞典藏館伺服器已啟動: http://localhost:{args.port}")
        server.serve_forever()
