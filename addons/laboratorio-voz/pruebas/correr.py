"""Corre el banco de conversaciones de prueba contra el laboratorio de voz.

Por cada conversación genera cada turno con su voz y su estilo, une los turnos en un WAV
(con 0,3 s de pausa), transcribe cada turno con whisper.cpp y mide qué tan entendible quedó.

Uso:
  python pruebas/correr.py --modo voces                 # las 300, voces listas
  python pruebas/correr.py --modo describir --solo a0   # solo ids que empiezan con a0
  python pruebas/correr.py --modo voces --max 20        # una muestra
Después: abrir pruebas/resultados/<modo>/informe.html

Reanuda: salta las conversaciones que ya tienen WAV y resultado.
"""
import argparse
import difflib
import html
import io
import json
import re
import subprocess
import tempfile
import time
import unicodedata
import urllib.request
from pathlib import Path

import numpy as np
import soundfile as sf

AQUI = Path(__file__).parent
API = "http://127.0.0.1:18820/api/generar"
WHISPER_MODELO = Path.home() / ".cache/hyperframes/whisper/models/ggml-small.bin"


NUMEROS = {}
for i, w in enumerate("cero uno dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince dieciseis diecisiete dieciocho diecinueve veinte".split()):
    NUMEROS[w] = str(i)
for i, w in enumerate("zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty".split()):
    NUMEROS[w] = str(i)
for w, n in {"treinta": 30, "cuarenta": 40, "cincuenta": 50, "sesenta": 60, "setenta": 70, "ochenta": 80, "noventa": 90,
             "cien": 100, "ciento": 100, "thirty": 30, "forty": 40, "fifty": 50, "sixty": 60, "seventy": 70, "eighty": 80,
             "ninety": 90, "hundred": 100, "un": 1, "una": 1}.items():
    NUMEROS[w] = str(n)


def normaliza(t):
    """Palabras comparables: sin tildes, sin risas escritas, números en cifra, % y moneda en palabras."""
    t = t.replace("%", " por ciento ").replace("S/", " soles ").replace("$", " dolares ")
    t = re.sub(r"(\d),(\d)", r"\1 \2", t)
    t = unicodedata.normalize("NFD", t.lower())
    t = "".join(c for c in t if unicodedata.category(c) != "Mn")
    t = re.sub(r"(ja|je|ha|he)\1+", " ", t)          # las risas escritas no cuentan
    palabras = re.sub(r"[^a-z0-9ñ ]+", " ", t).split()
    return [NUMEROS.get(w, w) for w in palabras if w not in ("y", "and", "con", "percent", "por", "ciento")]


def parecido(esperado, oido):
    a, b = normaliza(esperado), normaliza(oido)
    if not a:
        return 1.0
    return round(difflib.SequenceMatcher(None, a, b).ratio(), 3)


def transcribe(audio, sr, idioma):
    with tempfile.NamedTemporaryFile(suffix=".wav") as f:
        sf.write(f.name, audio, sr, subtype="PCM_16")
        r = subprocess.run(["whisper-cli", "-m", str(WHISPER_MODELO), "-l", idioma, "-f", f.name, "-nt"],
                           capture_output=True, text=True)
    return " ".join(r.stdout.split())


def genera(cuerpo):
    req = urllib.request.Request(API, data=json.dumps(cuerpo).encode(), headers={"Content-Type": "application/json"})
    for intento in range(40):
        try:
            with urllib.request.urlopen(req, timeout=600) as r:
                return r.read(), float(r.headers.get("X-Tiempo", 0))
        except urllib.error.HTTPError as e:
            if e.code == 429:            # cola llena (alguien más está usando el laboratorio)
                time.sleep(10)
                continue
            raise RuntimeError(json.loads(e.read() or b"{}").get("error", str(e)))
        except (urllib.error.URLError, ConnectionError, TimeoutError):
            time.sleep(6)                # servidor reiniciándose: espera y reintenta
            continue
    raise RuntimeError("cola llena demasiado tiempo")


def corre(conv, modo):
    pausa = None
    partes, turnos = [], []
    for i, t in enumerate(conv["turnos"]):
        p = conv["personajes"][t["p"]]
        cuerpo = {"modo": modo, "idioma": conv["idioma"], "texto": t["texto"]}
        if modo == "voces":
            cuerpo |= {"voz": p["voz_lista"], "estilo": t.get("estilo", "")}
        elif modo == "describir":
            cuerpo["descripcion"] = f'{p["descripcion"]} {t.get("estilo", "")}'.strip()[:400]
        wav, seg = genera(cuerpo)
        audio, sr = sf.read(io.BytesIO(wav), dtype="float32")
        if pausa is None:
            pausa = np.zeros(int(0.3 * sr), dtype=np.float32)
        oido = transcribe(audio, sr, conv["idioma"])
        turnos.append({"i": i, "personaje": p["nombre"], "emocion": t.get("emocion"), "texto": t["texto"],
                       "oido": oido, "parecido": parecido(t["texto"], oido),
                       "duracion": round(len(audio) / sr, 2), "segundos": seg})
        partes += [audio, pausa]
    return np.concatenate(partes[:-1]), sr, turnos


