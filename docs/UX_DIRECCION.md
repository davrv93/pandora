# Pandora: dirección de UX y diseño

Curso PandoraGenBox, JMD Learning (jmd-learn.online). Documento de dirección, sin código. Versión 1, 06-12-2026.

## 0. Punto de partida (impeccable, flujo shape)

No existía PRODUCT.md y este encargo se ejecutó sin canal de preguntas, así que lo siguiente se infiere del brief y queda como supuesto hasta que lo confirmes (ver sección 9).

- **Trabajo.** Una persona crea una pieza corta (video, imagen o imagen animada), la retoca poco y la publica en Instagram, Facebook, WhatsApp o TikTok desde el mismo celular.
- **Quién.** Adultos: estudiantes y dueños de negocios pequeños en Perú, con Android de gama baja o media (3 a 4 GB de RAM, 4G lento), iPhones viejos e iPad de 9.ª generación. Llegan con una idea a medias y poca paciencia.
- **Modo (impeccable).** Operate: es una herramienta para completar una tarea. Hay dos momentos de Experience (la caja que se abre y el resultado) y se tratan como excepciones medidas, no como el tono general.
- **Tesis de diseño.** La interfaz es una sola columna con un único botón primario abajo. La personalidad vive en tres cosas: la caja de Pandora que se abre mientras se genera, Mime como compañera pequeña, y una paleta de porcelana lila con violeta y oro. La facilidad viene del flujo, no de adornos.
- **Mundo visual: «Caja de porcelana».** Superficies mate y suaves, bordes muy redondeados, tinta violeta oscura para el texto, oro solo como chispa (progreso, estrella, borde de la tapa). Sale del propio objeto de la marca (una caja con tapa) y de los colores reales de Mime (oro `#f5bd55`, violeta `#6a52e0`, tinta `#24162f`, rubor `#ff8fb6`), no de una tendencia.
- **Antireferencias y anti-metas.** Crema con terracota; verde ácido sobre negro; tres tarjetas iguales como menú; claymorfismo con sombras internas; vidrio esmerilado en equipos modestos; mayúsculas sostenidas; flechas en botones; confeti; emojis. No es un editor completo ni una red social, y no publica «dentro» de TikTok o Instagram (la Web Share API abre la hoja de compartir del sistema; ver riesgos).

## 1. Principios

1. **Un paso, una pregunta, un botón.** Cada pantalla pide una sola decisión y tiene un único botón primario, siempre en la zona del pulgar (borde inferior). Lo avanzado vive plegado en «Más opciones».
2. **Ejemplos antes que teclado.** Nadie parte de una hoja en blanco: cada categoría trae ejemplos tocables en español que llenan el campo y se pueden editar.
3. **Espera honesta.** Mostramos posición en la cola, etapa real y un rango de tiempo («unos 40 a 70 s»). Nunca porcentajes inventados ni barras que avanzan solas. La caja se abre en etapas reales y nunca retrocede.
4. **La persona elige dónde se trabaja; el valor por defecto es la nube.** En «Nube» el celular solo dibuja y el servidor hace todo. «Mixto» y «Mi equipo» reparten trabajo al dispositivo solo si la persona lo decide, siempre diciendo dónde corre cada paso y sin congelar equipos modestos. El presupuesto de rendimiento se calcula sobre el modo Nube, que es el peor caso para el teléfono.
5. **Suave pero adulta.** Kawaii aquí es forma redondeada, color apagado y micromovimiento bien medido, más una mascota tierna. No hay diminutivos en serie, signos de exclamación, emojis ni lluvia de adornos. Mime celebra pocas veces para que cuando lo haga signifique algo.
6. **El movimiento es un permiso, no un requisito.** Todo funciona sin GSAP, sin Three.js y con «reducir movimiento». Cada pantalla tiene como máximo un momento orquestado; el resto es CSS corto.
7. **Aquí no hay gestos obligatorios.** Cada arrastre (ordenar clips, recortar) tiene un par de botones equivalente. Cada color tiene texto o icono que lo respalda.

## 2. Tokens

### 2.1 Paleta (claro «Porcelana» y oscuro «Noche suave»)

Contrastes calculados (WCAG 2.x) sobre el fondo de cada tema. El tema oscuro es primo del de Noche del LMS (`#121128`, `#1d1b38`, acento `#a99cff`), para que Pandora y jmd-learn.online se sientan de la misma casa.

| Nombre | Rol | Claro | Oscuro | Notas de contraste |
|---|---|---|---|---|
| Porcelana | Fondo de pantalla | `#F6F4FB` | `#13112A` | |
| Lienzo | Superficie 1 (hojas, filas) | `#FFFFFF` | `#1E1B3B` | |
| Bruma | Superficie 2 (chips, campos) | `#ECE8F7` | `#29254D` | |
| Tinta | Texto principal | `#24162F` | `#ECEBF7` | 15.6:1 / 15.6:1 |
| Tinta suave | Texto secundario | `#5E5878` | `#A9A5C4` | 6.1:1 / 7.8:1 (en Bruma: 5.5 / 6.1) |
| Violeta arpa | Botón primario, foco, enlaces | `#5A43D1` | `#B9ACFF` | texto blanco sobre violeta claro 6.65:1; tinta `#14122B` sobre violeta oscuro 9.0:1 |
| Oro chispa | Progreso, estrella, borde de la tapa | `#F5BD55` | `#F5BD55` | tinta sobre oro 10:1. **Nunca texto ni icono sobre fondo claro** (1.6:1); solo como relleno o línea decorativa |
| Rubor | Mejillas de Mime y una chispa; decorativo | `#FF8FB6` | `#FF8FB6` | nunca porta información |
| Correcto | Estados correctos | `#1F7A55` | `#7BE0A6` | 4.9:1 / 11.4:1 |
| Error | Errores | `#B3243F` | `#FF8A8A` | 5.9:1 / 8.1:1; siempre con icono y texto |
| Borde de control | Contorno de campos y chips sin relleno | `#8C85A8` | `#6F6A94` | 3.2:1 / 3.7:1 (mínimo 3:1 para componentes) |
| Línea | Separadores decorativos | `#DDD7EE` | `rgb(255 255 255 / .08)` | solo decorativa |

Reglas de uso: 90 % del área es Porcelana, Lienzo y Bruma; Violeta arpa solo en el botón primario, el foco y el elemento seleccionado; Oro en una sola cosa visible por pantalla. Modo oscuro por `prefers-color-scheme`, con interruptor manual en Ajustes. Sin degradados en superficies (los de Mime y la caja son parte de los dibujos).

### 2.2 Tipografía (solo fuentes del sistema, 0 bytes de descarga)

```
--fuente-texto:  system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans",
                 "Helvetica Neue", Arial, sans-serif;
--fuente-titulo: ui-rounded, "SF Pro Rounded", system-ui, -apple-system,
                 "Segoe UI", Roboto, "Noto Sans", sans-serif;
```

- `ui-rounded` redondea los títulos en iPhone y iPad; en Android cae a Roboto. La suavidad kawaii no depende de la fuente sino de las formas.
- Números con `font-variant-numeric: tabular-nums` (tiempos y posición en la cola no deben bailar). No hay pila monoespaciada.
- Escala (rem, base 16 px, nunca menos de 16 px en campos para que iOS no haga zoom): caption 13/18 · etiqueta 14/20 peso 500 · cuerpo 16/24 · subtítulo 18/26 peso 700 · título 24/30 peso 700 · saludo (solo Inicio) 30/36 peso 700. A partir de 768 px, título 28/34. Largo de línea máximo 60 caracteres.
- Pesos usados: 400, 500, 700. Etiquetas pequeñas en minúscula normal (sentence case), sin mayúsculas sostenidas y sin tracking ancho.

### 2.3 Radios, espacio, sombras

