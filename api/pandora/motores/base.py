"""Contrato de los motores: cada modulo de pandora/motores expone `disponible()` y `crear(trabajo, progreso)`.

`trabajo` es un `Ejecucion`: id, usuario, tipo, categoria, params (dict) y utilidades para ids/rutas.
`progreso(fraccion 0..1, etapa)` actualiza lo que ve la persona. `crear` devuelve un `Resultado`.
"""
from dataclasses import dataclass, field
from pathlib import Path
from typing import Callable, Optional

from .. import config
from ..errores import ErrorMotor


@dataclass
class Resultado:
    ruta: Path
    mime: str
    ancho: int
    alto: int
    duracion: Optional[float] = None
    etiqueta: Optional[str] = None
    clase: str = "video"


@dataclass
class Ejecucion:
    id: str
    usuario: str
    tipo: str
    categoria: str
    params: dict
    almacen: object = None
    cancelado: Callable[[], bool] = field(default=lambda: False)

    def salida(self, ext):
        """(archivo_id, ruta) nuevos para escribir un resultado."""
        return self.almacen.nueva_ruta(ext)

    def archivo(self, id_):
        """Info de un archivo propio, o ErrorMotor si ya no esta."""
        info = self.almacen.info(self.usuario, id_)
        if not info:
            raise ErrorMotor("Ese archivo ya no está disponible. Súbelo de nuevo.", "invalido")
        return info


# Todo MP4 que sirve la API lleva etiquetas BT.709 (sin ellas Chrome muestra otros colores en <video>). La conversion se hace de verdad
# (scale con matriz bt709, rango limitado) y luego se etiqueta, para que lo etiquetado sea lo que hay.
A709 = ("scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,"
        "setparams=colorspace=bt709:color_primaries=bt709:color_trc=bt709:range=tv")
ETIQUETAS_709 = ["-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709"]


def ffmpeg(args, timeout=300, desde=None):
    """Corre ffmpeg sin shell. Lanza ErrorMotor si falla."""
    import subprocess
    cmd = [config.CFG.ffmpeg, "-nostdin", "-hide_banner", "-v", "error", "-y"] + [str(a) for a in args]
    try:
        r = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout, stdin=subprocess.DEVNULL)
    except (OSError, subprocess.TimeoutExpired):
        raise ErrorMotor("No pude procesar el video. Inténtalo otra vez.")
    if r.returncode != 0:
        print("ffmpeg fallo: %s" % r.stderr.strip().replace("\n", " | ")[-400:], flush=True)
        raise ErrorMotor("No pude procesar el video. Inténtalo otra vez.")