def informe(dest, modo):
    filas = []
    for f in sorted(dest.glob("*.json")):
        r = json.loads(f.read_text())
        filas.append(r)
    if not filas:
        return
    media = np.mean([r["parecido"] for r in filas])
    cats = sorted({r["categoria"] for r in filas})
    h = [f"""<!doctype html><meta charset="utf-8"><title>Banco de voces · {modo}</title>
<style>body{{font:14px system-ui;margin:24px;max-width:1100px;color:#24162f;background:#f6f4fb}}
table{{border-collapse:collapse;width:100%}}td,th{{padding:6px 8px;border-bottom:1px solid #ddd7ee;vertical-align:top;text-align:left}}
.mal{{color:#b3243f;font-weight:600}}.ok{{color:#1f7a55}}audio{{height:30px;width:260px}}small{{color:#5e5878}}
select{{font:inherit;padding:4px}}</style>
<h1>Banco de voces · modo {modo}</h1>
<p>{len(filas)} conversaciones · parecido medio {media:.0%} (texto pedido contra lo que oyó Whisper; las risas escritas no cuentan).
Filtrar: <select onchange="for(const r of document.querySelectorAll('tbody tr'))r.hidden=this.value&&r.dataset.c!==this.value">
<option value="">todas</option>{''.join(f'<option>{c}</option>' for c in cats)}</select></p>
<table><thead><tr><th>id</th><th>categoría</th><th>escuchar</th><th>parecido</th><th>turno más flojo</th></tr></thead><tbody>"""]
    for r in sorted(filas, key=lambda r: r["parecido"]):
        peor = min(r["turnos"], key=lambda t: t["parecido"])
        clase = "mal" if r["parecido"] < 0.7 else "ok"
        h.append(f"""<tr data-c="{r['categoria']}"><td>{r['id']}<br><small>{r['idioma']}</small></td>
<td>{html.escape(r['categoria'])}<br><small>{html.escape(r.get('titulo', ''))}</small></td>
<td><audio controls preload="none" src="{r['id']}.wav"></audio></td><td class="{clase}">{r['parecido']:.0%}</td>
<td><small>{html.escape(peor['personaje'])} · {html.escape(str(peor['emocion']))}</small><br>{html.escape(peor['texto'])}<br><small>oyó: {html.escape(peor['oido'])}</small></td></tr>""")
    h.append("</tbody></table>")
    (dest / "informe.html").write_text("".join(h))


def recalifica(dest, modo):
    """Recalcula el parecido de lo ya corrido con el medidor actual, sin volver a generar."""
    for f in dest.glob("*.json"):
        r = json.loads(f.read_text())
        for t in r["turnos"]:
            t["parecido"] = parecido(t["texto"], t["oido"])
        r["parecido"] = round(float(np.mean([t["parecido"] for t in r["turnos"]])), 3)
        f.write_text(json.dumps(r, ensure_ascii=False, indent=1))
    informe(dest, modo)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--modo", default="voces", choices=["voces", "describir"])
    ap.add_argument("--solo", default="")
    ap.add_argument("--max", type=int, default=0)
    ap.add_argument("--recalificar", action="store_true")
    a = ap.parse_args()
    if a.recalificar:
        return recalifica(AQUI / "resultados" / a.modo, a.modo)
    convs = []
    for f in sorted((AQUI / "conversaciones").glob("lote-*.json")):
        convs += json.loads(f.read_text())
    convs = [c for c in convs if c["id"].startswith(a.solo)]
    if a.max:
        convs = convs[: a.max]
    dest = AQUI / "resultados" / a.modo
    dest.mkdir(parents=True, exist_ok=True)
    t0 = time.time()
    for n, c in enumerate(convs, 1):
        if (dest / f'{c["id"]}.json').exists():
            continue
        try:
            audio, sr, turnos = corre(c, a.modo)
        except Exception as e:  # noqa: BLE001
            print(f'{c["id"]} ERROR {e}', flush=True)
            continue
        sf.write(dest / f'{c["id"]}.wav', audio, sr, subtype="PCM_16")
        r = {k: c[k] for k in ("id", "idioma", "categoria", "titulo") if k in c}
        r |= {"modo": a.modo, "turnos": turnos, "parecido": round(float(np.mean([t["parecido"] for t in turnos])), 3)}
        (dest / f'{c["id"]}.json').write_text(json.dumps(r, ensure_ascii=False, indent=1))
        print(f'{n}/{len(convs)} {c["id"]} {r["parecido"]:.0%} · {time.time() - t0:.0f} s', flush=True)
        if n % 10 == 0:
            informe(dest, a.modo)
    informe(dest, a.modo)
    print("informe:", dest / "informe.html")


if __name__ == "__main__":
    main()
