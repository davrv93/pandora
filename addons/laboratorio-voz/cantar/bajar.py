"""Baja los pesos del modo Cantar (Seed-VC voz cantada + Demucs) a cantar/hf/hub. Reanuda si se corta."""
import os
from pathlib import Path

AQUI = Path(__file__).parent
os.environ.setdefault("HF_HUB_DISABLE_XET", "1")
os.environ["HF_HOME"] = str(AQUI / "hf")
from huggingface_hub import hf_hub_download  # noqa: E402

ARCHIVOS = [
    ("Plachta/Seed-VC", "config_dit_mel_seed_uvit_whisper_base_f0_44k.yml"),
    ("funasr/campplus", "campplus_cn_common.bin"),
    ("nvidia/bigvgan_v2_44khz_128band_512x", "config.json"),
    ("openai/whisper-small", "config.json"),
    ("openai/whisper-small", "preprocessor_config.json"),
    ("lj1995/VoiceConversionWebUI", "rmvpe.pt"),
    ("nvidia/bigvgan_v2_44khz_128band_512x", "bigvgan_generator.pt"),
    ("Plachta/Seed-VC", "DiT_seed_v2_uvit_whisper_base_f0_44k_bigvgan_pruned_ft_ema_v2.pth"),
    ("openai/whisper-small", "model.safetensors"),
]
for repo, nombre in ARCHIVOS:
    for intento in range(30):
        try:
            print("bajando", repo, nombre, flush=True)
            hf_hub_download(repo, nombre)
            break
        except Exception as e:  # noqa: BLE001
            print("reintento", intento, repr(e)[:200], flush=True)
print("LISTO", flush=True)
