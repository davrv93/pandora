"""Pesos extra que pide train.py de Seed-VC (aumentación de timbre con OpenVoice). Reanuda si se corta."""
import os
from pathlib import Path
os.environ["HF_HOME"] = str(Path(__file__).parent / "hf")
os.environ.setdefault("HF_HUB_DISABLE_XET", "1")
from huggingface_hub import hf_hub_download
for repo, f in [("myshell-ai/OpenVoiceV2", "converter/config.json"), ("myshell-ai/OpenVoiceV2", "converter/checkpoint.pth"),
                ("Plachta/Seed-VC", "se_db.pt")]:
    for i in range(20):
        try:
            print("bajando", repo, f, hf_hub_download(repo, f), flush=True); break
        except Exception as e:
            print("reintento", i, repr(e)[:150], flush=True)
print("LISTO", flush=True)