| Token | Valor |
|---|---|
| Radio chip y botón | 999 px (cápsula). Botón primario 56 px de alto |
| Radio campo y fila | 16 px |
| Radio medios (miniatura, vista previa) | 20 px |
| Radio hoja inferior (arriba) | 28 px |
| Espacio base | 4 px. Escala 4, 8, 12, 16, 24, 32, 48 |
| Margen lateral | 16 px (360), 24 px (≥ 600), 32 px (iPad) |
| Zona inferior | 16 px de relleno + `env(safe-area-inset-bottom)`; contiene el botón primario |
| Objetivo táctil | mínimo 48×48 px, separación mínima 8 px |
| Sombra 1 (elevación) | `0 1px 2px rgb(36 22 47 / .06), 0 6px 16px -8px rgb(90 67 209 / .22)` |
| Sombra 2 (hoja) | `0 -8px 24px -12px rgb(36 22 47 / .25)` |
| Oscuro | sin sombras: la elevación es un escalón de superficie más un borde de 1 px `rgb(255 255 255 / .06)` |

Prohibido: sombras internas decorativas, desenfoques de más de 24 px, `backdrop-filter`, `filter: blur` animado. Son baratos en un teléfono de 2022 y caros en uno de 2019.

### 2.4 Movimiento

| Token | Duración | Uso |
|---|---|---|
| `--t-rapido` | 120 ms | pulsación (escala .97), cambio de chip |
| `--t-base` | 200 ms | aparición de texto, cambio de estado |
| `--t-suave` | 320 ms | hoja inferior, cambio de pantalla (opacidad + 8 px de desplazamiento) |
| `--t-momento` | 600 a 1200 ms | el único momento orquestado de cada pantalla |

- Curvas CSS: salida `cubic-bezier(.22, 1, .36, 1)`, estándar `cubic-bezier(.4, 0, .2, 1)`. Las salidas duran 0.7× la entrada.
- Curvas GSAP: `power3.out`, `sine.inOut` (el idioma de Mime) y `back.out(1.6)` solo para la tapa de la caja y la mascota.
- Solo se animan `transform` y `opacity`. Nunca `width`, `height`, `top`, `left` ni `box-shadow`.

**Reglas de GSAP.**

1. GSAP orquesta, el CSS ejecuta. Pulsaciones, foco y hover son CSS; GSAP se reserva para el momento de cada pantalla (tabla 2.5), la caja y Mime.
2. Solo el núcleo (`gsap`), sin ScrollTrigger, SplitText ni Flip. Se carga de forma perezosa tras el primer pintado y reutiliza el cargador que ya usa Mime (`cargarGsap` devuelve `null` con «reducir movimiento»).
3. Un momento por pantalla. Si Mime celebra o la caja se abre, el resto de la pantalla queda quieto.
4. Una línea de tiempo por momento; se destruye al salir de la pantalla y cuando `document.hidden`. Nunca animaciones infinitas fuera del bucle de Mime o de la espera.
5. Escalonados de 6 elementos o menos, con 40 ms de desfase.
6. `gsap.matchMedia()` con `prefers-reduced-motion: reduce`: el estado final se aplica de inmediato con un cambio de opacidad de 120 ms.
7. Nivel de equipo (sección 6.4): en «ligera» las duraciones valen 0.7× y no hay escalonados; en «quieta» GSAP no se carga.

### 2.5 Un momento orquestado por pantalla

| Pantalla | Momento (GSAP, 1 vez) |
|---|---|
| Inicio | La caja respira y Mime saluda (2.4 s, luego reposo) |
| Elegir modo | La hoja sube y las tres filas entran escalonadas |
| Categoría | Los nueve chips entran en ola de 40 ms |
| Describir | Los ejemplos aparecen al elegir categoría; Mime se inclina al escribir (estado, no línea de tiempo) |
| Esperando | La caja se abre por etapas y suelta chispas de oro (el momento principal) |
| Resultado | La luz de la caja se funde con la pieza, que sube a su sitio |
| Editar | Ninguno. Es una herramienta |
| Voz | El medidor de nivel (CSS) y las cuerdas de Mime resuenan con el micrófono |
| Publicar | Mime pasa a orgullosa solo en la primera publicación |

## 3. Flujo por pantalla

Base 360×740 (Android de gama media), con iPad y escritorio al final de la sección. Todas las pantallas comparten: encabezado de 56 px (atrás, título, acción secundaria), contenido que se desplaza y zona inferior fija con el botón primario. Un indicador de tarea en curso («Creando · 40 s») aparece como píldora bajo el encabezado en cualquier pantalla mientras haya una generación activa.

Pasos visibles para el usuario: tres puntos (Elige, Describe, Crea) en el encabezado, sin números de «paso 1 de 7». El editor, la voz y la publicación son una segunda fase con su propio encabezado.

### 3.0 Dónde se procesa (modos de procesamiento)

La persona decide dónde corre el trabajo. Tres modos, con nombres en lenguaje llano:

| Modo | Qué hace en tu equipo | Qué hace la nube | Para quién |
|---|---|---|---|
| **Nube** (por defecto) | Dibujar la interfaz y reproducir | Todo: generar, voz, video final | Equipos modestos; es el modo seguro |
| **Mixto** | Vista previa, efectos de voz (Web Audio), editor y video final (WebCodecs) | Generar imagen, video y animación; voz con IA | Gama media; ahorra espera y datos al exportar |
| **Mi equipo** | Todo lo que tenga motor web (onnxruntime-web con WASM o WebGPU): generar lo que el modelo permita, voz con IA, editor, video final | Solo de respaldo, paso por paso y con permiso | Equipos potentes, con corriente y datos |

«Mi equipo» se decide **por paso**: si un paso no tiene motor local, se avisa antes de empezar («Este paso va a la nube») y no se finge. En «Nube» no se descarga ningún modelo ni motor.

**Detección y recomendación.** Una microprueba de unos 1.2 s corre en un Worker, en tiempo ocioso, una vez al abrir Describir o Ajustes (nunca mientras se escribe o se graba), y se recuerda 7 días. Junto con las señales de la tabla clasifica el equipo.

| Señales | Clase | Recomienda |
|---|---|---|
| `deviceMemory <= 2`, `saveData`, red 3G o menor, batería < 20 % sin cargar, prueba lenta, o sin WASM | Modesto | Nube |
| `deviceMemory` 4, 4 a 8 núcleos, WebCodecs disponible | Medio | Mixto |
| `deviceMemory >= 6` (o Apple con prueba buena), WebGPU, batería > 50 % o cargando | Potente | Mixto; «Mi equipo» queda disponible y solo se recomienda si está cargando |

El primer uso siempre empieza en Nube (nada que descargar antes de recibir valor). Después de la microprueba aparece **una sola sugerencia**, en línea sobre el botón de Describir (no modal): «Tu equipo puede hacer parte del trabajo» con «Probar Mixto» y «Ahora no». Si se descarta, no vuelve salvo que cambie la clase del equipo.

**Dónde vive el selector (fuera del camino principal).**

1. **Ajustes, «Dónde se procesa»:** los tres modos con explicación completa, tamaño de lo descargado y botón «Borrar descargas».
2. **Un chip pequeño en el encabezado** de Describir, Esperando, Editar, Voz y Publicar: «En la nube», «Mixto» o «En tu equipo». Pesa menos que el título (13 px), mide 48 px de alto táctil, y abre una hoja con tres filas. No aparece en Inicio, Modo ni Categoría.
3. Cambiar de modo **no recarga** nada: aplica a lo que viene. Una tarea en curso termina donde empezó; la de «Mi equipo» ofrece «Pasar a la nube».

