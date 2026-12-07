"""Modo Cantar: tu voz cantando -> la voz de otra persona, con los mismos tiempos y la misma melodía.

Corre en su propio entorno (cantar/.venv, PyTorch) porque el laboratorio usa MLX. El servidor lo
llama como subproceso y lee el avance por stdout (líneas «AVANCE <0-100> <texto>»).

Pasos:
  1. Si la canción trae música, Demucs separa la voz y la música.
  2. Seed-VC (modelo de voz cantada, 44 kHz, con F0) cambia el timbre al de la muestra.
     La duración no cambia, así que la voz nueva calza al milisegundo con la pista.
  3. Mezcla: la voz nueva sola, a dúo con la original o por partes (tramos), sobre la música.

Uso:
  python cantar.py --cancion tema.mp3 --muestra hijo.m4a --salida dir/ [--musica pista.wav]
                   [--separar auto|si|no] [--semitonos 12] [--mezcla solo|duo|partes]
                   [--tramos "12.5-30,61-75"] [--pasos 30] [--limpiar-muestra] [--modelo mi-voz]
Escribe en dir/: mezcla.wav, voz.wav (solo la voz nueva) y, si hubo música, musica.wav.
"""
import argparse
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

AQUI = Path(__file__).resolve().parent
SEED = AQUI / "seed-vc"
os.environ["HF_HOME"] = str(AQUI / "hf")          # siempre aquí, aunque el sistema tenga otro HF_HOME
os.environ.setdefault("HF_HUB_OFFLINE", "1")          # los pesos ya están en cantar/hf
os.environ.setdefault("PYTORCH_ENABLE_MPS_FALLBACK", "1")
SR = 44100


def avance(p, txt):
    print(f"AVANCE {int(p)} {txt}", flush=True)


def ffmpeg(*args):
    r = subprocess.run(["ffmpeg", "-v", "error", "-y", *args], capture_output=True, text=True)
    if r.returncode != 0:
        raise RuntimeError(r.stderr.strip()[-300:] or "ffmpeg falló")


def a_wav(origen, destino, sr=SR, canales=2, max_s=900):
    ffmpeg("-i", str(origen), "-t", str(max_s), "-vn", "-ac", str(canales), "-ar", str(sr), "-c:a", "pcm_s16le", str(destino))


def separa(wav, carpeta):
    """Demucs (htdemucs, dos pistas): devuelve (voz, musica)."""
    import torch
    # En MPS Demucs falla (convolución de más de 65 536 canales): en Mac va directo a CPU (~2 s por cada 1 s de audio).
    disp = "cuda" if torch.cuda.is_available() else "cpu"
    r = subprocess.run([sys.executable, "-m", "demucs", "--two-stems=vocals", "-n", "htdemucs", "-d", disp,
                        "-o", str(carpeta), str(wav)], capture_output=True, text=True)
    if r.returncode != 0 and disp == "mps":     # algunas versiones fallan en MPS: CPU es más lento pero seguro
        r = subprocess.run([sys.executable, "-m", "demucs", "--two-stems=vocals", "-n", "htdemucs", "-d", "cpu",
                            "-o", str(carpeta), str(wav)], capture_output=True, text=True)
    if r.returncode != 0:
        raise RuntimeError("No pude separar la voz de la música: " + r.stderr.strip()[-200:])
    base = carpeta / "htdemucs" / Path(wav).stem
    return base / "vocals.wav", base / "no_vocals.wav"


def tiene_musica(wav):
    """Aproximación barata: si casi no hay tramos en silencio, hay música de fondo."""
    import numpy as np
    import soundfile as sf
    a, sr = sf.read(str(wav), dtype="float32", always_2d=True)
    a = a.mean(axis=1)
    v = int(sr * 0.05)
    n = len(a) // v
    if n < 20:
        return False
    rms = np.sqrt(np.mean(a[: n * v].reshape(n, v) ** 2, axis=1))
    pico = float(np.percentile(rms, 95)) or 1e-6
    return float(np.mean(rms < pico * 0.03)) < 0.08


def modelo_entrenado(nombre):
    """(checkpoint, config) de un modelo afinado con la voz de alguien (seed-vc/runs/<nombre>/)."""
    run = SEED / "runs" / Path(nombre).name
    ck, cfg = run / "ft_model.pth", sorted(run.glob("*.yml"))
    if not ck.exists() or not cfg:
        raise RuntimeError(f"No encuentro el modelo entrenado «{nombre}».")
    return ck, cfg[0]


