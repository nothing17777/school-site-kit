// Offline support. Network first, so visitors see a new emergency banner rather than a saved page.
declare const VERSION: string;
declare const FILES: string[];
const worker = self as unknown as {
  registration: { scope: string };
  skipWaiting(): Promise<void>;
  clients: { claim(): Promise<void> };
  addEventListener(type: string, listener: (event: any) => void): void;
};

// Other sites may share this web address (as on GitHub Pages), so the cache name includes our folder.
const PREFIX = `site ${worker.registration.scope} `;
const NAME = PREFIX + VERSION;

worker.addEventListener('install', (event) => {
  // "reload" skips the browser's ordinary cache, which may still hold yesterday's pages.
  const fresh = FILES.map((url) => new Request(url, { cache: 'reload' }));
  event.waitUntil(caches.open(NAME).then((cache) => cache.addAll(fresh)).then(() => worker.skipWaiting()));
});

worker.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys()
    .then((names) => Promise.all(names.filter((n) => n.startsWith(PREFIX) && n !== NAME).map((n) => caches.delete(n))))
    .then(() => worker.clients.claim()));
});

async function answer(request: Request): Promise<Response> {
  const cache = await caches.open(NAME);
  const saved = await cache.match(request, { ignoreSearch: true });
  try {
    // With a saved copy to fall back on, do not keep a parent waiting more than a few seconds.
    return await fetch(request, saved ? { signal: AbortSignal.timeout(4000) } : {});
  } catch {
    return saved ?? Response.error();
  }
}

worker.addEventListener('fetch', (event) => {
  const request: Request = event.request;
  if (request.method === 'GET' && request.url.startsWith(worker.registration.scope)) event.respondWith(answer(request));
});
