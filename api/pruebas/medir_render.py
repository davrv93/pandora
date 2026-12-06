"""Mide el render de un proyecto de 10 s a 1080x1920 (3 clips con filtros y transiciones, ken burns, texto, stickers, voz y musica).

    /usr/bin/time -l .venv/bin/python -m pruebas.medir_render [segundos]

Imprime el tiempo de render y, con /usr/bin/time -l, la memoria pico (el proceso y sus ffmpeg hijos).
"""
import os
import sys
import tempfile
import time
from pathlib import Path

from ayuda import Entorno, audio_prueba, ffmpeg, png_prueba
import test_render as T


def main():
    seg = float(sys.argv[1]) if len(sys.argv) > 1 else 10.0
    tmp = Path(tempfile.mkdtemp(prefix="pandora-medir-"))
    mus = tmp / "musica"
    mus.mkdir()
    ffmpeg("-f", "lavfi", "-i", "sine=frequency=330:duration=%d" % (seg + 2), "-c:a", "aac", mus / "fondo.m4a")
    os.environ["PANDORA_MUSICA"] = str(mus)
    with Entorno() as e:
        c = e.cliente
        v1 = T.meter_video(e, "v1", seg * 0.4 + 0.5, True, "720x1280")
        v2 = T.meter_video(e, "v2", seg * 0.3 + 0.5, True, "720x1280")
        img = c.subir("a.png", png_prueba(tmp / "a.png", 1600, 1200))[1]["id"]
        aud = c.subir("a.webm", audio_prueba(tmp / "a.webm", 3.0))[1]["id"]
        a, b = seg * 0.4, seg * 0.3
        clips = [T.clip(v1, 0, a, 0, filtro="calido", transicion_entrada={"tipo": "fundido", "duracion": 0.5}),
                 T.clip(img, 0, b, a, filtro="vintage", ken_burns={"de": {"x": .3, "y": .5, "zoom": 1.2}, "a": {"x": .7, "y": .5, "zoom": 1.5}},
                        transicion_entrada={"tipo": "deslizar", "duracion": 0.6}),
                 T.clip(v2, 0, seg - a - b, a + b, filtro="frio", transicion_entrada={"tipo": "zoom", "duracion": 0.6})]
        p = T.proy(clips, texto=[{"texto": "Pandora", "en": 0.5, "hasta": 4, "x": .5, "y": .8, "tam": 110, "estilo": "titulo", "animacion": "maquina"},
                                 {"texto": "Crea, edita y comparte", "en": 4, "hasta": seg, "x": .5, "y": .15, "tam": 70, "estilo": "globo", "animacion": "subir"}],
                   stickers=[{"id": "estrella", "en": 1, "hasta": 6, "x": .8, "y": .3, "escala": 1, "giro": 12}],
                   voz=[{"archivo_id": aud, "en": 1, "volumen": 1}], musica=[{"pista_id": "fondo", "en": 0, "volumen": .4, "fundido": 1}])
        t0 = time.time()
        cod, r, _ = c.post("/render", {"proyecto": p})
        assert cod == 202, r
        t = c.esperar(r["id"], 600)
        dt = time.time() - t0
        print("estado=%s  render de %.1f s a 1080x1920: %.1f s  (%.2fx tiempo real)" % (t["estado"], seg, dt, dt / seg), t.get("error") or "")
        if t["estado"] == "listo":
            cod, datos, _ = c.get("/archivo/" + t["resultado"]["archivo_id"], crudo=True)
            Path(os.environ.get("SALIDA", tmp / "medido.mp4")).write_bytes(datos)
            print("salida:", os.environ.get("SALIDA", tmp / "medido.mp4"), "%.1f MB" % (len(datos) / 1e6))


main()
