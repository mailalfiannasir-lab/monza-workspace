// Monza Workspace – versi website: simpan tampilan di HP/laptop agar website tetap bisa dibuka tanpa internet (W6).
// Data tidak disimpan di sini (data ada di IndexedDB oleh monza-web.js; login & OneDrive tidak pernah disimpan).
// VERSI & daftar FILES diisi otomatis oleh web/build.py.
const VERSI = 'monza-workspace-18.5.0-Online-V1.2';
const FILES = ["./", "app.js", "flowchart.html", "fonts/manrope-latin-400-normal.woff2", "fonts/manrope-latin-500-normal.woff2", "fonts/manrope-latin-600-normal.woff2", "fonts/manrope-latin-700-normal.woff2", "fonts/manrope-latin-800-normal.woff2", "icon-180.png", "icon-512.png", "icon.png", "img/logo-cream.png", "img/logo-red.png", "index.html", "invoice.html", "lib/html2canvas.min.js", "lib/jspdf.umd.min.js", "lib/qrcode.js", "lib/scrypt.js", "manifest.webmanifest", "shim.js", "web/invoice-web.css", "web/monza-web.js", "web/web.css", "welcome.js"];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSI).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
// Hanya membersihkan simpanan website sendiri (Monza Workspace iPhone lama di alamat yang sama memakai nama 'monza-iphone-…')
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('monza-workspace-') && k !== VERSI).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith(new URL(self.registration.scope).pathname)) return;
  // coba internet dulu (versi baru langsung masuk); bila gagal pakai simpanan; halaman apa pun → index.html simpanan
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open(VERSI).then(k => k.put(e.request, c)); } return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || (e.request.mode === 'navigate' ? caches.match('index.html', { ignoreSearch: true }) : Response.error()))));
});
