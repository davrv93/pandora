"""SQLite (stdlib): trabajos, archivos y cupo diario. Una conexion compartida protegida por un candado."""
import json
import os
import sqlite3
import threading
import time
from datetime import datetime, timedelta, timezone

LIMA = timezone(timedelta(hours=-5))   # sin horario de verano


def dia_lima(ahora=None):
    return datetime.fromtimestamp(ahora if ahora is not None else time.time(), LIMA).strftime("%Y-%m-%d")


def reinicio_cupo(ahora=None):
    d = datetime.fromtimestamp(ahora if ahora is not None else time.time(), LIMA)
    sig = (d + timedelta(days=1)).replace(hour=0, minute=0, second=0, microsecond=0)
    return sig.isoformat()


def iso(ts):
    return datetime.fromtimestamp(ts, timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


ESQUEMA = """
CREATE TABLE IF NOT EXISTS trabajos(
  id TEXT PRIMARY KEY, usuario TEXT NOT NULL, tipo TEXT NOT NULL, categoria TEXT, estado TEXT NOT NULL,
  progreso REAL NOT NULL DEFAULT 0, etapa TEXT NOT NULL DEFAULT '', resultado TEXT, etiqueta TEXT, error TEXT,
  params TEXT, gasta_cupo INTEGER NOT NULL DEFAULT 0, dia TEXT, creado REAL NOT NULL, caduca REAL NOT NULL);
CREATE INDEX IF NOT EXISTS i_trabajos_usuario ON trabajos(usuario, creado);
CREATE TABLE IF NOT EXISTS archivos(
  id TEXT PRIMARY KEY, usuario TEXT NOT NULL, clase TEXT NOT NULL, nombre TEXT NOT NULL, mime TEXT NOT NULL,
  bytes INTEGER NOT NULL, ancho INTEGER, alto INTEGER, duracion REAL, publico INTEGER NOT NULL DEFAULT 0,
  creado REAL NOT NULL, caduca REAL NOT NULL);
CREATE INDEX IF NOT EXISTS i_archivos_usuario ON archivos(usuario);
CREATE TABLE IF NOT EXISTS cupo(usuario TEXT NOT NULL, dia TEXT NOT NULL, usados INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY(usuario, dia));
"""


class Base:
    def __init__(self, ruta):
        ruta = str(ruta)
        if ruta != ":memory:":
            os.makedirs(os.path.dirname(ruta), exist_ok=True)
        self.c = sqlite3.connect(ruta, check_same_thread=False, isolation_level=None)
        self.c.row_factory = sqlite3.Row
        self.lock = threading.RLock()
        with self.lock:
            self.c.execute("PRAGMA journal_mode=WAL")
            self.c.execute("PRAGMA synchronous=NORMAL")
            self.c.executescript(ESQUEMA)

    def cerrar(self):
        with self.lock:
            self.c.close()

    def q(self, sql, args=()):
        with self.lock:
            return self.c.execute(sql, args).fetchall()

    def uno(self, sql, args=()):
        with self.lock:
            return self.c.execute(sql, args).fetchone()

    def x(self, sql, args=()):
        with self.lock:
            return self.c.execute(sql, args).rowcount

    # --- trabajos ---
    def nuevo_trabajo(self, t):
        self.x("INSERT INTO trabajos(id,usuario,tipo,categoria,estado,progreso,etapa,etiqueta,params,gasta_cupo,dia,creado,caduca)"
               " VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)",
               (t["id"], t["usuario"], t["tipo"], t.get("categoria"), "en_fila", 0.0, t.get("etapa", "En fila"),
                t.get("etiqueta"), json.dumps(t.get("params", {}), ensure_ascii=False), 1 if t.get("gasta_cupo") else 0,
                t.get("dia"), t["creado"], t["caduca"]))

    def trabajo(self, id_):
        return self.uno("SELECT * FROM trabajos WHERE id=?", (id_,))

    def actualizar_trabajo(self, id_, **campos):
        if not campos:
            return
        for k in ("resultado", "error"):
            if k in campos and not isinstance(campos[k], (str, type(None))):
                campos[k] = json.dumps(campos[k], ensure_ascii=False)
        sql = "UPDATE trabajos SET " + ",".join(k + "=?" for k in campos) + " WHERE id=?"
        self.x(sql, tuple(campos.values()) + (id_,))

    def trabajos_de(self, usuario, desde):
        return self.q("SELECT * FROM trabajos WHERE usuario=? AND creado>=? ORDER BY creado DESC LIMIT 100", (usuario, desde))

    # --- archivos ---
    def nuevo_archivo(self, a):
        self.x("INSERT INTO archivos(id,usuario,clase,nombre,mime,bytes,ancho,alto,duracion,publico,creado,caduca)"
               " VALUES(?,?,?,?,?,?,?,?,?,?,?,?)",
               (a["id"], a["usuario"], a["clase"], a["nombre"], a["mime"], a["bytes"], a.get("ancho"), a.get("alto"),
                a.get("duracion"), 1 if a.get("publico") else 0, a["creado"], a["caduca"]))

    def archivo(self, id_):
        return self.uno("SELECT * FROM archivos WHERE id=?", (id_,))

    def bytes_usuario(self, usuario):
        r = self.uno("SELECT COALESCE(SUM(bytes),0) AS n FROM archivos WHERE usuario=?", (usuario,))
        return r["n"]

    # --- cupo ---
    def cupo_usado(self, usuario, dia):
        r = self.uno("SELECT usados FROM cupo WHERE usuario=? AND dia=?", (usuario, dia))
        return r["usados"] if r else 0

    def cupo_gastar(self, usuario, dia, limite):
        """Gasta una unidad si cabe. Devuelve True/False, de forma atomica."""
        with self.lock:
            usados = self.cupo_usado(usuario, dia)
            if usados >= limite:
                return False
            self.c.execute("INSERT INTO cupo(usuario,dia,usados) VALUES(?,?,1) "
                           "ON CONFLICT(usuario,dia) DO UPDATE SET usados=usados+1", (usuario, dia))
            return True

    def cupo_devolver(self, usuario, dia):
        self.x("UPDATE cupo SET usados=MAX(0,usados-1) WHERE usuario=? AND dia=?", (usuario, dia))

    # --- limpieza ---
    def caducados(self, ahora):
        return (self.q("SELECT id, nombre FROM archivos WHERE caduca<=?", (ahora,)),
                self.q("SELECT id FROM trabajos WHERE caduca<=? AND estado IN ('listo','error')", (ahora,)))

    def borrar_archivo(self, id_):
        self.x("DELETE FROM archivos WHERE id=?", (id_,))

    def borrar_trabajo(self, id_):
        self.x("DELETE FROM trabajos WHERE id=?", (id_,))

    def purgar_cupo(self, dia):
        self.x("DELETE FROM cupo WHERE dia<?", (dia,))
