"""Servidor HTTP de Pandora (stdlib: ThreadingHTTPServer). Rutas y errores segun docs/CONTRATO_API.md."""
import email.parser
import email.policy
import json
import os
import re
import secrets
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit

from . import VERSION, categorias, config, curso, grafica, medios, moderacion, motores, musica, sesion, traduccion
from .almacen import Almacen
from .cola import CARRIL, GASTAN_CUPO, Cola
from .db import Base, dia_lima, iso, reinicio_cupo
from .errores import ErrorApi, NoDisponible
from .medios import FORMATOS, id_valido
from .motores import render as motor_render
from . import proyecto as proyecto_mod

TIPOS = ("video", "imagen", "animar")
CLAVES_TRABAJO = {"tipo", "categoria", "texto", "imagen_id", "formato"}
CABECERAS = {
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "Cross-Origin-Resource-Policy": "same-origin",
    "X-Frame-Options": "DENY",
    "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'; sandbox",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
}


class Estado:
    """Todo lo compartido por los manejadores (base, almacen, cola, limites)."""

    def __init__(self):
        c = config.CFG
        c.datos.mkdir(parents=True, exist_ok=True)
        self.db = Base(c.db)
        self.almacen = Almacen(self.db)
        self.cola = Cola(self.db, self.almacen)
        self.sse = 0
        self.lock = threading.Lock()
        self.golpes = {}          # usuario -> [ts...] de POST del ultimo minuto
        self.parar = threading.Event()
        self.hilo_limpieza = None

    def iniciar(self):
        self.cola.iniciar()
        self.hilo_limpieza = threading.Thread(target=self._limpiar, name="pandora-limpieza", daemon=True)
        self.hilo_limpieza.start()

    def _limpiar(self):
        while not self.parar.wait(config.CFG.limpieza_cada):
            try:
                self.almacen.limpiar()
            except Exception as e:   # noqa: BLE001
                print("limpieza: %r" % e, file=sys.stderr, flush=True)

    def detener(self):
        self.parar.set()
        self.cola.detener()
        try:
            self.db.cerrar()
        except Exception:   # noqa: BLE001
            pass

    def golpe(self, usuario):
        """Limita los POST por usuario y minuto."""
        ahora = time.time()
        with self.lock:
            l = [t for t in self.golpes.get(usuario, []) if ahora - t < 60]
            if len(l) >= config.CFG.peticiones_min:
                self.golpes[usuario] = l
                raise ErrorApi("cupo", "Vas muy rápido. Espera un momento y vuelve a intentarlo.")
            l.append(ahora)
            self.golpes[usuario] = l
            if len(self.golpes) > 5000:
                self.golpes = {u: v for u, v in self.golpes.items() if v and ahora - v[-1] < 60}


ESTADO = None


def estado():
    global ESTADO
    if ESTADO is None:
        ESTADO = Estado()
    return ESTADO


