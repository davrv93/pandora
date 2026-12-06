import { render } from 'preact';
import './ui/tokens.css';
import './ui/base.css';
import './ui/ui.css';
import { aplicarTema } from './estado.js';
import { iniciarApi } from './api/index.js';
import { App } from './app.jsx';

aplicarTema();
iniciarApi().then(() => render(<App />, document.getElementById('app')));
