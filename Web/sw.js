// MonCubs offline + auto-update helper (the same idea as Pip's Treehouse).
// Online: always asks the website first, so players get the newest version as soon as it's published.
// Offline: plays the copy saved last time.
const CACHE = "moncubs-web";
const FILES = [
  "./", "index.html", "manifest.webmanifest", "logo.png", "favicon.png", "icons/icon-192.png", "icons/icon-512.png", "icons/icon-maskable-512.png",
  "data/moncubs.json", "data/maps.json", "data/items.json", "data/people.json",
  "js/engine.js", "js/NetRandom.js", "js/GameData.js", "js/WorldData.js", "js/Items.js", "js/SpriteFactory.js", "js/SpriteFactory.Design.js", "js/SpriteFactory.Overworld.js",
  "js/ChipMusic.js", "js/GameManager.js", "js/GameManager.UI.js", "js/GameManager.Audio.js", "js/GameManager.Fx.js", "js/GameManager.Battle.js",
  "js/GameManager.Extras.js", "js/GameManager.DayCare.js", "js/GameManager.Intro.js", "js/GameManager.Opening.js", "js/GameManager.Scene.js", "js/GameManager.Details.js", "js/GameManager.Field.js", "js/GameManager.Activities.js", "js/GameManager.Multi.js", "js/SpriteFactory.Field.js", "js/GameManager.Screens.js", "js/SpriteFactory.Battle.js", "js/SpriteFactory.RegionMap.js",
];

self.addEventListener("install", (e) => {
  // save the whole game straight away, so it works offline after the very first visit
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).catch(() => {}));
  self.skipWaiting();
});

self.addEventListener("activate", (e) => { e.waitUntil(self.clients.claim()); });

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    fetch(req, { cache: "no-cache" })
      .then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
        return res;
      })
      .catch(() => caches.match(req, { ignoreSearch: true }).then((hit) => hit || caches.match("index.html")))
  );
});
