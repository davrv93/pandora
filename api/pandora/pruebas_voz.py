"""Pruebas de voz.py. Correr:  cd api/pandora && python3 -m unittest pruebas_voz -v   (o  cd api && python3 -m unittest pandora.pruebas_voz)"""
import math
import os
import shutil
import struct
import subprocess
import tempfile
import unittest
import wave

try:
    from . import voz
except ImportError:  # corrido desde api/pandora
    import voz

HAY_FFMPEG = shutil.which(os.environ.get("PANDORA_FFMPEG", "ffmpeg")) is not None
SR = 44100
TIPOS_WEB = {"tono", "biquad", "anillo", "retardos", "ganancia", "saturar"}


def escribir_wav(ruta, muestras, sr=SR):
    with wave.open(ruta, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(sr)
        w.writeframes(b"".join(struct.pack("<h", max(-32768, min(32767, int(v * 32767)))) for v in muestras))


def leer_wav(ruta):
    with wave.open(ruta, "rb") as w:
        assert w.getnchannels() == 1 and w.getsampwidth() == 2
        n = w.getnframes()
        d = struct.unpack("<%dh" % n, w.readframes(n))
        return [v / 32768.0 for v in d], w.getframerate()


def voz_sintetica(seg=1.5, f0=150.0):
    """Armonicos con envolvente suave: se parece lo bastante a una vocal sostenida."""
    n = int(seg * SR)
    return [0.3 * sum(math.sin(2 * math.pi * f0 * h * i / SR) / h for h in range(1, 7)) * (0.6 + 0.4 * math.sin(2 * math.pi * 2 * i / SR) ** 2) for i in range(n)]


def rms(x):
    return math.sqrt(sum(v * v for v in x) / max(1, len(x)))


def f0(x, sr=SR):
    """Tono por autocorrelacion en un tramo central (Python puro)."""
    N = 1764
    a = len(x) // 2 - N // 2
    seg = x[a:a + N + sr // 60 + 2]
    mejor, lag = 0.0, 0
    e = sum(v * v for v in seg[:N])
    for l in range(sr // 500, sr // 60):
        c = sum(seg[i] * seg[i + l] for i in range(N))
        e2 = sum(v * v for v in seg[l:l + N])
        r = c / math.sqrt(e * e2 + 1e-12)
        if r > mejor:
            mejor, lag = r, l
    return sr / lag if lag else None


class Presets(unittest.TestCase):
    def setUp(self):
        self.cfg = voz.cargar_presets()

    def test_orden_y_presets_coinciden(self):
        self.assertEqual(set(self.cfg["orden"]), set(self.cfg["presets"]))
        self.assertEqual(set(self.cfg["orden"]), {"natural", "kawaii", "ardilla", "gigante", "robot", "radio", "eco"})

    def test_web_y_ffmpeg_son_coherentes(self):
        for k, p in self.cfg["presets"].items():
            tipos = {n["t"] for n in p["web"]}
            self.assertLessEqual(tipos, TIPOS_WEB, k)
            tiene_tono_web = "tono" in tipos
            self.assertEqual(tiene_tono_web, "{TONO}" in p["ffmpeg"], k)
            self.assertEqual(tiene_tono_web, p["tono"] != 0, k)
            if tiene_tono_web:  # el tono va primero en las dos cadenas
                self.assertEqual(p["web"][0]["t"], "tono", k)
                self.assertEqual(p["ffmpeg"][0], "{TONO}", k)
            self.assertTrue(p["nombre"] and p["descripcion"], k)

    def test_cadena_respaldo_y_rubberband(self):
        f, motor = voz.cadena_ffmpeg("kawaii", motor="respaldo", limpiar=False)
        self.assertEqual(motor, "respaldo")
        txt = ",".join(f)
        self.assertIn("asetrate=55563", txt)  # 44100 * 2^(4/12)
        self.assertIn("atempo=0.793701", txt)
        self.assertNotIn("rubberband", txt)
        f, motor = voz.cadena_ffmpeg("kawaii", motor="rubberband", limpiar=False)
        self.assertIn("rubberband=pitch=1.259921", ",".join(f))
        self.assertNotIn("asetrate", ",".join(f))

    def test_tono_extremo_se_parte_en_etapas_de_atempo(self):
        f, _ = voz.cadena_ffmpeg("ardilla", intensidad=1.5, motor="respaldo", limpiar=False)  # 12 semitonos
        self.assertEqual([x for x in f if x.startswith("atempo")], ["atempo=0.500000"])
        f, _ = voz.cadena_ffmpeg("gigante", intensidad=1.5, motor="respaldo", limpiar=False)
        self.assertTrue(all(0.5 <= float(x.split("=")[1]) <= 2.0 for x in f if x.startswith("atempo")))

    def test_natural_no_toca_el_tono(self):
        f, _ = voz.cadena_ffmpeg("natural", motor="respaldo", limpiar=False)
        self.assertFalse(any(x.startswith(("asetrate", "atempo", "rubberband")) for x in f))

    def test_preset_invalido(self):
        for malo in ("nada", "", None, 3, "kawaii; rm -rf /", "../x"):
            with self.assertRaises(ValueError):
                voz.cadena_ffmpeg(malo, motor="respaldo")
        with self.assertRaises(ValueError):
            voz.cadena_ffmpeg("kawaii", intensidad="mucho", motor="respaldo")

    def test_presets_disponibles(self):
        self.assertEqual([p["id"] for p in voz.presets_disponibles()], self.cfg["orden"])


@unittest.skipUnless(HAY_FFMPEG, "no hay ffmpeg")
class Render(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.mkdtemp(prefix="pruebas-voz-")
        cls.ent = os.path.join(cls.tmp, "entrada.wav")
        cls.x = voz_sintetica()
        escribir_wav(cls.ent, cls.x)

    @classmethod
    def tearDownClass(cls):
        shutil.rmtree(cls.tmp, ignore_errors=True)

    def salida(self, nombre):
        return os.path.join(self.tmp, nombre)

    def test_todos_los_presets_duran_y_suenan_parecido_al_original(self):
        cola_eco = max(t["s"] for n in self.cfg_web("eco") if n["t"] == "retardos" for t in n["taps"])
        for k in voz.cargar_presets()["orden"]:
            with self.subTest(preset=k):
                sal = self.salida(k + ".wav")
                r = voz.render_voz(self.ent, sal, k)
                self.assertEqual(r["preset"], k)
                self.assertIn(r["motor"], ("rubberband", "respaldo"))
                y, sr = leer_wav(sal)
                self.assertEqual(sr, SR)
                esperada = len(self.x) / SR + (cola_eco if k == "eco" else 0)
                self.assertAlmostEqual(r["duracion"], len(y) / SR, delta=0.03)
                self.assertAlmostEqual(r["duracion"], esperada, delta=0.06 * esperada)
                self.assertLess(max(abs(v) for v in y), 1.0)  # sin recorte
                if k != "radio":  # la radio recorta pico antes de igualar
                    self.assertLess(abs(20 * math.log10(rms(y) / rms(self.x))), 1.6)

    def cfg_web(self, k):
        return voz.cargar_presets()["presets"][k]["web"]

    def test_el_tono_cambia_lo_esperado_sin_cambiar_la_duracion(self):
        base = f0(self.x)
        for k, semis in (("kawaii", 4), ("gigante", -5), ("ardilla", 8)):
            for motor in ("respaldo",) + (("rubberband",) if "rubberband" in voz.filtros_disponibles() else ()):
                with self.subTest(preset=k, motor=motor):
                    sal = self.salida("%s_%s.wav" % (k, motor))
                    r = voz.render_voz(self.ent, sal, k, motor=motor, limpiar=False)
                    y, _ = leer_wav(sal)
                    esperado = base * 2 ** (semis / 12.0)
                    self.assertAlmostEqual(f0(y) / esperado, 1.0, delta=0.04)
                    self.assertAlmostEqual(r["duracion"], len(self.x) / SR, delta=0.06 * len(self.x) / SR)

    def test_intensidad_cero_deja_el_tono(self):
        sal = self.salida("k0.wav")
        voz.render_voz(self.ent, sal, "kawaii", intensidad=0, motor="respaldo", limpiar=False)
        y, _ = leer_wav(sal)
        self.assertAlmostEqual(f0(y) / f0(self.x), 1.0, delta=0.03)

    def test_formatos_de_salida(self):
        for ext in (".ogg", ".mp3", ".m4a"):
            sal = self.salida("s" + ext)
            try:
                r = voz.render_voz(self.ent, sal, "robot")
            except voz.ErrorVoz as e:
                if "Unknown encoder" in str(e) or "Encoder not found" in str(e) or "not found" in str(e).lower():
                    self.skipTest("este ffmpeg no trae el codificador de " + ext)
                raise
            self.assertGreater(os.path.getsize(sal), 500)
            self.assertAlmostEqual(r["duracion"], len(self.x) / SR, delta=0.1)

    def test_entrada_en_otro_formato(self):
        ogg = self.salida("ent.ogg")
        try:
            voz.render_voz(self.ent, ogg, "natural")
        except voz.ErrorVoz:
            self.skipTest("sin codificador ogg")
        r = voz.render_voz(ogg, self.salida("de_ogg.wav"), "kawaii")
        self.assertAlmostEqual(r["duracion"], len(self.x) / SR, delta=0.15)

    def test_silencio_no_revienta(self):
        mudo = self.salida("mudo.wav")
        escribir_wav(mudo, [0.0] * SR)
        r = voz.render_voz(mudo, self.salida("mudo_k.wav"), "kawaii")
        self.assertEqual(r["ganancia_db"], 0.0)
        self.assertAlmostEqual(r["duracion"], 1.0, delta=0.06)

    def test_errores(self):
        with self.assertRaises(FileNotFoundError):
            voz.render_voz(self.salida("no_existe.wav"), self.salida("x.wav"), "kawaii")
        with self.assertRaises(ValueError):
            voz.render_voz(self.ent, self.salida("x.exe"), "kawaii")
        with self.assertRaises(ValueError):
            voz.render_voz(self.ent, self.ent, "kawaii")
        with self.assertRaises(ValueError):
            voz.render_voz(self.ent, self.salida("x.wav"), "no-existe")
        basura = self.salida("basura.wav")
        with open(basura, "wb") as f:
            f.write(b"esto no es audio" * 10)
        with self.assertRaises(voz.ErrorVoz):
            voz.render_voz(basura, self.salida("b.wav"), "kawaii")

    def test_tiempo_razonable(self):
        import time
        largo = self.salida("largo.wav")
        escribir_wav(largo, voz_sintetica(30.0))
        t = time.time()
        voz.render_voz(largo, self.salida("largo_k.wav"), "kawaii")
        # Meta del plan: <= 2 s por 30 s de audio en el EC2. Aqui damos margen para equipos lentos.
        self.assertLess(time.time() - t, 6.0)


if __name__ == "__main__":
    unittest.main()
