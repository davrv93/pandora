"""Baja los modelos del laboratorio a $LAB_DATOS/modelos (por defecto, ./modelos). Reanuda si se corta.

Motor «mlx» (Mac con chip Apple, 8 bits):
  1.7B-VoiceDesign   «Describir voz»   ~2,4 GB
  0.6B-Base          «Clonar mi voz»   ~1,3 GB   (--clon-1.7B: el 1.7B Base, ~2,4 GB, clona mejor)
  0.6B-CustomVoice   «Voces listas»    ~1,3 GB   (se salta si ya tienes el de JM VideoGen)
Motor «torch» (Windows, Linux, Mac Intel; modelos oficiales de Qwen):
  torch-0.6B-CustomVoice  «Voces listas»   ~1,8 GB
  torch-0.6B-Base         «Clonar mi voz»  ~1,8 GB
  torch-1.7B-VoiceDesign  «Describir voz»  ~3,8 GB   (va al final: en CPU es lento)
Los dos bajan además faster-whisper base (~140 MB) para escribir solo el texto de un audio subido.

El tokenizador de audio (~0,7 GB) es el mismo archivo en todos los modelos de un motor: se baja una vez
y los demás lo comparten con un enlace duro (o una copia, si el disco no admite enlaces).

Uso:  python bajar_modelos.py [--motor mlx|torch] [--clon-1.7B]
Imprime líneas «AVANCE <0-100> <texto>» para quien lo llame (la app de escritorio).
"""
import os
import platform
import shutil
import sys
from pathlib import Path

os.environ.setdefault("HF_HUB_DISABLE_XET", "1")   # con xet la descarga se quedaba trabada
os.environ.pop("HF_HUB_OFFLINE", None)
from huggingface_hub import snapshot_download  # noqa: E402

DATOS = Path(os.environ.get("LAB_DATOS") or Path(__file__).parent) / "modelos"
TOK = "speech_tokenizer/model.safetensors"
JMV = Path.home() / "Downloads/wan-cpu-4gb/voz/modelos/mlx-1.7B"


def motor():
    if "--motor" in sys.argv:
        return sys.argv[sys.argv.index("--motor") + 1]
    m = (os.environ.get("LAB_MOTOR") or "auto").lower()
    if m in ("mlx", "torch"):
        return m
    return "mlx" if sys.platform == "darwin" and platform.machine() == "arm64" else "torch"


def avance(p, texto):
    print(f"AVANCE {int(p)} {texto}", flush=True)


MOTOR = motor()
if MOTOR == "mlx":
    MODELOS = [("1.7B-VoiceDesign", "mlx-community/Qwen3-TTS-12Hz-1.7B-VoiceDesign-8bit", 2390),
               ("0.6B-Base", "mlx-community/Qwen3-TTS-12Hz-0.6B-Base-8bit", 1305)]
    if "--clon-1.7B" in sys.argv:
        MODELOS = [("1.7B-Base", "mlx-community/Qwen3-TTS-12Hz-1.7B-Base-8bit", 2417)]
    elif not (JMV / "config.json").exists():
        MODELOS.append(("0.6B-CustomVoice", "mlx-community/Qwen3-TTS-12Hz-0.6B-CustomVoice-8bit", 1310))
    compartido = JMV / TOK if (JMV / TOK).exists() else None
else:
    MODELOS = [("torch-0.6B-CustomVoice", "Qwen/Qwen3-TTS-12Hz-0.6B-CustomVoice", 1812),
               ("torch-0.6B-Base", "Qwen/Qwen3-TTS-12Hz-0.6B-Base", 1829),
               ("torch-1.7B-VoiceDesign", "Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign", 3833)]
    compartido = None
if "--solo" in sys.argv:            # p. ej. --solo voces (pruebas en CI)
    clave = {"voces": "CustomVoice", "clonar": "Base", "describir": "VoiceDesign"}[sys.argv[sys.argv.index("--solo") + 1]]
    MODELOS = [m for m in MODELOS if clave in m[0]]

PESOS = [("whisper-base", "Systran/faster-whisper-base", 145)] + MODELOS
total = sum(mb for *_, mb in PESOS) + (0 if compartido else 682)
hecho = 0
for nombre, repo, mb in PESOS:
    destino = DATOS / nombre
    avance(hecho / total * 100, f"Bajando {nombre}")
    ignorar = [TOK] if compartido and nombre != "whisper-base" else None
    for intento in range(20):
        try:
            snapshot_download(repo, local_dir=destino, ignore_patterns=ignorar)
            break
        except Exception as e:  # noqa: BLE001
            print("reintento", intento + 1, repr(e)[:200], flush=True)
    else:
        print("ERROR no pude bajar", repo, flush=True)
        sys.exit(1)
    if nombre != "whisper-base":
        if compartido and not (destino / TOK).exists():
            (destino / TOK).parent.mkdir(parents=True, exist_ok=True)
            try:
                os.link(compartido, destino / TOK)
            except OSError:
                shutil.copy2(compartido, destino / TOK)
        compartido = compartido or (destino / TOK)
    hecho += mb + (682 if nombre != "whisper-base" and not ignorar else 0)   # el primero trae el tokenizador
    avance(min(99, hecho / total * 100), f"Listo {nombre}")
avance(100, "Modelos listos")
