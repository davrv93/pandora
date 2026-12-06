// SUSTITUTO de web/src/editor/Editor.jsx. Contrato: <Editor proyecto onCambio onExportar />.
// Solo deja recorrer el flujo: muestra el proyecto y un botón «Listo» que llama a onExportar(proyecto).
export default function Editor({ proyecto, onCambio, onExportar }) {
  const c = proyecto && proyecto.pistas.clips[0];
  return (
    <div class="sust-editor">
      <p class="etq">Editor (sustituto del shell)</p>
      <p>Formato {proyecto.formato} · {proyecto.duracion} s · {proyecto.pistas.clips.length} clip</p>
      <p class="etq">{c ? 'Clip ' + c.archivo_id : ''}</p>
      <div class="sust-fila">
        <button type="button" class="btn btn-suave" onClick={() => onCambio && onCambio({ ...proyecto, formato: proyecto.formato === '9:16' ? '1:1' : '9:16' })}>Cambiar formato</button>
        <button type="button" class="btn btn-pri" onClick={() => onExportar && onExportar(proyecto)}>Listo</button>
      </div>
    </div>
  );
}
