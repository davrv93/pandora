# Laboratorio de voz · aplicación de escritorio

El Laboratorio de voz como aplicación que se abre con doble clic en macOS (chip Apple), Windows y Linux. No necesitas instalar Python ni usar la terminal: la aplicación lo prepara todo la primera vez.

## Requisitos

- Unos **8 GB libres** en el disco (Python, paquetes y modelos de voz).
- **8 GB de RAM** recomendados.
- Conexión a internet la primera vez. Cuánto tarda depende de tu conexión.
- macOS 12 o posterior con chip Apple (M1 o posterior), Windows 10/11 de 64 bits o Linux de 64 bits.
- En Windows y Linux, si tienes una tarjeta NVIDIA, la aplicación la usa sola. Si no, funciona con el procesador (más lento).

## Descargar

Entra a [Releases](https://github.com/davrv93/pandora/releases) y busca la versión más reciente que empiece con `voz-v`. Baja el archivo de tu sistema:

| Sistema | Archivo |
|---|---|
| macOS (chip Apple) | `laboratorio-voz-<versión>-mac-arm64.dmg` |
| Windows | `laboratorio-voz-<versión>-windows-x64.exe` |
| Linux | `laboratorio-voz-<versión>-linux-x86_64.AppImage` |

## Instalar

La aplicación no está firmada, así que cada sistema muestra un aviso la primera vez. Es normal.

### macOS: la forma más simple (Terminal)

Abre **Terminal** y pega esta línea. Baja la aplicación, la copia a Aplicaciones y la abre, sin avisos:

```sh
curl -fsSL https://raw.githubusercontent.com/davrv93/pandora/main/addons/laboratorio-voz/escritorio/instalar-mac.sh | sh
```

### macOS: con el .dmg

1. Abre el `.dmg` y arrastra **Laboratorio de voz** a **Aplicaciones**.
2. Abre la aplicación una vez. Saldrá un aviso de que no se puede verificar; ciérralo.
3. Ve a **Configuración del Sistema → Privacidad y seguridad**. Abajo verás un mensaje sobre «Laboratorio de voz»: pulsa **Abrir igualmente** y confirma con tu contraseña.

En macOS 15 (Sequoia) o posterior, «clic derecho → Abrir» ya no sirve para apps sin firmar: usa el paso 3.

Si prefieres la Terminal, esto quita el aviso:

```sh
xattr -dr com.apple.quarantine "/Applications/Laboratorio de voz.app"
```

### Windows

1. Abre el `.exe`.
2. Si aparece **«Windows protegió su PC»** (SmartScreen), pulsa **Más información → Ejecutar de todos modos**.
3. Se instala solo y deja un acceso directo en el escritorio.

### Linux

```sh
chmod +x laboratorio-voz-*-linux-x86_64.AppImage
./laboratorio-voz-*-linux-x86_64.AppImage
```

Si dice que falta `libfuse.so.2`, instálalo: `sudo apt install libfuse2` (en Ubuntu 24.04: `sudo apt install libfuse2t64`).

## La primera vez

La aplicación muestra una pantalla con cuatro pasos y una barra de avance:

1. Instalar Python.
2. Crear el entorno.
3. Instalar los paquetes de voz (MLX en Mac; PyTorch en Windows y Linux).
4. Abrir el laboratorio.

Luego se abre el laboratorio y los modelos de voz se bajan solos; cada modo muestra su porcentaje. Si se corta la conexión, la próxima vez continúa donde quedó.

Las veces siguientes, el laboratorio se abre en segundos.

## Si algo falla

La pantalla muestra qué pasó con dos botones:

- **Reintentar**: vuelve a intentar desde el paso que falló.
- **Abrir registro**: abre el archivo con el detalle, útil para pedir ayuda.

Los datos (Python, paquetes, modelos y registros) quedan en:

| Sistema | Carpeta |
|---|---|
| macOS | `~/Library/Application Support/Laboratorio de voz/laboratorio` |
| Windows | `%APPDATA%\Laboratorio de voz\laboratorio` |
| Linux | `~/.config/Laboratorio de voz/laboratorio` |

Para empezar de cero, cierra la aplicación y borra esa carpeta. Desinstalar la aplicación no la borra, así no tienes que volver a bajar los modelos.

## Para desarrollar

```sh
cd addons/laboratorio-voz/escritorio
npm ci
node scripts/bajar-uv.mjs          # uv para tu sistema (mac, win o linux)
npm start                          # abre la app con los archivos de ..
npx electron-builder --mac dir     # empaqueta sin crear el .dmg
```

Variables útiles al probar:

| Variable | Qué hace |
|---|---|
| `LAB_PYTHON` | Usa ese Python y se salta la instalación. |
| `LAB_DATOS` | Carpeta de los modelos (`$LAB_DATOS/modelos`). |
| `LAB_USERDATA` | Otra carpeta de datos, para probar la primera vez. |
| `LAB_DIR` | Otra carpeta con `servidor.py` y la interfaz. |
| `LAB_UV`, `LAB_REQUISITOS`, `LAB_BAJAR` | Otro uv, otro archivo de requisitos u otro script de modelos. |
| `LAB_SIN_MODELOS=1` | No baja modelos. |
| `LAB_ESPACIO_MIN_GB` | Espacio mínimo exigido (8 por defecto). |
| `LAB_PUERTO` | Puerto preferido (18820 por defecto; si está ocupado, usa uno libre). |

Los instaladores se construyen en GitHub Actions (`.github/workflows/laboratorio-voz-escritorio.yml`) al subir una etiqueta `voz-v*`, por ejemplo `voz-v1.0.0`.
