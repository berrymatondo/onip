/* Service worker ONIP Pilotage — fonctionnement hors ligne et connexions faibles.
 * - Ressources statiques (_next/static, polices, icônes) : cache d’abord (immuables).
 * - Pages : réseau d’abord avec délai court, repli sur la dernière version en cache.
 * - Tuiles de carte : cache d’abord, plafonné, pour réafficher les quartiers déjà consultés.
 * Les données métier sont conservées localement par l’application et synchronisées au retour du réseau.
 */
const VERSION = "onip-v5"
const STATIC = `${VERSION}-static`
const PAGES = `${VERSION}-pages`
const TILES = `${VERSION}-tiles`
const MAX_TILES = 600
const PRECACHE = ["/", "/tableau-de-bord", "/paie", "/formulaires", "/zones", "/registre", "/budget", "/icon.svg"]

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(PAGES).then((c) => Promise.allSettled(PRECACHE.map((u) => c.add(u)))).then(() => self.skipWaiting()))
})

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  )
})

const timeout = (ms) => new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), ms))

async function trim(name, max) {
  const c = await caches.open(name)
  const keys = await c.keys()
  for (let i = 0; i < keys.length - max; i++) await c.delete(keys[i])
}

self.addEventListener("fetch", (e) => {
  const req = e.request
  if (req.method !== "GET") return
  const url = new URL(req.url)

  if (/tile\.openstreetmap|opentopomap/.test(url.hostname)) {
    e.respondWith(
      caches.open(TILES).then(async (c) => {
        const hit = await c.match(req)
        if (hit) return hit
        try {
          const res = await fetch(req)
          if (res.ok || res.type === "opaque") {
            c.put(req, res.clone())
            trim(TILES, MAX_TILES)
          }
          return res
        } catch {
          return new Response("", { status: 504 })
        }
      })
    )
    return
  }
  if (url.origin !== self.location.origin) return

  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/ocr/") || /\.(?:woff2?|svg|png|jpg|ico)$/.test(url.pathname)) {
    e.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok) caches.open(STATIC).then((c) => c.put(req, res.clone()))
            return res
          })
      )
    )
    return
  }

  if (req.mode === "navigate" || req.headers.get("accept")?.includes("text/html") || req.headers.get("rsc")) {
    e.respondWith(
      Promise.race([fetch(req), timeout(4000)])
        .then((res) => {
          if (res.ok) caches.open(PAGES).then((c) => c.put(req, res.clone()))
          return res
        })
        .catch(async () => (await caches.match(req)) || (await caches.match("/tableau-de-bord")) || new Response("Hors ligne", { status: 503 }))
    )
  }
})
