"""Ruta del curso: qué funciones abre cada clase y cuáles siguen bloqueadas (docs/CONTRATO_API.md, «Ruta del curso»).

La ruta es un JSON. Se busca en este orden:
  1. PANDORA_CURSO=<ruta a un .json>   (o PANDORA_CURSO=abierta: sin curso, todo abierto)
  2. <PANDORA_DATOS>/curso.json        (lo escribe el instructor con la línea de órdenes de abajo)
  3. pandora/curso.json                (la ruta por defecto que viaja con el código)
El archivo se vuelve a leer cuando cambia (se compara mtime y tamaño): no hace falta reiniciar.

Cada clase tiene estado «abierta», «bloqueada» o «por_fecha» (se abre sola cuando llega su «fecha»).
Abrir una clase abre también las anteriores. Una función que no figura en ninguna clase queda abierta.

Línea de órdenes (dentro del contenedor: docker exec pandora python -m pandora.curso …):
  ver                    muestra cada clase y si está abierta
  abrir N                abre la clase N (y con ella las anteriores)
  cerrar N               vuelve a bloquear la clase N
  por-fecha N            la clase N se abre sola en su fecha
  todo                   abre todas las clases (fin del curso)
  validar ARCHIVO        revisa un JSON antes de copiarlo
"""
import copy
import json
import os
import sys
import tempfile
import threading
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path

from . import config
from .errores import ErrorApi

FUNCIONES = ("video", "imagen", "animar", "editor", "voz", "publicar")
NOMBRES = {"video": "Video desde texto", "imagen": "Imagen desde texto", "animar": "Animar una imagen",
           "editor": "Editor de video", "voz": "Cambiar tu voz", "publicar": "Compartir en redes"}
ESTADOS = ("abierta", "bloqueada", "por_fecha")
DEFECTO = Path(__file__).resolve().parent / "curso.json"
ARCHIVO = "curso.json"
SIN_CURSO = ("abierta", "off", "no", "0", "ninguno")
LIMA = timezone(timedelta(hours=-5))   # sin horario de verano
DIAS = ("lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo")
MESES = ("enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre",
         "noviembre", "diciembre")

_lock = threading.Lock()
_cache = {"clave": None, "cfg": None}


# ------------------------------------------------------------------ dónde está el archivo
def origen():
    """Ruta del JSON vigente, o None si no hay curso (todo abierto)."""
    v = (config.CFG.curso or "").strip()
    if v.lower() in SIN_CURSO:
        return None
    if v:
        return Path(v)
    propio = config.CFG.datos / ARCHIVO
    return propio if propio.exists() else DEFECTO


def destino():
    """Dónde escribe la línea de órdenes: el archivo de PANDORA_CURSO o <datos>/curso.json."""
    v = (config.CFG.curso or "").strip()
    if v and v.lower() not in SIN_CURSO:
        return Path(v)
    return config.CFG.datos / ARCHIVO


# ------------------------------------------------------------------ validación
def _fecha(v, donde):
    if v in (None, ""):
        return None
    if not isinstance(v, str):
        raise ValueError("%s: la fecha debe ser texto ISO, por ejemplo 2026-12-13T15:00:00-05:00." % donde)
    try:
        d = datetime.fromisoformat(v.replace("Z", "+00:00"))
    except ValueError:
        raise ValueError("%s: la fecha «%s» no se entiende. Usa 2026-12-13T15:00:00-05:00." % (donde, v[:40]))
    if d.tzinfo is None:
        d = d.replace(tzinfo=LIMA)
    return d


