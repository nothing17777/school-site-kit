const VERSION="fb299f335b5d";
const FILES=["./","index.html","news.html","calendar.html","today.html","lunch.html","staff.html","documents.html","contact.html","search.html","news/2026-12-15-winter-break.html","news/2026-11-30-garden-helpers.html","news/2026-10-20-library-hours.html","documents/family-handbook.html","calendar.ics","assets/search-en.json","es/index.html","es/news.html","es/calendar.html","es/today.html","es/lunch.html","es/staff.html","es/documents.html","es/contact.html","es/search.html","es/news/2026-12-15-winter-break.html","es/news/2026-11-30-garden-helpers.html","es/news/2026-10-20-library-hours.html","es/documents/family-handbook.html","es/calendar.ics","assets/search-es.json","assets/style.css","assets/icon.svg","assets/flag.js","assets/menu.js","assets/today.js","assets/calendar.js","assets/staff.js","assets/find.js","assets/time.js","assets/search.js","files/supply-list.txt","files/supply-list.es.txt"];
// Offline support. Network first, so visitors see a new emergency banner rather than a saved page.
                              
                              
const worker = self                
                                  
                               
                                      
                                                                       
 ;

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

async function answer(request         )                    {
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
  const request          = event.request;
  if (request.method === 'GET' && request.url.startsWith(worker.registration.scope)) event.respondWith(answer(request));
});
