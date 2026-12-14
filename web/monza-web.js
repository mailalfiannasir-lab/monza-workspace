// Monza Workspace – versi website (tahap W1: lihat saja)
// Pengganti "pintu" window.monza milik aplikasi desktop (preload.js + main.js) untuk browser.
// Layar (app/*.html, app.js) dipakai apa adanya; yang berbeda hanya asal data:
//   desktop  → folder OneDrive di laptop (Electron)
//   website  → folder OneDrive yang sama, dibaca lewat login Microsoft (Microsoft Graph)
// Data disimpan juga di browser (IndexedDB) sehingga halaman cepat terbuka dan tetap bisa dilihat tanpa internet;
// setiap pembaruan hanya mengambil berkas yang berubah (Graph delta).
'use strict';
(() => {
const VERSI_WEB = 'W1 (lihat saja)';
const CLIENT_ID = '66b0fb81-0a13-4e69-87b8-b8c94c04b9b9'; // aplikasi Microsoft "Monza Workspace iPhone" (alamat balik …/monza-workspace/ ditambah 14 Des 2026)
const AUTH = 'https://login.microsoftonline.com/consumers/oauth2/v2.0/';
const SCOPE = 'Files.ReadWrite offline_access';
const G = 'https://graph.microsoft.com/v1.0';
const FOLDER_DEF = '2. Areas/Bussiness/Monza Coffee/Monza Coffee App/Monza Coffe Workspace App/Data Aplikasi';
window.MONZA_LIHAT = true; // W1: semua menu hanya dilihat (app.js boleh())

// ---------- Aturan data (salinan main.js) ----------
const COLS = {
  events: { dir: 'commerce/events' }, paket: { dir: 'commerce/paket' }, klien: { dir: 'commerce/klien' },
  penawaran: { dir: 'commerce/penawaran' }, promo: { dir: 'commerce/promo' },
  bahan: { dir: 'operation/bahan' }, menu: { dir: 'operation/menu' }, closing: { dir: 'operation/closing' },
  setkemasan: { dir: 'operation/setkemasan' }, peralatan: { dir: 'operation/peralatan' }, persiapan: { dir: 'operation/persiapan' },
  kas: { dir: 'finance/kas' }, hargajual: { dir: 'finance/hargajual' }, invoices: { dir: 'finance/invoices', key: r => r.no }
};
const PROFIL = 'pengaturan/profil.json', AKUN = 'pengaturan/akun.json', MIGRASI = 'pengaturan/migrasi-v14.json';
const DOCS = { kas: 'finance/dompet.json' };
const DIRS = new Set(Object.values(COLS).map(c => c.dir));
const FILES = new Set([PROFIL, AKUN, MIGRASI, ...Object.values(DOCS)]);
const safeId = id => String(id || 'tanpa-nomor').replace(/[^A-Za-z0-9_-]/g, '-').slice(0, 120);
const keyOf = (col, r) => safeId(COLS[col].key ? COLS[col].key(r) : r.id);
const DITOLAK = { ok: false, code: 'denied', msg: 'Website masih tahap lihat saja. Simpan lewat aplikasi laptop atau iPhone.' };
const HP = /iPhone|iPad|Android|Mobile/i.test(navigator.userAgent);
const DEVICE = 'Website' + (HP ? ' (HP)' : '');

// ---------- Penyimpanan kecil di browser ----------
const LS = {
  get: (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* penuh / mode privat */ } },
  del: k => { try { localStorage.removeItem(k); } catch (e) { /* abaikan */ } }
};
const SS = {
  get: (k, d) => { try { const v = sessionStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set: (k, v) => { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* abaikan */ } },
  del: k => { try { sessionStorage.removeItem(k); } catch (e) { /* abaikan */ } }
};
const K_TOK = 'mzw_tok', K_PKCE = 'mzw_pkce', K_CFG = 'mzw_cfg', K_SESI = 'mzw_sesi';
const CFG = { folder: FOLDER_DEF, ...LS.get(K_CFG, {}) };

const IDB = (() => {
  let dbp = null;
  const open = () => dbp || (dbp = new Promise((res, rej) => {
    const r = indexedDB.open('monza-workspace', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  }));
  const tx = async (mode, f) => { const db = await open(); return new Promise((res, rej) => { const t = db.transaction('kv', mode); const st = t.objectStore('kv'); const q = f(st); t.oncomplete = () => res(q && q.result); t.onerror = () => rej(t.error); }); };
  return { get: k => tx('readonly', s => s.get(k)).catch(() => undefined), set: (k, v) => tx('readwrite', s => s.put(v, k)).catch(() => null), del: k => tx('readwrite', s => s.delete(k)).catch(() => null) };
})();

// ---------- Login Microsoft (PKCE, sama dengan Monza Workspace iPhone) ----------
const redirectUri = () => location.origin + location.pathname.replace(/index\.html$/, '');
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
async function msLogin() {
  const ver = b64u(crypto.getRandomValues(new Uint8Array(48))), state = b64u(crypto.getRandomValues(new Uint8Array(16)));
  const ch = b64u(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ver)));
  LS.set(K_PKCE, { ver, state, hash: location.hash, t: Date.now() });
  const q = new URLSearchParams({ client_id: CLIENT_ID, response_type: 'code', redirect_uri: redirectUri(), scope: SCOPE, code_challenge: ch, code_challenge_method: 'S256', state, response_mode: 'query', prompt: 'select_account' });
  location.href = AUTH + 'authorize?' + q;
}
async function tokenReq(body) {
  const r = await fetch(AUTH + 'token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: CLIENT_ID, scope: SCOPE, ...body }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.access_token) { const e = new Error(j.error_description ? j.error_description.split('\r\n')[0] : 'Login Microsoft gagal.'); e.auth = true; throw e; }
  const tok = { at: j.access_token, exp: Date.now() + (j.expires_in - 120) * 1000, rt: j.refresh_token || '' };
  LS.set(K_TOK, tok); return tok;
}
async function msBalik() { // kembali dari halaman login Microsoft
  const q = new URLSearchParams(location.search); if (!q.get('code') && !q.get('error')) return null;
  const p = LS.get(K_PKCE, null); LS.del(K_PKCE);
  history.replaceState(null, '', redirectUri() + ((p && p.hash) || location.hash));
  if (q.get('error')) return 'Login Microsoft dibatalkan: ' + (q.get('error_description') || q.get('error')).slice(0, 160);
  if (!p || p.state !== q.get('state')) return 'Login tidak bisa diselesaikan (sesi login berbeda). Coba lagi.';
  try { await tokenReq({ grant_type: 'authorization_code', code: q.get('code'), redirect_uri: redirectUri(), code_verifier: p.ver }); return ''; }
  catch (e) { return e.message; }
}
let tokP = null;
async function token() {
  const t = LS.get(K_TOK, null); if (!t) return null;
  if (t.at && t.exp > Date.now()) return t.at;
  if (!t.rt) return null;
  if (!tokP) tokP = tokenReq({ grant_type: 'refresh_token', refresh_token: t.rt }).then(x => x.at, e => { if (e.auth) LS.del(K_TOK); throw e; }).finally(() => { tokP = null; });
  return tokP;
}
async function gFetch(url, opt = {}) {
  const at = await token(); if (!at) { const e = new Error('Sesi Microsoft habis.'); e.auth = true; throw e; }
  const r = await fetch(url, { ...opt, headers: { ...(opt.headers || {}), Authorization: 'Bearer ' + at } });
  if (r.status === 401) { const t = LS.get(K_TOK, null); if (t) { t.exp = 0; LS.set(K_TOK, t); } const e = new Error('Sesi Microsoft habis.'); e.auth = true; throw e; }
  return r;
}
const pathUrl = p => G + '/me/drive/root:/' + p.split('/').filter(Boolean).map(encodeURIComponent).join('/');

// ---------- Salinan data di browser + sinkron (delta: hanya berkas yang berubah) ----------
// S = { folder, root, delta, items: { id: { n: nama, p: id induk, f: folder?, e: versi } }, data: { id: isi JSON | {_rusak} }, waktu }
let S = null, SYNC_P = null, LAST = 0, ONLINE = true;
const kosong = () => ({ folder: CFG.folder, root: null, delta: null, items: {}, data: {}, waktu: null });
const relOf = id => { const seg = []; let x = id, n = 0; while (x && x !== S.root && n++ < 40) { const it = S.items[x]; if (!it) return null; seg.unshift(it.n); x = it.p; } return x === S.root ? seg.join('/') : null; };
const perlu = rel => !!rel && /\.json$/.test(rel) && !rel.includes('.tmp-') && (FILES.has(rel) || DIRS.has(rel.slice(0, rel.lastIndexOf('/'))));
let IDX = null; // rel → id
const buatIdx = () => { IDX = new Map(); for (const id in S.items) if (!S.items[id].f) { const r = relOf(id); if (r) IDX.set(r, id); } };
const baca = rel => { const id = IDX && IDX.get(rel); return id ? S.data[id] : undefined; };

async function ambilIsi(ids, prog) {
  let i = 0, sel = 0; const tot = ids.length;
  const kerja = async () => {
    while (i < ids.length) {
      const id = ids[i++];
      try {
        const r = await gFetch(G + '/me/drive/items/' + id + '/content');
        if (r.ok) { const t = await r.text(); try { S.data[id] = JSON.parse(t); } catch (e) { S.data[id] = { _rusak: true }; } }
        else if (r.status === 404) delete S.data[id];
      } catch (e) { if (e.auth) throw e; /* jaringan putus: biarkan, diulang saat sinkron berikutnya */ S.items[id] && (S.items[id].e = ''); }
      sel++; prog && prog(sel, tot);
    }
  };
  await Promise.all(Array.from({ length: Math.min(10, ids.length) }, kerja));
}
async function sinkron(prog) {
  if (SYNC_P) return SYNC_P;
  SYNC_P = (async () => {
    const t0 = performance.now();
    if (!S || S.folder !== CFG.folder) S = kosong();
    if (!S.root) {
      const r = await gFetch(pathUrl(CFG.folder) + '?$select=id,name');
      if (r.status === 404) throw new Error('Folder data tidak ditemukan di OneDrive: ' + CFG.folder);
      if (!r.ok) throw new Error('OneDrive menolak (' + r.status + ').');
      S.root = (await r.json()).id;
    }
    let url = S.delta || (G + '/me/drive/items/' + S.root + '/delta'), berubah = new Set(), hapus = 0, n = 0;
    const lama = {}; for (const id in S.items) lama[id] = S.items[id].e;
    while (url) {
      const r = await gFetch(url);
      if (r.status === 410) { S = kosong(); S.root = null; SYNC_P = null; return sinkron(prog); } // token delta kedaluwarsa → ambil ulang semua
      if (!r.ok) throw new Error('OneDrive menolak (' + r.status + ').');
      const j = await r.json();
      for (const it of (j.value || [])) {
        n++;
        if (it.id === S.root) continue;
        if (it.deleted) { if (S.items[it.id]) { delete S.items[it.id]; delete S.data[it.id]; hapus++; } continue; }
        S.items[it.id] = { n: it.name, p: it.parentReference && it.parentReference.id, f: !!it.folder, e: it.cTag || it.eTag || '' };
        if (!it.folder && lama[it.id] !== S.items[it.id].e) berubah.add(it.id);
      }
      prog && prog(0, 0, n);
      url = j['@odata.nextLink'] || '';
      if (j['@odata.deltaLink']) S.delta = j['@odata.deltaLink'];
    }
    buatIdx();
    const ambil = [...berubah].filter(id => perlu(relOf(id)) || (id in S.data));
    for (const id in S.data) if (!S.items[id] || !perlu(relOf(id))) delete S.data[id];
    await ambilIsi(ambil.filter(id => perlu(relOf(id))), prog);
    S.waktu = new Date().toISOString();
    await IDB.set('S', S);
    LAST = Date.now(); ONLINE = true; statusBar();
    const ms = Math.round(performance.now() - t0);
    console.log(`[Monza web] sinkron ${ms} ms – ${n} catatan delta, ${ambil.length} berkas diambil, ${hapus} dihapus`);
    STAT = { ms, delta: n, ambil: ambil.length, hapus, total: IDX ? [...IDX.keys()].filter(perlu).length : 0, waktu: S.waktu };
    return ambil.length + hapus > 0;
  })().finally(() => { SYNC_P = null; });
  return SYNC_P;
}
let STAT = null;

// ---------- Layar website: masuk Microsoft & memuat ----------
const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function layar(html) {
  let g = $('#mzw'); if (!g) { g = document.createElement('div'); g.id = 'mzw'; document.body.appendChild(g); }
  g.innerHTML = `<div class="mzw-card"><img src="img/logo-red.png" alt="Monza Coffee" class="mzw-logo"><div class="mzw-tag">Workspace · versi website</div>${html}<div class="mzw-foot">Versi ${esc(VERSI_WEB)} · data tetap di OneDrive Monza</div></div>`;
  return g;
}
const tutupLayar = () => { const g = $('#mzw'); if (g) g.remove(); };
function layarMasuk(pesan) {
  const g = layar(`<h1>Masuk dengan Microsoft</h1>
    <p class="lead">Website ini membaca folder data Monza di OneDrive. Masuk dengan akun Microsoft pemilik folder (yang sama dengan Monza Workspace iPhone).</p>
    ${pesan ? `<div class="mzw-err">${esc(pesan)}</div>` : ''}
    <button class="btn pri mzw-btn" id="mzwMs">Masuk dengan Microsoft</button>
    <p class="hint">Sesudah itu, masuk lagi dengan nama &amp; kata sandi Monza seperti di laptop.</p>`);
  g.querySelector('#mzwMs').onclick = () => msLogin();
}
function layarMuat(t) { const g = $('#mzw') && $('#mzw .mzw-prog') ? $('#mzw') : layar(`<h1>Menyiapkan data</h1><p class="lead">Pertama kali dibuka di perangkat ini, semua data diambil dari OneDrive. Berikutnya hanya yang berubah, jadi jauh lebih cepat.</p><div class="mzw-prog"><i></i></div><p class="hint" id="mzwT"></p>`); const e = g.querySelector('#mzwT'); if (e) e.textContent = t; }
const progres = (a, b, n) => {
  if (b) { const bar = $('#mzw .mzw-prog i'); if (bar) bar.style.width = Math.round(a / b * 100) + '%'; layarMuat(`Mengambil berkas ${a} dari ${b}…`); }
  else if (n) layarMuat(`Membaca daftar berkas… ${n}`);
};

// Pita status kecil (waktu data & tanpa internet)
function statusBar() {
  let b = $('#mzwBar'); if (!b) { b = document.createElement('div'); b.id = 'mzwBar'; document.body.appendChild(b); b.onclick = () => segarkan(true); }
  const t = S && S.waktu ? new Date(S.waktu) : null;
  const jam = t ? t.toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—';
  b.className = ONLINE ? '' : 'off';
  b.innerHTML = `<b>Lihat saja</b> · ${ONLINE ? 'Data ' + esc(jam) : 'Tanpa internet – data ' + esc(jam)} <span title="Ambil data terbaru">↻</span>`;
}

// ---------- Mulai ----------
const SIAP = (async () => {
  const salah = await msBalik();
  S = (await IDB.get('S')) || null;
  if (S && S.folder !== CFG.folder) S = null;
  if (S) buatIdx();
  let at = null; try { at = await token(); } catch (e) { at = null; }
  if (!at && !(S && LS.get(K_TOK, null))) {
    await new Promise(() => layarMasuk(salah)); // menunggu: halaman berpindah ke login Microsoft
  }
  if (S && S.root) { // sudah ada salinan: langsung tampil, perbarui di belakang
    tutupLayar(); statusBar();
    setTimeout(() => segarkan(false), 300);
    return;
  }
  layarMuat('Menghubungi OneDrive…');
  for (;;) {
    try { await sinkron(progres); break; }
    catch (e) {
      if (e.auth) { LS.del(K_TOK); await new Promise(() => layarMasuk('Sesi Microsoft habis. Masuk lagi.')); }
      const g = layar(`<h1>Belum bisa mengambil data</h1><div class="mzw-err">${esc(e.message || 'Periksa internet.')}</div><button class="btn pri mzw-btn" id="mzwUlang">Coba lagi</button>`);
      await new Promise(r => { g.querySelector('#mzwUlang').onclick = r; });
      layarMuat('Menghubungi OneDrive…');
    }
  }
  tutupLayar(); statusBar();
})();

const CBS = [];
async function segarkan(tampil) {
  try {
    const ubah = await sinkron();
    if (ubah) CBS.forEach(cb => { try { cb(); } catch (e) { /* abaikan */ } });
    if (tampil) toast(ubah ? 'Data diperbarui dari OneDrive.' : 'Data sudah terbaru.');
  } catch (e) {
    if (e.auth) { if (tampil || !LS.get(K_TOK, null)) layarMasuk('Sesi Microsoft habis. Masuk lagi untuk mengambil data terbaru.'); else { ONLINE = false; statusBar(); } return; }
    ONLINE = false; statusBar(); if (tampil) toast('Tidak bisa menghubungi OneDrive – menampilkan data terakhir.');
  }
}
function toast(t) { const el = $('#toast'); if (!el) return; el.textContent = t; el.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('on'), 2600); }
setInterval(() => { if (document.visibilityState === 'visible' && Date.now() - LAST > 55000) segarkan(false); }, 15000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && Date.now() - LAST > 15000) segarkan(false); });
window.addEventListener('online', () => segarkan(false));
window.addEventListener('offline', () => { ONLINE = false; statusBar(); });

