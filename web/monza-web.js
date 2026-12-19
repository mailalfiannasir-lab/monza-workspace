// Monza Workspace Online V1.2 – versi website (tahap W6: peralihan – bisa dibuka tanpa internet, iPhone memakai website; W5: Pengaturan & Admin bisa disimpan; W4.1: form Invoice rapi di HP; W4: cek closing, HPP, laporan; W3.1: filter HP; W3: Operation, Commerce & Finance bisa disimpan; Pengaturan lihat saja)
// Pengganti "pintu" window.monza milik aplikasi desktop (preload.js + main.js) untuk browser.
// Layar (app/*.html, app.js) dipakai apa adanya; yang berbeda hanya asal data:
//   desktop  → folder OneDrive di laptop (Electron)
//   website  → folder OneDrive yang sama, dibaca lewat login Microsoft (Microsoft Graph)
// Data disimpan juga di browser (IndexedDB) sehingga halaman cepat terbuka dan tetap bisa dilihat tanpa internet;
// setiap pembaruan hanya mengambil berkas yang berubah (Graph delta).
'use strict';
(() => {
window.MONZA_WEB = true; // app.js: filter & sort ringkas untuk HP (W3.1)
const VERSI_WEB = 'Online V1.2'; // nama rilis (Des 2026): harga & kerja sama 2027, resep dasar, dana PIC, bagi laba Monza–UPS, file ringkasan widget (sebelumnya Online V1.0 = W6, kode V18.3)
const CLIENT_ID = '66b0fb81-0a13-4e69-87b8-b8c94c04b9b9'; // aplikasi Microsoft "Monza Workspace iPhone" (alamat balik …/monza-workspace/ ditambah 14 Des 2026)
const AUTH = 'https://login.microsoftonline.com/consumers/oauth2/v2.0/';
const SCOPE = 'Files.ReadWrite offline_access';
const G = 'https://graph.microsoft.com/v1.0';
const FOLDER_DEF = '2. Areas/Bussiness/Monza Coffee/Monza Coffee App/Monza Coffe Workspace App/Data Aplikasi';
// Bagian (zona) yang sudah boleh disimpan dari website. W2: Operation · W3: + Commerce & Finance · W5: + Pengaturan (Admin).
const ZONA_WEB = new Set(['op', 'cf', 'adm']);
window.MONZA_LIHAT = z => !ZONA_WEB.has(z);
const PERAN = { admin: ['cf', 'op', 'adm'], commerce: ['cf'], operation: ['op'] };

// ---------- Aturan data (salinan main.js) ----------
const COLS = {
  events: { dir: 'commerce/events', zona: 'cf' }, paket: { dir: 'commerce/paket', zona: 'cf' }, klien: { dir: 'commerce/klien', zona: 'cf' },
  penawaran: { dir: 'commerce/penawaran', zona: 'cf' }, promo: { dir: 'commerce/promo', zona: 'cf' }, duta: { dir: 'commerce/duta', zona: 'cf' },
  bahan: { dir: 'operation/bahan', zona: 'op' }, menu: { dir: 'operation/menu', zona: 'op' }, closing: { dir: 'operation/closing', zona: 'op' },
  setkemasan: { dir: 'operation/setkemasan', zona: 'op' }, peralatan: { dir: 'operation/peralatan', zona: 'op' }, persiapan: { dir: 'operation/persiapan', zona: 'op' },
  kas: { dir: 'finance/kas', zona: 'cf' }, hargajual: { dir: 'finance/hargajual', zona: 'cf' }, invoices: { dir: 'finance/invoices', key: r => r.no, zona: 'cf' }
};
const WIDGET_REL = 'Ringkasan Widget/Monza Widget.json'; // Online V1.1
const PROFIL = 'pengaturan/profil.json', AKUN = 'pengaturan/akun.json', MIGRASI = 'pengaturan/migrasi-v14.json';
const DOCS = { kas: 'finance/dompet.json', aturan: 'commerce/aturan.json' };
const DOCS_ZONA = { kas: 'cf', aturan: 'cf' };
const DIRS = new Set(Object.values(COLS).map(c => c.dir));
const FILES = new Set([PROFIL, AKUN, MIGRASI, ...Object.values(DOCS)]);
const safeId = id => String(id || 'tanpa-nomor').replace(/[^A-Za-z0-9_-]/g, '-').slice(0, 120);
const keyOf = (col, r) => safeId(COLS[col].key ? COLS[col].key(r) : r.id);
const DITOLAK = { ok: false, code: 'denied', msg: 'Bagian ini belum bisa diubah dari website. Simpan lewat aplikasi laptop atau iPhone.' };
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
  let b = $('#mzwBar'); if (!b) { b = document.createElement('div'); b.id = 'mzwBar'; document.body.appendChild(b); }
  const t = S && S.waktu ? new Date(S.waktu) : null;
  const jam = t ? t.toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—';
  const nt = menunggu().length, ng = perluCek().length;
  b.className = ng ? 'bad' : ONLINE ? '' : 'off';
  b.innerHTML = ng ? `<b>${ng} perlu dicek</b>${nt ? ' · ' + nt + ' menunggu' : ''} <span>›</span>`
    : nt ? `<b>${nt} ubahan menunggu internet</b> <span>›</span>`
    : `${ONLINE ? 'Data ' + esc(jam) : 'Tanpa internet – data ' + esc(jam)} <span title="Ambil data terbaru">↻</span>`;
  b.onclick = () => (nt || ng) ? panelAntrean() : segarkan(true);
}

// ---------- Mulai ----------
const SIAP = (async () => {
  const salah = await msBalik();
  S = (await IDB.get('S')) || null;
  { const q = await IDB.get('Q'); if (q && Array.isArray(q.ANTRE)) { ANTRE = q.ANTRE; lokalUlang(); } }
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
    if (menunggu().length) await kirimAntrean();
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
window.addEventListener('online', () => { ONLINE = true; segarkan(false); });
window.addEventListener('offline', () => { ONLINE = false; statusBar(); });

// ---------- Akun & kata sandi (hash scrypt yang sama dengan laptop & iPhone) ----------
const akunData = () => { const a = baca(AKUN); return a && !a._rusak ? a : null; };
const akunPublik = a => ({ id: a.id, nama: a.nama, peran: a.peran, adaSandi: !!a.hash, aktif: a.aktif !== false });
const hex = a => Array.from(a, b => b.toString(16).padStart(2, '0')).join('');
let SESI = SS.get(K_SESI, null);
const hitung = dir => { let n = 0; if (IDX) for (const k of IDX.keys()) if (k.startsWith(dir + '/') && k.lastIndexOf('/') === dir.length) n++; return n; };


// ---------- W2: simpan ke OneDrive (aturan sama dengan main.js laptop) ----------
// Setiap simpan membaca berkas terbaru di OneDrive, mengecek nomor revisi (_rev), lalu menulis dengan pengaman versi berkas
// (If-Match) sehingga tidak pernah menimpa ubahan perangkat lain. Tanpa internet: ubahan masuk antrean di browser,
// dikirim saat online dengan pengecekan yang sama; yang bentrok ditahan di "Perlu dicek".
const relRec = (col, id) => COLS[col].dir + '/' + id + '.json';
const bolehTulis = col => { const z = COLS[col].zona; return !!(SESI && ZONA_WEB.has(z) && (PERAN[SESI.peran] || []).includes(z)); };
const jejak = cur => ({ _rev: ((cur && cur._rev) || 0) + 1, _upd: new Date().toISOString(), _dev: DEVICE, _by: SESI ? SESI.nama : '', _peran: SESI ? SESI.peran : '' });
const gErr = r => { const e = new Error('OneDrive menolak (' + r.status + ').'); e.status = r.status; if (r.status === 401 || r.status === 403) e.izin = true; return e; };
const putus = e => e instanceof TypeError || (e && e.name === 'TypeError');
async function gBacaRel(rel) { // → { id, etag, data } | null
  const r = await gFetch(pathUrl(CFG.folder + '/' + rel) + '?$select=id,name,eTag,cTag', { cache: 'no-store' });
  if (r.status === 404) return null; if (!r.ok) throw gErr(r);
  const m = await r.json();
  const c = await gFetch(G + '/me/drive/items/' + m.id + '/content', { cache: 'no-store' });
  if (c.status === 404) return null; if (!c.ok) throw gErr(c);
  try { return { id: m.id, etag: m.eTag, data: JSON.parse(await c.text()) }; } catch (e) { return { id: m.id, etag: m.eTag, data: null, rusak: true }; }
}
async function gTulis(rel, obj, etag) { // → driveItem | 'konflik'
  const h = { 'Content-Type': 'application/json' }; if (etag) h['If-Match'] = etag;
  const r = await gFetch(pathUrl(CFG.folder + '/' + rel) + ':/content' + (etag ? '' : '?@microsoft.graph.conflictBehavior=fail'), { method: 'PUT', headers: h, body: JSON.stringify(obj, null, 2) });
  if (r.status === 409 || r.status === 412) return 'konflik';
  if (!r.ok) throw gErr(r);
  return r.json();
}
async function gHapus(id, etag) {
  const r = await gFetch(G + '/me/drive/items/' + id, { method: 'DELETE', headers: etag ? { 'If-Match': etag } : {} });
  if (r.status === 412) return 'konflik'; if (r.ok || r.status === 404) return 'ok'; throw gErr(r);
}
let simpanT = 0; const simpanS = () => { clearTimeout(simpanT); simpanT = setTimeout(() => IDB.set('S', S), 400); };
function cacheTulis(rel, item, data) {
  if (item) { S.items[item.id] = { n: item.name, p: item.parentReference && item.parentReference.id, f: false, e: item.cTag || item.eTag || '' }; S.data[item.id] = data; IDX.set(rel, item.id); }
  simpanS();
}
function cacheHapus(rel) { const id = IDX.get(rel); if (id) { delete S.items[id]; delete S.data[id]; IDX.delete(rel); } simpanS(); }

// Antrean (tanpa internet) – disimpan di browser
let ANTRE = [], LOKAL = {}; // LOKAL: rel → data (null = dihapus) yang belum terkirim, ditampilkan di atas data OneDrive
const simpanQ = () => IDB.set('Q', { ANTRE, LOKAL });
const menunggu = () => ANTRE.filter(q => q.st === 'tunggu');
const perluCek = () => ANTRE.filter(q => q.st === 'gagal');
function keAntrean(q) {
  q.qid = Date.now().toString(36) + Math.random().toString(36).slice(2, 6); q.st = 'tunggu'; q.waktu = new Date().toISOString(); q.oleh = SESI ? { ...SESI } : null;
  ANTRE.push(q); LOKAL[q.rel] = q.op === 'del' ? null : q.out; simpanQ(); statusBar();
}
function lokalUlang() { LOKAL = {}; for (const q of ANTRE) if (q.st === 'tunggu') LOKAL[q.rel] = q.op === 'del' ? null : q.out; }
let KIRIM_P = null;
async function kirimAntrean() {
  if (KIRIM_P || !menunggu().length) return KIRIM_P;
  KIRIM_P = (async () => {
    let ok = 0, gagal = 0;
    for (const q of ANTRE) {
      if (q.st !== 'tunggu') continue;
      try {
        const cur = await gBacaRel(q.rel);
        if (cur && cur.rusak) break; // sedang disinkronkan: coba lagi nanti
        if (q.op === 'save') {
          const curRev = cur ? (cur.data._rev || 0) : 0;
          if (q.isNew ? !!cur : curRev !== (q.expectRev || 0)) { q.st = 'gagal'; q.alasan = q.isNew ? 'Kode yang sama sudah dipakai perangkat lain.' : 'Data ini sudah diubah di perangkat lain' + (cur && cur.data._dev ? ' (' + cur.data._dev + ')' : '') + ' sebelum ubahan ini terkirim.'; gagal++; continue; }
          const w = await gTulis(q.rel, q.out, cur && cur.etag);
          if (w === 'konflik') { q.st = 'gagal'; q.alasan = 'Data ini baru saja diubah di perangkat lain.'; gagal++; continue; }
          cacheTulis(q.rel, w, q.out);
        } else {
          if (cur && q.expectRev != null && (cur.data._rev || 0) !== q.expectRev) { q.st = 'gagal'; q.alasan = 'Data ini sudah diubah di perangkat lain sebelum hapus terkirim.'; gagal++; continue; }
          if (cur) { const h = await gHapus(cur.id, cur.etag); if (h === 'konflik') { q.st = 'gagal'; q.alasan = 'Data ini baru saja diubah di perangkat lain.'; gagal++; continue; } }
          cacheHapus(q.rel);
        }
        q.st = 'terkirim'; ok++;
      } catch (e) { if (e.auth || putus(e)) break; q.st = 'gagal'; q.alasan = e.message; gagal++; }
    }
    ANTRE = ANTRE.filter(q => q.st !== 'terkirim'); lokalUlang(); await simpanQ(); statusBar();
    if (ok || gagal) { CBS.forEach(cb => { try { cb(); } catch (e) { /* abaikan */ } }); toast(ok && !gagal ? ok + ' ubahan dari antrean sudah tersimpan di OneDrive.' : gagal + ' ubahan perlu dicek (sudah diubah di perangkat lain). Tekan pita di kanan atas/bawah.'); }
  })().finally(() => { KIRIM_P = null; });
  return KIRIM_P;
}
function panelAntrean() {
  const L = ANTRE; if (!L.length) return segarkan(true);
  const LBL = { 'doc:profil': 'Data Monza', events: 'event', paket: 'paket', klien: 'klien', penawaran: 'penawaran', promo: 'promo', bahan: 'bahan', menu: 'menu', closing: 'closing', setkemasan: 'set kemasan', peralatan: 'peralatan', persiapan: 'persiapan bahan', kas: 'catatan kas', hargajual: 'harga jual', invoices: 'invoice', 'doc:kas': 'dompet Kas', 'doc:aturan': 'aturan harga & kerja sama', duta: 'duta' };
  const nm = q => { const d = q.out || (q.lama || {}); return (d.nama || d.no || d.ket || q.id || '').toString(); };
  const g = layar(`<h1>Antrean ubahan</h1>
    <p class="lead">Ubahan yang dibuat di browser ini tetapi belum tersimpan di OneDrive.</p>
    <div class="mzw-q">${L.map((q, i) => `<div class="mzw-qi${q.st === 'gagal' ? ' bad' : ''}"><div><b>${esc(q.op === 'del' ? 'Hapus' : q.isNew ? 'Tambah' : 'Ubah')} ${esc(LBL[q.col] || q.col)} – ${esc(nm(q))}</b><span>${q.st === 'gagal' ? esc(q.alasan || 'Perlu dicek') : 'Menunggu internet'} · ${esc(new Date(q.waktu).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }))}</span></div>${q.st === 'gagal' ? `<button class="btn sm" data-q="${i}">Buang</button>` : ''}</div>`).join('')}</div>
    <p class="hint">“Perlu dicek”: data sudah diubah di perangkat lain lebih dulu, jadi ubahan ini tidak dikirim (data lain tidak tertimpa). Buka datanya lagi, ulangi perubahan bila masih perlu, lalu tekan Buang.</p>
    <div class="row"><button class="btn pri" data-q="kirim">Kirim sekarang</button><button class="btn" data-q="tutup">Tutup</button></div>`);
  g.onclick = async e => {
    const b = e.target.closest('[data-q]'); if (!b) return;
    if (b.dataset.q === 'tutup') return tutupLayar();
    if (b.dataset.q === 'kirim') { tutupLayar(); await kirimAntrean(); return; }
    ANTRE.splice(+b.dataset.q, 1); lokalUlang(); await simpanQ(); statusBar(); CBS.forEach(cb => { try { cb(); } catch (x) { /* abaikan */ } }); panelAntrean();
  };
}

async function simpanWeb(col, rec, opts = {}) {
  if (!COLS[col]) throw new Error('Koleksi tidak dikenal: ' + col);
  if (!bolehTulis(col) || (opts && opts.actor)) return DITOLAK;
  return tulisRel(col, relRec(col, keyOf(col, rec)), rec, opts);
}
async function simpanDoc(name, d, expectRev) { // dokumen tunggal (mis. finance/dompet.json – dompet & saldo awal Kas)
  if (!DOCS[name]) throw new Error('Dokumen tidak dikenal');
  const z = DOCS_ZONA[name];
  if (!(SESI && ZONA_WEB.has(z) && (PERAN[SESI.peran] || []).includes(z))) return DITOLAK;
  return tulisRel('doc:' + name, DOCS[name], d, { expectRev: expectRev || 0, doc: true });
}
async function tulisRel(col, rel, rec, opts) {
  const antre = () => { const out = { ...rec, ...jejak({ _rev: opts.isNew ? 0 : (opts.expectRev || 0) }) }; keAntrean({ op: 'save', col, id: rel, rel, out, isNew: !!opts.isNew, expectRev: opts.isNew ? 0 : (opts.expectRev || 0) }); setTimeout(() => toast('Tanpa internet: ubahan disimpan di antrean browser dan dikirim otomatis saat online.'), 450); return { ok: true, rec: out, antre: true }; };
  if (menunggu().length || !navigator.onLine) return antre(); // urutan dijaga: ubahan baru menunggu ubahan sebelumnya
  try {
    const cur = await gBacaRel(rel);
    if (cur && cur.rusak) return { ok: false, code: 'busy' };
    if (cur) {
      if (opts.isNew) return { ok: false, code: 'exists', current: cur.data };
      if ((cur.data._rev || 0) !== (opts.expectRev || 0)) return { ok: false, code: 'conflict', current: cur.data };
    }
    const out = { ...rec, ...jejak(cur && cur.data) };
    const w = await gTulis(rel, out, cur && cur.etag);
    if (w === 'konflik') { const now = await gBacaRel(rel).catch(() => null); return { ok: false, code: opts.isNew ? 'exists' : 'conflict', current: now && now.data }; }
    cacheTulis(rel, w, out);
    return { ok: true, rec: out };
  } catch (e) {
    if (putus(e)) { ONLINE = false; return antre(); }
    if (e.auth) { toast('Sesi Microsoft habis. Masuk lagi (pita di pojok) lalu simpan ulang.'); return { ok: false, code: 'error' }; }
    toast(e.izin ? 'OneDrive menolak menyimpan (izin). Masuk ulang dengan Microsoft.' : e.message); return { ok: false, code: 'error' };
  }
}
async function hapusWeb(col, id, expectRev) {
  if (!COLS[col]) throw new Error('Koleksi tidak dikenal: ' + col);
  if (!bolehTulis(col)) return DITOLAK;
  const rel = relRec(col, safeId(id));
  const antre = () => { keAntrean({ op: 'del', col, id, rel, expectRev, lama: (baca(rel) || null) }); setTimeout(() => toast('Tanpa internet: hapus disimpan di antrean browser dan dikirim saat online.'), 450); return { ok: true, antre: true }; };
  if (menunggu().length || !navigator.onLine) return antre();
  try {
    const cur = await gBacaRel(rel);
    if (cur && expectRev != null && cur.data && (cur.data._rev || 0) !== expectRev) return { ok: false, code: 'conflict', current: cur.data };
    if (cur) { const h = await gHapus(cur.id, cur.etag); if (h === 'konflik') return { ok: false, code: 'conflict' }; }
    cacheHapus(rel); return { ok: true };
  } catch (e) {
    if (putus(e)) { ONLINE = false; return antre(); }
    toast(e.message); return { ok: false, code: 'error' };
  }
}

// Impor laporan GoPay (zip / CSV) di browser – hasil sama dengan laptop: [{ name, text }]
function pilihFile(accept) { return new Promise(res => { const i = document.createElement('input'); i.type = 'file'; i.accept = accept; i.multiple = true; i.style.display = 'none'; document.body.appendChild(i); i.onchange = () => { res([...i.files]); i.remove(); }; i.addEventListener('cancel', () => { res([]); i.remove(); }); i.click(); }); }
async function unzipCsv(buf) {
  const dv = new DataView(buf), u8 = new Uint8Array(buf), out = [], dec = new TextDecoder('utf-8');
  let e = buf.byteLength - 22; while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('File zip tidak terbaca');
  const n = dv.getUint16(e + 10, true); let p = dv.getUint32(e + 16, true);
  for (let i = 0; i < n; i++) {
    if (dv.getUint32(p, true) !== 0x02014b50) break;
    const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true), nlen = dv.getUint16(p + 28, true), xlen = dv.getUint16(p + 30, true), clen = dv.getUint16(p + 32, true), loff = dv.getUint32(p + 42, true);
    const name = dec.decode(u8.subarray(p + 46, p + 46 + nlen)); p += 46 + nlen + xlen + clen;
    if (!/\.csv$/i.test(name) || /(^|\/)__MACOSX\//.test(name)) continue;
    const start = loff + 30 + dv.getUint16(loff + 26, true) + dv.getUint16(loff + 28, true), data = u8.slice(start, start + csize);
    let raw = null;
    if (method === 0) raw = data;
    else if (method === 8) raw = new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
    if (raw) out.push({ name: name.split('/').pop(), text: dec.decode(raw) });
  }
  return out;
}
async function pickGopayWeb() {
  const fs = await pilihFile('.zip,.csv,application/zip,text/csv'); if (!fs.length) return null;
  const out = [];
  try { for (const f of fs) { if (/\.zip$/i.test(f.name)) out.push(...await unzipCsv(await f.arrayBuffer())); else out.push({ name: f.name, text: await f.text() }); } }
  catch (e) { toast('File GoPay tidak terbaca: ' + e.message); return null; }
  return out;
}

// ---------- W5: Pengaturan & Admin dari website (aturan sama dengan main.js laptop) ----------
// Perlu internet (tidak lewat antrean): akun & kata sandi, cadangan data, membereskan salinan konflik.
const adminWeb = () => !!(SESI && SESI.peran === 'admin' && ZONA_WEB.has('adm'));
const PERLU_ONLINE = { ok: false, msg: 'Perlu internet. Sambungkan lalu coba lagi.' };
const hexAcak = n => hex(crypto.getRandomValues(new Uint8Array(n)));
async function hashSandiWeb(sandi, salt) { const enc = x => new TextEncoder().encode(String(x)); return hex(await window.scrypt.scrypt(enc(sandi), enc(salt), 16384, 8, 1, 32)); }
async function akunSetWeb(u) {
  if (!adminWeb()) return DITOLAK;
  if (!navigator.onLine) return PERLU_ONLINE;
  if (!window.scrypt) return { ok: false, msg: 'Pustaka kata sandi belum termuat. Muat ulang halaman.' };
  try {
    const cur = await gBacaRel(AKUN);
    if (!cur || !cur.data) return { ok: false, msg: 'File akun tidak terbaca.' };
    const users = JSON.parse(JSON.stringify(cur.data.users || []));
    const nama = String(u.nama || '').trim(); if (!nama) return { ok: false, msg: 'Nama akun wajib diisi.' };
    if (!PERAN[u.peran]) return { ok: false, msg: 'Peran tidak dikenal.' };
    let x = users.find(y => y.id === u.id);
    if (!x) { x = { id: 'u' + Date.now().toString(36) }; users.push(x); }
    if (x.id === 'admin' && u.peran !== 'admin') return { ok: false, msg: 'Akun Admin utama harus tetap berperan Admin.' };
    x.nama = nama; x.peran = u.peran; x.aktif = u.aktif !== false || x.id === 'admin';
    if (u.sandi) { if (String(u.sandi).length < 4) return { ok: false, msg: 'Kata sandi minimal 4 huruf/angka.' }; x.salt = hexAcak(16); x.hash = await hashSandiWeb(u.sandi, x.salt); }
    const out = { ...cur.data, users, ...jejak(cur.data) };
    const w = await gTulis(AKUN, out, cur.etag);
    if (w === 'konflik') return { ok: false, msg: 'Akun baru saja diubah di perangkat lain. Buka ulang Pengaturan lalu coba lagi.' };
    cacheTulis(AKUN, w, out);
    if (SESI && SESI.id === x.id) { SESI = { id: x.id, nama: x.nama, peran: x.peran }; SS.set(K_SESI, SESI); }
    return { ok: true, akun: users.map(akunPublik) };
  } catch (e) { return { ok: false, msg: putus(e) ? PERLU_ONLINE.msg : (e.message || 'Akun gagal disimpan.') }; }
}
// Cadangan: OneDrive menyalin seluruh folder Data Aplikasi ke folder baru bertanggal di sebelahnya (penyalinan berjalan di OneDrive).
async function cadangkanWeb() {
  if (!adminWeb()) return DITOLAK;
  if (!navigator.onLine) return PERLU_ONLINE;
  try {
    const r0 = await gFetch(pathUrl(CFG.folder) + '?$select=id,name,parentReference,folder', { cache: 'no-store' }); if (!r0.ok) throw gErr(r0);
    const root = await r0.json(), induk = CFG.folder.split('/').slice(0, -1).join('/');
    const now = new Date(), p2 = n => String(n).padStart(2, '0');
    const stamp = now.getFullYear() + '-' + p2(now.getMonth() + 1) + '-' + p2(now.getDate()) + ' ' + p2(now.getHours()) + p2(now.getMinutes());
    let nama = 'Cadangan Data Aplikasi - ' + stamp, i = 2;
    while ((await gFetch(pathUrl(induk + '/' + nama) + '?$select=id', { cache: 'no-store' })).ok) nama = 'Cadangan Data Aplikasi - ' + stamp + ' (' + i++ + ')';
    const rc = await gFetch(G + '/me/drive/items/' + root.id + '/copy', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ parentReference: { driveId: root.parentReference && root.parentReference.driveId, id: root.parentReference && root.parentReference.id }, name: nama }) });
    if (rc.status !== 202 && !rc.ok) throw gErr(rc);
    const files = IDX ? IDX.size : 0, isi = root.folder ? root.folder.childCount : 0, t0 = Date.now();
    let selesai = false;
    while (Date.now() - t0 < 45000) { // tunggu folder cadangan muncul dengan isi lengkap (tanpa memakai alamat pemantau OneDrive)
      await new Promise(r => setTimeout(r, 1500));
      const rr = await gFetch(pathUrl(induk + '/' + nama) + '?$select=id,folder', { cache: 'no-store' }).catch(() => null);
      if (rr && rr.ok) { const m = await rr.json(); if (m.folder && m.folder.childCount >= isi) { selesai = true; break; } }
    }
    return { ok: true, folder: 'OneDrive/' + induk + '/' + nama + (selesai ? '' : ' (OneDrive masih menyalin – cek lagi beberapa menit lagi)'), files };
  } catch (e) { return { ok: false, msg: putus(e) ? PERLU_ONLINE.msg : (e.message || 'Cadangan gagal dibuat.') }; }
}
// Salinan konflik: 'keep' = pakai salinan ini sebagai data utama, 'drop' = buang salinan ini. File yang diganti/dibuang dipindah ke _cadangan_konflik (tidak dihapus).
async function folderCadKonflik() {
  const r = await gFetch(pathUrl(CFG.folder + '/_cadangan_konflik') + '?$select=id', { cache: 'no-store' });
  if (r.ok) return (await r.json()).id;
  const c = await gFetch(G + '/me/drive/items/' + S.root + '/children', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: '_cadangan_konflik', folder: {}, '@microsoft.graph.conflictBehavior': 'fail' }) });
  if (c.ok) return (await c.json()).id;
  if (c.status === 409) { const g = await gFetch(pathUrl(CFG.folder + '/_cadangan_konflik') + '?$select=id', { cache: 'no-store' }); if (g.ok) return (await g.json()).id; }
  throw gErr(c);
}
async function pindahItem(id, body) { const r = await gFetch(G + '/me/drive/items/' + id, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); if (!r.ok) throw gErr(r); return r.json(); }
async function resolveWeb(rel, action) {
  if (!adminWeb()) return DITOLAK;
  if (!navigator.onLine) return PERLU_ONLINE;
  try {
    const col = Object.keys(COLS).find(k => rel.startsWith(COLS[k].dir + '/'));
    if (!col || rel.includes('..')) return { ok: false };
    const cur = await gBacaRel(rel); if (!cur) return { ok: false };
    const bak = await folderCadKonflik(), stamp = new Date().toISOString().replace(/[:.]/g, '-');
    if (action === 'keep') {
      if (!cur.data) return { ok: false };
      const mainRel = COLS[col].dir + '/' + keyOf(col, cur.data) + '.json', main = await gBacaRel(mainRel).catch(() => null);
      if (main) await pindahItem(main.id, { parentReference: { id: bak }, name: stamp + '-' + mainRel.split('/').pop() });
      await pindahItem(cur.id, { name: mainRel.split('/').pop() });
    } else await pindahItem(cur.id, { parentReference: { id: bak }, name: stamp + '-' + rel.split('/').pop() });
    await sinkron();
    return { ok: true };
  } catch (e) { return { ok: false, msg: putus(e) ? PERLU_ONLINE.msg : e.message }; }
}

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
    // ubahan yang masih di antrean browser (tanpa internet) ditampilkan di atas data OneDrive
    for (const rel in LOKAL) {
      if (!rel.startsWith(c.dir + '/')) continue;
      const k = rel.slice(c.dir.length + 1, -5), i = items.findIndex(x => keyOf(col, x) === k);
      if (LOKAL[rel] === null) { if (i >= 0) items.splice(i, 1); } else if (i >= 0) items[i] = LOKAL[rel]; else items.push(LOKAL[rel]);
    }
    return { items, conflicts };
  },
  save: async (col, rec, opts) => { await SIAP; return simpanWeb(col, rec, opts || {}); },
  del: async (col, id, expectRev) => { await SIAP; return hapusWeb(col, id, expectRev); },
  resolve: async (file, action) => { await SIAP; return resolveWeb(file, action); },
  getProfil: async () => { await SIAP; if (!SESI) return { data: null, rev: 0 }; const d = PROFIL in LOKAL ? LOKAL[PROFIL] : baca(PROFIL); return d && !d._rusak ? { data: d, rev: d._rev || 0 } : { data: null, rev: 0 }; },
  setProfil: async (p, expectRev) => { await SIAP; if (!adminWeb()) return DITOLAK; return tulisRel('doc:profil', PROFIL, p, { expectRev: expectRev || 0, doc: true }); },
  importV1: async () => DITOLAK,
  getDoc: async name => { await SIAP; if (!DOCS[name]) throw new Error('Dokumen tidak dikenal'); if (!SESI) return { data: null, rev: 0 }; const d = DOCS[name] in LOKAL ? LOKAL[DOCS[name]] : baca(DOCS[name]); return d && !d._rusak ? { data: d, rev: d._rev || 0 } : { data: null, rev: 0 }; },
  setDoc: async (name, d, expectRev) => { await SIAP; return simpanDoc(name, d, expectRev); },
  pickGopay: async () => pickGopayWeb(),
  savePdf: async (html, name) => cetak(html, name),
  saveRingkasan: async () => false,
  openRingkasan: async () => false,
  statRingkasan: async () => ({ mtime: Date.now() }), // website tidak membuat Ringkasan iPhone (tugas laptop Admin)
  saveIphone: async () => ({ ok: false }),
  // Online V1.1: file ringkasan untuk widget iPhone Claude – ditimpa utuh (bukan data aplikasi, tidak dibaca balik website)
  saveWidget: async json => {
    await SIAP; if (!SESI || !navigator.onLine) return { ok: false };
    try { const r = await gFetch(pathUrl(CFG.folder + '/' + WIDGET_REL) + ':/content', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: String(json) }); return { ok: r.ok }; } catch (e) { return { ok: false }; }
  },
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
  akunSet: async u => { await SIAP; return akunSetWeb(u); },
  backup: async () => { await SIAP; return cadangkanWeb(); },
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

