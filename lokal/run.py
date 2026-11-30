from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from datetime import datetime
from urllib.parse import urlsplit
from pathlib import Path
import json, webbrowser, os
from threading import Timer

ROOT = Path(__file__).resolve().parents[1]
CONFIG = json.loads((ROOT / "app" / "path.json").read_text(encoding="utf-8"))
os.chdir(ROOT / CONFIG["development"]["root"])
reload_count = 0

class Handler(SimpleHTTPRequestHandler):
    def do_GET(self):
        global reload_count
        if urlsplit(self.path).path in ("/", "/" + CONFIG["entry"]["index"]):
            reload_count += 1
            label = "START" if reload_count == 1 else f"RELOAD {reload_count - 1}"
            print(f"\n{'=' * 50}\n{label}  |  {datetime.now():%d-%m-%Y %H:%M:%S}\n{'=' * 50}", flush=True)
        super().do_GET()

port = CONFIG["development"]["server"]["port"]
server = ThreadingHTTPServer((CONFIG["development"]["server"]["host"], port), Handler)
url = f"http://localhost:{port}"
print(f"Server berjalan di {url}", flush=True)
Timer(1, lambda: webbrowser.open(url)).start()
server.serve_forever()
