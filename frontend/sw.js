// Service worker do PWA (ADR 0024): permite instalar e abrir a interface sem conexão.
// Arquivos do site: rede primeiro (sempre a versão nova) e cópia em cache para quando estiver offline.
// /api nunca passa pelo cache: são dados pessoais e precisam estar sempre atualizados.

const CACHE = 'mirror-v1';

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) if (name !== CACHE) await caches.delete(name);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;

  event.respondWith((async () => {
    try {
      const response = await fetch(event.request);
      if (response.ok) (await caches.open(CACHE)).put(event.request, response.clone());
      return response;
    } catch {
      const cached = await caches.match(event.request);
      if (cached) return cached;
      // Página pedida offline e nunca vista: entrega o app, que mostra "Sem conexão com o servidor."
      if (event.request.mode === 'navigate') return (await caches.match('/')) ?? Response.error();
      return Response.error();
    }
  })());
});
