"""Voz de Pandora: render final de los efectos con ffmpeg (solo biblioteca estandar).

    from pandora.voz import render_voz
    render_voz("entrada.webm", "salida.wav", "kawaii")   # -> {"duracion": 2.1, "preset": "kawaii", ...}

Las cadenas salen de voz_presets.json (la misma fuente que usa la vista previa de la web).
Tono: `rubberband` si el ffmpeg lo trae (cambia el tono sin cambiar la velocidad); si no,
`asetrate+aresample+atempo` (mismo efecto, algo mas aspero). Luego se iguala el volumen
al del original para que el A/B no engane. Nunca se usa shell.
"""
import functools
import json
import os
import re
import subprocess
import tempfile

RUTA_PRESETS = os.path.join(os.path.dirname(os.path.abspath(__file__)), "voz_presets.json")
MAX_SEGUNDOS = 120  # la web limita a 60 s; margen para audios subidos
_EXT_SALIDA = {
    ".wav": ["-c:a", "pcm_s16le"],
    ".ogg": ["-b:a", "96k"],
    ".opus": ["-b:a", "64k"],
    ".webm": ["-b:a", "64k"],
    ".mp3": ["-b:a", "128k"],
    ".m4a": ["-c:a", "aac", "-b:a", "128k"],
    ".mp4": ["-c:a", "aac", "-b:a", "128k"],
}


class ErrorVoz(RuntimeError):
    pass


def _ffmpeg():
    return os.environ.get("PANDORA_FFMPEG", "ffmpeg")


@functools.lru_cache(maxsize=1)
def cargar_presets():
    with open(RUTA_PRESETS, encoding="utf-8") as f:
        return json.load(f)


@functools.lru_cache(maxsize=4)
def filtros_disponibles(ffmpeg=None):
    """Conjunto de nombres de filtros del ffmpeg (para saber si hay rubberband y arnndn)."""
    ffmpeg = ffmpeg or _ffmpeg()
    try:
        r = subprocess.run([ffmpeg, "-hide_banner", "-filters"], capture_output=True, text=True, timeout=20)
    except (OSError, subprocess.TimeoutExpired) as e:
        raise ErrorVoz("No se pudo ejecutar ffmpeg: %s" % e)
    nombres = set()
    for linea in r.stdout.splitlines():
        partes = linea.split()
        if len(partes) >= 3 and re.fullmatch(r"[A-Za-z.]{3}", partes[0]):
            nombres.add(partes[1])
    return frozenset(nombres)


def _tono_filtro(semitonos, motor, sr):
    if abs(semitonos) < 0.01:
        return []
    ratio = 2 ** (semitonos / 12.0)
    if motor == "rubberband":
        return ["rubberband=pitch=%.6f:pitchq=quality" % ratio]
    cadena = ["asetrate=%d" % round(sr * ratio), "aresample=%d" % sr]
    t = 1.0 / ratio  # atempo acepta 0.5..2 por etapa
    while t > 2.0:
        cadena.append("atempo=2.0")
        t /= 2.0
    while t < 0.5:
        cadena.append("atempo=0.5")
        t /= 0.5
    cadena.append("atempo=%.6f" % t)
    return cadena


def cadena_ffmpeg(preset, intensidad=1.0, motor=None, limpiar=True):
    """Devuelve (lista_de_filtros, motor_usado). Pura: sirve para probar sin ejecutar ffmpeg."""
    cfg = cargar_presets()
    if not isinstance(preset, str) or preset not in cfg["presets"]:
        raise ValueError("Preset desconocido: %r (hay: %s)" % (preset, ", ".join(cfg["presets"])))
    p = cfg["presets"][preset]
    sr = int(cfg.get("frecuencia", 44100))
    disp = filtros_disponibles() if motor is None else frozenset()
    if motor is None:
        motor = "rubberband" if "rubberband" in disp else "respaldo"
    if motor not in ("rubberband", "respaldo"):
        raise ValueError("motor invalido")
    try:
        k = max(0.0, min(1.5, float(intensidad)))
    except (TypeError, ValueError):
        raise ValueError("intensidad invalida")
    semis = max(-12.0, min(12.0, float(p.get("tono", 0)) * k))
    f = ["aresample=%d" % sr, "aformat=sample_fmts=fltp:channel_layouts=mono"]
    if limpiar:
        l = cfg.get("limpieza", {})
        modelo = os.environ.get("PANDORA_ARNNDN_MODELO", "")
        if modelo and os.path.isfile(modelo) and "arnndn" in filtros_disponibles():
            f.append(l["arnndn"].replace("{modelo}", modelo.replace("\\", "/").replace(":", "\\:")))
        elif l.get("afftdn") and ("afftdn" in filtros_disponibles()):
            f.append(l["afftdn"])
    for etapa in p["ffmpeg"]:
        if etapa == "{TONO}":
            f.extend(_tono_filtro(semis, motor, sr))
        else:
            f.append(etapa)
    return f, motor


