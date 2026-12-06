"""Render del editor (E7-A2): Proyecto validado -> ffmpeg -> MP4 H.264/AAC a 30 fps (1080x1920, 1080x1080 o 1920x1080).

Seguridad: el grafo de filtros solo lleva numeros y rutas que genera el servidor (ids hexadecimales). El texto del usuario nunca
llega a ffmpeg: se rasteriza a PNG con Pillow (grafica.py), asi que no hay inyeccion posible en el filtro.

Geometria identica a la vista previa (web/src/editor/proyecto.js: ventana, estadoTransicion, estadoTexto):
 - encuadre fijo: scale + crop de ffmpeg;
 - ken burns o transicion «zoom» (la ventana cambia por cuadro): se prerrenderiza el clip con Pillow (resize con `box` flotante)
   a un MP4 intermedio y entra al grafo como un clip normal.
"""
import json
import math
import os
import shutil
import subprocess
import tempfile
import threading
from pathlib import Path

from . import config, grafica
from .errores import ErrorMotor
from .medios import FORMATOS
from .proyecto import filtros

FPS = 30
A709 = "scale=out_color_matrix=bt709:out_range=tv"   # una sola conversion a BT.709 limitado (la vista previa y el MP4 coinciden)
try:
    from PIL import Image
except ImportError:   # pragma: no cover
    Image = None


def ventana(enc, fa, fo):
    """Espejo de `ventana` del editor: fracciones de la fuente (sx, sy, w, h)."""
    w1 = fo / fa if fo < fa else 1.0
    h1 = 1.0 if fo < fa else fa / fo
    z = min(3.0, max(1.0, enc["zoom"]))
    w, h = w1 / z, h1 / z
    cx = min(1 - w / 2, max(w / 2, enc["x"]))
    cy = min(1 - h / 2, max(h / 2, enc["y"]))
    return cx - w / 2, cy - h / 2, w, h


def _suave(k):
    k = min(1.0, max(0.0, k))
    return 1 - (1 - k) ** 3


def _lerp(a, b, k):
    return {"x": a["x"] + (b["x"] - a["x"]) * k, "y": a["y"] + (b["y"] - a["y"]) * k, "zoom": a["zoom"] + (b["zoom"] - a["zoom"]) * k}


def _par(n):
    return int(n) + (int(n) % 2)


def _f(x):
    return ("%.4f" % x).rstrip("0").rstrip(".") if x != int(x) else str(int(x))


def _adelay(seg):
    ms = max(0, round(seg * 1000))
    return "adelay=%d|%d" % (ms, ms)


class _Cancelar(Exception):
    pass


