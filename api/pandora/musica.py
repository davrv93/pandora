"""Catalogo de musica del servidor (E7-A3): api/musica/<pista_id>.(mp3|m4a|ogg|wav). pista_id = nombre de archivo sin extension."""
import re
from pathlib import Path

from . import config
from .medios import sonda
from .errores import ErrorApi

_RE = re.compile(r"^[a-z0-9][a-z0-9_-]{0,63}$")
EXT = (".mp3", ".m4a", ".ogg", ".wav", ".opus")


def buscar(pista_id):
    """Info {"ruta","clase":"audio","duracion"} de una pista del catalogo, o None."""
    if not isinstance(pista_id, str) or not _RE.match(pista_id):
        return None
    for ext in EXT:
        ruta = Path(config.CFG.musica) / (pista_id + ext)
        if ruta.is_file():
            try:
                dur = sonda(ruta).get("duracion")
            except ErrorApi:
                return None
            return {"ruta": ruta, "clase": "audio", "duracion": dur, "audio": True}
    return None


def listar():
    d = Path(config.CFG.musica)
    if not d.is_dir():
        return []
    return sorted(p.stem for p in d.iterdir() if p.suffix.lower() in EXT and _RE.match(p.stem))


MIMES = {".mp3": "audio/mpeg", ".m4a": "audio/mp4", ".ogg": "audio/ogg", ".wav": "audio/wav", ".opus": "audio/ogg"}


def mime(ruta):
    return MIMES.get(Path(ruta).suffix.lower(), "application/octet-stream")


def catalogo():
    """[{id, nombre, url, duracion, mime}] para el editor. El nombre sale de <id>.json si existe (ficha de procedencia)."""
    import json
    out = []
    for pid in listar():
        info = buscar(pid)
        if not info:
            continue
        nombre = pid
        ficha = Path(config.CFG.musica) / (pid + ".json")
        if ficha.is_file():
            try:
                nombre = json.loads(ficha.read_text(encoding="utf-8")).get("nombre") or pid
            except (ValueError, OSError):
                pass
        out.append({"id": pid, "nombre": nombre, "url": "/pandora/api/musica/" + pid, "duracion": info["duracion"],
                    "mime": mime(info["ruta"])})
    return out
