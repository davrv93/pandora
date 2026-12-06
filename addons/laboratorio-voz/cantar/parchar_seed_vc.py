"""Parches de Seed-VC para que corra en Mac (MPS). Idempotente: se puede correr varias veces.

1. F0 llega en float64 y MPS no lo admite: se pasa a float32.
2. BigVGAN usa una convolución con más de 65 536 canales que MPS no soporta: el vocoder corre en CPU.
"""
from pathlib import Path

f = Path(__file__).parent / "seed-vc" / "inference.py"
s = f.read_text()
s = s.replace("torch.from_numpy(F0_ori).to(device)", "torch.from_numpy(F0_ori).float().to(device)")
s = s.replace("torch.from_numpy(F0_alt).to(device)", "torch.from_numpy(F0_alt).float().to(device)")
viejo = "        bigvgan_model = bigvgan_model.eval().to(device)\n        vocoder_fn = bigvgan_model\n"
nuevo = ("        if str(device).startswith('mps'):  # parche: MPS no soporta su convolución gigante\n"
         "            bigvgan_model = bigvgan_model.eval().to('cpu')\n"
         "            vocoder_fn = lambda x: bigvgan_model(x.to('cpu')).to(device)\n"
         "        else:\n"
         "            bigvgan_model = bigvgan_model.eval().to(device)\n"
         "            vocoder_fn = bigvgan_model\n")
if viejo in s:
    s = s.replace(viejo, nuevo)
f.write_text(s)
print("parches aplicados")
