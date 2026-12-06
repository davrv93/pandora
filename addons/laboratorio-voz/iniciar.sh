#!/bin/sh
# Laboratorio de voz de Pandora · http://127.0.0.1:18820
# Usa el entorno de JM VideoGen si existe; si no, crea .venv aquí la primera vez.
# Si el servidor se cae (o se reinicia con pkill -f servidor.py), vuelve a levantarse solo.
cd "$(dirname "$0")"
PY="$HOME/Downloads/wan-cpu-4gb/voz/.venv/bin/python"
if [ ! -x "$PY" ]; then
  PY=".venv/bin/python"
  if [ ! -x "$PY" ]; then
    echo "Creando entorno (.venv) e instalando dependencias…"
    python3 -m venv .venv && .venv/bin/pip install -q -r requirements.txt || exit 1
  fi
fi
[ -f modelos/1.7B-VoiceDesign/config.json ] || "$PY" bajar_modelos.py || exit 1
while true; do
  "$PY" servidor.py
  echo "servidor terminó con código $? · $(date '+%H:%M:%S') · reinicio en 2 s" >&2
  sleep 2
done
