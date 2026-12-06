// SUSTITUTO de web/src/mime/Mime.jsx mientras el agente de Mime no lo entrega. Mismo contrato: <Mime estado tam />.
// El shell usa el real en cuanto existe (ver ui/modulos.jsx). Dibujo mínimo: arpa violeta con cuerpo dorado.
export function Mime({ estado = 'reposo', tam = 96 }) {
  const feliz = estado === 'celebra' || estado === 'saluda';
  const duda = estado === 'duda' || estado === 'error';
  return (
    <svg class="mime-sust" data-estado={estado} width={tam} height={tam} viewBox="0 0 120 120" aria-hidden="true" focusable="false">
      <ellipse cx="72" cy="113.6" rx="38" ry="3.6" fill="#24162F" opacity=".18"/>
      <path d="M31 106C23 84 21 52 26 22C33 10 47 11 56 19C63 25 74 25 82 20C86 17.5 89 15 93 13" fill="none" stroke="#6A52E0" stroke-width="5" stroke-linecap="round"/>
      <g stroke="#B9ACFF" stroke-width="1.2">{[40, 47, 53, 60, 66, 73].map((x) => <path key={x} d={`M${x} 20V${88 - (x - 40) * 0.9}`}/>)}</g>
      <path d="M93 12C101 12 107 22 109.5 36C112.5 56 113 80 106 96C99 109 82 112.5 64 111.5C50 110.8 40 108.6 36 104C32.5 100 34 95.5 38 92C52 76 62 64 70 52C77 41 80 33 84 24C86 17 88.5 12 93 12Z" fill="#F5BD55" stroke="#24162F" stroke-width="2.4" stroke-linejoin="round"/>
      <g fill="#24162F" stroke="#24162F" stroke-width="2.2" stroke-linecap="round">
        {feliz
          ? <><path fill="none" d="M77 82Q82 76 87 82M89 82Q94 76 99 82"/></>
          : <><ellipse cx="82.5" cy="80" rx="3.6" ry={duda ? 3.6 : 5} stroke="none"/><ellipse cx="93" cy="80" rx="3.6" ry={duda ? 3.6 : 5} stroke="none"/></>}
        <path fill="none" d={duda ? 'M84 91Q88 89 92 91' : 'M84 90Q88 94 92 90'} stroke-width="1.8"/>
      </g>
      <ellipse cx="77" cy="88" rx="4" ry="2.6" fill="#FF8FB6" opacity=".8"/><ellipse cx="99" cy="88" rx="4" ry="2.6" fill="#FF8FB6" opacity=".8"/>
    </svg>
  );
}
export default Mime;
