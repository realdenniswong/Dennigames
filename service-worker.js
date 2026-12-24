// Bump this version whenever a game or other cached file changes.
const CACHE_VERSION = "v8";
const CACHE_PREFIX = `dennis-mini-games:${self.registration.scope}:`;
const CACHE_NAME = `${CACHE_PREFIX}${CACHE_VERSION}`;
const APP_FILES = [
  "index.html",
  "styles.css",
  "app.js",
  "offline.js",
  "manifest.webmanifest",
  "icon.svg",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/apple-touch-icon.png",
  "games/shared/shell.css",
  "games/shared/share.js",
  "games/minesweeper/index.html",
  "games/minesweeper/styles.css",
  "games/minesweeper/game.js",
  "games/sudoku/index.html",
  "games/sudoku/styles.css",
  "games/sudoku/game.js",
  "games/flappy/index.html",
  "games/flappy/styles.css",
  "games/flappy/game.js",
  "games/snake/index.html",
  "games/snake/styles.css",
  "games/snake/game.js",
  "games/brain/index.html",
  "games/brain/styles.css",
  "games/brain/game.js",
  "games/math-sprint/index.html",
  "games/word-color/index.html",
  "games/cowboy-duel/index.html",
  "games/in-and-out/index.html",
  "games/in-and-out/styles.css",
  "games/in-and-out/game.js",
  "games/simon-said/index.html",
  "games/dtx-web/dist/index.html",
  "games/dtx-web/dist/style-v20.css",
  "games/dtx-web/dist/game-v20.js",
  "games/dtx-web/dist/parser-v20.js",
  "games/dtx-web/dist/touch-v20.js",
  "games/dtx-web/dist/THIRD_PARTY_LICENSE.txt",
  "games/dtx-web/dist/songs/quiet-horizon-chart.js",
  "games/dtx-web/dist/songs/quiet-horizon.zip",
  "games/lf2-web/favicon-32.png",
  "games/lf2-web/favicon.ico",
  "games/lf2-web/icon.svg",
  "games/lf2-web/index.html",
  "games/lf2-web/installer-store.js",
  "games/lf2-web/installer.js",
  "games/lf2-web/licenses/CONTENTS.txt",
  "games/lf2-web/licenses/LICENSE-OpenLF2.txt",
  "games/lf2-web/licenses/LICENSE-bzip2.txt",
  "games/lf2-web/licenses/LICENSE-ffmpeg-notes.txt",
  "games/lf2-web/licenses/LICENSE-ffmpeg.txt",
  "games/lf2-web/licenses/LICENSE-freetype.txt",
  "games/lf2-web/licenses/LICENSE-lua.txt",
  "games/lf2-web/licenses/LICENSE-sdl3-ttf.txt",
  "games/lf2-web/licenses/LICENSE-sdl3.txt",
  "games/lf2-web/licenses/LICENSE-zlib.txt",
  "games/lf2-web/licenses/THIRD-PARTY-NOTICES.md",
  "games/lf2-web/openlf2.data",
  "games/lf2-web/openlf2.js",
  "games/lf2-web/openlf2.wasm",
  "games/lf2-web/touch-controls/championship.lua",
  "games/lf2-web/touch-controls/gamepad.lua",
  "games/lf2-web/touch-controls/package.manifest",
  "games/lf2-web/touch-controls/picker.lua",
  "games/lf2-web/touch-controls/selection.lua",
  "games/lf2-web/web-controller/controls.lua",
  "games/lf2-web/web-controller/package.manifest",
];
const APP_URLS = APP_FILES.map((file) => new URL(file, self.registration.scope).href);
const APP_URL_SET = new Set(APP_URLS);
let download;

function downloadApp() {
  if (!download) {
    download = caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_URLS.map((url) => new Request(url, { cache: "reload" }))))
      .finally(() => { download = null; });
  }
  return download;
}

self.addEventListener("install", (event) => {
  // Installation succeeds only when the entire library is saved. Updates wait
  // until existing game tabs close, so a download never interrupts a game.
  event.waitUntil(downloadApp());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names
      .filter((name) => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME)
      .map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  // The HTML pages use version queries, and phone shortcuts may use directory
  // URLs. Both should resolve to the same fully downloaded files.
  url.search = "";
  url.hash = "";
  if (url.pathname.endsWith("/")) url.pathname += "index.html";
  if (!APP_URL_SET.has(url.href)) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    return (await cache.match(url.href)) || fetch(event.request);
  })());
});

self.addEventListener("message", (event) => {
  if (event.data?.type !== "PREPARE_OFFLINE" || !event.ports[0]) return;
  event.waitUntil((async () => {
    try {
      const cache = await caches.open(CACHE_NAME);
      const savedUrls = new Set((await cache.keys()).map((request) => request.url));
      // Re-download if the browser has removed any of the saved files.
      if (!APP_URLS.every((url) => savedUrls.has(url))) await downloadApp();
      event.ports[0].postMessage({ ready: true });
    } catch {
      event.ports[0].postMessage({ ready: false });
    }
  })());
});
