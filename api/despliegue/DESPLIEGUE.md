# Desplegar Pandora API (guía corta, nada de esto se ha ejecutado)

Solo con la confirmación explícita del usuario (plan E10-A1). Servidor: EC2 3.151.56.55, 2 vCPU, 7,7 GB compartidos con el LMS y `paisajes`.

## Qué se despliega
1. **API**: `api/` (Dockerfile) -> contenedor `pandora` en `127.0.0.1:18810`.
2. **Front**: `web/dist` (ya compilado) -> `/var/www/pandora`.
3. **nginx**: `api/despliegue/pandora.conf` -> `/etc/nginx/snippets/pandora.conf` + `include` en `sites-enabled/jmd-learn`.

## Pasos
```bash
# En la Mac
rsync -a --exclude .venv --exclude datos --exclude pruebas api/ ubuntu@3.151.56.55:~/pandora-src/        # llave curdilmer.pem
rsync -a web/dist/ ubuntu@3.151.56.55:/var/www/pandora/ (vía ~/pandora-web y sudo rsync)

# En el servidor
cd ~/pandora-src && sudo docker build -t pandora:1 .
mkdir -p ~/pandora-datos && sudo chown 10002 ~/pandora-datos
sudo docker run -d --name pandora --restart unless-stopped --network host \
  --memory 900m --memory-swap 900m --cpus 1.2 --cpu-shares 256 \
  -e PANDORA_CUPO_DIARIO=10 -v /home/ubuntu/pandora-datos:/datos pandora:1
curl -s http://127.0.0.1:18810/pandora/api/salud            # {"ok":true,...,"motores":{"paisaje":true,...}}
# nginx: respaldo, snippet, include, `sudo nginx -t`, `sudo systemctl reload nginx`
```
Redeploy: rsync, `docker build`, `docker rm -f pandora`, el mismo `docker run`.

## Variables (todas opcionales)
| Variable | Defecto | Para qué |
|---|---|---|
| `PANDORA_PUERTO` / `PANDORA_HOST` | 18810 / 127.0.0.1 | dónde escucha |
| `PANDORA_LMS_URL` | http://127.0.0.1:8080 | el LMS (`GET /api/v1/me` con la cookie `lms_session`; cache de 60 s) |
| `PANDORA_PAISAJES_URL` | http://127.0.0.1:18803 | contenedor Paisajes |
| `PANDORA_PAISAJES_DUR` | 2 | segundos del clip de Paisajes (2 o 4; 4 tarda el doble) |
| `PANDORA_CUPO_DIARIO` | 10 | creaciones (video/imagen/animar) por persona y día, hora de Lima; voz y render no gastan |
| `PANDORA_DATOS` | api/datos | SQLite + archivos (se borran a las 24 h; limpieza cada 10 min) |
| `PANDORA_MAX_FILA`, `PANDORA_MAX_USUARIO_PESADA` | 10, 2 | fila pesada total y por persona (503 `ocupado` si se llena) |
| `PANDORA_FFMPEG_HILOS` | 2 | `-threads` de ffmpeg |
| `PANDORA_MUSICA` | api/musica | pistas del servidor (`<pista_id>.mp3`...) |
| `PANDORA_ORIGENES` | vacío | orígenes extra permitidos en POST (por defecto solo el mismo Host) |
| `PANDORA_CURSO` | vacío | ruta del curso (qué abre cada clase). Vacío: `<datos>/curso.json` o la de fábrica; `abierta`: sin curso, todo abierto. Abrir una clase: `sudo docker exec pandora python -m pandora.curso abrir N` (ver `docs/CONTRATO_API.md`, «Ruta del curso») |
| `PANDORA_SIN_LMS=1`, `PANDORA_MOTOR_SIMULADO=1` | apagado | **solo pruebas locales**; nunca en producción |

## Comprobaciones antes de abrir
- Que el LMS esté publicado en `127.0.0.1:8080` del servidor (se asumió por `LMS_ADDR :8080` del código; si la imagen publica otro puerto, `PANDORA_LMS_URL`). Con `--network host` el contenedor ve los puertos de `127.0.0.1`.
- `curl -s -b 'lms_session=<cookie>' http://127.0.0.1:18810/pandora/api/yo` devuelve el usuario del LMS.
- Memoria: el render de 10 s a 1080x1920 pico ~510 MB de ffmpeg en la Mac; el límite de 900 MB deja margen. Con Paisajes generando (2,4 GiB) y el LMS, vigilar `free -m` y la swap: los dos trabajos pesados (Paisajes y animar/render de Pandora) pueden coincidir, porque Pandora no coordina con la fila interna de Paisajes.
- Apertium: `docker exec pandora apertium spa-eng <<< "montañas al amanecer"` debe traducir. Si no, la API deja el texto en español y Paisajes puede rechazar palabras que no conoce.
- Música: copiar pistas con licencia a `api/musica/` (E7-A3). Sin pistas, `musica` en un proyecto da 400.
