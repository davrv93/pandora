"""Adaptador HTTP al contenedor Paisajes (MiniDance) ya desplegado en /paisajes/ (PANDORA_PAISAJES_URL, por defecto :18803).

API real de Paisajes (paisajes/web.py, stdlib):
  POST /api/crear      {"texto", "ingles": true, "semilla"?, "dur": 2|4}  -> 200 <publico> | 400 {"error"} | 409 (ya tienes uno en fila, trae "id")
                                                                            | 429 (fila llena)
  GET  /api/trabajo/<id>  -> {"id","estado": "en_fila"|"generando"|"listo"|"error","antes","espera_s","avance": 0..1,"video": "v/<id>.mp4","error"}
  GET  /v/<id>.mp4     -> el MP4 (16:9 o cuadrado segun el motor)
  GET  /api/galeria    -> {"videos","en_fila","traductor","listo"}   (se usa para saber si esta vivo)
Paisajes solo deja un pedido en fila por IP: nuestras llamadas salen siempre de la misma IP, y la fila pesada de Pandora ya es de uno
a uno, asi que solo choca con el uso publico de /paisajes/ (se reintenta con espera).
"""
import json
import random
import time
import urllib.error
import urllib.request

from .. import config
from ..errores import ErrorMotor
from ..medios import FORMATOS_TRABAJO, sonda
from .base import A709, ETIQUETAS_709, Resultado, ffmpeg

NOMBRE = "paisaje"
MAX_BYTES = 80 * 1024 * 1024


def _pedir(ruta, datos=None, timeout=10):
    url = config.CFG.paisajes_url + ruta
    req = urllib.request.Request(url, data=None if datos is None else json.dumps(datos).encode(),
                                 headers={"Content-Type": "application/json", "User-Agent": "pandora-api"})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return r.status, json.loads(r.read(1 << 20) or b"{}")
    except urllib.error.HTTPError as e:
        try:
            cuerpo = json.loads(e.read(1 << 16) or b"{}")
        except ValueError:
            cuerpo = {}
        return e.code, cuerpo
    except (urllib.error.URLError, OSError, ValueError):
        return 0, {}


_vivo = (0.0, False)


def disponible():
    """¿Responde el contenedor Paisajes y tiene sus pesos? Se consulta como mucho cada 10 s."""
    global _vivo
    if config.CFG.simulado:
        return True
    if time.time() - _vivo[0] < 10:
        return _vivo[1]
    cod, d = _pedir("/api/galeria", timeout=2)
    _vivo = (time.time(), cod == 200 and bool(d.get("listo")))
    return _vivo[1]


def _etapa(avance):
    if avance < 0.08:
        return "Leyendo tu idea"
    if avance < 0.9:
        return "Pintando"
    return "Dando movimiento"


def _bajar(video, destino):
    url = config.CFG.paisajes_url + "/" + video.lstrip("/")
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "pandora-api"}), timeout=60) as r, open(destino, "wb") as f:
            total = 0
            while True:
                b = r.read(1 << 16)
                if not b:
                    break
                total += len(b)
                if total > MAX_BYTES:
                    raise ErrorMotor("El video de Paisajes salió demasiado grande.")
                f.write(b)
    except (urllib.error.URLError, OSError):
        raise ErrorMotor("No pude traer el video de Paisajes. Inténtalo otra vez.")


def _generar(trabajo, progreso):
    """Pide el video a Paisajes y lo espera. Devuelve la ruta del MP4 original (en la carpeta de archivos, temporal)."""
    en = trabajo.params["en"]
    ini = time.time()
    cuerpo = {"texto": en, "ingles": True, "semilla": random.randrange(100000), "dur": config.CFG.paisajes_dur}
    jid = None
    progreso(0.03, "Esperando turno")
    while jid is None:
        if trabajo.cancelado():
            raise ErrorMotor("Se canceló.", "cancelado")
        cod, d = _pedir("/api/crear", cuerpo, timeout=15)
        if cod == 200:
            jid = d["id"]
            if d.get("estado") == "listo":
                return d
        elif cod == 409 and d.get("id"):
            jid = d["id"]          # ya habia un pedido nuestro en Paisajes: se sigue ese
        elif cod == 400:
            msj = d.get("error") or "Paisajes no entendió esa idea."
            raise ErrorMotor(msj, "invalido")
        elif cod in (429, 409):
            if time.time() - ini > config.CFG.paisajes_espera:
                raise ErrorMotor("Paisajes está muy ocupado ahora. Inténtalo en unos minutos.", "ocupado")
            time.sleep(5)
        else:
            raise ErrorMotor("Paisajes no responde ahora. Inténtalo en unos minutos.", "ocupado")
    errores = 0
    while True:
        if trabajo.cancelado():
            raise ErrorMotor("Se canceló.", "cancelado")
        if time.time() - ini > config.CFG.paisajes_espera:
            raise ErrorMotor("Paisajes tardó demasiado. Inténtalo otra vez.", "ocupado")
        cod, d = _pedir("/api/trabajo/" + str(jid), timeout=10)
        if cod != 200:
            errores += 1
            if errores > 6:
                raise ErrorMotor("Perdí el hilo con Paisajes. Inténtalo otra vez.", "ocupado")
            time.sleep(2)
            continue
        errores = 0
        est = d.get("estado")
        if est == "listo":
            return d
        if est == "error":
            raise ErrorMotor(d.get("error") or "No se pudo crear el video. Prueba con otra idea.")
        if est == "en_fila":
            progreso(0.05, "En la fila de Paisajes (%s antes)" % d.get("antes", 0) if d.get("antes") else "Esperando turno")
        else:
            a = float(d.get("avance") or 0)
            progreso(0.1 + 0.75 * a, _etapa(a))
        time.sleep(2)


def crear(trabajo, progreso):
    W, H = FORMATOS_TRABAJO[trabajo.params["formato"]]
    publico = _generar(trabajo, progreso)
    id_orig, orig = trabajo.salida("mp4")
    try:
        progreso(0.86, "Trayendo tu video")
        _bajar(publico.get("video") or "v/%s.mp4" % publico["id"], orig)
        # encuadre al formato pedido: cubrir y recortar al centro (sin deformar)
        cubrir = "scale=%d:%d:force_original_aspect_ratio=increase:flags=lanczos,crop=%d:%d,setsar=1" % (W, H, W, H)
        if trabajo.tipo == "imagen":
            progreso(0.92, "Eligiendo el cuadro")
            dur = sonda(orig).get("duracion") or 2.0
            id_, ruta = trabajo.salida("jpg")
            ffmpeg(["-ss", "%.3f" % (dur / 2), "-i", orig, "-frames:v", "1", "-vf", cubrir, "-q:v", "2", ruta])
            return Resultado(ruta, "image/jpeg", W, H, None, "Cuadro de un video de paisaje", "imagen")
        progreso(0.92, "Ajustando al formato")
        id_, ruta = trabajo.salida("mp4")
        ffmpeg(["-i", orig, "-vf", cubrir + "," + A709, "-an", "-c:v", "libx264", "-preset", "veryfast", "-crf", "18", *ETIQUETAS_709,
                "-movflags", "+faststart", "-threads", str(config.CFG.hilos), ruta])
        info = sonda(ruta)
        return Resultado(ruta, "video/mp4", W, H, info.get("duracion"), "Video de paisaje", "video")
    finally:
        orig.unlink(missing_ok=True)