```
+--------------------------------------+
|   (Describir atenuado)               |
|   .--------------------------------. |
|   |  Donde se procesa              | |
|   |                                | |
|   |  (o) Nube                      | |
|   |      Todo en nuestros          | |
|   |      servidores. Mas seguro    | |
|   |      si tu equipo es modesto.  | |
|   |  ( ) Mixto      Recomendado    | |
|   |      Tu equipo hace vista      | |
|   |      previa, voz y video final.| |
|   |  ( ) Mi equipo                 | |
|   |      Todo lo posible aqui. Baja| |
|   |      180 MB una vez. Gasta     | |
|   |      bateria.                  | |
|   |                                | |
|   |  Se aplica a lo que viene.     | |
|   |  (          Listo            ) | |
|   '--------------------------------' |
+--------------------------------------+
```

**Textos (español llano, de tú).**

- Nube: «Todo se hace en nuestros servidores. Tu celular casi no trabaja ni se calienta.» Mixto: «Tu equipo hace la vista previa, los efectos de voz y el video final; la nube crea las imágenes y los videos.» Mi equipo: «Todo lo que se pueda se hace aquí, sin cola. Gasta batería y puede calentar el celular.»
- Aviso de equipo modesto (al elegir Mi equipo): «Tu equipo es modesto. En este modo puede ir lento, calentarse o cerrarse la pestaña. Te recomendamos Nube o Mixto.» Botones: «Quedarme en la nube» (primario) y «Usar Mi equipo de todas formas» (secundario). Con el equipo clasificado Modesto hace falta un segundo toque de confirmación.
- Descarga: «Mi equipo necesita bajar 180 MB una sola vez. Se guardan aquí y los puedes borrar en Ajustes.» Botones «Descargar» y «Ahora no». Si no hay espacio (`navigator.storage.estimate()` con menos de 2× el tamaño libre) se dice y el modo no se activa.

**Bloqueo duro** solo si es imposible: sin WebAssembly, o estimación de memoria máxima de la tarea mayor al 25 % de `deviceMemory`. Se explica la razón en una línea y se ofrece Mixto o Nube.

**Salvaguardas para que «Mi equipo» no congele el teléfono.**

- Todo el cálculo en Workers; el hilo principal sigue con tareas menores a 50 ms y la interfaz de progreso mantiene 30 fps o más.
- Una sola tarea pesada a la vez, pasos cortos con cesión al navegador entre ellos, y cada paso terminado se guarda en OPFS para reanudar si la pestaña se cierra.
- Vigilante: si un paso lleva 3 veces su estimación o la interfaz baja de 15 fps durante 5 s, aparece «Esto va lento. ¿Lo pasamos a la nube?» con «Pasar a la nube» y «Seguir esperando». Nunca se cambia solo.
- Con batería baja sin cargar se pausa y se ofrece pasar a la nube.
- «Cancelar» termina el Worker al instante.
- Mientras corre un paso local no se permite Three.js ni Mime con movimiento (6.4).

### 3.1 Inicio

Carga con el título como elemento de mayor pintado (LCP), la caja inline en SVG (menos de 6 KB) y sin imágenes remotas. Con piezas guardadas, «Tus piezas» muestra hasta 6 miniaturas; sin ellas, un texto y Mime en reposo.

```
+--------------------------------------+
| Pandora                    Ajustes   |
|          |  caja      ||   caja SVG  |
|          '------------'              |
| (Mime) Hola. Que quieres crear hoy?  |
| Tus piezas                Ver todas  |
| [____] [____] [____] [____]          |
| ==================================   |
| (        Crear algo nuevo        )   |
| ==================================   |
+--------------------------------------+
```

### 3.2 Elegir modo (hoja inferior sobre Inicio)

La hoja es «la tapa» de la caja: sube 320 ms. Tres filas de lista (no tarjetas en rejilla), cada una con un icono de línea de 28 px (trazo 1.75).

```
+--------------------------------------+
|   (Inicio atenuado, sin interaccion) |
|      .--------------------------.    |
|   |                                | |
|   |  Que quieres crear?            | |
|   |                                | |
|   |  [icono] Video desde texto     | |
|   |          Una escena corta   >  | |
|   |  [icono] Imagen desde texto    | |
|   |          Una imagen nueva   >  | |
|   |  [icono] Animar una imagen     | |
|   |          Dale movimiento a  >  | |
|   |          tu foto               | |
|   |                                | |
|   '--------------------------------' |
+--------------------------------------+
```

Tocar una fila avanza de inmediato. Cierra con arrastre hacia abajo, con Escape o tocando fuera; también hay botón «Cerrar» accesible.

### 3.3 Categoría

Chips en varias líneas (no carrusel horizontal: en pantallas de 360 px un carrusel esconde categorías). Selección única. Elegir un chip lo marca y habilita «Seguir»; no avanza solo, para perdonar un toque equivocado. «Animar una imagen» salta esta pantalla (la categoría no cambia nada importante ahí).

```
+--------------------------------------+
| <  Video                  (o) o o    |
| De que trata?                        |
| [Paisaje] [Animalitos] [Personas]    |
| [Vehiculos] [Lugares]                |
| [Personajes animados] [Anime]        |
| ==================================   |
| (            Seguir              )   |
| ==================================   |
+--------------------------------------+
```

### 3.4 Describir

Campo de 3 líneas mínimo (16 px), con el dictado del propio teclado de Android o iOS (cero código nuestro). Debajo, tres ejemplos de la categoría elegida; tocar uno rellena el campo y deja el cursor al final. El botón primario siempre dice lo que va a pasar y cuánto tarda.

```
+--------------------------------------+
| <  Video     [En la nube v]  o(o)o   |
| (Mime) Cuentame tu idea              |
| +--------------------------------+   |
| | Un colibri sobre una flor roja |   |
| +--------------------------------+   |
| Ejemplos de Animalitos               |
| [Un colibri sobre una flor roja]     |
| [Un gatito dormido sobre un libro]   |
| [Una llama con bufanda en la nieve]  |
| +--------------------------------+   |
| | Tu equipo puede hacer parte    |   |
| | del trabajo.                   |   |
| | [Probar Mixto]  [Ahora no]     |   |
| +--------------------------------+   |
| ==================================   |
| (  Crear video  -  unos 40 s     )   |
| ==================================   |
+--------------------------------------+
```

**Ejemplos por categoría** (tres visibles; «Otros ejemplos» rota la lista que sirva el servidor):

| Categoría | Ejemplos |
|---|---|
| Paisaje | Amanecer sobre los Andes con neblina · Una laguna turquesa entre montañas · Un campo de lavanda al atardecer |
| Animalitos | Un colibrí sobre una flor roja · Un gatito dormido sobre un libro · Una llama con bufanda en la nieve |
| Personas | Una abuela tejiendo en el patio al atardecer · Un panadero sacando pan del horno · Dos amigos conversando en una feria |
| Vehículos | Un tren bajando la sierra entre nubes · Una bicicleta roja frente a una pared azul · Un barquito en el lago Titicaca |
| Lugares | Una plaza colonial al amanecer · Una cafetería acogedora con lluvia afuera · El malecón de Miraflores al atardecer |
| Personajes animados | Un zorro astronauta con bufanda · Un robot jardinero regando tomates · Una nube sonriente que reparte lluvia |
| Anime | Un joven viajero con mochila en un campo de flores · Una calle de pueblo bajo la lluvia con paraguas de colores · Un faro sobre un acantilado al amanecer |
| Boceto | Un perro dormido, boceto a lápiz · Una casa de campo a tinta · Dos manos sosteniendo una taza, boceto |
| Doodles | Estrellas y nubes dibujadas a mano · Un gato hecho de garabatos · Plantas y macetas en garabatos |

Nota para el servidor (no se muestra): en personas, anime y personajes se añaden negativos fijos (sin aretes, sin rasgos sexualizados, sin contenido violento ni inapropiado) y un filtro de texto previo. Un texto bloqueado nunca borra lo que la persona escribió.

**Más opciones (plegado):** duración (3, 5, 8 s), formato (9:16 por defecto), «Evitar» (qué no quieres ver), repetir con otra semilla. Ninguna es obligatoria.

