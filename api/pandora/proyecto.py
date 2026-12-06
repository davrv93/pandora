"""Validacion estricta del Proyecto del editor (docs/CONTRATO_API.md). Espejo de validarProyecto de web/src/editor/proyecto.js.

`validar(p, resolver, musica)` devuelve un proyecto normalizado (numeros float, solo los campos conocidos) o lanza ErrorApi invalido.
 - resolver(archivo_id) -> {"clase": "imagen"|"video"|"audio", "duracion": s|None, ...} o None si no existe / no es del usuario.
 - musica(pista_id) -> idem o None.
"""
import json
import math
import re
from functools import lru_cache

from . import config, grafica
from .errores import ErrorApi
from .medios import FORMATOS, id_valido

ESTILOS = ("limpio", "globo", "titulo")
ANIMACIONES = ("aparecer", "subir", "maquina")
TRANSICIONES = ("fundido", "deslizar", "zoom")
PISTAS = ("clips", "texto", "stickers", "voz", "musica")
LIM = {"clips": 40, "texto": 40, "stickers": 60, "voz": 10, "musica": 5}
MAX_TEXTO = 200
TOL = 0.05


@lru_cache(maxsize=1)
def filtros():
    """{id: cadena de ffmpeg o None} desde filtros.json (generado desde web/src/editor/filtros.js)."""
    try:
        with open(config.AQUI / "filtros.json", encoding="utf-8") as f:
            d = json.load(f)["filtros"]
        return {k: (None if v.get("ffmpeg") in (None, "null") else v["ffmpeg"]) for k, v in d.items()}
    except (OSError, ValueError, KeyError):   # respaldo minimo: solo los filtros que se pueden calcular sin el archivo
        return {"natural": None, "bn": "colorchannelmixer=rr=0.299:rg=0.587:rb=0.114:gr=0.299:gg=0.587:gb=0.114:br=0.299:bg=0.587:bb=0.114"}


def _num(x):
    return isinstance(x, (int, float)) and not isinstance(x, bool) and math.isfinite(x)


def _en01(x):
    return _num(x) and 0 <= x <= 1


def _solo(o, claves, ctx, errores):
    if not isinstance(o, dict):
        errores.append("%s: debe ser un objeto" % ctx)
        return False
    for k in o:
        if k not in claves:
            errores.append("%s: campo desconocido «%s»" % (ctx, str(k)[:30]))
    return True


def _enc(o, ctx, errores):
    if not isinstance(o, dict) or not _en01(o.get("x")) or not _en01(o.get("y")) or not _num(o.get("zoom")) or not 1 <= o["zoom"] <= 3:
        errores.append("%s: encuadre inválido" % ctx)
        return None
    return {"x": float(o["x"]), "y": float(o["y"]), "zoom": float(o["zoom"])}


