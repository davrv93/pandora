# Pandora API (stdlib + ffmpeg + Pillow). Contexto de build: esta carpeta (api/).
#   docker build -t pandora:1 api/
#   docker run -d --name pandora --restart unless-stopped --network host --memory 900m --memory-swap 900m --cpus 1.2 --cpu-shares 256 \
#     -e PANDORA_CUPO_DIARIO=10 -v /home/ubuntu/pandora-datos:/datos pandora:1
# (--network host: el LMS y Paisajes estan publicados solo en 127.0.0.1 del servidor; asi se alcanzan sin tocar nada)
FROM python:3.12-slim-bookworm
RUN apt-get update -qq && apt-get install -y -qq --no-install-recommends ffmpeg apertium apertium-eng-spa \
    && rm -rf /var/lib/apt/lists/*
COPY requirements.txt /app/requirements.txt
RUN pip install --no-cache-dir -r /app/requirements.txt
RUN useradd -u 10002 -m pandora && mkdir /datos && chown pandora /datos
WORKDIR /app
COPY pandora ./pandora
COPY fuentes ./fuentes
COPY stickers ./stickers
COPY musica ./musica
ENV PANDORA_HOST=127.0.0.1 PANDORA_PUERTO=18810 PANDORA_DATOS=/datos PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1 \
    PANDORA_FFMPEG_HILOS=2 OMP_NUM_THREADS=1
USER pandora
EXPOSE 18810
HEALTHCHECK --interval=30s --timeout=5s --retries=3 CMD python -c "import urllib.request as u,os;u.urlopen('http://127.0.0.1:%s/pandora/api/salud'%os.environ.get('PANDORA_PUERTO','18810'),timeout=4)"
CMD ["python", "-m", "pandora"]
