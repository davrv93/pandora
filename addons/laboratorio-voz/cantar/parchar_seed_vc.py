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

# 3. train.py: el remuestreo de torchaudio también revienta en MPS; se hace en CPU.
t = Path(__file__).parent / "seed-vc" / "train.py"
s = t.read_text()
marca = "# parche-mps-resample"
if marca not in s:
    s = s.replace("import torchaudio\n", "import torchaudio\n" + marca + """
_resample_orig = torchaudio.functional.resample
def _resample_cpu(w, *a, **k):
    if w.device.type == "mps":
        return _resample_orig(w.cpu(), *a, **k).to(w.device)
    return _resample_orig(w, *a, **k)
torchaudio.functional.resample = _resample_cpu
""", 1)
    t.write_text(s)

# 4. train.py: el conversor de timbre de OpenVoice (aumentación) tampoco corre en MPS: va en CPU.
s = t.read_text()
a = "self.tone_color_converter = ToneColorConverter(config_converter, device=device)"
if a in s:
    s = s.replace(a, "self.tone_color_converter = ToneColorConverter(config_converter, device='cpu' if str(device).startswith('mps') else device)")
a = """        se_batch = self.tone_color_converter.extract_se(waves_22k, wave_lengths_22k)

        ref_se_idx = torch.randint(0, len(self.se_db), (B,))
        ref_se = self.se_db[ref_se_idx].to(self.device)

        # convert
        converted_waves_22k = self.tone_color_converter.convert(
            waves_22k, wave_lengths_22k, se_batch, ref_se
        ).squeeze(1)
"""
b = """        _dv = self.tone_color_converter.device
        se_batch = self.tone_color_converter.extract_se(waves_22k.to(_dv), wave_lengths_22k.to(_dv))

        ref_se_idx = torch.randint(0, len(self.se_db), (B,))
        ref_se = self.se_db[ref_se_idx].to(_dv)

        # convert
        converted_waves_22k = self.tone_color_converter.convert(
            waves_22k.to(_dv), wave_lengths_22k.to(_dv), se_batch, ref_se
        ).squeeze(1).to(self.device)
"""
if a in s:
    s = s.replace(a, b)
t.write_text(s)

# 5. rmvpe.py: F0 por lotes también llega en float64.
r = Path(__file__).parent / "seed-vc" / "modules" / "rmvpe.py"
s = r.read_text()
s = s.replace("f0s = torch.from_numpy(f0s).to(self.device)", "f0s = torch.from_numpy(f0s).float().to(self.device)")
r.write_text(s)

# 6. train.py: el retroceso (backward) falla en MPS con torch 2.5; SEEDVC_DEVICE=cpu fuerza la CPU.
s = t.read_text()
a = "    main(args)\n"
if "SEEDVC_DEVICE" not in s and a in s:
    s = s.replace(a, "    if os.environ.get('SEEDVC_DEVICE'):\n        args.device = os.environ['SEEDVC_DEVICE']\n" + a)
    t.write_text(s)
print("parches aplicados")
