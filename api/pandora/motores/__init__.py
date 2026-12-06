"""Motores de Pandora. Interfaz de cada modulo: NOMBRE, disponible() -> bool, crear(trabajo, progreso) -> Resultado."""
from .. import config
from ..errores import NoDisponible
from . import animar, paisaje, render, simulado, voz

PESADOS = ("video", "imagen", "animar")
LIGEROS = ("voz", "render")


def elegir(tipo, categoria):
    """Motor para (tipo, categoria) o NoDisponible (501). Nunca devuelve un motor que no pueda trabajar."""
    if tipo == "animar":
        return animar
    if tipo in ("video", "imagen") and categoria == "paisaje":
        m = simulado if config.CFG.simulado else paisaje
        if m.disponible():
            return m
        raise NoDisponible("Paisajes no está disponible ahora mismo. Inténtalo en unos minutos.")
    if tipo in ("video", "imagen"):
        raise NoDisponible("Esta categoría todavía no está disponible: Pronto. Por ahora puedes crear paisajes o animar una imagen tuya.")
    if tipo == "voz":
        return voz
    if tipo == "render":
        return render
    raise NoDisponible()


def estado():
    """Para /salud: motores y si responden. Paisajes consulta al contenedor (2 s como maximo)."""
    return {"paisaje": bool((simulado if config.CFG.simulado else paisaje).disponible()), "animar": animar.disponible(),
            "voz": voz.disponible(), "render": render.disponible(), "imagen": False, "simulado": config.CFG.simulado}
