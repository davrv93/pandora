#!/bin/sh
# Instala el modo Cantar (Seed-VC voz cantada + Demucs) en cantar/. ~2,5 GB de pesos + ~1 GB de entorno.
# Requiere uv (https://docs.astral.sh/uv/). Reanuda si se corta.
set -e
cd "$(dirname "$0")"
[ -d seed-vc/.git ] || git clone --depth 1 https://github.com/Plachtaa/seed-vc.git seed-vc
[ -x .venv/bin/python ] || uv venv -q -p 3.11 .venv
uv pip install -q -p .venv/bin/python torch==2.5.1 torchaudio==2.5.1 numpy==1.26.4 scipy==1.13.1 librosa==0.10.2 \
  munch==4.0.0 einops==0.8.0 transformers==4.46.3 "huggingface-hub>=0.28.1,<1" soundfile pyyaml \
  descript-audio-codec==1.0.0 demucs==4.0.1
.venv/bin/python bajar.py
# Seed-VC busca sus pesos en ./checkpoints y ./checkpoints/hf_cache: los dos apuntan a hf/hub.
ln -sfn ../hf/hub seed-vc/checkpoints
ln -sfn . hf/hub/hf_cache
.venv/bin/python parchar_seed_vc.py
echo "Modo Cantar listo."
