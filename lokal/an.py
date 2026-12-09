
import http.server
import socketserver
import threading
import webbrowser
import os
from pathlib import Path

# Folder proyek
ROOT = Path(__file__).resolve().parent.parent

# Port server
PORT = 3000

class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

try:
    server = socketserver.TCPServer(("127.0.0.1", PORT), Handler)
except OSError:
    print(f"Port {PORT} sedang digunakan.")
    input("Tekan Enter untuk keluar...")
    raise SystemExit

url = f"http://localhost:{PORT}/app/android/an.html"

threading.Thread(
    target=server.serve_forever,
    daemon=True
).start()

print(f"Membuka: {url}")
webbrowser.open(url)

try:
    input("Server aktif. Tekan Enter untuk menghentikan...")
finally:
    server.shutdown()
    server.server_close()