// ---------- Akun & kata sandi (hash scrypt yang sama dengan laptop & iPhone) ----------
const akunData = () => { const a = baca(AKUN); return a && !a._rusak ? a : null; };
const akunPublik = a => ({ id: a.id, nama: a.nama, peran: a.peran, adaSandi: !!a.hash, aktif: a.aktif !== false });
const hex = a => Array.from(a, b => b.toString(16).padStart(2, '0')).join('');
let SESI = SS.get(K_SESI, null);
const hitung = dir => { let n = 0; if (IDX) for (const k of IDX.keys()) if (k.startsWith(dir + '/') && k.lastIndexOf('/') === dir.length) n++; return n; };

// ---------- window.monza versi browser ----------
const api = {
  info: async () => { await SIAP; return { name: 'Monza Coffee Workspace', version: VERSI_WEB, device: DEVICE, folder: 'OneDrive/' + CFG.folder, platform: 'web' }; },
  chooseFolder: async () => null,
  openFolder: async () => { window.open('https://onedrive.live.com/', '_blank', 'noopener'); return true; },
  list: async col => {
    await SIAP;
    const c = COLS[col]; if (!c) throw new Error('Koleksi tidak dikenal: ' + col);
    if (!SESI) return { items: [], conflicts: [], error: 'login' };
    const items = [], conflicts = [];
    for (const [rel, id] of IDX) {
      if (!rel.startsWith(c.dir + '/') || rel.lastIndexOf('/') !== c.dir.length || !perlu(rel)) continue;
      const d = S.data[id]; if (!d || d._rusak) continue;
      const n = rel.slice(c.dir.length + 1);
      if (keyOf(col, d) + '.json' !== n) conflicts.push({ col, file: rel, id: keyOf(col, d), upd: d._upd || null, dev: d._dev || null });
      else items.push(d);
    }
    return { items, conflicts };
  },
  save: async () => DITOLAK,
  del: async () => DITOLAK,
  resolve: async () => DITOLAK,
  getProfil: async () => { await SIAP; if (!SESI) return { data: null, rev: 0 }; const d = baca(PROFIL); return d && !d._rusak ? { data: d, rev: d._rev || 0 } : { data: null, rev: 0 }; },
  setProfil: async () => DITOLAK,
  importV1: async () => DITOLAK,
  getDoc: async name => { await SIAP; if (!DOCS[name]) throw new Error('Dokumen tidak dikenal'); if (!SESI) return { data: null, rev: 0 }; const d = baca(DOCS[name]); return d && !d._rusak ? { data: d, rev: d._rev || 0 } : { data: null, rev: 0 }; },
  setDoc: async () => DITOLAK,
  pickGopay: async () => { toast('Impor laporan GoPay dari website menyusul (tahap W4).'); return null; },
  savePdf: async (html, name) => cetak(html, name),
  saveRingkasan: async () => false,
  openRingkasan: async () => false,
  statRingkasan: async () => ({ mtime: Date.now() }), // website tidak membuat Ringkasan iPhone (tugas laptop Admin)
  saveIphone: async () => ({ ok: false }),
  saveFile: async (name, bytes) => { unduh(name, new Blob([bytes])); return true; },
  copy: async t => { try { await navigator.clipboard.writeText(String(t)); return true; } catch (e) { return salinCadangan(String(t)); } },
  authStatus: async () => {
    await SIAP;
    const a = akunData(), m = baca(MIGRASI);
    if (SESI && a && !(a.users || []).some(u => u.id === SESI.id && u.aktif !== false)) { SESI = null; SS.del(K_SESI); }
    return {
      folder: 'OneDrive/' + CFG.folder, device: DEVICE, version: VERSI_WEB,
      akunAda: !!a, akunRusak: !!(baca(AKUN) && baca(AKUN)._rusak),
      akun: a ? (a.users || []).filter(u => u.aktif !== false).map(akunPublik) : [],
      sesi: SESI, migrasi: m && !m._rusak ? m : null,
      isi: { events: hitung(COLS.events.dir), invoices: hitung(COLS.invoices.dir), menu: hitung(COLS.menu.dir) }
    };
  },
  authSetup: async () => ({ ok: false, msg: 'Akun Admin dibuat dari aplikasi laptop. Di website cukup masuk.' }),
  login: async (id, sandi) => {
    await SIAP;
    const a = akunData();
    if (!a) return { ok: false, msg: 'Belum ada akun di folder data ini.' };
    const u = (a.users || []).find(x => x.id === id && x.aktif !== false);
    if (!u) return { ok: false, msg: 'Akun tidak ditemukan.' };
    if (!u.hash) return { ok: false, msg: 'Akun ' + u.nama + ' belum punya kata sandi. Minta Admin membuatnya di Pengaturan › Akun & peran.' };
    if (!window.scrypt) return { ok: false, msg: 'Pustaka login belum termuat. Muat ulang halaman.' };
    const enc = s => new TextEncoder().encode(String(s));
    const dk = await window.scrypt.scrypt(enc(sandi), enc(u.salt), 16384, 8, 1, 32);
    if (hex(dk) !== u.hash) return { ok: false, msg: 'Kata sandi salah.' };
    SESI = { id: u.id, nama: u.nama, peran: u.peran }; SS.set(K_SESI, SESI);
    return { ok: true, sesi: SESI };
  },
  logout: async () => { SESI = null; SS.del(K_SESI); return { ok: true }; },
  akunList: async () => { await SIAP; if (!SESI || SESI.peran !== 'admin') return DITOLAK; const a = akunData(); return { ok: true, akun: ((a && a.users) || []).map(akunPublik), rev: a ? a._rev || 0 : 0, by: a ? a._by || '' : '' }; },
  akunSet: async () => DITOLAK,
  backup: async () => DITOLAK,
  migrasi: async () => DITOLAK,
  migrasiUndo: async () => DITOLAK,
  akunIphone: async () => DITOLAK,
  masukanBaca: async () => ({ ok: true, files: [] }), // kiriman iPhone tetap diterapkan laptop (aturan "satu file, satu laptop")
  masukanSelesai: async () => ({ ok: true }),
  masukanPerlu: async () => ({ ok: true, items: [] }),
  masukanTutup: async () => ({ ok: true }),
  onChange: cb => { CBS.push(cb); },
  onChooseFolder: () => {},
  // khusus website
  web: { segarkan: () => segarkan(true), stat: () => STAT, keluarMicrosoft: () => { LS.del(K_TOK); SS.del(K_SESI); IDB.del('S').then(() => location.reload()); } }
};
window.monza = api;