**Animar una imagen** reemplaza el campo por «Elige la imagen» (galería o cámara con `input type=file accept=image/*`) y luego «¿Cómo se mueve?» con seis ejemplos genéricos: Que las nubes pasen despacio · Que el agua se mueva suave · Que caiga una lluvia ligera · Que la cámara se acerque despacio · Que el viento mueva las hojas · Que parpadee y sonría un poco. La imagen se reduce en el teléfono a 1280 px de lado largo (JPEG calidad .85, con `createImageBitmap`) antes de subir, para ahorrar datos.

### 3.5 Esperando

Esta pantalla no pide nada. Sin botón primario: solo «Seguir en segundo plano» (secundario, vuelve a Inicio y la tarea queda como píldora) y «Cancelar» (texto, arriba a la derecha). La caja es decorativa (`aria-hidden`); el estado real está en el texto.

```
+--------------------------------------+
| <  Creando          [En la nube v]   |
|                           Cancelar   |
|        .---------------.             |
|       /  tapa abierta  /   caja 3D   |
|(Mime) |                 |            |
| En la nube - En cola, posicion 2/4   |
| Tarda unos 40 a 70 s                 |
| (o)---( )---( )---( )---( )          |
|  Cola  Prep. Crear Ajus. Lista       |
| Un colibri sobre una flor roja       |
| ==================================   |
| [   Seguir en segundo plano      ]   |
| ==================================   |
+--------------------------------------+
```

**Etapas reales (las manda el servidor)**, que mueven la tapa y el texto:

| Etapa | Texto | Tapa de la caja |
|---|---|---|
| En cola | En cola, posición 2 de 4 | cerrada; la caja respira |
| Preparando | Preparando tu idea | 8° |
| Creando | Creando el video | 8° a 35°, luz que sube |
| Ajustando | Ajustando el resultado | 35° a 50° |
| Lista | Lista | 70° y la luz se funde con la pieza |

- ETA: mediana móvil de los últimos 10 trabajos del mismo tipo, mostrada como rango (±25 %) y con redondeo a 5 s. Se recalcula solo al cambiar de etapa o de posición, no cada segundo.
- Si pasa de 1.5 veces el rango: «Está tardando más de lo normal. Tu pieza sigue en la cola y queda guardada».
- Si hay sin red: banner simple «Sin conexión. Seguimos cuando vuelva»; el trabajo no se cancela.
- Progreso determinado solo donde es real (subida de imagen o voz en bytes; codificación final en fotogramas).
- Canal: eventos del servidor (SSE) con sondeo cada 3 s como respaldo; el `jobId` queda en la URL para retomar tras recargar.
- Aviso al terminar (el sistema no permite más): título de la pestaña con un punto, vibración corta si hay permiso. Sin notificaciones push en la primera versión.

**Cómo cambia la espera según dónde corre.** En cada pantalla de espera hay una etiqueta de lugar junto a la etapa: «En la nube» o «En tu equipo» (texto, nunca solo color o icono).

| | En la nube | En tu equipo (Mi equipo, y los pasos locales de Mixto) |
|---|---|---|
| Cola | Posición y rango de tiempo | No hay cola |
| Progreso | Etapas que manda el servidor; barra solo con datos reales | Paso real del Worker: «Paso 2 de 4: creando fotogramas, 12 de 48», con barra determinada |
| Tiempo | Mediana de los últimos trabajos, en rango | Velocidad medida en vivo tras el primer 10 % del paso; antes, «Calculando» |
| Salir de la pantalla | Puede dejar la app; la tarea sigue | Se pausa si cambias de app o se bloquea la pantalla; el aviso lo dice antes de empezar |
| Cancelar | Cancela en la cola | Inmediato |
| Caja | Three.js si el nivel lo permite, si no SVG | Siempre SVG (6.4), para no competir por CPU y GPU |
| Mime | `pensando` | `pensando` sin movimiento propio; la barra lleva el avance |

En «Mixto» la pantalla es una lista de pasos con su lugar: «Crear el video, en la nube» seguido de «Video final, en tu equipo». En el aviso de un paso lento (3.0) siempre cabe «Pasar a la nube».

```
+--------------------------------------+
| <  Creando        [En tu equipo v]   |
|                           Cancelar   |
|        .---------------.             |
|       |  caja SVG       |   sin 3D,  |
|(Mime) |  (una sola pose)|   sin bucle|
| En tu equipo  -  Paso 2 de 4         |
| Creando fotogramas                   |
| [##########--------------]  12 de 48 |
| Faltan unos 25 s                     |
| 1 Preparar la idea       listo       |
| 2 Crear fotogramas       en curso    |
| 4 Ajustar el resultado   pendiente   |
| ==================================   |
| [    Pasar a la nube             ]   |
| ==================================   |
+--------------------------------------+
```

### 3.6 Resultado

La pieza es lo único grande. Para video, se reproduce una vez al llegar (sin sonido) y luego queda con el botón de reproducir. Las alternativas están como acciones secundarias, no como botones del mismo peso.

```
+--------------------------------------+
| <  Tu video             [En la nube] |
| +--------------------------------+   |
| |         [  pieza 9:16  ]       |   |
| |             ( > )              |   |
| +--------------------------------+   |
| (Mime)  Lista. Se ve muy bien.       |
| Otra version     Cambiar la idea     |
| ==================================   |
| (            Seguir              )   |
| ==================================   |
+--------------------------------------+
```

Para imagen: el botón dice «Usar esta imagen» y «Editar». Para animar imagen: el mismo que video. «Otra versión» repite con otra semilla (nueva espera, honesta). «Cambiar la idea» vuelve a Describir con el texto intacto.

### 3.7 Editar

Editor mínimo, sin multipista. Una pieza arriba, una tira de clips y una barra de herramientas abajo que cambia según lo seleccionado (patrón de barra contextual, como Canva). Solo una herramienta abierta a la vez, en una hoja de 40 % de alto.

```
+--------------------------------------+
| <  Editar            Deshacer  Listo |
| +--------------------------------+   |
| |           (texto aqui)         |   |
| +--------------------------------+   |
| [clip1][clip2][clip3]  [+]           |
|  ^ Mover antes   Mover despues       |
| [=|====recorte====|=]  -0.1  +0.1    |
| .--------------------------------.   |
| | Texto | Stickers | Musica |     |  |
| | Voz   | Formato 9:16           |   |
| '--------------------------------'   |
|  Calculando video final: En la nube  |
+--------------------------------------+
```

- **Ordenar:** asa para arrastrar o botones «Mover antes» y «Mover después» sobre el clip elegido.
- **Recortar:** dos asas y botones de ±0.1 s; la duración total se ve siempre.
- **Texto y stickers:** tres estilos de texto; el servidor devuelve cada texto ya dibujado (PNG con fondo transparente) para que la vista previa sea idéntica al video final aunque la fuente del teléfono sea otra. Los stickers son un conjunto cerrado de 24 SVG de línea y color plano.
- **Música:** 12 pistas ligeras y un volumen. Se escuchan con un fragmento de 20 s.
- **Formato:** 9:16, 1:1 y 16:9 con un icono de rectángulo y su uso («Reels, TikTok, estados»; «Publicación»; «Horizontal»).
- **Deshacer** siempre visible. Guardado automático cada cambio; no existe el botón «Guardar».
- La vista previa usa un proxy de 480p (máximo 1.5 Mbps) y una sola etiqueta `video` activa; el resto son imágenes fijas.

### 3.8 Voz

Pantalla completa desde la herramienta «Voz». Tres estados en una misma vista: grabar, elegir efecto, comparar.

