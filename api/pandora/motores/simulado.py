"""Motor simulado (PANDORA_MOTOR_SIMULADO=1): genera un video o una imagen de prueba con ffmpeg y un progreso realista."""
import time

from .. import config
from ..medios import FORMATOS_TRABAJO
from .base import A709, ETIQUETAS_709, Resultado, ffmpeg

NOMBRE = "simulado"


def disponible():
    return config.CFG.simulado


def _pausa(progreso, desde, hasta, etapa, pasos=4):
    for i in range(pasos):
        time.sleep(config.CFG.sim_pausa)
        progreso(desde + (hasta - desde) * (i + 1) / pasos, etapa)


def crear(trabajo, progreso):
    W, H = FORMATOS_TRABAJO[trabajo.params["formato"]]
    progreso(0.05, "Leyendo tu idea")
    _pausa(progreso, 0.05, 0.2, "Leyendo tu idea", 2)
    _pausa(progreso, 0.2, 0.85, "Pintando", 6)
    if trabajo.tipo == "imagen":
        id_, ruta = trabajo.salida("jpg")
        ffmpeg(["-f", "lavfi", "-i", "gradients=s=%dx%d:c0=0x5A43D1:c1=0xF5BD55:c2=0xFF8FB6:nb_colors=3:seed=7:d=1" % (W, H),
                "-frames:v", "1", "-q:v", "3", ruta])
        progreso(0.97, "Terminando")
        return Resultado(ruta, "image/jpeg", W, H, None, "Imagen de prueba (simulada)", "imagen")
    id_, ruta = trabajo.salida("mp4")
    progreso(0.88, "Dando movimiento")
    ffmpeg(["-f", "lavfi", "-i", "testsrc2=s=%dx%d:r=30:d=3" % (W, H), "-f", "lavfi", "-i", "anullsrc=r=44100:cl=stereo", "-shortest", "-vf", A709,
            "-c:v", "libx264", "-preset", "veryfast", "-crf", "24", "-pix_fmt", "yuv420p", *ETIQUETAS_709, "-c:a", "aac", "-b:a", "64k",
            "-movflags", "+faststart", "-threads", str(config.CFG.hilos), ruta])
    progreso(0.97, "Terminando")
    return Resultado(ruta, "video/mp4", W, H, 3.0, "Video de prueba (simulado)", "video")
