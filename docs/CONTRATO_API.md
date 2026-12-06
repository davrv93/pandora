# Contrato de la API de Pandora (v1, 06-12-2026)

Se sirve dentro de jmd-learn.online. Front en `https://jmd-learn.online/pandora/`, API en `/pandora/api/`. En local, el
front corre con Vite en `:5191` y hace proxy de `/pandora/api` a `http://127.0.0.1:18810`.

Decisiones del usuario (06-12): **Preact**, **dentro de jmd-learn**, **OGL** (no Three.js). Supuestos que aún no
confirmó el usuario: cupo diario por defecto 10 creaciones por usuario (`PANDORA_CUPO_DIARIO`); en el modo «Mi equipo»
de la v1 corren en el navegador la voz (presets con Web Audio), la vista previa del editor y la exportación con
WebCodecs; generar imagen o video va siempre a la nube.

## Sesión

- La sesión es la del LMS: cookie `lms_session`. La API la valida llamando a `GET {LMS}/api/v1/me` con esa cookie
  (`PANDORA_LMS_URL`, por defecto `http://127.0.0.1:8080`) y cachea la respuesta 60 s.
- Sin sesión: `401 {"error":"sin_sesion","entrar":"/?next=%2Fpandora%2F"}`. El front muestra un botón «Entrar» con
  ese enlace. Para pruebas locales, `PANDORA_SIN_LMS=1` acepta a un usuario falso `local`.

## Errores

Siempre JSON `{"error": "<codigo>", "mensaje": "<texto en español para la persona>"}` con el código HTTP que
corresponde. Códigos: `sin_sesion` 401, `cupo` 429, `moderacion` 422, `no_disponible` 501 (categoría aún sin motor),
`invalido` 400, `no_existe` 404, `ocupado` 503.

## Endpoints

| Método y ruta | Entrada | Salida |
|---|---|---|
| `GET /pandora/api/salud` | — | `{"ok":true,"fila":n,"motores":{"paisaje":true,…}}` |
| `GET /pandora/api/yo` | cookie | `{"usuario":{"id","nombre"},"cupo":{"usados":n,"limite":n,"reinicia":"ISO"}}` |
| `GET /pandora/api/categorias` | — | `[{"id","nombre","tipos":["video","imagen","animar"],"disponible":bool,"nota":"…"}]` |
| `POST /pandora/api/subir` | multipart `archivo` (imagen ≤ 8 MB jpg/png/webp, audio ≤ 60 s webm/ogg/mp4/wav) | `{"id","tipo":"imagen"\|"audio","ancho","alto","duracion"}` |
| `POST /pandora/api/trabajos` | `{"tipo":"video"\|"imagen"\|"animar","categoria","texto","imagen_id"?,"formato":"9:16"\|"1:1"\|"16:9"}` | `202 {"id","posicion"}` |
| `POST /pandora/api/voz` | `{"audio_id","preset":"kawaii"\|"gigante"\|"robot"\|"radio"\|"eco"\|"ardilla"}` | `202 {"id","posicion"}` |
| `POST /pandora/api/render` | `{"proyecto": <Proyecto>}` | `202 {"id","posicion"}` |
| `GET /pandora/api/trabajos/{id}` | — | `<Trabajo>` |
| `GET /pandora/api/trabajos/{id}/eventos` | — | SSE: un evento `trabajo` con `<Trabajo>` cada vez que cambia; se cierra en `listo` o `error` |
| `GET /pandora/api/mis` | — | `[<Trabajo>]` del usuario, últimas 24 h |
| `GET /pandora/api/musica` | — | `[{"id","nombre","url","duracion","mime"}]` catálogo de música del servidor (sin sesión) |
| `GET /pandora/api/musica/{id}` | — | el audio (con Range) |
| `GET /pandora/api/archivo/{id}` | — | el archivo (imagen, audio o MP4). Caduca a las 24 h |

Solo los trabajos de `tipo` `video`, `imagen` y `animar` gastan cupo. Voz y render no.

```ts
type Trabajo = {
  id: string; tipo: "video"|"imagen"|"animar"|"voz"|"render";
  estado: "en_fila"|"creando"|"listo"|"error";
  posicion: number;          // 0 cuando ya se está creando
  progreso: number;          // 0..1
  etapa: string;             // texto corto en español: «Leyendo tu idea», «Pintando», «Dando movimiento»…
  donde: "nube";             // la API solo hace trabajos en la nube; «en tu equipo» lo pone el front
  resultado?: { archivo_id: string; url: string; mime: string; ancho: number; alto: number; duracion?: number };
  etiqueta?: string;         // honestidad: p. ej. «Imagen animada» cuando un video sale de imagen + movimiento
  error?: { error: string; mensaje: string };
  creado: string; caduca: string;
};
```

## Proyecto del editor (`Proyecto`)

Lo genera el editor del front; la API lo renderiza con ffmpeg. Mismo resultado en la vista previa y en el render
(diferencia ≤ 3/255 en color).

```ts
type Proyecto = {
  version: 1;
  formato: "9:16"|"1:1"|"16:9";        // 1080×1920, 1080×1080, 1920×1080
  duracion: number;                    // s
  pistas: {
    clips:   { archivo_id: string; desde: number; hasta: number; en: number; velocidad: number;   // 0.5..2
               volumen: number; encuadre: { x: number; y: number; zoom: number };               // zoom 1..3
               filtro: "natural"|"calido"|"frio"|"pastel"|"vintage"|"bn";
               ken_burns?: { de: {x,y,zoom}, a: {x,y,zoom} };
               transicion_entrada?: { tipo: "fundido"|"deslizar"|"zoom"; duracion: number } }[];
    texto:   { texto: string; en: number; hasta: number; x: number; y: number; tam: number;     // x,y 0..1
               estilo: "limpio"|"globo"|"titulo"; animacion: "aparecer"|"subir"|"maquina" }[];
    stickers:{ id: string; en: number; hasta: number; x: number; y: number; escala: number; giro: number }[];
    voz:     { archivo_id: string; en: number; volumen: number }[];
    musica:  { pista_id: string; en: number; volumen: number; fundido: number }[];
  };
};
```

Los filtros se definen una sola vez como matriz de color 4×5 en `web/src/editor/filtros.js` y la API usa la misma
tabla (`api/pandora/filtros.json`, generado desde ese archivo) con `colorchannelmixer`.

## Presets de voz

Se definen una sola vez en `api/pandora/voz_presets.json`: para cada preset, la cadena Web Audio (vista previa) y la
cadena ffmpeg (render). Los dos lados leen ese archivo.