// ---------- W6: tampilan disimpan di perangkat (service worker) agar website terbuka tanpa internet ----------
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === '127.0.0.1' || location.hostname === 'localhost')) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
// ---------- W6: kiriman lama dari Monza Workspace iPhone yang belum diterapkan laptop ----------
// File Masukan-<id>.json langsung di folder "Masukan iPhone" (bukan di _diproses / _perlu_dicek) = belum diterapkan.
function masukanSisa() {
  if (!S || !S.items) return [];
  const out = [];
  for (const id in S.items) { const it = S.items[id]; if (it.f || !/^Masukan-.*\.json$/.test(it.n)) continue; const r = relOf(id); if (r && r.split('/').length === 2 && r.startsWith('Masukan iPhone/')) out.push(it.n); }
  return out;
}
function masukanBanner() {
  const v = document.getElementById('view'); if (!v || !SESI) return;
  const ada = v.querySelector('.mzw-masukan'), beranda = /^#?\/?(beranda)?$/.test(location.hash.replace(/\?.*$/, ''));
  const n = beranda ? masukanSisa().length : 0;
  if (!n) { if (ada) ada.remove(); return; }
  if (ada) { const b = ada.querySelector('b'), t = n + ' kiriman dari aplikasi iPhone lama belum diterapkan.'; if (b.textContent !== t) b.textContent = t; return; }
  const d = document.createElement('div'); d.className = 'alert mzw-masukan';
  d.innerHTML = '<span><b>' + n + ' kiriman dari aplikasi iPhone lama belum diterapkan.</b> Isinya ada di folder OneDrive “Masukan iPhone”. Buka aplikasi laptop (masuk sebagai pengirimnya atau Admin) sekali agar diterapkan. Website tidak menerapkan kiriman ini.</span>';
  v.prepend(d);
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
  // Tabel lebar dibungkus agar bisa digeser di dalam kotaknya sendiri (bukan seluruh halaman)
  const label = () => document.querySelectorAll('#view table.bya').forEach(t => { const h = [...t.querySelectorAll('thead th')].map(x => x.textContent.trim()); t.querySelectorAll('tbody tr').forEach(r => [...r.children].forEach((c, i) => { if (h[i] && !c.dataset.l) c.dataset.l = h[i]; })); });
  const bungkus = () => { label(); document.querySelectorAll('#view table').forEach(t => { const pa = t.parentElement; if (!pa || pa.classList.contains('mzw-tw')) return; const w = document.createElement('div'); w.className = 'mzw-tw'; pa.insertBefore(w, t); w.appendChild(t); }); };
  // Layar sempit: saat form tambah/ubah dibuka (form tampil di atas daftar), gulir ke atas agar form langsung terlihat
  let ruteLalu = location.hash;
  const keForm = () => {
    if (location.hash === ruteLalu) return; ruteLalu = location.hash;
    if (innerWidth > 1180) return;
    const f = [...document.querySelectorAll('.split')].some(x => x.firstElementChild && x.firstElementChild.querySelector('.lv-bar') && x.querySelector(':scope>.sticky input:not([type=search]),:scope>.sticky select,:scope>.sticky textarea'));
    if (f) { const m = document.querySelector('.main'); if (m) m.scrollTo({ top: 0, behavior: 'smooth' }); }
  };
  const vw = document.getElementById('view');
  if (vw) new MutationObserver(() => { bungkus(); keForm(); masukanBanner(); }).observe(vw, { childList: true, subtree: true });
  // Tahap lihat saja: semua halaman (termasuk Beranda & Pengaturan) memakai mode "hanya lihat" milik app.js
  const v = document.getElementById('view');
  // Beranda, Alur & Pengaturan (Admin) belum bisa menyimpan dari website: paksa mode hanya-lihat; bagian Commerce/Finance/Operation diatur app.js per zona
  const paksaLihat = () => !/^#\/((commerce|finance|operation)\/|pengaturan)/.test(location.hash); // W5: Pengaturan diatur app.js (Admin)
  if (v) new MutationObserver(() => { if (paksaLihat() && !v.classList.contains('ro')) { v.classList.add('ro'); v.appendChild(document.createComment('lihat')); } }).observe(v, { attributes: true, attributeFilter: ['class'], childList: true });
});
})();
