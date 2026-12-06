"""Archivos de Pandora: subidas, resultados y limpieza a las 24 h. Solo se hablan ids; las rutas las genera el servidor."""
import os
import threading
import time

from . import config
from .medios import ruta_archivo, nuevo_id


class Almacen:
    def __init__(self, db):
        self.db = db
        self.lock = threading.Lock()
        config.CFG.archivos.mkdir(parents=True, exist_ok=True)

    def nueva_ruta(self, ext):
        id_ = nuevo_id()
        return id_, ruta_archivo("%s.%s" % (id_, ext))

    def registrar(self, id_, usuario, clase, ruta, mime, ancho=None, alto=None, duracion=None, publico=False):
        ahora = time.time()
        self.db.nuevo_archivo({"id": id_, "usuario": usuario, "clase": clase, "nombre": os.path.basename(str(ruta)), "mime": mime,
                               "bytes": os.path.getsize(ruta), "ancho": ancho, "alto": alto, "duracion": duracion,
                               "publico": publico, "creado": ahora, "caduca": ahora + config.CFG.ttl})

    def _fila(self, id_):
        r = self.db.archivo(id_)
        if r and r["caduca"] <= time.time():
            return None
        return r

    @staticmethod
    def _info(r):
        cl = r["clase"]
        return {"id": r["id"], "clase": "video" if cl.startswith("video") else cl, "ruta": ruta_archivo(r["nombre"]), "mime": r["mime"], "ancho": r["ancho"],
                "alto": r["alto"], "duracion": r["duracion"], "audio": cl in ("audio", "video_audio"),
                "bytes": r["bytes"], "caduca": r["caduca"]}

    def info(self, usuario, id_):
        """Info de un archivo propio (o None)."""
        r = self._fila(id_)
        if not r or r["usuario"] != usuario or not ruta_archivo(r["nombre"]).exists():
            return None
        return self._info(r)

    def publico(self, id_):
        """Info para servir GET /archivo/{id}: los resultados se sirven por su id (sirve para el QR); las subidas, solo al dueño."""
        r = self._fila(id_)
        if not r or not ruta_archivo(r["nombre"]).exists():
            return None
        return dict(self._info(r), dueno=r["usuario"], es_publico=bool(r["publico"]))

    def limpiar(self, ahora=None):
        """Borra archivos y trabajos caducados. Devuelve (archivos, trabajos)."""
        ahora = ahora if ahora is not None else time.time()
        archivos, trabajos = self.db.caducados(ahora)
        for r in archivos:
            try:
                ruta_archivo(r["nombre"]).unlink(missing_ok=True)
            except (OSError, ValueError):
                pass
            self.db.borrar_archivo(r["id"])
        for r in trabajos:
            self.db.borrar_trabajo(r["id"])
        from .db import dia_lima
        self.db.purgar_cupo(dia_lima(ahora - 2 * 86400))
        # huerfanos en disco (por ejemplo, de un reinicio a mitad de un trabajo)
        conocidos = {r["nombre"] for r in self.db.q("SELECT nombre FROM archivos")}
        for f in config.CFG.archivos.iterdir():
            if f.is_file() and f.name not in conocidos and ahora - f.stat().st_mtime > 3600:
                f.unlink(missing_ok=True)
        return len(archivos), len(trabajos)
