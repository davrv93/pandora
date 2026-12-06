"""Laboratorio de voz de Pandora: Qwen3-TTS (MLX) en la Mac, servido en 127.0.0.1.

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
import re
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse

os.environ.setdefault("HF_HUB_OFFLINE", "1")
os.environ.setdefault("TRANSFORMERS_OFFLINE", "1")

AQUI = Path(__file__).parent
PUERTO = int(os.environ.get("PUERTO", "18820"))
INACTIVO_S = 10 * 60          # descarga el modelo tras 10 min sin uso
MAX_TEXTO = 800
MAX_DESCRIPCION = 400
MAX_COLA = int(os.environ.get("MAX_COLA", "4"))   # peticiones esperando a la vez; la quinta recibe 429

MODELOS = {
    "describir": AQUI / "modelos" / "1.7B-VoiceDesign",
    "clonar": AQUI / "modelos" / "0.6B-Base",
    # «Voces listas»: el 0.6B si se bajó; si no, el 1.7B CustomVoice que ya trae JM VideoGen.
    "voces": next((r for r in (AQUI / "modelos" / "0.6B-CustomVoice",
                               Path.home() / "Downloads/wan-cpu-4gb/voz/modelos/mlx-1.7B")
                   if (r / "config.json").exists()), AQUI / "modelos" / "0.6B-CustomVoice"),
}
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


ESPERADO_MB = {"describir": 2390, "clonar": 1305, "voces": 1310}   # pesos sin tokenizador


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
        from mlx_audio.tts.utils import load_model
        _cargados[modo] = load_model(str(MODELOS[modo]))
    _ultimo_uso[modo] = time.time()
    return _cargados[modo]


def _descargar_inactivos():
    while True:
        time.sleep(30)
        with _lock:
            for modo in list(_cargados):
                if time.time() - _ultimo_uso.get(modo, 0) > INACTIVO_S:
                    del _cargados[modo]
                    gc.collect()
                    try:
                        import mlx.core as mx
                        mx.clear_cache()
                    except Exception:
                        pass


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
    return RE_DIRECCION.sub(cambia, texto)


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


def generar(d):
    import mlx.core as mx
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
        for r in m.generate(**kw):
            if partes:   # pausa real entre líneas
                partes.append(np.zeros(int(0.35 * r.sample_rate), dtype=np.float32))
            partes.append(np.asarray(r.audio.astype(mx.float32)))
            sr = r.sample_rate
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
    finally:
        if kw.get("ref_audio"):
            os.unlink(kw["ref_audio"])
    if audio is None:
        raise RuntimeError("El modelo no devolvió audio.")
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
        if ruta == "/api/estado":
            return self._json(200, {
                "modelos": {m: {"instalado": _instalado(m), "cargado": m in _cargados, "avance": _avance(m)} for m in MODELOS},
                "voces": voces(),
                "tamanos": {m: ("1.7B" if "1.7B" in str(r) else "0.6B") for m, r in MODELOS.items()},
                "idiomas": list(IDIOMAS),
                "limites": {"texto": MAX_TEXTO, "descripcion": MAX_DESCRIPCION},
            })
        self._json(404, {"error": "No existe."})

    def do_POST(self):
        if urlparse(self.path).path != "/api/generar":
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
    threading.Thread(target=_descargar_inactivos, daemon=True).start()
    srv = ThreadingHTTPServer(("127.0.0.1", PUERTO), Manejador)
    print(f"Laboratorio de voz en http://127.0.0.1:{PUERTO}", flush=True)
    srv.serve_forever()
