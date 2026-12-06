import unittest

from ayuda import hay_pillow
from pandora import grafica


@unittest.skipUnless(hay_pillow(), "sin Pillow")
class Grafica(unittest.TestCase):
    def test_los_24_stickers_se_dibujan(self):
        ids = sorted(grafica.sticker_ids())
        self.assertEqual(len(ids), 24)
        for i in ids:
            img = grafica.sticker_png(i, 120, 0)
            self.assertEqual(img.size, (120, 120))
            visibles = sum(1 for p in img.getdata() if p[3] > 200)
            self.assertGreater(visibles, 400, i)
        girado = grafica.sticker_png("flecha", 120, 45)
        self.assertGreater(girado.size[0], 120)      # expand=True

    def test_texto_estilos_y_caracteres_ausentes(self):
        for est in grafica.ESTILOS:
            img, w, h = grafica.texto_png("Hola Pandora ñandú ¿qué? 🙂", est, 60, 800)
            self.assertEqual(img.size, (w, h))
            self.assertGreater(sum(1 for p in img.getdata() if p[3] > 200), 500)
        # el emoji no sale como cuadrito: el texto con y sin emoji mide lo mismo
        a = grafica.texto_png("Hola 🙂", "limpio", 60, 800)[1]
        b = grafica.texto_png("Hola ", "limpio", 60, 800)[1]
        self.assertLessEqual(abs(a - b), 2)

    def test_ajuste_de_linea_y_maquina_mantiene_el_tamano(self):
        largo = "palabra " * 30
        img, w, h = grafica.texto_png(largo, "limpio", 50, 600)
        self.assertLessEqual(w, 600 + 80)
        self.assertGreater(h, 50 * 2)
        a = grafica.texto_png("Hola mundo", "globo", 60, 800)
        b = grafica.texto_png("Hola mundo", "globo", 60, 800, letras=3)
        self.assertEqual(a[1:], b[1:])


if __name__ == "__main__":
    unittest.main()
