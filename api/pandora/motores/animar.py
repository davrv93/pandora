"""Animar una imagen (E5-A2, version barata v1): empuje, respiracion y paralaje leve por capas, sin modelo.

Camino principal (Pillow + ffmpeg): para cada cuadro se deforma la imagen con una malla (Image.MESH): cada vertice lleva su zoom y su
desplazamiento segun una «profundidad» suave (centro = cerca, bordes = lejos). Es el paralaje por capas de un solo paso: sin capas
que dupliquen bordes. Mas empuje de toda la imagen y una respiracion lenta; el resultado va por una tuberia a ffmpeg (libx264).
El remuestreo es subpixel y bicubico, asi que no tiembla.
Respaldo sin Pillow: un empuje suave con zoompan de ffmpeg.
Etiqueta honesta: «Imagen animada».
"""
import math
import subprocess

from .. import config
from ..errores import ErrorMotor
from ..medios import FORMATOS_TRABAJO, sonda
from .base import A709, ETIQUETAS_709, Resultado, ffmpeg

try:
    from PIL import Image, ImageOps
except ImportError:   # pragma: no cover
    Image = None

NOMBRE = "animar"
FPS = 30
SEGUNDOS = 4.0
ETIQUETA = "Imagen animada"


def disponible():
    return True    # ffmpeg es obligatorio en la imagen; con Pillow sale mejor, sin Pillow cae al respaldo


def _ease(t):
    return t * t * (3 - 2 * t)


def _cubrir(img, W, H, margen):
    """Imagen reducida para que cubra (W,H)*margen con el mismo aspecto que la salida; no sube mas del doble del original."""
    sw, sh = img.size
    fo = W / H
    # recorte central al aspecto de salida
    if sw / sh > fo:
        nw = int(round(sh * fo))
        img = img.crop(((sw - nw) // 2, 0, (sw - nw) // 2 + nw, sh))
    else:
        nh = int(round(sw / fo))
        img = img.crop((0, (sh - nh) // 2, sw, (sh - nh) // 2 + nh))
    objetivo = (int(W * margen), int(H * margen))
    if img.size[0] > objetivo[0]:
        img = img.resize(objetivo, Image.LANCZOS)
    return img


def _con_pillow(trabajo, info, progreso, W, H, ruta):
    img = Image.open(info["ruta"])
    img.load()
    img = ImageOps.exif_transpose(img).convert("RGB")
    img = _cubrir(img, W, H, 1.3)
    sw, sh = img.size
    k = sw / W
    n = int(SEGUNDOS * FPS)
    # malla de celdas de 40 px: cada vertice lleva su propio zoom y desplazamiento segun su «profundidad» (centro = cerca), asi el
    # paralaje es continuo (sin capas que dupliquen los bordes) y se remuestrea una sola vez por cuadro
    paso = 40
    xs_ = list(range(0, W, paso)) + [W]
    ys_ = list(range(0, H, paso)) + [H]
    prof = [[math.exp(-(((x / W - 0.5) / 0.34) ** 2 + ((y / H - 0.5) / 0.40) ** 2)) for x in xs_] for y in ys_]
    cmd = [config.CFG.ffmpeg, "-nostdin", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", "%dx%d" % (W, H), "-r", str(FPS),
           "-i", "-", "-vf", A709, "-c:v", "libx264", "-preset", "veryfast", "-crf", "19", "-pix_fmt", "yuv420p", *ETIQUETAS_709,
           "-movflags", "+faststart", "-threads", str(config.CFG.hilos), str(ruta)]
    enc = subprocess.Popen(cmd, stdin=subprocess.PIPE, stderr=subprocess.DEVNULL)
    try:
        for f in range(n):
            if trabajo.cancelado():
                raise ErrorMotor("Se canceló.", "cancelado")
            t = f / (n - 1)
            e = _ease(t)
            resp = 1 + 0.006 * math.sin(2 * math.pi * f / FPS / 3.0)        # respiracion lenta (~3 s)
            zb = (1.08 + 0.035 * e) * resp                                    # empuje de toda la imagen
            zd = 0.025 + 0.035 * e                                            # lo cercano se acerca un poco mas
            dx, dy = -0.010 * (e - 0.5) * sw, -0.004 * (e - 0.5) * sh        # el plano cercano se desliza al reves del lejano
            pts = []
            for j, y in enumerate(ys_):
                fila = []
                for i, x in enumerate(xs_):
                    d = prof[j][i]
                    z = zb + zd * d
                    fila.append((sw / 2 + (x - W / 2) * k / z + dx * d, sh / 2 + (y - H / 2) * k / z + dy * d))
                pts.append(fila)
            malla = []
            for j in range(len(ys_) - 1):
                for i in range(len(xs_) - 1):
                    nw, ne, sw_, se = pts[j][i], pts[j][i + 1], pts[j + 1][i], pts[j + 1][i + 1]
                    malla.append(((xs_[i], ys_[j], xs_[i + 1], ys_[j + 1]), nw + sw_ + se + ne))
            enc.stdin.write(img.transform((W, H), Image.MESH, malla, Image.BICUBIC).tobytes())
            if f % 6 == 0:
                progreso(0.05 + 0.9 * f / n, "Dando movimiento")
        enc.stdin.close()
        if enc.wait(timeout=120) != 0:
            raise ErrorMotor("No pude animar esa imagen. Prueba con otra.")
    except BrokenPipeError:
        raise ErrorMotor("No pude animar esa imagen. Prueba con otra.")
    finally:
        if enc.poll() is None:
            enc.kill()


def _con_ffmpeg(info, progreso, W, H, ruta):
    n = int(SEGUNDOS * FPS)
    vf = ("scale=%d:%d:force_original_aspect_ratio=increase:flags=lanczos,crop=%d:%d,"
          "zoompan=z='1.08+0.07*on/%d':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=%d:s=%dx%d:fps=%d,%s"
          % (W * 3, H * 3, W * 3, H * 3, n, n, W, H, FPS, A709))
    progreso(0.2, "Dando movimiento")
    ffmpeg(["-i", info["ruta"], "-vf", vf, "-frames:v", n, "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", *ETIQUETAS_709, "-movflags", "+faststart",
            "-threads", config.CFG.hilos, ruta], timeout=240)


def crear(trabajo, progreso):
    info = trabajo.archivo(trabajo.params["imagen_id"])
    if info["clase"] != "imagen":
        raise ErrorMotor("Para animar necesito una imagen.", "invalido")
    W, H = FORMATOS_TRABAJO[trabajo.params["formato"]]
    progreso(0.03, "Leyendo tu imagen")
    id_, ruta = trabajo.salida("mp4")
    if Image is not None:
        _con_pillow(trabajo, info, progreso, W, H, ruta)
    else:
        _con_ffmpeg(info, progreso, W, H, ruta)
    progreso(0.98, "Terminando")
    return Resultado(ruta, "video/mp4", W, H, SEGUNDOS, ETIQUETA, "video")