```
+--------------------------------------+
| <  Voz             [En tu equipo v]  |
| (Mime) Te escucho                    |
|        |  | ||| |||| ||  |           |
|            0:12 / 1:00               |
|            .---------.               |
|            |   (o)   |  Grabar       |
| Efecto de voz                        |
| [Kawaii][Ardilla][Gigante]           |
| [Robot] [Radio] [Eco]   > Ajustes    |
| [ Original | Con efecto ]  mismo     |
| ==================================   |
| (       Usar esta voz            )   |
| ==================================   |
+--------------------------------------+
```

- **Permiso del micrófono:** primero una explicación propia («Pandora necesita el micrófono solo mientras grabas»), luego el aviso del sistema. Si se niega, se muestra cómo activarlo y la opción de subir un audio.
- **Grabar:** un toque inicia, otro termina (no hace falta mantener pulsado). Máximo 60 s, temporizador visible, medidor de nivel con 12 barras animadas por `transform: scaleY`, sin canvas. Se acepta lo que entregue el navegador (webm/opus en Chrome, mp4 en Safari) y el servidor lo normaliza.
- **Efectos instantáneos:** Kawaii, Ardilla, Gigante, Robot, Radio, Eco. En **Mixto** y **Mi equipo** se aplican en el teléfono con nodos nativos de Web Audio (filtros, retardo, modulador) y se exportan con `OfflineAudioContext`: resultado inmediato, sin DSP en JavaScript. En **Nube** se aplican en el servidor (1 a 3 s) con la misma cadena de audio, para que suene igual. Intensidad plegada en «Ajustes».
- **Voz con IA (después):** en Nube y Mixto va por la misma cola que la generación, con su espera honesta («Tarda 1 a 3 min») y Mime pensando; se puede seguir editando. En Mi equipo corre con onnxruntime-web en un Worker, con progreso por paso, y no se puede salir de la pantalla sin pausarla.
- **Comparar:** conmutador «Original / Con efecto», con el mismo volumen percibido en ambos para que uno no suene mejor solo por sonar más fuerte. El original nunca se pierde.
- **Usar esta voz** agrega la pista al editor y vuelve a él.

### 3.9 Publicar

Un solo botón primario: «Compartir». En celular abre la hoja de compartir del sistema con el archivo (Web Share API con `files`); la persona elige Instagram, Facebook, WhatsApp o TikTok entre las apps que tenga instaladas. No dibujamos cuatro botones de red porque la API no permite elegir destino, y prometerlo sería mentir.

```
+--------------------------------------+
| <  Publicar               [Mixto v]  |
| +--------------------------------+   |
| |  pieza final 9:16              |   |
| |         ( > )                  |   |
| +--------------------------------+   |
| +--------------------------------+   |
| | Un colibri en su flor favorita |   |
| +--------------------------------+   |
| Reels y TikTok: 9:16 (el tuyo)       |
| Publicacion cuadrada: 1:1  Cambiar   |
| Archivo listo (en tu equipo)         |
| ==================================   |
| (          Compartir             )   |
| ==================================   |
+--------------------------------------+
```

- El video final se arma en la nube (modo Nube) o en el equipo con WebCodecs (Mixto y Mi equipo; si el navegador no tiene el codificador, esa pantalla lo dice y pasa a la nube con permiso). La etiqueta de lugar aparece sobre el botón mientras se prepara.
- El archivo final (H.264, 720p, objetivo menos de 16 MB para 30 s) se prepara al abrir la pantalla, no al tocar el botón, porque la hoja de compartir exige un gesto reciente y descargar después lo pierde. El botón se habilita cuando el archivo está listo («Preparando el archivo…»).
- **Texto de la publicación:** sugerencia editable y botón «Copiar texto», porque varias apps descartan el texto compartido junto al archivo.
- Debajo del botón, una línea por red con el formato que le conviene (Reels y TikTok 9:16, publicación cuadrada 1:1, estado de WhatsApp 9:16); si el formato elegido no coincide, ofrece «Cambiar formato» sin perder el trabajo.
- **Escritorio:** «Descargar» y un código QR que abre la pieza en el celular para compartirla desde ahí. **Sin soporte** (navegador dentro de Facebook o Instagram, equipos sin `canShare` con archivos): «Abrir en el navegador», «Descargar» y los pasos para subirlo a mano.
- Éxito: Mime orgullosa la primera vez que se publica una pieza; después, una línea tranquila y reposo.

### 3.10 iPad (810×1080 vertical, 1080×810 horizontal) y escritorio

Desde 768 px la hoja inferior se vuelve panel lateral y la pieza se queda a la izquierda, sin tocar el flujo. Se mantiene el botón primario en la parte baja del panel.

```
+----------------------------------------------------------------------------+
| <  Describir                                    [En la nube v]  o(o)o      |
|  +------------------------------+   +--------------------------------+     |
|  |                              |   |  (Mime) Cuentame tu idea        |    |
|  |                              |   |                                 |    |
|  |      pieza o caja            |   |  +---------------------------+  |    |
|  |      (sin 3D si hay          |   |  | Un colibri sobre una      |  |    |
|  |       tarea local)           |   |  | flor roja                 |  |    |
|  |                              |   |  +---------------------------+  |    |
|  |                              |   |                                 |    |
|  |                              |   |  [Un colibri sobre una flor]    |    |
|  |                              |   |  [Un gatito dormido sobre ...]  |    |
|  |                              |   |  [Una llama con bufanda ...]    |    |
|  |                              |   |                                 |    |
|  |                              |   |  =============================  |    |
|  |                              |   |  (  Crear video - unos 40 s   ) |    |
|  +------------------------------+   +---------------------------------+    |
+----------------------------------------------------------------------------+
```

- Ancho máximo 960 px, centrado; objetivos táctiles de 52 px; chips de categoría en una línea. El editor pone la tira de clips al pie de la pieza y las herramientas en el panel. Teclado físico: Tab, Enter, Escape y flechas para ordenar clips.

## 4. Mime: mapa de estados

**Sobre los archivos de origen.** `mascota-arpa.tsx` dibuja a Mime como SVG en texto (`mascotaSvg(id)`, unos 111 elementos); la expresión de cada estado sale de reglas CSS que leen `data-estado`, de modo que sin JS o con «reducir movimiento» se ve completa y quieta. `mascota-anim.ts` (GSAP, carga perezosa) añade respiración, parpadeo, notas y cuerdas. Pandora reutiliza ese contrato (`EstadoMascota`, `tamano` de 32 a 200, `etiqueta=""` para decorativa) extrayendo `mascotaSvg`, `MASCOTA_CSS` y `animarMascota` a un módulo sin framework, para no depender del componente de Qwik.

**Personalidad que se respeta:** cálida, curiosa, humor ligero (a lo sumo un guiño musical por mensaje), orgullosa de lo que hizo la persona, adulta. Trata de tú, sin «¡súper genial!» ni diminutivos en serie.

