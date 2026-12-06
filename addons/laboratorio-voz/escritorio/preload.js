// Puente mínimo entre preparar.html y el proceso principal. Solo se expone en la pantalla local.
const { contextBridge, ipcRenderer } = require('electron');

if (location.protocol === 'file:') {
  contextBridge.exposeInMainWorld('laboratorio', {
    alEstado: (fn) => ipcRenderer.on('preparar:estado', (_e, datos) => fn(datos)),
    reintentar: () => ipcRenderer.invoke('preparar:reintentar'),
    abrirRegistro: () => ipcRenderer.invoke('preparar:registro'),
    abrirCarpeta: () => ipcRenderer.invoke('preparar:carpeta'),
  });
}