def validar(d):
    """Revisa y normaliza la ruta. Lanza ValueError con un mensaje en español."""
    if not isinstance(d, dict):
        raise ValueError("La ruta debe ser un objeto JSON.")
    funciones = d.get("funciones") or {}
    if not isinstance(funciones, dict):
        raise ValueError("«funciones» debe ser un objeto.")
    clases = d.get("clases")
    if not isinstance(clases, list) or not clases:
        raise ValueError("«clases» debe ser una lista con al menos una clase.")
    vistas, numeros, sal = set(), set(), []
    for i, c in enumerate(clases):
        donde = "Clase en la posición %d" % (i + 1)
        if not isinstance(c, dict):
            raise ValueError(donde + ": debe ser un objeto.")
        n = c.get("n", i + 1)
        if not isinstance(n, int) or n < 1 or n in numeros:
            raise ValueError(donde + ": «n» debe ser un número entero único.")
        numeros.add(n)
        donde = "Clase %d" % n
        estado = c.get("estado", "bloqueada")
        if estado not in ESTADOS:
            raise ValueError(donde + ": el estado debe ser abierta, bloqueada o por_fecha.")
        fecha = _fecha(c.get("fecha"), donde)
        if estado == "por_fecha" and fecha is None:
            raise ValueError(donde + ": «por_fecha» necesita una fecha.")
        fs = c.get("funciones") or []
        if not isinstance(fs, list):
            raise ValueError(donde + ": «funciones» debe ser una lista.")
        for f in fs:
            if f not in FUNCIONES:
                raise ValueError(donde + ": la función «%s» no existe. Usa: %s." % (str(f)[:20], ", ".join(FUNCIONES)))
            if f in vistas:
                raise ValueError(donde + ": la función «%s» ya está en otra clase." % f)
            vistas.add(f)
        ej = c.get("ejercicio")
        if ej is not None:
            if not isinstance(ej, dict) or not isinstance(ej.get("texto"), str) or not ej["texto"].strip():
                raise ValueError(donde + ": el ejercicio necesita un «texto».")
            if ej.get("tipo", "video") not in ("video", "imagen"):
                raise ValueError(donde + ": el ejercicio debe ser de tipo video o imagen.")
        sal.append({**c, "n": n, "estado": estado, "funciones": list(fs), "_fecha": fecha})
    sal.sort(key=lambda c: c["n"])
    return {**d, "activa": bool(d.get("activa", True)), "funciones": funciones, "clases": sal}


def _leer(ruta):
    with open(ruta, "rb") as f:
        return validar(json.loads(f.read(256 * 1024).decode("utf-8")))


def cargar():
    """La ruta vigente (validada) o None si no hay curso. Se relee cuando el archivo cambia."""
    ruta = origen()
    if ruta is None:
        return None
    try:
        st = ruta.stat()
        clave = (str(ruta), st.st_mtime_ns, st.st_size)
    except OSError:
        clave = (str(ruta), None, None)
    with _lock:
        if _cache["clave"] == clave and _cache["cfg"] is not None:
            return _cache["cfg"]
    try:
        cfg = _leer(ruta)
    except (OSError, ValueError) as e:
        # Un JSON roto no debe tumbar Pandora: se sigue con la última ruta buena (o la de fábrica).
        print("curso: %s no sirve (%s); sigo con la ruta anterior." % (ruta, e), file=sys.stderr, flush=True)
        with _lock:
            if _cache["cfg"] is not None:
                return _cache["cfg"]
        cfg = _leer(DEFECTO)
    with _lock:
        _cache.update(clave=clave, cfg=cfg)
    return cfg


def limpiar_cache():
    with _lock:
        _cache.update(clave=None, cfg=None)


# ------------------------------------------------------------------ estado calculado
def fecha_texto(d):
    """«domingo 13 de diciembre, 3:00 p. m.» en hora de Lima."""
    d = d.astimezone(LIMA)
    h = d.hour % 12 or 12
    return "%s %d de %s, %d:%02d %s" % (DIAS[d.weekday()], d.day, MESES[d.month - 1], h, d.minute,
                                         "a. m." if d.hour < 12 else "p. m.")


def _nombre(cfg, f):
    v = (cfg.get("funciones") or {}).get(f) if cfg else None
    return (v or {}).get("nombre") or NOMBRES.get(f, f)


def estado(ahora=None):
    """Lo que devuelve GET /curso: clases con su estado efectivo y, por función, si está abierta y qué clase la abre."""
    cfg = cargar()
    t = time.time() if ahora is None else ahora
    if cfg is None or not cfg["activa"]:
        return {"activa": False, "curso": (cfg or {}).get("curso", ""), "clases": [],
                "funciones": {f: {"nombre": _nombre(cfg, f), "abierta": True, "clase": None} for f in FUNCIONES},
                "final": (cfg or {}).get("final")}
    clases = cfg["clases"]
    propia = [c["estado"] == "abierta" or (c["estado"] == "por_fecha" and t >= c["_fecha"].timestamp()) for c in clases]
    abierta = [any(propia[i:]) for i in range(len(clases))]       # abrir una clase abre las anteriores
    sal_clases, de = [], {}
    for c, ab in zip(clases, abierta):
        fe = c["_fecha"]
        item = {"n": c["n"], "titulo": c.get("titulo") or ("Clase %d" % c["n"]), "abierta": ab, "estado": c["estado"],
                "fecha": fe.isoformat() if fe else None, "fecha_texto": fecha_texto(fe) if fe else None,
                "funciones": c["funciones"]}
        if c.get("ejercicio"):
            item["ejercicio"] = {k: v for k, v in c["ejercicio"].items() if k in ("titulo", "texto", "tipo", "categoria", "formato")}
        sal_clases.append(item)
        for f in c["funciones"]:
            de[f] = item
    funciones = {}
    for f in FUNCIONES:
        c = de.get(f)
        funciones[f] = {"nombre": _nombre(cfg, f), "abierta": c is None or c["abierta"], "clase": c["n"] if c else None}
    return {"activa": True, "curso": cfg.get("curso", ""), "clases": sal_clases, "funciones": funciones, "final": cfg.get("final")}


