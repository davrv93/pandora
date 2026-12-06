import http.server
import json
import tempfile
import threading
import time
import unittest
from pathlib import Path
from unittest import mock

from ayuda import Entorno, audio_prueba, ffmpeg, ffprobe, hay_pillow, levantar, png_prueba
from pandora import config, motores
from pandora.errores import NoDisponible

TMP = Path(tempfile.mkdtemp(prefix="pandora-motores-fix-"))


def cuadro(ruta, t, destino):
    ffmpeg("-ss", t, "-i", ruta, "-frames:v", 1, destino)
    return destino


class FalsoPaisajes(http.server.BaseHTTPRequestHandler):
    """Imita la API real de paisajes/web.py. `modo` cambia el comportamiento."""
    modo = "ok"
    pedidos = []
    sondeos = 0
    mp4 = None

    def log_message(self, *a):
        pass

    def _j(self, d, cod=200):
        cuerpo = json.dumps(d).encode()
        self.send_response(cod)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(cuerpo)))
        self.end_headers()
        self.wfile.write(cuerpo)

    def do_GET(self):
        if self.path == "/api/galeria":
            return self._j({"videos": [], "en_fila": 0, "traductor": True, "listo": FalsoPaisajes.modo != "apagado"})
        if self.path == "/api/trabajo/abcdef0123":
            FalsoPaisajes.sondeos += 1
            if FalsoPaisajes.modo == "fallo":
                return self._j({"id": "abcdef0123", "estado": "error", "error": "No se pudo crear el video. Prueba con otra idea."})
            n = FalsoPaisajes.sondeos
            if n == 1:
                return self._j({"id": "abcdef0123", "estado": "en_fila", "antes": 1, "avance": 0})
            if n == 2:
                return self._j({"id": "abcdef0123", "estado": "generando", "avance": 0.5})
            return self._j({"id": "abcdef0123", "estado": "listo", "avance": 1, "video": "v/abcdef0123.mp4"})
        if self.path == "/v/abcdef0123.mp4":
            datos = FalsoPaisajes.mp4.read_bytes()
            self.send_response(200)
            self.send_header("Content-Type", "video/mp4")
            self.send_header("Content-Length", str(len(datos)))
            self.end_headers()
            self.wfile.write(datos)
            return
        self._j({"error": "No existe."}, 404)

    def do_POST(self):
        n = int(self.headers.get("Content-Length", 0))
        d = json.loads(self.rfile.read(n))
        FalsoPaisajes.pedidos.append(d)
        if FalsoPaisajes.modo == "rechaza":
            return self._j({"error": "Paisajes no sabe dibujar: dog. Solo hace paisajes y naturaleza (mar, bosques, montañas, cascadas, cielos).", "en": d["texto"]}, 400)
        if FalsoPaisajes.modo == "ya_tienes":
            return self._j({"error": "Ya tienes un paisaje en camino.", "id": "abcdef0123"}, 409)
        self._j({"id": "abcdef0123", "estado": "en_fila", "antes": 0, "avance": 0})


