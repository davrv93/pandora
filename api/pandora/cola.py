"""Cola de trabajos: dos carriles. PESADO (video, imagen, animar): un trabajo a la vez. LIGERO (voz, render): otro hilo, tambien de a uno.
Todo el estado vive en SQLite; la fila es una lista de ids en memoria. Cada cambio sube `version` y despierta a los SSE.
"""
import json
import threading
import time
import traceback

from . import config, motores
from .db import iso
from .errores import ErrorApi, ErrorMotor
from .medios import sonda
from .motores.base import Ejecucion

CARRIL = {"video": "pesada", "imagen": "pesada", "animar": "pesada", "voz": "ligera", "render": "ligera"}
GASTAN_CUPO = ("video", "imagen", "animar")


class Cola:
    def __init__(self, db, almacen):
        self.db, self.almacen = db, almacen
        self.cond = threading.Condition()
        self.fila = {"pesada": [], "ligera": []}
        self.activo = {"pesada": None, "ligera": None}
        self.cancelados = set()
        self.version = 0
        self.parar = False
        self.hilos = []
        self._recuperar()

    # ----------------------------------------------------------- arranque
    def _recuperar(self):
        """Los trabajos que quedaron a medias en un reinicio no se reanudan: se marcan con error y se devuelve el cupo."""
        for r in self.db.q("SELECT * FROM trabajos WHERE estado IN ('en_fila','creando')"):
            self._terminar_error(r, "falla", "El servidor se reinició mientras trabajaba. Vuelve a intentarlo.", reembolsa=True)

    def iniciar(self):
        for carril in ("pesada", "ligera"):
            h = threading.Thread(target=self._bucle, args=(carril,), name="pandora-" + carril, daemon=True)
            h.start()
            self.hilos.append(h)

    def detener(self):
        with self.cond:
            self.parar = True
            self.cond.notify_all()
        for h in self.hilos:
            h.join(timeout=3)

    # ----------------------------------------------------------- consultas
    def largo(self, carril=None):
        with self.cond:
            carriles = [carril] if carril else list(self.fila)
            return sum(len(self.fila[c]) + (1 if self.activo[c] else 0) for c in carriles)

    def de_usuario(self, usuario, carril):
        n = 0
        with self.cond:
            ids = list(self.fila[carril]) + ([self.activo[carril]] if self.activo[carril] else [])
        for i in ids:
            r = self.db.trabajo(i)
            if r and r["usuario"] == usuario:
                n += 1
        return n

    def posicion(self, id_):
        with self.cond:
            for c in self.fila:
                if id_ in self.fila[c]:
                    return self.fila[c].index(id_) + 1
        return 0

    def publico(self, r):
        d = {"id": r["id"], "tipo": r["tipo"], "estado": r["estado"],
             "posicion": self.posicion(r["id"]) if r["estado"] == "en_fila" else 0,
             "progreso": round(float(r["progreso"]), 3), "etapa": r["etapa"], "donde": "nube",
             "creado": iso(r["creado"]), "caduca": iso(r["caduca"])}
        if r["resultado"]:
            d["resultado"] = json.loads(r["resultado"])
        if r["etiqueta"]:
            d["etiqueta"] = r["etiqueta"]
        if r["error"]:
            d["error"] = json.loads(r["error"])
        return d

    # ----------------------------------------------------------- entrada
    def encolar(self, t):
        """t: dict con id, usuario, tipo, categoria, params, gasta_cupo, dia. Devuelve la posicion (1 = la siguiente)."""
        carril = CARRIL[t["tipo"]]
        tope = config.CFG.max_fila_pesada if carril == "pesada" else config.CFG.max_fila_ligera
        por_usuario = config.CFG.max_por_usuario_pesada if carril == "pesada" else config.CFG.max_por_usuario_ligera
        if self.largo(carril) >= tope:
            raise ErrorApi("ocupado", "Hay mucha gente creando ahora. Inténtalo en unos minutos.")
        if self.de_usuario(t["usuario"], carril) >= por_usuario:
            raise ErrorApi("ocupado", "Ya tienes %d en camino. Espera a que salga alguno." % por_usuario)
        ahora = time.time()
        t.setdefault("creado", ahora)
        t.setdefault("caduca", ahora + config.CFG.ttl)
        t["etapa"] = "En fila"
        self.db.nuevo_trabajo(t)
        with self.cond:
            self.fila[carril].append(t["id"])
            pos = len(self.fila[carril])
            self.version += 1
            self.cond.notify_all()
        return pos

    def cancelar(self, id_, usuario):
        r = self.db.trabajo(id_)
        if not r or r["usuario"] != usuario:
            raise ErrorApi("no_existe", "No encuentro ese trabajo.")
        with self.cond:
            for c in self.fila:
                if id_ in self.fila[c]:
                    self.fila[c].remove(id_)
                    self._terminar_error(r, "cancelado", "Cancelaste este trabajo.", reembolsa=True)
                    return self.db.trabajo(id_)
            if self.activo["pesada"] == id_ or self.activo["ligera"] == id_:
                self.cancelados.add(id_)
        return self.db.trabajo(id_)

    # ----------------------------------------------------------- SSE
    def esperar(self, id_, version, timeout=15.0):
        """Bloquea hasta que cambie algo (o venza `timeout`). Devuelve (fila, version_nueva)."""
        with self.cond:
            if self.version == version and not self.parar:
                self.cond.wait(timeout)
            return self.db.trabajo(id_), self.version

    def _aviso(self):
        with self.cond:
            self.version += 1
            self.cond.notify_all()

    # ----------------------------------------------------------- trabajo
    def _terminar_error(self, r, codigo, mensaje, reembolsa=True):
        self.db.actualizar_trabajo(r["id"], estado="error", etapa="No se pudo", error={"error": codigo, "mensaje": mensaje})
        if reembolsa and r["gasta_cupo"] and r["dia"]:
            self.db.cupo_devolver(r["usuario"], r["dia"])
        self._aviso()

    def _bucle(self, carril):
        while True:
            with self.cond:
                while not self.fila[carril] and not self.parar:
                    self.cond.wait(1.0)
                if self.parar:
                    return
                id_ = self.fila[carril].pop(0)
                self.activo[carril] = id_
                self.version += 1
                self.cond.notify_all()
            try:
                self._ejecutar(id_)
            except Exception:   # noqa: BLE001  nada debe tumbar el hilo
                traceback.print_exc()
            finally:
                with self.cond:
                    self.activo[carril] = None
                    self.cancelados.discard(id_)
                    self.version += 1
                    self.cond.notify_all()

    def _ejecutar(self, id_):
        r = self.db.trabajo(id_)
        if not r or r["estado"] != "en_fila":
            return
        params = json.loads(r["params"] or "{}")
        self.db.actualizar_trabajo(id_, estado="creando", progreso=0.01, etapa="Empezando")
        self._aviso()
        ultimo = [0.0, ""]

        def progreso(frac, etapa):
            frac = max(0.0, min(0.99, float(frac)))
            if etapa != ultimo[1] or abs(frac - ultimo[0]) >= 0.004:
                ultimo[0], ultimo[1] = frac, etapa
                self.db.actualizar_trabajo(id_, progreso=frac, etapa=etapa)
                self._aviso()

        ej = Ejecucion(id=id_, usuario=r["usuario"], tipo=r["tipo"], categoria=r["categoria"] or "", params=params,
                       almacen=self.almacen, cancelado=lambda: id_ in self.cancelados)
        try:
            motor = motores.elegir(r["tipo"], r["categoria"])
            res = motor.crear(ej, progreso)
            self._registrar(r, res)
        except ErrorMotor as e:
            self._terminar_error(self.db.trabajo(id_), e.codigo, e.mensaje, e.reembolsa)
        except ErrorApi as e:
            self._terminar_error(self.db.trabajo(id_), e.codigo, e.mensaje, True)
        except Exception:   # noqa: BLE001
            traceback.print_exc()
            self._terminar_error(self.db.trabajo(id_), "falla", "Algo falló al crear. Inténtalo otra vez.", True)

    def _registrar(self, r, res):
        id_arch = res.ruta.stem
        clase, dur = res.clase, res.duracion
        if clase == "video":
            try:
                s = sonda(res.ruta)
                dur = s.get("duracion") or dur
                clase = "video_audio" if s.get("audio") else "video"
            except ErrorApi:
                pass
        self.almacen.registrar(id_arch, r["usuario"], clase, res.ruta, res.mime, res.ancho, res.alto, dur, publico=True)
        resultado = {"archivo_id": id_arch, "url": "%s/archivo/%s" % (config.CFG.prefijo, id_arch), "mime": res.mime,
                     "ancho": res.ancho, "alto": res.alto}
        if dur:
            resultado["duracion"] = round(dur, 3)
        campos = {"estado": "listo", "progreso": 1.0, "etapa": "Listo", "resultado": resultado}
        if res.etiqueta:
            campos["etiqueta"] = res.etiqueta
        self.db.actualizar_trabajo(r["id"], **campos)
        self._aviso()
