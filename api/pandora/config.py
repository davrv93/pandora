"""Configuracion por variables de entorno (se leen al importar y cada vez que se llama a `recargar`)."""
import os
from pathlib import Path

AQUI = Path(__file__).resolve().parent
RAIZ_API = AQUI.parent


def _bool(nombre, defecto=False):
    v = os.environ.get(nombre)
    if v is None:
        return defecto
    return v.strip().lower() in ("1", "true", "si", "sí", "yes", "on")


def _int(nombre, defecto, minimo=0):
    try:
        return max(minimo, int(os.environ.get(nombre, defecto)))
    except (TypeError, ValueError):
        return defecto


class Config:
    def __init__(self):
        e = os.environ.get
        self.host = e("PANDORA_HOST", "127.0.0.1")
        self.puerto = _int("PANDORA_PUERTO", 18810, 1)
        self.prefijo = e("PANDORA_PREFIJO", "/pandora/api").rstrip("/")
        self.datos = Path(e("PANDORA_DATOS", str(RAIZ_API / "datos")))
        self.lms_url = e("PANDORA_LMS_URL", "http://127.0.0.1:8080").rstrip("/")
        self.sin_lms = _bool("PANDORA_SIN_LMS")
        self.cupo_diario = _int("PANDORA_CUPO_DIARIO", 10)
        self.simulado = _bool("PANDORA_MOTOR_SIMULADO")
        self.sim_pausa = float(e("PANDORA_SIM_PAUSA", "0.5"))
        self.paisajes_url = e("PANDORA_PAISAJES_URL", "http://127.0.0.1:18803").rstrip("/")
        self.paisajes_dur = 4 if e("PANDORA_PAISAJES_DUR", "2") == "4" else 2
        self.paisajes_espera = _int("PANDORA_PAISAJES_ESPERA", 1200, 5)   # s como maximo esperando a Paisajes
        self.ffmpeg = e("PANDORA_FFMPEG", "ffmpeg")
        self.ffprobe = e("PANDORA_FFPROBE", "ffprobe")
        self.hilos = _int("PANDORA_FFMPEG_HILOS", 2, 1)
        self.ttl = _int("PANDORA_TTL_SEGUNDOS", 86400, 1)   # los archivos y trabajos duran 24 h
        self.max_img = _int("PANDORA_MAX_IMAGEN", 8 * 1024 * 1024, 1024)
        self.max_audio = _int("PANDORA_MAX_AUDIO", 16 * 1024 * 1024, 1024)
        self.max_audio_seg = float(e("PANDORA_MAX_AUDIO_SEG", "60"))
        self.max_json = _int("PANDORA_MAX_JSON", 256 * 1024, 1024)
        self.max_bytes_usuario = _int("PANDORA_MAX_BYTES_USUARIO", 500 * 1024 * 1024, 1024)
        self.max_fila_pesada = _int("PANDORA_MAX_FILA", 10, 1)
        self.max_fila_ligera = _int("PANDORA_MAX_FILA_LIGERA", 20, 1)
        self.max_por_usuario_pesada = _int("PANDORA_MAX_USUARIO_PESADA", 2, 1)
        self.max_por_usuario_ligera = _int("PANDORA_MAX_USUARIO_LIGERA", 3, 1)
        self.max_render_seg = float(e("PANDORA_MAX_RENDER_SEG", "120"))
        self.render_timeout = _int("PANDORA_RENDER_TIMEOUT", 900, 10)
        self.max_sse = _int("PANDORA_MAX_SSE", 60, 1)
        self.peticiones_min = _int("PANDORA_PETICIONES_MIN", 60, 1)   # POST por usuario y minuto
        self.origenes = [o.strip().rstrip("/") for o in e("PANDORA_ORIGENES", "").split(",") if o.strip()]
        self.musica = Path(e("PANDORA_MUSICA", str(RAIZ_API / "musica")))
        self.fuentes = RAIZ_API / "fuentes"
        self.stickers = RAIZ_API / "stickers" / "stickers.json"
        self.limpieza_cada = _int("PANDORA_LIMPIEZA_CADA", 600, 1)
        self.curso = e("PANDORA_CURSO", "")   # ruta del curso: vacío = <datos>/curso.json o la de fábrica; «abierta» = sin curso

    @property
    def archivos(self):
        return self.datos / "archivos"

    @property
    def db(self):
        return self.datos / "pandora.sqlite3"


CFG = Config()


def recargar():
    """Vuelve a leer el entorno (las pruebas cambian variables y llaman a esto)."""
    global CFG
    CFG = Config()
    return CFG
