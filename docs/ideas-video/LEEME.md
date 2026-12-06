# Catálogo de 300 ideas — 6 de diciembre de 2026

Publicado: https://jmd-learn.online/pandora/ideas

300 ideas únicas de paisajes en 20 temas. Buscador, filtro por tema, 24 resultados iniciales y carga progresiva. Elegir una idea completa la descripción; la creación se inicia después, con el botón habitual. Catálogo cargado bajo demanda; API y sesión sin cambios.

## Verificación

- 29 pruebas automatizadas aprobadas (23 del editor y 6 del catálogo).
- Los 300 prompts pasan moderación y traducción al vocabulario del motor de producción; el vocabulario puede descartar palabras de enlace. Registro completo en validacion-300.json.
- 300 selecciones comprobadas en navegador: descripción exacta y categoría Paisaje.
- Móvil táctil 390×844, escritorio 1440×1000, filtros, vacío, error y reintento, contraste, oscuro y objetivos de 44 px comprobados. Capturas en capturas/.
- 20 videos reales locales, uno por tema, y 10 refinamientos regenerados con la misma semilla. Ver muestra.html y resultado-final-20.json. Clips H.264 720×1280, 24 fps, 63 cuadros (2,625 s); decodificación sin errores ni alertas técnicas. No se generaron los 300 videos.
- Modelo MiniDance y configuración comparables a producción; implementación local residente más reciente. No representa tiempo de generación en EC2. Detalles y semillas en el registro.
- Build sin errores. JavaScript principal: 17,91 kB gzip; CSS común 6,63 kB. Catálogo diferido 9,40 kB gzip; pantalla Ideas 1,50 kB JS y 0,59 kB CSS.
- Chrome con SwiftShader, CPU ×4 y red 1,6 Mbps/150 ms: LCP mediano de Ideas 1064 ms en 3 cargas frías. Cadencia rAF 60.2 fps, p95 16.8 ms; esta cadencia no mide cuadros efectivamente presentados por GPU.
- Publicación: 38 archivos coinciden por SHA-256 mediante HTTPS; LMS e Ideas 200, salud correcta, /yo 401 sin cookie. Respaldo previo en /home/ubuntu/backups-pandora/antes-ideas-300-20261206.

## Límites y pendientes

El motor produce paisajes: no promete personajes, productos, texto legible ni fidelidad exacta de objetos o colores. Algunas muestras omiten detalles secundarios del prompt. Las otras 280 ideas no tienen render individual. Falta probar en dispositivos físicos modestos; la emulación no sustituye esa prueba. Capturas del estado previo de Inicio en docs/ui-ux-2026-12-06 del proyecto.
