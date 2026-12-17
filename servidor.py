"""Servidor local para el monstruito. Uso: python servidor.py  (abre el navegador solo).

Sirve esta carpeta en http://localhost:8765 con soporte de pedidos parciales (Range),
que necesitan las librerías para leer archivos de modelos grandes.
"""
import http.server
import os
import re
import socketserver
import threading
import webbrowser

PUERTO = 8765
CARPETA = os.path.dirname(os.path.abspath(__file__))


class Manejador(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map,
                      ".js": "text/javascript", ".mjs": "text/javascript",
                      ".wasm": "application/wasm", ".json": "application/json",
                      ".woff2": "font/woff2", ".onnx": "application/octet-stream",
                      ".safetensors": "application/octet-stream", ".gguf": "application/octet-stream"}

    def __init__(self, *a, **k):
        super().__init__(*a, directory=CARPETA, **k)

    def end_headers(self):
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def do_GET(self):
        rango = self.headers.get("Range")
        ruta = self.translate_path(self.path)
        m = re.match(r"bytes=(\d*)-(\d*)$", rango or "")
        if not m or not os.path.isfile(ruta):
            return super().do_GET()
        total = os.path.getsize(ruta)
        ini, fin = m.groups()
        if ini == "":
            ini, fin = max(0, total - int(fin)), total - 1
        else:
            ini, fin = int(ini), (int(fin) if fin else total - 1)
        fin = min(fin, total - 1)
        if ini > fin:
            self.send_response(416)
            self.send_header("Content-Range", f"bytes */{total}")
            self.end_headers()
            return
        self.send_response(206)
        self.send_header("Content-Type", self.guess_type(ruta))
        self.send_header("Content-Range", f"bytes {ini}-{fin}/{total}")
        self.send_header("Content-Length", str(fin - ini + 1))
        self.end_headers()
        with open(ruta, "rb") as f:
            f.seek(ini)
            falta = fin - ini + 1
            while falta > 0:
                trozo = f.read(min(1 << 20, falta))
                if not trozo:
                    break
                self.wfile.write(trozo)
                falta -= len(trozo)

    def log_message(self, *a):
        pass


class Servidor(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True
    allow_reuse_address = True


if __name__ == "__main__":
    url = f"http://localhost:{PUERTO}/"
    with Servidor(("127.0.0.1", PUERTO), Manejador) as s:
        print(f"Monstruito en {url}  (cerrá esta ventana para apagarlo)")
        threading.Timer(0.8, lambda: webbrowser.open(url)).start()
        s.serve_forever()
