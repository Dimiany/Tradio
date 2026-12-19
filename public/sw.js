// Cache only a static, account-independent launch screen. Embedding it
// avoids a same-origin API fetch under the production connect-src policy.
const cacheName = "tradio-shell-v2";
const shell = `<!doctype html>
<html lang="el"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Tradio · Offline</title>
<style>
body{background:#17102b;color:#fff;font:1.15rem/1.5 system-ui;margin:0}
header{background:#17102b;color:#fff;border-bottom:1px solid rgba(255,255,255,.12);padding:1rem 5%;font-size:1.6rem;font-weight:bold}
main{margin:12vh auto;padding:1rem;max-width:28rem}
p{color:#a9b6cc}a{color:#fff;font-weight:bold}
</style>
<header>Tradio</header>
<main><h1>Εκτός σύνδεσης</h1>
<p>Συνδέσου στο διαδίκτυο για να ανοίξεις τη συλλογή σου.</p>
<p lang="en">You're offline. Reconnect to open your collection.</p>
<a href="/">Δοκίμασε ξανά · <span lang="en">Retry</span></a></main></html>`;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(cacheName)
      .then((cache) =>
        cache.put(
          "/",
          new Response(shell, {
            headers: { "Content-Type": "text/html; charset=utf-8" },
          }),
        ),
      ),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (key.startsWith("tradio-shell-") && key !== cacheName)
          await caches.delete(key);
      }
      if (self.registration.navigationPreload)
        await self.registration.navigationPreload.enable();
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (
    request.method !== "GET" ||
    request.mode !== "navigate" ||
    request.url !== self.location.origin + "/"
  )
    return;
  event.respondWith(
    (async () => {
      try {
        return (await event.preloadResponse) || (await fetch(request));
      } catch {
        return (await caches.open(cacheName)).match("/");
      }
    })(),
  );
});