def mensaje_bloqueo(f, est=None):
    est = est or estado()
    info = est["funciones"].get(f) or {}
    c = next((x for x in est["clases"] if x["n"] == info.get("clase")), None)
    nombre = info.get("nombre") or NOMBRES.get(f, f)
    if not c:
        return "«%s» todavía no está abierta." % nombre
    cuando = " (%s)" % c["fecha_texto"] if c.get("fecha_texto") else ""
    return "«%s» se abre en la Clase %d%s. Mientras tanto, sigue con lo que ya está abierto." % (nombre, c["n"], cuando)


def exigir(f):
    """403 «bloqueada» si la función todavía no se abrió. El front también la muestra con candado, pero quien manda es esto."""
    est = estado()
    info = est["funciones"].get(f)
    if info and not info["abierta"]:
        raise ErrorApi("bloqueada", mensaje_bloqueo(f, est), 403, extra={"funcion": f, "clase": info["clase"]})


# ------------------------------------------------------------------ línea de órdenes del instructor
def _crudo_vigente():
    """El JSON vigente tal cual (sin campos calculados), para editarlo y guardarlo."""
    ruta = origen() or DEFECTO
    try:
        with open(ruta, "rb") as f:
            d = json.loads(f.read().decode("utf-8"))
        validar(d)
    except (OSError, ValueError):
        with open(DEFECTO, "rb") as f:
            d = json.loads(f.read().decode("utf-8"))
    return copy.deepcopy(d)


def guardar(d, ruta=None):
    """Escribe la ruta de forma atómica (primero valida)."""
    validar(d)
    ruta = Path(ruta or destino())
    ruta.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp = tempfile.mkstemp(prefix=".curso-", suffix=".json", dir=str(ruta.parent))
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            json.dump(d, f, ensure_ascii=False, indent=2)
            f.write("\n")
        os.replace(tmp, ruta)
    finally:
        if os.path.exists(tmp):
            os.unlink(tmp)
    limpiar_cache()
    return ruta


def cambiar_estado(n, nuevo):
    d = _crudo_vigente()
    d["activa"] = True
    c = next((c for c in d.get("clases", []) if c.get("n") == n), None)
    if c is None:
        raise ValueError("No hay Clase %d. Clases: %s." % (n, ", ".join(str(x.get("n")) for x in d.get("clases", []))))
    c["estado"] = nuevo
    return guardar(d)


def _ver():
    est = estado()
    if not est["activa"]:
        print("Sin ruta de curso: todas las funciones están abiertas.")
        return
    print("Ruta: %s" % (origen() or "—"))
    for c in est["clases"]:
        print("Clase %d  %-10s %-10s %-32s %s" % (c["n"], "ABIERTA" if c["abierta"] else "bloqueada", c["estado"],
                                                  c["fecha_texto"] or "sin fecha", ", ".join(c["funciones"])))


def main(args=None):
    args = list(sys.argv[1:] if args is None else args)
    orden = args[0] if args else "ver"
    try:
        if orden == "ver":
            _ver()
        elif orden in ("abrir", "cerrar", "por-fecha") and len(args) == 2 and args[1].isdigit():
            ruta = cambiar_estado(int(args[1]), {"abrir": "abierta", "cerrar": "bloqueada", "por-fecha": "por_fecha"}[orden])
            print("Guardado en %s" % ruta)
            _ver()
        elif orden == "todo":
            d = _crudo_vigente()
            for c in d.get("clases", []):
                c["estado"] = "abierta"
            print("Guardado en %s" % guardar(d))
            _ver()
        elif orden == "validar" and len(args) == 2:
            with open(args[1], "rb") as f:
                validar(json.loads(f.read().decode("utf-8")))
            print("La ruta está bien.")
        else:
            print(__doc__.split("Línea de órdenes", 1)[1])
            return 2
    except (OSError, ValueError) as e:
        print("No se pudo: %s" % e, file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
