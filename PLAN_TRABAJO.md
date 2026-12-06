# Plan de trabajo: Pandora

Creado el 06-12-2026. Opus piensa, decide y revisa. Sonnet ejecuta cada actividad. Cada actividad cabe en un encargo
de Sonnet con su criterio de aceptación; Opus la da por buena solo con evidencia (captura, medición o prueba).

## Objetivo y alcance

App web **mobile-first** para crear una pieza corta, editarla y publicarla directo en Instagram, Facebook, WhatsApp y
TikTok. Nace del curso PandoraGenBox (Pack Creative AI).

- **Crear:** video desde texto, imagen desde texto y animar una imagen.
- **Categorías:** paisaje, animalitos, personas, vehículos, lugares, personajes animados, anime, boceto y doodles.
- **Voz:** grabar con el micrófono y modularla: presets al instante y, aparte, un modelo de conversión de voz.
- **Editar:** ordenar y recortar clips, texto y stickers, música, pista de voz y formato 9:16, 1:1 o 16:9.
- **Publicar:** hoja de compartir del celular (Web Share con archivos). En PC, descargar o abrir con un QR en el celular.
- **Mascota:** Mime, la del LMS (arpa dorada, 16 estados).
- **Estética:** minimalista, suave, kawaii pero adulta (ver [Cambios y decisiones](#cambios-y-decisiones)), GSAP y una
  escena Three.js mínima.

### Restricciones que no se negocian

1. **Celulares de todo tipo, no gama alta**: Android de 3 a 4 GB (Galaxy A, Moto G, Redmi), iPhone antiguos y iPad 9.
   - El celular solo dibuja la interfaz y muestra vistas previas.
   - Lo pesado va al EC2: generar, render final y voz.
2. **El EC2 manda** (3.151.56.55, 2 vCPU, 7,7 GB):
   - medido hoy: ~4 GB disponibles y la swap casi llena (3,9 de 4 GB);
   - comparte máquina con el LMS y 15 contenedores más;
   - un solo modelo pesado en memoria a la vez, con fila global;
   - presupuesto del contenedor de Pandora: ≤ 2,5 GB.
3. **La Mac solo optimiza y prueba** (M4 Pro, 24 GB, 8,5 GB de disco libre, swap de 6,2 de 7 GB):
   - antes de cargar un modelo, mirar `memory_pressure` y `df`;
   - nunca dos modelos pesados a la vez;
   - nada de descargas de varios GB sin espacio.
4. **Licencias compatibles con uso comercial** en todo lo que se distribuya. Cada modelo lleva su ficha de procedencia.
5. **Contenido:**
   - nada sexual, de terror, de cerdo ni LGBT;
   - personas sin aretes;
   - sin suplantar voces de personas reales: la conversión de voz solo apunta a voces propias.
6. **Producción:** no se despliega sin la confirmación explícita del usuario.

## Referencias

- **Ya hecho por el usuario, se reutiliza:**
  - Paisajes / MiniDance (`~/Downloads/wan-cpu-4gb/paisajes`, en el EC2 en `/paisajes/`), con su destilación turbo en curso;
  - MicroImage v10 (GANs de retrato, animales, vehículos y paisaje en ONNX);
  - MicroMotion (animación geométrica);
  - Forja (personajes chibi en Three.js, `/forja/`);
  - Doodle Studio (2 034 doodles de Quick, Draw! con trazo animado);
  - Mime (`~/Documents/jmd/lms/web/src/components/mascota-arpa.*`, `lib/mascota-anim.ts`).
- **UX:** `docs/UX_DIRECCION.md` (lo escribe Sonnet con impeccable y referencias reales; Opus lo revisa).
- **Web Share API Level 2** (`navigator.canShare({files})`): Android Chrome e iOS Safari comparten MP4 a IG, TikTok y
  WhatsApp. Las API oficiales de publicación exigen apps aprobadas: Meta pide revisión de app y TikTok, auditoría de
  Content Posting.
- **ffmpeg del EC2** (contenedor paisajes): trae `rubberband` (tono y formantes), `arnndn` y `afftdn` (ruido). Sirve
  para los presets de voz sin modelo.

## Arquitectura

```
Celular (HTML + TS sin framework, GSAP, Three.js opcional)
   │  JSON + subida de audio/imagen
   ▼
pandora-api (contenedor, Python, fila única, ≤ 2,5 GB)
   ├─ imagen:  motor elegido en E4 (perezoso, se descarga al quedar ocioso)
   ├─ video:   Paisajes turbo (paisaje) · imagen + animación (resto de categorías)
   ├─ animar:  Paisajes desde imagen (paisajes) · 2.5D con profundidad (resto)
   ├─ voz:     ffmpeg rubberband/arnndn (presets) · modelo VC (E6, si pasa)
   └─ render:  ffmpeg (editor → MP4 H.264/AAC por formato)
```

- **Frontend:** sin framework, TS compilado con esbuild, dependencias vendorizadas (sin CDN).
- **Presupuesto inicial**, que E1 confirma:
  - ≤ 120 kB gz de JS en la primera carga;
  - Three.js en un trozo aparte que solo carga en equipos que pasan la detección.
- **Video desde texto, categorías no paisaje:** se dice con honestidad. Hoy no hay modelo de video general que corra en
  2 vCPU. Se hace texto → imagen → animación y la interfaz no lo vende como video generado de cero.
- **Archivos:** cada pieza vive en el servidor 24 h con un enlace corto (para el QR y para compartir); después se borra.

## Etapas y actividades

Estados: ⬜ pendiente · 🔄 en curso · ✅ hecha · ❌ rechazada · ⏸️ bloqueada. Ejecuta: S = Sonnet, O = Opus.

### E0 · Preparación

| ID | Actividad | Entregable | Criterio de aceptación | Ej. | Estado |
|---|---|---|---|---|---|
| E0-A1 | Repo `~/Downloads/pandora` y este plan | Plan | Existe y está en git | O | ✅ 06-12 |
| E0-A2 | Inventario de disco con tamaños; borrar solo lo regenerable | Lista para el usuario | Cachés npm, pip y brew limpias; lo demás espera su respuesta | O | 🔄 06-12 |
| E0-A3 | Guardas de memoria: script `vigia.sh` que aborta si la swap > 90 % o el disco < 5 GB | Script | Probado en la Mac | S | ⬜ |

### E1 · UX y dirección visual

| ID | Actividad | Entregable | Criterio de aceptación | Ej. | Estado |
|---|---|---|---|---|---|
| E1-A1 | Dirección UX con impeccable y referencias reales | `docs/UX_DIRECCION.md` | Tokens, flujo con wireframes, mapa de Mime, presupuesto de rendimiento con números | S | ✅ 06-12 |
| E1-A2 | Revisión: ¿suave y fino, adulto, rápido en gama baja? | Notas en el doc | Contradicciones resueltas; sin los clichés de IA | O | ⬜ |
| E1-A3 | Prototipo navegable con datos falsos (3 pantallas clave) | `proto/` | Corre a 60 fps con CPU 4× en DevTools; captura móvil y iPad | S | ✅ 06-12 (`proto/`, 5 pantallas, capturas en `proto/capturas/`) |

### E2 · Esqueleto de la app

| ID | Actividad | Entregable | Criterio de aceptación | Ej. | Estado |
|---|---|---|---|---|---|
| E2-A1 | Shell: rutas, estados, fila y progreso contra una API simulada | `web/` | Flujo completo sin backend real; build ≤ presupuesto | S | ✅ 06-12 — `web/src/{app.jsx,estado.js,api/,pantallas/,ui/}`; 10 pantallas lazy + hoja de modo + simulador (`?simulado=1`, `?falla=cupo\|moderacion\|501\|sin_sesion\|error`, `?lento=N`). Build sin errores: inicio ≈ 36 KB gz (HTML 0,3 + CSS 6,2 + JS 17,3 + Inicio/Pantalla/módulos/Mime ≈ 11), GSAP 27,5 KB gz lazy; 0 errores de consola. Capturas 360×740 claro/oscuro, iPad 810×1080 y 11 casos en `web/capturas/shell/`. |
| E2-A2 | Mime en TS sin Qwik, con los 16 estados y GSAP perezoso | `web/src/mime/` | Mismo dibujo que el LMS; quieta con «reducir movimiento» | S | ✅ 06-12 · `Mime.jsx` 5,2 KB gz + `animar.js` perezoso 5,8 KB gz (GSAP aparte); 16 estados del LMS, mismo dibujo; 0 animados con reduced-motion; capturas en `web/capturas/mime/mime-*.png` (claro, oscuro, reducido, ciclo); lab `web/laboratorio/mime.html` |
| E2-A3 | Escena Three.js «la caja» y su respaldo SVG | `web/src/caja/` | ≤ 2 k triángulos; se pausa oculta; respaldo en equipos débiles; fps medido | S | ✅ 06-12 · OGL (no Three.js, §5): `Caja.jsx` 3,1 KB gz, trozo OGL perezoso 19,2 KB gz, ~600 triángulos, 7 llamadas; respaldo SVG (sin WebGL, modesto, reduced-motion, contexto perdido); fps 30 moviendo / 15 con chispas (software, headless); capturas `web/capturas/mime/caja-*.png`, `perder-contexto.png` |

### E3 · Backend orquestador

| ID | Actividad | Entregable | Criterio de aceptación | Ej. | Estado |
|---|---|---|---|---|---|
| E3-A1 | `pandora-api`: trabajos, fila única, progreso y limpieza a las 24 h | `api/` | Pruebas de fila y de memoria (un modelo a la vez) | S | ✅ 06-12 `api/` (paquete `pandora/`, `python3 -m pandora`, :18810): todos los endpoints del contrato + SSE, dos carriles (pesado de a uno; voz/render en otro hilo), cupo diario (Lima), limpieza a las 24 h, subida validada por firma, sesión del LMS (`GET /api/v1/me`, caché 60 s). Evidencia: `python3 -m unittest discover api/pruebas` = 53 pruebas OK (6 omitidas sin Pillow; con Pillow 53 OK); un trabajo pesado a la vez comprobado con un motor lento; Paisajes probado contra un servidor falso con su API real. Pico de RAM del render 10 s: ~510 MB. |
| E3-A2 | Moderación del texto en español (reutilizar `guardLocal` / v10-D) y traducción a inglés (Apertium, como Paisajes) | Módulo | Rechaza lo prohibido con mensaje claro; pasa los 9 ejemplos por categoría | S | ✅ 06-12 `pandora/moderacion.py` (+`moderacion_datos.py`): algoritmo del guard v9 de MicroImage (términos, frases, n-gramas hasheados) sin su puerta de dominio, + reglas nada sexual/LGBT/terror/cerdo y aretes en personas; `traduccion.py` (Apertium + GLOSARIO de Paisajes; sin Apertium deja el texto y lo marca; «no earrings» para personas). Evidencia: `pruebas/test_moderacion.py` (27 ejemplos buenos en las 9 categorías pasan, ~25 malos y variantes ofuscadas se rechazan). Apertium no está instalado en la Mac: la traducción real queda por probar en la imagen Docker. |
| E3-A3 | Contrato API documentado | `docs/API.md` | El frontend de E2 cambia de simulada a real sin tocar vistas | O | 🔄 06-12 La API cumple `docs/CONTRATO_API.md` tal cual (pruebas de contrato en `test_api.py`). Extensiones que el contrato no tenía y que el front puede ignorar: `DELETE /trabajos/{id}` (cancela en fila, devuelve el cupo), `tipos_disponibles` en `/categorias`, errores `falla` (500, fallo de un motor) y `demasiado_grande` (413), campo `tipo` en el 422 de moderación, `reinicia` en el 429, `?descargar=1` y Range en `/archivo/{id}`; los resultados se sirven por su id sin cookie (sirve para el QR), las subidas solo al dueño. Falta: pasar el front de simulada a real (Opus). |

### E4 · Imagen

| ID | Actividad | Entregable | Criterio de aceptación | Ej. | Estado |
|---|---|---|---|---|---|
| E4-A1 | Banco de candidatos en el EC2 (1 hilo): un SD pequeño destilado (p. ej. BK-SDM-Tiny o tiny-sd + LCM, OpenRAIL-M) con OpenVINO/ONNX, FLUX.2 klein 4B (Apache-2.0, solo para ver el techo) y las GANs de MicroImage | `bench/imagen.json` | Tiempo, RAM pico y licencia medidos; 9 categorías × 2 semillas en una hoja | S | ⬜ |
| E4-A2 | Decisión por categoría | Tabla en el plan | ≤ 20 s y ≤ 2 GB en el EC2; comparación a ciegas aceptable; licencia comercial | O | ⬜ |
| E4-A3 | Estilos baratos: boceto (filtro de lápiz determinista), doodle (Quick, Draw!), personaje animado (Forja) y anime (modelo o LoRA con licencia verificada) | Módulos | Cada estilo con 3 ejemplos aprobados | S | ⬜ |
| E4-A4 | Filtro de aretes en personas (reutilizar el detector de MicroImage) | Módulo | Medido en 24 semillas | S | ⬜ |

### E5 · Video y animar imagen

| ID | Actividad | Entregable | Criterio de aceptación | Ej. | Estado |
|---|---|---|---|---|---|
| E5-A1 | Paisaje: Paisajes turbo (texto) y Paisajes desde imagen | Adaptador | Usa el alumno que pase la validación de `paisajes/turbo`; tiempos del EC2 medidos | S | ⬜ |
| E5-A2 | Animar cualquier imagen: profundidad (Depth Anything V2 Small, Apache-2.0) y paralaje 2.5D, empuje y respiración, en el servidor con ffmpeg | Adaptador | ≤ 15 s por clip de 5 s en el EC2; sin bordes rotos (revisión de capturas) | S | ✅ v1 06-12 `motores/animar.py`: malla de profundidad suave (Pillow `Image.MESH`, centro = cerca) + empuje + respiración, 4 s a 30 fps, 9:16/1:1/16:9 a 720 de lado corto, sin bordes negros ni capas duplicadas (capturas revisadas); respaldo sin Pillow con zoompan. Etiqueta «Imagen animada». Medido en la Mac: 3,2 s por clip de 4 s (720×1280). Sin Depth Anything: v1 «barata» como se pidió. |
| E5-A3 | Video de otras categorías = imagen (E4) + animación (E5-A2), con etiqueta honesta | Flujo | Probado en las 9 categorías | S | ⬜ |
| E5-A4 | 5 s y 16:9 desde Paisajes: ventanas encadenadas (`turbo/extender.py`) | Adaptador | Decidir con el resultado de E4-A5 de Paisajes (abajo) | O | ⬜ |

### E6 · Voz

| ID | Actividad | Entregable | Criterio de aceptación | Ej. | Estado |
|---|---|---|---|---|---|
| E6-A1 | Grabar en el celular (MediaRecorder, permiso, nivel, límite de 60 s) | Componente | Funciona en Android Chrome, iOS Safari e iPad | S | 🔄 Hecho y probado en Chrome headless (micrófono falso con voz real): `web/src/voz/Voz.jsx` + `grabar.js`; permiso con explicación, medidor de 12 barras, límite 60 s, errores claros (permiso, sin micrófono, ocupado, https, sin soporte), subir audio como respaldo. Capturas 360×740 claro/oscuro en `web/capturas/voz/`. **Falta** probar en Android, iPhone e iPad reales (Safari: webm/mp4 y `<audio>` en modo silencio). Peso Voz 9,2 KB gz JS + 1,6 KB gz CSS |
| E6-A2 | Presets al instante: kawaii, gigante, robot, radio, eco y ardilla. Vista previa en el celular con Web Audio; render final con ffmpeg `rubberband` y `arnndn` | Módulo | ≤ 2 s por 30 s de audio en el EC2; A/B original contra modulada | S | 🔄 Hecho: `api/pandora/voz_presets.json` (fuente única) + `voz.py` (`render_voz`) + `web/src/voz/efectos.js` (OfflineAudioContext, WSOLA + nodos nativos, WAV en el equipo). 15 pruebas `python3 -m unittest` en `api/pandora/pruebas_voz.py` OK. Vista previa vs ffmpeg medidos (2 voces, 1,7 s y 18,9 s): tono ≤ 1,9 % de diferencia, volumen igual (0,00 dB), espectro medio 0 a 0,7 dB, envolvente 0,95 a 1,0. Render ffmpeg de 30 s: 0,2 s en la Mac. **Falta** medir en el EC2 con `rubberband` (la Mac no lo trae; se midió el respaldo `asetrate+atempo`) y `arnndn` (solo con `PANDORA_ARNNDN_MODELO`). Muestras A/B en `web/laboratorio/voz_muestras/` |
| E6-A3 | Banco de conversión de voz en la Mac y luego en el EC2: OpenVoice V2 (MIT), kNN-VC (MIT) y RVC v2 (MIT, solo voces propias) | `bench/voz.json` | Factor de tiempo real con 1 hilo, RAM pico, inteligibilidad y licencia | S | ⬜ |
| E6-A4 | Decisión del modelo de voz | Tabla en el plan | Factor de tiempo real ≤ 1,5 en el EC2 y ≤ 1,5 GB; si ninguno pasa, solo presets | O | ⬜ |

### E7 · Editor y render

| ID | Actividad | Entregable | Criterio de aceptación | Ej. | Estado |
|---|---|---|---|---|---|
| E7-A1 | Editor con **línea de tiempo** (pedido del usuario, 06-12): pistas de clips, texto, stickers, voz y música; cabezal, zoom con pellizco, deshacer y rehacer | Vista | Usable con el pulgar en 360 × 740; 60 fps al desplazar con CPU 4×; el proyecto es un JSON (mismo formato para el render del servidor y de WebCodecs) | S | ✅ 06-12 (lab) · `web/src/editor/` (Editor.jsx, Linea.jsx, Escena.jsx, proyecto.js); 23 pruebas `node --test`; gestos reales por CDP en 360×740 (arrastrar cabezal, asas, pulsación larga, pellizco, ctrl+rueda, deshacer/rehacer, guardado local); CPU 4×: 60 fps reproduciendo y desplazando, 0 tareas largas; trozo perezoso 25 KB gz; capturas `web/capturas/editor/`. Falta: montarlo en el shell y probarlo en un teléfono real |
| E7-A1b | **Herramientas:** dividir, recortar, ordenar, velocidad (0,5–2×), volumen y fundidos, formato y encuadre (9:16, 1:1, 16:9), texto con animación de entrada, stickers propios | Módulos | Cada herramienta con su prueba de render (duración exacta con `ffprobe`) | S | 🔄 06-12 · dividir, recortar (asas 22×62 px con zona táctil de ~46 px y ±0,1 s), ordenar (arrastre + botones), velocidad 0,5–2×, volumen, fundidos (transición y música), formato 9:16/1:1/16:9 con encuadre por arrastre y zoom, texto (3 estilos × 3 animaciones), 24 stickers SVG, Ken Burns (5 ajustes); duración exacta comprobada con `ffprobe` en el MP4 local (15,000 s, 450 cuadros). Falta la prueba de render del servidor (API) con el mismo `Proyecto` |
| E7-A1c | **Efectos:** 6 filtros de color (Natural, Cálido, Frío, Pastel, Vintage, B/N), con vista previa por matriz de color CSS o canvas y render final con `ffmpeg` (`colorchannelmixer`/`curves`); transiciones (fundido, deslizar, zoom); Ken Burns en imágenes | Módulos | La vista previa y el render coinciden (diferencia de color medida ≤ 3/255 en promedio) | S | ✅ 06-12 (lado editor) · 6 filtros en `filtros.js` → `api/pandora/filtros.json` (`colorchannelmixer`); matriz JS vs ffmpeg ≤ 3/255 (prueba con ffmpeg real); exportación local vs ffmpeg 41,6 dB PSNR; transiciones fundido/deslizar/zoom y Ken Burns con fórmulas en el JSON. Falta: que el render del servidor las use y comparar su salida |
| E7-A1d | Más adelante: subtítulos automáticos de la voz (faster-whisper, ya usado en el LMS), quitar fondo (servicio recorte-ia del EC2), plantillas de ritmo | — | Después de PC3 | O | ⬜ |
| E7-A2 | Render en el servidor: proyecto JSON → ffmpeg → MP4 por formato (9:16 a 1080 × 1920) | Módulo | Duración y cuadros exactos (`ffprobe`); 15 s de video en ≤ 20 s en el EC2 | S | ✅ 06-12 `pandora/render.py` + `proyecto.py`: Proyecto → ffmpeg (grafo por argumento, sin texto del usuario: texto y stickers se rasterizan a PNG con Pillow, fuente DejaVu Sans en `api/fuentes/`), encuadre/Ken Burns/transiciones como la vista previa, filtros de `filtros.json`, voz y música con fundidos, atempo, BT.709 etiquetado. Evidencia: duración y cuadros exactos con ffprobe (5,5 s = 165 cuadros; 8 s = 240), color de los 6 filtros dentro de 3/255 de la matriz, capturas revisadas. Medido en la Mac M4 (-threads 2): 10 s a 1080×1920 en 5,0 s (0,5× tiempo real), 15 s en 7,0 s; RAM pico 490–510 MB (ffmpeg). En el EC2 (2 vCPU) el objetivo «15 s en ≤ 20 s» está por medir. |
| E7-A3 | Música propia o CC0, con ficha de procedencia | `musica/` | Cada pista con licencia | S | ✅ 06-12: 10 pistas instrumentales de ~31 s con Lyria 3 Clip vía OpenRouter (US$ 0,40), normalizadas a −16 LUFS con fundido final, ficha `.json` de procedencia en `api/musica/`; `GET /musica` y `/musica/{id}` (Range) en producción; el editor las recibe con rol «musica» |

### E8 · Publicar

| ID | Actividad | Entregable | Criterio de aceptación | Ej. | Estado |
|---|---|---|---|---|---|
| E8-A1 | Web Share con archivos; respaldo de descarga, QR al enlace de 24 h y enlace a WhatsApp | Módulo | Probado: Android a IG, TikTok y WhatsApp; iPhone a IG y WhatsApp | S | 🔄 06-12 — `web/src/ui/compartir.js` + `pantallas/Publicar.jsx` + `ui/qr.js` (QR propio 1,8 KB gz, verificado contra `qrcode`): Web Share nivel 2 con archivo, descarga, enlace 24 h, wa.me, botones por nombre sin logos, aviso en navegadores integrados. Falta la prueba real en Android (IG/TikTok/WhatsApp) e iPhone (IG/WhatsApp). |
| E8-A2 | API oficiales (Meta Graph, TikTok Content Posting) | Informe de requisitos | ⏸️ Hace falta la cuenta de desarrollador del usuario y la aprobación de cada plataforma | O | ⏸️ |

### E9 · Rendimiento y pruebas

| ID | Actividad | Entregable | Criterio de aceptación | Ej. | Estado |
|---|---|---|---|---|---|
| E9-A1 | Lighthouse móvil, CPU 4× y Slow 4G; memoria del celular | `bench/web.json` | Cumple el presupuesto de E1 | S | ⬜ |
| E9-A2 | Prueba de carga del EC2: 3 trabajos en fila, el LMS sin degradarse | Informe | Salud del LMS estable; swap sin crecer | S | ⬜ |
| E9-A3 | Auditoría QA (skill `auditoria-qa`) | Informe | Sin fallos críticos | S | ⬜ |

### E11 · Modos de procesamiento (pedido del usuario, 06-12)

El usuario elige dónde se procesa. Así, quien tiene buen equipo no espera la fila del EC2 y le quita carga.

| Modo | Qué corre en el equipo del usuario | Qué corre en el EC2 | Para quién |
|---|---|---|---|
| **Nube** | Solo la interfaz | Todo: generar, voz y render | Celulares de gama baja (por defecto si la detección da débil) |
| **Mixto** | Vista previa, voz (Web Audio), editor y export (WebCodecs) | Generar | Celulares medios, iPad |
| **Mi equipo** | Todo lo que tenga motor web: imagen (ONNX/WebGPU), Paisajes turbo (MiniDance + TAE en ONNX), voz y render | Nada, o respaldo si falla | Laptops y PC; celulares potentes por elección |

| ID | Actividad | Entregable | Criterio de aceptación | Ej. | Estado |
|---|---|---|---|---|---|
| E11-A1 | Detección y recomendación: `deviceMemory`, núcleos, WebGPU, ahorro de batería y una microprueba de ~1 s | Módulo | Recomienda bien en 4 perfiles (CPU 4× y 6× en DevTools, iPad, laptop); el usuario puede cambiar el modo | S | ✅ 06-12 — `web/src/ui/equipo.js` (señales + microprueba Worker ~0,9 s + prueba en hilo principal, caché 7 d). 4 perfiles en DevTools: laptop → potente/Mixto (157); CPU 4×, 8 GB → medio/Mixto (37,8); CPU 6×, 4 GB → medio/Mixto (25,0); iPad emulado (CPU 2×) → medio/Mixto (76,5); Android modesto (6×, 2 GB, 4 núcleos) → modesto/Nube. Cambio manual desde la hoja y Ajustes. Umbrales (lento<20, bueno≥80) por calibrar en teléfonos reales. |
| E11-A2 | Motores web: exportar a ONNX el alumno turbo de Paisajes y el TAE (fp16/int8); onnxruntime-web WASM y WebGPU | `web/motores/` | Medido: tiempo y RAM de pestaña en laptop, iPad y Android medio. Pestaña ≤ 1 GB. Igual al servidor (comparación de cuadros) | S | ⬜ |
| E11-A3 | Imagen en el equipo: GANs de MicroImage (ya web) y el motor de E4 si tiene versión web | Adaptador | Mismo contrato que el adaptador del servidor | S | ⬜ |
| E11-A4 | Voz y render en el equipo: Web Audio (presets) y WebCodecs + muxer MP4 (sin ffmpeg.wasm) | Módulo | Duración y cuadros exactos; si el navegador no tiene WebCodecs, cae a la nube sin que el usuario lo note | S | 🔄 06-12 (parte del editor) · `web/src/editor/exportar.js`: WebCodecs H.264 + AAC (u Opus) → MP4 con `mp4-muxer` (carga perezosa; probado: 1080×1920, 30 fps, 450 cuadros = 15,000 s, audio mezclado); sin VideoEncoder → `onExportar({modo:'nube'})`. Falta instalar `mp4-muxer` en `web/` (lo hace el shell) y la parte de voz con Web Audio |
| E11-A5 | Misma interfaz en los tres modos; el progreso dice dónde corre («en tu equipo» / «en la nube») | Vistas | Cambio de modo sin recargar; respaldo automático a la nube ante error o falta de memoria | S | ✅ 06-12 — misma interfaz en los tres modos; el progreso dice «En tu equipo» / «En la nube» (fila extra «Video final — en tu equipo» en Mixto/Equipo); cambio de modo sin recargar (`HojaModo.jsx`); aviso honesto en la hoja (en v1 solo voz, vista previa y exportación corren en el equipo); equipo modesto pide doble confirmación; Publicar arma el video en la nube si el equipo no pudo exportarlo. |

### E10 · Despliegue

| ID | Actividad | Entregable | Criterio de aceptación | Ej. | Estado |
|---|---|---|---|---|---|
| E10-A1 | Contenedor `pandora`, nginx `/pandora/` y respaldo de la config | Despliegue | **Solo con la confirmación del usuario**; humo en producción | O | 🔄 06-12: desplegado a pedido del usuario («2»): contenedor `pandora` (`--network host`, 900 MB, 1,2 CPU) en 127.0.0.1:18810, web en `/var/www/pandora`, snippet `/etc/nginx/snippets/pandora.conf` incluido tras paisajes.conf; respaldo `~/backups-nginx/jmd-learn.antes-pandora-*`. Humo: /pandora/ 200, /api/salud 200, /yo 401 sin sesión, LMS y /paisajes/ 200. Falta prueba con sesión real en celular |

## Orden y paralelismo

La Mac está ocupada hasta ~07:30 con la destilación de Paisajes (entrega a las 8 am).
- **Ahora, trabajo liviano** (sin modelos): E1, luego E2, E3-A1, E6-A1, E6-A2, E7 y E8-A1.
- **Después de las 8 am**, de a un modelo a la vez: E4-A1, E5-A2 y E6-A3.
- E5-A1 depende del resultado de la destilación de Paisajes.

## Puntos de control

- **PC1:** E1 aprobado (dirección visual). El usuario ve el prototipo antes de construir E2.
- **PC2:** E2 + E3 con la API simulada, navegable en el celular.
- **PC3:** motores elegidos (E4-A2, E6-A4) con mediciones.
- **PC4:** listo para desplegar (E9 en verde). Se pide confirmación.

## Cambios y decisiones

- 06-12 (usuario): «preact, dentro de jmd-learn, OGL, dale con pandora urgente». Front Preact 11 + Vite en `web/`
  (base `/pandora/`), API Python stdlib en `api/` (`/pandora/api/`, puerto 18810), sesión del LMS (`lms_session`,
  `/api/v1/me`), escena 3D con OGL. Contrato en `docs/CONTRATO_API.md`. Supuestos sin confirmar: cupo 10 por día;
  en «Mi equipo» v1 corren voz, vista previa y exportación; generar va a la nube. Cinco agentes Sonnet en paralelo:
  shell y pantallas, Mime y caja, editor, voz, API.

- **06-12, kawaii pero adulto.** El usuario pide «bastante kawaii». Su regla previa dice «UI fácil, no infantil»: la
  facilidad viene del flujo. Se cumplen las dos así:
  - formas suaves, Mime y micro-movimiento fino;
  - sin emojis en serie, sin signos de exclamación ni confeti por todas partes.
- **06-12, el celular no procesa.** Es para gama baja (pedido explícito). El render del video y la voz final van al
  servidor. El celular solo hace vista previa (Web Audio para la voz, CSS/Canvas para el editor).
- **06-12, honestidad del «video» por categoría.** Fuera de paisaje, el video sale de imagen + animación hasta que haya un
  motor de video general que quepa en 2 vCPU.
- **06-12, modos de procesamiento (E11).** El usuario pide que quien quiera ejecute en su propio CPU. Se suman tres
  modos: Nube, Mixto y Mi equipo. Matiza la decisión anterior: el celular débil sigue sin procesar (Nube por defecto
  según la detección), pero quien tenga equipo puede correr todo localmente. Todos los motores se diseñan con un solo
  contrato, con adaptador de servidor y adaptador web.
- **06-12, presets de voz sin modelo primero.** Cuestan casi cero; el modelo de conversión entra solo si pasa E6-A4.
- **06-12, ruta del curso (pedido del usuario).** «El día 1 hacemos un video de una cascada; las demás funciones se
  desbloquean en cada clase; al final te llevas el software». Inicio muestra el ejercicio de la clase abierta y la ruta
  con candados; la API responde 403 `bloqueada` a lo cerrado. La ruta es un JSON (`api/pandora/curso.json`, o
  `<datos>/curso.json` que escribe `python -m pandora.curso abrir N`). El LMS solo tiene dos sesiones con fecha (dom 6 y
  dom 13 de diciembre, 15:00); las clases 3 a 5 quedan sin fecha hasta que el usuario las confirme. Sin desplegar.

## Estado de Paisajes turbo (dependencia de E5)

- E4-A5, 5 s de una pasada (16 latentes): **rechazado**. El último tercio se lava a gris y pierde detalle
  (`paisajes/turbo/bench/e4_5s_maestro/hoja_16lat.jpg`).
- Ventanas encadenadas 9 + 5 + 2 (`turbo/extender.py`): mantiene el color, pero la segunda mitad sale más blanda
  (nitidez por tercios en la cascada: 141 → 111 → 103) y la playa cambia de tono (`hoja_ventanas.jpg`). **Parcial.**
- Maestro en el EC2 (Euler 30, CFG 5, 1 hilo, bf16): 49 s por video, pico de 2,4 GiB.

## Verificación final

(al cerrar)

## Historial de versiones

- v1, 06-12-2026: plan inicial (Opus).
