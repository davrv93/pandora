import json
import os
import tempfile
import threading
import time
import unittest
import urllib.request
from pathlib import Path

from ayuda import Entorno, FalsoLMS, audio_prueba, levantar, png_prueba, hay_pillow

TMP = Path(tempfile.mkdtemp(prefix="pandora-fix-"))
PNG = png_prueba(TMP / "a.png", 640, 480)
WEBM = audio_prueba(TMP / "a.webm", 2.0)
WEBM_LARGO = audio_prueba(TMP / "largo.webm", 62.0, 200)
VALIDO = {"tipo": "video", "categoria": "paisaje", "texto": "montañas con niebla al amanecer", "formato": "9:16"}


class Basicos(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.e = Entorno().__enter__()
        cls.c = cls.e.cliente

    @classmethod
    def tearDownClass(cls):
        cls.e.__exit__()

    def test_salud_yo_categorias(self):
        cod, d, _ = self.c.get("/salud")
        self.assertEqual(cod, 200)
        self.assertTrue(d["ok"])
        self.assertIn("paisaje", d["motores"])
        self.assertIsInstance(d["fila"], int)
        cod, d, _ = self.c.get("/yo")
        self.assertEqual(d["usuario"], {"id": "local", "nombre": "Local"})
        self.assertEqual(d["cupo"]["limite"], 10)
        self.assertIn("reinicia", d["cupo"])
        cod, cats, _ = self.c.get("/categorias")
        self.assertEqual([c["id"] for c in cats], ["paisaje", "animalitos", "personas", "vehiculos", "lugares", "personajes", "anime", "boceto", "doodles"])
        self.assertTrue(cats[0]["disponible"])
        for c in cats[1:]:
            self.assertFalse(c["disponible"])
            self.assertIn("Pronto", c["nota"])
            self.assertEqual(c["tipos"], ["video", "imagen", "animar"])

    def test_rutas_sin_prefijo_tambien(self):
        import urllib.request
        base = self.e.base.rsplit("/pandora/api", 1)[0]
        with urllib.request.urlopen(base + "/salud") as r:
            self.assertEqual(r.status, 200)

    def test_errores_json_y_cabeceras(self):
        cod, d, h = self.c.get("/nada")
        self.assertEqual((cod, d["error"]), (404, "no_existe"))
        self.assertIn("mensaje", d)
        self.assertEqual(h["X-Content-Type-Options"], "nosniff")
        self.assertIn("default-src 'none'", h["Content-Security-Policy"])
        self.assertEqual(h["Cache-Control"], "no-store")
        cod, d, _ = self.c.get("/trabajos/" + "a" * 32)
        self.assertEqual((cod, d["error"]), (404, "no_existe"))
        cod, d, _ = self.c.get("/trabajos/../../etc/passwd")
        self.assertEqual(cod, 404)
        cod, d, _ = self.c.get("/archivo/..%2f..%2fetc%2fpasswd")
        self.assertEqual(cod, 404)

    def test_validacion_de_trabajos(self):
        malos = [
            ({**VALIDO, "tipo": "audio"}, 400, "invalido"),
            ({**VALIDO, "categoria": "cosas"}, 400, "invalido"),
            ({**VALIDO, "formato": "4:3"}, 400, "invalido"),
            ({**VALIDO, "extra": 1}, 400, "invalido"),
            ({**VALIDO, "texto": 5}, 400, "invalido"),
            ({**VALIDO, "texto": ""}, 422, "moderacion"),
            ({**VALIDO, "texto": "a" * 400}, 422, "moderacion"),
            ({"tipo": "animar", "categoria": "paisaje", "formato": "1:1"}, 400, "invalido"),
            ({"tipo": "animar", "categoria": "paisaje", "formato": "1:1", "imagen_id": "../../x"}, 400, "invalido"),
            ({"tipo": "animar", "categoria": "paisaje", "formato": "1:1", "imagen_id": "0" * 32}, 404, "no_existe"),
            ({**VALIDO, "categoria": "anime"}, 501, "no_disponible"),
            ({**VALIDO, "texto": "un cerdo feliz"}, 422, "moderacion"),
        ]
        for cuerpo, http, codigo in malos:
            cod, d, _ = self.c.post("/trabajos", cuerpo)
            self.assertEqual((cod, d["error"]), (http, codigo), cuerpo)
            self.assertTrue(d["mensaje"])
        cod, d, _ = self.c.post("/trabajos", [1, 2])
        self.assertEqual(cod, 400)
        cod, d, _ = self.c._pedir("POST", "/trabajos", b"{no es json", {"Content-Type": "application/json"})
        self.assertEqual((cod, d["error"]), (400, "invalido"))
        cod, d, _ = self.c._pedir("POST", "/trabajos", b"{}", {"Content-Type": "text/plain"})
        self.assertEqual(cod, 400)
        cod, d, _ = self.c._pedir("POST", "/trabajos", b"x" * (300 * 1024), {"Content-Type": "application/json"})
        self.assertEqual(cod, 413)
        cod, d, _ = self.c._pedir("PUT", "/trabajos", b"{}", {"Content-Type": "application/json"})
        self.assertEqual(cod, 405)

    def test_flujo_video_y_sse(self):
        cod, r, _ = self.c.post("/trabajos", VALIDO)
        self.assertEqual(cod, 202)
        self.assertEqual(len(r["id"]), 32)
        self.assertGreaterEqual(r["posicion"], 0)
        # SSE: llegan eventos `trabajo` y se cierra en listo
        eventos = []
        with urllib.request.urlopen(self.e.base + "/trabajos/%s/eventos" % r["id"], timeout=60) as resp:
            self.assertIn("text/event-stream", resp.headers["Content-Type"])
            self.assertEqual(resp.headers["X-Accel-Buffering"], "no")
            actual = None
            for linea in resp:
                linea = linea.decode().rstrip("\n")
                if linea.startswith("event: "):
                    actual = linea[7:]
                elif linea.startswith("data: ") and actual == "trabajo":
                    eventos.append(json.loads(linea[6:]))
        self.assertGreaterEqual(len(eventos), 2)
        self.assertEqual(eventos[-1]["estado"], "listo")
        progresos = [x["progreso"] for x in eventos]
        self.assertEqual(progresos, sorted(progresos))
        t = eventos[-1]
        self.assertEqual(t["donde"], "nube")
        self.assertEqual(t["posicion"], 0)
        res = t["resultado"]
        self.assertEqual((res["mime"], res["ancho"], res["alto"]), ("video/mp4", 720, 1280))
        self.assertTrue(res["url"].endswith("/archivo/" + res["archivo_id"]))
        self.assertTrue(t["etapa"] and t["creado"].endswith("Z") and t["caduca"].endswith("Z"))
        # archivo: completo, con Range y descarga
        cod, datos, h = self.c.get("/archivo/" + res["archivo_id"], crudo=True)
        self.assertEqual(cod, 200)
        self.assertEqual(h["Accept-Ranges"], "bytes")
        self.assertEqual(datos[4:8], b"ftyp")
        (TMP / "sim.mp4").write_bytes(datos)
        from ayuda import ffprobe
        v = next(s for s in ffprobe(TMP / "sim.mp4")["streams"] if s["codec_type"] == "video")
        self.assertEqual((v["color_space"], v["color_primaries"], v["color_transfer"]), ("bt709",) * 3)
        cod, parte, h = self.c._pedir("GET", "/archivo/" + res["archivo_id"], cabeceras={"Range": "bytes=0-99"}, crudo=True)
        self.assertEqual((cod, len(parte)), (206, 100))
        self.assertTrue(h["Content-Range"].startswith("bytes 0-99/"))
        cod, _, h = self.c._pedir("GET", "/archivo/%s?descargar=1" % res["archivo_id"], crudo=True)
        self.assertTrue(h["Content-Disposition"].startswith("attachment"))
        cod, _, _ = self.c._pedir("GET", "/archivo/" + res["archivo_id"], cabeceras={"Range": "bytes=999999999-"}, crudo=True)
        self.assertEqual(cod, 416)
        # aparece en /mis
        cod, mis, _ = self.c.get("/mis")
        self.assertIn(r["id"], [x["id"] for x in mis])

    def test_imagen_de_paisaje_es_un_cuadro(self):
        cod, r, _ = self.c.post("/trabajos", {**VALIDO, "tipo": "imagen", "formato": "1:1"})
        t = self.c.esperar(r["id"])
        self.assertEqual(t["estado"], "listo")
        self.assertEqual(t["resultado"]["mime"], "image/jpeg")
        self.assertEqual((t["resultado"]["ancho"], t["resultado"]["alto"]), (720, 720))

    def test_subir(self):
        cod, d, _ = self.c.subir("x.png", PNG)
        self.assertEqual(cod, 200)
        self.assertEqual((d["tipo"], d["ancho"], d["alto"]), ("imagen", 640, 480))
        self.assertEqual(len(d["id"]), 32)
        cod, d2, _ = self.c.subir("x.webm", WEBM)
        self.assertEqual((cod, d2["tipo"]), (200, "audio"))
        self.assertAlmostEqual(d2["duracion"], 2.0, delta=0.2)
        # la extension del nombre no importa: manda la firma
        cod, d3, _ = self.c.subir("foto.exe", PNG)
        self.assertEqual((cod, d3["tipo"]), (200, "imagen"))
        cod, d, _ = self.c.subir("x.txt", b"hola mundo, no soy una imagen")
        self.assertEqual((cod, d["error"]), (400, "invalido"))
        cod, d, _ = self.c.subir("x.png", PNG[:60])           # imagen truncada
        self.assertEqual(cod, 400)
        cod, d, _ = self.c.subir("largo.webm", WEBM_LARGO)
        self.assertEqual((cod, d["error"]), (400, "invalido"))
        self.assertIn("segundos", d["mensaje"])
        cod, d, _ = self.c.subir("x.png", PNG, campo="otro")
        self.assertEqual(cod, 400)
        grande = PNG + b"\0" * (9 * 1024 * 1024)
        cod, d, _ = self.c.subir("grande.png", grande)
        self.assertEqual(cod, 413)
        cod, d, _ = self.c._pedir("POST", "/subir", b"{}", {"Content-Type": "application/json"})
        self.assertEqual(cod, 400)
        # el archivo subido solo lo sirve a su dueño (aqui todos son 'local'): existe
        cod, datos, h = self.c.get("/archivo/" + d3["id"], crudo=True)
        self.assertEqual(cod, 200)
        self.assertTrue(h["Content-Type"].startswith("image/"))

    @unittest.skipUnless(hay_pillow(), "sin Pillow")
    def test_subir_normaliza_imagen_grande(self):
        grande = png_prueba(TMP / "g.png", 4000, 3000)
        cod, d, _ = self.c.subir("g.png", grande)
        self.assertEqual(cod, 200)
        self.assertEqual(max(d["ancho"], d["alto"]), 2048)

    def test_animar_y_voz(self):
        cod, img, _ = self.c.subir("a.png", PNG)
        cod, r, _ = self.c.post("/trabajos", {"tipo": "animar", "categoria": "personas", "imagen_id": img["id"], "formato": "9:16"})
        self.assertEqual(cod, 202, r)
        t = self.c.esperar(r["id"])
        self.assertEqual(t["estado"], "listo", t)
        self.assertEqual(t["etiqueta"], "Imagen animada")
        self.assertEqual((t["resultado"]["ancho"], t["resultado"]["alto"]), (720, 1280))
        self.assertAlmostEqual(t["resultado"]["duracion"], 4.0, delta=0.2)
        cod, aud, _ = self.c.subir("a.webm", WEBM)
        cod, r, _ = self.c.post("/voz", {"audio_id": aud["id"], "preset": "kawaii"})
        self.assertEqual(cod, 202)
        t = self.c.esperar(r["id"])
        self.assertEqual(t["estado"], "listo", t)
        self.assertEqual(t["tipo"], "voz")
        self.assertEqual(t["resultado"]["mime"], "audio/mp4")
        for malo in [{"audio_id": aud["id"], "preset": "inventado"}, {"audio_id": "zz", "preset": "kawaii"}, {"preset": "kawaii"},
                     {"audio_id": img["id"], "preset": "kawaii"}, {"audio_id": aud["id"], "preset": "kawaii", "x": 1}]:
            cod, d, _ = self.c.post("/voz", malo)
            self.assertIn(cod, (400, 404), malo)
            self.assertIn("error", d)


class Cupo(unittest.TestCase):
    def test_cupo_solo_video_imagen_animar_y_se_devuelve_al_fallar(self):
        with Entorno(PANDORA_CUPO_DIARIO=2, PANDORA_MAX_USUARIO_PESADA=5) as e:
            c = e.cliente
            cod, r1, _ = c.post("/trabajos", VALIDO)
            cod, r2, _ = c.post("/trabajos", {**VALIDO, "tipo": "imagen"})
            self.assertEqual(cod, 202)
            cod, d, _ = c.post("/trabajos", VALIDO)
            self.assertEqual((cod, d["error"]), (429, "cupo"))
            self.assertIn("reinicia", d)
            cod, yo, _ = c.get("/yo")
            self.assertEqual((yo["cupo"]["usados"], yo["cupo"]["limite"]), (2, 2))
            # voz y render no gastan cupo
            cod, aud, _ = c.subir("a.webm", WEBM)
            cod, rv, _ = c.post("/voz", {"audio_id": aud["id"], "preset": "robot"})
            self.assertEqual(cod, 202)
            c.esperar(r1["id"]); c.esperar(r2["id"]); c.esperar(rv["id"])
            cod, yo, _ = c.get("/yo")
            self.assertEqual(yo["cupo"]["usados"], 2)

    def test_moderacion_y_501_no_gastan_cupo(self):
        with Entorno(PANDORA_CUPO_DIARIO=1) as e:
            c = e.cliente
            c.post("/trabajos", {**VALIDO, "texto": "un cerdo"})
            c.post("/trabajos", {**VALIDO, "categoria": "anime"})
            cod, yo, _ = c.get("/yo")
            self.assertEqual(yo["cupo"]["usados"], 0)

    def test_si_el_motor_falla_se_devuelve_el_cupo(self):
        from pandora.errores import ErrorMotor
        from pandora import motores
        from unittest import mock
        with Entorno(PANDORA_CUPO_DIARIO=1) as e:
            c = e.cliente
            def roto(trabajo, progreso):
                raise ErrorMotor("Se rompió por dentro.")
            with mock.patch.object(motores.simulado, "crear", roto):
                cod, r, _ = c.post("/trabajos", VALIDO)
                t = c.esperar(r["id"])
            self.assertEqual(t["estado"], "error")
            self.assertEqual(t["error"], {"error": "falla", "mensaje": "Se rompió por dentro."})
            cod, yo, _ = c.get("/yo")
            self.assertEqual(yo["cupo"]["usados"], 0)

    def test_fila_llena_y_limite_por_usuario(self):
        with Entorno(PANDORA_SIM_PAUSA=0.3, PANDORA_MAX_USUARIO_PESADA=2, PANDORA_CUPO_DIARIO=50) as e:
            c = e.cliente
            cods = [c.post("/trabajos", VALIDO)[0] for _ in range(3)]
            self.assertEqual(cods, [202, 202, 503])
            cod, d, _ = c.post("/trabajos", VALIDO)
            self.assertEqual(d["error"], "ocupado")
            cod, yo, _ = c.get("/yo")
            self.assertEqual(yo["cupo"]["usados"], 2)      # el 503 devolvio su cupo

    def test_cancelar_en_fila(self):
        with Entorno(PANDORA_SIM_PAUSA=0.4, PANDORA_MAX_USUARIO_PESADA=3, PANDORA_CUPO_DIARIO=50) as e:
            c = e.cliente
            cod, a, _ = c.post("/trabajos", VALIDO)
            cod, b, _ = c.post("/trabajos", VALIDO)
            self.assertEqual(b["posicion"], 1)
            cod, t, _ = c.borrar("/trabajos/" + b["id"])
            self.assertEqual((cod, t["estado"], t["error"]["error"]), (200, "error", "cancelado"))
            cod, yo, _ = c.get("/yo")
            self.assertEqual(yo["cupo"]["usados"], 1)
            c.esperar(a["id"])


class Sesion(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.lms = levantar(FalsoLMS)
        cls.url = "http://127.0.0.1:%d" % cls.lms.server_address[1]

    @classmethod
    def tearDownClass(cls):
        cls.lms.shutdown()
        cls.lms.server_close()

    def test_sin_cookie_o_invalida_da_401_con_enlace(self):
        with Entorno(PANDORA_SIN_LMS=0, PANDORA_LMS_URL=self.url) as e:
            for cookie in (None, "mala12345", "x"):
                c = type(e.cliente)(e.base, cookie)
                cod, d, _ = c.get("/yo")
                self.assertEqual(cod, 401)
                self.assertEqual(d["error"], "sin_sesion")
                self.assertEqual(d["entrar"], "/?next=%2Fpandora%2F")
                self.assertTrue(d["mensaje"])
            # salud y categorias son publicas
            self.assertEqual(e.cliente.get("/salud")[0], 200)
            self.assertEqual(e.cliente.get("/categorias")[0], 200)
            # lo demas pide sesion
            for ruta in ("/mis", "/trabajos/" + "a" * 32):
                self.assertEqual(e.cliente.get(ruta)[0], 401)
            cod, d, _ = e.cliente.post("/trabajos", VALIDO)
            self.assertEqual(cod, 401)
            cod, d, _ = e.cliente.subir("a.png", PNG)
            self.assertEqual(cod, 401)

    def test_cookie_buena_cache_60s_y_aislamiento(self):
        FalsoLMS.llamadas = 0
        with Entorno(PANDORA_SIN_LMS=0, PANDORA_LMS_URL=self.url) as e:
            ana = type(e.cliente)(e.base, "buena1234")
            beto = type(e.cliente)(e.base, "otra5678")
            for _ in range(5):
                cod, d, _ = ana.get("/yo")
                self.assertEqual((cod, d["usuario"]), (200, {"id": "u-ana", "nombre": "Ana"}))
            self.assertEqual(FalsoLMS.llamadas, 1)          # cache de 60 s
            cod, r, _ = ana.post("/trabajos", VALIDO)
            self.assertEqual(cod, 202)
            # Beto no ve ni el trabajo ni el cupo de Ana
            self.assertEqual(beto.get("/trabajos/" + r["id"])[0], 404)
            self.assertEqual(beto.get("/trabajos/%s/eventos" % r["id"])[0], 404)
            self.assertEqual(beto.get("/yo")[1]["cupo"]["usados"], 0)
            self.assertEqual(ana.get("/yo")[1]["cupo"]["usados"], 1)
            self.assertEqual(beto.get("/mis")[1], [])
            t = ana.esperar(r["id"])
            self.assertEqual(t["estado"], "listo")
            # el resultado se sirve por id (para el QR) aunque no haya cookie; las subidas solo al dueño
            self.assertEqual(type(e.cliente)(e.base).get("/archivo/" + t["resultado"]["archivo_id"], crudo=True)[0], 200)
            cod, sub, _ = ana.subir("a.png", PNG)
            self.assertEqual(ana.get("/archivo/" + sub["id"], crudo=True)[0], 200)
            self.assertEqual(beto.get("/archivo/" + sub["id"], crudo=True)[0], 404)
            self.assertEqual(type(e.cliente)(e.base).get("/archivo/" + sub["id"], crudo=True)[0], 401)
            # audio/imagen de otra persona no sirven como entrada
            cod, d, _ = beto.post("/trabajos", {"tipo": "animar", "categoria": "paisaje", "imagen_id": sub["id"], "formato": "1:1"})
            self.assertEqual((cod, d["error"]), (404, "no_existe"))

    def test_origen_ajeno_se_rechaza_en_post(self):
        with Entorno(PANDORA_SIN_LMS=0, PANDORA_LMS_URL=self.url) as e:
            ana = type(e.cliente)(e.base, "buena1234")
            cod, d, _ = ana.post("/trabajos", VALIDO, cabeceras={"Origin": "https://malo.example"})
            self.assertEqual(cod, 403)
            host = e.base.split("//")[1].split("/")[0]
            cod, d, _ = ana.post("/trabajos", VALIDO, cabeceras={"Origin": "http://" + host})
            self.assertEqual(cod, 202)

    def test_lms_caido_da_503(self):
        with Entorno(PANDORA_SIN_LMS=0, PANDORA_LMS_URL="http://127.0.0.1:9") as e:
            cod, d, _ = type(e.cliente)(e.base, "buena1234").get("/yo")
            self.assertEqual((cod, d["error"]), (503, "ocupado"))


class Limpieza(unittest.TestCase):
    def test_limpieza_a_las_24h(self):
        with Entorno() as e:
            c = e.cliente
            cod, r, _ = c.post("/trabajos", VALIDO)
            t = c.esperar(r["id"])
            cod, sub, _ = c.subir("a.png", PNG)
            arch = e.estado.db.archivo(t["resultado"]["archivo_id"])
            ruta = e.estado.almacen.publico(arch["id"])["ruta"]
            self.assertTrue(ruta.exists())
            self.assertEqual(e.estado.almacen.limpiar(), (0, 0))       # aun no caduca
            self.assertEqual(c.get("/archivo/" + arch["id"], crudo=True)[0], 200)
            # pasan 24 h y un poco
            futuro = time.time() + 24 * 3600 + 60
            self.assertEqual(c.get("/archivo/" + arch["id"], crudo=True)[0], 200)
            e.estado.db.x("UPDATE archivos SET caduca=?", (time.time() - 1,))
            e.estado.db.x("UPDATE trabajos SET caduca=?", (time.time() - 1,))
            self.assertEqual(c.get("/archivo/" + arch["id"], crudo=True)[0], 404)      # ya no se sirve aunque no se haya limpiado
            self.assertEqual(c.get("/trabajos/" + r["id"])[0], 404)
            n_arch, n_trab = e.estado.almacen.limpiar()
            self.assertGreaterEqual(n_arch, 2)
            self.assertEqual(n_trab, 1)
            self.assertFalse(ruta.exists())
            self.assertEqual(list(Path(e.tmp, "archivos").iterdir()), [])

    def test_ttl_es_de_24_horas_por_defecto(self):
        with Entorno() as e:
            cod, r, _ = e.cliente.post("/trabajos", VALIDO)
            t = e.cliente.esperar(r["id"])
            from datetime import datetime
            f = lambda s: datetime.strptime(s, "%Y-%m-%dT%H:%M:%SZ")
            self.assertAlmostEqual((f(t["caduca"]) - f(t["creado"])).total_seconds(), 86400, delta=2)

    def test_reinicio_marca_trabajos_a_medias(self):
        from pandora.db import Base
        from pandora.almacen import Almacen
        from pandora.cola import Cola
        with Entorno() as e:
            db = e.estado.db
            ahora = time.time()
            db.nuevo_trabajo({"id": "f" * 32, "usuario": "local", "tipo": "video", "categoria": "paisaje", "params": {}, "gasta_cupo": True,
                              "dia": "2026-12-06", "creado": ahora, "caduca": ahora + 100})
            db.cupo_gastar("local", "2026-12-06", 5)
            Cola(db, e.estado.almacen)           # al arrancar, recupera
            r = db.trabajo("f" * 32)
            self.assertEqual(r["estado"], "error")
            self.assertEqual(db.cupo_usado("local", "2026-12-06"), 0)


if __name__ == "__main__":
    unittest.main()
