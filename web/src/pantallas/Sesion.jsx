// Sin sesión del LMS (401 sin_sesion): pantalla amable con «Entrar».
import { Pantalla } from '../ui/Pantalla.jsx';
import { MimeV } from '../ui/modulos.jsx';

export default function Sesion({ entrar }) {
  return (
    <Pantalla titulo="Pandora" chip={false}
      pie={<a class="btn btn-pri" href={entrar}>Entrar</a>}>
      <div class="centrado">
        <MimeV estado="saluda" tam={96} />
        <h1 class="titulo">Entra para crear</h1>
        <p class="sub-t">Pandora usa tu cuenta de JMD Learning. Entra y vuelves justo aquí.</p>
      </div>
    </Pantalla>
  );
}
