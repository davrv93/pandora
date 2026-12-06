"""Baja los modelos Qwen3-TTS (MLX, 8 bits) a modelos/.

  1.7B-VoiceDesign   «Describir voz»   ~2,4 GB
  0.6B-Base          «Clonar mi voz»   ~1,3 GB
  0.6B-CustomVoice   «Voces listas»    ~1,3 GB  (se salta si ya tienes el 1.7B CustomVoice de JM VideoGen)

El tokenizador de audio (~0,7 GB) es el mismo archivo en todos: se baja una vez y los demás
lo comparten con un enlace duro. Si JM VideoGen ya lo tiene, no se baja nunca.
Reanuda si se corta. Uso:  python bajar_modelos.py
"""
import os
from pathlib import Path

os.environ.setdefault("HF_HUB_DISABLE_XET", "1")   # con xet la descarga se quedaba trabada
from huggingface_hub import snapshot_download  # noqa: E402

AQUI = Path(__file__).parent / "modelos"
TOK = "speech_tokenizer/model.safetensors"
JMV = Path.home() / "Downloads/wan-cpu-4gb/voz/modelos/mlx-1.7B"

MODELOS = [
    ("1.7B-VoiceDesign", "mlx-community/Qwen3-TTS-12Hz-1.7B-VoiceDesign-8bit"),
    ("0.6B-Base", "mlx-community/Qwen3-TTS-12Hz-0.6B-Base-8bit"),
]
import sys  # noqa: E402
if "--clon-1.7B" in sys.argv:   # clona mejor el timbre; ~2,4 GB más
    MODELOS = [("1.7B-Base", "mlx-community/Qwen3-TTS-12Hz-1.7B-Base-8bit")]
if not (JMV / "config.json").exists():
    MODELOS.append(("0.6B-CustomVoice", "mlx-community/Qwen3-TTS-12Hz-0.6B-CustomVoice-8bit"))

compartido = JMV / TOK if (JMV / TOK).exists() else None
for nombre, repo in MODELOS:
    destino = AQUI / nombre
    print("bajando", repo, flush=True)
    snapshot_download(repo, local_dir=destino, ignore_patterns=[TOK] if compartido else None)
    if compartido and not (destino / TOK).exists():
        (destino / TOK).parent.mkdir(parents=True, exist_ok=True)
        os.link(compartido, destino / TOK)
        print("  tokenizador compartido", flush=True)
    compartido = compartido or (destino / TOK)
print("listo", flush=True)