class Constructor:
    def __init__(self, p, salida, tmp, progreso, cancelado=lambda: False):
        self.p, self.salida, self.tmp = p, salida, Path(tmp)
        self.progreso = progreso
        self.cancelado = cancelado
        self.W, self.H = FORMATOS[p["formato"]]
        self.D = p["duracion"]
        self.entradas = []        # listas de argumentos de entrada
        self.filtros = []         # lineas del filtergraph
        self.audios = []          # etiquetas de audio a mezclar
        self.n_prerender = sum(1 for c in p["pistas"]["clips"] if self._necesita_prerender(c))
        self.hecho_prerender = 0

    # ------------------------------------------------------------ utilidades
    def entrada(self, args):
        self.entradas.append(args)
        return len(self.entradas) - 1

    def _necesita_prerender(self, c):
        return bool(c["ken_burns"]) or (c["transicion_entrada"] or {}).get("tipo") == "zoom"

    # ------------------------------------------------------------ clips
    def _geometria_estatica(self, c, sw, sh):
        W, H = self.W, self.H
        fa, fo = sw / sh, W / H
        w1 = fo / fa if fo < fa else 1.0
        h1 = 1.0 if fo < fa else fa / fo
        z = c["encuadre"]["zoom"]
        Wc, Hc = W / w1, H / h1
        SW, SH = max(W, _par(math.ceil(Wc * z))), max(H, _par(math.ceil(Hc * z)))
        sx, sy, w, h = ventana(c["encuadre"], fa, fo)
        X = int(round(min(SW - W, max(0, (sx + w / 2) * SW - W / 2)))) & ~1
        Y = int(round(min(SH - H, max(0, (sy + h / 2) * SH - H / 2)))) & ~1
        return SW, SH, X, Y

    def _prerender(self, c, i):
        """Clip con encuadre variable -> MP4 intermedio (W x H, 30 fps). Devuelve su ruta."""
        if Image is None:
            raise ErrorMotor("Falta Pillow en el servidor para el ken burns.")
        info, W, H = c["info"], self.W, self.H
        n = max(1, int(round(c["dur"] * FPS)))
        sal = self.tmp / ("kb%d.mp4" % i)
        dec = None
        base = None
        if info["clase"] == "imagen":
            base = Image.open(info["ruta"])
            base.load()
            base = base.convert("RGB")
            sw, sh = base.size
            if max(sw, sh) > 2 * max(W, H):
                f = 2 * max(W, H) / max(sw, sh)
                base = base.resize((max(2, int(sw * f)), max(2, int(sh * f))), Image.LANCZOS)
                sw, sh = base.size
        else:
            sw, sh = info["ancho"], info["alto"]
            dec = subprocess.Popen([config.CFG.ffmpeg, "-nostdin", "-v", "error", "-ss", _f(c["desde"]), "-t", _f(c["hasta"] - c["desde"]),
                                    "-i", str(info["ruta"]), "-vf", "fps=%d,setpts=(PTS-STARTPTS)/%s" % (FPS, _f(c["velocidad"])),
                                    "-frames:v", str(n), "-f", "rawvideo", "-pix_fmt", "rgb24", "-"],
                                   stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
        enc = subprocess.Popen([config.CFG.ffmpeg, "-nostdin", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", "%dx%d" % (W, H),
                                "-r", str(FPS), "-i", "-", "-c:v", "libx264", "-preset", "ultrafast", "-crf", "14", "-pix_fmt", "yuv420p",
                                "-threads", str(config.CFG.hilos), str(sal)], stdin=subprocess.PIPE, stderr=subprocess.DEVNULL)
        fa, fo = sw / sh, W / H
        kb = c["ken_burns"] or {"de": c["encuadre"], "a": c["encuadre"]}
        tr = c["transicion_entrada"]
        ultimo = None
        try:
            for k in range(n):
                if self.cancelado():
                    raise _Cancelar()
                t = k / FPS
                kk = min(1.0, t / max(0.001, c["dur"]))
                e = kk * kk * (3 - 2 * kk)
                en = _lerp(kb["de"], kb["a"], e)
                if tr and tr["tipo"] == "zoom":
                    en = dict(en, zoom=min(3.0, en["zoom"] * (1.25 - 0.25 * _suave(t / tr["duracion"]))))
                if dec is not None:
                    buf = dec.stdout.read(sw * sh * 3)
                    if len(buf) < sw * sh * 3:
                        if ultimo is None:
                            raise ErrorMotor("No pude leer el clip %d." % (i + 1))
                        base = ultimo
                    else:
                        base = Image.frombytes("RGB", (sw, sh), buf)
                        ultimo = base
                sx, sy, w, h = ventana(en, fa, fo)
                box = (sx * sw, sy * sh, (sx + w) * sw, (sy + h) * sh)
                enc.stdin.write(base.resize((W, H), Image.BICUBIC, box=box).tobytes())
            enc.stdin.close()
            if enc.wait(timeout=120) != 0:
                raise ErrorMotor("No pude preparar el movimiento del clip %d." % (i + 1))
        except BrokenPipeError:
            raise ErrorMotor("No pude preparar el movimiento del clip %d." % (i + 1))
        finally:
            for pr in (dec, enc):
                if pr and pr.poll() is None:
                    pr.kill()
        self.hecho_prerender += 1
        self.progreso(0.25 * self.hecho_prerender / max(1, self.n_prerender), "Preparando el movimiento")
        return sal

    def _clip(self, c, i):
        W, H, info = self.W, self.H, c["info"]
        if self._necesita_prerender(c):
            ruta = self._prerender(c, i)
            idx = self.entrada(["-i", str(ruta)])
            cadena = ["[%d:v]fps=%d" % (idx, FPS), "setpts=PTS-STARTPTS"]
        elif info["clase"] == "imagen":
            idx = self.entrada(["-loop", "1", "-framerate", str(FPS), "-t", _f(c["dur"]), "-i", str(info["ruta"])])
            SW, SH, X, Y = self._geometria_estatica(c, info["ancho"], info["alto"])
            cadena = ["[%d:v]scale=%d:%d:flags=lanczos" % (idx, SW, SH), "crop=%d:%d:%d:%d" % (W, H, X, Y), "setsar=1", "fps=%d" % FPS,
                      "setpts=PTS-STARTPTS"]
        else:
            idx = self.entrada(["-ss", _f(c["desde"]), "-t", _f(c["hasta"] - c["desde"]), "-i", str(info["ruta"])])
            SW, SH, X, Y = self._geometria_estatica(c, info["ancho"], info["alto"])
            cadena = ["[%d:v]fps=%d" % (idx, FPS), "setpts=(PTS-STARTPTS)/%s" % _f(c["velocidad"]),
                      "scale=%d:%d:flags=lanczos" % (SW, SH), "crop=%d:%d:%d:%d" % (W, H, X, Y), "setsar=1"]
        flt = filtros().get(c["filtro"])
        if flt:
            cadena += ["format=rgb24", flt]      # el color se mezcla en RGB (sRGB 0..255, como la vista previa)
        cadena += [A709, "format=yuv420p"]      # y se pasa una sola vez a YUV BT.709 limitado
        tr = c["transicion_entrada"]
        if tr and tr["tipo"] in ("fundido", "zoom"):
            cadena.append("fade=t=in:st=0:d=%s" % _f(tr["duracion"]))
        cadena.append("trim=duration=%s" % _f(c["dur"]))
        cadena.append("setpts=PTS-STARTPTS+%s/TB" % _f(c["en"]))
        self.filtros.append(",".join(cadena) + "[c%d]" % i)
        # audio del clip (solo videos con pista de audio)
        if info["clase"] == "video" and info.get("audio") and c["volumen"] > 0:
            if self._necesita_prerender(c):
                ia = self.entrada(["-ss", _f(c["desde"]), "-t", _f(c["hasta"] - c["desde"]), "-i", str(info["ruta"])])
            else:
                ia = idx
            a = ["[%d:a]aresample=44100" % ia, "aformat=channel_layouts=stereo"]
            if abs(c["velocidad"] - 1) > 1e-3:
                a.append("atempo=%s" % _f(c["velocidad"]))
            a += ["volume=%s" % _f(c["volumen"]), "atrim=duration=%s" % _f(c["dur"]), _adelay(c["en"] )]
            self.filtros.append(",".join(a) + "[ac%d]" % i)
            self.audios.append("[ac%d]" % i)
        return "c%d" % i

    # ------------------------------------------------------------ capas
    def _overlay(self, base, capa, x, y, nombre):
        self.filtros.append("[%s][%s]overlay=x='%s':y='%s':eof_action=pass:repeatlast=0:format=yuv420[%s]" % (base, capa, x, y, nombre))
        return nombre

    def _png(self, img, nombre):
        ruta = self.tmp / nombre
        img.save(ruta, "PNG", compress_level=1)
        return ruta

    def _texto(self, o, i, base, contador):
        W, H = self.W, self.H
        ancho_max = int(W * 0.86)
        dur = o["hasta"] - o["en"]
        img, w, h = grafica.texto_png(o["texto"], o["estilo"], o["tam"], ancho_max)
        x0 = int(round(min(max(0, o["x"] * W - w / 2), max(0, W - w))))
        y0 = int(round(min(max(0, o["y"] * H - h / 2), max(0, H - h))))
        anim = o["animacion"]
        if anim == "maquina":
            T = min(1.8, max(0.4, dur * 0.6))
            letras = len([ch for ch in o["texto"] if not ch.isspace()])
            K = max(1, min(letras, 24))
            lista = self.tmp / ("t%d.txt" % i)
            paso = T / K
            lineas = []
            for k in range(K):
                n_vis = max(1, round((k + 1) * letras / K))
                p = self._png(grafica.texto_png(o["texto"], o["estilo"], o["tam"], ancho_max, letras=n_vis)[0], "t%d_%d.png" % (i, k))
                lineas += ["file '%s'" % p, "duration %s" % _f(paso)]
            pf = self._png(img, "t%d_full.png" % i)
            lineas += ["file '%s'" % pf, "duration %s" % _f(max(0.05, dur - T)), "file '%s'" % pf]
            lista.write_text("\n".join(lineas) + "\n")
            idx = self.entrada(["-f", "concat", "-safe", "0", "-i", str(lista)])
            cad = ["[%d:v]fps=%d" % (idx, FPS), "format=rgba"]
            y = str(y0)
        else:
            pf = self._png(img, "t%d.png" % i)
            idx = self.entrada(["-loop", "1", "-framerate", str(FPS), "-t", _f(dur), "-i", str(pf)])
            cad = ["[%d:v]format=rgba" % idx]
            if anim == "subir":
                cad.append("fade=t=in:st=0:d=0.4:alpha=1")
                y = "%d+44*pow(1-min(1,(t-%s)/0.5),3)" % (y0, _f(o["en"]))
            else:
                cad.append("fade=t=in:st=0:d=0.35:alpha=1")
                y = str(y0)
        cad += [A709, "format=yuva420p", "trim=duration=%s" % _f(dur), "setpts=PTS-STARTPTS+%s/TB" % _f(o["en"])]
        self.filtros.append(",".join(cad) + "[x%d]" % i)
        return self._overlay(base, "x%d" % i, str(x0), y, "v%d" % next(contador))

    def _sticker(self, o, i, base, contador, resolver_imagen):
        W, H = self.W, self.H
        lado = int(min(W, H) * 0.25 * o["escala"])
        if o["id"] in grafica.sticker_ids():
            img = grafica.sticker_png(o["id"], lado, o["giro"])
        else:
            info = resolver_imagen(o["id"])
            im = Image.open(info["ruta"]).convert("RGBA")
            im.thumbnail((lado, lado), Image.LANCZOS)
            img = im.rotate(-o["giro"], resample=Image.BICUBIC, expand=True) if o["giro"] else im
        w, h = img.size
        x0 = int(round(o["x"] * W - w / 2))
        y0 = int(round(o["y"] * H - h / 2))
        pf = self._png(img, "s%d.png" % i)
        dur = o["hasta"] - o["en"]
        idx = self.entrada(["-loop", "1", "-framerate", str(FPS), "-t", _f(dur), "-i", str(pf)])
        self.filtros.append("[%d:v]format=rgba,%s,format=yuva420p,trim=duration=%s,setpts=PTS-STARTPTS+%s/TB[y%d]" % (idx, A709, _f(dur), _f(o["en"]), i))
        return self._overlay(base, "y%d" % i, str(x0), str(y0), "v%d" % next(contador))

    # ------------------------------------------------------------ audio
    def _audio(self):
        D = self.D
        for i, o in enumerate(self.p["pistas"]["voz"]):
            idx = self.entrada(["-i", str(o["info"]["ruta"])])
            a = ["[%d:a]aresample=44100" % idx, "aformat=channel_layouts=stereo", "volume=%s" % _f(o["volumen"]),
                 "atrim=duration=%s" % _f(max(0.05, D - o["en"])), _adelay(o["en"] )]
            self.filtros.append(",".join(a) + "[av%d]" % i)
            self.audios.append("[av%d]" % i)
        for i, o in enumerate(self.p["pistas"]["musica"]):
            idx = self.entrada(["-i", str(o["info"]["ruta"])])
            largo = min(D - o["en"], o["info"].get("duracion") or (D - o["en"]))
            f = min(o["fundido"], largo / 2)
            a = ["[%d:a]aresample=44100" % idx, "aformat=channel_layouts=stereo", "atrim=duration=%s" % _f(largo), "asetpts=PTS-STARTPTS"]
            if f > 0.01:
                a += ["afade=t=in:st=0:d=%s" % _f(f), "afade=t=out:st=%s:d=%s" % (_f(largo - f), _f(f))]
            a += ["volume=%s" % _f(o["volumen"]), _adelay(o["en"] )]
            self.filtros.append(",".join(a) + "[am%d]" % i)
            self.audios.append("[am%d]" % i)
        if self.audios:
            if len(self.audios) == 1:
                self.filtros.append("%sapad=whole_dur=%s,atrim=duration=%s[aout]" % (self.audios[0], _f(D), _f(D)))
            else:
                self.filtros.append("%samix=inputs=%d:normalize=0:duration=longest,alimiter=limit=0.95,apad=whole_dur=%s,atrim=duration=%s[aout]"
                                    % ("".join(self.audios), len(self.audios), _f(D), _f(D)))
        else:
            self.filtros.append("anullsrc=r=44100:cl=stereo,atrim=duration=%s[aout]" % _f(D))

    # ------------------------------------------------------------ montaje
    def construir(self, resolver_imagen):
        W, H, D = self.W, self.H, self.D
        self.filtros.append("color=c=black:s=%dx%d:r=%d:d=%s,format=yuv420p[b0]" % (W, H, FPS, _f(D)))
        base = "b0"
        n = 0

        def cont():
            nonlocal n
            while True:
                n += 1
                yield n
        contador = cont()
        for i, c in enumerate(self.p["pistas"]["clips"]):
            nombre = self._clip(c, i)
            tr = c["transicion_entrada"]
            if tr and tr["tipo"] == "deslizar":
                x = "if(lt(t-%s,%s),%d*pow(1-(t-%s)/%s,3),0)" % (_f(c["en"]), _f(tr["duracion"]), W, _f(c["en"]), _f(tr["duracion"]))
            else:
                x = "0"
            base = self._overlay(base, nombre, x, "0", "v%d" % next(contador))
        for i, o in enumerate(self.p["pistas"]["stickers"]):
            base = self._sticker(o, i, base, contador, resolver_imagen)
        for i, o in enumerate(self.p["pistas"]["texto"]):
            base = self._texto(o, i, base, contador)
        self.filtros.append("[%s]format=yuv420p,setparams=colorspace=bt709:color_primaries=bt709:color_trc=bt709:range=tv[vout]" % base)
        self._audio()

    def comando(self, grafo):
        cmd = [config.CFG.ffmpeg, "-nostdin", "-hide_banner", "-v", "error", "-y"]
        for e in self.entradas:
            cmd += e
        cmd += ["-filter_complex", grafo, "-map", "[vout]", "-map", "[aout]",
                "-c:v", "libx264", "-preset", "veryfast", "-crf", "21", "-x264-params", os.environ.get("PANDORA_X264", "ref=1:bframes=0:rc-lookahead=0:sync-lookahead=0"),
                "-pix_fmt", "yuv420p", "-profile:v", "high", "-r", str(FPS),
                "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
                "-c:a", "aac", "-b:a", "128k", "-ar", "44100", "-t", _f(self.D), "-movflags", "+faststart",
                "-threads", str(config.CFG.hilos), "-filter_complex_threads", str(config.CFG.hilos),
                "-progress", "pipe:1", "-nostats", str(self.salida)]
        return cmd


def renderizar(p, salida, progreso, resolver_imagen, cancelado=lambda: False):
    """p: proyecto validado (proyecto.validar). Escribe `salida` (.mp4). Devuelve {"ancho","alto","duracion"}."""
    if Image is None or not grafica.HAY_PIL:
        # sin Pillow no hay texto ni stickers ni ken burns: se avisa en vez de entregar un video incompleto
        if p["pistas"]["texto"] or p["pistas"]["stickers"]:
            raise ErrorMotor("Falta Pillow en el servidor para poner texto y stickers.")
    tmp = tempfile.mkdtemp(prefix="pandora-render-")
    try:
        progreso(0.02, "Preparando tu video")
        k = Constructor(p, salida, tmp, progreso, cancelado)
        k.construir(resolver_imagen)
        # el grafo va por argumento (compatible con ffmpeg 5 a 9; `-filter_complex_script` ya no existe en las versiones nuevas)
        cmd = k.comando(";".join(k.filtros))
        if os.environ.get("PANDORA_DEPURAR_RENDER"):
            Path(os.environ["PANDORA_DEPURAR_RENDER"]).write_text(json.dumps(cmd))
        err = open(Path(tmp) / "ffmpeg.err", "w+")
        inicio = 0.25 if k.n_prerender else 0.05
        progreso(inicio, "Armando tu video")
        pr = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=err, text=True, stdin=subprocess.DEVNULL)
        vencio = threading.Timer(config.CFG.render_timeout, pr.kill)
        vencio.start()
        try:
            for linea in pr.stdout:
                if cancelado():
                    pr.kill()
                    raise ErrorMotor("Se canceló.", "cancelado")
                if linea.startswith("out_time_us=") or linea.startswith("out_time_ms="):
                    try:
                        t = int(linea.split("=")[1]) / 1e6
                    except ValueError:
                        continue
                    progreso(min(0.97, inicio + (0.97 - inicio) * t / k.D), "Armando tu video")
            pr.wait()
        finally:
            vencio.cancel()
            if pr.poll() is None:
                pr.kill()
        if pr.returncode != 0:
            err.seek(0)
            cola = err.read()[-600:]
            print("render: ffmpeg fallo (%s): %s" % (pr.returncode, cola.replace("\n", " | ")), flush=True)
            raise ErrorMotor("No pude armar tu video. Revisa los clips e inténtalo otra vez.")
        err.close()
        W, H = FORMATOS[p["formato"]]
        return {"ancho": W, "alto": H, "duracion": p["duracion"]}
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