def convierte(voz, muestra, carpeta, semitonos, pasos, modelo=None):
    """Seed-VC voz cantada. Devuelve la ruta del WAV convertido (44,1 kHz).
    Con `modelo`, usa el afinado con esa voz: se parece mucho más que sin entrenar (0,64 frente a 0,44)."""
    import torch
    out = carpeta / "seed"
    out.mkdir()
    cmd = [sys.executable, "inference.py", "--source", str(voz), "--target", str(muestra), "--output", str(out),
           "--diffusion-steps", str(pasos), "--length-adjust", "1.0", "--inference-cfg-rate", "0.7",
           "--f0-condition", "True", "--auto-f0-adjust", "False", "--semi-tone-shift", str(int(semitonos)),
           "--fp16", "True" if torch.backends.mps.is_available() else "False"]
    if modelo:
        ck, cfg = modelo_entrenado(modelo)
        cmd += ["--checkpoint", str(ck), "--config", str(cfg)]
    p = subprocess.Popen(cmd, cwd=SEED, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    cola = []
    for linea in p.stdout:
        cola = (cola + [linea.rstrip()])[-15:]
    if p.wait() != 0:
        raise RuntimeError("La conversión falló: " + " | ".join(cola[-4:])[-400:])
    wavs = sorted(out.glob("*.wav"))
    if not wavs:
        raise RuntimeError("La conversión no produjo audio.")
    return wavs[-1]


def tramos(texto):
    res = []
    for parte in (texto or "").split(","):
        if "-" in parte:
            a, b = parte.split("-", 1)
            a, b = float(a), float(b)
            if b > a:
                res.append((a, b))
    return sorted(res)


def mezcla(original, nueva, musica, modo, partes, destino_voz, destino_mezcla):
    import numpy as np
    import soundfile as sf
    o, _ = sf.read(str(original), dtype="float32", always_2d=True)
    n, _ = sf.read(str(nueva), dtype="float32", always_2d=True)
    o, n = o.mean(axis=1), n.mean(axis=1)
    largo = max(len(o), len(n))
    o = np.pad(o, (0, largo - len(o)))
    n = np.pad(n, (0, largo - len(n)))
    # Mismo volumen percibido que la voz original.
    ro, rn = float(np.sqrt(np.mean(o ** 2))) or 1e-6, float(np.sqrt(np.mean(n ** 2))) or 1e-6
    n *= min(4.0, ro / rn)
    if modo == "duo":
        voz = 0.62 * n + 0.62 * o
    elif modo == "partes" and partes:
        m = np.zeros(largo, dtype=np.float32)
        for a, b in partes:
            m[int(a * SR): int(b * SR)] = 1.0
        k = int(0.04 * SR)                                   # fundido de 40 ms en cada cambio
        m = np.convolve(m, np.ones(k) / k, mode="same")
        voz = m * n + (1 - m) * o
    else:
        voz = n
    sf.write(str(destino_voz), np.clip(voz, -1, 1), SR, subtype="PCM_16")
    if musica:
        mu, _ = sf.read(str(musica), dtype="float32", always_2d=True)
        if mu.shape[1] == 1:
            mu = np.repeat(mu, 2, axis=1)
        largo = max(largo, len(mu))
        mu = np.pad(mu, ((0, largo - len(mu)), (0, 0)))
        v = np.pad(voz, (0, largo - len(voz)))
        total = mu + v[:, None]
    else:
        total = voz[:, None].repeat(2, axis=1)
    pico = float(np.abs(total).max()) or 1.0
    if pico > 0.98:
        total *= 0.98 / pico
    sf.write(str(destino_mezcla), total, SR, subtype="PCM_16")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--cancion", required=True)
    ap.add_argument("--muestra", required=True)
    ap.add_argument("--salida", required=True)
    ap.add_argument("--musica")
    ap.add_argument("--separar", default="auto", choices=["auto", "si", "no"])
    ap.add_argument("--semitonos", type=int, default=0)
    ap.add_argument("--mezcla", default="solo", choices=["solo", "duo", "partes"])
    ap.add_argument("--tramos", default="")
    ap.add_argument("--pasos", type=int, default=30)
    ap.add_argument("--limpiar-muestra", action="store_true")
    ap.add_argument("--modelo", help="nombre de un modelo entrenado en seed-vc/runs/")
    a = ap.parse_args()
    salida = Path(a.salida)
    salida.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as t:
        t = Path(t)
        avance(3, "Leyendo los audios")
        cancion = t / "cancion.wav"
        a_wav(a.cancion, cancion)
        muestra = t / "muestra.wav"
        a_wav(a.muestra, muestra, canales=1, max_s=60)
        musica = None
        voz = cancion
        if a.musica:
            musica = t / "musica.wav"
            a_wav(a.musica, musica)
        elif a.separar == "si" or (a.separar == "auto" and tiene_musica(cancion)):
            avance(8, "Separando tu voz de la música")
            voz, musica = separa(cancion, t / "sep")
        if a.limpiar_muestra:
            avance(25, "Limpiando la muestra")
            muestra, _ = separa(muestra, t / "sep-muestra")
        # Seed-VC usa hasta ~25 s de referencia: recorta la muestra a 25 s con voz.
        corta = t / "muestra-25.wav"
        ffmpeg("-i", str(muestra), "-af", "silenceremove=start_periods=1:start_threshold=-45dB", "-t", "25",
               "-ac", "1", "-ar", "22050", str(corta))
        avance(30, "Cambiando la voz (esto es lo que más tarda)")
        voz_mono = t / "voz.wav"
        a_wav(voz, voz_mono, canales=1)
        nueva = convierte(voz_mono, corta, t, a.semitonos, a.pasos, a.modelo)
        avance(92, "Mezclando con la música")
        mezcla(voz_mono, nueva, musica, a.mezcla, tramos(a.tramos), salida / "voz.wav", salida / "mezcla.wav")
        if musica:
            shutil.copy(musica, salida / "musica.wav")
    avance(100, "Listo")


if __name__ == "__main__":
    try:
        main()
    except Exception as e:  # noqa: BLE001
        print("ERROR", str(e)[:400], flush=True)
        sys.exit(1)
