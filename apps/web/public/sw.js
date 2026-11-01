/* SerialAnime service worker — Faz 0 iskeleti.
 *
 * Bilinçli olarak önbellekleme YAPMAZ. Precache/offline stratejisi Serwist ile eklenecek
 * (bkz. docs/adr/0002-faz0-service-worker.md). Şimdilik görevi:
 *  - Güncelleme istemi "Güncelle" dediğinde bekleyen sürümü devreye almak (SKIP_WAITING),
 *  - İstenirse tüm önbellekleri silmek (CLEAR_CACHES).
 */

self.addEventListener("install", () => {
  // Otomatik skipWaiting yok: yeni sürümü kullanıcı "Güncelle" ile onaylar.
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("message", (event) => {
  const type = event.data && event.data.type;

  if (type === "SKIP_WAITING") {
    self.skipWaiting();
  }

  if (type === "CLEAR_CACHES") {
    event.waitUntil(
      caches.keys().then((keys) => Promise.all(keys.map((key) => caches.delete(key)))),
    );
  }
});
