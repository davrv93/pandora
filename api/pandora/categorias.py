"""Categorias de Pandora (docs/CONTRATO_API.md). `disponible` = se puede crear video/imagen desde texto; animar sirve en todas."""
from . import motores

CATEGORIAS = [
    ("paisaje", "Paisajes"), ("animalitos", "Animalitos"), ("personas", "Personas"), ("vehiculos", "Vehículos"),
    ("lugares", "Lugares"), ("personajes", "Personajes animados"), ("anime", "Anime"), ("boceto", "Boceto"), ("doodles", "Doodles"),
]
IDS = tuple(c[0] for c in CATEGORIAS)
# categorias con motor de video/imagen desde texto
CON_MOTOR = ("paisaje",)


def listar():
    activo = bool(motores.estado()["paisaje"])
    sal = []
    for id_, nombre in CATEGORIAS:
        ok = id_ in CON_MOTOR and activo
        sal.append({"id": id_, "nombre": nombre, "tipos": ["video", "imagen", "animar"], "disponible": ok,
                    "tipos_disponibles": (["video", "imagen", "animar"] if ok else ["animar"]),
                    "nota": ("" if ok else ("Paisajes no responde ahora. Puedes animar una imagen tuya." if id_ in CON_MOTOR
                                            else "Pronto. Mientras tanto puedes animar una imagen tuya."))})
    return sal
