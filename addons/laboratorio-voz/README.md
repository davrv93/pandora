# Laboratorio de voz (complemento de Pandora)

Texto a voz con Qwen3-TTS corriendo en tu propia Mac, en español e inglés. Tiene tres modos:

| Modo | Modelo | Qué hace |
|---|---|---|
| Describir voz | 1.7B VoiceDesign | Escribes cómo suena la voz («mujer peruana de unos 30 años, voz cálida») y la inventa. |
| Clonar mi voz | 1.7B Base (o 0.6B) | Te grabas o subes un audio o video (mp3, ogg, m4a, wav, mp4…) y habla con tu voz. Del archivo se elige solo el mejor tramo de ~12 s y se transcribe. Nada se guarda. |
| Voces listas | 1.7B o 0.6B CustomVoice | Nueve voces fijas, con un estilo opcional: alegre, serio, susurro… |

## Requisitos

- Mac con chip Apple (M1 o posterior). Usa MLX; por ahora no corre en Windows ni Linux.
- Python 3.10 o posterior.
- Unos 6 GB libres para los modelos.

## Instalar y abrir

```sh
git clone https://github.com/davrv93/pandora.git
cd pandora/addons/laboratorio-voz
./iniciar.sh
```

La primera vez, `iniciar.sh` hace dos cosas:

- crea el entorno `.venv`;
- baja los modelos con `bajar_modelos.py`. Reanuda si se corta.

Después abre http://127.0.0.1:18820.

Si ya tienes JM VideoGen en `~/Downloads/wan-cpu-4gb`, el laboratorio aprovecha lo que ya está instalado:

- su entorno de Python;
- su modelo 1.7B CustomVoice;
- el tokenizador de audio.

Así baja casi 2 GB menos.

## Qué hace el servidor con el texto

Antes de generar, reescribe lo que el modelo suele leer mal:

| Escrito | Se dice |
|---|---|
| jmd-learn.online | jota eme de guion learn punto online |
| ventas@tienda.pe | ventas arroba tienda punto pe |
| S/ 25,50 | 25 soles con 50 |
| 8:30 a. m. | 8 y media de la mañana |
| 35 %, 18 °C | 35 por ciento, 18 grados |
| Sr., Dra., Av., dpto. | señor, doctora, avenida, departamento |

Además:

- La temperatura va en 0,6 en vez del 0,9 de fábrica: lee bien más seguido.
- Los silencios de más de 0,6 s se acortan.
- Si un audio sale arrastrado, se genera otra vez y se queda la mejor toma.

Genera una voz a la vez y deja hasta 4 pedidos en espera. Al quinto responde 429.

## API

- `GET /api/estado`: qué modelos hay, el avance de las descargas y la lista de voces.
- `POST /api/referencia`: recibe `{"audio": "<archivo en base64>", "idioma": "es"}` (y opcional `inicio`/`fin` en segundos) y devuelve el tramo listo para clonar (`referencia`), su transcripción (`texto`), `inicio`, `fin`, `total` y `picos` para dibujar la onda. Acepta cualquier formato que lea ffmpeg, hasta ~45 MB.
- `POST /api/generar`: recibe JSON y devuelve `audio/wav`. Las cabeceras `X-Duracion`, `X-Tiempo` y `X-Carga` traen la duración del audio, el tiempo que tardó y el tiempo de espera.

```json
{"modo": "describir", "idioma": "es", "texto": "Hola.", "descripcion": "Voz grave de locutor"}
{"modo": "voces", "idioma": "en", "texto": "Hi.", "voz": "ryan", "estilo": "Cheerful"}
{"modo": "clonar", "idioma": "es", "texto": "Hola.", "referencia": "<WAV en base64>", "referencia_texto": "lo que dice la grabación"}
```

Por CORS solo responde a `localhost` y a `https://jmd-learn.online`.

## Banco de pruebas

`pruebas/conversaciones/` tiene 300 diálogos (245 en español y 55 en inglés) con discusiones, risa, tristeza, susurros, noticieros, narración deportiva, compras con precios, trabalenguas y poesía. El formato está en `pruebas/ESQUEMA.md`.

```sh
python pruebas/correr.py --modo voces --max 20     # una muestra
open pruebas/resultados/voces/informe.html
```

Cada turno se transcribe con whisper.cpp (`whisper-cli` y `ggml-small.bin`) y se puntúa qué tan entendible quedó. Las risas escritas no cuentan, porque Whisper no las transcribe.
