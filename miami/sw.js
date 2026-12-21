/* A página de Miami sem rede: guarda a página (cifrada, como está no sítio)
 * e as letras. Com rede, vai sempre buscar a versão nova; sem rede, ou se a
 * rede demorar mais de 4 segundos, serve a que guardou. */
const CAIXA = 'miami27-v1';
const PAGINA = '/miami';
const LETRAS = ['/fonts/fraunces.woff2', '/fonts/fraunces-italic.woff2', '/fonts/manrope.woff2'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CAIXA).then(c => c.addAll([PAGINA, ...LETRAS])).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith('miami27-') && k !== CAIXA).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

function comPrazo(pedido, ms) {
  return new Promise((ok, falha) => {
    const t = setTimeout(() => falha(new Error('lento')), ms);
    fetch(pedido).then(r => { clearTimeout(t); ok(r); }, err => { clearTimeout(t); falha(err); });
  });
}

self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (u.pathname === '/miami' || u.pathname === '/miami/' || u.pathname === '/miami/index.html') {
    e.respondWith(comPrazo(e.request, 4000)
      .then(r => { if (r.ok) { const copia = r.clone(); caches.open(CAIXA).then(c => c.put(PAGINA, copia)); } return r; })
      .catch(() => caches.match(PAGINA).then(r => r || Response.error())));
    return;
  }
  if (LETRAS.includes(u.pathname)) {
    e.respondWith(caches.match(u.pathname).then(r => r || fetch(e.request)));
  }
});
