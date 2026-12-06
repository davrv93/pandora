"""Genera las pistas de música de Pandora con Lyria 3 Clip por OpenRouter (instrumentales, ~30 s).
La llave se lee de ~/Downloads/OpenMontage/.env (OPENROUTER_API_KEY) sin imprimirla. Salida: pista-XX.mp3 + pista-XX.json."""
import base64, json, sys, time, urllib.request
from pathlib import Path

AQUI = Path(__file__).parent
LLAVE = next(l.split("=", 1)[1].strip().strip('"') for l in (Path.home() / "Downloads/OpenMontage/.env").read_text().splitlines()
             if l.startswith("OPENROUTER_API_KEY="))
PISTAS = [
    ("pista-01", "Brisa lo-fi", "Soft lo-fi hip hop, warm Rhodes piano, gentle vinyl crackle, relaxed boom-bap drums, 80 BPM, calm and cozy"),
    ("pista-02", "Mañana acústica", "Bright acoustic guitar fingerpicking with light claps and shaker, cheerful and warm, 100 BPM, feel-good morning"),
    ("pista-03", "Piano en calma", "Minimal solo piano, soft and airy, slow tempo 70 BPM, peaceful and reflective, light room reverb"),
    ("pista-04", "Chispa pop", "Sparkling synth-pop with plucky arpeggios, punchy but light drums, upbeat 115 BPM, playful and modern"),
    ("pista-05", "Horizonte", "Gentle cinematic build with strings and soft piano, hopeful and uplifting, swelling to a warm finale, 90 BPM"),
    ("pista-06", "Ukelele soleado", "Happy ukulele strums with glockenspiel accents and soft hand percussion, sunny and light, 110 BPM"),
    ("pista-07", "Noche chill", "Chill deep house, soft pads, smooth bassline, crisp hi-hats, mellow and stylish, 118 BPM"),
    ("pista-08", "Bosque sereno", "Ambient nature soundscape with soft pads, distant birds, flowing water texture and slow harp notes, meditative"),
    ("pista-09", "Marimba ligera", "Light marimba melody with pizzicato strings and soft bass, curious and charming, 105 BPM, elegant not childish"),
    ("pista-10", "Ritmo funky", "Light funk groove, clean electric guitar licks, slap bass, tight drums, confident and fun, 108 BPM"),
]

def componer(prompt):
    cuerpo = {"model": "google/lyria-3-clip-preview", "modalities": ["text", "audio"], "audio": {"format": "mp3"},
              "stream": True, "messages": [{"role": "user", "content": "Instrumental only, no vocals. " + prompt}]}
    req = urllib.request.Request("https://openrouter.ai/api/v1/chat/completions", json.dumps(cuerpo).encode(),
                                 {"Authorization": "Bearer " + LLAVE, "Content-Type": "application/json"})
    partes, costo = [], None
    with urllib.request.urlopen(req, timeout=300) as r:
        for linea in r:
            linea = linea.decode().strip()
            if not linea.startswith("data:") or linea.endswith("[DONE]"):
                continue
            d = json.loads(linea[5:])
            if "error" in d:
                raise RuntimeError(str(d["error"])[:300])
            costo = (d.get("usage") or {}).get("cost", costo)
            for c in d.get("choices") or []:
                partes.append(((c.get("delta") or {}).get("audio") or {}).get("data") or "")
    audio = base64.b64decode("".join(partes))
    if not audio:
        raise RuntimeError("sin audio")
    return audio, costo

for pid, nombre, prompt in PISTAS:
    if (AQUI / f"{pid}.mp3").exists():
        continue
    t = time.time()
    try:
        audio, costo = componer(prompt)
    except Exception as e:
        print(pid, "ERROR", e, flush=True); continue
    (AQUI / f"{pid}.mp3").write_bytes(audio)
    (AQUI / f"{pid}.json").write_text(json.dumps({"id": pid, "nombre": nombre, "prompt": prompt, "modelo": "google/lyria-3-clip-preview",
        "fuente": "Generada con Lyria 3 (Google) vía OpenRouter para JMD Learning", "costo_usd": costo,
        "fecha": time.strftime("%Y-%m-%d")}, ensure_ascii=False, indent=1))
    print(pid, nombre, len(audio), "bytes", round(time.time() - t, 1), "s", costo, flush=True)
