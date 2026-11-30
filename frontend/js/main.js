import { api } from './core/session.js';
import './pages/login-page.js';
import './pages/dashboard-page.js';
import './pages/history-page.js';
import './pages/habits-page.js';

const root = document.getElementById('app');

// Rotas por hash (ADR 0019): o Voltar do navegador funciona e o servidor não precisa saber das páginas.
const ROUTES = { '#/historico': 'mr-history-page', '#/habitos': 'mr-habits-page' };

function show() {
  const page = api.hasSession() ? (ROUTES[location.hash] ?? 'mr-dashboard-page') : 'mr-login-page';
  root.replaceChildren(document.createElement(page));
  window.scrollTo(0, 0);
}

document.addEventListener('session:start', show);
document.addEventListener('session:end', show);
window.addEventListener('hashchange', show);
show();
