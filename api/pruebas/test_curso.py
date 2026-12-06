"""Ruta del curso: GET /curso, 403 «bloqueada» en las funciones cerradas, apertura por datos o por fecha, sin reiniciar."""
import json
import os
import tempfile
import time
import unittest
from pathlib import Path

from ayuda import Entorno, audio_prueba, png_prueba

TMP = Path(tempfile.mkdtemp(prefix="pandora-curso-"))
PNG = png_prueba(TMP / "a.png", 320, 240)
WEBM = audio_prueba(TMP / "a.webm", 1.0)
VIDEO = {"tipo": "video", "categoria": "paisaje", "texto": "Una cascada cae sobre una poza azul", "formato": "9:16"}
PROYECTO = {"version": 1, "formato": "9:16", "duracion": 1, "pistas": {"clips": [], "texto": [], "stickers": [], "voz": [], "musica": []}}


def ruta(clases, **extra):
    return {"version": 1, "activa": True, "curso": "Prueba", "clases": clases, "final": {"titulo": "Te llevas Pandora", "texto": "x"}, **extra}


DEFECTO = json.loads((Path(__file__).resolve().parents[1] / "pandora" / "curso.json").read_text())


class Curso(unittest.TestCase):
    def escribir(self, d):
        self.archivo.write_text(json.dumps(d))
        # mtime distinto aunque se escriba dos veces en el mismo instante
        t = time.time() + getattr(self, "_n", 0)
        self._n = getattr(self, "_n", 0) + 1
        os.utime(self.archivo, (t, t))

    def setUp(self):
        self.archivo = TMP / ("curso-%s.json" % self.id().rsplit(".", 1)[1])
        self.escribir(DEFECTO)
        self.e = Entorno(PANDORA_CURSO=str(self.archivo)).__enter__()
        self.c = self.e.cliente

    def tearDown(self):
        self.e.__exit__()

    def test_get_curso_por_defecto(self):
        cod, d, _ = self.c.get("/curso")
        self.assertEqual(cod, 200)
        self.assertTrue(d["activa"])
        self.assertEqual([c["n"] for c in d["clases"]], [1, 2, 3, 4, 5])
        c1 = d["clases"][0]
        self.assertTrue(c1["abierta"])
        self.assertEqual(c1["ejercicio"]["tipo"], "video")
        self.assertIn("cascada", c1["ejercicio"]["texto"])
        self.assertEqual(c1["fecha_texto"], "domingo 6 de diciembre, 3:00 p. m.")
        self.assertTrue(d["funciones"]["video"]["abierta"])
        for f in ("editor", "voz", "publicar"):
            self.assertFalse(d["funciones"][f]["abierta"], f)
        self.assertEqual(d["funciones"]["voz"]["clase"], 4)
        self.assertIn("Pandora", d["final"]["titulo"])

    def test_bloqueadas_dan_403_y_abiertas_funcionan(self):
        cod, r, _ = self.c.post("/trabajos", VIDEO)
        self.assertEqual(cod, 202, r)
        self.assertEqual(self.c.esperar(r["id"])["estado"], "listo")
        self.escribir(ruta([{"n": 1, "estado": "abierta", "funciones": ["video"]},
                            {"n": 2, "estado": "bloqueada", "fecha": "2026-12-13T15:00:00-05:00", "funciones": ["imagen", "animar"]},
                            {"n": 3, "estado": "bloqueada", "funciones": ["editor", "voz"]}]))
        cod, d, _ = self.c.post("/trabajos", {**VIDEO, "tipo": "imagen"})
        self.assertEqual((cod, d["error"], d["funcion"], d["clase"]), (403, "bloqueada", "imagen", 2))
        self.assertIn("Clase 2", d["mensaje"])
        self.assertIn("domingo 13 de diciembre", d["mensaje"])
        cod, d, _ = self.c.subir("a.png", PNG)
        self.assertEqual((cod, d["error"], d["funcion"]), (403, "bloqueada", "animar"))
        cod, d, _ = self.c.subir("a.webm", WEBM)
        self.assertEqual((cod, d["error"], d["funcion"]), (403, "bloqueada", "voz"))
        cod, d, _ = self.c.post("/voz", {"audio_id": "0" * 32, "preset": "kawaii"})
        self.assertEqual((cod, d["error"], d["funcion"]), (403, "bloqueada", "voz"))
        cod, d, _ = self.c.post("/render", {"proyecto": PROYECTO})
        self.assertEqual((cod, d["error"], d["funcion"]), (403, "bloqueada", "editor"))
        self.assertNotIn("Clase 3,", d["mensaje"])        # sin fecha no inventa una
        # el 403 no gasta cupo
        cod, yo, _ = self.c.get("/yo")
        self.assertEqual(yo["cupo"]["usados"], 1)

    def test_el_instructor_abre_una_clase_sin_reiniciar_y_abre_las_anteriores(self):
        self.escribir(ruta([{"n": 1, "estado": "abierta", "funciones": ["video"]},
                            {"n": 2, "estado": "bloqueada", "funciones": ["imagen", "animar"]},
                            {"n": 3, "estado": "bloqueada", "funciones": ["voz"]}]))
        self.assertEqual(self.c.subir("a.png", PNG)[0], 403)
        self.escribir(ruta([{"n": 1, "estado": "abierta", "funciones": ["video"]},
                            {"n": 2, "estado": "bloqueada", "funciones": ["imagen", "animar"]},
                            {"n": 3, "estado": "abierta", "funciones": ["voz"]}]))
        cod, d, _ = self.c.get("/curso")
        self.assertEqual([c["abierta"] for c in d["clases"]], [True, True, True])
        cod, img, _ = self.c.subir("a.png", PNG)
        self.assertEqual(cod, 200, img)
        cod, r, _ = self.c.post("/trabajos", {"tipo": "animar", "categoria": "paisaje", "imagen_id": img["id"], "formato": "9:16"})
        self.assertEqual(cod, 202, r)
        cod, aud, _ = self.c.subir("a.webm", WEBM)
        self.assertEqual(cod, 200, aud)
        cod, r, _ = self.c.post("/voz", {"audio_id": aud["id"], "preset": "robot"})
        self.assertEqual(cod, 202, r)

    def test_por_fecha(self):
        from pandora import curso
        self.escribir(ruta([{"n": 1, "estado": "abierta", "funciones": ["video"]},
                            {"n": 2, "estado": "por_fecha", "fecha": "2026-12-13T15:00:00-05:00", "funciones": ["imagen"]}]))
        antes = curso.estado(ahora=1797192000 - 60)      # 13-12-2026 14:59 Lima
        despues = curso.estado(ahora=1797192000)         # 13-12-2026 15:00 Lima
        self.assertFalse(antes["funciones"]["imagen"]["abierta"])
        self.assertTrue(despues["funciones"]["imagen"]["abierta"])

    def test_json_roto_sigue_con_la_ruta_anterior(self):
        self.assertEqual(self.c.get("/curso")[1]["clases"][0]["n"], 1)
        self.archivo.write_text("{ roto")
        os.utime(self.archivo, (time.time() + 99, time.time() + 99))
        cod, d, _ = self.c.get("/curso")
        self.assertEqual(cod, 200)
        self.assertEqual(len(d["clases"]), 5)
        self.assertEqual(self.c.post("/render", {"proyecto": PROYECTO})[0], 403)

    def test_linea_de_ordenes(self):
        from pandora import curso
        destino = TMP / ("ordenes-%d.json" % time.time_ns())
        self.escribir(DEFECTO)
        os.environ["PANDORA_CURSO"] = str(destino)
        from pandora import config
        config.recargar()
        try:
            self.assertEqual(curso.main(["abrir", "4"]), 0)
            est = curso.estado()
            self.assertEqual([c["abierta"] for c in est["clases"]], [True, True, True, True, False])
            self.assertEqual(curso.main(["cerrar", "4"]), 0)
            self.assertFalse(curso.estado()["funciones"]["voz"]["abierta"])
            self.assertEqual(curso.main(["abrir", "9"]), 1)
            self.assertEqual(curso.main(["todo"]), 0)
            self.assertTrue(all(c["abierta"] for c in curso.estado()["clases"]))
        finally:
            os.environ["PANDORA_CURSO"] = str(self.archivo)
            config.recargar()

    def test_validacion(self):
        from pandora import curso
        malos = [
            {"clases": []},
            ruta([{"n": 1, "estado": "quizas", "funciones": ["video"]}]),
            ruta([{"n": 1, "estado": "por_fecha", "funciones": ["video"]}]),
            ruta([{"n": 1, "estado": "abierta", "funciones": ["teletransporte"]}]),
            ruta([{"n": 1, "estado": "abierta", "funciones": ["video"]}, {"n": 2, "estado": "abierta", "funciones": ["video"]}]),
            ruta([{"n": 1, "estado": "abierta", "fecha": "mañana", "funciones": []}]),
        ]
        for m in malos:
            with self.assertRaises(ValueError, msg=m):
                curso.validar(m)
        curso.validar(DEFECTO)


class SinCurso(unittest.TestCase):
    def test_abierta_deja_todo_abierto(self):
        with Entorno(PANDORA_CURSO="abierta") as e:
            cod, d, _ = e.cliente.get("/curso")
            self.assertEqual(cod, 200)
            self.assertFalse(d["activa"])
            self.assertTrue(all(f["abierta"] for f in d["funciones"].values()))
            self.assertEqual(e.cliente.subir("a.png", PNG)[0], 200)


if __name__ == "__main__":
    unittest.main()
