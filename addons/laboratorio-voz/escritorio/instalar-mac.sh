#!/bin/sh
# Instala el Laboratorio de voz en una Mac con chip Apple, sin el aviso de «app sin firmar»
# (lo que baja curl no queda marcado en cuarentena).
#
# Uso:
#   curl -fsSL https://raw.githubusercontent.com/davrv93/pandora/main/addons/laboratorio-voz/escritorio/instalar-mac.sh | sh
# Una versión concreta:
#   curl -fsSL …/instalar-mac.sh | VERSION=voz-v1.0.0 sh
set -eu

REPO="davrv93/pandora"
NOMBRE="Laboratorio de voz.app"

if [ "$(uname -s)" != "Darwin" ]; then
  echo "Este instalador es solo para macOS."; exit 1
fi
if [ "$(uname -m)" != "arm64" ]; then
  echo "Esta versión necesita una Mac con chip Apple (M1 o posterior)."; exit 1
fi

if [ -n "${VERSION:-}" ]; then
  URL="https://github.com/$REPO/releases/download/$VERSION/laboratorio-voz-${VERSION#voz-v}-mac-arm64.zip"
else
  echo "Buscando la última versión…"
  URL=$(curl -fsSL "https://api.github.com/repos/$REPO/releases?per_page=50" 2>/dev/null \
    | grep -o '"browser_download_url": *"[^"]*/voz-v[^"]*-mac-arm64\.zip"' \
    | head -n 1 | sed 's/.*"\(https[^"]*\)"$/\1/' || true)
  if [ -z "$URL" ]; then
    echo "No se pudo consultar la última versión (GitHub limita las consultas por red)."
    echo "Vuelve a intentarlo en unos minutos, o indica la versión, por ejemplo:"
    echo "  curl -fsSL https://raw.githubusercontent.com/$REPO/main/addons/laboratorio-voz/escritorio/instalar-mac.sh | VERSION=voz-v1.0.0 sh"
    exit 1
  fi
fi

# /Applications si se puede escribir; si no, la carpeta Aplicaciones del usuario.
DESTINO="/Applications"
if [ ! -w "$DESTINO" ]; then
  DESTINO="$HOME/Applications"
  mkdir -p "$DESTINO"
fi

TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT

echo "Bajando $(basename "$URL")…"
curl -fL --progress-bar -o "$TMP/app.zip" "$URL"

echo "Instalando en $DESTINO…"
ditto -x -k "$TMP/app.zip" "$TMP/x"
if [ ! -d "$TMP/x/$NOMBRE" ]; then
  echo "El archivo bajado no contiene «$NOMBRE»."; exit 1
fi
osascript -e 'quit app "Laboratorio de voz"' >/dev/null 2>&1 || true
sleep 1
rm -rf "$DESTINO/$NOMBRE"
ditto "$TMP/x/$NOMBRE" "$DESTINO/$NOMBRE"
xattr -dr com.apple.quarantine "$DESTINO/$NOMBRE" 2>/dev/null || true

echo "Listo. Abriendo el Laboratorio de voz…"
open "$DESTINO/$NOMBRE"