// ---------- Bantuan unduh / cetak ----------
function unduh(name, blob) { const u = URL.createObjectURL(blob), a = document.createElement('a'); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); }
function salinCadangan(t) { const x = document.createElement('textarea'); x.value = t; x.style.position = 'fixed'; x.style.opacity = '0'; document.body.appendChild(x); x.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (e) { /* abaikan */ } x.remove(); return ok; }
function cetak(html, name) { // PDF: dialog cetak browser → "Simpan sebagai PDF"
  const f = document.createElement('iframe'); f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
  document.body.appendChild(f);
  const d = f.contentDocument; d.open(); d.write(html.replace(/<title>[^<]*<\/title>/i, '') .replace(/<head>/i, '<head><title>' + esc(String(name || 'Monza').replace(/\.pdf$/i, '')) + '</title>')); d.close();
  setTimeout(() => { try { f.contentWindow.focus(); f.contentWindow.print(); } catch (e) { /* abaikan */ } setTimeout(() => f.remove(), 60000); }, 500);
  toast('Pilih “Simpan sebagai PDF” di jendela cetak.');
  return true;
}

// ---------- Menu samping sebagai laci di HP ----------
document.addEventListener('DOMContentLoaded', () => {
  const b = document.createElement('button'); b.id = 'mzwMenu'; b.setAttribute('aria-label', 'Buka menu'); b.innerHTML = '<svg viewBox="0 0 24 24"><path d="M4 7h16M4 12h16M4 17h16"/></svg>';
  const tirai = document.createElement('div'); tirai.id = 'mzwTirai';
  document.body.append(b, tirai);
  const atur = on => document.body.classList.toggle('mzw-laci', on);
  b.onclick = () => atur(!document.body.classList.contains('mzw-laci'));
  tirai.onclick = () => atur(false);
  window.addEventListener('hashchange', () => atur(false));
  // Tahap lihat saja: semua halaman (termasuk Beranda & Pengaturan) memakai mode "hanya lihat" milik app.js
  const v = document.getElementById('view');
  if (v && window.MONZA_LIHAT) new MutationObserver(() => { if (!v.classList.contains('ro')) { v.classList.add('ro'); v.appendChild(document.createComment('lihat')); } }).observe(v, { attributes: true, attributeFilter: ['class'], childList: true });
});
})();