| Momento en Pandora | Estado | Dónde y tamaño | Línea de ejemplo |
|---|---|---|---|
| Abrir la app (una vez por sesión) | `saludando`, 2.4 s y luego `reposo` | Inicio, junto al saludo, 56 px | «Hola. ¿Qué quieres crear hoy?» |
| Escribiendo la idea | `escuchando` | Describir, junto al título, 40 px | «Te sigo, cuéntame más.» |
| Validando el texto (solo si tarda más de 400 ms) | `leyendo` | Describir, 40 px | «Estoy leyendo tu idea.» |
| En cola, preparando | `pensando` | Esperando, a un lado de la caja, 72 px | «Reviso tu idea y vuelvo contigo.» |
| Creando o ajustando | `pensando` (notas lentas; la caja es la protagonista) | Esperando, 72 px | «Afinando cada detalle.» |
| Tarda más de lo normal | `cargando` | Esperando, 72 px | «Esto toma unos segundos más.» |
| Pieza lista (primera del día) | `celebrando`, tres saltos y vuelve a `reposo` | Resultado, 72 px | «Lista. Se ve muy bien.» |
| Pieza lista (las demás) | `reposo` con sonrisa | Resultado, 56 px | «Aquí está.» |
| Texto que no se puede crear o no se entiende | `confundida` | Describir, 72 px | «Esto no lo puedo crear. ¿Lo contamos de otra forma?» |
| La IA no logró el resultado (reintentable) | `animando` | Esperando o Resultado, 72 px | «Esta vez no salió, y está bien. Probamos otra vez.» |
| Falla inesperada del servidor | `sorprendida` | Esperando, 72 px | «Algo se desafinó por aquí. Tu texto sigue guardado.» |
| Grabando voz | `escuchando`; las cuerdas vibran según el nivel del micrófono (valor suavizado a 15 Hz) | Voz, 72 px | «Te escucho.» |
| Aplicando un efecto instantáneo | `pensando` (menos de 3 s) | Voz, 40 px | «Probando ese efecto.» |
| Sugerencia de modo Mixto o aviso de equipo modesto | `reposo`, sin celebrar | Describir o Ajustes, 40 px | «Tu equipo puede hacer parte del trabajo.» |
| Paso local lento | `confundida` | Esperando, 72 px (sin movimiento) | «Esto va lento. ¿Lo pasamos a la nube?» |
| Voz con IA en proceso | `cargando` | Voz, 72 px | «Esto tarda un poco; puedes seguir editando.» |
| Escuchando la voz con efecto | `hablando` (boca al ritmo del audio) | Voz, 56 px | sin texto |
| Preparando el video final | `cargando` | Publicar, 56 px | «Preparando el archivo.» |
| Primera publicación | `orgullosa` (destellos de oro) | Publicar, 96 px | «Lo hiciste tú. Yo solo puse la música.» |
| Inactividad de 90 s sin tarea | `dormida` | Inicio o Describir, 56 px | «Descansando las cuerdas. Tu avance sigue guardado.» |
| Cerrar sesión o salir tras publicar | `despidiendose` | Inicio, 56 px | «Hasta la próxima. Buen trabajo hoy.» |

**Reglas de aparición.**

- Mime nunca bloquea: no es modal, no tapa el campo, el botón primario ni el teclado. Si `visualViewport.height` baja de 420 px (teclado abierto) o el alto total es menor que 600 px, se oculta.
- Una sola Mime por pantalla; su línea de tiempo se destruye al salir. Las notas suben por encima de su caja: se deja aire arriba y no se coloca dentro de un contenedor con `overflow: hidden`.
- Máximo 96 px y 25 % del alto de la pantalla; en el editor y en la zona de la pieza, nunca.
- Celebrar es escaso: `celebrando` una vez por día, `orgullosa` en la primera publicación. Si todo se celebra, nada se celebra.
- Texto siempre al lado en la pantalla (`etiqueta=""`, decorativa para lectores de pantalla). Nada se comunica solo con la mascota.
- Niveles de equipo «ligera» y «quieta» (6.4): Mime se muestra con la expresión CSS de su estado, sin GSAP.

## 5. Three.js: una sola escena

**Escena: «La caja de Pandora».** Una caja de baja poligonía (cuerpo violeta porcelana, tapa con filo dorado) vista en tres cuartos, con una luz dorada dentro. Al abrirse, la luz sube y se funde con la pieza: el mito dice que lo último que queda en la caja es la esperanza, y aquí lo que sale es lo que la persona pidió.

**Dónde puede existir.** Solo en Esperando y en la revelación de Resultado. Nunca en Inicio (usa la caja SVG estática), Editor, Voz ni Publicar. Un solo contexto WebGL en toda la vida de la app, creado al entrar a Esperando y destruido un segundo después de la revelación o a los 90 s.

**Presupuesto de la escena.**

| Recurso | Límite |
|---|---|
| Triángulos | 2 500 como máximo (objetivo 1 200: cuerpo 36, bordes biselados, tapa, 12 chispas como `Points`) |
| Llamadas de dibujo | 8 como máximo |
| Texturas | 1 matcap de 128 a 256 px (menos de 20 KB, WebP). Sin mapa de entorno, sin sombras, sin postproceso |
| Geometría | Procedimental (`BoxGeometry` y bordes): 0 KB de modelos descargados |
| Materiales | `MeshMatcapMaterial` y `MeshBasicMaterial` con color por vértice |
| Lienzo | 220×220 px CSS máximo; `devicePixelRatio` limitado a 1.5; `antialias: false`; `powerPreference: "low-power"` |
| Cuadros | tope de 30 fps; un solo bucle compartido con `gsap.ticker`; render solo mientras haya una animación activa (render bajo demanda) |
| Memoria GPU | menos de 25 MB; `dispose()` de geometrías y materiales, `renderer.forceContextLoss()` al salir |
| JS | trozo propio cargado de forma perezosa con importaciones solo de lo usado; meta 120 KB gz como techo y se mide (ver riesgo 4 y pregunta 3) |

**Pausas.** `visibilitychange` (pestaña oculta), `IntersectionObserver` (fuera de pantalla), salir de Esperando, y pérdida de contexto (`webglcontextlost`) cambian a la caja SVG sin parpadeo. Vigilante de rendimiento en vivo: si 5 cuadros seguidos tardan más de 40 ms, se baja de nivel en el momento y se recuerda por 7 días.

**Cuándo se permite (todas deben cumplirse).**

- Hay WebGL (`canvas.getContext("webgl")`, sin excepción).
- `navigator.deviceMemory >= 4`, o es `undefined` (Safari y Firefox no lo exponen; en Apple se confía en el resto de señales).
- `navigator.hardwareConcurrency >= 4`.
- `navigator.connection.saveData` no es verdadero y `effectiveType` no es `3g` ni inferior.
- No hay `prefers-reduced-motion: reduce` ni el ajuste «Animaciones: Reducidas».
- Batería: si `navigator.getBattery` existe y está por debajo de 20 % sin cargar, no (solo Chromium; iOS no lo expone, así que no se asume).
- Sonda de cuadros: 20 `requestAnimationFrame` en reposo al iniciar, con mediana menor o igual a 20 ms.
- No hay un paso local (Mixto o Mi equipo) en ejecución: la CPU y la GPU son de ese paso. Si empieza uno, la caja pasa a SVG.

**Alternativa sin WebGL (la que verá la mayoría).** La misma caja dibujada en SVG de tres capas (cuerpo, tapa, luz). Cada etapa se expresa con `data-etapa="0..4"` y transiciones CSS de 600 ms en `transform` y `opacity`, con GSAP opcional para el rebote de la tapa. En «quieta» son cuatro fotogramas que se cambian con un fundido de 120 ms.

**Nunca es requisito.** Es decorativa, está oculta a lectores de pantalla y todo lo que informa (etapa, posición, ETA) es texto. Si no carga, nadie lo nota.

## 6. Presupuesto de rendimiento

### 6.1 Carga

| Medida | Meta |
|---|---|
| Ruta de Inicio, HTML + CSS + JS crítico, comprimido | 100 KB gz como máximo (JS 70, CSS 12, HTML 6, SVG inline 12) |
| Fuentes y fotos remotas en el primer pintado | 0 |
| GSAP núcleo | trozo aparte de unos 27 a 30 KB gz, tras el primer pintado y en tiempo ocioso |
| Three.js | trozo aparte de hasta 120 KB gz, solo con permiso (5), tras aceptar la primera tarea |
| Trozo por ruta | 35 KB gz como máximo; editor 60 KB gz |
| JS total en una sesión completa | 300 KB gz sin Three.js, 420 KB gz con Three.js |
| Imágenes de lista y miniaturas | WebP o AVIF de 360 px de ancho, menos de 40 KB, `loading="lazy"`, `decoding="async"` |
| Red lenta (Slow 4G: 1.6 Mbps, 150 ms) | FCP ≤ 1.8 s, LCP ≤ 2.5 s, TBT ≤ 200 ms, CLS ≤ 0.05 |
| Tiempo hasta poder tocar «Crear algo nuevo» | ≤ 3.5 s en gama baja real |

