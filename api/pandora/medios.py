"""Utilidades de archivos y medios: ffprobe, tipos por firma (no por extension), ids y rutas seguras."""
import json
import re
import secrets
import subprocess
from pathlib import Path

from . import config
from .errores import ErrorApi

RE_ID = re.compile(r"^[a-f0-9]{32}$")
MAX_PIXELES = 40_000_000
FORMATOS = {"9:16": (1080, 1920), "1:1": (1080, 1080), "16:9": (1920, 1080)}
# resolucion de los trabajos generados (video/animar): el render final del editor sale a 1080 de lado corto
FORMATOS_TRABAJO = {"9:16": (720, 1280), "1:1": (720, 720), "16:9": (1280, 720)}


def nuevo_id():
    return secrets.token_hex(16)


def id_valido(x):
    return isinstance(x, str) and bool(RE_ID.match(x))


def ruta_archivo(nombre):
    """Ruta absoluta dentro de la carpeta de archivos. `nombre` lo genera el servidor (id + extension), nunca el cliente."""
    if not re.fullmatch(r"[a-f0-9]{32}\.[a-z0-9]{2,5}", nombre):
        raise ValueError("nombre de archivo no valido")
    return config.CFG.archivos / nombre


def tipo_por_firma(datos):
    """('imagen'|'audio'|None, extension, mime) mirando los primeros bytes."""
    h = datos[:16]
    if h[:3] == b"\xff\xd8\xff":
        return "imagen", "jpg", "image/jpeg"
    if h[:8] == b"\x89PNG\r\n\x1a\n":
        return "imagen", "png", "image/png"
    if h[:4] == b"RIFF" and h[8:12] == b"WEBP":
        return "imagen", "webp", "image/webp"
    if h[:4] == b"RIFF" and h[8:12] == b"WAVE":
        return "audio", "wav", "audio/wav"
    if h[:4] == b"OggS":
        return "audio", "ogg", "audio/ogg"
    if h[:4] == b"\x1aE\xdf\xa3":
        return "audio", "webm", "audio/webm"
    if h[4:8] == b"ftyp":
        return "audio", "mp4", "audio/mp4"
    return None, None, None


def sonda(ruta, timeout=20):
    """Devuelve {"ancho","alto","duracion","audio":bool,"video":bool} usando ffprobe, o lanza ErrorApi invalido."""
    try:
        r = subprocess.run([config.CFG.ffprobe, "-v", "error", "-print_format", "json", "-show_format", "-show_streams", str(ruta)],
                           capture_output=True, text=True, timeout=timeout, stdin=subprocess.DEVNULL)
        d = json.loads(r.stdout or "{}")
    except (OSError, subprocess.TimeoutExpired, ValueError):
        raise ErrorApi("invalido", "No pude leer ese archivo.")
    if r.returncode != 0 or not d.get("streams"):
        raise ErrorApi("invalido", "No pude leer ese archivo.")
    v = next((s for s in d["streams"] if s.get("codec_type") == "video"), None)
    a = next((s for s in d["streams"] if s.get("codec_type") == "audio"), None)
    dur = None
    for fuente in (d.get("format", {}), v or {}, a or {}):
        try:
            x = float(fuente.get("duration"))
            if x > 0:
                dur = x
                break
        except (TypeError, ValueError):
            pass
    out = {"ancho": None, "alto": None, "duracion": dur, "audio": a is not None, "video": v is not None}
    if v:
        out["ancho"], out["alto"] = int(v.get("width") or 0) or None, int(v.get("height") or 0) or None
    return out


def duracion_aprox(ruta):
    try:
        return sonda(ruta).get("duracion")
    except ErrorApi:
        return None
