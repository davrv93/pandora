"""Motor de voz: audio subido + preset -> audio modulado (ffmpeg, voz.py del agente de voz). Es un trabajo ligero."""
from .. import voz as _voz
from ..errores import ErrorMotor
from .base import Resultado

NOMBRE = "voz"


def presets():
    try:
        return [p["id"] for p in _voz.presets_disponibles()]
    except Exception:   # noqa: BLE001  el modulo de voz puede faltar o su json estar roto
        return ["kawaii", "gigante", "robot", "radio", "eco", "ardilla"]


def disponible():
    try:
        _voz.cargar_presets()
        return True
    except Exception:   # noqa: BLE001
        return False


def crear(trabajo, progreso):
    info = trabajo.archivo(trabajo.params["audio_id"])
    if info["clase"] != "audio":
        raise ErrorMotor("Eso no es un audio.", "invalido")
    id_, ruta = trabajo.salida("m4a")
    progreso(0.2, "Cambiando tu voz")
    try:
        r = _voz.render_voz(str(info["ruta"]), str(ruta), trabajo.params["preset"])
    except (_voz.ErrorVoz, ValueError, FileNotFoundError) as e:
        print("voz: %s" % e, flush=True)
        raise ErrorMotor("No pude cambiar esa voz. Prueba con otra grabación.")
    progreso(0.95, "Terminando")
    return Resultado(ruta, "audio/mp4", 0, 0, r.get("duracion"), "Voz «%s»" % trabajo.params["preset"], "audio")
