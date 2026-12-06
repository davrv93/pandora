"""Utilidades de las pruebas: servidor real en un hilo (puerto libre, datos temporales) y un cliente HTTP minimo."""
import http.server
import json
import os
import shutil
import subprocess
import sys
import tempfile
import threading
import unittest
import urllib.error
import urllib.request
import uuid
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[1]
if str(RAIZ) not in sys.path:
    sys.path.insert(0, str(RAIZ))

TEMP = None


def ffmpeg(*args):
    subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-y", *[str(a) for a in args]], check=True)


def ffprobe(ruta):
    r = subprocess.run(["ffprobe", "-v", "error", "-print_format", "json", "-show_format", "-show_streams", str(ruta)],
                       capture_output=True, text=True, check=True)
    return json.loads(r.stdout)


def hay_pillow():
    try:
        import PIL  # noqa: F401
        return True
    except ImportError:
        return False


class Cliente:
    def __init__(self, base, cookie=None):
        self.base, self.cookie = base, cookie

    def _pedir(self, metodo, ruta, datos=None, cabeceras=None, crudo=False):
        h = dict(cabeceras or {})
        if self.cookie:
            h["Cookie"] = "lms_session=" + self.cookie
        req = urllib.request.Request(self.base + ruta, data=datos, headers=h, method=metodo)
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                cuerpo = r.read()
                return r.status, (cuerpo if crudo else json.loads(cuerpo or b"null")), r.headers
        except urllib.error.HTTPError as e:
            cuerpo = e.read()
            e.close()
            try:
                return e.code, (cuerpo if crudo else json.loads(cuerpo or b"null")), e.headers
            except ValueError:
                return e.code, cuerpo, e.headers

    def get(self, ruta, **k):
        return self._pedir("GET", ruta, **k)

    def post(self, ruta, cuerpo, cabeceras=None):
        h = {"Content-Type": "application/json"}
        h.update(cabeceras or {})
        return self._pedir("POST", ruta, json.dumps(cuerpo).encode(), h)

    def borrar(self, ruta):
        return self._pedir("DELETE", ruta)

    def subir(self, nombre, datos, campo="archivo"):
        limite = "----pandora" + uuid.uuid4().hex
        cuerpo = (("--%s\r\nContent-Disposition: form-data; name=\"%s\"; filename=\"%s\"\r\nContent-Type: application/octet-stream\r\n\r\n"
                   % (limite, campo, nombre)).encode() + datos + ("\r\n--%s--\r\n" % limite).encode())
        return self._pedir("POST", "/subir", cuerpo, {"Content-Type": "multipart/form-data; boundary=" + limite})

    def esperar(self, id_, hasta=120):
        import time
        fin = time.time() + hasta
        while time.time() < fin:
            c, t, _ = self.get("/trabajos/" + id_)
            if t["estado"] in ("listo", "error"):
                return t
            time.sleep(0.2)
        raise TimeoutError(id_)


class Entorno:
    """Prepara variables de entorno, carpeta temporal y servidor. Uso: with Entorno(**env) as e: e.cliente"""

    def __init__(self, **env):
        # Sin ruta de curso por defecto (todo abierto); test_curso.py la prueba aparte.
        self.env = {"PANDORA_SIN_LMS": "1", "PANDORA_MOTOR_SIMULADO": "1", "PANDORA_SIM_PAUSA": "0.02", "PANDORA_CURSO": "abierta",
                    **{k: str(v) for k, v in env.items()}}

    def __enter__(self):
        from pandora import config, servidor, sesion
        self.previo = {k: os.environ.get(k) for k in list(self.env) + ["PANDORA_DATOS"]}
        self.tmp = tempfile.mkdtemp(prefix="pandora-prueba-")
        os.environ.update(self.env)
        os.environ["PANDORA_DATOS"] = self.tmp
        config.recargar()
        sesion.limpiar_cache()
        servidor.reiniciar_estado()
        self.srv = servidor.crear_servidor("127.0.0.1", 0)
        self.hilo = threading.Thread(target=self.srv.serve_forever, daemon=True)
        self.hilo.start()
        self.base = "http://127.0.0.1:%d/pandora/api" % self.srv.server_address[1]
        self.cliente = Cliente(self.base)
        self.servidor = servidor
        self.estado = servidor.estado()
        return self

    def __exit__(self, *a):
        self.srv.shutdown()
        self.srv.server_close()
        self.servidor.reiniciar_estado()
        for k, v in self.previo.items():
            if v is None:
                os.environ.pop(k, None)
            else:
                os.environ[k] = v
        from pandora import config
        config.recargar()
        shutil.rmtree(self.tmp, ignore_errors=True)


def png_prueba(ruta, ancho=640, alto=480):
    """Imagen de prueba con detalle (testsrc2 de ffmpeg)."""
    ffmpeg("-f", "lavfi", "-i", "testsrc2=s=%dx%d:d=1" % (ancho, alto), "-frames:v", "1", ruta)
    return Path(ruta).read_bytes()


def audio_prueba(ruta, seg=2.0, frec=300):
    ffmpeg("-f", "lavfi", "-i", "sine=frequency=%d:duration=%s" % (frec, seg), "-c:a", "libopus", ruta)
    return Path(ruta).read_bytes()


class FalsoLMS(http.server.BaseHTTPRequestHandler):
    """Servidor falso de /api/v1/me: la cookie `buena1234` es Ana (id u-ana); `otra5678` es Beto; cualquier otra da 401."""
    llamadas = 0

    def log_message(self, *a):
        pass

    def do_GET(self):
        FalsoLMS.llamadas += 1
        c = self.headers.get("Cookie", "")
        usuarios = {"lms_session=buena1234": {"id": "u-ana", "name": "Ana", "email": "ana@x"},
                    "lms_session=otra5678": {"id": "u-beto", "name": "Beto", "email": "beto@x"}}
        if self.path == "/api/v1/me" and c in usuarios:
            cuerpo = json.dumps(usuarios[c]).encode()
            self.send_response(200)
        else:
            cuerpo = b'{"error":"no"}'
            self.send_response(401)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(cuerpo)))
        self.end_headers()
        self.wfile.write(cuerpo)


def levantar(handler):
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv
