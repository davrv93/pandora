"""Laboratorio de voz de Pandora: Qwen3-TTS en tu computadora, servido en 127.0.0.1.

Dos motores (variable LAB_MOTOR, «auto» por defecto):
  - mlx:   Mac con chip Apple. Modelos MLX de 8 bits (mlx-community).
  - torch: Windows, Linux y Mac Intel. Paquete oficial qwen-tts con PyTorch (GPU NVIDIA si hay, si no CPU).
LAB_DATOS: carpeta donde viven los modelos (por defecto, la del laboratorio).

Tres modos:
  - «describir»: Qwen3-TTS 1.7B VoiceDesign. La voz sale de una descripción en texto.
  - «clonar»:    Qwen3-TTS 0.6B Base. Clona una voz grabada (5 a 20 s) con su transcripción.
  - «voces»:     Qwen3-TTS 0.6B CustomVoice. Nueve voces listas, más rápido.
Las grabaciones para clonar no se guardan: viven en un archivo temporal mientras se genera.

Correr:  ./iniciar.sh   (usa el venv de JM VideoGen, que ya trae mlx-audio)
Abrir:   http://127.0.0.1:18820
"""
import base64
import gc
import io
import tempfile
import json
import os
import platform
import re
import shutil
import subprocess
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse

os.environ.setdefault("HF_HUB_OFFLINE", "1")
os.environ.setdefault("TRANSFORMERS_OFFLINE", "1")

AQUI = Path(__file__).parent
DATOS = Path(os.environ.get("LAB_DATOS") or AQUI)
_motor = (os.environ.get("LAB_MOTOR") or "auto").lower()
if _motor not in ("mlx", "torch"):
    _motor = "mlx" if sys.platform == "darwin" and platform.machine() == "arm64" else "torch"
MOTOR = _motor
PUERTO = int(os.environ.get("PUERTO", "18820"))
INACTIVO_S = 5 * 60           # descarga el modelo tras 5 min sin uso
MAX_TEXTO = 800
MAX_DESCRIPCION = 400
MAX_COLA = int(os.environ.get("MAX_COLA", "4"))   # peticiones esperando a la vez; la quinta recibe 429

M = DATOS / "modelos"
if MOTOR == "mlx":
    MODELOS = {
        "describir": M / "1.7B-VoiceDesign",
        # «Clonar»: el 1.7B Base si está (copia mejor el timbre); si no, el 0.6B.
        "clonar": next((r for r in (M / "1.7B-Base", M / "0.6B-Base") if (r / "model.safetensors").exists()),
                       M / "0.6B-Base"),
        # «Voces listas»: el 0.6B si se bajó; si no, el 1.7B CustomVoice que ya trae JM VideoGen.
        "voces": next((r for r in (M / "0.6B-CustomVoice", Path.home() / "Downloads/wan-cpu-4gb/voz/modelos/mlx-1.7B")
                       if (r / "config.json").exists()), M / "0.6B-CustomVoice"),
    }
    ESPERADO_MB = {"describir": 2390, "clonar": 1305, "voces": 1310}
else:
    # Modelos oficiales de Qwen (bf16). En CPU conviene el 0.6B; el 1.7B VoiceDesign es el único que describe voces.
    MODELOS = {
        "describir": M / "torch-1.7B-VoiceDesign",
        "clonar": M / "torch-0.6B-Base",
        "voces": M / "torch-0.6B-CustomVoice",
    }
    ESPERADO_MB = {"describir": 3833, "clonar": 1829, "voces": 1812}
MAX_CUERPO = 4_000_000        # la grabación viaja en base64 (WAV 16 bits mono 24 kHz: ~48 KB por segundo)
IDIOMAS = {"es": "spanish", "en": "english"}

# Orígenes que pueden llamar al laboratorio desde el navegador (Pandora en local o en producción).
ORIGEN_OK = re.compile(r"^(https?://(localhost|127\.0\.0\.1)(:\d+)?|https://jmd-learn\.online)$")

_lock = threading.Lock()
_cola = threading.Semaphore(MAX_COLA + 1)   # la que se genera + las que esperan
_cargados = {}                 # modo -> modelo
_ultimo_uso = {}


def _instalado(modo):
    r = MODELOS[modo]
    return (r / "config.json").exists() and (r / "model.safetensors").exists() \
        and (r / "speech_tokenizer" / "model.safetensors").exists()




def _avance(modo):
    """Porcentaje descargado de model.safetensors (cuenta también el archivo .incomplete)."""
    if _instalado(modo):
        return 100
    r = MODELOS[modo]
    tam = sum(f.stat().st_size for f in r.glob(".cache/huggingface/download/*.incomplete")) if r.exists() else 0
    return min(99, int(tam / 1e6 * 100 / ESPERADO_MB[modo]))


def _modelo(modo):
    """Carga perezosa; deja como mucho un modelo grande y uno chico en memoria."""
    if modo not in _cargados:
        if not _instalado(modo):
            raise LookupError("Ese modelo aún no está instalado. Corre bajar_modelos.py.")
        # Un solo modelo en memoria: con los tres cargados el proceso llegó a 15 GB y llenó el swap.
        for otro in list(_cargados):
            del _cargados[otro]
        _libera()
        _cargados[modo] = _carga(MODELOS[modo])
    _ultimo_uso[modo] = time.time()
    return _cargados[modo]


def _dispositivo():
    import torch
    if torch.cuda.is_available():
        return "cuda:0", torch.bfloat16
    if torch.backends.mps.is_available():
        return "mps", torch.float16
    return "cpu", torch.float32


def _carga(ruta):
    if MOTOR == "mlx":
        from mlx_audio.tts.utils import load_model
        return load_model(str(ruta))
    import torch
    from qwen_tts import Qwen3TTSModel
    disp, tipo = _dispositivo()
    if disp == "cpu":
        torch.set_num_threads(max(1, (os.cpu_count() or 2) - 1))
    return Qwen3TTSModel.from_pretrained(str(ruta), device_map=disp, dtype=tipo, attn_implementation="sdpa")


def _libera():
    gc.collect()
    try:
        if MOTOR == "mlx":
            import mlx.core as mx
            mx.clear_cache()
        else:
            import torch
            if torch.cuda.is_available():
                torch.cuda.empty_cache()
            elif torch.backends.mps.is_available():
                torch.mps.empty_cache()
    except Exception:
        pass


def _ffmpeg():
    """ffmpeg del sistema o, si no hay, el que trae el paquete imageio-ffmpeg."""
    global _FFMPEG
    if not _FFMPEG:
        _FFMPEG = shutil.which("ffmpeg")
        if not _FFMPEG:
            import imageio_ffmpeg
            _FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
    return _FFMPEG


_FFMPEG = None


class _Temporal:
    """Archivo temporal que otro proceso puede abrir también en Windows (allí no se puede mientras está abierto)."""
    def __init__(self, datos, sufijo):
        fd, self.nombre = tempfile.mkstemp(suffix=sufijo)
        with os.fdopen(fd, "wb") as f:
            f.write(datos)

    def __enter__(self):
        return self.nombre

    def __exit__(self, *_):
        try:
            os.unlink(self.nombre)
        except OSError:
            pass


def _limita_cache():
    """El caché de MLX crece sin tope entre generaciones; se limita a 512 MB."""
    if MOTOR != "mlx":
        return
    try:
        import mlx.core as mx
        (getattr(mx, "set_cache_limit", None) or mx.metal.set_cache_limit)(512 * 1024 * 1024)
    except Exception as e:  # noqa: BLE001
        print("sin límite de caché MLX:", e, flush=True)


def _descargar_inactivos():
    while True:
        time.sleep(30)
        with _lock:
            for modo in list(_cargados):
                if time.time() - _ultimo_uso.get(modo, 0) > INACTIVO_S:
                    del _cargados[modo]
                    _libera()


def voces():
    """Voces del 0.6B con una etiqueta corta en español."""
    etiquetas = {
        "vivian": ("Vivian", "mujer", "joven y brillante"),
        "serena": ("Serena", "mujer", "cálida y suave"),
        "uncle_fu": ("Fu", "hombre", "grave y madura"),
        "dylan": ("Dylan", "hombre", "joven y clara"),
        "eric": ("Eric", "hombre", "viva, algo ronca"),
        "ryan": ("Ryan", "hombre", "enérgica, con ritmo"),
        "aiden": ("Aiden", "hombre", "soleada y nítida"),
        "ono_anna": ("Anna", "mujer", "ligera y juguetona"),
        "sohee": ("Sohee", "mujer", "cálida y expresiva"),
    }
    cfg = MODELOS["voces"] / "config.json"
    ids = list(etiquetas)
    if cfg.exists():
        try:
            spk = json.loads(cfg.read_text())["talker_config"].get("spk_id") or {}
            if spk:
                ids = [s for s in spk if s.lower() in etiquetas] or list(spk)
        except Exception:
            pass
    out = []
    for s in ids:
        nombre, genero, tono = etiquetas.get(s.lower(), (s, "", ""))
        out.append({"id": s, "nombre": nombre, "genero": genero, "tono": tono})
    return out


# ── texto para voz: dominios, correos y siglas se dicen como se pronuncian ──
LETRAS = {
    "es": dict(zip("abcdefghijklmnopqrstuvwxyz", "a be ce de e efe ge hache i jota ka ele eme ene o pe cu erre ese te u uve doble-uve equis ye zeta".split())),
    "en": dict(zip("abcdefghijklmnopqrstuvwxyz", "ay bee see dee ee eff gee aitch eye jay kay el em en oh pee cue ar ess tee you vee double-you ex why zee".split())),
}
SEPARADOR = {"es": {".": "punto", "-": "guion", "/": "barra", "_": "guion bajo", "@": "arroba"},
             "en": {".": "dot", "-": "dash", "/": "slash", "_": "underscore", "@": "at"}}
RE_DIRECCION = re.compile(r"(?:https?://)?(?:[\w-]+@)?(?:[a-z0-9-]*[a-z][a-z0-9-]*\.)+[a-z]{2,}\b(?:/[\w./-]*)?", re.I)


def _deletrear(parte, idioma):
    """Parte de una dirección: si no se puede leer como palabra (sin vocales o muy corta), se deletrea."""
    if parte.isdigit():
        return parte
    sin_vocales = not re.search(r"[aeiouy]", parte, re.I)
    if sin_vocales or parte.lower() == "www":
        return " ".join(LETRAS[idioma].get(c, c) for c in parte.lower()).replace("-", " ")
    return parte


ABREV = {
    "es": [(r"\bSr\.", "señor"), (r"\bSra\.", "señora"), (r"\bSrta\.", "señorita"), (r"\bDr\.", "doctor"),
           (r"\bDra\.", "doctora"), (r"\bAv\.", "avenida"), (r"\bJr\.", "jirón"), (r"\bdpto\.", "departamento"),
           (r"\bN\.º", "número"), (r"\betc\.", "etcétera"), (r"\bp\. ej\.", "por ejemplo"), (r"\bUd\.", "usted")],
    "en": [(r"\bMr\.", "mister"), (r"\bMrs\.", "missus"), (r"\bDr\.", "doctor"), (r"\betc\.", "et cetera")],
}


def _hora(m, idioma):
    h, mi, suf = int(m.group(1)), m.group(2), (m.group(3) or "").lower().replace(" ", "").replace(".", "")
    if idioma == "en":
        return f"{h} {'' if mi == '00' else mi} {'a m' if suf == 'am' else 'p m' if suf == 'pm' else ''}".strip()
    minutos = "" if mi == "00" else (f" y {int(mi)}" if mi != "30" else " y media") if mi != "15" else " y cuarto"
    if suf == "am":
        parte = " de la mañana"
    elif suf == "pm":
        parte = " de la tarde" if h % 12 < 7 and h != 12 else " del mediodía" if h == 12 else " de la noche"
    else:
        parte = ""
    return f"{h}{minutos}{parte}"


def _plata(m, idioma):
    entero, dec = m.group(1).replace(".", "").replace(" ", ""), m.group(2)
    nombre = ("sol" if entero == "1" else "soles") if idioma == "es" else ("sol" if entero == "1" else "soles")
    if dec and int(dec):
        c = int(dec.ljust(2, "0"))   # «3,5» son 3 soles con 50
        return f"{entero} {nombre} con {c}" if idioma == "es" else f"{entero} {nombre} and {c} cents"
    return f"{entero} {nombre}"


def para_voz(texto, idioma):
    """Lo que el modelo lee mal se reescribe como se dice: dinero, horas, %, °C, abreviaturas y direcciones."""
    texto = re.sub(r"S/\.?\s?(\d{1,3}(?:[ .]\d{3})+|\d+)(?:[,.](\d{1,2}))?(?!\d)", lambda m: _plata(m, idioma), texto)
    if idioma == "es":
        for f, dicho in (("1/2", "medio"), ("1/4", "un cuarto"), ("3/4", "tres cuartos"), ("1/3", "un tercio")):
            texto = re.sub(rf"(?<![\d/]){re.escape(f)}(?![\d/])", dicho, texto)
    texto = re.sub(r"\b(\d{1,2}):(\d{2})\s*((?:[ap]\.?\s?m\.?))?", lambda m: _hora(m, idioma), texto, flags=re.I)
    texto = re.sub(r"(\d)\s?%", r"\1 por ciento" if idioma == "es" else r"\1 percent", texto)
    texto = re.sub(r"(\d)\s?°\s?C\b", r"\1 grados" if idioma == "es" else r"\1 degrees", texto)
    for patron, dicho in ABREV[idioma]:
        texto = re.sub(patron, dicho, texto)

    def cambia(m):
        d = re.sub(r"^https?://", "", m.group(0)).rstrip("/.")
        trozos = re.split(r"([.\-/_@])", d)
        dicho = [SEPARADOR[idioma].get(t) or _deletrear(t, idioma) for t in trozos if t]
        return " ".join(dicho)
    texto = RE_DIRECCION.sub(cambia, texto)
    # Siglas sin vocales (JMD, PDF, HTML): se deletrean con las letras del idioma. Si no, el modelo
    # las lee a la inglesa («yei» por «jota»). Las que tienen vocal (IA, SUNAT, ONU) se leen como palabra.
    return re.sub(r"\b[B-DF-HJ-NP-TV-Z]{2,5}\b", lambda m: " ".join(LETRAS[idioma][c] for c in m.group(0).lower()), texto)


def compacta_silencios(audio, sr, umbral=0.006, max_s=0.6, deja_s=0.35, borde_s=0.08):
    """Acorta silencios internos largos (los «…» a veces dejan 2 s mudos) y recorta los bordes."""
    import numpy as np
    v = int(sr * 0.02)                                   # ventanas de 20 ms
    n = len(audio) // v
    if n < 3:
        return audio
    rms = np.sqrt(np.mean(audio[: n * v].reshape(n, v) ** 2, axis=1))
    voz = rms > umbral
    if not voz.any():
        return audio
    ini, fin = np.argmax(voz), n - np.argmax(voz[::-1])
    b = int(borde_s / 0.02)
    trozos, i = [], max(0, ini - b)
    fin = min(n, fin + b)
    while i < fin:
        j = i
        while j < fin and voz[j] == voz[i]:
            j += 1
        seg = audio[i * v: j * v]
        if not voz[i] and (j - i) * 0.02 > max_s:      # silencio largo: se deja corto, con fundido
            k = int(deja_s * sr / 2)
            seg = np.concatenate([seg[:k] * np.linspace(1, 0, k), seg[-k:] * np.linspace(0, 1, k)])
        trozos.append(seg)
        i = j
    return np.concatenate(trozos).astype(np.float32)


def ajusta(audio, sr, velocidad=1.0, tono=0.0):
    """Velocidad sin cambiar el tono (atempo) y tono en semitonos sin cambiar la duración (asetrate+atempo)."""
    import subprocess
    import numpy as np
    if abs(velocidad - 1) < 0.01 and abs(tono) < 0.05:
        return audio
    f = 2 ** (tono / 12)
    tempo = velocidad / f                       # asetrate acelera f veces; atempo lo compensa
    cadena = [f"asetrate={int(sr * f)}", f"aresample={sr}"] if abs(tono) >= 0.05 else []
    while tempo > 2.0:
        cadena.append("atempo=2.0"); tempo /= 2.0
    while tempo < 0.5:
        cadena.append("atempo=0.5"); tempo /= 0.5
    cadena.append(f"atempo={tempo:.4f}")
    r = subprocess.run([_ffmpeg(), "-v", "error", "-f", "f32le", "-ar", str(sr), "-ac", "1", "-i", "pipe:0",
                        "-af", ",".join(cadena), "-f", "f32le", "-ar", str(sr), "-ac", "1", "pipe:1"],
                       input=audio.astype(np.float32).tobytes(), capture_output=True)
    if r.returncode != 0:
        raise RuntimeError("No se pudo ajustar velocidad o tono.")
    return np.frombuffer(r.stdout, dtype=np.float32)


def intro_arpa(sr=24000, semilla=7):
    """Glissando de arpa sintetizado (Karplus-Strong) que termina en un acorde: ~2,4 s."""
    import numpy as np
    rng = np.random.default_rng(semilla)
    base = 146.83                                           # re3
    pasos = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28]  # pentatónica mayor, dos octavas
    total = int(sr * 2.6)
    out = np.zeros(total, dtype=np.float64)
    for k, st in enumerate(pasos):
        f = base * 2 ** (st / 12)
        n = int(sr / f)
        buf = rng.uniform(-1, 1, n)
        inicio = int(sr * 0.065 * k)
        largo = total - inicio
        cuerda = np.empty(largo)
        decae = 0.996 if k < len(pasos) - 3 else 0.9985     # las últimas notas suenan más
        for i in range(largo):                              # Karplus-Strong
            cuerda[i] = buf[i % n]
            buf[i % n] = decae * 0.5 * (buf[i % n] + buf[(i + 1) % n])
        cuerda *= 0.55 + 0.45 * (k / len(pasos))
        out[inicio:] += cuerda
    for retraso, g in ((0.031, 0.35), (0.047, 0.25), (0.071, 0.18)):   # brillo de sala
        d = int(sr * retraso)
        out[d:] += g * out[:-d]
    out *= np.minimum(1, np.linspace(1.6, 0, total))       # se apaga al final
    out /= np.abs(out).max() / 0.6
    return out.astype(np.float32)


WHISPER = Path.home() / ".cache/hyperframes/whisper/models/ggml-small.bin"
WHISPER_FW = DATOS / "modelos" / "whisper-base"      # faster-whisper, lo baja bajar_modelos.py
_whisper_fw = None


def transcribe(wav, idioma):
    """Texto de un WAV: whisper.cpp si está instalado; si no, faster-whisper; si no hay ninguno, vacío."""
    global _whisper_fw
    try:
        if shutil.which("whisper-cli") and WHISPER.exists():
            with _Temporal(wav, ".wav") as nombre:
                t = subprocess.run(["whisper-cli", "-m", str(WHISPER), "-l", idioma or "auto", "-f", nombre, "-nt"],
                                   capture_output=True, text=True)
            return " ".join(t.stdout.split())
        if (WHISPER_FW / "model.bin").exists():
            if _whisper_fw is None:
                from faster_whisper import WhisperModel
                _whisper_fw = WhisperModel(str(WHISPER_FW), device="cpu", compute_type="int8")
            segs, _ = _whisper_fw.transcribe(io.BytesIO(wav), language=idioma, beam_size=1)
            return " ".join(" ".join(x.text for x in segs).split())
    except Exception as e:  # noqa: BLE001
        print("sin transcripción:", repr(e)[:200], flush=True)
    return ""
MAX_AUDIO_SUBIDO = 60_000_000       # base64 de un audio o video de hasta ~45 MB


def preparar_referencia(d):
    """Audio o video de cualquier duración -> el mejor tramo de ~12 s, normalizado y transcrito.

    Si llegan `inicio` y `fin` (segundos), usa ese tramo en vez de elegirlo solo."""
    import subprocess
    import numpy as np
    import soundfile as sf
    try:
        crudo = base64.b64decode(d.get("audio") or "", validate=True)
    except Exception:
        raise ValueError("El archivo llegó dañado.")
    if len(crudo) < 1000:
        raise ValueError("Sube un audio o un video con voz.")
    with _Temporal(crudo, ".bin") as nombre:
        r = subprocess.run([_ffmpeg(), "-v", "error", "-i", nombre, "-t", "600", "-vn", "-ac", "1", "-ar", "24000",
                            "-f", "f32le", "pipe:1"], capture_output=True)
    if r.returncode != 0 or not r.stdout:
        raise ValueError("No pude leer ese archivo. Prueba con mp3, m4a, wav, ogg o mp4.")
    sr = 24000
    audio = np.frombuffer(r.stdout, dtype=np.float32)
    total = len(audio) / sr
    if total < 3:
        raise ValueError("El audio dura menos de 3 segundos.")
    v = int(sr * 0.02)
    n = len(audio) // v
    rms = np.sqrt(np.mean(audio[: n * v].reshape(n, v) ** 2, axis=1))
    umbral = max(0.008, float(np.percentile(rms, 30)) * 1.5)
    voz = rms > umbral
    if d.get("inicio") is not None and d.get("fin") is not None:
        a, b = max(0.0, float(d["inicio"])), min(total, float(d["fin"]))
        if not 3 <= b - a <= 25:
            raise ValueError("El tramo debe durar entre 3 y 25 segundos.")
    else:
        largo = min(12.0, total)
        w = int(largo / 0.02)
        paso = 25                                             # cada 0,5 s
        acum = np.concatenate([[0], np.cumsum(voz)])
        mejor = max(range(0, max(1, n - w + 1), paso), key=lambda i: acum[i + w] - acum[i])
        # Bordes en un silencio cercano (hasta 1 s), para no cortar palabras.
        ini, fin = mejor, min(n, mejor + w)
        for _ in range(50):
            if ini == 0 or not voz[ini]:
                break
            ini -= 1
        for _ in range(50):
            if fin >= n or not voz[fin - 1]:
                break
            fin += 1
        a, b = ini * 0.02, fin * 0.02
    tramo = audio[int(a * sr): int(b * sr)].copy()
    pico = float(np.abs(tramo).max()) or 1.0
    tramo *= min(3.0, 0.9 / pico)
    buf = io.BytesIO()
    sf.write(buf, tramo, sr, format="WAV", subtype="PCM_16")
    wav = buf.getvalue()
    texto = transcribe(wav, {"es": "es", "en": "en"}.get(d.get("idioma")))
    k = max(1, n // 120)                                     # 120 picos del audio completo para dibujarlo
    picos = [round(float(rms[i:i + k].max()), 4) for i in range(0, n, k)][:120]
    return {"referencia": base64.b64encode(wav).decode(), "texto": texto, "inicio": round(a, 2),
            "fin": round(b, 2), "total": round(total, 2), "picos": picos}


# ── Modo Cantar: tu voz cantando -> otra voz, mismos tiempos (cantar/cantar.py, PyTorch aparte) ──
CANTAR = AQUI / "cantar"
MAX_CANCION = 160_000_000           # base64 de canción + música + muestra (~110 MB de archivos)
_cantos = {}                        # id -> estado del trabajo
_canto_lock = threading.Lock()      # un canto a la vez: usa casi toda la memoria


def cantar_instalado():
    hub = CANTAR / "hf" / "hub"
    return ((CANTAR / ".venv" / "bin" / "python").exists() and (CANTAR / "seed-vc" / "inference.py").exists()
            and any(hub.glob("models--Plachta--Seed-VC/snapshots/*/DiT_seed_v2_uvit_whisper_base_f0_44k*.pth"))
            and any(hub.glob("models--openai--whisper-small/snapshots/*/model.safetensors"))
            and any(hub.glob("models--nvidia--bigvgan_v2_44khz_128band_512x/snapshots/*/bigvgan_generator.pt")))


def _cantar_avance():
    """Porcentaje aproximado de la descarga de pesos del modo Cantar (~2,5 GB)."""
    if cantar_instalado():
        return 100
    total = sum(f.stat().st_size for f in (CANTAR / "hf").rglob("*") if f.is_file()) if (CANTAR / "hf").exists() else 0
    return min(99, int(total / 2_490_000_000 * 100))


def modelos_canto():
    """Modelos afinados con la voz de alguien (cantar/seed-vc/runs/<nombre>/ft_model.pth).
    Si la carpeta trae referencia.wav, la grabación de la voz nueva pasa a ser opcional."""
    runs = CANTAR / "seed-vc" / "runs"
    if not runs.exists():
        return []
    return [{"nombre": r.name, "con_muestra": (r / "referencia.wav").exists()}
            for r in sorted(runs.iterdir()) if (r / "ft_model.pth").exists() and any(r.glob("*.yml"))]


def _guarda_b64(texto, destino):
    try:
        crudo = base64.b64decode(texto or "", validate=True)
    except Exception:
        raise ValueError("Un archivo llegó dañado.")
    if len(crudo) < 1000:
        raise ValueError("Falta un archivo o está vacío.")
    destino.write_bytes(crudo)
    return destino


def _limpia_cantos():
    import shutil
    for k, t in list(_cantos.items()):
        if time.time() - t["creado"] > 3 * 3600:
            shutil.rmtree(t["carpeta"], ignore_errors=True)
            _cantos.pop(k, None)


def nuevo_canto(d):
    import secrets
    import subprocess
    if not cantar_instalado():
        raise LookupError("El modo Cantar todavía se está instalando en esta Mac.")
    if any(t["estado"] in ("cola", "trabajando") for t in _cantos.values()):
        raise ValueError("Ya hay una canción en proceso. Espera a que termine.")
    _limpia_cantos()
    ident = secrets.token_hex(6)
    carpeta = Path(tempfile.mkdtemp(prefix="canto-"))
    entrada = carpeta / "entrada"
    entrada.mkdir()
    cancion = _guarda_b64(d.get("cancion"), entrada / "cancion")
    modelo = next((m for m in modelos_canto() if m["nombre"] == d.get("modelo")), None)
    if d.get("modelo") and not modelo:
        raise ValueError("Ese modelo entrenado ya no está en esta computadora.")
    if not d.get("muestra") and modelo and modelo["con_muestra"]:
        muestra = CANTAR / "seed-vc" / "runs" / modelo["nombre"] / "referencia.wav"   # la guardada al entrenar
    else:
        muestra = _guarda_b64(d.get("muestra"), entrada / "muestra")
    musica = _guarda_b64(d.get("musica"), entrada / "musica") if d.get("musica") else None
    semitonos = max(-24, min(24, int(d.get("semitonos") or 0)))
    mezcla = d.get("mezcla") if d.get("mezcla") in ("solo", "duo", "partes") else "solo"
    tramos = ",".join(f"{float(a):.2f}-{float(b):.2f}" for a, b in (d.get("tramos") or []) if float(b) > float(a))
    separar = d.get("separar") if d.get("separar") in ("auto", "si", "no") else "auto"
    pasos = max(10, min(50, int(d.get("pasos") or 30)))
    cmd = [str(CANTAR / ".venv" / "bin" / "python"), str(CANTAR / "cantar.py"), "--cancion", str(cancion),
           "--muestra", str(muestra), "--salida", str(carpeta / "salida"), "--semitonos", str(semitonos),
           "--mezcla", mezcla, "--tramos", tramos, "--separar", separar, "--pasos", str(pasos)]
    if musica:
        cmd += ["--musica", str(musica)]
    if d.get("limpiar_muestra"):
        cmd.append("--limpiar-muestra")
    if modelo:
        cmd += ["--modelo", modelo["nombre"]]
    t = {"id": ident, "estado": "cola", "avance": 0, "texto": "En espera", "error": "", "carpeta": carpeta,
         "creado": time.time(), "inicio": None, "fin": None}
    _cantos[ident] = t

    def corre():
        with _canto_lock:
            t["estado"], t["inicio"] = "trabajando", time.time()
            with _lock:                       # suelta el modelo de voz: Seed-VC necesita la memoria
                _cargados.clear()
                _libera()
            p = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, cwd=CANTAR)
            cola = []
            for linea in p.stdout:
                linea = linea.strip()
                if linea.startswith("AVANCE "):
                    _, num, *txt = linea.split(" ", 2)
                    t["avance"], t["texto"] = int(num), (txt[0] if txt else "")
                elif linea.startswith("ERROR "):
                    t["error"] = linea[6:]
                cola = (cola + [linea])[-20:]
            p.wait()
            t["fin"] = time.time()
            for f in entrada.iterdir():       # las entradas no se guardan
                f.unlink(missing_ok=True)
            if p.returncode == 0 and (carpeta / "salida" / "mezcla.wav").exists():
                t["estado"], t["avance"] = "listo", 100
            else:
                t["estado"] = "error"
                t["error"] = t["error"] or "No se pudo convertir la canción."
                print("error cantar", " | ".join(cola[-6:]), flush=True)

    threading.Thread(target=corre, daemon=True).start()
    return {"id": ident}


def estado_canto(ident):
    t = _cantos.get(ident)
    if not t:
        return None
    sal = t["carpeta"] / "salida"
    archivos = [n for n in ("mezcla", "voz", "musica") if (sal / f"{n}.wav").exists()] if t["estado"] == "listo" else []
    dur = 0.0
    if archivos:
        import wave                       # mezcla.wav es PCM 16 bits: no hace falta soundfile
        with wave.open(str(sal / "mezcla.wav")) as w:
            dur = w.getnframes() / w.getframerate()
    fin = t["fin"] or time.time()
    return {"id": ident, "estado": t["estado"], "avance": t["avance"], "texto": t["texto"], "error": t["error"],
            "archivos": archivos, "duracion": round(dur, 2),
            "segundos": round(fin - t["inicio"], 1) if t["inicio"] else 0}


IDIOMA_TORCH = {"spanish": "Spanish", "english": "English"}


def _sintetiza(m, kw):
    """Una lista de (audio float32, sr) por línea del texto, con el motor que toque."""
    import numpy as np
    if MOTOR == "mlx":
        import mlx.core as mx
        return [(np.asarray(r.audio.astype(mx.float32)), r.sample_rate) for r in m.generate(**kw)]
    lineas = [x.strip() for x in kw["text"].split("\n") if x.strip()]
    gen = {"temperature": kw["temperature"], "max_new_tokens": kw.get("max_tokens", 2400), "do_sample": True}
    idioma = IDIOMA_TORCH.get(kw["lang_code"], "Auto")
    salida = []
    for linea in lineas:
        if "ref_audio" in kw:
            wavs, sr = m.generate_voice_clone(text=linea, language=idioma, ref_audio=kw["ref_audio"],
                                              ref_text=kw["ref_text"], **gen)
        elif "voice" in kw:
            extra = {"instruct": kw["instruct"]} if kw.get("instruct") else {}
            wavs, sr = m.generate_custom_voice(text=linea, language=idioma, speaker=kw["voice"], **extra, **gen)
        else:
            wavs, sr = m.generate_voice_design(text=linea, language=idioma, instruct=kw["instruct"], **gen)
        salida.append((np.asarray(wavs[0], dtype=np.float32), sr))
    return salida


def generar(d):
    import numpy as np
    import soundfile as sf

    modo = d.get("modo")
    if modo not in MODELOS:
        raise ValueError("Modo no válido.")
    texto = (d.get("texto") or "").strip()
    if not texto:
        raise ValueError("Escribe el texto que quieres oír.")
    if len(texto) > MAX_TEXTO:
        raise ValueError(f"El texto pasa de {MAX_TEXTO} caracteres.")
    idioma = IDIOMAS.get(d.get("idioma"), None)
    if not idioma:
        raise ValueError("Idioma no válido.")
    texto = para_voz(texto, d["idioma"])

    kw = {"text": texto, "lang_code": idioma, "split_pattern": "\n", "max_tokens": 2400}
    # 0.3–1.0; más baja = más estable, menos expresiva. Medido el 06-12-2026 (serena, dominio en español):
    # 0.9 (valor de fábrica) leyó mal 1 de 5; 0.6 leyó bien 5 de 5.
    t = d.get("temperatura")
    kw["temperature"] = 0.6 if t is None else min(1.0, max(0.3, float(t)))
    if modo == "describir":
        desc = (d.get("descripcion") or "").strip()
        if not desc:
            raise ValueError("Describe cómo suena la voz.")
        if len(desc) > MAX_DESCRIPCION:
            raise ValueError(f"La descripción pasa de {MAX_DESCRIPCION} caracteres.")
        kw["instruct"] = desc
    elif modo == "clonar":
        ref_texto = (d.get("referencia_texto") or "").strip()
        if not ref_texto:
            raise ValueError("Falta el texto que leíste en la grabación.")
        try:
            crudo = base64.b64decode(d.get("referencia") or "", validate=True)
        except Exception:
            raise ValueError("La grabación llegó dañada.")
        if len(crudo) < 1000:
            raise ValueError("Primero graba tu voz.")
        tmp = tempfile.NamedTemporaryFile(suffix=".wav", delete=False)
        tmp.write(crudo)
        tmp.close()
        try:
            info = sf.info(tmp.name)
        except Exception:
            os.unlink(tmp.name)
            raise ValueError("La grabación no es un WAV válido.")
        if not 3 <= info.duration <= 25:
            os.unlink(tmp.name)
            raise ValueError("La grabación debe durar entre 3 y 25 segundos.")
        kw["ref_audio"] = tmp.name
        kw["ref_text"] = ref_texto
    else:
        validas = {v["id"] for v in voces()}
        if d.get("voz") not in validas:
            raise ValueError("Elige una de las voces.")
        kw["voice"] = d["voz"]
        estilo = (d.get("estilo") or "").strip()[:200]
        if estilo and "1.7B" in str(MODELOS["voces"]):   # el 0.6B no sigue instrucciones de estilo
            kw["instruct"] = estilo

    # Duración razonable para el texto: ~0.11 s por carácter al hablar normal (medido en el banco de pruebas).
    tope = max(3.0, 0.11 * len(texto) * 1.6 + 1.5)

    def una_pasada(kw):
        partes, sr = [], None
        for audio_linea, sr in _sintetiza(m, kw):
            if partes:   # pausa real entre líneas
                partes.append(np.zeros(int(0.35 * sr), dtype=np.float32))
            partes.append(audio_linea)
        if not partes:
            return None, sr
        return compacta_silencios(np.concatenate(partes), sr), sr

    t0 = time.time()
    try:
        with _lock:
            m = _modelo(modo)
            cargado_en = time.time() - t0
            audio, sr = una_pasada(kw)
            # Si sale arrastrado o con relleno: otro intento más estable y, si sigue, uno sin la
            # instrucción de estilo (a veces el estilo provoca risas o pausas de más). Gana el más corto.
            reintentos = [dict(kw, temperature=max(0.3, kw["temperature"] - 0.2))]
            if kw.get("instruct") and modo == "voces":
                reintentos.append({k: v for k, v in reintentos[0].items() if k != "instruct"})
            for kw2 in reintentos:
                if audio is not None and len(audio) / sr <= tope:
                    break
                otro, sr2 = una_pasada(kw2)
                if otro is not None and (audio is None or len(otro) < len(audio)):
                    audio, sr = otro, sr2
            _ultimo_uso[modo] = time.time()
            _libera()
    finally:
        if kw.get("ref_audio"):
            os.unlink(kw["ref_audio"])
    if audio is None:
        raise RuntimeError("El modelo no devolvió audio.")
    # Ajustes por escena: duración objetivo (manda sobre la velocidad), velocidad y tono.
    velocidad = min(1.4, max(0.7, float(d.get("velocidad") or 1)))
    if d.get("duracion_objetivo"):
        velocidad = min(1.4, max(0.7, (len(audio) / sr) / max(0.5, float(d["duracion_objetivo"]))))
    tono = min(4.0, max(-4.0, float(d.get("tono") or 0)))
    audio = ajusta(audio, sr, velocidad, tono)
    buf = io.BytesIO()
    sf.write(buf, audio, sr, format="WAV", subtype="PCM_16")
    return buf.getvalue(), len(audio) / sr, time.time() - t0, cargado_en


class Manejador(BaseHTTPRequestHandler):
    server_version = "LaboratorioVoz/1"

    def log_message(self, fmt, *args):
        print("%s %s" % (self.address_string(), fmt % args), flush=True)

    def _cors(self):
        origen = self.headers.get("Origin", "")
        if ORIGEN_OK.match(origen):
            self.send_header("Access-Control-Allow-Origin", origen)
            self.send_header("Vary", "Origin")
            self.send_header("Access-Control-Allow-Private-Network", "true")
            self.send_header("Access-Control-Expose-Headers", "X-Duracion, X-Tiempo, X-Carga")

    def _json(self, codigo, obj):
        cuerpo = json.dumps(obj, ensure_ascii=False).encode()
        self.send_response(codigo)
        self._cors()
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(cuerpo)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(cuerpo)

    def do_OPTIONS(self):
        self.send_response(204)
        self._cors()
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Access-Control-Max-Age", "600")
        self.end_headers()

    def do_GET(self):
        ruta = urlparse(self.path).path
        if ruta in ("/", "/index.html"):
            cuerpo = (AQUI / "ui.html").read_bytes()
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(cuerpo)))
            self.send_header("Cache-Control", "no-store")
            self.send_header("Content-Security-Policy",
                             "default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; "
                             "media-src 'self' blob:; img-src 'self' data:; frame-ancestors 'none'")
            self.end_headers()
            self.wfile.write(cuerpo)
            return
        estaticos = {"/gsap.min.js": "application/javascript", "/ui.css": "text/css", "/ui.js": "application/javascript"}
        if ruta in estaticos and (AQUI / ruta[1:]).exists():
            cuerpo = (AQUI / ruta[1:]).read_bytes()
            self.send_response(200)
            self.send_header("Content-Type", estaticos[ruta] + "; charset=utf-8")
            self.send_header("Content-Length", str(len(cuerpo)))
            self.send_header("Cache-Control", "no-cache")
            self.end_headers()
            self.wfile.write(cuerpo)
            return
        if ruta == "/api/intro":
            import soundfile as sf
            buf = io.BytesIO()
            sf.write(buf, intro_arpa(), 24000, format="WAV", subtype="PCM_16")
            cuerpo = buf.getvalue()
            self.send_response(200)
            self._cors()
            self.send_header("Content-Type", "audio/wav")
            self.send_header("Content-Length", str(len(cuerpo)))
            self.send_header("Cache-Control", "public, max-age=86400")
            self.end_headers()
            self.wfile.write(cuerpo)
            return
        m = re.fullmatch(r"/api/cantar/([0-9a-f]{12})(?:/(mezcla|voz|musica)\.wav)?", ruta)
        if m:
            e = estado_canto(m.group(1))
            if not e:
                return self._json(404, {"error": "Esa canción ya no está. Vuelve a convertirla."})
            if not m.group(2):
                return self._json(200, e)
            f = _cantos[m.group(1)]["carpeta"] / "salida" / f"{m.group(2)}.wav"
            if not f.exists():
                return self._json(404, {"error": "Ese archivo no existe."})
            self.send_response(200)
            self._cors()
            self.send_header("Content-Type", "audio/wav")
            self.send_header("Content-Length", str(f.stat().st_size))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            with open(f, "rb") as fh:
                while trozo := fh.read(1 << 20):
                    self.wfile.write(trozo)
            return
        if ruta == "/api/estado":
            return self._json(200, {
                "cantar": {"disponible": (CANTAR / "cantar.py").exists(), "instalado": cantar_instalado(),
                           "avance": _cantar_avance(), "modelos": modelos_canto(),
                           "trabajando": any(t["estado"] in ("cola", "trabajando") for t in _cantos.values())},
                "modelos": {m: {"instalado": _instalado(m), "cargado": m in _cargados, "avance": _avance(m)} for m in MODELOS},
                "voces": voces(),
                "tamanos": {m: ("1.7B" if "1.7B" in str(r) else "0.6B") for m, r in MODELOS.items()},
                "clon_1_7b_descargando": MOTOR == "mlx" and not (M / "1.7B-Base/model.safetensors").exists()
                                          and (M / "1.7B-Base").exists(),
                "idiomas": list(IDIOMAS),
                "motor": MOTOR,
                "limites": {"texto": MAX_TEXTO, "descripcion": MAX_DESCRIPCION},
            })
        self._json(404, {"error": "No existe."})

    def do_POST(self):
        ruta = urlparse(self.path).path
        if ruta == "/api/referencia":
            try:
                n = int(self.headers.get("Content-Length") or 0)
                if n > MAX_AUDIO_SUBIDO:
                    return self._json(413, {"error": "El archivo es muy grande (máximo ~45 MB)."})
                return self._json(200, preparar_referencia(json.loads(self.rfile.read(n) or b"{}")))
            except ValueError as e:
                return self._json(400, {"error": str(e)})
            except Exception as e:  # noqa: BLE001
                print("error referencia", repr(e), flush=True)
                return self._json(500, {"error": "No pude preparar ese audio."})
        if ruta == "/api/cantar":
            try:
                n = int(self.headers.get("Content-Length") or 0)
                if n > MAX_CANCION:
                    return self._json(413, {"error": "Los archivos pesan demasiado (máximo ~110 MB entre todos)."})
                return self._json(200, nuevo_canto(json.loads(self.rfile.read(n) or b"{}")))
            except (ValueError, LookupError) as e:
                return self._json(400, {"error": str(e)})
            except Exception as e:  # noqa: BLE001
                print("error cantar", repr(e), flush=True)
                return self._json(500, {"error": "No pude empezar la conversión."})
        if ruta != "/api/generar":
            return self._json(404, {"error": "No existe."})
        try:
            n = int(self.headers.get("Content-Length") or 0)
            if n > MAX_CUERPO:
                return self._json(413, {"error": "Petición demasiado grande."})
            d = json.loads(self.rfile.read(n) or b"{}")
            if not _cola.acquire(blocking=False):
                self.send_response(429)
                self._cors()
                self.send_header("Retry-After", "20")
                cuerpo = json.dumps({"error": "Hay muchas voces en cola. Prueba en unos segundos."}, ensure_ascii=False).encode()
                self.send_header("Content-Type", "application/json; charset=utf-8")
                self.send_header("Content-Length", str(len(cuerpo)))
                self.end_headers()
                self.wfile.write(cuerpo)
                return
            try:
                wav, dur, tiempo, carga = generar(d)
            finally:
                _cola.release()
        except (ValueError, LookupError) as e:
            return self._json(400, {"error": str(e)})
        except Exception as e:  # noqa: BLE001
            print("error", repr(e), flush=True)
            return self._json(500, {"error": "No se pudo generar el audio. Inténtalo de nuevo."})
        self.send_response(200)
        self._cors()
        self.send_header("Content-Type", "audio/wav")
        self.send_header("Content-Length", str(len(wav)))
        self.send_header("X-Duracion", f"{dur:.2f}")
        self.send_header("X-Tiempo", f"{tiempo:.2f}")
        self.send_header("X-Carga", f"{carga:.2f}")
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(wav)


if __name__ == "__main__":
    _limita_cache()
    threading.Thread(target=_descargar_inactivos, daemon=True).start()
    srv = ThreadingHTTPServer(("127.0.0.1", PUERTO), Manejador)
    print(f"Laboratorio de voz en http://127.0.0.1:{PUERTO}", flush=True)
    srv.serve_forever()
