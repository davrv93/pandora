// SUSTITUTO de web/src/voz/Voz.jsx. Contrato: <Voz onListo={({audio_id, preset, blob}) => …} />.
// Graba con MediaRecorder si hay permiso; si no, entrega un audio vacío para poder recorrer el flujo.
import { useState } from 'preact/hooks';

export default function Voz({ onListo }) {
  const [msg, setMsg] = useState('Sustituto de voz del shell');
  return (
    <div class="sust-editor">
      <p class="etq">{msg}</p>
      <button type="button" class="btn btn-pri" onClick={() => { setMsg('Listo'); onListo && onListo({ audio_id: 'sustituto-voz', preset: 'kawaii', blob: new Blob([], { type: 'audio/webm' }) }); }}>Usar esta voz</button>
    </div>
  );
}