class Animar(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.e = Entorno().__enter__()
        cls.c = cls.e.cliente
        cls.img = cls.c.subir("a.png", png_prueba(TMP / "a.png", 800, 600))[1]["id"]

    @classmethod
    def tearDownClass(cls):
        cls.e.__exit__()

    def animar(self, formato):
        cod, r, _ = self.c.post("/trabajos", {"tipo": "animar", "categoria": "lugares", "imagen_id": self.img, "formato": formato})
        self.assertEqual(cod, 202, r)
        t = self.c.esperar(r["id"])
        self.assertEqual(t["estado"], "listo", t)
        cod, datos, _ = self.c.get("/archivo/" + t["resultado"]["archivo_id"], crudo=True)
        ruta = TMP / ("anim_%s.mp4" % formato.replace(":", "x"))
        ruta.write_bytes(datos)
        return t, ruta

    def test_tres_formatos_cuatro_segundos_y_movimiento(self):
        for fmt, (w, h) in {"9:16": (720, 1280), "1:1": (720, 720), "16:9": (1280, 720)}.items():
            t, ruta = self.animar(fmt)
            v = next(s for s in ffprobe(ruta)["streams"] if s["codec_type"] == "video")
            self.assertEqual((v["width"], v["height"], int(v["nb_frames"]), v["r_frame_rate"]), (w, h, 120, "30/1"), fmt)
            self.assertEqual(t["etiqueta"], "Imagen animada")
            self.assertEqual((v["color_space"], v["color_primaries"], v["color_transfer"]), ("bt709",) * 3, fmt)
        if not hay_pillow():
            return
        # hay movimiento (el primer y el ultimo cuadro difieren) y no hay bordes negros ni rotos
        from PIL import Image, ImageChops
        t, ruta = self.animar("9:16")
        a, b = Image.open(cuadro(ruta, 0.0, TMP / "a0.png")).convert("RGB"), Image.open(cuadro(ruta, 3.9, TMP / "a1.png")).convert("RGB")
        dif = sum(ImageChops.difference(a, b).convert("L").getdata()) / (a.size[0] * a.size[1])
        self.assertGreater(dif, 1.0)
        for im in (a, b):
            for xy in [(0, 0), (im.size[0] - 1, 0), (0, im.size[1] - 1), (im.size[0] - 1, im.size[1] - 1), (im.size[0] // 2, 0), (0, im.size[1] // 2)]:
                self.assertGreater(sum(im.getpixel(xy)), 30, "borde negro en %s" % (xy,))

    def test_respaldo_sin_pillow(self):
        from pandora.motores import animar
        ruta = TMP / "resp.mp4"
        animar._con_ffmpeg({"ruta": TMP / "a.png"}, lambda *a: None, 360, 640, ruta)
        v = next(s for s in ffprobe(ruta)["streams"] if s["codec_type"] == "video")
        self.assertEqual((v["width"], v["height"], int(v["nb_frames"])), (360, 640, 120))

    def test_animar_pide_una_imagen(self):
        cod, aud, _ = self.c.subir("a.webm", audio_prueba(TMP / "a.webm"))
        cod, d, _ = self.c.post("/trabajos", {"tipo": "animar", "categoria": "lugares", "imagen_id": aud["id"], "formato": "1:1"})
        self.assertEqual(cod, 404)


class Paisaje(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        FalsoPaisajes.mp4 = TMP / "paisajes.mp4"
        ffmpeg("-f", "lavfi", "-i", "testsrc2=s=832x480:r=24:d=2", "-c:v", "libx264", "-pix_fmt", "yuv420p", FalsoPaisajes.mp4)
        cls.srv = levantar(FalsoPaisajes)
        cls.url = "http://127.0.0.1:%d" % cls.srv.server_address[1]

    @classmethod
    def tearDownClass(cls):
        cls.srv.shutdown()
        cls.srv.server_close()

    def entorno(self, **k):
        FalsoPaisajes.modo, FalsoPaisajes.pedidos, FalsoPaisajes.sondeos = k.pop("modo", "ok"), [], 0
        from pandora.motores import paisaje
        paisaje._vivo = (0.0, False)
        return Entorno(PANDORA_MOTOR_SIMULADO=0, PANDORA_PAISAJES_URL=self.url, **k)

    def test_video_9_16_desde_16_9_sin_deformar_y_texto_marcado(self):
        with self.entorno(PANDORA_CUPO_DIARIO=5) as e:
            self.assertTrue(e.cliente.get("/salud")[1]["motores"]["paisaje"])
            self.assertTrue(e.cliente.get("/categorias")[1][0]["disponible"])
            cod, r, _ = e.cliente.post("/trabajos", {"tipo": "video", "categoria": "paisaje", "texto": "una cascada al amanecer", "formato": "9:16"})
            self.assertEqual(cod, 202)
            t = e.cliente.esperar(r["id"], 60)
            self.assertEqual(t["estado"], "listo", t)
            self.assertEqual((t["resultado"]["ancho"], t["resultado"]["alto"]), (720, 1280))
            self.assertEqual(t["etiqueta"], "Video de paisaje")
            cod, datos, _ = e.cliente.get("/archivo/" + t["resultado"]["archivo_id"], crudo=True)
            (TMP / "pv.mp4").write_bytes(datos)
            v = next(s for s in ffprobe(TMP / "pv.mp4")["streams"] if s["codec_type"] == "video")
            self.assertEqual((v["width"], v["height"]), (720, 1280))
            self.assertEqual((v["color_space"], v["color_primaries"], v["color_transfer"]), ("bt709",) * 3)
            p = FalsoPaisajes.pedidos[0]
            self.assertTrue(p["ingles"])
            self.assertIn(p["dur"], (2, 4))
            self.assertIsInstance(p["semilla"], int)
            self.assertTrue(p["texto"])

    def test_cuadrado_y_cuadro_central_para_imagen(self):
        with self.entorno() as e:
            cod, r, _ = e.cliente.post("/trabajos", {"tipo": "imagen", "categoria": "paisaje", "texto": "un lago tranquilo", "formato": "1:1"})
            t = e.cliente.esperar(r["id"], 60)
            self.assertEqual(t["estado"], "listo", t)
            self.assertEqual((t["resultado"]["mime"], t["resultado"]["ancho"], t["resultado"]["alto"]), ("image/jpeg", 720, 720))
            self.assertIn("cuadro", t["etiqueta"].lower())

    def test_paisajes_rechaza_la_idea(self):
        with self.entorno(modo="rechaza", PANDORA_CUPO_DIARIO=1) as e:
            cod, r, _ = e.cliente.post("/trabajos", {"tipo": "video", "categoria": "paisaje", "texto": "un perro corriendo", "formato": "9:16"})
            t = e.cliente.esperar(r["id"], 30)
            self.assertEqual(t["estado"], "error")
            self.assertEqual(t["error"]["error"], "invalido")
            self.assertIn("Paisajes no sabe dibujar", t["error"]["mensaje"])
            self.assertEqual(e.cliente.get("/yo")[1]["cupo"]["usados"], 0)      # se devuelve el cupo

    def test_paisajes_apagado_da_501_sin_gastar(self):
        with self.entorno(modo="apagado", PANDORA_CUPO_DIARIO=1) as e:
            self.assertFalse(e.cliente.get("/salud")[1]["motores"]["paisaje"])
            cod, d, _ = e.cliente.post("/trabajos", {"tipo": "video", "categoria": "paisaje", "texto": "un lago tranquilo", "formato": "9:16"})
            self.assertEqual((cod, d["error"]), (501, "no_disponible"))
            self.assertEqual(e.cliente.get("/yo")[1]["cupo"]["usados"], 0)
            self.assertFalse(e.cliente.get("/categorias")[1][0]["disponible"])

    def test_fallo_de_paisajes(self):
        with self.entorno(modo="fallo", PANDORA_CUPO_DIARIO=1) as e:
            cod, r, _ = e.cliente.post("/trabajos", {"tipo": "video", "categoria": "paisaje", "texto": "un lago tranquilo", "formato": "9:16"})
            t = e.cliente.esperar(r["id"], 30)
            self.assertEqual((t["estado"], t["error"]["error"]), ("error", "falla"))
            self.assertEqual(e.cliente.get("/yo")[1]["cupo"]["usados"], 0)

    def test_si_ya_hay_un_pedido_nuestro_se_sigue_ese(self):
        with self.entorno(modo="ya_tienes") as e:
            cod, r, _ = e.cliente.post("/trabajos", {"tipo": "video", "categoria": "paisaje", "texto": "un lago tranquilo", "formato": "1:1"})
            self.assertEqual(e.cliente.esperar(r["id"], 30)["estado"], "listo")


class Cola(unittest.TestCase):
    def test_un_trabajo_pesado_a_la_vez_y_la_voz_en_su_carril(self):
        activos, maximo, ligero_durante_pesado = [0], [0], [False]
        lock = threading.Lock()
        original = motores.simulado.crear

        def lento(trabajo, progreso):
            with lock:
                activos[0] += 1
                maximo[0] = max(maximo[0], activos[0])
            try:
                time.sleep(0.5)
                return original(trabajo, progreso)
            finally:
                with lock:
                    activos[0] -= 1
        with mock.patch.object(motores.simulado, "crear", lento):
            with Entorno(PANDORA_MAX_USUARIO_PESADA=5, PANDORA_CUPO_DIARIO=20) as e:
                c = e.cliente
                ids = [c.post("/trabajos", {"tipo": "video", "categoria": "paisaje", "texto": "un lago tranquilo", "formato": "9:16"})[1]["id"] for _ in range(3)]
                posiciones = [c.get("/trabajos/" + i)[1]["posicion"] for i in ids]
                time.sleep(0.15)
                cod, aud, _ = c.subir("a.webm", audio_prueba(TMP / "v.webm"))
                cod, rv, _ = c.post("/voz", {"audio_id": aud["id"], "preset": "radio"})
                tv = c.esperar(rv["id"])
                with lock:
                    ligero_durante_pesado[0] = activos[0] == 1
                for i in ids:
                    c.esperar(i)
        self.assertEqual(maximo[0], 1)
        self.assertEqual(tv["estado"], "listo")
        self.assertTrue(ligero_durante_pesado[0], "la voz debia correr en su propio carril mientras otro trabajo pesado seguia")
        self.assertIn(2, posiciones)           # los demas esperaban en fila con posicion creciente


class Elegir(unittest.TestCase):
    def test_motores(self):
        with Entorno():
            self.assertIs(motores.elegir("animar", "anime"), motores.animar)
            self.assertIs(motores.elegir("video", "paisaje"), motores.simulado)
            for tipo in ("video", "imagen"):
                with self.assertRaises(NoDisponible):
                    motores.elegir(tipo, "personas")
            self.assertEqual(sorted(motores.estado()), ["animar", "imagen", "paisaje", "render", "simulado", "voz"])
            self.assertFalse(motores.estado()["imagen"])


if __name__ == "__main__":
    unittest.main()
