// Laboratorio de voz · envoltorio de escritorio (Electron).
// Primera vez: instala Python con uv, crea el entorno, instala las dependencias, levanta servidor.py
// y abre su interfaz. Después: levanta el servidor y abre la interfaz directamente.
//
// Variables para desarrollo y pruebas:
//   LAB_PYTHON        Python ya listo (se salta uv y la instalación de dependencias).
//   LAB_DATOS         Carpeta de datos del laboratorio (modelos/). Por defecto, userData/laboratorio.
//   LAB_USERDATA      Carpeta userData alternativa (para probar la primera vez sin tocar la real).
//   LAB_UV            Ruta a un binario uv distinto del incluido.
//   LAB_REQUISITOS    Archivo de requisitos alternativo (para probar sin bajar mlx o torch).
//   LAB_BAJAR         Script alternativo a bajar_modelos.py.
//   LAB_SIN_MODELOS=1 No baja modelos.
//   LAB_DIR           Carpeta con servidor.py y la interfaz (por defecto, la incluida en la app).
//   LAB_ESPACIO_MIN_GB Espacio libre mínimo exigido (por defecto 8).
//   LAB_PUERTO        Puerto preferido (por defecto 18820; si está ocupado, uno libre).
const { app, BrowserWindow, ipcMain, shell, session, systemPreferences, dialog } = require('electron');
const { spawn, spawnSync } = require('node:child_process');
const crypto = require('node:crypto');
const fs = require('node:fs');
const net = require('node:net');
const path = require('node:path');
const http = require('node:http');

const ES_WIN = process.platform === 'win32';
const ES_MAC = process.platform === 'darwin';
const GB = 1024 ** 3;
const ESPACIO_NECESARIO = Number(process.env.LAB_ESPACIO_MIN_GB || 8) * GB;
const PYTHON_VERSION = '3.11';

if (process.env.LAB_USERDATA) app.setPath('userData', path.resolve(process.env.LAB_USERDATA));
// En Linux, el AppImage no puede usar el sandbox SUID de Chromium (y Ubuntu 24.04 bloquea los
// namespaces sin privilegios). La app solo carga su propia página local.
if (process.platform === 'linux' && process.env.APPIMAGE) app.commandLine.appendSwitch('no-sandbox');

if (!app.requestSingleInstanceLock()) {
  app.quit();
  process.exit(0);
}

// ── rutas ────────────────────────────────────────────────────────────
const LAB = process.env.LAB_DIR ? path.resolve(process.env.LAB_DIR) : app.isPackaged ? path.join(process.resourcesPath, 'laboratorio') : path.resolve(__dirname, '..');
const UV = process.env.LAB_UV || (app.isPackaged
  ? path.join(process.resourcesPath, 'uv', ES_WIN ? 'uv.exe' : 'uv')
  : path.join(__dirname, 'uv', { darwin: 'mac', win32: 'win', linux: 'linux' }[process.platform] || process.platform, ES_WIN ? 'uv.exe' : 'uv'));
const BASE = path.join(app.getPath('userData'), 'laboratorio');
const DATOS = process.env.LAB_DATOS ? path.resolve(process.env.LAB_DATOS) : BASE;
const VENV = path.join(BASE, 'entorno');
const PY_VENV = ES_WIN ? path.join(VENV, 'Scripts', 'python.exe') : path.join(VENV, 'bin', 'python');
const REGISTRO = path.join(BASE, 'registro.log');
const REGISTRO_MODELOS = path.join(BASE, 'modelos.log');
const SELLO = path.join(BASE, 'instalado.json');
const SELLO_MODELOS = path.join(BASE, 'modelos-listos.json');

const MOTOR = ES_MAC && process.arch === 'arm64' ? 'mlx' : 'torch';

let ventana = null;
let puerto = 0;
let saliendo = false;
let preparando = false;
const hijos = new Set();

// ── registro ─────────────────────────────────────────────────────────
function anotar(texto) {
  try {
    fs.mkdirSync(BASE, { recursive: true });
    fs.appendFileSync(REGISTRO, `[${new Date().toISOString()}] ${texto}\n`);
  } catch { /* sin registro no se detiene nada */ }
}

