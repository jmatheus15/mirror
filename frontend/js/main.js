import { api } from './core/session.js';
import './pages/login-page.js';
import './pages/dashboard-page.js';

const root = document.getElementById('app');

// Sem roteador (ADR 0009): com token mostra o painel, sem token mostra o login.
function show() {
  root.replaceChildren(document.createElement(api.hasSession() ? 'mr-dashboard-page' : 'mr-login-page'));
}

document.addEventListener('session:start', show);
document.addEventListener('session:end', show);
show();