def _correr(args, timeout=180):
    try:
        r = subprocess.run(args, capture_output=True, text=True, timeout=timeout, stdin=subprocess.DEVNULL)
    except subprocess.TimeoutExpired:
        raise ErrorVoz("ffmpeg tardo demasiado")
    except OSError as e:
        raise ErrorVoz("No se pudo ejecutar ffmpeg: %s" % e)
    if r.returncode != 0:
        cola = "\n".join(r.stderr.strip().splitlines()[-6:])
        raise ErrorVoz("ffmpeg fallo (%d): %s" % (r.returncode, cola))
    return r.stderr


def _astats(stderr):
    """(rms_db, pico_db, muestras) de la seccion Overall de astats."""
    i = stderr.rfind("Overall")
    txt = stderr[i:] if i >= 0 else stderr

    def num(nombre):
        m = re.search(nombre + r":\s*(-?inf|-?[0-9.]+)", txt)
        if not m:
            return None
        v = m.group(1)
        return float("-inf") if "inf" in v else float(v)

    return num("RMS level dB"), num("Peak level dB"), num("Number of samples")


def render_voz(entrada, salida, preset, intensidad=1.0, limpiar=True, motor=None):
    """Aplica el preset a `entrada` (cualquier audio que lea ffmpeg) y escribe `salida`.

    El formato lo decide la extension de `salida`. Devuelve {"duracion": s, "preset": id, "motor": ..., "ganancia_db": ...}.
    """
    cfg = cargar_presets()
    filtros, motor = cadena_ffmpeg(preset, intensidad, motor, limpiar)  # valida preset primero
    if not os.path.isfile(entrada):
        raise FileNotFoundError(entrada)
    ext = os.path.splitext(salida)[1].lower()
    if ext not in _EXT_SALIDA:
        raise ValueError("Extension de salida no admitida: %r" % ext)
    if os.path.abspath(entrada) == os.path.abspath(salida):
        raise ValueError("La salida no puede ser la entrada")
    sr = int(cfg.get("frecuencia", 44100))
    base = [_ffmpeg(), "-nostdin", "-hide_banner", "-v", "info", "-y"]
    lim = ["-t", str(MAX_SEGUNDOS)]
    ig = cfg.get("igualar_volumen", {})
    with tempfile.TemporaryDirectory(prefix="pandora-voz-") as tmp:
        temp = os.path.join(tmp, "efecto.wav")
        # 1) volumen del original
        orig_filtros = "aresample=%d,aformat=sample_fmts=fltp:channel_layouts=mono,astats" % sr
        rms_o, _, _ = _astats(_correr(base + ["-i", entrada] + lim + ["-vn", "-af", orig_filtros, "-f", "null", "-"]))
        # 2) cadena del preset, en coma flotante para no recortar antes de igualar
        err = _correr(base + ["-i", entrada] + lim + ["-vn", "-af", ",".join(filtros + ["astats"]),
                              "-c:a", "pcm_f32le", "-ar", str(sr), temp])
        rms_p, pico_p, n = _astats(err)
        duracion = (n or 0) / float(sr)
        if duracion <= 0:
            raise ErrorVoz("La grabacion no tiene audio")
        ganancia = 0.0
        if rms_o is not None and rms_p is not None and rms_o > -120 and rms_p > -120:
            ganancia = rms_o - rms_p
            if pico_p is not None and pico_p > -120:
                ganancia = min(ganancia, float(ig.get("pico_db", -1.5)) - pico_p)
            mx = float(ig.get("max_db", 12))
            ganancia = max(-mx, min(mx, ganancia))
        # 3) igualar y codificar
        _correr(base + ["-i", temp, "-af", "volume=%.3fdB" % ganancia, "-ar", str(sr), "-ac", "1"]
                + _EXT_SALIDA[ext] + [salida])
    return {"duracion": round(duracion, 3), "preset": preset, "motor": motor, "ganancia_db": round(ganancia, 2)}


def presets_disponibles():
    cfg = cargar_presets()
    return [dict(id=k, nombre=cfg["presets"][k]["nombre"]) for k in cfg["orden"]]
