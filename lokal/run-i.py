from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from datetime import datetime
from urllib.parse import urlsplit
from pathlib import Path
import json, webbrowser, os, subprocess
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

def open_private(url):
    for exe, flag in [
        (r"C:\Program Files\Google\Chrome\Application\chrome.exe", "--incognito"),
        (r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe", "--incognito"),
        (r"C:\Program Files\Microsoft\Edge\Application\msedge.exe", "--inprivate"),
        (r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe", "--inprivate"),
    ]:
        if os.path.isfile(exe):
            return subprocess.Popen([exe, flag, "--new-window", url])
    webbrowser.open(url)

port = CONFIG["development"]["server"]["port"]
server = ThreadingHTTPServer((CONFIG["development"]["server"]["host"], port), Handler)
url = f"http://localhost:{port}"
print(f"Server berjalan di {url}", flush=True)
Timer(1, lambda: open_private(url)).start()
server.serve_forever()