def validar(p, resolver, musica=lambda _id: None):
    e = []
    if not isinstance(p, dict):
        raise ErrorApi("invalido", "El proyecto no es válido.")
    _solo(p, ("version", "formato", "duracion", "pistas"), "proyecto", e)
    if p.get("version") != 1:
        e.append("version debe ser 1")
    if p.get("formato") not in FORMATOS:
        e.append("formato debe ser 9:16, 1:1 o 16:9")
    dur = p.get("duracion")
    if not _num(dur) or dur <= 0:
        e.append("duracion inválida")
    elif dur > config.CFG.max_render_seg:
        e.append("el video pasa de %d s" % config.CFG.max_render_seg)
    pi = p.get("pistas")
    if not isinstance(pi, dict):
        e.append("faltan las pistas")
        raise _fallo(e)
    _solo(pi, PISTAS, "pistas", e)
    for k in PISTAS:
        if not isinstance(pi.get(k), list):
            e.append("pistas.%s debe ser una lista" % k)
        elif len(pi[k]) > LIM[k]:
            e.append("hay demasiados elementos en %s (máximo %d)" % (k, LIM[k]))
    if e:
        raise _fallo(e)
    if not pi["clips"]:
        e.append("el proyecto no tiene clips")
    out = {"version": 1, "formato": p["formato"], "duracion": float(dur) if _num(dur) else 0.0,
           "pistas": {k: [] for k in PISTAS}}
    t = 0.0
    fl = filtros()
    for i, c in enumerate(pi["clips"]):
        x = "clip %d" % (i + 1)
        if not _solo(c, ("archivo_id", "desde", "hasta", "en", "velocidad", "volumen", "encuadre", "filtro", "ken_burns", "transicion_entrada"), x, e):
            continue
        if not id_valido(c.get("archivo_id")):
            e.append("%s: archivo_id inválido" % x)
            continue
        info = resolver(c["archivo_id"])
        if not info or info["clase"] not in ("imagen", "video"):
            e.append("%s: el archivo ya no está disponible" % x)
            continue
        if not (_num(c.get("desde")) and _num(c.get("hasta")) and c["desde"] >= 0 and c["hasta"] > c["desde"]):
            e.append("%s: desde/hasta inválidos" % x)
            continue
        if not (_num(c.get("velocidad")) and 0.5 <= c["velocidad"] <= 2):
            e.append("%s: velocidad fuera de 0,5–2" % x)
            continue
        if not _en01(c.get("volumen")):
            e.append("%s: volumen fuera de 0–1" % x)
            continue
        enc = _enc(c.get("encuadre"), x, e)
        if c.get("filtro") not in fl:
            e.append("%s: filtro desconocido" % x)
        kb = None
        if c.get("ken_burns") is not None:
            kbo = c["ken_burns"]
            if _solo(kbo, ("de", "a"), x + " (ken burns)", e):
                de, a = _enc(kbo.get("de"), x + " (ken burns de)", e), _enc(kbo.get("a"), x + " (ken burns a)", e)
                kb = {"de": de, "a": a} if de and a else None
        tr = None
        if c.get("transicion_entrada") is not None:
            to = c["transicion_entrada"]
            if _solo(to, ("tipo", "duracion"), x + " (transición)", e):
                if to.get("tipo") in TRANSICIONES and _num(to.get("duracion")) and 0 < to["duracion"] <= 3:
                    tr = {"tipo": to["tipo"], "duracion": float(to["duracion"])}
                else:
                    e.append("%s: transición inválida" % x)
        if info["clase"] == "video" and info.get("duracion") and c["hasta"] > info["duracion"] + TOL:
            e.append("%s: el recorte pasa del final del archivo" % x)
            continue
        if not _num(c.get("en")) or abs(c["en"] - t) > TOL:
            e.append("%s: «en» no sigue al clip anterior" % x)
        d = (c["hasta"] - c["desde"]) / c["velocidad"]
        t += d
        out["pistas"]["clips"].append({"archivo_id": c["archivo_id"], "desde": float(c["desde"]), "hasta": float(c["hasta"]),
                                       "en": float(c.get("en", 0)), "velocidad": float(c["velocidad"]), "volumen": float(c["volumen"]),
                                       "encuadre": enc, "filtro": c["filtro"], "ken_burns": kb, "transicion_entrada": tr,
                                       "dur": d, "info": info})
    if _num(dur) and abs(dur - t) > 0.05 and not e:
        e.append("duracion no coincide con la suma de los clips")
    D = out["duracion"]
    for i, o in enumerate(pi["texto"]):
        x = "texto %d" % (i + 1)
        if not _solo(o, ("texto", "en", "hasta", "x", "y", "tam", "estilo", "animacion"), x, e):
            continue
        tx = o.get("texto")
        if not isinstance(tx, str) or not tx.strip() or len(tx) > MAX_TEXTO:
            e.append("%s: vacío o de más de %d caracteres" % (x, MAX_TEXTO))
        if not (_num(o.get("en")) and _num(o.get("hasta")) and 0 <= o["en"] < o["hasta"] <= D + 0.01):
            e.append("%s: tiempos inválidos" % x)
        if not (_en01(o.get("x")) and _en01(o.get("y"))):
            e.append("%s: posición fuera de 0–1" % x)
        if not (_num(o.get("tam")) and 8 <= o["tam"] <= 400):
            e.append("%s: tamaño inválido" % x)
        if o.get("estilo") not in ESTILOS:
            e.append("%s: estilo desconocido" % x)
        if o.get("animacion") not in ANIMACIONES:
            e.append("%s: animación desconocida" % x)
        if not e:
            out["pistas"]["texto"].append({"texto": tx, "en": float(o["en"]), "hasta": min(float(o["hasta"]), D), "x": float(o["x"]),
                                           "y": float(o["y"]), "tam": float(o["tam"]), "estilo": o["estilo"], "animacion": o["animacion"]})
    ids = grafica.sticker_ids()
    for i, o in enumerate(pi["stickers"]):
        x = "sticker %d" % (i + 1)
        if not _solo(o, ("id", "en", "hasta", "x", "y", "escala", "giro"), x, e):
            continue
        if not (isinstance(o.get("id"), str) and (o["id"] in ids or (id_valido(o["id"]) and (resolver(o["id"]) or {}).get("clase") == "imagen"))):
            e.append("%s: sticker desconocido" % x)
        if not (_num(o.get("en")) and _num(o.get("hasta")) and 0 <= o["en"] < o["hasta"] <= D + 0.01):
            e.append("%s: tiempos inválidos" % x)
        if not (_en01(o.get("x")) and _en01(o.get("y")) and _num(o.get("escala")) and 0.1 <= o["escala"] <= 5 and _num(o.get("giro"))):
            e.append("%s: posición, escala o giro inválidos" % x)
        if not e:
            out["pistas"]["stickers"].append({"id": o["id"], "en": float(o["en"]), "hasta": min(float(o["hasta"]), D), "x": float(o["x"]),
                                              "y": float(o["y"]), "escala": float(o["escala"]), "giro": float(o["giro"])})
    for i, o in enumerate(pi["voz"]):
        x = "voz %d" % (i + 1)
        if not _solo(o, ("archivo_id", "en", "volumen"), x, e):
            continue
        info = resolver(o["archivo_id"]) if id_valido(o.get("archivo_id")) else None
        if not info or info["clase"] != "audio" or not info.get("audio", True):
            e.append("%s: el audio ya no está disponible" % x)
        elif not (_num(o.get("en")) and 0 <= o["en"] < D and _en01(o.get("volumen"))):
            e.append("%s: inválida" % x)
        else:
            out["pistas"]["voz"].append({"archivo_id": o["archivo_id"], "en": float(o["en"]), "volumen": float(o["volumen"]), "info": info})
    for i, o in enumerate(pi["musica"]):
        x = "música %d" % (i + 1)
        if not _solo(o, ("pista_id", "en", "volumen", "fundido"), x, e):
            continue
        pid = o.get("pista_id")
        info = musica(pid) if isinstance(pid, str) else None
        if not info:
            e.append("%s: esa pista no existe" % x)
        elif not (_num(o.get("en")) and 0 <= o["en"] < D and _en01(o.get("volumen")) and _num(o.get("fundido")) and 0 <= o["fundido"] <= 5):
            e.append("%s: inválida" % x)
        else:
            out["pistas"]["musica"].append({"pista_id": pid, "en": float(o["en"]), "volumen": float(o["volumen"]),
                                            "fundido": float(o["fundido"]), "info": info})
    if e:
        raise _fallo(e)
    out["duracion"] = round(t, 3)
    return out


def _fallo(errores):
    return ErrorApi("invalido", "El proyecto no es válido: " + "; ".join(errores[:3]) + ".", extra={"detalles": errores[:12]})
