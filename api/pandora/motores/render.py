"""Motor de render del editor: Proyecto -> MP4 (E7-A2). Trabajo ligero."""
from .. import config, grafica, musica, proyecto, render
from ..errores import ErrorApi, ErrorMotor
from ..medios import id_valido
from .base import Resultado

NOMBRE = "render"


def disponible():
    return True


def resolver_musica(almacen, usuario):
    """Una pista es del catalogo del servidor (api/musica) o un audio propio subido (id de 32 hex)."""
    def f(pid):
        m = musica.buscar(pid)
        if m:
            return m
        if id_valido(pid):
            i = almacen.info(usuario, pid)
            if i and i["clase"] == "audio":
                return i
        return None
    return f


def crear(trabajo, progreso):
    try:
        p = proyecto.validar(trabajo.params["proyecto"], lambda i: trabajo.almacen.info(trabajo.usuario, i),
                             resolver_musica(trabajo.almacen, trabajo.usuario))
    except ErrorApi as e:
        raise ErrorMotor(e.mensaje, "invalido")
    id_, ruta = trabajo.salida("mp4")
    r = render.renderizar(p, ruta, progreso, lambda i: trabajo.almacen.info(trabajo.usuario, i), trabajo.cancelado)
    progreso(0.98, "Terminando")
    return Resultado(ruta, "video/mp4", r["ancho"], r["alto"], r["duracion"], "Video editado", "video")
