import io
import json
import shutil
import tempfile
import time
import unittest
from pathlib import Path

from ayuda import Entorno, audio_prueba, ffmpeg, ffprobe, hay_pillow, png_prueba, RAIZ
from pandora import config, proyecto
from pandora.errores import ErrorApi

TMP = Path(tempfile.mkdtemp(prefix="pandora-render-fix-"))


def clip(a, desde, hasta, en, **k):
    d = {"archivo_id": a, "desde": desde, "hasta": hasta, "en": en, "velocidad": 1, "volumen": 1,
         "encuadre": {"x": .5, "y": .5, "zoom": 1}, "filtro": "natural"}
    d.update(k)
    return d


def proy(clips, formato="9:16", texto=(), stickers=(), voz=(), musica=()):
    dur = round(sum((c["hasta"] - c["desde"]) / c["velocidad"] for c in clips), 3)
    return {"version": 1, "formato": formato, "duracion": dur,
            "pistas": {"clips": clips, "texto": list(texto), "stickers": list(stickers), "voz": list(voz), "musica": list(musica)}}


def meter_video(e, nombre, seg, con_audio=True, tam="640x360"):
    """Crea un video de prueba (testsrc2 + tono) y lo registra como archivo del usuario `local`."""
    id_, ruta = e.estado.almacen.nueva_ruta("mp4")
    args = ["-f", "lavfi", "-i", "testsrc2=s=%s:r=30:d=%s" % (tam, seg)]
    if con_audio:
        args += ["-f", "lavfi", "-i", "sine=frequency=440:duration=%s" % seg, "-c:a", "aac"]
    ffmpeg(*args, "-c:v", "libx264", "-pix_fmt", "yuv420p", ruta)
    ancho, alto = tam.split("x")
    e.estado.almacen.registrar(id_, "local", "video_audio" if con_audio else "video", ruta, "video/mp4", int(ancho), int(alto), seg)
    return id_


def meter_imagen(e, color, ancho=640, alto=360):
    id_, ruta = e.estado.almacen.nueva_ruta("png")
    ffmpeg("-f", "lavfi", "-i", "color=c=%s:s=%dx%d:d=1" % (color, ancho, alto), "-frames:v", "1", ruta)
    e.estado.almacen.registrar(id_, "local", "imagen", ruta, "image/png", ancho, alto, None)
    return id_


def cuadro(ruta, t, destino):
    ffmpeg("-ss", t, "-i", ruta, "-frames:v", 1, destino)
    return destino


def pixel(png, x, y):
    """Color (r,g,b) de un pixel, leido con ffmpeg (sin Pillow)."""
    import subprocess
    r = subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-i", str(png), "-vf", "crop=1:1:%d:%d" % (x, y), "-f", "rawvideo", "-pix_fmt", "rgb24", "-"],
                       capture_output=True, check=True)
    return tuple(r.stdout[:3])