### 6.2 Hilo principal y memoria

| Medida | Meta |
|---|---|
| Interacción a siguiente pintado (INP, percentil 75 en campo) | ≤ 200 ms |
| Tareas largas (> 50 ms) durante la carga | 3 como máximo; ninguna > 100 ms |
| Memoria de JavaScript | ≤ 60 MB de Inicio a Describir; ≤ 120 MB en el editor con 3 clips |
| Memoria total de la pestaña en equipos de 3 GB | ≤ 250 MB |
| Video decodificado | uno solo a la vez; el resto, imágenes fijas |

### 6.3 Animación

- Objetivo de 60 fps en gama media y 30 fps sostenidos en gama baja; ninguna animación supera 16 ms de trabajo por cuadro en CPU a 4×.
- Solo `transform` y `opacity`; no más de 12 elementos animados a la vez; sin `will-change` permanente (se pone al empezar y se quita al terminar).

### 6.4 Niveles de equipo (se decide una vez al iniciar y se puede degradar en vivo)

| Nivel | Cuándo | Qué recibe |
|---|---|---|
| Completa | cumple todas las condiciones de la sección 5 | caja Three.js, GSAP completo, Mime animada |
| Ligera | WebGL no permitido pero hay movimiento | caja SVG, GSAP al 0.7× sin escalonados, Mime animada |
| Quieta | `deviceMemory <= 2`, `saveData`, red 3G o inferior, batería baja o sonda lenta | caja SVG por fotogramas, CSS corto (≤ 200 ms), Mime con expresión estática |
| Sin movimiento | `prefers-reduced-motion` o ajuste manual | cambios inmediatos con fundido de 120 ms; sin bucles |

Hay un ajuste «Animaciones» con «Automático», «Reducidas» y «Completas» (esta última, a elección de la persona, sin garantías). Mientras corre un paso local, el nivel baja a «Ligera» o «Quieta» aunque el equipo cumpla las condiciones.

### 6.5 Presupuesto de los modos Mixto y Mi equipo

El presupuesto de 6.1 a 6.4 vale para el modo Nube. Los modos locales añaden carga **solo tras elegirlos** y nunca entran en la carga inicial.

| Medida | Meta |
|---|---|
| Microprueba de capacidad | ≤ 1.2 s en un Worker, ocioso, una vez cada 7 días; 0 tareas largas en el hilo principal |
| Runtime y modelos (onnxruntime-web, WebCodecs, pesos) | Se descargan con consentimiento y tamaño visible; en caché (Cache Storage u OPFS); se pueden borrar |
| Espacio libre antes de descargar | ≥ 2× el tamaño de lo que se baja |
| Memoria pico de una tarea local | ≤ 25 % de `deviceMemory` (1 GB en un equipo de 4 GB); si la estimación la supera, bloqueo duro |
| Hilo principal con una tarea local activa | Tareas de 50 ms o menos; interfaz de progreso a 30 fps o más |
| Tareas pesadas simultáneas | 1 |
| Pasos locales | Cada uno persistido; reanudable tras cerrar la pestaña |

### 6.6 Cómo medir

1. **Chrome DevTools, simulación:** pestaña Performance con CPU 4× (y 6× para imitar un Galaxy A0x) y red «Slow 4G» (1.6 Mbps, 150 ms de ida y vuelta). Grabar 20 s en Esperando: revisar fps, tareas largas, JS heap y GPU.
2. **Lighthouse móvil** (perfil por defecto, con estrangulamiento): puntaje de rendimiento ≥ 90 en Inicio y Describir; ≥ 80 en Editor.
3. **Presupuestos en integración continua:** `size-limit` o equivalente con los topes de 6.1 (rompe la compilación si se pasan) y Lighthouse CI con `budget.json`.
4. **Campo (RUM):** la librería `web-vitals` y `PerformanceObserver` de `longtask` y `long-animation-frame`, muestreando el 10 % de las sesiones hacia nuestro servidor; se separa por nivel de equipo.
5. **Equipos reales** (confirmar disponibilidad con los alumnos; comprobar las fichas antes de comprarlos):
   - Android: Samsung Galaxy A04 o A04e (3 GB, peor caso), Galaxy A14 o A15 (4 GB), Moto E13 o G14 (2 a 4 GB), Xiaomi Redmi A2 (2 GB) y Redmi 12C (4 GB).
   - Apple: iPhone 8 (2 GB), iPhone SE de 2020 (3 GB, A13) e iPad de 9.ª generación (3 GB, 810×1080).
   - Complemento: un servicio de dispositivos remotos para repetir la prueba en variantes.
   Cada equipo ejecuta el mismo guion: abrir Inicio, crear un video de ejemplo, esperar, editar, grabar voz, compartir. Se registran LCP, fps de la espera y si Three.js se permitió.
6. **Por modo:** el mismo guion en Nube, Mixto y Mi equipo en cada equipo. Se anota la clase que asignó la microprueba, el tiempo de cada paso local frente al de la nube, los fps de la interfaz durante el paso, el porcentaje de batería gastado por cada 10 piezas, y las veces que se cerró la pestaña o saltó el aviso «Esto va lento». Si en un equipo clasificado Medio «Mi equipo» falla más de 1 de cada 20 pasos, se sube el umbral de la microprueba.

## 7. Accesibilidad

- **Contraste:** texto normal 4.5:1 o más, texto grande y componentes 3:1 o más (valores en 2.1). El oro nunca es el único portador de información ni texto sobre claro.
- **Foco:** anillo de 3 px en Violeta arpa (claro) o `#B9ACFF` (oscuro), con 2 px de separación, siempre visible; orden lógico; `inert` en lo que queda bajo una hoja; Escape cierra hojas; el foco vuelve al disparador.
- **Movimiento:** `prefers-reduced-motion` y el ajuste manual desactivan GSAP, Three.js y los bucles; el estado cambia con un fundido de 120 ms. Sin destellos ni cambios de luminosidad rápidos (nada supera 3 por segundo).
- **Tamaño de texto:** `rem` en todo; cuerpo 16 px mínimo, caption 13 px mínimo; la interfaz admite 200 % de zoom y la letra grande del sistema sin recortar (la zona inferior crece, no se superpone).
- **Táctil:** 48 px mínimo con 8 px de separación; alternativas a todo arrastre (botones); sin pulsación larga obligatoria.
- **Lugar del trabajo:** la etiqueta «En la nube» o «En tu equipo» es texto y se lee junto a la etapa; el chip del encabezado tiene nombre accesible «Dónde se procesa: Mixto». El aviso «Esto va lento» es `role="alert"`.
- **Lectores de pantalla:** `aria-live="polite"` para la etapa de la tarea (se anuncia al cambiar de etapa o de posición, no cada segundo); la grabación anuncia «Grabando» y «Detenida»; el medidor de nivel y la caja son `aria-hidden`; los errores van en `role="alert"` con icono y texto.
- **Formularios:** etiqueta visible en cada campo (no solo marcador), mensaje de error junto al campo y el texto de la persona nunca se borra.
- **Reglas de texto en español (Perú, neutro, de tú):**
  - Verbos simples en la acción: Crear, Seguir, Compartir, Descargar, Cambiar la idea. Sin «Haz clic».
  - Mayúscula solo al inicio de la oración (sentence case); nada en mayúsculas sostenidas.
  - Sin signos de exclamación, sin emojis, sin flechas en botones.
  - El botón dice qué pasa («Crear video · unos 40 s»), no «Enviar».
  - Palabras de la persona, no del sistema: «idea» (no «prompt»), «efecto de voz» (no «preset»), «video final» (no «render»), «cola» (no «queue»).
  - Errores en tres partes: qué pasó, qué se conservó, qué sigue. «No se pudo crear. Tu texto sigue aquí. Probamos otra vez.»
  - Hora y tiempos: «unos 40 a 70 s», «1 min 10 s». Sin cuenta regresiva exacta.
  - Mime habla con la misma voz: breve, cálida, sin diminutivos en serie.