class Manejador(BaseHTTPRequestHandler):
    server_version = "Pandora"
    sys_version = ""
    protocol_version = "HTTP/1.0"

    def log_message(self, fmt, *a):   # sin registro por peticion (no se imprimen cookies ni textos de la gente)
        pass

    # ------------------------------------------------------------ respuestas
    def _cab(self, extra=None):
        for k, v in CABECERAS.items():
            self.send_header(k, v)
        for k, v in (extra or {}).items():
            self.send_header(k, v)

    def json(self, cuerpo, codigo=200, extra=None):
        datos = json.dumps(cuerpo, ensure_ascii=False).encode()
        self.send_response(codigo)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(datos)))
        self.send_header("Cache-Control", "no-store")
        self._cab(extra)
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(datos)

    def error(self, e):
        self.json(e.cuerpo(), e.http)

    # ------------------------------------------------------------ entrada
    def ruta(self):
        p = urlsplit(self.path).path
        pre = config.CFG.prefijo
        if pre and (p == pre or p.startswith(pre + "/")):
            p = p[len(pre):] or "/"
        return p

    def usuario(self):
        return sesion.usuario(self.headers.get("Cookie"))

    def _origen_ok(self):
        o = self.headers.get("Origin")
        if not o or config.CFG.sin_lms:
            return True
        o = o.rstrip("/")
        if o in config.CFG.origenes:
            return True
        host = self.headers.get("X-Forwarded-Host") or self.headers.get("Host") or ""
        return urlsplit(o).netloc == host.split(",")[0].strip()

    def _cuerpo_json(self):
        if "application/json" not in (self.headers.get("Content-Type") or ""):
            raise ErrorApi("invalido", "Envía JSON.")
        try:
            n = int(self.headers.get("Content-Length", ""))
        except ValueError:
            raise ErrorApi("invalido", "Falta el tamaño del pedido.")
        if n < 0 or n > config.CFG.max_json:
            raise ErrorApi("demasiado_grande", "El pedido es demasiado grande.", 413)
        try:
            d = json.loads(self.rfile.read(n).decode("utf-8"))
        except (ValueError, UnicodeDecodeError):
            raise ErrorApi("invalido", "El pedido no es un JSON válido.")
        if not isinstance(d, dict):
            raise ErrorApi("invalido", "El pedido debe ser un objeto.")
        return d

    # ------------------------------------------------------------ GET
    def do_HEAD(self):
        self.do_GET()

    def do_GET(self):
        try:
            self._get()
        except ErrorApi as e:
            self.error(e)
        except (BrokenPipeError, ConnectionResetError):
            pass
        except Exception as e:   # noqa: BLE001
            print("GET %s: %r" % (self.path.split("?")[0], e), file=sys.stderr, flush=True)
            self.error(ErrorApi("falla", "Algo salió mal. Inténtalo otra vez."))

    def _get(self):
        p = self.ruta()
        E = estado()
        if p == "/salud":
            return self.json({"ok": True, "fila": E.cola.largo("pesada"), "motores": motores.estado(), "version": VERSION})
        if p == "/categorias":
            return self.json(categorias.listar())
        if p == "/curso":
            return self.json(curso.estado())
        if p == "/yo":
            u = self.usuario()
            dia = dia_lima()
            return self.json({"usuario": u, "cupo": {"usados": E.db.cupo_usado(u["id"], dia), "limite": config.CFG.cupo_diario,
                                                     "reinicia": reinicio_cupo()}})
        if p == "/mis":
            u = self.usuario()
            return self.json([E.cola.publico(r) for r in E.db.trabajos_de(u["id"], time.time() - config.CFG.ttl)])
        m = re.fullmatch(r"/trabajos/([a-f0-9]{32})", p)
        if m:
            r = self._trabajo_propio(m[1])
            return self.json(E.cola.publico(r))
        m = re.fullmatch(r"/trabajos/([a-f0-9]{32})/eventos", p)
        if m:
            return self._sse(self._trabajo_propio(m[1]))
        m = re.fullmatch(r"/archivo/([a-f0-9]{32})", p)
        if m:
            return self._archivo(m[1])
        if p == "/musica":
            return self.json(musica.catalogo())
        m = re.fullmatch(r"/musica/([a-z0-9][a-z0-9_-]{0,63})", p)
        if m:
            info = musica.buscar(m[1])
            if not info:
                raise ErrorApi("no_existe", "Esa pista no existe.")
            return self._enviar(info["ruta"], musica.mime(info["ruta"]), m[1], publico=True)
        raise ErrorApi("no_existe", "No existe.")

    def _trabajo_propio(self, id_):
        u = self.usuario()
        r = estado().db.trabajo(id_)
        if not r or r["usuario"] != u["id"] or r["caduca"] <= time.time():
            raise ErrorApi("no_existe", "No encuentro ese trabajo.")
        return r

    # ------------------------------------------------------------ SSE
    def _sse(self, r):
        E = estado()
        with E.lock:
            if E.sse >= config.CFG.max_sse:
                raise ErrorApi("ocupado", "Hay demasiadas conexiones abiertas. Usa el sondeo.")
            E.sse += 1
        try:
            self.send_response(200)
            self.send_header("Content-Type", "text/event-stream; charset=utf-8")
            self.send_header("Cache-Control", "no-store")
            self.send_header("X-Accel-Buffering", "no")
            self._cab()
            self.end_headers()
            id_, version, ultimo = r["id"], -1, None
            fin = time.time() + 3600
            while time.time() < fin and not E.cola.parar:
                r, version_n = E.cola.esperar(id_, version, 15.0)
                if r is None:
                    break
                pub = E.cola.publico(r)
                clave = json.dumps(pub, sort_keys=True)
                if clave != ultimo:
                    ultimo = clave
                    self.wfile.write(("event: trabajo\ndata: %s\n\n" % json.dumps(pub, ensure_ascii=False)).encode())
                else:
                    self.wfile.write(b": ka\n\n")
                self.wfile.flush()
                version = version_n
                if pub["estado"] in ("listo", "error"):
                    break
        except (BrokenPipeError, ConnectionResetError, OSError):
            pass
        finally:
            with E.lock:
                E.sse -= 1

    # ------------------------------------------------------------ archivos
    def _archivo(self, id_):
        E = estado()
        a = E.almacen.publico(id_)
        if not a:
            raise ErrorApi("no_existe", "Ese archivo ya caducó o no existe.")
        if not a["es_publico"]:      # las subidas solo las ve su dueño
            if self.usuario()["id"] != a["dueno"]:
                raise ErrorApi("no_existe", "Ese archivo ya caducó o no existe.")
        return self._enviar(a["ruta"], a["mime"], "pandora-" + id_[:8])

    def _enviar(self, ruta, mime, nombre, publico=False):
        """Archivo con soporte de Range (iOS no reproduce MP4 sin él)."""
        tam = os.path.getsize(ruta)
        ini, fin, codigo = 0, tam - 1, 200
        rng = self.headers.get("Range", "")
        m = re.fullmatch(r"bytes=(\d*)-(\d*)", rng.strip()) if rng else None
        if rng and not m:
            m = None
        if m and (m[1] or m[2]):
            if m[1]:
                ini = int(m[1])
                fin = min(int(m[2]), tam - 1) if m[2] else tam - 1
            else:
                ini = max(0, tam - int(m[2]))
            if ini > fin or ini >= tam:
                self.send_response(416)
                self.send_header("Content-Range", "bytes */%d" % tam)
                self.send_header("Content-Length", "0")
                self._cab()
                self.end_headers()
                return
            codigo = 206
        self.send_response(codigo)
        self.send_header("Content-Type", mime)
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("Content-Length", str(fin - ini + 1))
        self.send_header("Cache-Control", "public, max-age=86400" if publico else "private, max-age=3600")
        ext = os.path.splitext(str(ruta))[1]
        disp = "attachment" if "descargar=1" in (urlsplit(self.path).query or "") else "inline"
        self.send_header("Content-Disposition", '%s; filename="%s%s"' % (disp, nombre, ext))
        if codigo == 206:
            self.send_header("Content-Range", "bytes %d-%d/%d" % (ini, fin, tam))
        self._cab({"Content-Security-Policy": "default-src 'none'; sandbox"})
        self.end_headers()
        if self.command == "HEAD":
            return
        with open(ruta, "rb") as f:
            f.seek(ini)
            falta = fin - ini + 1
            while falta > 0:
                b = f.read(min(1 << 16, falta))
                if not b:
                    break
                self.wfile.write(b)
                falta -= len(b)

    # ------------------------------------------------------------ POST / DELETE
    def do_POST(self):
        try:
            self._post()
        except ErrorApi as e:
            self.error(e)
        except (BrokenPipeError, ConnectionResetError):
            pass
        except Exception as e:   # noqa: BLE001
            print("POST %s: %r" % (self.path.split("?")[0], e), file=sys.stderr, flush=True)
            self.error(ErrorApi("falla", "Algo salió mal. Inténtalo otra vez."))

    def do_DELETE(self):
        try:
            m = re.fullmatch(r"/trabajos/([a-f0-9]{32})", self.ruta())
            if not m:
                raise ErrorApi("no_existe", "No existe.")
            if not self._origen_ok():
                raise ErrorApi("invalido", "Origen no permitido.", 403)
            u = self.usuario()
            r = estado().cola.cancelar(m[1], u["id"])
            self.json(estado().cola.publico(r))
        except ErrorApi as e:
            self.error(e)

    def do_PUT(self):
        self.error(ErrorApi("invalido", "Método no permitido.", 405))

    do_PATCH = do_PUT

    def _post(self):
        p = self.ruta()
        if p not in ("/subir", "/trabajos", "/voz", "/render"):
            raise ErrorApi("no_existe", "No existe.")
        if not self._origen_ok():
            raise ErrorApi("invalido", "Origen no permitido.", 403)
        u = self.usuario()
        E = estado()
        E.golpe(u["id"])
        if p == "/subir":
            return self._subir(u)
        d = self._cuerpo_json()
        if p == "/trabajos":
            return self._trabajo(u, d)
        if p == "/voz":
            return self._voz(u, d)
        return self._render(u, d)

    # --- /subir
    def _subir(self, u):
        E = estado()
        c = config.CFG
        ct = self.headers.get("Content-Type") or ""
        m = re.search(r"boundary=([^;]+)", ct)
        if not ct.lower().startswith("multipart/form-data") or not m:
            raise ErrorApi("invalido", "Envía el archivo como formulario (multipart).")
        try:
            n = int(self.headers.get("Content-Length", ""))
        except ValueError:
            raise ErrorApi("invalido", "Falta el tamaño del archivo.")
        tope = max(c.max_img, c.max_audio) + 4096
        if n <= 0 or n > tope:
            raise ErrorApi("demasiado_grande", "El archivo es muy grande (imágenes hasta %d MB, audios hasta 60 s)." % (c.max_img // 1048576), 413)
        cuerpo = self.rfile.read(n)
        if len(cuerpo) != n:
            raise ErrorApi("invalido", "Se cortó la subida. Inténtalo otra vez.")
        msg = email.parser.BytesParser(policy=email.policy.HTTP).parsebytes(
            b"Content-Type: multipart/form-data; boundary=" + m[1].strip().strip('"').encode() + b"\r\nMIME-Version: 1.0\r\n\r\n" + cuerpo)
        datos = None
        for parte in (msg.iter_parts() if msg.is_multipart() else []):
            if parte.get_param("name", header="content-disposition") == "archivo":
                datos = parte.get_payload(decode=True)
                break
        if not datos:
            raise ErrorApi("invalido", "Falta el archivo.")
        tipo, ext, mime = medios.tipo_por_firma(datos)
        if tipo is None:
            raise ErrorApi("invalido", "Ese formato no se puede usar. Imágenes: jpg, png o webp. Audio: webm, ogg, mp4 o wav.")
        curso.exigir("animar" if tipo == "imagen" else "voz")     # 403 si su clase aún no se abrió
        if tipo == "imagen" and len(datos) > c.max_img:
            raise ErrorApi("demasiado_grande", "La imagen pesa más de %d MB." % (c.max_img // 1048576), 413)
        if tipo == "audio" and len(datos) > c.max_audio:
            raise ErrorApi("demasiado_grande", "El audio es muy pesado. Máximo 60 s.", 413)
        if E.db.bytes_usuario(u["id"]) + len(datos) > c.max_bytes_usuario:
            raise ErrorApi("cupo", "Llegaste al límite de archivos guardados por hoy. Se liberan solos a las 24 h.")
        id_, ruta = E.almacen.nueva_ruta(ext)
        with open(ruta, "wb") as f:
            f.write(datos)
        try:
            info = medios.sonda(ruta)
            if tipo == "imagen":
                if not info["video"] or not info["ancho"] or info["ancho"] * info["alto"] > medios.MAX_PIXELES:
                    raise ErrorApi("invalido", "Esa imagen no se puede leer o es demasiado grande.")
                ancho, alto, dur = info["ancho"], info["alto"], None
                if grafica.HAY_PIL:
                    ruta, id_, ext, mime, ancho, alto = self._normalizar_imagen(ruta, id_, ext, mime, E)
            else:
                if not info["audio"] or info["video"]:
                    raise ErrorApi("invalido", "Eso no parece un audio.")
                dur = info["duracion"]
                if not dur or dur > c.max_audio_seg + 0.5:
                    raise ErrorApi("invalido", "El audio dura más de %d segundos." % c.max_audio_seg)
                ancho = alto = None
            E.almacen.registrar(id_, u["id"], tipo, ruta, mime, ancho, alto, dur, publico=False)
        except Exception:
            ruta.unlink(missing_ok=True)
            raise
        self.json({"id": id_, "tipo": tipo, "ancho": ancho, "alto": alto, "duracion": dur}, 200)

    @staticmethod
    def _normalizar_imagen(ruta, id_, ext, mime, E):
        """Gira segun EXIF, quita metadatos, limita a 2048 px de lado largo y la guarda como jpg (o png con transparencia)."""
        from PIL import Image, ImageOps
        try:
            Image.MAX_IMAGE_PIXELS = medios.MAX_PIXELES
            im = Image.open(ruta)
            im.load()
            im = ImageOps.exif_transpose(im)
            if max(im.size) > 2048:
                im.thumbnail((2048, 2048), Image.LANCZOS)
            alfa = im.mode in ("RGBA", "LA") or "transparency" in im.info
            nuevo_ext, nuevo_mime = ("png", "image/png") if alfa else ("jpg", "image/jpeg")
            im = im.convert("RGBA" if alfa else "RGB")
            id2, ruta2 = E.almacen.nueva_ruta(nuevo_ext)
            if alfa:
                im.save(ruta2, "PNG", optimize=False)
            else:
                im.save(ruta2, "JPEG", quality=92)
        except (OSError, ValueError, Image.DecompressionBombError):
            raise ErrorApi("invalido", "Esa imagen no se puede leer.")
        ruta.unlink(missing_ok=True)
        return ruta2, id2, nuevo_ext, nuevo_mime, im.size[0], im.size[1]

    # --- /trabajos
    def _trabajo(self, u, d):
        E = estado()
        extra = set(d) - CLAVES_TRABAJO
        if extra:
            raise ErrorApi("invalido", "Campo desconocido: «%s»." % sorted(extra)[0][:30])
        tipo, cat, fmt = d.get("tipo"), d.get("categoria"), d.get("formato")
        if tipo not in TIPOS:
            raise ErrorApi("invalido", "El tipo debe ser video, imagen o animar.")
        curso.exigir(tipo)                              # 403 si su clase aún no se abrió (antes de gastar nada)
        if cat not in categorias.IDS:
            raise ErrorApi("invalido", "Esa categoría no existe.")
        if fmt not in FORMATOS:
            raise ErrorApi("invalido", "El formato debe ser 9:16, 1:1 o 16:9.")
        texto = d.get("texto", "")
        if texto is None:
            texto = ""
        if not isinstance(texto, str):
            raise ErrorApi("invalido", "El texto debe ser texto.")
        imagen_id = d.get("imagen_id")
        if tipo == "animar":
            if not id_valido(imagen_id):
                raise ErrorApi("invalido", "Para animar, sube primero una imagen.")
            if not E.almacen.info(u["id"], imagen_id) or E.almacen.info(u["id"], imagen_id)["clase"] != "imagen":
                raise ErrorApi("no_existe", "Esa imagen ya no está. Súbela de nuevo.")
        elif imagen_id is not None and not id_valido(imagen_id):
            raise ErrorApi("invalido", "imagen_id no es válido.")
        motores.elegir(tipo, cat)                       # 501 si no hay motor (antes de gastar nada)
        v = moderacion.revisar(texto, cat, obligatorio=(tipo != "animar"))
        if not v["ok"]:
            raise ErrorApi("moderacion", v["mensaje"], extra={"tipo": v["tipo"]})
        params = {"formato": fmt, "texto": texto.strip()}
        if tipo == "animar":
            params["imagen_id"] = imagen_id
        else:
            en, traducido = traduccion.prompt_ingles(texto.strip(), cat)
            params.update(en=en, traducido=traducido)
        dia = dia_lima()
        if not E.db.cupo_gastar(u["id"], dia, config.CFG.cupo_diario):
            raise ErrorApi("cupo", "Hoy ya usaste tus %d creaciones. Vuelve mañana." % config.CFG.cupo_diario,
                           extra={"reinicia": reinicio_cupo()})
        t = {"id": medios.nuevo_id(), "usuario": u["id"], "tipo": tipo, "categoria": cat, "params": params, "gasta_cupo": True, "dia": dia}
        try:
            pos = E.cola.encolar(t)
        except ErrorApi:
            E.db.cupo_devolver(u["id"], dia)
            raise
        self.json({"id": t["id"], "posicion": pos}, 202)

    # --- /voz
    def _voz(self, u, d):
        E = estado()
        curso.exigir("voz")
        if set(d) - {"audio_id", "preset"}:
            raise ErrorApi("invalido", "Campo desconocido.")
        presets = motores.voz.presets()
        if d.get("preset") not in presets:
            raise ErrorApi("invalido", "Ese efecto de voz no existe.")
        if not id_valido(d.get("audio_id")):
            raise ErrorApi("invalido", "Falta el audio.")
        info = E.almacen.info(u["id"], d["audio_id"])
        if not info or info["clase"] != "audio":
            raise ErrorApi("no_existe", "Ese audio ya no está. Grábalo de nuevo.")
        t = {"id": medios.nuevo_id(), "usuario": u["id"], "tipo": "voz", "categoria": "", "params": {"audio_id": d["audio_id"], "preset": d["preset"]}}
        self.json({"id": t["id"], "posicion": E.cola.encolar(t)}, 202)

    # --- /render
    def _render(self, u, d):
        E = estado()
        curso.exigir("editor")                          # el render arma lo que se hizo en el editor
        if set(d) - {"proyecto"}:
            raise ErrorApi("invalido", "Campo desconocido.")
        # validar de verdad ahora (da 400 al instante); el motor lo vuelve a validar al ejecutar
        proyecto_mod.validar(d.get("proyecto"), lambda i: E.almacen.info(u["id"], i), motor_render.resolver_musica(E.almacen, u["id"]))
        t = {"id": medios.nuevo_id(), "usuario": u["id"], "tipo": "render", "categoria": "", "params": {"proyecto": d["proyecto"]}}
        self.json({"id": t["id"], "posicion": E.cola.encolar(t)}, 202)


class Servidor(ThreadingHTTPServer):
    daemon_threads = True
    allow_reuse_address = True
    request_queue_size = 64

    def handle_error(self, request, client_address):
        pass    # BrokenPipe y similares: la persona cerro la pagina


def crear_servidor(host=None, puerto=None):
    E = estado()
    E.iniciar()
    return Servidor((host or config.CFG.host, config.CFG.puerto if puerto is None else puerto), Manejador)


def reiniciar_estado():
    """Para pruebas: descarta el estado global y la base."""
    global ESTADO
    if ESTADO is not None:
        ESTADO.detener()
    ESTADO = None


def main():
    srv = crear_servidor()
    print("Pandora API %s en http://%s:%d  (simulado=%s, sin_lms=%s)" % (VERSION, config.CFG.host, srv.server_address[1],
                                                                       config.CFG.simulado, config.CFG.sin_lms), flush=True)
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        srv.server_close()
        reiniciar_estado()
