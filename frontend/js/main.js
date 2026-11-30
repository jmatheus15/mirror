import { api } from './core/session.js';
import './pages/login-page.js';
import './pages/dashboard-page.js';
import './pages/history-page.js';
import './pages/habits-page.js';

const root = document.getElementById('app');

// Rotas por hash (ADR 0019): o Voltar do navegador funciona e o servidor não precisa saber das páginas.
const ROUTES = { '#/historico': 'mr-history-page', '#/habitos': 'mr-habits-page' };

// A sessão está num cookie HttpOnly que o JavaScript não lê (ADR 0023): a resposta de /api/me decide.
let signedIn = false;

function show() {
  const page = signedIn ? (ROUTES[location.hash] ?? 'mr-dashboard-page') : 'mr-login-page';
  root.replaceChildren(document.createElement(page));
  window.scrollTo(0, 0);
}

document.addEventListener('session:start', () => { signedIn = true; show(); });
document.addEventListener('session:end', () => { signedIn = false; show(); });
window.addEventListener('hashchange', show);

// Versões antigas guardavam o token no localStorage; não deve sobrar nada lá.
try { localStorage.removeItem('mirror.token'); } catch { /* armazenamento bloqueado: nada a limpar */ }

// PWA (ADR 0024): funciona sem service worker; ele só permite instalar e abrir offline.
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});

// Sem rede (ou erro do servidor) não quer dizer sem sessão: abre o painel, que mostra o erro de conexão.
signedIn = await api.currentUser().then(Boolean, () => true);
show();
