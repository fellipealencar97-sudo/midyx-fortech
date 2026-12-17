const CACHE_NAME = 'midyx-static-v2'
const STATIC_PREFIX = '/_next/static/'

self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting())
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((cacheNames) => Promise.all(
        cacheNames.filter((cacheName) => cacheName !== CACHE_NAME).map((cacheName) => caches.delete(cacheName)),
      ))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)

  if (
    request.method !== 'GET' ||
    url.origin !== self.location.origin ||
    url.pathname.startsWith('/api/') ||
    url.hostname.endsWith('.supabase.co') ||
    request.headers.has('RSC') ||
    request.headers.has('Next-Action') ||
    request.headers.has('Next-Router-State-Tree')
  ) {
    return
  }

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(async () => {
        const offlineResponse = await fetch('/offline').catch(() => null)
        return offlineResponse || new Response(
          '<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Sem conexão | MIDYX</title><body style="margin:0;background:#0B0A10;color:#F8FAFC;font:16px sans-serif;display:grid;min-height:100vh;place-items:center"><main style="max-width:32rem;padding:2rem;background:#13121D;border-radius:1rem"><h1>Conexão interrompida</h1><p>A conexão com a internet ou com o servidor foi interrompida. As operações do CRM exigem conexão ativa. Por segurança, dados sensíveis não são armazenados offline.</p><button onclick="window.location.reload()" style="background:#7C3AED;color:white;border:0;border-radius:.5rem;padding:.75rem 1rem">Tentar novamente</button></main></body></html>',
          { headers: { 'Content-Type': 'text/html; charset=utf-8' } },
        )
      }),
    )
    return
  }

  const isStaticAsset = url.pathname.startsWith(STATIC_PREFIX)
  const isPwaIcon = url.pathname.startsWith('/icon/') ||
    url.pathname === '/apple-icon' ||
    url.pathname.startsWith('/apple-icon/') ||
    url.pathname === '/favicon.ico'

  if (!isStaticAsset && !isPwaIcon) return

  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cachedResponse = await cache.match(request)
      if (cachedResponse) return cachedResponse

      const response = await fetch(request)
      if (response.ok) await cache.put(request, response.clone())
      return response
    }),
  )
})