## 8. Referencias

Páginas que aparecieron en las búsquedas de esta sesión; las de Linear y Duolingo se abrieron y se leyeron, las demás se confirmaron por el extracto del buscador (no encontré una guía de diseño oficial de VSCO, Canva ni Teenage Engineering, así que lo que sigue es observación de reseñas y notas de producto).

| # | Referencia y enlace | Qué tomar (una cosa) | Qué evitar |
|---|---|---|---|
| 1 | **VSCO**, editor de fotos: https://www.vsco.co/features/photo-editor y la crítica https://medium.com/nyc-design/a-critique-of-the-user-interface-and-experience-of-vsco-204880e00035 | Editor centrado en la imagen con interfaz casi monocroma (Mobbin la describe en gris y blanco), para que la pieza ponga el color | Un minimalismo que esconde funciones: la crítica señala que perjudica organizar y agrupar. En Pandora cada herramienta lleva icono y texto |
| 2 | **CapCut**: https://www.capcut.com/download | Empezar desde una plantilla y luego poner lo propio: nuestros ejemplos tocables cumplen ese papel | Multipista densa y exceso de herramientas visibles a la vez |
| 3 | **Canva móvil**: https://www.canva.com/help/navigate-canva-mobile-app/ y https://www.canva.com/newsroom/news/glow-up/ | Barra de herramientas que cambia según el elemento seleccionado, con «Más» a un deslizamiento | Navegación de cinco pestañas con la IA como primera opción; Pandora no necesita pestañas |
| 4 | **Linear móvil**: https://linear.app/changelog/2025-10-16-mobile-app-redesign | Una barra inferior para los flujos centrales y la acción de crear siempre al alcance | El material de vidrio esmerilado (lo describen en https://linear.app/now/linear-liquid-glass): costoso en equipos modestos |
| 5 | **Things 3**: https://www.macstories.net/reviews/things-3-beauty-and-delight-in-a-task-manager/ | Un solo gesto de deleite (el botón «Más» mágico) mientras todo lo demás se mantiene calmado | Gestos sin alternativa visible; ahí la reseña no es un modelo (lo decidimos nosotros) |
| 6 | **Teenage Engineering OP-1 field**: https://www.soundonsound.com/reviews/teenage-engineering-op-1-field | Juego deliberado dentro de una cuadrícula precisa: color por función, sin adorno gratuito | Controles sin nombre. Es una inferencia mía; las reseñas que leí critican sobre todo el precio |
| 7 | **Claymorfismo**: colección https://dribbble.com/Derya_Keles/collections/7855565-claymorphism-ui y el análisis https://smashingmagazine.com/2022/03/claymorphism-css-ui-design-trend/ | Radios grandes y profundidad suave en uno o dos elementos protagonistas (la caja) | Sombras internas en cada control: restan contraste y cuestan GPU |
| 8 | **Finch** (mascota de autocuidado), crítica de Pratt: https://ixd.prattsi.org/2024/09/design-critique-finch-ios-app | Compañera que responde a lo que la persona cumplió, con una tarea a la vez | Mostrar muchas opciones de personalización al mismo tiempo (la crítica lo marca como violación de la divulgación progresiva) y una pantalla de inicio recargada |
| 9 | **Duolingo, personajes y estados**: https://blog.duolingo.com/world-character-visemes y https://rive.app/blog/duolingo-s-ai-powered-video-call-brings-lily-to-life | Capas separadas: poses generales por un lado, boca por otro, todo gobernado por una máquina de estados. Es lo que ya hace Mime con `data-estado` | Un runtime pesado para dibujar la mascota; nosotros seguimos con SVG más GSAP |

## 9. Riesgos de UX y preguntas abiertas

### Riesgos

1. **«Publicar directo» es compartir a través del sistema.** La Web Share API con archivos no permite elegir red, no funciona en el navegador interno de Facebook o Instagram (frecuente en Perú cuando alguien abre un enlace desde allí), y exige un gesto reciente (por eso se pre-descarga el archivo). Mitigación: un solo «Compartir», aviso claro del caso sin soporte y descarga + QR de respaldo.
2. **La vista previa no es el video final.** Fuentes del teléfono distintas a las del servidor, efectos de voz con aproximaciones y proxy de 480p. Mitigación: texto dibujado por el servidor, efectos rendidos con la misma cadena de audio, y la leyenda «Vista previa» hasta que el video final esté listo.
3. **La cola en una máquina de 2 vCPU.** Un grupo de 20 alumnos creando a la vez dispara los tiempos. Mitigación: tope de una tarea activa por persona, rangos honestos, «seguir en segundo plano» y avisos claros de tardanza. Define el techo de lo que la interfaz puede prometer.
4. **«Mucho GSAP y Three.js» contra «fino, sencillo y rápido».** Three.js solo por una caja cuesta unos 100 a 120 KB gz y GSAP unos 27 a 30 KB gz. Mitigación: ambos son trozos perezosos con permiso, y la caja SVG es la experiencia por defecto de la mayoría. Si el trozo de Three.js supera el techo, se cambia a una librería WebGL mínima (OGL, del orden de 15 a 25 KB gz) con el mismo dibujo.
5. **Deriva infantil.** La mascota y la caja pueden empujar el tono hacia lo infantil si se acumulan celebraciones. Mitigación: reglas de escasez de Mime, una chispa de oro por pantalla, copy sin exclamaciones.
6. **Falsos positivos del filtro de contenido** pueden frustrar a personas con ideas legítimas. Mitigación: Mime en `confundida` con una sugerencia, texto conservado y ejemplos cercanos.
7. **«Mi equipo» puede calentar, gastar batería y datos, y cerrar la pestaña.** La mayoría del público tiene equipos modestos y datos prepago; la descarga de modelos puede costar. Mitigación: Nube por defecto, tamaño visible antes de bajar, aviso de equipo modesto con doble confirmación, vigilante de lentitud que ofrece pasar a la nube y pasos reanudables.
8. **Resultados distintos según dónde se calcule** (voz, video final con otro codificador). Mitigación: la misma cadena de audio y los mismos parámetros de codificación en ambos lados, y una prueba automática que compara salidas.

### Preguntas abiertas (para ti)

1. **¿Pila de desarrollo?** El LMS usa Qwik y su Mime está escrito para Qwik. Para el presupuesto de 70 KB gz de JS crítico recomiendo Qwik o Preact; necesito saber cuál tomas para extraer a Mime a un módulo común.
2. **¿Pandora vive dentro de jmd-learn.online (misma cuenta y misma casa visual) o como marca aparte?** Cambia si el tema oscuro es el principal o si arranca en claro. Propongo claro por defecto con oscuro automático del sistema.
3. **¿Aceptas Three.js como un trozo perezoso de hasta 120 KB gz solo en equipos capaces, o prefieres una librería WebGL mínima para ahorrar peso, con el mismo dibujo?** Propongo medir con el empaquetador real antes de decidir.
4. **¿Qué pasos tienen de verdad motor local en la primera versión de «Mi equipo»?** Efectos de voz y video final (Web Audio y WebCodecs) son seguros; generar imagen o video en el navegador depende de que exista un modelo en onnxruntime-web que corra en tiempo razonable. Mi propuesta: v1 con voz, editor y exportación locales; la generación local solo para lo que pase la medición, y el resto marcado «va a la nube».
5. **¿Cuántas piezas por persona y por día (cuota) y cuántas tareas a la vez?** La interfaz debe mostrar ese límite y no puedo diseñar la cola sin el número.
