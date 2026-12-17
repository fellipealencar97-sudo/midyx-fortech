const CACHE_NAME = 'midyx-static-v1'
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
    request.mode === 'navigate' ||
    request.headers.has('RSC') ||
    request.headers.has('Next-Action') ||
    request.headers.has('Next-Router-State-Tree')
  ) {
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