// ── comunicación con preparar.html ───────────────────────────────────
function avisar(datos) {
  if (ventana && !ventana.isDestroyed()) ventana.webContents.send('preparar:estado', datos);
}
function paso(id, estado, extra = {}) { avisar({ tipo: 'paso', id, estado, ...extra }); }

class ErrorVisible extends Error {
  constructor(titulo, detalle) { super(titulo); this.detalle = detalle || ''; }
}

// ── procesos hijos ───────────────────────────────────────────────────
function matar(hijo) {
  if (!hijo || hijo.exitCode !== null || hijo.killed) return;
  try {
    if (ES_WIN) spawnSync('taskkill', ['/pid', String(hijo.pid), '/t', '/f'], { windowsHide: true });
    else process.kill(-hijo.pid, 'SIGTERM');
  } catch {
    try { hijo.kill('SIGKILL'); } catch { /* ya terminó */ }
  }
}
function matarTodos() { for (const h of hijos) matar(h); hijos.clear(); }

function lanzar(comando, args, { env = {}, cwd = BASE, archivo = REGISTRO, alLinea } = {}) {
  fs.mkdirSync(path.dirname(archivo), { recursive: true });
  const salida = fs.createWriteStream(archivo, { flags: 'a' });
  salida.write(`[${new Date().toISOString()}] $ ${comando} ${args.join(' ')}\n`);
  const hijo = spawn(comando, args, {
    cwd,
    env: { ...process.env, ...env },
    windowsHide: true,
    detached: !ES_WIN, // grupo de procesos propio, para matar también a sus hijos
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  hijos.add(hijo);
  let resto = '';
  const leer = (trozo) => {
    salida.write(trozo);
    if (!alLinea) return;
    const lineas = (resto + trozo.toString()).split(/\r?\n|\r/);
    resto = lineas.pop();
    for (const l of lineas) if (l.trim()) alLinea(l.trim());
  };
  hijo.stdout.on('data', leer);
  hijo.stderr.on('data', leer);
  hijo.on('exit', () => { hijos.delete(hijo); salida.end(); });
  return hijo;
}

function correr(comando, args, opciones = {}) {
  return new Promise((resolver, rechazar) => {
    let ultima = '';
    const hijo = lanzar(comando, args, {
      ...opciones,
      alLinea: (l) => { ultima = l; opciones.alLinea?.(l); },
    });
    hijo.on('error', (e) => rechazar(new ErrorVisible('No se pudo ejecutar un paso de la instalación.', `${path.basename(comando)}: ${e.message}`)));
    hijo.on('exit', (codigo, senal) => {
      if (codigo === 0) resolver();
      else if (saliendo) rechazar(new ErrorVisible('Cancelado.'));
      else rechazar(new ErrorVisible(opciones.error || 'Un paso de la instalación falló.', ultima || `código ${codigo ?? senal}`));
    });
  });
}

// ── utilidades ───────────────────────────────────────────────────────
// Primero el puerto de siempre (la interfaz lo conoce); si está ocupado, cualquiera libre.
function probarPuerto(p) {
  return new Promise((resolver) => {
    const s = net.createServer();
    s.unref();
    s.on('error', () => resolver(0));
    s.listen(p, '127.0.0.1', () => { const libre = s.address().port; s.close(() => resolver(libre)); });
  });
}
async function puertoLibre() {
  const preferido = Number(process.env.LAB_PUERTO || 18820);
  return (await probarPuerto(preferido)) || (await probarPuerto(0));
}

function leerJSON(archivo) { try { return JSON.parse(fs.readFileSync(archivo, 'utf8')); } catch { return null; } }

function hayNvidia() {
  if (ES_MAC) return false;
  try { return spawnSync('nvidia-smi', ['-L'], { windowsHide: true, timeout: 8000 }).status === 0; } catch { return false; }
}

function archivoRequisitos() {
  if (process.env.LAB_REQUISITOS) return path.resolve(process.env.LAB_REQUISITOS);
  const candidatos = [path.join(LAB, `requirements-${MOTOR}.txt`), path.join(LAB, 'requirements.txt')];
  const hallado = candidatos.find((c) => fs.existsSync(c));
  if (!hallado) throw new ErrorVisible('Faltan archivos del laboratorio.', `No se encontró ${path.basename(candidatos[0])}. Vuelve a instalar la aplicación.`);
  return hallado;
}

function huella(archivo, extra) {
  const h = crypto.createHash('sha256');
  h.update(fs.readFileSync(archivo));
  h.update(JSON.stringify(extra));
  return h.digest('hex').slice(0, 16);
}

function espacioLibre(carpeta) {
  try {
    fs.mkdirSync(carpeta, { recursive: true });
    const s = fs.statfsSync(carpeta);
    return s.bavail * s.bsize;
  } catch { return Infinity; } // si no se puede medir, no bloquear
}
const enGB = (b) => (b / GB).toLocaleString('es-PE', { maximumFractionDigits: 1 });

function esperarServidor(p, limiteMs, servidor) {
  const fin = Date.now() + limiteMs;
  return new Promise((resolver, rechazar) => {
    const intentar = () => {
      if (servidor.exitCode !== null) {
        return rechazar(new ErrorVisible('El laboratorio se cerró al iniciar.', 'Revisa el registro para ver el detalle.'));
      }
      const pet = http.get({ host: '127.0.0.1', port: p, path: '/api/estado', timeout: 3000 }, (r) => {
        r.resume();
        if (r.statusCode === 200) resolver();
        else siguiente();
      });
      pet.on('error', siguiente);
      pet.on('timeout', () => { pet.destroy(); });
    };
    const siguiente = () => {
      if (Date.now() > fin) rechazar(new ErrorVisible('El laboratorio no respondió a tiempo.', 'Revisa el registro y vuelve a intentarlo.'));
      else setTimeout(intentar, 500);
    };
    intentar();
  });
}

// ── instalación ──────────────────────────────────────────────────────
async function instalar(requisitos, sello) {
  const libre = espacioLibre(DATOS);
  anotar(`espacio libre en ${DATOS}: ${enGB(libre)} GB`);
  if (libre < ESPACIO_NECESARIO && !leerJSON(SELLO_MODELOS)) {
    throw new ErrorVisible(
      'No hay espacio suficiente en el disco.',
      `El laboratorio necesita unos 8 GB libres para Python y los modelos de voz. Ahora hay ${enGB(libre)} GB libres. Libera espacio y pulsa «Reintentar».`,
    );
  }
  if (!fs.existsSync(UV)) throw new ErrorVisible('Falta el instalador interno (uv).', UV);

  const envUv = {
    UV_PYTHON_INSTALL_DIR: path.join(BASE, 'python'),
    UV_CACHE_DIR: path.join(BASE, 'cache'),
    UV_NO_CONFIG: '1',
    UV_PYTHON_PREFERENCE: 'only-managed',
    VIRTUAL_ENV: VENV,
  };

  paso('python', 'activo');
  await correr(UV, ['python', 'install', PYTHON_VERSION], { env: envUv, error: 'No se pudo instalar Python. Revisa tu conexión a internet.' });
  paso('python', 'listo');

  paso('entorno', 'activo');
  if (!fs.existsSync(PY_VENV)) {
    await correr(UV, ['venv', '--python', PYTHON_VERSION, VENV], { env: envUv, error: 'No se pudo crear el entorno de Python.' });
  }
  paso('entorno', 'listo');

  paso('paquetes', 'activo', { detalle: 'Preparando la lista de paquetes…' });
  let pedidos = 0;
  let bajados = 0;
  const alLinea = (l) => {
    if (/^Downloading\b/.test(l)) pedidos++;
    if (/^Downloaded\b/.test(l)) bajados++;
    const nombre = l.match(/^Download(?:ing|ed) (\S+)/)?.[1];
    const detalle = /^Resolved/.test(l) ? 'Lista de paquetes lista.'
      : /^(Prepared|Installed)/.test(l) ? 'Instalando paquetes…'
      : nombre ? `Bajando ${nombre}…` : null;
    avisar({ tipo: 'paquetes', fraccion: pedidos ? bajados / pedidos : null, detalle });
  };
  const pip = (args, error) => correr(UV, ['pip', 'install', '--python', PY_VENV, ...args], { env: envUv, alLinea, error });

  if (MOTOR === 'torch' && !process.env.LAB_REQUISITOS) {
    const indice = sello.aceleracion === 'cuda' ? 'https://download.pytorch.org/whl/cu124'
      : ES_MAC ? null : 'https://download.pytorch.org/whl/cpu';
    avisar({ tipo: 'paquetes', fraccion: null, detalle: sello.aceleracion === 'cuda' ? 'Bajando PyTorch para tu tarjeta NVIDIA…' : 'Bajando PyTorch…' });
    await pip(['torch', 'torchaudio', ...(indice ? ['--index-url', indice] : [])], 'No se pudo instalar PyTorch. Revisa tu conexión a internet.');
  }
  await pip(['-r', requisitos], 'No se pudieron instalar los paquetes del laboratorio. Revisa tu conexión a internet.');
  paso('paquetes', 'listo');
  fs.writeFileSync(SELLO, JSON.stringify(sello, null, 2));
  anotar(`instalación completa: ${JSON.stringify(sello)}`);
}

function bajarModelos(python) {
  if (process.env.LAB_SIN_MODELOS === '1' || leerJSON(SELLO_MODELOS)) return;
  const script = process.env.LAB_BAJAR ? path.resolve(process.env.LAB_BAJAR) : path.join(LAB, 'bajar_modelos.py');
  const hijo = lanzar(python, [script, '--motor', MOTOR], {
    cwd: LAB,
    archivo: REGISTRO_MODELOS,
    env: { LAB_DATOS: DATOS, PYTHONUNBUFFERED: '1', PYTHONDONTWRITEBYTECODE: '1' },
  });
  hijo.on('error', (e) => anotar(`no se pudo bajar los modelos: ${e.message}`));
  hijo.on('exit', (codigo) => {
    anotar(`bajar_modelos terminó con código ${codigo}`);
    if (codigo === 0) fs.writeFileSync(SELLO_MODELOS, JSON.stringify({ fecha: new Date().toISOString(), motor: MOTOR }));
  });
}

let servidor = null;
async function levantarServidor(python) {
  puerto = await puertoLibre();
  paso('servidor', 'activo');
  servidor = lanzar(python, [path.join(LAB, 'servidor.py')], {
    cwd: LAB,
    env: { PUERTO: String(puerto), LAB_DATOS: DATOS, LAB_MOTOR: 'auto', PYTHONUNBUFFERED: '1', PYTHONDONTWRITEBYTECODE: '1' },
  });
  const este = servidor;
  este.on('error', (e) => anotar(`servidor: ${e.message}`));
  este.on('exit', (codigo) => {
    anotar(`servidor terminó con código ${codigo}`);
    if (!saliendo && !preparando && este === servidor && ventana && !ventana.isDestroyed()) {
      mostrarError(new ErrorVisible('El laboratorio se detuvo.', 'Pulsa «Reintentar» para volver a abrirlo. Si se repite, revisa el registro.'));
    }
  });
  await esperarServidor(puerto, 180_000, este);
  paso('servidor', 'listo');
}

async function preparar() {
  if (preparando) return;
  preparando = true;
  matarTodos();
  servidor = null;
  try {
    await cargarPreparar();
    fs.mkdirSync(BASE, { recursive: true });
    fs.mkdirSync(DATOS, { recursive: true });
    anotar(`inicio v${app.getVersion()} · ${process.platform}/${process.arch} · motor ${MOTOR} · datos ${DATOS}`);

    let python = process.env.LAB_PYTHON ? path.resolve(process.env.LAB_PYTHON.replace(/^~(?=$|[\\/])/, app.getPath('home'))) : PY_VENV;
    if (!process.env.LAB_PYTHON) {
      const requisitos = archivoRequisitos();
      const aceleracion = MOTOR === 'torch' && hayNvidia() ? 'cuda' : MOTOR === 'mlx' ? 'mlx' : 'cpu';
      const sello = { version: app.getVersion(), motor: MOTOR, aceleracion, python: PYTHON_VERSION, requisitos: huella(requisitos, { MOTOR, aceleracion }) };
      const previo = leerJSON(SELLO);
      const vigente = previo && previo.requisitos === sello.requisitos && fs.existsSync(PY_VENV);
      avisar({ tipo: 'modo', primeraVez: !vigente, motor: MOTOR, aceleracion });
      if (!vigente) await instalar(requisitos, sello);
    } else {
      avisar({ tipo: 'modo', primeraVez: false, motor: MOTOR, aceleracion: 'externo' });
    }

    bajarModelos(python);
    await levantarServidor(python);
    preparando = false;
    await ventana.loadURL(`http://127.0.0.1:${puerto}/`);
  } catch (e) {
    preparando = false;
    if (saliendo) return;
    anotar(`error: ${e.message} ${e.detalle || ''}\n${e.stack || ''}`);
    mostrarError(e instanceof ErrorVisible ? e : new ErrorVisible('No se pudo preparar el laboratorio.', e.message));
  }
}

async function cargarPreparar() {
  const url = ventana.webContents.getURL();
  if (!url.startsWith('file:')) await ventana.loadFile(path.join(__dirname, 'preparar.html'));
}

async function mostrarError(e) {
  await cargarPreparar();
  avisar({ tipo: 'error', titulo: e.message, detalle: e.detalle || '' });
}

// ── ventana ──────────────────────────────────────────────────────────
function esLocal(url) {
  try {
    const u = new URL(url);
    return u.protocol === 'file:' || (u.hostname === '127.0.0.1' && Number(u.port) === puerto);
  } catch { return false; }
}

function crearVentana() {
  ventana = new BrowserWindow({
    width: 1100,
    height: 820,
    minWidth: 380,
    minHeight: 480,
    title: 'Laboratorio de voz',
    backgroundColor: '#F6F4FB',
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  ventana.once('ready-to-show', () => ventana.show());

  ventana.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  ventana.webContents.on('will-navigate', (ev, url) => {
    if (!esLocal(url)) {
      ev.preventDefault();
      if (/^https?:/.test(url)) shell.openExternal(url);
    }
  });
  ventana.on('closed', () => { ventana = null; });
  preparar();
}

function permisos() {
  const PERMITIDOS = new Set(['media', 'clipboard-sanitized-write', 'fullscreen']);
  session.defaultSession.setPermissionRequestHandler((wc, permiso, responder, detalles) => {
    const ok = PERMITIDOS.has(permiso) && esLocal(detalles.requestingUrl || wc.getURL());
    if (ok && permiso === 'media' && ES_MAC) {
      systemPreferences.askForMediaAccess('microphone').then(responder, () => responder(false));
      return;
    }
    responder(ok);
  });
  session.defaultSession.setPermissionCheckHandler((wc, permiso, origen) => PERMITIDOS.has(permiso) && esLocal(origen));
}

ipcMain.handle('preparar:reintentar', () => { preparar(); });
ipcMain.handle('preparar:registro', () => {
  if (!fs.existsSync(REGISTRO)) anotar('registro vacío');
  return shell.openPath(REGISTRO);
});
ipcMain.handle('preparar:carpeta', () => shell.openPath(BASE));

app.on('second-instance', () => {
  if (!ventana) return;
  if (ventana.isMinimized()) ventana.restore();
  ventana.focus();
});

app.whenReady().then(() => {
  permisos();
  crearVentana();
  app.on('activate', () => { if (!ventana) crearVentana(); });
});

app.on('window-all-closed', () => app.quit());
app.on('before-quit', () => { saliendo = true; matarTodos(); });
process.on('exit', matarTodos);
process.on('uncaughtException', (e) => {
  anotar(`excepción: ${e.stack || e}`);
  if (!saliendo) dialog.showErrorBox('Laboratorio de voz', e.message);
});