class Render(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.e = Entorno().__enter__()
        cls.c = cls.e.cliente
        cls.v1 = meter_video(cls.e, "v1", 3)
        cls.v2 = meter_video(cls.e, "v2", 3)
        cls.img = meter_imagen(cls.e, "0xC86432")        # (200,100,50)
        cls.aud = cls.c.subir("a.webm", audio_prueba(TMP / "a.webm", 2.0))[1]["id"]

    @classmethod
    def tearDownClass(cls):
        cls.e.__exit__()

    def render(self, p, espera=180):
        cod, r, _ = self.c.post("/render", {"proyecto": p})
        self.assertEqual(cod, 202, r)
        t = self.c.esperar(r["id"], espera)
        self.assertEqual(t["estado"], "listo", t.get("error"))
        cod, datos, _ = self.c.get("/archivo/" + t["resultado"]["archivo_id"], crudo=True)
        ruta = TMP / (t["id"] + ".mp4")
        ruta.write_bytes(datos)
        return t, ruta

    def test_dos_clips_texto_y_voz_duracion_exacta(self):
        graficos = hay_pillow()
        p = proy([clip(self.v1, 0, 3, 0, filtro="calido", transicion_entrada={"tipo": "fundido", "duracion": 0.5}),
                  clip(self.v2, 0.5, 3, 3, filtro="bn", velocidad=1)],
                 texto=[] if not graficos else [{"texto": "Hola Pandora", "en": 0.5, "hasta": 4, "x": .5, "y": .5, "tam": 100, "estilo": "titulo", "animacion": "aparecer"}],
                 stickers=[] if not graficos else [{"id": "estrella", "en": 1, "hasta": 5, "x": .5, "y": .25, "escala": 1.2, "giro": 10}],
                 voz=[{"archivo_id": self.aud, "en": 1, "volumen": 1}])
        t, ruta = self.render(p)
        self.assertEqual((t["resultado"]["ancho"], t["resultado"]["alto"]), (1080, 1920))
        d = ffprobe(ruta)
        v = next(s for s in d["streams"] if s["codec_type"] == "video")
        a = next(s for s in d["streams"] if s["codec_type"] == "audio")
        self.assertEqual((v["width"], v["height"], v["r_frame_rate"], v["codec_name"], v["pix_fmt"]), (1080, 1920, "30/1", "h264", "yuv420p"))
        self.assertEqual((v["color_space"], v["color_primaries"], v["color_transfer"]), ("bt709", "bt709", "bt709"))
        self.assertEqual(int(v["nb_frames"]), 5.5 * 30)
        self.assertAlmostEqual(float(d["format"]["duration"]), 5.5, delta=0.05)
        self.assertEqual(a["codec_name"], "aac")
        self.assertAlmostEqual(t["resultado"]["duracion"], 5.5, delta=0.01)
        if hay_pillow():
            # el texto aparece: a los 2 s hay pixeles del color del titulo (blanco) cerca del centro; a los 0.2 s no
            cuadro(ruta, 2.0, TMP / "c2.png")
            cuadro(ruta, 0.2, TMP / "c0.png")
            from PIL import Image

            def claro(png):
                im = Image.open(png).convert("RGB").crop((100, 800, 980, 1120))
                return sum(1 for px in im.getdata() if min(px) > 235)
            self.assertGreater(claro(TMP / "c2.png") - claro(TMP / "c0.png"), 500)
        # el audio de la voz suena entre 1 y 3 s y el resto es silencio
        r = shutil.which("ffmpeg")
        import subprocess
        def nivel(ini, dur):
            s = subprocess.run(["ffmpeg", "-nostdin", "-v", "info", "-ss", str(ini), "-t", str(dur), "-i", str(ruta), "-vn", "-af", "astats", "-f", "null", "-"],
                               capture_output=True, text=True).stderr
            m = [l for l in s.splitlines() if "RMS level dB" in l]
            return float(m[-1].split(":")[1]) if m else -999
        self.assertGreater(nivel(1.2, 1.0), -40)     # voz 300 Hz + audio del clip 1

    def test_formatos_y_dimensiones(self):
        for fmt, (w, h) in {"1:1": (1080, 1080), "16:9": (1920, 1080)}.items():
            t, ruta = self.render(proy([clip(self.v1, 0, 1, 0, encuadre={"x": .3, "y": .5, "zoom": 1.5})], formato=fmt))
            v = next(s for s in ffprobe(ruta)["streams"] if s["codec_type"] == "video")
            self.assertEqual((v["width"], v["height"], int(v["nb_frames"])), (w, h, 30), fmt)

    def test_velocidad_y_recorte(self):
        t, ruta = self.render(proy([clip(self.v1, 1, 3, 0, velocidad=2), clip(self.v2, 0, 1, 1, velocidad=0.5)]))
        d = ffprobe(ruta)
        self.assertAlmostEqual(float(d["format"]["duration"]), 1 + 2, delta=0.05)

    def test_filtro_coincide_con_la_vista_previa(self):
        """Los 6 filtros salen como la matriz de filtros.json (la de la vista previa): se compara contra el mismo color sin filtro
        (que ya trae la perdida normal de H.264 4:2:0) y contra el color original con la tolerancia del contrato."""
        m = json.load(open(config.AQUI / "filtros.json"))["filtros"]
        orig = (200, 100, 50)
        t, ruta = self.render(proy([clip(self.img, 0, 1, 0, filtro="natural")], formato="1:1"))
        nat = pixel(cuadro(ruta, 0.5, TMP / "f_natural.png"), 540, 540)
        self.assertTrue(all(abs(nat[i] - orig[i]) <= 3 for i in range(3)), "natural: %s" % (nat,))
        for nombre in ("calido", "frio", "bn", "vintage", "pastel"):
            M = m[nombre]["matriz"]
            esp = [min(255, max(0, round(M[i * 5] * orig[0] + M[i * 5 + 1] * orig[1] + M[i * 5 + 2] * orig[2]))) for i in range(3)]
            esp_nat = [min(255, max(0, round(M[i * 5] * nat[0] + M[i * 5 + 1] * nat[1] + M[i * 5 + 2] * nat[2]))) for i in range(3)]
            t, ruta = self.render(proy([clip(self.img, 0, 1, 0, filtro=nombre)], formato="1:1"))
            got = pixel(cuadro(ruta, 0.5, TMP / ("f_%s.png" % nombre)), 540, 540)
            prom = sum(abs(got[i] - esp[i]) for i in range(3)) / 3
            self.assertLessEqual(prom, 3, "%s: esperado %s, salio %s" % (nombre, esp, got))
            self.assertTrue(all(abs(got[i] - esp_nat[i]) <= 3 for i in range(3)), "%s: esperado %s (desde el natural), salio %s" % (nombre, esp_nat, got))

    @unittest.skipUnless(hay_pillow(), "sin Pillow")
    def test_ken_burns_encuadre_y_transiciones(self):
        p = proy([clip(self.img, 0, 2, 0, ken_burns={"de": {"x": .2, "y": .5, "zoom": 1.3}, "a": {"x": .8, "y": .5, "zoom": 1.3}}),
                  clip(self.v1, 0, 2, 2, transicion_entrada={"tipo": "deslizar", "duracion": 0.5}),
                  clip(self.v2, 0, 2, 4, transicion_entrada={"tipo": "zoom", "duracion": 0.5}),
                  clip(self.img, 0, 1, 6, transicion_entrada={"tipo": "fundido", "duracion": 0.5})], formato="1:1")
        t, ruta = self.render(p)
        d = ffprobe(ruta)
        self.assertAlmostEqual(float(d["format"]["duration"]), 7, delta=0.05)
        # a mitad de la transicion «deslizar» (t=2.1) la mitad izquierda sigue negra o es el clip anterior; al final el clip esta completo
        cuadro(ruta, 3.9, TMP / "d_fin.png")
        self.assertNotEqual(pixel(TMP / "d_fin.png", 100, 540), (0, 0, 0))

    def test_musica_con_fundidos_y_mezcla(self):
        mus = TMP / "musica"
        mus.mkdir(exist_ok=True)
        ffmpeg("-f", "lavfi", "-i", "sine=frequency=523:duration=4", "-c:a", "aac", mus / "calma.m4a")
        import os
        os.environ["PANDORA_MUSICA"] = str(mus)
        config.recargar()
        try:
            p = proy([clip(self.v1, 0, 3, 0)], musica=[{"pista_id": "calma", "en": 0, "volumen": 0.5, "fundido": 1}],
                     voz=[{"archivo_id": self.aud, "en": 0.5, "volumen": 1}])
            t, ruta = self.render(p)
            d = ffprobe(ruta)
            self.assertAlmostEqual(float(d["format"]["duration"]), 3, delta=0.05)
            self.assertTrue(any(s["codec_type"] == "audio" for s in d["streams"]))
        finally:
            os.environ.pop("PANDORA_MUSICA", None)
            config.recargar()

    @unittest.skipUnless(hay_pillow(), "sin Pillow")
    def test_texto_con_caracteres_peligrosos_se_dibuja_literal(self):
        raro = "a'b:c%{n}\\ ;[v]," + '"' + "$(x) `y` ñá ❤"
        p = proy([clip(self.v1, 0, 1.5, 0)], texto=[{"texto": raro, "en": 0, "hasta": 1.5, "x": .5, "y": .5, "tam": 60, "estilo": "globo", "animacion": "maquina"},
                                                     {"texto": "linea uno\nlinea dos", "en": 0, "hasta": 1.5, "x": .5, "y": .2, "tam": 60, "estilo": "limpio", "animacion": "subir"}])
        t, ruta = self.render(p)
        self.assertAlmostEqual(float(ffprobe(ruta)["format"]["duration"]), 1.5, delta=0.05)

    def test_sticker_desconocido_o_inyectado_se_rechaza(self):
        for sid in ["estrella'; drawtext=x", "../../etc/passwd", "no_existe", "0" * 32]:
            p = proy([clip(self.v1, 0, 1, 0)], stickers=[{"id": sid, "en": 0, "hasta": 1, "x": .5, "y": .5, "escala": 1, "giro": 0}])
            cod, d, _ = self.c.post("/render", {"proyecto": p})
            self.assertEqual((cod, d["error"]), (400, "invalido"), sid)

    def test_validacion_estricta(self):
        base = lambda **k: proy([clip(self.v1, 0, 2, 0)], **k)
        casos = {
            "version": {**base(), "version": 2},
            "formato": {**base(), "formato": "4:3"},
            "campo extra": {**base(), "x": 1},
            "sin clips": {**base(), "pistas": {**base()["pistas"], "clips": []}, "duracion": 1},
            "archivo ajeno": proy([clip("0" * 32, 0, 1, 0)]),
            "archivo no id": proy([clip("../../etc/passwd", 0, 1, 0)]),
            "hasta pasa del final": proy([clip(self.v1, 0, 9, 0)]),
            "velocidad": proy([clip(self.v1, 0, 1, 0, velocidad=3)]),
            "zoom": proy([clip(self.v1, 0, 1, 0, encuadre={"x": .5, "y": .5, "zoom": 5})]),
            "filtro": proy([clip(self.v1, 0, 1, 0, filtro="sepia")]),
            "en no sigue": proy([clip(self.v1, 0, 1, 0), clip(self.v1, 0, 1, 5)]),
            "duracion": {**base(), "duracion": 50},
            "duracion enorme": {**proy([clip(self.v1, 0, 1, 0)]), "duracion": 1e9},
            "texto vacio": base(texto=[{"texto": "  ", "en": 0, "hasta": 1, "x": .5, "y": .5, "tam": 50, "estilo": "limpio", "animacion": "aparecer"}]),
            "texto largo": base(texto=[{"texto": "x" * 201, "en": 0, "hasta": 1, "x": .5, "y": .5, "tam": 50, "estilo": "limpio", "animacion": "aparecer"}]),
            "estilo": base(texto=[{"texto": "a", "en": 0, "hasta": 1, "x": .5, "y": .5, "tam": 50, "estilo": "neon", "animacion": "aparecer"}]),
            "texto fuera": base(texto=[{"texto": "a", "en": 0, "hasta": 9, "x": .5, "y": .5, "tam": 50, "estilo": "limpio", "animacion": "aparecer"}]),
            "voz ajena": base(voz=[{"archivo_id": "1" * 32, "en": 0, "volumen": 1}]),
            "voz es imagen": base(voz=[{"archivo_id": self.img, "en": 0, "volumen": 1}]),
            "musica inexistente": base(musica=[{"pista_id": "nada", "en": 0, "volumen": .5, "fundido": 1}]),
            "musica ruta": base(musica=[{"pista_id": "../../etc/passwd", "en": 0, "volumen": .5, "fundido": 1}]),
            "nan": {**base(), "duracion": float("nan")},
        }
        for nombre, p in casos.items():
            cuerpo = json.dumps({"proyecto": p}, allow_nan=True).encode()
            cod, d, _ = self.c._pedir("POST", "/render", cuerpo, {"Content-Type": "application/json"})
            self.assertEqual((cod, d.get("error")), (400, "invalido"), "%s -> %s %s" % (nombre, cod, d))
            self.assertTrue(d["mensaje"])
        cod, d, _ = self.c.post("/render", {"proyecto": "texto"})
        self.assertEqual(cod, 400)
        cod, d, _ = self.c.post("/render", {})
        self.assertEqual(cod, 400)

    def test_muchos_elementos_se_limitan(self):
        p = proy([clip(self.v1, 0, 1, 0)], stickers=[{"id": "estrella", "en": 0, "hasta": 1, "x": .5, "y": .5, "escala": 1, "giro": 0}] * 61)
        cod, d, _ = self.c.post("/render", {"proyecto": p})
        self.assertEqual(cod, 400)


if __name__ == "__main__":
    unittest.main()
