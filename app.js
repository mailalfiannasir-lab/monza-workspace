// Monza Coffee Workspace — tampilan & logika workspace (Tahap 1)
// Departemen: Commerce (Event, Paket), Operation (Bahan, Menu & Resep, Closing), Finance (HPP & Harga, Invoice), Pengaturan.
'use strict';
(() => {
const api = window.monza;
let PERLU = [], MASUK_BUSY = false, AKUN_IPH = [], TUNGGU = [], MANUAL = new Set(); // V17: TUNGGU = kiriman iPhone yang menunggu laptop peran pengirim (dilihat Admin); MANUAL = file yang Admin terapkan sendiri // V15: usulan iPhone yang perlu dicek; kotak masuk; akun untuk login iPhone

// ---------- Alat bantu ----------
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n, l = 2) => String(n).padStart(l, '0');
const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const today = () => ymd(new Date());
const BLN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const BLS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const fDate = (s, short) => { if (!s) return '—'; const [y, m, d] = s.split('-').map(Number); return d + ' ' + (short ? BLS : BLN)[m - 1] + ' ' + y; };
const num = v => Number(String(v ?? '').replace(/\D/g, '')) || 0; // rupiah / bilangan bulat
const numS = v => { const t = String(v ?? '').trim(); const n = num(t); return /^[-−]/.test(t) ? -n : n; }; // boleh minus (potongan)
const dec = v => { // takaran & jumlah (boleh desimal: 7,5 atau 1.000)
  let s = String(v ?? '').trim().replace(/\s/g, '');
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, '').replace(',', '.'); else s = s.replace(',', '.');
  const n = parseFloat(s); return isFinite(n) ? n : 0;
};
const rp = n => { n = Math.round(n || 0); return (n < 0 ? '−' : '') + 'Rp ' + Math.abs(n).toLocaleString('id-ID'); };
const rpd = n => 'Rp ' + (n || 0).toLocaleString('id-ID', { maximumFractionDigits: 2 });
const fN = v => (v === '' || v == null || !num(v)) ? '' : num(v).toLocaleString('id-ID');
const fQ = n => (Math.round((n || 0) * 100) / 100).toLocaleString('id-ID');
const pct = (a, b) => b ? Math.round(a / b * 100) + '%' : '—';
const uid = p => p + '-' + Date.now().toString(36).toUpperCase() + Math.random().toString(36).slice(2, 5).toUpperCase();
const clone = o => JSON.parse(JSON.stringify(o));
const sumv = o => Object.values(o || {}).reduce((a, b) => a + (+b || 0), 0);
const sign = n => n < 0 ? 'neg' : n > 0 ? 'pos' : '';

// ---------- Data ----------
const COLS = ['events', 'paket', 'bahan', 'menu', 'closing', 'invoices', 'setkemasan', 'peralatan', 'kas', 'klien', 'penawaran', 'promo', 'hargajual', 'persiapan', 'duta'];
const D = {}; COLS.forEach(c => D[c] = []);
let CONF = [], PROF = { data: null, rev: 0 }, INFO = {}, KASDOC = { data: null, rev: 0 }, ATURDOC = { data: null, rev: 0 }, PERM = [];
// ---------- V14: peran & zona data ----------
// cf = Commerce & Finance (Najmul), op = Operation (Alfian), adm = Pengaturan; Admin boleh semuanya.
const ZONA = { events: 'cf', paket: 'cf', klien: 'cf', penawaran: 'cf', promo: 'cf', invoices: 'cf', kas: 'cf', hargajual: 'cf', bahan: 'op', menu: 'op', closing: 'op', setkemasan: 'op', peralatan: 'op', persiapan: 'op', duta: 'cf' };
const PERAN_ZONA = { admin: ['cf', 'op', 'adm'], commerce: ['cf'], operation: ['op'] };
const PERAN_NAMA = { admin: 'Admin (semua menu)', commerce: 'Commerce & Finance', operation: 'Operation' };
const ZONA_NAMA = { cf: 'Commerce & Finance', op: 'Operation', adm: 'Pengaturan' };
let SESI = null, MIG = null;
const webLihat = zona => { const L = window.MONZA_LIHAT; return L === true || (typeof L === 'function' && !!L(zona)); }; // website: bagian yang belum boleh diubah dari browser (tahap W1–W5); desktop: tidak ada
const boleh = zona => !webLihat(zona) && !!(SESI && (PERAN_ZONA[SESI.peran] || []).includes(zona));
const bolehCol = col => boleh(ZONA[col]);
const isAdmin = () => !!(SESI && SESI.peran === 'admin');
const zonaRute = k => /^commerce\/|^finance\//.test(k) ? 'cf' : /^operation\//.test(k) ? 'op' : null;
const keyOf = (c, r) => c === 'invoices' ? r.no : r.id;
const byId = (c, id) => D[c].find(x => keyOf(c, x) === id);
async function loadAll() {
  const rs = await Promise.all(COLS.map(c => api.list(c)));
  COLS.forEach((c, i) => D[c] = rs[i].items);
  CONF = rs.flatMap(r => r.conflicts);
  PERM = rs.filter(r => r.error === 'perm').map(r => r.path);
  PROF = await api.getProfil();
  KASDOC = await api.getDoc('kas');
  try { ATURDOC = await api.getDoc('aturan'); } catch (e) { ATURDOC = { data: null, rev: 0 }; } // Online V1.2: aturan harga & kerja sama pindah ke Commerce
  // V14: harga jual menu disimpan di Finance (finance/hargajual); dipasang ke data menu agar semua hitungan tetap sama
  D.menu.forEach(m => { const h = D.hargajual.find(x => x.id === m.id); if (h) m.harga = h.harga; });
  jejakCek();
  iphoneJadwal();
}
async function put(col, rec, isNew) {
  if (!bolehCol(col)) return { ok: false, code: 'denied' };
  const r = await api.save(col, rec, { isNew, expectRev: isNew ? 0 : (rec._rev || 0) });
  if (r.ok) { const i = D[col].findIndex(x => keyOf(col, x) === keyOf(col, r.rec)); if (i >= 0) D[col][i] = r.rec; else D[col].push(r.rec); iphoneJadwal(); if (col === 'invoices') await kunciDariInvoice(r.rec); }
  return r;
}
async function kunciDariInvoice(inv) { // Online V1.2: begitu DP masuk, tanggal DP & dasar komisi referral/duta dikunci di event (tambahan pax sesudahnya tidak menambah komisi)
  try {
    const ev = D.events.find(e => e.invoiceNo === inv.no || (inv.eventId && e.id === inv.eventId));
    if (!ev || !ev.mitra || ev.mitra.cara === 'reseller' || ev.mitra.dpTgl || !bolehCol('events')) return;
    const dp = dpInfo(inv); if (!dp || !dp.tgl) return;
    const m = { ...ev.mitra, dpTgl: dp.tgl }; if (!num(m.dasar)) m.dasar = String(invTot(inv));
    const r = await api.save('events', { ...ev, mitra: m }, { isNew: false, expectRev: ev._rev || 0 });
    if (r.ok) { const i = D.events.findIndex(x => x.id === ev.id); if (i >= 0) D.events[i] = r.rec; }
  } catch (e) {}
}
async function del(col, rec) {
  if (!bolehCol(col)) return { ok: false, code: 'denied' };
  const r = await api.del(col, keyOf(col, rec), rec._rev || 0);
  if (r.ok) { D[col] = D[col].filter(x => keyOf(col, x) !== keyOf(col, rec)); iphoneJadwal(); }
  return r;
}
function saveErr(r, what) {
  if (r.code === 'conflict') toast(what + ' ini baru saja diubah dari perangkat lain' + (r.current && r.current._dev ? ' (' + r.current._dev + ')' : '') + '. Versi terbaru dimuat — ulangi perubahan Anda lalu simpan lagi.', 1);
  else if (r.code === 'exists') toast('Kode ' + what + ' sudah dipakai.', 1);
  else if (r.code === 'denied') toast('Peran Anda (' + (SESI ? PERAN_NAMA[SESI.peran] : 'belum masuk') + ') hanya bisa melihat data ini, tidak bisa mengubahnya.', 1);
  else if (r.code === 'busy') toast('File sedang disinkronkan OneDrive. Tunggu sebentar lalu simpan lagi.', 1);
  else toast('Gagal menyimpan, coba lagi.', 1);
}

// ---------- Hitungan ----------
const SAT = { gram: 'gram', ml: 'ml', pcs: 'pcs' };
const hargaSatuan = b => dec(b.beliJumlah) > 0 ? num(b.beliHarga) / dec(b.beliJumlah) : 0;
// Online V1.1: resep dasar (resep induk, mis. Kopi Susu 1 liter) dipecah otomatis ke menu kemasan (cup 6,5 oz, 4 oz, botol 200 ml)
const isDasar = m => !!(m && m.jenis === 'dasar');
function resepEff(m) { // resep per kemasan = bahan dari resep dasar × (isi per kemasan ÷ hasil jadi) + bahan tambahan per kemasan
  const out = (m.resep || []).filter(r => r.bahanId || r.setId).map(r => ({ ...r }));
  const d = !isDasar(m) && m.dasarId ? byId('menu', m.dasarId) : null;
  if (d && isDasar(d)) { const hs = dec(d.hasilMl), k = hs > 0 ? dec(m.isiMl) / hs : 0;
    if (k) (d.resep || []).filter(r => r.bahanId || r.setId).forEach(r => out.push({ ...(r.setId ? { setId: r.setId } : { bahanId: r.bahanId }), takaran: String(Math.round(dec(r.takaran) * k * 10000) / 10000), dasar: true })); }
  return out;
}
const dasarKurang = m => { if (isDasar(m) || !m.dasarId) return ''; const d = byId('menu', m.dasarId); return !d ? 'resep dasar terhapus' : !dec(d.hasilMl) ? 'hasil jadi resep dasar belum diisi' : !dec(m.isiMl) ? 'isi per kemasan belum diisi' : ''; };
function hppMenu(m) {
  let hpp = 0; const kurang = []; { const dk = dasarKurang(m); if (dk) kurang.push(dk); }
  resepEff(m).forEach(r => {
    if (r.setId) {
      const st = byId('setkemasan', r.setId);
      if (!st) { kurang.push('set terhapus'); return; }
      (st.isi || []).forEach(x => { const bb = byId('bahan', x.bahanId); if (!bb || !hargaSatuan(bb)) kurang.push(bb ? bb.nama : 'bahan terhapus'); });
      hpp += dec(r.takaran) * hppSet(st); return;
    }
    if (!r.bahanId) return;
    const b = byId('bahan', r.bahanId);
    if (!b) { kurang.push('bahan terhapus'); return; }
    if (!hargaSatuan(b)) kurang.push(b.nama);
    hpp += dec(r.takaran) * hargaSatuan(b);
  });
  const ada = resepEff(m).length > 0;
  return { hpp, ada, lengkap: ada && !kurang.length, kurang };
}
function hitPaket(p) {
  const rows = (p.komposisi || []).filter(k => k.menuId).map(k => { const m = byId('menu', k.menuId); const h = m ? hppMenu(m) : { hpp: 0, lengkap: false }; return { m, cup: num(k.cup), hpp: h.hpp, ok: h.lengkap, tot: h.hpp * num(k.cup) }; });
  const cup = rows.reduce((a, r) => a + r.cup, 0), modal = rows.reduce((a, r) => a + r.tot, 0);
  return { rows, cup, modal, harga: num(p.harga), untung: num(p.harga) - modal, lengkap: rows.length > 0 && rows.every(r => r.ok) };
}
// V7: komposisi menu per event/penawaran (bila kosong, ikut komposisi paket)
const kompBersih = K => (K || []).filter(k => k.menuId && num(k.cup)).map(k => ({ menuId: k.menuId, cup: String(num(k.cup)) }));
const kompKey = K => JSON.stringify(kompBersih(K).map(k => [k.menuId, k.cup]).sort());
const kompKhusus = T => { const pk = byId('paket', T.paketId); return kompBersih(T.komposisi).length > 0 && (!pk || kompKey(T.komposisi) !== kompKey(pk.komposisi)); };
const komposisiOf = T => kompKhusus(T) ? kompBersih(T.komposisi) : kompBersih((byId('paket', T.paketId) || {}).komposisi);
const hitKomp = T => hitPaket({ komposisi: komposisiOf(T), harga: T.harga });
const kompTxt = K => kompBersih(K).map(k => k.cup + ' ' + ((byId('menu', k.menuId) || {}).nama || '?')).join(', ');
// Online V1.1: aturan harga 2027 (Pengaturan › Aturan harga & kerja sama) – zona, komisi mitra, honor barista, bagi laba, S&K
const SNK_2027 = ['DP minimal 50% untuk mengunci tanggal. DP tidak dapat dikembalikan.', 'Pelunasan paling lambat H-14 (14 hari sebelum tanggal acara).', 'Jadwal ulang gratis satu kali bila diberi tahu paling lambat 14 hari sebelum acara dan tanggal baru tersedia.', 'Tambahan pax paling lambat H-7, tergantung ketersediaan bahan.', 'Bila Monza membatalkan (sakit, force majeure), DP dikembalikan penuh atau tanggal dipindah.', 'Tim tiba sekitar 1 jam sebelum jam layanan; klien memberi akses ke lokasi.', 'Monza boleh memakai foto acara untuk promosi, kecuali klien keberatan.'];
const ATUR_DEF = { zona: [{ id: 'kbgr', nama: 'Kota Bogor', selisih: '-150000', transport: '200000' }, { id: 'std', nama: 'Standar', selisih: '0', transport: '450000' }, { id: 'bks', nama: 'Bekasi', selisih: '200000', transport: '650000' }], zonaBaru: 'std', resellerPct: '10', referralPct: '7', dutaPct: '7', dpPct: '50', bayarHari: '7', honor: '175000', porsiMonza: '50', sewaMaxPct: '30', bagiMaxPct: '15', snk: SNK_2027, snkMulai: '2027-01-01' };
const atur = () => { const a = (ATURDOC.data && ATURDOC.data.aturan) || (PROF.data && PROF.data.aturan) || {}; return { ...ATUR_DEF, ...a, zona: Array.isArray(a.zona) && a.zona.length ? a.zona : ATUR_DEF.zona, snk: Array.isArray(a.snk) && a.snk.length ? a.snk : ATUR_DEF.snk }; };
const zonaOf = T => T && T.zonaId ? atur().zona.find(z => z.id === T.zonaId) || null : null;
const zonaSel = val => `<select data-f="zonaId"><option value="">— tanpa zona (harga diisi manual) —</option>${atur().zona.map(z => opt(z.id, z.nama + (numS(z.selisih) ? ' (' + (numS(z.selisih) > 0 ? '+' : '−') + rp(Math.abs(numS(z.selisih))).replace('Rp ', 'Rp') + ')' : ''), val === z.id)).join('')}</select>`;
function terapkanZona(T) { // harga = harga paket + selisih zona; perkiraan transport = transport zona
  const z = zonaOf(T), pk = byId('paket', T.paketId); if (!z) return;
  if (pk && num(pk.harga)) T.harga = String(num(pk.harga) + numS(z.selisih));
  T.estBiaya = T.estBiaya || []; const tr = T.estBiaya.find(b => /transport/i.test(b.ket || ''));
  if (tr) tr.n = String(num(z.transport) || ''); else if (num(z.transport)) T.estBiaya.unshift({ ket: 'Transport', n: String(num(z.transport)) });
}
// V7: perkiraan biaya event (transport, es batu, tol, parkir, dll.)
const biayaTpl = () => { const t = PROF.data && PROF.data.biayaTpl; return Array.isArray(t) ? t : [{ ket: 'Transport', n: '' }]; }; // V8: es batu dihitung di HPP (resep/set kemasan)
const estDariTpl = () => biayaTpl().filter(b => (b.ket || '').trim()).map(b => ({ ket: b.ket.trim(), n: String(num(b.n) || '') }));
const estTot = T => (T.estBiaya || []).reduce((s, b) => s + num(b.n), 0);
const estKeBiaya = ev => (ev.estBiaya || []).filter(b => (b.ket || '').trim() || num(b.n)).map(b => ({ ket: (b.ket || '').trim(), n: String(num(b.n) || ''), dompet: 'tunai', est: String(num(b.n)) }));
const biayaHitung = b => b.alat !== 'lagi'; // peralatan "dipakai lagi" masuk Peralatan, bukan biaya event
const invTot = x => (x.items || []).reduce((a, it) => a + (num(it.q) || 1) * numS(it.h), 0);
const invPaid = x => Array.isArray(x.pays) ? x.pays.reduce((a, p) => a + num(p.n), 0) : num(x.dp);
function invStatus(x) { const t = invTot(x), p = invPaid(x); return x.batal ? 'Dibatalkan' : p > 0 && p >= t ? 'Lunas' : 'Belum lunas'; } // V8: hanya Lunas / Belum lunas (+ Dibatalkan)
const invLate = x => { const t = invTot(x); return !x.batal && x.jatuh && t && t - invPaid(x) > 0 && x.jatuh < today(); };
function invChip(x) { const s = invStatus(x); return invLate(x) ? '<span class="chip red">Lewat batas pelunasan</span>' : s === 'Lunas' ? '<span class="chip ok">Lunas</span>' : s === 'Dibatalkan' ? '<span class="chip dark">Dibatalkan</span>' : '<span class="chip warn">Belum lunas</span>'; }

// Cocokkan nominal QRIS ke kombinasi menu (maks. 4 cup per transaksi)
function cocok(n, menus, maxK = 4) {
  const ms = menus.filter(m => m.harga > 0).sort((a, b) => b.harga - a.harga), out = [];
  const go = (i, sisa, k, acc) => {
    if (out.length > 8) return;
    if (sisa === 0) { out.push({ ...acc }); return; }
    if (k === 0) return;
    for (let j = i; j < ms.length; j++) {
      const h = ms[j].harga; if (h > sisa) continue;
      acc[ms[j].id] = (acc[ms[j].id] || 0) + 1; go(j, sisa - h, k - 1, acc);
      if (--acc[ms[j].id] === 0) delete acc[ms[j].id];
    }
  };
  if (n > 0) go(0, n, maxK, {});
  return out;
}
const comboTxt = (c, ctx) => Object.entries(c).map(([id, q]) => (q > 1 ? q + '× ' : '') + (ctx[id] ? ctx[id].nama : '?')).join(' + ');
function hargaRawan(ms) { // ms: [{id,nama,harga}]
  ms = ms.filter(m => m.harga > 0); const w = [], g = {}, ctx = {};
  ms.forEach(m => { (g[m.harga] = g[m.harga] || []).push(m.nama); ctx[m.id] = m; });
  Object.entries(g).forEach(([h, ns]) => { if (ns.length > 1) w.push(ns.join(', ') + ' harganya sama (' + rp(+h) + ').'); });
  ms.forEach(m => {
    const lain = ms.filter(o => o.harga !== m.harga);
    const c = cocok(m.harga, lain, 3).filter(x => sumv(x) >= 2);
    if (c.length) w.push('Harga ' + m.nama + ' (' + rp(m.harga) + ') sama dengan ' + comboTxt(c[0], ctx) + '.');
  });
  return w;
}
function parseNominal(teks) {
  return String(teks || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean).map(l => {
    const m = l.match(/\d{1,3}(?:[.,]\d{3})+|\d+/g); if (!m) return 0;
    return Math.max(...m.map(num));
  }).filter(n => n > 0);
}

// Event
const ST = { rencana: 'Rencana', konfirmasi: 'Terkonfirmasi', selesai: 'Selesai (menunggu closing)', ditutup: 'Ditutup', batal: 'Dibatalkan' };
const ST_COMMERCE = ['rencana', 'konfirmasi', 'batal']; // V14: status yang disimpan di event (buatan Commerce)
const evAkhir = e => e.tanggalSelesai && e.tanggalSelesai > e.tanggal ? e.tanggalSelesai : e.tanggal;
// V14: "Menunggu closing" & "Ditutup" dihitung dari data closing (Operation), tidak lagi ditulis ke event.
// Status lama "selesai"/"ditutup" dari V13 tetap dibaca sebagai menunggu closing bila closing-nya belum dikunci.
function evState(e) {
  if (e.status === 'batal') return 'batal';
  const cl = D.closing.find(c => c.id === e.id);
  if (cl && cl.final) return 'ditutup';
  if (cl || e.status === 'selesai' || e.status === 'ditutup' || (e.tanggal && evAkhir(e) <= today())) return 'closing';
  return e.status || 'rencana';
}
function evChip(e) { const s = evState(e); return s === 'closing' ? '<span class="chip warn">Menunggu closing</span>' : s === 'ditutup' ? '<span class="chip ok">Ditutup</span>' : s === 'batal' ? '<span class="chip dark">Dibatalkan</span>' : s === 'konfirmasi' ? '<span class="chip red">Terkonfirmasi</span>' : '<span class="chip">Rencana</span>'; }
const jenisChip = j => j === 'percup' ? '<span class="chip percup">Per Cup</span>' : '<span class="chip paket">Paket</span>';
const evInvoice = e => (e.invoiceNo && D.invoices.find(i => i.no === e.invoiceNo)) || D.invoices.find(i => i.eventId === e.id) || null;
function nextEvId(tgl) { const d = tgl || today(); const pre = 'EV-' + d.slice(2, 4) + d.slice(5, 7) + '-'; const max = D.events.filter(x => (x.id || '').startsWith(pre)).reduce((m, x) => Math.max(m, num(x.id.slice(pre.length))), 0); return pre + pad(max + 1, 3); }
const menuAktif = () => D.menu.filter(m => m.aktif !== false && !isDasar(m)).sort((a, b) => a.nama.localeCompare(b.nama));
const menuJual = () => D.menu.filter(m => !isDasar(m)); // Online V1.1: resep dasar tidak dijual langsung

// Closing
function ctxMenus(cl) {
  if (cl && cl.final && cl.snapshot) return cl.snapshot;
  const o = {}; D.menu.forEach(m => { o[m.id] = { nama: m.nama, harga: num(m.harga), hpp: hppMenu(m).hpp }; }); return o;
}
function newClosing(ev) {
  const base = { id: ev.id, eventId: ev.id, jenis: ev.jenis, final: false, biaya: estKeBiaya(ev), catatan: '' };
  if (ev.jenis === 'percup') return { ...base, qris: { teks: '', rows: [], totalApp: '' }, tunai: { kasAkhir: '', modalAwal: '', cara: 'manual', manual: {}, cupAwal: '', cupAkhir: '' }, potQris: '' };
  const komp = komposisiOf(ev), pakai = {};
  komp.forEach(k => { pakai[k.menuId] = String((num(pakai[k.menuId]) || 0) + num(k.cup)); });
  const P = promoOf(ev); // cup bonus promo ikut tersaji
  if (P && P.v.cup) Object.entries(bonusSebar(ev, P, komp)).forEach(([id, n]) => { pakai[id] = String((num(pakai[id]) || 0) + n); });
  return { ...base, pakai, bonusCup: P && P.v.cup ? P.v.cup : 0 };
}
function menuEvent(ev, ctx) {
  const ids = (ev.menuIds && ev.menuIds.length ? ev.menuIds : menuAktif().map(m => m.id)).filter(id => ctx[id]);
  return ids;
}
const modeOf = cl => cl.mode || (cl.final ? 'resep' : 'aktual');
function hitClosing(cl, ev) {
  const ctx = ctxMenus(cl), mode = modeOf(cl), biayaLain = (cl.biaya || []).filter(biayaHitung).reduce((a, b) => a + num(b.n), 0);
  const sisaJual = mode === 'aktual' ? (cl.sisa || []).reduce((a, b) => a + num(b.n), 0) : 0;
  if (cl.jenis === 'percup') {
    const ids = menuEvent(ev, ctx), menus = ids.map(id => ({ id, harga: ctx[id].harga }));
    const q = cl.qris || {};
    const src = [...(q.csv || []).map(r => ({ ...r, src: 'csv' })), ...(q.rows || []).map(r => ({ ...r, src: 'man' }))];
    const rows = src.map(r => {
      const opts = cocok(r.n, menus); let st, combo = null;
      if (opts.length === 1) { st = 'auto'; combo = opts[0]; }
      else if (opts.length > 1) { if (r.pick != null && opts[r.pick]) { st = 'manual'; combo = opts[r.pick]; } else st = 'ambigu'; }
      else st = 'lain';
      return { ...r, opts, st, combo };
    });
    const cupQ = {}; rows.forEach(r => { if (r.combo) for (const k in r.combo) cupQ[k] = (cupQ[k] || 0) + r.combo[k]; });
    const sumCupQ = sumv(cupQ), hppQ = Object.entries(cupQ).reduce((a, [k, n]) => a + n * (ctx[k] ? ctx[k].hpp : 0), 0);
    const omzetQ = rows.reduce((a, r) => a + r.n, 0), omzetLain = rows.filter(r => r.st === 'lain').reduce((a, r) => a + r.n, 0);
    const nAmb = rows.filter(r => r.st === 'ambigu').length, nLain = rows.filter(r => r.st === 'lain').length;
    // penjualan belum dibayar (piutang)
    const cupP = {}; let piutang = 0, piutangBelum = 0, hppP = 0;
    (cl.piutang || []).forEach(p => { const c = num(p.cup), m = ctx[p.menuId], n = num(p.n) || (m ? c * m.harga : 0); piutang += n; if (!p.lunas) piutangBelum += n; if (m && c) { cupP[p.menuId] = (cupP[p.menuId] || 0) + c; hppP += c * m.hpp; } });
    const cupPiutang = sumv(cupP);
    const t = cl.tunai || {}, omzetT = Math.max(0, num(t.kasAkhir) - num(t.modalAwal));
    const cupT = {}; let cupTunai = 0, hppT = 0, nilaiMenuT = 0, avg = 0;
    if (t.cara === 'cup') {
      const pakai = num(t.cupAwal) - num(t.cupAkhir);
      cupTunai = Math.max(0, pakai - sumCupQ - cupPiutang);
      avg = sumCupQ ? hppQ / sumCupQ : (ids.length ? ids.reduce((a, id) => a + ctx[id].hpp, 0) / ids.length : 0);
      hppT = cupTunai * avg;
    } else ids.forEach(id => { const c = num((t.manual || {})[id]); if (c) { cupT[id] = c; cupTunai += c; hppT += c * ctx[id].hpp; nilaiMenuT += c * ctx[id].harga; } });
    const potCsv = (q.csv || []).reduce((a, r) => a + Math.max(0, r.n - (r.net == null ? r.n : r.net)), 0) + (q.potFile || []).reduce((a, r) => a + num(r.n), 0);
    const sewa = num(ev.sewaBooth), potManual = num(cl.potQris), pot = potManual + potCsv;
    const penjualan = omzetQ + omzetT + piutang, hppResep = hppQ + hppT + hppP;
    const bhPct = bagiPct(ev), bagi = Math.round(penjualan * bhPct / 100); // V12: bagi hasil ke panitia (% dari penjualan)
    const base = { jenis: 'percup', mode, ctx, ids, rows, nCsv: (q.csv || []).length, cupQ, cupT, cupP, sumCupQ, cupTunai, cupPiutang, avg, omzetQ, omzetT, piutang, piutangBelum, omzetLain, nAmb, nLain, hppQ, hppT, hppResep, nilaiMenuT, sewa, bhPct, bagi, pot, potCsv, potManual, biayaLain, sisaJual, penjualan, cup: sumCupQ + cupTunai + cupPiutang };
    if (mode === 'aktual') { const omzet = penjualan + sisaJual, biaya = biayaLain + sewa + bagi + pot; return { ...base, omzet, hpp: 0, biaya, laba: omzet - biaya }; }
    const omzet = penjualan, biaya = sewa + bagi + biayaLain + pot;
    return { ...base, omzet, hpp: hppResep, biaya, laba: omzet - hppResep - biaya };
  }
  const inv = evInvoice(ev); let penjualan, sumber;
  if (inv) { penjualan = inv.batal ? invPaid(inv) : invTot(inv); sumber = inv.batal ? 'DP diterima (acara batal) · invoice ' + inv.no : 'Total tagihan invoice ' + inv.no; }
  else { penjualan = linesTot(dealLines(ev)); sumber = 'Nilai kesepakatan di event (belum ada invoice)'; }
  const Pm = promoOf(ev); if (Pm) sumber += ' · promo ' + Pm.pr.nama + ' (' + promoTxt(Pm.pr) + ')';
  const pakai = cl.pakai || {}; let hppResep = 0, cup = 0;
  Object.entries(pakai).forEach(([id, c]) => { c = num(c); cup += c; hppResep += c * (ctx[id] ? ctx[id].hpp : 0); });
  const km = komisiInfo(ev, inv && inv.batal ? 0 : penjualan), komisi = km ? km.n : 0; // Online V1.1: fee/komisi mitra = biaya event
  if (mode === 'aktual') { const omzet = penjualan + sisaJual; return { jenis: 'paket', mode, ctx, inv, penjualan, sisaJual, sumber, cup, hppResep, hpp: 0, biayaLain, km, komisi, biaya: biayaLain + komisi, omzet, laba: omzet - biayaLain - komisi }; }
  return { jenis: 'paket', mode, ctx, inv, penjualan, sisaJual: 0, sumber, cup, hppResep, hpp: hppResep, biayaLain, km, komisi, biaya: biayaLain + komisi, omzet: penjualan, laba: penjualan - hppResep - biayaLain - komisi };
}

// ---------- Impor CSV GoPay Merchant ----------
function parseCSV(t) {
  t = String(t || '').replace(/^﻿/, '');
  const first = t.split(/\r?\n/)[0] || '', sep = (first.split(';').length > first.split(',').length) ? ';' : ',';
  const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) { if (c === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true;
    else if (c === sep) { row.push(f); f = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; row.push(f); rows.push(row); row = []; f = ''; }
    else f += c;
  }
  if (f || row.length) { row.push(f); rows.push(row); }
  return rows.filter(r => r.length > 1 || (r[0] || '').trim());
}
const MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, mei: 5, jun: 6, jul: 7, aug: 8, agu: 8, agt: 8, sep: 9, oct: 10, okt: 10, nov: 11, dec: 12, des: 12 };
function parseWaktu(s) { // "23 Nov 2026 - 17:55:08", "2026-11-23 17:55", "23/11/2026"
  s = String(s || '').trim(); let m;
  if ((m = s.match(/(\d{1,2})\s+([A-Za-z]{3,})\.?\s+(\d{4})(?:\D+(\d{1,2}):(\d{2}))?/))) { const mo = MON[m[2].slice(0, 3).toLowerCase()]; if (mo) return { d: m[3] + '-' + pad(mo) + '-' + pad(m[1]), t: m[4] ? pad(m[4]) + ':' + m[5] : '' }; }
  if ((m = s.match(/(\d{4})-(\d{2})-(\d{2})(?:\D+(\d{1,2}):(\d{2}))?/))) return { d: m[1] + '-' + m[2] + '-' + m[3], t: m[4] ? pad(m[4]) + ':' + m[5] : '' };
  if ((m = s.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\D+(\d{1,2}):(\d{2}))?/))) return { d: m[3] + '-' + pad(m[2]) + '-' + pad(m[1]), t: m[4] ? pad(m[4]) + ':' + m[5] : '' };
  return null;
}
const amt = v => { const x = parseFloat(String(v ?? '').replace(/[^\d.\-]/g, '')); return isFinite(x) ? Math.round(x) : 0; };
function bacaGopay(files, ev, q) {
  const d1 = ev.tanggal, d2 = ev.tanggalSelesai && ev.tanggalSelesai > ev.tanggal ? ev.tanggalSelesai : ev.tanggal;
  const jm = q.jamMulai || '', js = q.jamSelesai || '';
  const st = { baru: 0, bukanSukses: 0, luar: 0, dobel: 0, pot: 0, fileTrx: 0, filePot: 0, asing: 0 };
  const csv = [...(q.csv || [])], potFile = [...(q.potFile || [])];
  const seen = new Set(csv.map(r => r.no)), seenP = new Set(potFile.map(r => r.no));
  for (const f of files) {
    const rows = parseCSV(f.text); if (!rows.length) continue;
    const h = rows[0].map(x => x.trim()), ix = k => h.indexOf(k), g = (r, k) => ix(k) >= 0 ? (r[ix(k)] || '').trim() : '';
    if (ix('Harga') >= 0 && (ix('No. Transaksi') >= 0 || ix('Transaksi Dibuat') >= 0)) {
      st.fileTrx++;
      for (const r of rows.slice(1)) {
        if (!/^sukses|success/i.test(g(r, 'Status'))) { st.bukanSukses++; continue; }
        const w = parseWaktu(g(r, 'Transaksi Dibuat'));
        if (!w || w.d < d1 || w.d > d2 || (jm && w.t && w.t < jm) || (js && w.t && w.t > js)) { st.luar++; continue; }
        const no = g(r, 'No. Transaksi') || (w.d + w.t + g(r, 'Harga') + g(r, 'No. Ref'));
        if (seen.has(no)) { st.dobel++; continue; }
        seen.add(no);
        const n = amt(g(r, 'Harga')), net = g(r, 'Pendapatan Bersih') ? amt(g(r, 'Pendapatan Bersih')) : n;
        if (n > 0) { csv.push({ no, d: w.d, t: w.t, n, net, pick: null }); st.baru++; }
      }
    } else if (ix('Tipe Pemotongan') >= 0) {
      st.filePot++;
      for (const r of rows.slice(1)) {
        if (/gagal|batal|failed|cancel/i.test(g(r, 'Status'))) continue;
        const w = parseWaktu(g(r, 'Biaya untuk Tanggal'));
        if (!w || w.d < d1 || w.d > d2) continue;
        const no = g(r, 'No. Tagihan') || g(r, 'No. Ref') || (w.d + g(r, 'Jumlah'));
        if (seenP.has(no)) continue; seenP.add(no);
        potFile.push({ no, d: w.d, tipe: g(r, 'Tipe Pemotongan'), n: String(Math.abs(amt(g(r, 'Jumlah')))) }); st.pot++;
      }
    } else st.asing++;
  }
  csv.sort((a, b) => (a.d + a.t).localeCompare(b.d + b.t));
  return { csv, potFile, st };
}

// ---------- Tampilan umum ----------
let tT;
function toast(m, bad) { const t = $('#toast'); t.textContent = m; t.className = 'on' + (bad ? ' bad' : ''); clearTimeout(tT); tT = setTimeout(() => t.className = bad ? 'bad' : '', bad ? 8000 : 3500); }
function sure(b, txt = 'Yakin?') {
  if (b.dataset.sure === '1') return true;
  const o = b.textContent; b.dataset.sure = '1'; b.textContent = txt;
  setTimeout(() => { if (b.isConnected && b.dataset.sure === '1') { b.dataset.sure = ''; b.textContent = o; } }, 4000);
  return false;
}
const head = (crumb, title, lead, right = '') => { // V8: tombol "Kembali" dipindah ke kiri, di atas judul
  let back = ''; right = right.replace(/<a class="btn" href="([^"]+)">Kembali(?: ke daftar)?<\/a>/, (m, h) => { back = `<a class="back" href="${h}">← Kembali ke daftar</a>`; return ''; });
  return headInner(crumb, title, lead, right, back);
};
const headInner = (crumb, title, lead, right, back) => `<div class="row" style="justify-content:space-between;align-items:flex-end;margin:16px 0 14px"><div>${back}<div class="crumb">${crumb}</div><h1>${title}</h1>${lead ? `<p class="lead" style="margin:0">${lead}</p>` : ''}</div><div class="row">${right}</div></div>`;
// ---------- V8: daftar dengan sort (klik judul kolom), filter, dan cari ----------
// Pilihan sort & filter diingat di perangkat ini (localStorage); kata cari hanya selama aplikasi terbuka.
const LS_KEY = 'mz_daftar_v8';
const LSTATE = (() => { try { return JSON.parse(localStorage.getItem(LS_KEY) || '{}') || {}; } catch (e) { return {}; } })();
const QMEM = {}, LCFG = {};
const lsSave = () => { try { localStorage.setItem(LS_KEY, JSON.stringify(LSTATE)); } catch (e) { /* abaikan */ } };
const lsLow = x => String(x == null ? '' : x).toLowerCase();
function lstState(key) {
  const c = LCFG[key], s = LSTATE[key] || (LSTATE[key] = {});
  const col = c.cols.find(x => x.k === s.s && x.v);
  if (!col) { s.s = c.sort[0]; s.d = c.sort[1]; }
  (c.groups || []).forEach((g, gi) => { if (!g.opts.some(o => o[0] === s['f' + gi])) s['f' + gi] = g.def || g.opts[0][0]; });
  return s;
}
function lstRows(key) {
  const c = LCFG[key], s = lstState(key);
  let rows = c.rows.filter(r => (c.groups || []).every((g, gi) => { const o = g.opts.find(o => o[0] === s['f' + gi]); return !o || !o[2] || o[2](r); }));
  const q = lsLow(QMEM[key]).trim();
  if (q && c.cari) rows = rows.filter(r => lsLow(c.cari(r)).includes(q));
  const col = c.cols.find(x => x.k === s.s);
  if (col && col.v) {
    const kosong = v => v == null || v === '' || (typeof v === 'number' && isNaN(v));
    rows = rows.map((r, i) => ({ r, i, v: col.v(r) })).sort((a, b) => {
      const ea = kosong(a.v), eb = kosong(b.v);
      if (ea || eb) return ea && eb ? a.i - b.i : ea ? 1 : -1; // yang kosong selalu di bawah
      const d = typeof a.v === 'number' && typeof b.v === 'number' ? a.v - b.v : String(a.v).localeCompare(String(b.v), 'id', { numeric: true, sensitivity: 'base' });
      return d * s.d || a.i - b.i;
    }).map(x => x.r);
  }
  return rows;
}
// Ikon urutan di judul kolom: website memakai ikon garis biasa (iPhone menggambar ↕ sebagai emoji); desktop tetap teks
const ikonUrut = d => window.MONZA_WEB
  ? `<svg viewBox="0 0 12 14" aria-hidden="true">${d > 0 ? '<path d="M6 12V2M2.5 5.5L6 2l3.5 3.5"/>' : d < 0 ? '<path d="M6 2v10M2.5 8.5L6 12l3.5-3.5"/>' : '<path d="M3 5.5L6 2.5l3 3M3 8.5l3 3 3-3"/>'}</svg>`
  : (d > 0 ? '▲' : d < 0 ? '▼' : '↕');
function lstTable(key) {
  const c = LCFG[key], s = lstState(key);
  if (!c.rows.length) return c.empty0 || '<div class="empty">Belum ada data.</div>';
  const rows = lstRows(key);
  const cnt = window.MONZA_WEB ? lstCount(key, rows.length) : '';
  if (!rows.length) return cnt + '<div class="empty">Tidak ada yang cocok dengan filter atau kata cari ini.</div>';
  return cnt + `<table class="tbl"><thead><tr>${c.cols.map(x => `<th class="${x.r ? 'r' : ''}${x.v ? ' srt' : ''}"${x.v ? ` data-ls="${key}|s|${x.k}" title="Klik untuk mengurutkan"` : ''}${x.w ? ` style="width:${x.w}"` : ''}>${x.l}${x.v ? `<span class="ar">${ikonUrut(s.s === x.k ? s.d : 0)}</span>` : ''}</th>`).join('')}</tr></thead><tbody>${rows.map(c.row).join('')}</tbody>${c.foot ? c.foot(rows) : ''}</table>`;
}
function lstInner(key) {
  if (window.MONZA_WEB) return lstInnerWeb(key);
  const c = LCFG[key], s = lstState(key);
  const grp = (c.groups || []).map((g, gi) => `<div class="lv-f">${g.opts.map(o => `<button class="btn sm${s['f' + gi] === o[0] ? ' pri' : ''}" data-ls="${key}|f${gi}|${o[0]}">${o[1]} (${o[2] ? c.rows.filter(o[2]).length : c.rows.length})</button>`).join('')}</div>`).join('');
  const cari = c.cari ? `<input type="search" class="lv-q" data-lsq="${key}" value="${esc(QMEM[key] || '')}" placeholder="${esc(c.ph || 'Cari…')}" aria-label="Cari">` : '';
  return (grp || cari ? `<div class="lv-bar">${grp}${cari}</div>` : '') + `<div class="lv-t">${lstTable(key)}</div>`;
}
// ---------- Website (W3.1): filter & sort ringkas untuk HP – gaya ringkaspaham.id/library, warna Monza ----------
// Hanya dipakai bila window.MONZA_WEB (diatur monza-web.js); desktop tetap memakai deret tombol di atas.
// Satu kotak cari + kotak filter (daftarnya baru terbuka saat disentuh) + tulisan "Menampilkan N dari M"; urutan lewat klik judul kolom (keputusan pemilik).
const SVG_CARI = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>';
const SVG_PANAH = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
const SVG_CEK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
// Satu kotak pilihan. opts = [{ l: label, n?: jumlah, on: terpilih, attr: atribut HTML, href?: bila tautan }]
function ddHtml(o) {
  const li = o.opts.map(x => `<${x.href ? 'a' : 'button type="button"'} class="dd-o${x.on ? ' on' : ''}" role="option" aria-selected="${x.on ? 'true' : 'false'}"${x.href ? ` href="${esc(x.href)}"` : ''} ${x.attr || ''}><i class="ck">${x.on ? SVG_CEK : ''}</i><span class="dd-l">${esc(x.l)}</span>${x.n != null ? `<span class="dd-n">${x.n}</span>` : ''}</${x.href ? 'a' : 'button'}>`).join('');
  return `<div class="dd${o.cls ? ' ' + o.cls : ''}"><button type="button" class="dd-b${o.on ? ' on' : ''}" data-ddt aria-haspopup="listbox" aria-expanded="false" aria-label="${esc(o.aria || '')}">${o.ic || ''}<span class="dd-l">${esc(o.label)}</span>${o.count != null ? `<span class="dd-n">(${o.count})</span>` : ''}${SVG_PANAH}</button><div class="dd-p" role="listbox">${li}</div></div>`;
}
const lstAktif = key => { const c = LCFG[key], s = lstState(key); return (c.groups || []).some((g, gi) => s['f' + gi] !== (g.def || g.opts[0][0])) || !!lsLow(QMEM[key]).trim(); };
function lstCount(key, n) {
  const c = LCFG[key];
  return `<div class="lv-cnt"><span>Menampilkan ${n} dari ${c.rows.length} ${esc(c.unit || 'data')}</span>${lstAktif(key) ? `<button type="button" class="lv-rs" data-ls="${key}|r|x">Atur ulang</button>` : ''}</div>`;
}
function lstInnerWeb(key) {
  const c = LCFG[key], s = lstState(key);
  const grp = (c.groups || []).map((g, gi) => {
    const cnt = o => o[2] ? c.rows.filter(o[2]).length : c.rows.length, cur = g.opts.find(o => o[0] === s['f' + gi]) || g.opts[0];
    return ddHtml({ aria: 'Filter', label: cur[1], count: cnt(cur), on: cur[0] !== (g.def || g.opts[0][0]), opts: g.opts.map(o => ({ l: o[1], n: cnt(o), on: o[0] === cur[0], attr: `data-ls="${key}|f${gi}|${o[0]}"` })) });
  }).join('');
  const cari = c.cari ? `<div class="lv-s">${SVG_CARI}<input type="search" class="lv-q" data-lsq="${key}" value="${esc(QMEM[key] || '')}" placeholder="${esc(c.ph || 'Cari…')}" aria-label="Cari"></div>` : '';
  return `<div class="lv-bar lv-w">${cari}${grp}</div><div class="lv-t">${lstTable(key)}</div>`;
}
// Kotak pilihan terbuka/tertutup (dipakai daftar dan Rentang waktu)
function ddTutup(d) { d.classList.remove('open', 'up', 'rt'); const b = d.querySelector('[data-ddt]'); if (b) b.setAttribute('aria-expanded', 'false'); }
function ddBuka(d) {
  d.classList.add('open'); const b = d.querySelector('[data-ddt]'), p = d.querySelector('.dd-p'); if (b) b.setAttribute('aria-expanded', 'true');
  const r = d.getBoundingClientRect(), h = p.offsetHeight, w = p.offsetWidth, vh = window.innerHeight, vw = window.innerWidth;
  if (r.bottom + 6 + h > vh - 8 && r.top - 6 - h > 8) d.classList.add('up');
  if (r.left + w > vw - 8) d.classList.add('rt');
  const cur = p.querySelector('.dd-o.on'); if (cur && p.scrollHeight > p.clientHeight) p.scrollTop = Math.max(0, cur.offsetTop - 60);
}
document.addEventListener('click', e => {
  const t = e.target.closest('[data-ddt]'), dd = t && t.closest('.dd');
  document.querySelectorAll('.dd.open').forEach(d => { if (d !== dd) ddTutup(d); });
  if (dd) { if (dd.classList.contains('open')) ddTutup(dd); else ddBuka(dd); return; }
  const o = e.target.closest('.dd-o'); if (o) { const d = o.closest('.dd'); if (d) ddTutup(d); }
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') document.querySelectorAll('.dd.open').forEach(ddTutup); });
// Buat daftar: cfg = { rows, cols:[{k,l,v?,r?,w?,d0?}], row, sort:[kolom, 1|-1], groups?:[{def, opts:[[id,label,fn?]]}], cari?, ph?, foot?, empty0?, done? }
function lst(key, cfg) { LCFG[key] = cfg; return `<div class="lv" id="lv-${key}">${lstInner(key)}</div>`; }
function lstDone(key) { const c = LCFG[key]; if (c && c.done) c.done(); }
document.addEventListener('click', e => {
  const b = e.target.closest('[data-ls]'); if (!b) return;
  const [key, k, v] = b.dataset.ls.split('|'); if (!LCFG[key]) return;
  const s = lstState(key);
  if (k === 's') { if (s.s === v) s.d = -s.d; else { s.s = v; s.d = (LCFG[key].cols.find(x => x.k === v) || {}).d0 || 1; } }
  else if (k === 'o') { const [kk, dd] = v.split(':'); s.s = kk; s.d = +dd > 0 ? 1 : -1; }
  else if (k === 'r') { (LCFG[key].groups || []).forEach((g, gi) => { s['f' + gi] = g.def || g.opts[0][0]; }); QMEM[key] = ''; }
  else s[k] = v;
  lsSave();
  const el = $('#lv-' + key); if (el) { el.innerHTML = lstInner(key); lstDone(key); }
});
document.addEventListener('input', e => {
  const el = e.target; if (!el.dataset || !el.dataset.lsq) return;
  const key = el.dataset.lsq; QMEM[key] = el.value;
  const t = $('#lv-' + key + ' .lv-t'); if (t) { t.innerHTML = lstTable(key); lstDone(key); }
});
const opt = (v, label, sel) => `<option value="${esc(v)}"${sel ? ' selected' : ''}>${esc(label)}</option>`;
function setPath(o, p, v) { const ks = p.split('.'); let x = o; ks.slice(0, -1).forEach((k, i) => { if (x[k] == null) x[k] = /^\d+$/.test(ks[i + 1]) ? [] : {}; x = x[k]; }); x[ks[ks.length - 1]] = v; }
function getPath(o, p) { return p.split('.').reduce((x, k) => x == null ? x : x[k], o); }
function bindVal(el) {
  const t = el.dataset.t; let v;
  if (el.type === 'checkbox') v = el.checked;
  else if (t === 'rp') { const n = num(el.value); el.value = n ? n.toLocaleString('id-ID') : ''; v = n ? String(n) : ''; }
  else if (t === 'int') { const n = num(el.value); el.value = n ? String(n) : ''; v = el.value; }
  else v = el.value;
  setPath(F, el.dataset.f, v); dirty = true;
}
const inp = (f, val, attrs = '') => `<input data-f="${f}" value="${esc(val)}" ${attrs}>`;
const inRp = (f, val, attrs = '') => `<input data-f="${f}" data-t="rp" inputmode="numeric" value="${fN(val)}" ${attrs}>`;

// ---------- Router ----------
let F = null, dirty = false, V = {}, lastHash = location.hash, still = false, animT = 0; // still = gambar ulang tanpa animasi masuk
const ROUTES = {};
function parseHash() { const h = location.hash.replace(/^#\/?/, '') || 'beranda'; const [p, qs] = h.split('?'); return { parts: p.split('/').map(decodeURIComponent), q: Object.fromEntries(new URLSearchParams(qs || '')) }; }
window.addEventListener('hashchange', () => {
  if (dirty && !confirm('Perubahan belum disimpan. Tinggalkan halaman ini?')) { history.replaceState(null, '', lastHash); return; }
  dirty = false; lastHash = location.hash; route();
});
// V8: tombol Duplikat (Menu, Paket Booth, Set Kemasan) – salinan dibuka sebagai data baru
let DUP = null;
function dupAmbil(col) { if (!DUP || DUP.col !== col) return null; const { _rev, _upd, _dev, ...x } = DUP.data; DUP = null; return { ...x, id: '', nama: (x.nama || '') + ' (salinan)' }; }
function dupMulai(col, href) { if (dirty) { toast('Simpan dulu perubahan sebelum menduplikat.', 1); return; } DUP = { col, data: clone(F) }; go(href); }
const go = h => { if (location.hash === h) { dirty = false; route(); } else location.hash = h; };
function route() {
  const { parts, q } = parseHash();
  const key = parts.slice(0, 2).join('/'), id = parts[2];
  V = {}; F = null; dirty = false;
  $('#view').className = ''; $('#main').scrollTop = 0;
  const k = ROUTES[key] ? key : (ROUTES[parts[0]] ? parts[0] : 'beranda');
  $$('.nav a').forEach(a => { if (a.dataset.r === k) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  ROUTES[k](id, q);
  aturZona(k);
  if (!still) { // kartu muncul berurutan hanya saat pindah halaman; kelas dilepas agar form yang digambar ulang tidak ikut bergerak
    const v = $('#view'); v.classList.add('anim'); clearTimeout(animT); animT = setTimeout(() => v.classList.remove('anim'), 1100);
  }
  renderAlerts();
}
function rerender() { const s = $('#main').scrollTop; const d = dirty; still = true; try { route(); } finally { still = false; } dirty = d; $('#main').scrollTop = s; }
function renderSide() {
  const cl = D.events.filter(e => evState(e) === 'closing').length;
  const late = D.invoices.filter(invLate).length;
  const set = (id, n) => { const el = $(id); el.hidden = !n; el.textContent = n; };
  set('#c-cl', cl); set('#c-inv', late); set('#c-kf', CONF.length);
  const f = INFO.folder || '';
  $('#sbFoot').innerHTML = (SESI ? `<div class="sb-user"><b>${esc(SESI.nama)}</b><span>${esc(PERAN_NAMA[SESI.peran] || '')}</span><button class="btn sm" id="keluarBtn" title="Keluar dan kunci aplikasi">Keluar</button></div>` : '') + `Perangkat: <b>${esc(INFO.device || '—')}</b><br>Folder data: <b title="${esc(f)}">${esc(f.split(/[\\/]/).slice(-2).join('/'))}</b><br>Versi ${esc(INFO.version || '')}`;
  $$('.nav h6[data-z]').forEach(h => { h.classList.toggle('lihat', !boleh(h.dataset.z)); });
}
function renderAlerts(extra = '') {
  let h = '';
  if (RO_Z && webLihat(RO_Z) && SESI && (PERAN_ZONA[SESI.peran] || []).includes(RO_Z)) h += `<div class="alert ro-b"><span><b>Hanya lihat di website.</b> Bagian ${ZONA_NAMA[RO_Z]} belum bisa diubah dari website (menyusul di tahap berikutnya). Untuk sementara ubah lewat aplikasi laptop atau Monza Workspace iPhone.</span></div>`;
  else if (RO_Z) h += `<div class="alert ro-b"><span><b>Hanya lihat.</b> Bagian ${ZONA_NAMA[RO_Z]} diubah oleh ${RO_Z === 'cf' ? 'Commerce &amp; Finance (Najmul)' : 'Operation (Alfian)'} atau Admin. Anda masuk sebagai ${esc(SESI ? SESI.nama : '')} – ${esc(SESI ? PERAN_NAMA[SESI.peran] : '')}.</span></div>`;
  if (JEJAK.length && isAdmin()) h += `<div class="alert bad"><span><b>Peringatan jejak pengubah:</b> ${JEJAK.length} file terakhir disimpan oleh peran yang bukan pemilik bagiannya${JEJAK.some(j => j.tanpa) ? ' atau tanpa login (kemungkinan dari aplikasi V13 yang belum diganti)' : ''}. Mis. ${esc(JEJAK[0].ket)}.</span><a class="btn sm" href="#/pengaturan">Lihat di Pengaturan</a></div>`;
  if (PERM.length) h += `<div class="alert bad"><span>Aplikasi tidak diizinkan membuka folder data (${esc(PERM[0])}). Buka aplikasi dari folder Applications (bukan dari Terminal), atau izinkan akses di System Settings › Privacy &amp; Security › Files and Folders, lalu muat ulang (Cmd+R).</span></div>`;
  if (TUNGGU.length && isAdmin()) { const nm = [...new Set(TUNGGU.map(t => t.actor.nama))]; h += `<div class="alert"><span><b>Kiriman iPhone menunggu laptop ${esc(nm.join(' / '))}:</b> ${TUNGGU.length} file. Diterapkan otomatis saat laptop ${esc(nm.join(' / '))} dibuka – laptop Admin tidak ikut menerapkan agar data tidak bentrok.</span><a class="btn sm" href="#/masukan">Lihat</a></div>`; }
  if (PERLU.length) h += `<div class="alert bad"><span><b>Usulan dari iPhone perlu dicek:</b> ${PERLU.reduce((a, x) => a + (x.gagal || []).length, 0)} usulan tidak bisa diterapkan otomatis. Lihat alasannya lalu masukkan manual bila perlu.</span><a class="btn sm" href="#/masukan">Lihat</a></div>`;
  if (CONF.length) h += `<div class="alert bad"><span>Ada ${CONF.length} salinan konflik OneDrive (data dobel karena diubah di dua perangkat). Bereskan di Pengaturan.</span><a class="btn sm" href="#/pengaturan">Buka Pengaturan</a></div>`;
  $('#alerts').innerHTML = h + extra;
}
function staleCheck(col, cur) { // data yang sedang diedit berubah di perangkat lain?
  if (!cur || !F || !F._rev) return;
  const disk = byId(col, keyOf(col, F));
  if (disk && (disk._rev || 0) !== (F._rev || 0)) renderAlerts(`<div class="alert"><span>Data ini baru saja diubah dari perangkat lain (${esc(disk._dev || '')}). Bila Anda menyimpan, simpan akan ditolak.</span><button class="btn sm" id="reloadStale">Muat versi terbaru</button></div>`);
}
document.addEventListener('click', e => { if (e.target.id === 'reloadStale') { dirty = false; rerender(); } });

$('#view').addEventListener('input', e => { if (V.input) V.input(e); else if (e.target.dataset.f && F) { bindVal(e.target); V.calc && V.calc(); } });
$('#view').addEventListener('click', e => {
  const b = e.target.closest('[data-a]');
  if (b && V.act) { e.preventDefault(); V.act(b.dataset.a, b, e); return; }
  const tr = e.target.closest('tr[data-go]'); if (tr && !e.target.closest('a,button,input,select')) go(tr.dataset.go);
});

// ---------- Beranda ----------
ROUTES['beranda'] = () => {
  const t = today(), mon = t.slice(0, 7);
  const upcoming = D.events.filter(e => e.tanggal >= t && !['batal', 'ditutup'].includes(evState(e))).sort((a, b) => a.tanggal.localeCompare(b.tanggal));
  const tunggu = D.events.filter(e => evState(e) === 'closing').sort((a, b) => a.tanggal.localeCompare(b.tanggal));
  const tagih = D.invoices.filter(x => !x.batal && invTot(x) - invPaid(x) > 0).sort((a, b) => (invLate(b) - invLate(a)) || String(a.jatuh || '').localeCompare(String(b.jatuh || '')));
  const sisa = tagih.reduce((a, x) => a + invTot(x) - invPaid(x), 0);
  const menuHarga = D.menu.some(m => num(m.harga) > 0);
  const RB = ringkasBulan(mon), saldo = saldoDompet(), ds = dompetList();
  const steps = [
    ['Pilih folder data di OneDrive', /onedrive/i.test(INFO.folder || ''), '#/pengaturan', 'Pengaturan'],
    ['Impor data Monza Invoice V1', D.invoices.length > 0, '#/pengaturan', 'Impor'],
    ['Isi bahan & harga beli dari barista', D.bahan.length > 0, '#/operation/bahan', 'Bahan'],
    ['Susun menu & resep', D.menu.some(m => hppMenu(m).ada), '#/operation/menu', 'Menu & Resep'],
    ['Tetapkan harga jual per menu', menuHarga, '#/finance/hpp', 'HPP & Harga'],
    ['Susun paket booth', D.paket.length > 0, '#/commerce/paket', 'Paket'],
    ['Atur saldo awal dompet di Kas', !!(KASDOC.data && (KASDOC.data.dompet || []).some(d => num(d.saldoAwal) || d.tglSaldoAwal)), '#/finance/kas/saldo', 'Kas']
  ];
  const belum = steps.filter(s => !s[1]).length;
  const tal = talanganBelum(), pnBuka = D.penawaran.filter(p => ['draf', 'dikirim'].includes(p.status || 'draf'));
  const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const hariIni = HARI[new Date(t + 'T00:00:00').getDay()] + ', ' + fDate(t);
  const cupBulan = RB.tutup.reduce((a, x) => a + (x.c.hasil.cup || 0), 0);
  const totSaldo = sumv(saldo), plus = ds.reduce((a, d) => a + Math.max(0, saldo[d.id] || 0), 0) || 1;
  const warnaDompet = { bca: 'var(--ink)', gopay: 'var(--red)', tunai: 'var(--caramel)' };
  const telat = tagih.filter(invLate).length, jatuhDekat = tagih.map(x => x.jatuh).filter(Boolean).sort()[0];
  const ikon = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"></path></svg>`;
  const evItem = (e, href, ket) => { const [, m, d] = e.tanggal.split('-'); return `<a href="${href}"><span class="dt"><b>${+d}</b><small>${BLS[+m - 1]}</small></span><span class="nm"><b>${esc(e.nama)}</b><span>${ket}</span></span>${e.jenis === 'percup' ? '<span class="chip percup">Per Cup</span>' : evChip(e)}</a>`; };
  const ketEv = e => [e.jenis === 'percup' ? 'Per cup' : (byId('paket', e.paketId) || {}).nama || 'Paket', e.eo, e.lokasi].filter(Boolean).map(esc).join(' · ');
  $('#view').innerHTML = head(hariIni, 'Beranda', 'Ringkasan usaha: event, closing, tagihan, dan uang.', (isAdmin() ? '<button class="btn" data-a="ringkas" title="Simpan PDF ringkasan & file data iPhone ke folder data (OneDrive). Hanya laptop Admin yang menulis file ini.">Perbarui ringkasan iPhone</button><button class="btn ghost" data-a="bukaRingkas">Buka folder ringkasan</button>' : '') + (boleh('cf') ? '<a class="btn pri" href="#/commerce/penawaran/baru">+ Penawaran baru</a>' : '')) + `
  ${belum && isAdmin() ? `<div class="card" style="margin-bottom:16px"><h2>Langkah awal (${steps.length - belum}/${steps.length} selesai)</h2><ol class="steps">${steps.map(s => `<li class="${s[1] ? 'done' : ''}"><span>${s[0]}</span><a class="btn sm" href="${s[2]}">${s[3]}</a></li>`).join('')}</ol></div>` : ''}
  <section class="bento">
    <article class="tile big c5 r2 lift">
      <div class="hd"><span class="lbl">Laba bersih · ${BLN[+mon.slice(5) - 1]} ${mon.slice(0, 4)}</span><span class="chip ${RB.tutup.length ? 'ok' : ''}">${RB.tutup.length} event ditutup</span></div>
      <div class="val xl ${RB.labaBersih < 0 ? 'neg' : ''}">${rp(RB.labaBersih)}</div>
      <div class="lines2" style="margin-top:auto">
        <div><span>Laba dari event</span><b class="${sign(RB.labaEvent)}">${rp(RB.labaEvent)}</b></div>
        <div><span>Pengeluaran di luar event</span><b>− ${rp(RB.totalLuar)}</b></div>
        <div class="top"><span>Cup terjual (event ditutup)</span><b>${cupBulan.toLocaleString('id-ID')} cup</b></div>
      </div>
      <a class="more" href="#/finance/laporan">Lihat laporan →</a>
    </article>
    <article class="tile big c4 r2 lift">
      <span class="lbl">Saldo dompet</span>
      <div class="val l ${totSaldo < 0 ? 'neg' : ''}">${rp(totSaldo)}</div>
      <div class="grid" style="gap:14px">${ds.map(d => `<div style="display:grid;gap:6px"><div class="lines2"><div><span style="color:var(--ink)">${esc(d.nama)}</span><b class="${(saldo[d.id] || 0) < 0 ? 'neg' : ''}">${rp(saldo[d.id])}</b></div></div><div class="meter"><i style="width:${Math.round(Math.max(0, saldo[d.id] || 0) / plus * 100)}%;background:${warnaDompet[d.id] || 'var(--ink)'}"></i></div></div>`).join('')}</div>
      <a class="more" href="#/finance/kas">Buka Kas →</a>
    </article>
    <a class="tile dark c3 lift" href="#/operation/closing${tunggu[0] ? '/' + esc(tunggu[0].id) : ''}">
      <span class="lbl">Menunggu closing</span>
      <span class="val xl">${tunggu.length}</span>
      <span class="sub">${tunggu.length ? 'Terdekat: ' + esc(tunggu[0].nama) + ' →' : 'Semua event sudah ditutup.'}</span>
    </a>
    <a class="tile c3 lift" href="#/finance/invoice">
      <span class="lbl">Tagihan belum lunas</span>
      <span class="val">${rp(sisa)}</span>
      ${tagih.length ? `<span class="chip ${telat ? 'bad' : 'warn'}" style="align-self:flex-start">${tagih.length} invoice${telat ? ' · ' + telat + ' lewat batas' : jatuhDekat ? ' · batas ' + fDate(jatuhDekat, 1) : ''}</span>` : '<span class="sub">Semua tagihan sudah lunas.</span>'}
    </a>
    <article class="tile c7">
      <div class="hd"><h2>Event mendatang (${upcoming.length})</h2><a class="more" style="margin:0" href="#/commerce/event">Semua event →</a></div>
      ${upcoming.length ? `<div class="evl">${upcoming.slice(0, 5).map(e => evItem(e, '#/commerce/event/' + esc(e.id), ketEv(e))).join('')}</div>` : '<div class="empty">Belum ada event mendatang.</div>'}
    </article>
    <article class="tile c5">
      <h2 style="margin:0">Aksi cepat</h2>
      <div class="quick">
        ${boleh('cf') ? `<a class="lift" href="#/commerce/event/baru">${ikon('M4 6h16v14H4zM4 10h16M12 13v4M10 15h4')}Event baru</a>` : `<a class="lift" href="#/commerce/event">${ikon('M4 6h16v14H4zM4 10h16M8 3v4M16 3v4')}Lihat event</a>`}
        ${boleh('op') ? `<a class="lift" href="#/operation/closing">${ikon('M4 12l5 5L20 6')}Mulai closing</a>` : `<a class="lift" href="#/operation/closing">${ikon('M4 12l5 5L20 6')}Lihat closing</a>`}
        ${boleh('cf') ? `<a class="lift" href="#/finance/kas/baru">${ikon('M3 7h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM3 7l12-4v4')}Catat kas</a>` : `<a class="lift" href="#/operation/peralatan">${ikon('M14 7l3-3 3 3-3 3M14 7L4 17l3 3 10-10')}Peralatan</a>`}
        ${boleh('cf') ? `<a class="lift" href="#/finance/invoice">${ikon('M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6')}Buat invoice</a>` : `<a class="lift" href="#/operation/bahan">${ikon('M5 19c0-9 6-14 15-14 0 9-5 15-14 15M5 19l7-7')}Bahan</a>`}
      </div>
      ${pnBuka.length ? `<a class="box info" style="text-decoration:none" href="#/commerce/penawaran">${pnBuka.length} penawaran belum diputuskan →</a>` : ''}
      ${tal.length ? `<a class="box warn" style="text-decoration:none" href="#/operation/peralatan">Talangan pemilik belum diganti: <b>${rp(tal.reduce((a, x) => a + num(x.harga), 0))}</b></a>` : ''}
      ${(() => { const km = D.events.filter(e => e.jenis === 'paket').map(e => ({ e, ks: komisiStatus(e) })).filter(x => x.ks && x.ks.st === 'siap'), bl = D.events.filter(bagiLabaPerlu), pc = D.events.filter(picBelumBeres); // Online V1.1
        return (km.length ? `<a class="box warn" style="text-decoration:none" href="#/commerce/event/${esc(km[0].e.id)}">Fee/komisi mitra siap dibayar: <b>${km.length} event · ${rp(km.reduce((a, x) => a + x.ks.km.n, 0))}</b>${km.some(x => x.ks.km.cara === 'duta') ? ' · termasuk Duta Monza' : ''}${km.some(x => x.ks.telat) ? ' · ada yang lewat batas H+7' : ''} →</a>` : '')
          + (bl.length ? `<a class="box warn" style="text-decoration:none" href="#/commerce/event/${esc(bl[0].id)}">Bagi laba ke UPS belum dicatat: <b>${bl.length} event</b> →</a>` : '')
          + (pc.length ? `<a class="box warn" style="text-decoration:none" href="#/commerce/event/${esc(pc[0].id)}">Sisa/kekurangan dana PIC belum diselesaikan: <b>${pc.length} event</b> →</a>` : ''); })()}
    </article>
    <article class="tile c5">
      <h2 style="margin:0">Menunggu closing</h2>
      ${tunggu.length ? `<div class="evl">${tunggu.slice(0, 5).map(e => evItem(e, '#/operation/closing/' + esc(e.id), ketEv(e))).join('')}</div>` : '<div class="empty">Tidak ada event yang menunggu closing.</div>'}
    </article>
    <article class="tile c7">
      <h2 style="margin:0">Tagihan belum lunas</h2>
      ${tagih.length ? `<div class="scroll"><table class="tbl"><thead><tr><th>Invoice</th><th>EO / acara</th><th>Batas pelunasan</th><th class="r">Sisa tagihan</th><th></th></tr></thead><tbody>${tagih.slice(0, 8).map(x => `<tr class="click" data-go="#/finance/invoice?open=${encodeURIComponent(x.no)}"><td><b>${esc(x.no)}</b></td><td>${esc(x.eo || '—')}<div class="mini">${esc(x.acara || '')}</div></td><td>${fDate(x.jatuh, 1)}</td><td class="r">${rp(invTot(x) - invPaid(x))}</td><td>${invChip(x)}</td></tr>`).join('')}</tbody></table></div>` : '<div class="empty">Semua tagihan sudah lunas.</div>'}
    </article>
  </section>`;
  V.act = async a => { if (a === 'ringkas' && isAdmin()) { await simpanIphone(); await simpanRingkasan(false); } if (a === 'bukaRingkas') api.openRingkasan(); };
  V.onData = rerender;
};

// ---------- Commerce › Event ----------
ROUTES['commerce/event'] = (id, q) => id ? vEventForm(id, q || {}) : vEventList(q);
function vEventList(q) {
  if (q.f) { (LSTATE.event || (LSTATE.event = {})).f0 = q.f; lsSave(); }
  const nilaiN = e => { const inv = evInvoice(e), cl = byId('closing', e.id); return cl && cl.final && cl.hasil ? cl.hasil.laba : e.jenis === 'paket' ? (inv ? invTot(inv) : dasarHarga(e) ? linesTot(dealLines(e)) : null) : null; };
  $('#view').innerHTML = head('Commerce', 'Event &amp; Booking', 'Semua event: paket (mis. wedding) dan jualan per cup (mis. festival kopi).', '<a class="btn pri" href="#/commerce/event/baru">+ Event baru</a>') + lst('event', { unit: 'event',
    rows: D.events,
    groups: [{ def: 'aktif', opts: [['aktif', 'Aktif', e => ['rencana', 'konfirmasi'].includes(evState(e))], ['closing', 'Menunggu closing', e => evState(e) === 'closing'], ['ditutup', 'Ditutup', e => evState(e) === 'ditutup'], ['batal', 'Dibatalkan', e => evState(e) === 'batal'], ['semua', 'Semua']] },
      { def: 'semua', opts: [['semua', 'Paket & per cup'], ['paket', 'Paket', e => e.jenis === 'paket'], ['percup', 'Per cup', e => e.jenis === 'percup']] }],
    cari: e => [e.nama, e.id, e.eo, e.pic, e.lokasi].join(' '), ph: 'Cari acara, klien, lokasi…',
    sort: ['tgl', -1],
    cols: [{ k: 'tgl', l: 'Tanggal', v: e => e.tanggal || '', d0: -1 }, { k: 'nama', l: 'Acara', v: e => e.nama }, { k: 'jenis', l: 'Jenis', v: e => e.jenis }, { k: 'klien', l: 'Klien / lokasi', v: e => e.eo || e.lokasi || '' }, { k: 'nilai', l: 'Nilai', r: 1, v: nilaiN, d0: -1 }, { k: 'st', l: 'Status' }],
    row: e => {
      const inv = evInvoice(e), cl = byId('closing', e.id);
      const nilai = cl && cl.final && cl.hasil ? `<span class="${sign(cl.hasil.laba)}">laba ${rp(cl.hasil.laba)}</span>` : e.jenis === 'paket' ? (inv ? rp(invTot(inv)) : dasarHarga(e) ? rp(linesTot(dealLines(e))) : '—') : '—';
      return `<tr class="click" data-go="#/commerce/event/${esc(e.id)}"><td class="num">${fDate(e.tanggal, 1)}</td><td><b>${esc(e.nama)}</b><div class="mini">${esc(e.id)}</div></td><td>${jenisChip(e.jenis)}</td><td>${esc(e.eo || (e.jenis === 'paket' ? '—' : ''))}${e.promoId && byId('promo', e.promoId) ? ' <span class="chip ok">promo</span>' : ''}<div class="mini">${esc(e.lokasi || '')}</div></td><td class="r">${nilai}</td><td>${evChip(e)}${inv ? ' ' + invChip(inv) : ''}</td></tr>`;
    },
    empty0: '<div class="empty">Belum ada event. Tekan “+ Event baru”.</div>'
  });
  V.onData = rerender;
}
function vEventForm(id, q = {}) {
  const ex = id !== 'baru' ? byId('events', id) : null;
  if (id !== 'baru' && !ex) { $('#view').innerHTML = head('Commerce › Event', 'Event tidak ditemukan', '') + '<a class="btn" href="#/commerce/event">Kembali</a>'; return; }
  F = ex ? clone(ex) : { id: '', jenis: 'paket', nama: '', tanggal: '', lokasi: '', status: 'rencana', catatan: '', klienId: '', eo: '', pic: '', telp: '', zonaId: atur().zonaBaru || '', paketId: '', harga: '', items: [], invoiceNo: '', sewaBooth: '', menuIds: [], tglDeal: today(), sumberDeal: '', promoId: '', promoOff: false, estBiaya: estDariTpl() };
  if (!F.menuIds) F.menuIds = [];
  if (!F.targetCup) F.targetCup = {};
  if (!F.estBiaya) F.estBiaya = [];
  if (!F.items) F.items = [];
  if (!ex && q.klien) { F.klienId = q.klien; isiDariKlien(F); }
  if (!ex) setPromo(F);
  // V14: kartu Kebutuhan bahan – Operation mengisi cadangan & ubahan bahan di data persiapan (zona Operation)
  const PS0 = ex ? byId('persiapan', ex.id) : null;
  const kbOps = !!ex && boleh('op') && (!!PS0 || !boleh('cf'));
  let PS = kbOps ? (PS0 ? clone(PS0) : { id: ex.id, ...(F.cadangan ? { cadangan: F.cadangan } : {}), bahanEdit: clone(F.bahanEdit || {}) }) : null;
  let evDirty = false;
  const kbRo = () => kbOps ? false : (!!PS0 || !boleh('cf'));
  const kbInfo = () => kbOps ? `<div class="box info" style="margin:0 0 8px">Cadangan &amp; ubahan bahan diisi <b>Operation</b>${PS0 ? '' : ' (belum disimpan – angka awal dari isian Commerce)'}. Tekan “Simpan persiapan bahan”.</div>` : PS0 ? '<div class="box info" style="margin:0 0 8px">Cadangan &amp; ubahan bahan sudah diatur <b>Operation</b> – di sini hanya dilihat.</div>' : '';
  const kbS = () => kbOps ? PS : undefined;
  draw();
  function draw() {
    const pakets = D.paket.filter(p => p.aktif !== false || p.id === F.paketId);
    const pk = byId('paket', F.paketId), hp = pk ? hitPaket(pk) : null;
    const tutup = ex && evState(ex) === 'ditutup', stSel = ST_COMMERCE.includes(F.status) ? F.status : 'konfirmasi';
    $('#view').innerHTML = head('Commerce › Event &amp; Booking', ex ? esc(ex.nama) : 'Event baru', ex ? `${esc(ex.id)} · ${jenisChip(ex.jenis)} ${evChip(ex)}` : 'Isi data event. Jenis Paket untuk wedding/acara dengan tagihan ke EO; Per Cup untuk jualan di booth.', '<a class="btn" href="#/commerce/event">Kembali ke daftar</a>') + `
    <div class="split"><div class="grid">
      <fieldset><legend>Data event</legend>
        <div class="row"><span class="mini" style="font-weight:700">Jenis event</span>
          <div class="seg" role="radiogroup" aria-label="Jenis event">
            <label><input type="radio" name="jenis" data-f="jenis" value="paket"${F.jenis === 'paket' ? ' checked' : ''}${ex ? ' disabled' : ''}><span>Paket</span></label>
            <label><input type="radio" name="jenis" data-f="jenis" value="percup"${F.jenis === 'percup' ? ' checked' : ''}${ex ? ' disabled' : ''}><span>Per Cup</span></label>
          </div>${ex ? '<span class="mini">Jenis tidak bisa diubah setelah disimpan.</span>' : ''}</div>
        <label>Nama acara${inp('nama', F.nama, 'placeholder="mis. Pernikahan Rina & Dimas / Festival Kopi Bogor"')}</label>
        <div class="f3"><label>Tanggal event${inp('tanggal', F.tanggal, 'type="date"')}</label>
          <label>Tanggal selesai (bila lebih dari sehari)${inp('tanggalSelesai', F.tanggalSelesai || '', 'type="date"')}</label>
          <label>Lokasi${inp('lokasi', F.lokasi)}</label></div>
        <div class="f3">
          <label>Status<select data-f="status"${tutup ? ' disabled' : ''}>${ST_COMMERCE.map(k => opt(k, ST[k], stSel === k)).join('')}</select></label>
          ${ex ? `<label>Status sekarang<div style="min-height:40px;display:flex;align-items:center">${evChip(ex)}</div></label>` : ''}</div>
        ${tutup ? '<p class="hint">Event sudah ditutup lewat Closing Event (Operation).</p>' : '<p class="hint">Pada hari event dan sesudahnya, event otomatis masuk daftar “Menunggu closing”. Status “Ditutup” dihitung dari Closing Event.</p>'}
      </fieldset>
      ${F.jenis === 'paket' ? `
      <fieldset><legend>Klien / EO</legend>
        <label>Pilih dari daftar Klien/EO${klienSel(F.klienId)}</label>
        <label>Nama EO / klien${inp('eo', F.eo)}</label>
        <div class="f2"><label>Nama PIC${inp('pic', F.pic)}</label><label>No. WA / telepon${inp('telp', F.telp, 'inputmode="tel"')}</label></div>
        ${!F.klienId && F.eo && !klienByNama(F.eo) ? '<div class="row"><button class="btn sm" data-a="mkklien">Simpan “' + esc(F.eo) + '” ke daftar Klien/EO</button></div>' : ''}
      </fieldset>
      <fieldset><legend>Paket &amp; harga</legend>
        <div class="f2"><label>Zona lokasi (harga all-in)${zonaSel(F.zonaId)}</label><div class="box info" style="align-self:end;margin:0">${zonaOf(F) ? `Zona ${esc(zonaOf(F).nama)}: harga paket ${numS(zonaOf(F).selisih) ? (numS(zonaOf(F).selisih) > 0 ? '+ ' : '− ') + rp(Math.abs(numS(zonaOf(F).selisih))) : 'standar'} · perkiraan transport ${rp(num(zonaOf(F).transport))}` : 'Tanpa zona: harga & transport diisi manual (cara 2026).'}</div></div>
        <div class="f2"><label>Paket booth<select data-f="paketId"><option value="">— pilih paket —</option>${pakets.map(p => opt(p.id, p.nama + (num(p.harga) ? ' · ' + rp(num(p.harga)) : ''), F.paketId === p.id)).join('')}</select></label>
        <label>Harga kesepakatan (Rp)${inRp('harga', F.harga)}</label></div>
        <p class="hint">${pk ? `${esc(pk.nama)}: ${hp.cup} pax · harga paket ${rp(hp.harga)} · modal bahan ±${rp(hp.modal)}.` : 'Belum ada paket? Buat dulu di Commerce › Paket Booth.'} Harga kesepakatan + Tambahan − promo = nilai deal (dipakai bila belum ada invoice).</p>
        <div class="mini" style="font-weight:700">Tambahan di luar paket (opsional, mis. Fee Transport, jam tambahan)</div>
        <div class="lines">${F.items.map((it, i) => `<div class="ln" style="grid-template-columns:minmax(0,1fr) 70px 130px 40px"><label>Keterangan${inp('items.' + i + '.d', it.d, 'placeholder="mis. Fee Transport"')}</label><label>Qty${inp('items.' + i + '.q', it.q, 'data-t="int" inputmode="numeric"')}</label><label>Harga (Rp)${inRp('items.' + i + '.h', it.h)}</label><button class="btn x" data-a="rmi" data-i="${i}" aria-label="Hapus">×</button></div>`).join('')}</div>
        <div class="row"><button class="btn sm" data-a="addi">+ Tambahan</button>${F.penawaranId ? `<span class="mini">Dari penawaran ${esc(F.penawaranId)}</span>` : ''}</div>
        <p class="hint">Harga kesepakatan diisi <b>harga paket saja</b>. Biaya yang ditagihkan terpisah ke klien (mis. Fee Transport) diisi di Tambahan, supaya muncul sebagai baris sendiri di invoice. Biaya transport yang benar-benar dikeluarkan diisi di “Perkiraan biaya event”.</p>
        <div class="f2"><label>Sumber deal${inp('sumberDeal', F.sumberDeal || '', 'list="dl-sumber" placeholder="mis. Wedding Showcase, Instagram"')}</label><label>Tanggal deal${inp('tglDeal', F.tglDeal || '', 'type="date"')}</label></div>${sumberList()}
        <div id="promo">${promoBox(F)}</div>
      </fieldset>
      <fieldset><legend>Komposisi menu acara ini</legend>${kompEditor(F)}</fieldset>
      ${sesiFs(F)}${mitraFs(F)}` : `
      <fieldset><legend>Penyelenggara (opsional)</legend>
        <div class="f2"><label>Pilih dari daftar Klien/EO${klienSel(F.klienId)}</label><label>Nama penyelenggara${inp('eo', F.eo || '')}</label></div>
        ${!F.klienId && F.eo && !klienByNama(F.eo) ? '<div class="row"><button class="btn sm" data-a="mkklien">Simpan “' + esc(F.eo) + '” ke daftar Klien/EO</button></div>' : ''}
      </fieldset>
      <fieldset><legend>Booth jualan per cup</legend>
        <div class="f2"><label>Biaya sewa booth / tenant (Rp)${inRp('sewaBooth', F.sewaBooth)}</label><label>Bagi hasil ke panitia (% dari penjualan)${inp('bagiHasil', F.bagiHasil || '', 'inputmode="decimal" placeholder="0"')}</label></div>
        <p class="hint" style="margin:0">Isi salah satu atau keduanya sesuai kesepakatan dengan panitia. Bagi hasil dihitung otomatis dari total penjualan saat Closing.</p>${F.penawaranId ? `<p class="hint" style="margin:0">Dari penawaran <a href="#/commerce/penawaran/${esc(F.penawaranId)}">${esc(F.penawaranId)}</a>.</p>` : ''}
        <div><div class="mini" style="font-weight:700;margin-bottom:6px">Menu yang dijual di event ini</div>
          ${menuAktif().length ? `<div class="f2">${menuAktif().map(m => `<label class="chk"><input type="checkbox" data-menu="${esc(m.id)}"${F.menuIds.includes(m.id) ? ' checked' : ''}> ${esc(m.nama)} <span class="mini">${num(m.harga) ? rp(num(m.harga)) : 'harga belum diatur'}</span></label>`).join('')}</div>` : '<p class="hint">Belum ada menu aktif. Isi di Operation › Menu &amp; Resep.</p>'}
          <p class="hint">Dipakai untuk mengenali menu dari nominal QRIS saat closing. Bila tidak dicentang satu pun, semua menu aktif dipakai.</p>
          <div id="rawan"></div></div>
        <div><div class="mini" style="font-weight:700;margin-bottom:6px">Perkiraan cup terjual per menu (untuk kebutuhan bahan)</div>
          <div class="f2">${(F.menuIds.length ? F.menuIds.map(i => byId('menu', i)).filter(Boolean) : menuAktif()).map(m => `<label>${esc(m.nama)}${inp('targetCup.' + m.id, (F.targetCup || {})[m.id] || '', 'data-t="int" inputmode="numeric" placeholder="0"')}</label>`).join('')}</div>
          <p class="hint">Perkiraan saja – dipakai untuk menghitung bahan yang perlu disiapkan. Penjualan sebenarnya tetap dari closing.</p></div>
      </fieldset>`}
      <fieldset><legend>Perkiraan biaya event</legend>${estEditor(F, F.jenis === 'percup')}</fieldset>
      ${ex ? picFs(F, !boleh('cf')) : ''}
      <fieldset><legend>Catatan</legend><textarea data-f="catatan" placeholder="mis. jam mulai, kebutuhan listrik, kontak vendor">${esc(F.catatan)}</textarea></fieldset>
      <div class="row"><button class="btn pri" data-a="save">Simpan event</button><a class="btn" href="#/commerce/event">Batal</a><span class="sp"></span>${ex ? '<button class="btn danger" data-a="del">Hapus event</button>' : ''}</div>
    </div>
    <div class="grid sticky" id="side"></div></div>`;
    side(); rawan();
  }
  function rawan() {
    const el = $('#rawan'); if (!el) return;
    const ms = (F.menuIds.length ? F.menuIds.map(i => byId('menu', i)).filter(Boolean) : menuAktif()).map(m => ({ id: m.id, nama: m.nama, harga: num(m.harga) }));
    const w = hargaRawan(ms);
    el.innerHTML = w.length ? `<div class="box warn" style="margin-top:8px"><b>Harga rawan tertukar saat closing QRIS:</b><ul>${w.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : '';
  }
  function side() {
    const el = $('#side'); if (!el) return;
    let h = '';
    if (F.jenis === 'paket' && (F.paketId || num(F.harga))) h += `<div class="card">${perkiraanCard(F, 'Perkiraan deal & laba')}</div>`;
    if (F.jenis !== 'percup') h += `<div class="card" id="kebut"></div>`;
    if (F.jenis === 'percup') { const est = F.estBiaya.filter(x => (x.ket || '').trim() || num(x.n)); h += `<div class="card"><h3>Perkiraan biaya event</h3><div class="sum">${est.map(x => `<div><span>${esc(x.ket || 'Biaya')}</span><b>${num(x.n) ? rp(num(x.n)) : 'belum diisi'}</b></div>`).join('')}<div><span>Sewa booth / tenant</span><b>${rp(num(F.sewaBooth))}</b></div><div class="tot"><span>Total perkiraan biaya</span><span>${rp(estTot(F) + num(F.sewaBooth))}</span></div>${bagiPct(F) ? `<div><span>Bagi hasil panitia</span><b>${fQ(bagiPct(F))}% dari penjualan</b></div>` : ''}</div><p class="hint">Laba event per cup baru diketahui saat Closing (dari penjualan QRIS & tunai).</p></div><div class="card" id="kebut"></div>`; h = `<div class="card" id="sken">${skenarioCard(F)}</div>` + h; }
    if (!ex) h += `<div class="card flat"><h3>Setelah disimpan</h3><p class="hint" style="margin:0">${F.jenis === 'paket' ? 'Anda bisa membuat invoice langsung dari event ini, lalu closing setelah event selesai.' : 'Setelah event selesai, isi Closing Event (mutasi QRIS GoPay Merchant + uang tunai).'}</p></div>`;
    else {
      if (F.jenis === 'paket') {
        const inv = evInvoice(F);
        if (inv) {
          const t = invTot(inv), p = invPaid(inv), sl = selisihInv(F, inv);
          h += `<div class="card"><h3>Invoice ${esc(inv.no)}</h3><div class="row" style="margin-bottom:8px">${invChip(inv)}</div>${sl ? `<div class="box warn" style="margin-bottom:10px">${selisihTxt(sl)}</div>` : ''}<div class="sum"><div><span>Total tagihan</span><b>${rp(t)}</b></div><div><span>Sudah dibayar</span><b>${rp(p)}</b></div><div class="tot"><span>Sisa tagihan</span><span>${inv.batal ? 'Tidak ditagihkan' : rp(Math.max(t - p, 0))}</span></div></div>
            <div class="row" style="margin-top:12px"><a class="btn pri" href="#/finance/invoice?open=${encodeURIComponent(inv.no)}">Buka invoice</a>${F.invoiceNo === inv.no ? '<button class="btn sm ghost" data-a="unlink">Lepas tautan</button>' : ''}</div></div>`;
        } else {
          const bebas = D.invoices.filter(i => !D.events.some(e => e.id !== F.id && (e.invoiceNo === i.no || i.eventId === e.id)));
          h += `<div class="card"><h3>Invoice</h3><p class="hint" style="margin:0 0 10px">Belum ada invoice untuk event ini.</p>
            <button class="btn pri" data-a="mkinv">Buat invoice dari event ini</button>
            ${bebas.length ? `<label style="margin-top:12px">atau hubungkan invoice yang sudah ada<select data-a2="link"><option value="">— pilih invoice —</option>${bebas.map(i => opt(i.no, i.no + ' · ' + (i.eo || '') + ' · ' + (i.acara || ''), false)).join('')}</select></label>` : ''}</div>`;
        }
      }
      const cl = byId('closing', F.id), st = evState(ex);
      if (F.jenis === 'paket') h += komisiCard(F);
      if (cl || st === 'closing' || st === 'ditutup') h += `<div class="card"><h3>Closing event</h3>${cl && cl.final && cl.hasil ? `<div class="sum"><div><span>${cl.hasil.mode === 'aktual' ? 'Total pemasukan' : 'Omzet (Pendapatan Kotor)'}</span><b>${rp(cl.hasil.omzet)}</b></div>${cl.hasil.mode === 'aktual' ? '' : `<div><span>HPP (modal bahan)</span><b>${rp(cl.hasil.hpp)}</b></div>`}<div><span>${cl.hasil.mode === 'aktual' ? 'Belanja & biaya event' : 'Biaya event'}</span><b>${rp(cl.hasil.biaya)}</b></div><div class="tot"><span>Laba event</span><span class="${sign(cl.hasil.laba)}">${rp(cl.hasil.laba)}</span></div></div>` : `<p class="hint" style="margin:0 0 10px">${cl ? 'Draf closing tersimpan, belum ditutup.' : 'Event sudah lewat — saatnya closing.'}</p>`}${cl && cl.hasil && num(cl.hasil.cupHabis) ? `<p class="mini" style="margin:6px 0 0">Cup benar-benar habis: <b>${num(cl.hasil.cupHabis)}</b> dari ${fQ(cl.hasil.cup)} pax tersaji.</p>` : ''}<div class="row" style="margin-top:10px"><a class="btn${cl && cl.final ? '' : ' pri'}" href="#/operation/closing/${esc(F.id)}">${cl ? 'Buka closing' : 'Mulai closing'}</a></div></div>`;
      h += bagiLabaCard(F);
    }
    el.innerHTML = h; kebutSync(F, 'kebut', true, kbRo(), kbS(), kbInfo()); const kc = $('#kebut'); if (kc && kbOps) kc.classList.add('rw');
  }
  V.input = e => {
    const el = e.target;
    if (el.dataset.menu) { const id = el.dataset.menu; F.menuIds = el.checked ? [...new Set([...F.menuIds, id])] : F.menuIds.filter(x => x !== id); dirty = true; rawan(); const s = $('#main').scrollTop; draw(); $('#main').scrollTop = s; return; }
    if (el.dataset.a2 === 'link') { if (el.value) { F.invoiceNo = el.value; dirty = true; side(); toast('Invoice ' + el.value + ' ditautkan. Tekan “Simpan event”.'); } return; }
    if (!el.dataset.f) return;
    const f = el.dataset.f, keep = () => { const s = $('#main').scrollTop; draw(); $('#main').scrollTop = s; };
    if (kbOps && (f === 'cadangan' || f.startsWith('bahanEdit.'))) { setPath(PS, f, el.value); dirty = true; kebutSync(F, 'kebut', false, false, PS, kbInfo()); return; }
    bindVal(el); evDirty = true;
    if (f.startsWith('targetCup.')) { kebutSync(F, 'kebut', false, kbRo(), kbS(), kbInfo()); const sk = $('#sken'); if (sk) sk.innerHTML = skenarioCard(F); return; }
    if (f === 'cadangan' || f.startsWith('bahanEdit.')) { kebutSync(F, 'kebut', false, kbRo(), kbS(), kbInfo()); return; }
    if (f === 'jenis') draw();
    if (f === 'klienId') { isiDariKlien(F); keep(); return; }
    if (f === 'zonaId') { terapkanZona(F); setPromo(F); keep(); return; }
    if (f === 'paketId') { const p = byId('paket', F.paketId); if (zonaOf(F)) terapkanZona(F); else if (p && !num(F.harga)) F.harga = String(num(p.harga) || ''); F.komposisi = []; setPromo(F); keep(); return; }
    if (f.startsWith('mitra.')) { if (mitraInput(F, f)) keep(); else side(); return; }
    if (f === 'duaSesi') { keep(); return; }
    if (f.startsWith('sesi.')) { side(); return; }
    if (/^danaPic\.\w+\.beresOk$/.test(f)) { const k = f.split('.')[1], d = F.danaPic[k]; delete d.beresOk; if (el.checked) d.beres = { tgl: today(), dompet: d.dompet || 'bca' }; else delete d.beres; keep(); return; }
    if (f.startsWith('danaPic.')) { const k = f.split('.')[1], e2 = $('#picsum-' + k); if (e2 && /\.n$/.test(f)) e2.innerHTML = picSum(F, k); return; }
    if (f === 'bagiLaba.kondisi') { Object.assign(F.bagiLaba, bagiLabaDefault(F, F.bagiLaba.kondisi)); side(); return; }
    if (f.startsWith('bagiLaba.')) { const e2 = $('#blsum'); if (e2) e2.innerHTML = blSum(F); return; }
    if (f.startsWith('komposisi.')) { const ks = $('#kompst'); if (ks) ks.innerHTML = kompStatus(F); side(); return; }
    if (f.startsWith('estBiaya.') || f === 'sewaBooth' || f === 'bagiHasil') { side(); return; }
    if (F.jenis === 'paket' && (['harga', 'sumberDeal', 'tglDeal', 'konsultasiAwal', 'promoOff', 'promoAlt'].includes(f) || f.startsWith('items.'))) { setPromo(F); if (f === 'promoOff' || f === 'promoAlt') keep(); else { const pe = $('#promo'); if (pe) pe.innerHTML = promoBox(F); side(); } }
  };
  V.act = async (a, b) => {
    if (kompEstAct(F, a, b)) { dirty = true; const s = $('#main').scrollTop; draw(); $('#main').scrollTop = s; return; }
    if (a === 'kbsave' && kbOps) {
      const rec = clone(PS); kebutBersih(rec); const ada = byId('persiapan', rec.id);
      const r = await put('persiapan', ada ? { ...rec, _rev: ada._rev } : rec, !ada);
      if (!r.ok) { saveErr(r, 'Persiapan bahan'); if (r.code === 'conflict') { await loadAll(); dirty = false; rerender(); } return; }
      PS = clone(r.rec); dirty = evDirty; toast('Persiapan bahan tersimpan (Operation).'); rerender(); return;
    }
    if (kebutAct(F, a, kbS())) { kebutSync(F, 'kebut', true, kbRo(), kbS(), kbInfo()); return; }
    if (a === 'addi') { F.items.push({ d: '', q: '1', h: '' }); dirty = true; const s = $('#main').scrollTop; draw(); $('#main').scrollTop = s; return; }
    if (a === 'rmi') { F.items.splice(+b.dataset.i, 1); setPromo(F); dirty = true; const s = $('#main').scrollTop; draw(); $('#main').scrollTop = s; return; }
    if (a === 'mtbayar') { const ks = komisiStatus(F); if (!ks || ks.st !== 'siap') return; const t = ($('#mtTgl') || {}).value || today(); F.mitraBayar = { tgl: t, dompet: ($('#mtDompet') || {}).value || 'bca', n: String(ks.km.n) }; dirty = true; return V.act('save', b); }
    if (a === 'mtbatal') { if (!sure(b, 'Yakin batalkan?')) return; delete F.mitraBayar; dirty = true; return V.act('save', b); }
    if (a === 'blbayar') { const bl = bagiLabaHit(F); if (!bl) return; F.bagiLaba = F.bagiLaba || {}; F.bagiLaba.bayar = { tgl: ($('#blTgl') || {}).value || today(), dompet: ($('#blDompet') || {}).value || 'bca', n: String(bl.ups) }; dirty = true; return V.act('save', b); }
    if (a === 'blbatal') { if (!sure(b, 'Yakin batalkan?')) return; if (F.bagiLaba) delete F.bagiLaba.bayar; dirty = true; return V.act('save', b); }
    if (a === 'save') {
      if (!F.nama.trim() || !F.tanggal) { toast('Isi nama acara dan tanggal event dulu.', 1); return; }
      if (F.tanggalSelesai && F.tanggalSelesai < F.tanggal) { toast('Tanggal selesai tidak boleh sebelum tanggal event.', 1); return; }
      if (F.jenis !== 'paket') { F.promoId = ''; F.promoOff = false; delete F.komposisi; F.items = []; delete F.mitra; delete F.duaSesi; delete F.sesi; delete F.zonaId; delete F.promoAlt; }
      else { mitraBersih(F); sesiBersih(F); if (!F.zonaId) delete F.zonaId; if (!F.promoAlt) delete F.promoAlt; }
      { const me = F.jenis === 'paket' ? mitraCek(F) : ''; if (me) { toast(me, 1); return; } if (F.jenis === 'paket') kunciKomisi(F); }
      picBersih(F); blBersih(F); if (!F.mitra) delete F.mitraBayar;
      if (F.jenis === 'paket' || !bagiPct(F)) delete F.bagiHasil; else F.bagiHasil = String(F.bagiHasil).trim();
      if (F.jenis === 'paket') delete F.targetCup; else { const tc = {}; for (const k in (F.targetCup || {})) if (num(F.targetCup[k])) tc[k] = String(num(F.targetCup[k])); if (Object.keys(tc).length) F.targetCup = tc; else delete F.targetCup; }
      kebutBersih(F);
      F.items = (F.items || []).filter(it => (it.d || '').trim() || numS(it.h));
      kompEstBersih(F); if (F.jenis !== 'paket') delete F.komposisi;
      const isNew = !ex; if (isNew) F.id = nextEvId(F.tanggal);
      let r = await put('events', F, isNew);
      if (!r.ok && r.code === 'exists' && isNew) { await loadAll(); F.id = nextEvId(F.tanggal); r = await put('events', F, true); }
      if (!r.ok) { saveErr(r, 'Event'); if (r.code === 'conflict') { await loadAll(); dirty = false; rerender(); } return; }
      dirty = false; toast('Event tersimpan: ' + r.rec.id);
      if (isNew) go('#/commerce/event/' + r.rec.id); else rerender();
    }
    if (a === 'del') {
      { const cl0 = byId('closing', F.id), inv0 = evInvoice(F);
        if (cl0 || inv0) {
          const ada = [inv0 ? 'invoice ' + inv0.no : '', cl0 ? (cl0.final ? 'closing yang sudah ditutup' : 'draf closing') : ''].filter(Boolean).join(' dan ');
          const cara = (inv0 ? ' Hapus invoicenya dulu di Finance › Invoice (bila belum ada pembayaran).' : '') + (cl0 ? (cl0.final ? ' Closing yang sudah ditutup tidak dihapus; ubah status event menjadi “Dibatalkan” saja.' : ' Minta Operation menghapus draf closing di Operation › Closing Event (bagian “Draf closing event dibatalkan” bila event sudah dibatalkan).') : '');
          toast('Event ini masih punya ' + ada + ', jadi belum bisa dihapus.' + cara, 1); return;
        } }
      if (!sure(b, 'Yakin hapus?')) return;
      const r = await del('events', ex); if (!r.ok) { saveErr(r, 'Event'); return; }
      dirty = false; toast('Event dihapus.'); go('#/commerce/event');
    }
    if (a === 'mkinv') {
      if (dirty) { toast('Simpan event dulu sebelum membuat invoice.', 1); return; }
      go('#/finance/invoice?baru=' + encodeURIComponent(JSON.stringify(evPrefill(F))));
    }
    if (a === 'mkklien') { if (await klienBaruDari(F)) { dirty = true; const s = $('#main').scrollTop; draw(); $('#main').scrollTop = s; } }
    if (a === 'unlink') { F.invoiceNo = ''; dirty = true; side(); toast('Tautan dilepas. Tekan “Simpan event”.'); }
  };
  V.onData = () => { if (!dirty) rerender(); else staleCheck('events', ex); };
}

// ---------- Commerce › Paket ----------
ROUTES['commerce/paket'] = id => id ? vPaketForm(id) : vPaketList();
function vPaketList() {
  $('#view').innerHTML = head('Commerce', 'Paket Booth', 'Paket untuk wedding/acara: jumlah pax, perkiraan komposisi menu, dan harga paket. Modal bahan dihitung otomatis dari resep.', '<a class="btn pri" href="#/commerce/paket/baru">+ Paket baru</a>') + lst('paket', { unit: 'paket',
    rows: D.paket, groups: [{ def: 'semua', opts: [['semua', 'Semua'], ['aktif', 'Aktif', x => x.aktif !== false], ['non', 'Nonaktif', x => x.aktif === false]] }],
    cari: p => p.nama, ph: 'Cari paket…', sort: ['nama', 1],
    cols: [{ k: 'nama', l: 'Paket', v: p => p.nama }, { k: 'pax', l: 'Jumlah pax', r: 1, v: p => hitPaket(p).cup, d0: -1 }, { k: 'harga', l: 'Harga paket', r: 1, v: p => hitPaket(p).harga || null, d0: -1 }, { k: 'modal', l: 'Modal bahan (HPP)', r: 1, v: p => { const h = hitPaket(p); return h.rows.length ? h.modal : null; }, d0: -1 }, { k: 'ut', l: 'Perkiraan untung kotor', r: 1, v: p => { const h = hitPaket(p); return h.harga && h.rows.length ? h.untung : null; }, d0: -1 }, { k: 'st', l: '' }],
    row: p => { const h = hitPaket(p); return `<tr class="click" data-go="#/commerce/paket/${esc(p.id)}"><td><b>${esc(p.nama)}</b><div class="mini">${esc([p.ukuranCup || '', num(p.barista) ? num(p.barista) + ' barista' : '', p.nonWedding ? 'non-wedding' : ''].filter(Boolean).join(' · '))}${p.ukuranCup || num(p.barista) || p.nonWedding ? '<br>' : ''}${esc(kompTxt(p.komposisi))}</div></td><td class="r">${h.cup || '—'}</td><td class="r">${h.harga ? rp(h.harga) : '—'}</td><td class="r">${h.rows.length ? rp(h.modal) : '—'}</td><td class="r ${sign(h.untung)}">${h.harga && h.rows.length ? rp(h.untung) : '—'}</td><td>${p.aktif === false ? '<span class="chip dark">Nonaktif</span>' : !h.lengkap ? '<span class="chip warn">HPP belum lengkap</span>' : ''}</td></tr>`; },
    empty0: '<div class="empty">Belum ada paket. Buat paket pertama, mis. “Paket 200 pax”.</div>'
  });
  V.onData = rerender;
}
function vPaketForm(id) {
  const ex = id !== 'baru' ? byId('paket', id) : null;
  if (id !== 'baru' && !ex) { go('#/commerce/paket'); return; }
  const dp = !ex && dupAmbil('paket');
  F = ex ? clone(ex) : dp || { id: '', nama: '', harga: '', aktif: true, komposisi: [{ menuId: '', cup: '' }], catatan: '' };
  if (!F.komposisi || !F.komposisi.length) F.komposisi = [{ menuId: '', cup: '' }];
  draw();
  if (dp) { dirty = true; toast('Salinan paket dibuat. Ganti namanya, lalu Simpan paket.'); }
  function draw() {
    const ms = menuJual().filter(m => m.aktif !== false || F.komposisi.some(k => k.menuId === m.id));
    $('#view').innerHTML = head('Commerce › Paket Booth', ex ? esc(ex.nama) : 'Paket baru', 'Komposisi menu adalah perkiraan untuk menghitung modal bahan; menu final mengikuti pilihan klien.', '<a class="btn" href="#/commerce/paket">Kembali ke daftar</a>') + `
    <div class="split"><div class="grid">
      <fieldset><legend>Data paket</legend>
        <label>Nama paket${inp('nama', F.nama, 'placeholder="mis. Paket Wedding 200 pax"')}</label>
        <div class="f2"><label>Harga paket (Rp)${inRp('harga', F.harga)}</label><label class="chk" style="align-self:end;min-height:40px"><input type="checkbox" data-f="aktif"${F.aktif !== false ? ' checked' : ''}> Paket aktif (bisa dipilih di event)</label></div>
        <div class="f3"><label>Ukuran cup<select data-f="ukuranCup">${UKURAN_CUP.map(u => opt(u, u, (F.ukuranCup || '6,5 oz') === u)).join('')}</select></label><label>Jumlah barista${inp('barista', F.barista || '', 'data-t="int" inputmode="numeric" placeholder="mis. 2"')}</label><label class="chk" style="align-self:end;min-height:40px"><input type="checkbox" data-f="nonWedding"${F.nonWedding ? ' checked' : ''}> Hanya untuk acara non-wedding</label></div>
        <p class="hint" style="margin:0">Harga paket = harga zona <b>Standar</b> (all-in). Selisih zona Kota Bogor/Bekasi diatur di Pengaturan › Aturan harga &amp; kerja sama dan dipakai otomatis di event &amp; penawaran. Jumlah barista dipakai untuk honor barista pengganti di pembagian laba Monza–UPS.</p>
      </fieldset>
      <fieldset><legend>Perkiraan komposisi menu</legend>
        <div class="lines">${F.komposisi.map((k, i) => `<div class="ln" style="grid-template-columns:minmax(0,1fr) 120px 40px"><label>Menu<select data-f="komposisi.${i}.menuId"><option value="">— pilih menu —</option>${ms.map(m => opt(m.id, m.nama, k.menuId === m.id)).join('')}</select></label><label>Jumlah pax${inp('komposisi.' + i + '.cup', k.cup, 'data-t="int" inputmode="numeric"')}</label><button class="btn x" data-a="rm" data-i="${i}" aria-label="Hapus baris">×</button></div>`).join('')}</div>
        <div class="row"><button class="btn" data-a="add">+ Tambah menu</button></div>
        ${!D.menu.length ? '<p class="hint">Belum ada menu. Isi dulu di Operation › Menu &amp; Resep.</p>' : ''}
      </fieldset>
      <fieldset><legend>Catatan</legend><textarea data-f="catatan" placeholder="mis. termasuk 2 barista, durasi 4 jam, area Jabodetabek">${esc(F.catatan)}</textarea></fieldset>
      <div class="row"><button class="btn pri" data-a="save">Simpan paket</button><a class="btn" href="#/commerce/paket">Batal</a>${ex ? '<button class="btn" data-a="dup">Duplikat</button>' : ''}<span class="sp"></span>${ex ? '<button class="btn danger" data-a="del">Hapus paket</button>' : ''}</div>
    </div><div class="card sticky" id="calc"></div></div>`;
    calc();
  }
  function calc() {
    const h = hitPaket(F), el = $('#calc'); if (!el) return;
    el.innerHTML = `<h3>Hitungan paket</h3>
      <table class="tbl" style="margin-bottom:12px"><thead><tr><th>Menu</th><th class="r">Pax</th><th class="r">HPP/pax</th><th class="r">Modal</th></tr></thead><tbody>${h.rows.map(r => `<tr><td>${esc(r.m ? r.m.nama : '?')}${r.ok ? '' : ' <span class="chip warn">HPP belum lengkap</span>'}</td><td class="r">${r.cup}</td><td class="r">${rp(r.hpp)}</td><td class="r">${rp(r.tot)}</td></tr>`).join('') || '<tr><td colspan="4" class="mini">Pilih menu di kiri.</td></tr>'}</tbody></table>
      <div class="sum"><div><span>Jumlah pax</span><b>${h.cup}</b></div><div><span>Harga paket</span><b>${rp(h.harga)}</b></div><div><span>Modal bahan (HPP)</span><b>${rp(h.modal)}</b></div><div class="sub"><span>Harga per pax · modal per pax</span><span>${h.cup ? rp(h.harga / h.cup) + ' · ' + rp(h.modal / h.cup) : '—'}</span></div>
      <div class="tot"><span>Perkiraan untung kotor</span><span class="${sign(h.untung)}">${rp(h.untung)}</span></div><div class="sub"><span>Persentase modal bahan</span><span>${pct(h.modal, h.harga)}</span></div></div>
      <p class="hint">Untung kotor = harga paket − modal bahan. Belum termasuk transport, kru, sewa alat; itu dihitung di Closing Event.</p>`;
  }
  V.calc = calc;
  V.input = e => { const el = e.target; if (!el.dataset.f) return; bindVal(el); calc(); };
  V.act = async (a, b) => {
    if (a === 'dup') { dupMulai('paket', '#/commerce/paket/baru'); return; }
    if (a === 'add') { F.komposisi.push({ menuId: '', cup: '' }); dirty = true; draw(); }
    if (a === 'rm') { F.komposisi.splice(+b.dataset.i, 1); if (!F.komposisi.length) F.komposisi.push({ menuId: '', cup: '' }); dirty = true; draw(); }
    if (a === 'save') {
      if (!F.nama.trim()) { toast('Isi nama paket dulu.', 1); return; }
      const isNew = !ex; if (isNew) F.id = uid('PK');
      const rec = { ...F, komposisi: F.komposisi.filter(k => k.menuId) };
      if (!num(rec.barista)) delete rec.barista; if (!rec.nonWedding) delete rec.nonWedding; if (!rec.ukuranCup) delete rec.ukuranCup;
      const r = await put('paket', rec, isNew);
      if (!r.ok) { saveErr(r, 'Paket'); if (r.code === 'conflict') { await loadAll(); dirty = false; rerender(); } return; }
      dirty = false; toast('Paket tersimpan.'); go('#/commerce/paket');
    }
    if (a === 'del') {
      const dipakai = D.events.filter(e => e.paketId === F.id);
      if (dipakai.length) { toast('Paket dipakai di ' + dipakai.length + ' event, jadi tidak dihapus. Jadikan nonaktif saja.', 1); return; }
      if (!sure(b, 'Yakin hapus?')) return;
      const r = await del('paket', ex); if (!r.ok) { saveErr(r, 'Paket'); return; }
      dirty = false; toast('Paket dihapus.'); go('#/commerce/paket');
    }
  };
  V.onData = () => { if (!dirty) rerender(); else staleCheck('paket', ex); };
}

// ---------- Operation › Bahan ----------
ROUTES['operation/bahan'] = id => vBahan(id);
function vBahan(id) {
  const ex = id && id !== 'baru' ? byId('bahan', id) : null;
  const editing = id === 'baru' || !!ex;
  F = editing ? (ex ? clone(ex) : { id: '', nama: '', kategori: 'bahan', beliJumlah: '', satuan: 'gram', beliHarga: '', tglHarga: today(), catatan: '' }) : null;
  const pakai = b => [...D.menu.filter(m => (m.resep || []).some(r => r.bahanId === b.id)), ...D.setkemasan.filter(st => (st.isi || []).some(r => r.bahanId === b.id)).map(st => ({ nama: 'set ' + st.nama }))];
  const KAT = { bahan: 'Bahan baku', kemasan: 'Kemasan & pelengkap' };
  $('#view').innerHTML = head('Operation', 'Bahan', 'Daftar bahan dan harga beli terakhir. Harga per gram/ml/pcs dihitung otomatis dan dipakai untuk HPP.', '<a class="btn pri" href="#/operation/bahan/baru">+ Bahan baru</a>') + `
  <div class="split"><div>${lst('bahan', { unit: 'bahan',
    rows: D.bahan, groups: [{ def: 'semua', opts: [['semua', 'Semua'], ['bahan', 'Bahan baku', b => (b.kategori || 'bahan') === 'bahan'], ['kemasan', 'Kemasan', b => b.kategori === 'kemasan']] }],
    cari: b => b.nama, ph: 'Cari bahan…', sort: ['nama', 1],
    cols: [{ k: 'nama', l: 'Bahan', v: b => b.nama }, { k: 'kem', l: 'Kemasan beli' }, { k: 'harga', l: 'Harga beli', r: 1, v: b => num(b.beliHarga) || null, d0: -1 }, { k: 'sat', l: 'Harga per satuan', r: 1, v: b => hargaSatuan(b) || null, d0: -1 }, { k: 'tgl', l: 'Tgl harga', v: b => b.tglHarga || '', d0: -1 }, { k: 'pakai', l: 'Dipakai', r: 1, v: b => pakai(b).length, d0: -1 }],
    row: b => `<tr class="click" data-go="#/operation/bahan/${esc(b.id)}"${ex && ex.id === b.id ? ' style="outline:2px solid var(--red)"' : ''}><td><b>${esc(b.nama)}</b><div class="mini">${KAT[b.kategori] || ''}</div></td><td>${b.beliJumlah ? fQ(dec(b.beliJumlah)) + ' ' + esc(b.satuan) : '—'}</td><td class="r">${num(b.beliHarga) ? rp(num(b.beliHarga)) : '—'}</td><td class="r">${hargaSatuan(b) ? rpd(hargaSatuan(b)) + '/' + esc(b.satuan) : '<span class="chip warn">belum lengkap</span>'}</td><td>${fDate(b.tglHarga, 1)}</td><td class="r">${pakai(b).length} menu</td></tr>`,
    empty0: '<div class="empty">Belum ada bahan. Tambahkan biji kopi, susu, gula aren, es, cup, tutup, sedotan, dst. Harga beli diisi sesuai data dari barista.</div>'
  })}</div>
  <div class="sticky">${editing ? `<div class="grid">
    <fieldset><legend>${ex ? 'Ubah bahan' : 'Bahan baru'}</legend>
      <label>Nama bahan${inp('nama', F.nama, 'placeholder="mis. Susu UHT, Biji kopi house blend, Cup 12 oz"')}</label>
      <label>Kategori<select data-f="kategori">${Object.entries(KAT).map(([k, v]) => opt(k, v, F.kategori === k)).join('')}</select></label>
      <div class="f2"><label>Isi kemasan yang dibeli${inp('beliJumlah', F.beliJumlah, 'inputmode="decimal" placeholder="mis. 1000"')}</label>
        <label>Satuan pakai<select data-f="satuan">${Object.keys(SAT).map(k => opt(k, k, F.satuan === k)).join('')}</select></label></div>
      <div class="f2"><label>Harga beli kemasan (Rp)${inRp('beliHarga', F.beliHarga)}</label><label>Tanggal harga${inp('tglHarga', F.tglHarga, 'type="date"')}</label></div>
      <div class="box info" id="hs"></div>
      <label>Catatan${inp('catatan', F.catatan, 'placeholder="mis. merek, toko langganan"')}</label>
    </fieldset>
    <div class="row"><button class="btn pri" data-a="save">Simpan bahan</button><a class="btn" href="#/operation/bahan">Tutup</a><span class="sp"></span>${ex ? '<button class="btn danger" data-a="del">Hapus</button>' : ''}</div>
    ${ex && pakai(ex).length ? `<p class="hint">Dipakai di: ${pakai(ex).map(m => esc(m.nama)).join(', ')}. Mengubah harga di sini langsung mengubah HPP menu tersebut.</p>` : ''}
  </div>` : '<div class="card flat"><h3>Cara isi</h3><p class="hint" style="margin:0">Contoh: susu dibeli 1 liter seharga Rp X → isi kemasan <b>1000</b>, satuan <b>ml</b>, harga beli <b>X</b>. Aplikasi menghitung harga per ml. Pilih bahan di kiri untuk mengubah harga.</p></div>'}</div></div>`;
  const calc = () => { const el = $('#hs'); if (el) el.innerHTML = hargaSatuan(F) ? `Harga per ${esc(F.satuan)}: <b>${rpd(hargaSatuan(F))}</b>` : 'Isi kemasan dan harga beli untuk menghitung harga per satuan.'; };
  if (editing) calc();
  V.calc = calc;
  V.act = async (a, b) => {
    if (a === 'save') {
      if (!F.nama.trim()) { toast('Isi nama bahan dulu.', 1); return; }
      const isNew = !ex; if (isNew) F.id = uid('BH');
      const r = await put('bahan', F, isNew);
      if (!r.ok) { saveErr(r, 'Bahan'); if (r.code === 'conflict') { await loadAll(); dirty = false; rerender(); } return; }
      dirty = false; toast('Bahan tersimpan.'); go(isNew ? '#/operation/bahan/baru' : '#/operation/bahan');
    }
    if (a === 'del') {
      if (pakai(ex).length) { toast('Bahan dipakai di resep ' + pakai(ex).map(m => m.nama).join(', ') + '. Hapus dari resep dulu.', 1); return; }
      if (!sure(b, 'Yakin hapus?')) return;
      const r = await del('bahan', ex); if (!r.ok) { saveErr(r, 'Bahan'); return; }
      dirty = false; toast('Bahan dihapus.'); go('#/operation/bahan');
    }
  };
  V.onData = () => { if (!dirty) rerender(); else staleCheck('bahan', ex); };
}

// ---------- Operation › Menu & Resep ----------
ROUTES['operation/menu'] = id => id ? vMenuForm(id) : vMenuList();
function vMenuList() {
  $('#view').innerHTML = head('Operation', 'Menu &amp; Resep', 'Resep per cup (bahan + takaran). HPP dihitung otomatis; harga jual diatur di Finance › HPP &amp; Harga Jual.', '<a class="btn" href="#/operation/menu/baru?jenis=dasar">+ Resep dasar</a><a class="btn pri" href="#/operation/menu/baru">+ Menu baru</a>') + lst('menu', { unit: 'menu',
    rows: D.menu, groups: [{ def: 'semua', opts: [['semua', 'Semua'], ['aktif', 'Aktif', x => x.aktif !== false], ['non', 'Nonaktif', x => x.aktif === false]] }, { def: 'semua', opts: [['semua', 'Menu & resep dasar'], ['menu', 'Menu (dijual)', x => !isDasar(x)], ['dasar', 'Resep dasar', isDasar]] }],
    cari: m => m.nama, ph: 'Cari menu…', sort: ['nama', 1],
    cols: [{ k: 'nama', l: 'Menu', v: m => m.nama }, { k: 'n', l: 'Bahan di resep', r: 1, v: m => resepEff(m).length, d0: -1 }, { k: 'hpp', l: 'HPP / cup', r: 1, v: m => { const h = hppMenu(m); return h.ada ? h.hpp : null; }, d0: -1 }, { k: 'harga', l: 'Harga jual', r: 1, v: m => num(m.harga) || null, d0: -1 }, { k: 'st', l: '' }],
    row: m => { const h = hppMenu(m), dz = isDasar(m), dd = !dz && m.dasarId ? byId('menu', m.dasarId) : null; return `<tr class="click" data-go="#/operation/menu/${esc(m.id)}"><td><b>${esc(m.nama)}</b>${dz ? ' <span class="chip percup">Resep dasar</span><div class="mini">hasil ' + (dec(m.hasilMl) ? fQ(dec(m.hasilMl)) + ' ml' : 'belum diisi') + '</div>' : dd ? `<div class="mini">dari ${esc(dd.nama)} · ${fQ(dec(m.isiMl))} ml${m.ukuran ? ' · ' + esc(m.ukuran) : ''}</div>` : m.ukuran ? `<div class="mini">${esc(m.ukuran)}</div>` : ''}</td><td class="r">${resepEff(m).length}</td><td class="r">${h.ada ? rp(h.hpp) + (dz ? '<div class="mini">per resep</div>' : '') : '—'}</td><td class="r">${dz ? '<span class="mini">tidak dijual</span>' : num(m.harga) ? rp(num(m.harga)) : '<span class="mini">belum diatur</span>'}</td><td>${m.aktif === false ? '<span class="chip dark">Nonaktif</span>' : !h.ada ? '<span class="chip warn">Resep kosong</span>' : !h.lengkap ? '<span class="chip warn">Harga bahan belum lengkap</span>' : '<span class="chip ok">Lengkap</span>'}</td></tr>`; },
    empty0: '<div class="empty">Belum ada menu. Tambahkan menu dan resepnya (data dari barista).</div>'
  });
  V.onData = rerender;
}
function vMenuForm(id) {
  const ex = id !== 'baru' ? byId('menu', id) : null;
  if (id !== 'baru' && !ex) { go('#/operation/menu'); return; }
  const dp = !ex && dupAmbil('menu');
  F = ex ? clone(ex) : dp || { id: '', nama: '', aktif: true, harga: '', resep: [{ bahanId: '', takaran: '' }], catatan: '' };
  if (!F.resep || !F.resep.length) F.resep = [{ bahanId: '', takaran: '' }];
  const qd = !ex && !dp && /[?&]jenis=dasar/.test(location.hash); if (qd) F.jenis = 'dasar';
  draw();
  if (dp) { dirty = true; toast('Salinan menu dibuat. Ganti nama dan takarannya, lalu Simpan menu.'); }
  function draw() {
    const bs = [...D.bahan].sort((a, b) => (a.kategori || '').localeCompare(b.kategori || '') || a.nama.localeCompare(b.nama));
    const dz = isDasar(F), dasars = D.menu.filter(m => isDasar(m) && m.id !== F.id).sort((a, b) => a.nama.localeCompare(b.nama)), dd = !dz && F.dasarId ? byId('menu', F.dasarId) : null;
    const pakaiDasar = dz && ex ? D.menu.filter(m => m.dasarId === ex.id) : [];
    const baris = (r, i) => { const b = byId('bahan', r.bahanId), st = byId('setkemasan', r.setId); return `<div class="ln" style="grid-template-columns:minmax(0,1fr) 130px 120px 40px"><label>Bahan / set kemasan<select data-res="${i}"><option value="">— pilih —</option>${D.setkemasan.length ? `<optgroup label="Set kemasan">${D.setkemasan.map(x => opt('s:' + x.id, x.nama + ' (set)', r.setId === x.id)).join('')}</optgroup><optgroup label="Bahan">` : ''}${bs.map(x => opt('b:' + x.id, x.nama + ' (' + x.satuan + ')', r.bahanId === x.id)).join('')}${D.setkemasan.length ? '</optgroup>' : ''}</select></label><label>${st ? 'Jumlah set' : 'Takaran' + (b ? ' (' + esc(b.satuan) + ')' : '')}${inp('resep.' + i + '.takaran', r.takaran, 'inputmode="decimal"')}</label><label>Biaya<input readonly data-cost="${i}" value=""></label><button class="btn x" data-a="rm" data-i="${i}" aria-label="Hapus baris">×</button></div>`; };
    $('#view').innerHTML = head('Operation › Menu &amp; Resep', ex ? esc(ex.nama) : dz ? 'Resep dasar baru' : 'Menu baru', dz ? 'Resep dasar = resep induk untuk satu kali buat (mis. Kopi Susu 1 liter). Menu kemasan (cup 6,5 oz, 4 oz, botol 200 ml) memakainya dan bahannya dipecah otomatis menurut isi per kemasan.' : 'Takaran per 1 cup/kemasan, dalam satuan bahan (gram/ml/pcs). Bisa memakai resep dasar (dipecah otomatis) atau diisi manual per bahan. Kemasan bisa dipilih satu per satu atau sebagai Set kemasan.', '<a class="btn" href="#/operation/menu">Kembali ke daftar</a>') + `
    <div class="split"><div class="grid">
      <fieldset><legend>Data ${dz ? 'resep dasar' : 'menu'}</legend>
        <div class="row"><span class="mini" style="font-weight:700">Jenis</span><div class="seg" role="radiogroup" aria-label="Jenis resep">
          <label><input type="radio" name="mjenis" data-f="jenis" value=""${dz ? '' : ' checked'}${ex ? ' disabled' : ''}><span>Menu (per cup / kemasan)</span></label>
          <label><input type="radio" name="mjenis" data-f="jenis" value="dasar"${dz ? ' checked' : ''}${ex ? ' disabled' : ''}><span>Resep dasar (mis. 1 liter)</span></label></div>${ex ? '<span class="mini">Jenis tidak bisa diubah setelah disimpan.</span>' : ''}</div>
        <label>Nama ${dz ? 'resep dasar' : 'menu'}${inp('nama', F.nama, dz ? 'placeholder="mis. Kopi Susu – resep 1 liter"' : 'placeholder="mis. Kopi Susu 6,5 oz"')}</label>
        ${dz ? `<label>Hasil jadi (ml)${inp('hasilMl', F.hasilMl || '', 'inputmode="decimal" placeholder="mis. 1000"')}</label><p class="hint" style="margin:0">Isi jumlah minuman jadi dari bahan di bawah (boleh tidak tepat 1.000 ml, mis. 1.150 ml). Dipakai untuk memecah resep ke tiap kemasan.</p>`
        : `<div class="f2"><label>Ukuran / kemasan <span class="mini">(opsional)</span>${inp('ukuran', F.ukuran || '', 'list="dl-ukuran" placeholder="mis. cup 6,5 oz"')}</label><label class="chk" style="align-self:end;min-height:40px"><input type="checkbox" data-f="aktif"${F.aktif !== false ? ' checked' : ''}> Menu aktif (dijual)</label></div><datalist id="dl-ukuran">${['cup 6,5 oz', 'cup 4 oz', 'botol 200 ml', 'botol 1 liter'].map(x => `<option value="${x}">`).join('')}</datalist>`}
      </fieldset>
      ${dz ? '' : `<fieldset><legend>Resep dasar (opsional)</legend>
        <div class="f2"><label>Pakai resep dasar<select data-f="dasarId"><option value="">— tidak, isi manual per bahan —</option>${dasars.map(m => opt(m.id, m.nama + (dec(m.hasilMl) ? ' · ' + fQ(dec(m.hasilMl)) + ' ml' : ''), F.dasarId === m.id)).join('')}</select></label>
          ${F.dasarId ? `<label>Isi minuman per kemasan (ml)${inp('isiMl', F.isiMl || '', 'inputmode="decimal" placeholder="mis. 60"')}</label>` : ''}</div>
        ${!dasars.length ? '<p class="hint" style="margin:0">Belum ada resep dasar. Buat lewat “+ Menu baru” → jenis <b>Resep dasar</b>.</p>' : F.dasarId ? '<div id="pecah"></div>' : '<p class="hint" style="margin:0">Pilih resep dasar supaya bahan dipecah otomatis dari resep induk (mis. 1 liter) menurut isi per kemasan. Menu tanpa resep dasar diisi manual per bahan seperti biasa.</p>'}
      </fieldset>`}
      <fieldset><legend>${dz ? 'Bahan untuk satu resep dasar' : dd ? 'Bahan tambahan per kemasan (es batu, set kemasan, dll.)' : 'Resep per cup'}</legend>
        ${dd ? '<p class="hint" style="margin:0">Yang tidak ada di resep dasar dan dihitung per kemasan: es batu, set kemasan (cup, tutup, stiker), sedotan, dll.</p>' : ''}
        <div class="lines">${F.resep.map(baris).join('')}</div>
        <div class="row"><button class="btn" data-a="add">+ Tambah bahan</button>${!D.bahan.length ? '<a class="btn ghost" href="#/operation/bahan/baru">Isi daftar bahan dulu</a>' : ''}</div>
      </fieldset>
      ${pakaiDasar.length ? `<div class="card flat"><h3>Dipakai di ${pakaiDasar.length} menu</h3><p class="hint" style="margin:0">${pakaiDasar.map(m => `<a href="#/operation/menu/${esc(m.id)}">${esc(m.nama)}</a> (${fQ(dec(m.isiMl))} ml)`).join(' · ')}. Mengubah resep dasar ini langsung mengubah bahan & HPP menu tersebut.</p></div>` : ''}
      <fieldset><legend>Cara membuat (opsional)</legend><textarea data-f="catatan" placeholder="mis. urutan, suhu, ukuran gelas">${esc(F.catatan)}</textarea></fieldset>
      <div class="row"><button class="btn pri" data-a="save">Simpan ${dz ? 'resep dasar' : 'menu'}</button><a class="btn" href="#/operation/menu">Batal</a>${ex ? '<button class="btn" data-a="dup">Duplikat</button>' : ''}<span class="sp"></span>${ex ? '<button class="btn danger" data-a="del">Hapus</button>' : ''}</div>
    </div><div class="card sticky" id="calc"></div></div>`;
    calc();
  }
  function calc() {
    F.resep.forEach((r, i) => { const b = byId('bahan', r.bahanId), st = byId('setkemasan', r.setId), el = $(`[data-cost="${i}"]`); if (el) el.value = st ? rp(dec(r.takaran) * hppSet(st)) : b && hargaSatuan(b) ? rp(dec(r.takaran) * hargaSatuan(b)) : ''; });
    const pc = $('#pecah'); if (pc) {
      const R = resepEff(F).filter(r => r.dasar), dk = dasarKurang(F);
      pc.innerHTML = dk ? `<div class="box warn">${esc(dk.charAt(0).toUpperCase() + dk.slice(1))}.</div>` : `<div class="mini" style="font-weight:700;margin:4px 0">Bahan dari resep dasar untuk ${fQ(dec(F.isiMl))} ml (dihitung otomatis)</div><table class="tbl"><thead><tr><th>Bahan</th><th class="r">Takaran</th><th class="r">Biaya</th></tr></thead><tbody>${R.map(r => { const b = byId('bahan', r.bahanId), st = byId('setkemasan', r.setId); return `<tr><td>${esc(b ? b.nama : st ? st.nama + ' (set)' : '?')}</td><td class="r">${fQ(dec(r.takaran))} ${b ? esc(satP(b)) : st ? 'set' : ''}</td><td class="r">${st ? rp(dec(r.takaran) * hppSet(st)) : b && hargaSatuan(b) ? rp(dec(r.takaran) * hargaSatuan(b)) : '—'}</td></tr>`; }).join('') || '<tr><td colspan="3" class="mini">Resep dasar belum berisi bahan.</td></tr>'}</tbody></table>`;
    }
    const h = hppMenu(F), hj = num(F.harga), el = $('#calc'); if (!el) return;
    if (isDasar(F)) { const hs = dec(F.hasilMl);
      el.innerHTML = `<h3>Modal resep dasar</h3><div class="kpi big"><b>${rp(h.hpp)}</b></div><p class="mini" style="margin:4px 0 0">untuk ${hs ? fQ(hs) + ' ml' : 'hasil jadi yang belum diisi'}</p>
      ${h.kurang.length ? `<div class="box warn" style="margin-top:8px">Harga beli belum diisi: ${esc([...new Set(h.kurang)].join(', '))}.</div>` : ''}
      ${hs ? `<div class="sum" style="margin-top:12px"><div><span>Per 1 liter</span><b>${rp(h.hpp / hs * 1000)}</b></div><div><span>Per 100 ml</span><b>${rp(h.hpp / hs * 100)}</b></div><div class="sub"><span>Contoh 60 ml · 45 ml · 200 ml</span><span>${rp(h.hpp / hs * 60)} · ${rp(h.hpp / hs * 45)} · ${rp(h.hpp / hs * 200)}</span></div></div>` : '<div class="box info" style="margin-top:8px">Isi <b>Hasil jadi (ml)</b> supaya modal per ml bisa dihitung.</div>'}
      <p class="hint">Resep dasar tidak dijual langsung (tidak muncul di paket, event, dan harga jual). Modal per kemasan (es batu, cup, dll.) dihitung di menu yang memakainya.</p>`; return; }
    el.innerHTML = `<h3>HPP (Harga Pokok Penjualan / modal per cup)</h3><div class="kpi big"><b>${rp(h.hpp)}</b></div>
      ${h.kurang.length ? `<div class="box warn" style="margin-top:8px">Belum lengkap: ${esc([...new Set(h.kurang)].join(', '))}.</div>` : ''}
      <div class="sum" style="margin-top:12px"><div><span>Harga jual</span><b>${hj ? rp(hj) : 'belum diatur'}</b></div>${hj ? `<div><span>Untung kotor per cup</span><b class="${sign(hj - h.hpp)}">${rp(hj - h.hpp)}</b></div><div class="sub"><span>Persentase modal</span><span>${pct(h.hpp, hj)}</span></div>` : ''}</div>
      <p class="hint">Harga jual diatur di <a href="#/finance/hpp">Finance › HPP &amp; Harga Jual</a>.</p>`;
  }
  V.calc = calc;
  const keep = () => { const sc = $('#main').scrollTop; draw(); $('#main').scrollTop = sc; };
  V.input = e => {
    const el = e.target;
    if (el.dataset.res != null) { const r = F.resep[+el.dataset.res], v = el.value; delete r.bahanId; delete r.setId; if (v.startsWith('b:')) r.bahanId = v.slice(2); else if (v.startsWith('s:')) { r.setId = v.slice(2); if (!r.takaran) r.takaran = '1'; } dirty = true; keep(); return; }
    if (!el.dataset.f) return; bindVal(el);
    if (el.dataset.f === 'jenis' || el.dataset.f === 'dasarId') { if (el.dataset.f === 'jenis' && !F.jenis) delete F.jenis; keep(); return; }
    calc();
  };
  V.act = async (a, b) => {
    if (a === 'dup') { dupMulai('menu', '#/operation/menu/baru'); return; }
    if (a === 'add') { F.resep.push({ bahanId: '', takaran: '' }); dirty = true; keep(); }
    if (a === 'rm') { F.resep.splice(+b.dataset.i, 1); if (!F.resep.length) F.resep.push({ bahanId: '', takaran: '' }); dirty = true; keep(); }
    if (a === 'save') {
      if (!F.nama.trim()) { toast('Isi nama dulu.', 1); return; }
      if (isDasar(F) && !dec(F.hasilMl)) { toast('Isi hasil jadi (ml) resep dasar dulu.', 1); return; }
      if (!isDasar(F) && F.dasarId && !dec(F.isiMl)) { toast('Isi “Isi minuman per kemasan (ml)” dulu.', 1); return; }
      const isNew = !ex; if (isNew) F.id = uid('MN');
      // harga jual milik Finance: ambil nilai terbaru dari disk agar tidak tertimpa
      const disk = ex && byId('menu', ex.id); const rec = { ...F, harga: disk ? disk.harga : F.harga, resep: F.resep.filter(r => r.bahanId || r.setId) };
      if (isDasar(rec)) { delete rec.dasarId; delete rec.isiMl; delete rec.ukuran; rec.aktif = true; } else { delete rec.jenis; delete rec.hasilMl; if (!rec.dasarId) { delete rec.dasarId; delete rec.isiMl; } if (!String(rec.ukuran || '').trim()) delete rec.ukuran; }
      const r = await put('menu', rec, isNew);
      if (!r.ok) { saveErr(r, 'Menu'); if (r.code === 'conflict') { await loadAll(); dirty = false; rerender(); } return; }
      dirty = false; toast(isDasar(rec) ? 'Resep dasar tersimpan.' : 'Menu tersimpan.'); go('#/operation/menu');
    }
    if (a === 'del') {
      const di = [...D.menu.filter(m => m.dasarId === F.id).map(m => 'menu ' + m.nama), ...D.paket.filter(p => (p.komposisi || []).some(k => k.menuId === F.id)).map(p => 'paket ' + p.nama), ...D.events.filter(e => (e.menuIds || []).includes(F.id)).map(e => 'event ' + e.nama), ...D.closing.filter(c => c.snapshot && c.snapshot[F.id]).map(() => 'closing')];
      if (di.length) { toast('Dipakai di ' + [...new Set(di)].slice(0, 3).join(', ') + '. ' + (isDasar(F) ? 'Lepas dari menu tersebut dulu.' : 'Jadikan nonaktif saja.'), 1); return; }
      if (!sure(b, 'Yakin hapus?')) return;
      const r = await del('menu', ex); if (!r.ok) { saveErr(r, 'Menu'); return; }
      dirty = false; toast('Dihapus.'); go('#/operation/menu');
    }
  };
  V.onData = () => { if (!dirty) rerender(); else staleCheck('menu', ex); };
}

// ---------- Operation › Closing Event ----------
ROUTES['operation/closing'] = id => id ? vClosingForm(id) : vClosingList();
function vClosingList() {
  const tunggu = D.events.filter(e => evState(e) === 'closing' && !(byId('closing', e.id) || {}).final);
  const sudah = D.closing.filter(c => c.final).map(c => ({ c, e: byId('events', c.eventId) })).filter(x => x.e);
  const drafBatal = D.closing.filter(c => !c.final).map(c => ({ c, e: byId('events', c.eventId) })).filter(x => x.e && evState(x.e) === 'batal');
  const JNS = [['semua', 'Paket & per cup'], ['paket', 'Paket', x => (x.e || x).jenis === 'paket'], ['percup', 'Per cup', x => (x.e || x).jenis === 'percup']];
  $('#view').innerHTML = head('Operation', 'Closing Event', 'Diisi setelah event selesai. Hasilnya: pax tersaji / cup terjual, Omzet (Pendapatan Kotor), HPP, biaya, dan laba per event.') + `
  <h2>Menunggu closing (${tunggu.length})</h2>${lst('closing_tunggu', { unit: 'acara',
    rows: tunggu, groups: [{ def: 'semua', opts: JNS }], cari: e => [e.nama, e.lokasi, e.eo].join(' '), ph: 'Cari acara…', sort: ['tgl', -1],
    cols: [{ k: 'tgl', l: 'Tanggal', v: e => e.tanggal || '', d0: -1 }, { k: 'nama', l: 'Acara', v: e => e.nama }, { k: 'jenis', l: 'Jenis', v: e => e.jenis }, { k: 'st', l: 'Status closing', v: e => byId('closing', e.id) ? 'draf' : 'belum' }, { k: 'x', l: '' }],
    row: e => `<tr class="click" data-go="#/operation/closing/${esc(e.id)}"><td>${fDate(e.tanggal, 1)}</td><td><b>${esc(e.nama)}</b><div class="mini">${esc(e.lokasi || '')}</div></td><td>${jenisChip(e.jenis)}</td><td>${byId('closing', e.id) ? '<span class="chip warn">Draf</span>' : '<span class="chip">Belum mulai</span>'}</td><td class="r"><span class="btn sm pri">Closing</span></td></tr>`,
    empty0: '<div class="empty">Tidak ada event yang menunggu closing. Event masuk ke sini mulai hari event-nya.</div>'
  })}
  ${drafBatal.length ? `<h2 style="margin-top:24px">Draf closing event dibatalkan (${drafBatal.length})</h2><p class="hint" style="margin:0 0 8px">Event ini sudah dibatalkan, tetapi masih punya draf closing. Buka lalu pilih “Hapus draf closing” bila tidak dipakai.</p><div class="lines">${drafBatal.map(({ c, e }) => `<div class="card flat" style="padding:10px 12px"><a href="#/operation/closing/${esc(e.id)}"><b>${esc(e.nama)}</b></a> <span class="mini">${fDate(e.tanggal, 1)}</span> <span class="chip">Dibatalkan</span> <span class="chip warn">Draf</span></div>`).join('')}</div>` : ''}
  <h2 style="margin-top:24px">Sudah ditutup (${sudah.length})</h2>${lst('closing_tutup', { unit: 'acara',
    rows: sudah, groups: [{ def: 'semua', opts: JNS }], cari: x => [x.e.nama, x.e.lokasi, x.e.eo].join(' '), ph: 'Cari acara…', sort: ['tgl', -1],
    cols: [{ k: 'tgl', l: 'Tanggal', v: x => x.e.tanggal || '', d0: -1 }, { k: 'nama', l: 'Acara', v: x => x.e.nama }, { k: 'jenis', l: 'Jenis', v: x => x.e.jenis }, { k: 'cup', l: 'Pax / cup', r: 1, v: x => x.c.hasil.cup, d0: -1 }, { k: 'omzet', l: 'Omzet', r: 1, v: x => x.c.hasil.omzet, d0: -1 }, { k: 'hpp', l: 'HPP', r: 1, v: x => x.c.hasil.hpp, d0: -1 }, { k: 'biaya', l: 'Biaya', r: 1, v: x => x.c.hasil.biaya, d0: -1 }, { k: 'laba', l: 'Laba', r: 1, v: x => x.c.hasil.laba, d0: -1 }],
    row: ({ c, e }) => `<tr class="click" data-go="#/operation/closing/${esc(e.id)}"><td>${fDate(e.tanggal, 1)}</td><td><b>${esc(e.nama)}</b></td><td>${jenisChip(e.jenis)}</td><td class="r">${fQ(c.hasil.cup)} <span class="mini">${e.jenis === 'percup' ? 'cup' : 'pax'}</span></td><td class="r">${rp(c.hasil.omzet)}</td><td class="r">${rp(c.hasil.hpp)}</td><td class="r">${rp(c.hasil.biaya)}</td><td class="r ${sign(c.hasil.laba)}"><b>${rp(c.hasil.laba)}</b></td></tr>`,
    foot: rows => `<tfoot><tr><td colspan="4">Total (${rows.length} event)</td><td class="r">${rp(rows.reduce((a, x) => a + x.c.hasil.omzet, 0))}</td><td class="r">${rp(rows.reduce((a, x) => a + x.c.hasil.hpp, 0))}</td><td class="r">${rp(rows.reduce((a, x) => a + x.c.hasil.biaya, 0))}</td><td class="r">${rp(rows.reduce((a, x) => a + x.c.hasil.laba, 0))}</td></tr></tfoot>`,
    empty0: '<div class="empty">Belum ada event yang ditutup.</div>'
  })}`;
  V.onData = rerender;
}
function vClosingForm(id) {
  let perBaris = null; // V17: kolom "Dibayar dari" per baris hanya tampil bila dompet berbeda-beda
  const ev = byId('events', id);
  if (!ev) { $('#view').innerHTML = head('Operation › Closing', 'Event tidak ditemukan', '') + '<a class="btn" href="#/operation/closing">Kembali</a>'; return; }
  const ex = byId('closing', id);
  F = ex ? clone(ex) : newClosing(ev);
  F.mode = modeOf(F);
  if (F.jenis === 'paket') F.pakai = F.pakai || {};
  if (F.jenis === 'percup') { F.qris = F.qris || { teks: '', rows: [], totalApp: '' }; F.qris.csv = F.qris.csv || []; F.qris.potFile = F.qris.potFile || []; F.tunai = F.tunai || { cara: 'manual', manual: {} }; F.tunai.manual = F.tunai.manual || {}; F.sewaDompet = F.sewaDompet || 'bca'; F.piutang = F.piutang || []; }
  F.biaya = F.biaya || []; F.sisa = F.sisa || [];
  draw();
  function picOpsi() { return ['ups', 'monza'].filter(k => num(((ev.danaPic || {})[k] || {}).n)).map(k => ({ id: 'pic:' + k, nama: 'Dana ' + PIC_NAMA[k] })); } // Online V1.1
  function dompetB() { return [...dompetList(), ...picOpsi()]; }
  function dompetSel(f, val, pic) { return `<select data-f="${f}">${(pic ? dompetB() : dompetList()).map(d => opt(d.id, d.nama, (val || 'tunai') === d.id)).join('')}</select>`; }
  function draw() {
    const fin = !!F.final, ctx = ctxMenus(F), akt = F.mode === 'aktual';
    const dis = fin ? ' disabled' : '';
    const rentang = fDate(ev.tanggal) + (ev.tanggalSelesai && ev.tanggalSelesai > ev.tanggal ? ' – ' + fDate(ev.tanggalSelesai) : '');
    const modeBox = `<fieldset${dis}><legend>Cara hitung laba</legend><div class="seg" role="radiogroup" aria-label="Cara hitung laba">
        <label><input type="radio" name="mode" data-f="mode" value="aktual"${akt ? ' checked' : ''}><span>Modal aktual (belanja)</span></label>
        <label><input type="radio" name="mode" data-f="mode" value="resep"${akt ? '' : ' checked'}><span>Modal resep (HPP)</span></label></div>
        <p class="hint" style="margin:0">${akt ? '<b>Modal aktual</b>: semua belanja untuk event ini jadi biaya; sisa bahan yang dijual jadi pemasukan. Modal resep hanya ditampilkan sebagai pembanding.' : '<b>Modal resep</b>: biaya bahan = cup terjual × HPP resep; sisa bahan dianggap tetap jadi stok. Belanja bahan jangan diisi di biaya.'}</p></fieldset>`;
    const n0 = (lbl) => `<legend>${lbl}</legend>`;
    let left = modeBox, no = 1;
    if (F.jenis === 'percup') {
      const ids = menuEvent(ev, ctx);
      left += `
      <fieldset${dis}>${n0((no++) + '. QRIS (GoPay Merchant)')}
        <div class="box info"><b>Cara tercepat:</b> di GoPay Merchant ekspor laporan transaksi, lalu tekan tombol di bawah dan pilih file zip-nya (atau file CSV di dalamnya). Yang diambil hanya transaksi <b>SUKSES</b> pada ${rentang}${F.qris.jamMulai || F.qris.jamSelesai ? ', jam ' + esc(F.qris.jamMulai || '00:00') + '–' + esc(F.qris.jamSelesai || '23:59') : ''}.</div>
        <div class="f3"><label>Jam mulai (opsional)${inp('qris.jamMulai', F.qris.jamMulai || '', 'type="time"')}</label><label>Jam selesai (opsional)${inp('qris.jamSelesai', F.qris.jamSelesai || '', 'type="time"')}</label><div class="row" style="align-self:end"><button class="btn pri" data-a="csv">Impor laporan GoPay…</button></div></div>
        ${F.qris.csv.length ? `<div class="row"><span class="chip ok">${F.qris.csv.length} transaksi dari laporan GoPay</span>${F.qris.potFile.length ? `<span class="chip">${F.qris.potFile.length} potongan</span>` : ''}<span class="sp"></span><button class="btn sm danger" data-a="csvdel">Hapus data laporan</button></div>` : ''}
        <label>Nominal tambahan (ketik/tempel manual, satu per baris – opsional)<textarea id="qtx" style="min-height:${F.qris.csv.length ? 70 : 120}px;font-variant-numeric:tabular-nums" placeholder="25000&#10;30000">${esc(F.qris.teks)}</textarea></label>
        <label>Total QRIS menurut GoPay Merchant (opsional, untuk cek)${inRp('qris.totalApp', F.qris.totalApp)}</label>
        <div id="qrows"></div>
      </fieldset>
      <fieldset${dis}>${n0((no++) + '. Tunai')}
        <div class="f2"><label>Uang tunai penjualan yang diterima (uang di kotak saat tutup, Rp)${inRp('tunai.kasAkhir', F.tunai.kasAkhir)}</label><label>Modal kembalian awal (Rp)${inRp('tunai.modalAwal', F.tunai.modalAwal)}</label></div>
        <div class="row"><span class="mini" style="font-weight:700">Menu yang terjual tunai dihitung dari</span><div class="seg">
          <label><input type="radio" name="cara" data-f="tunai.cara" value="manual"${F.tunai.cara !== 'cup' ? ' checked' : ''}><span>Isi per menu</span></label>
          <label><input type="radio" name="cara" data-f="tunai.cara" value="cup"${F.tunai.cara === 'cup' ? ' checked' : ''}><span>Hitungan cup</span></label></div></div>
        <div id="cara-cup"${F.tunai.cara === 'cup' ? '' : ' hidden'}><div class="f2"><label>Stok cup awal${inp('tunai.cupAwal', F.tunai.cupAwal, 'data-t="int" inputmode="numeric"')}</label><label>Sisa cup akhir${inp('tunai.cupAkhir', F.tunai.cupAkhir, 'data-t="int" inputmode="numeric"')}</label></div><p class="hint">Cup tunai = (cup awal − sisa) − cup QRIS − cup belum dibayar.</p></div>
        <div id="cara-man"${F.tunai.cara === 'cup' ? ' hidden' : ''}><div class="f3">${ids.map(mid => `<label>${esc(ctx[mid].nama)} (cup)${inp('tunai.manual.' + mid, F.tunai.manual[mid] || '', 'data-t="int" inputmode="numeric"')}</label>`).join('') || '<p class="hint">Belum ada menu untuk event ini.</p>'}</div></div>
      </fieldset>
      <fieldset${dis}>${n0((no++) + '. Penjualan belum dibayar (piutang)')}
        <p class="hint" style="margin:0">Mis. teman/kru yang ambil minuman dan bayar belakangan. Tetap dihitung penjualan; uang masuk Kas saat ditandai sudah dibayar.</p>
        ${piutangLines(ids, ctx)}
      </fieldset>
      <fieldset${dis}>${n0((no++) + '. ' + (akt ? 'Belanja & biaya event' : 'Biaya event'))}
        <div class="f2" style="align-items:end"><div class="box info">Sewa booth dari data event: <b>${rp(num(ev.sewaBooth))}</b>${bagiPct(ev) ? ` · bagi hasil panitia <b>${fQ(bagiPct(ev))}% dari penjualan</b> (dihitung otomatis)` : ''} · <a href="#/commerce/event/${esc(ev.id)}">ubah di event</a></div><label>Sewa booth dibayar dari${dompetSel('sewaDompet', F.sewaDompet || 'bca')}</label></div>
        <div id="potcsv"></div>
        <label>Potongan / biaya QRIS lain (bila ada, Rp)${inRp('potQris', F.potQris)}</label>
        ${biayaLines(akt)}
      </fieldset>
      ${akt ? `<fieldset${dis}>${n0((no++) + '. Sisa bahan yang dijual')}${sisaLines()}</fieldset>` : ''}`;
    } else {
      const inv = evInvoice(ev), ms = menuJual().filter(m => m.aktif !== false || F.pakai[m.id]).sort((a, b) => a.nama.localeCompare(b.nama));
      left += `
      <div class="card">${inv ? `<h3>Penjualan dari invoice ${esc(inv.no)}</h3><div class="row">${invChip(inv)} <span class="mini">Total tagihan ${rp(invTot(inv))} · dibayar ${rp(invPaid(inv))}</span> <span class="sp"></span><a class="btn sm" href="#/finance/invoice?open=${encodeURIComponent(inv.no)}">Buka invoice</a></div>${!inv.batal && invTot(inv) - invPaid(inv) > 0 ? '<p class="hint">Catatan: tagihan belum lunas. Penjualan tetap dihitung dari total tagihan.</p>' : ''}`
        : `<h3>Belum ada invoice</h3><p class="hint" style="margin:0">Penjualan memakai nilai kesepakatan di event: <b>${rp(linesTot(dealLines(ev)))}</b>. <a href="#/commerce/event/${esc(ev.id)}">Buat/hubungkan invoice di event</a>.</p>`}</div>
      <fieldset${dis}>${n0((no++) + '. Pax tersaji per menu')}
        <p class="hint" style="margin:0">${akt ? 'Untuk catatan jumlah pax dan pembanding modal resep.' : 'Terisi dari komposisi menu acara (di event); ubah sesuai kenyataan (termasuk pax bonus/promo).'}${promoOf(ev) && promoOf(ev).v.cup ? ` Termasuk <b>${promoOf(ev).v.cup} pax bonus</b> promo ${esc(promoOf(ev).pr.nama)}.` : ''}</p>
        <div class="f3">${ms.map(m => `<label>${esc(m.nama)} (pax)${inp('pakai.' + m.id, F.pakai[m.id] || '', 'data-t="int" inputmode="numeric"')}</label>`).join('') || '<p class="hint">Belum ada menu.</p>'}</div>
        <div class="f2"><label>Cup yang benar-benar habis <span class="mini">(opsional)</span>${inp('cupHabis', F.cupHabis || '', 'data-t="int" inputmode="numeric" placeholder="mis. 92"')}</label><p class="hint" style="align-self:end;margin:0">Catatan untuk menilai apakah jumlah pax paket pas (sisa pax diserahkan ke pengantin).</p></div>
      </fieldset>
      <fieldset${dis}>${n0((no++) + '. ' + (akt ? 'Belanja & biaya event' : 'Biaya event'))}${biayaLines(akt)}</fieldset>
      ${akt ? `<fieldset${dis}>${n0((no++) + '. Sisa bahan yang dijual')}${sisaLines()}</fieldset>` : ''}`;
    }
    $('#view').innerHTML = head('Operation › Closing Event', 'Closing: ' + esc(ev.nama), `${rentang} · ${esc(ev.lokasi || '')} · ${jenisChip(ev.jenis)} ${fin ? '<span class="chip ok">Sudah ditutup ' + fDate(F.tglClosing, 1) + '</span>' : ex ? '<span class="chip warn">Draf</span>' : ''}`, `<a class="btn" href="#/commerce/event/${esc(ev.id)}">Lihat event</a><a class="btn" href="#/operation/closing">Kembali</a>`) + `
    <div class="split"><div class="grid">${left}
      <fieldset${dis}><legend>Catatan</legend><textarea data-f="catatan" placeholder="mis. hujan sore, menu terlaris, kendala alat">${esc(F.catatan)}</textarea></fieldset>
    </div><div class="grid sticky"><div class="card" id="res"></div>
      <div class="row">${fin ? '<button class="btn" data-a="reopen">Buka kembali closing</button>' : '<button class="btn" data-a="draft">Simpan draf</button><button class="btn pri" data-a="final">Simpan &amp; tutup event</button>' + (ex && boleh('op') ? '<button class="btn danger" data-a="cdel">Hapus draf closing</button>' : '')}</div>
      ${fin ? '<p class="hint">Closing ini sudah dikunci. Uang masuk/keluar event ini sudah tercatat di Finance › Kas.</p>' : '<p class="hint">“Simpan &amp; tutup event” mengunci angka, event otomatis berstatus Ditutup, dan uang masuk/keluar event tercatat otomatis di Finance › Kas.</p>'}
      ${F.jenis === 'percup' && (F.piutang || []).some(p => !p.lunas) && fin ? '<p class="hint">Piutang yang belum dibayar tetap bisa ditandai lunas: buka kembali closing, centang “sudah dibayar”, lalu tutup lagi.</p>' : ''}
    </div></div>`;
    calc(); biayaTot();
  }
  function piutangLines(ids, ctx) {
    return `<div class="lines">${F.piutang.map((p, i) => `<div class="card flat" style="padding:10px 12px;display:grid;gap:8px"><div class="ln" style="grid-template-columns:minmax(0,1fr) minmax(0,1fr) 80px 140px 40px"><label>Nama${inp('piutang.' + i + '.nama', p.nama, 'placeholder="mis. Anto"')}</label><label>Menu<select data-f="piutang.${i}.menuId"><option value="">—</option>${ids.map(mid => opt(mid, ctx[mid].nama, p.menuId === mid)).join('')}</select></label><label>Cup${inp('piutang.' + i + '.cup', p.cup, 'data-t="int" inputmode="numeric"')}</label><label>Nominal (Rp)${inRp('piutang.' + i + '.n', p.n, 'placeholder="otomatis"')}</label><button class="btn x" data-a="rmp" data-i="${i}" aria-label="Hapus">×</button></div>
      <div class="row"><label class="chk"><input type="checkbox" data-f="piutang.${i}.lunas"${p.lunas ? ' checked' : ''}> Sudah dibayar</label>${p.lunas ? `<label style="display:flex;gap:6px;align-items:center">tanggal${inp('piutang.' + i + '.tglLunas', p.tglLunas || '', 'type="date" style="width:auto"')}</label><label style="display:flex;gap:6px;align-items:center">ke${dompetSel('piutang.' + i + '.dompet', p.dompet || 'tunai')}</label>` : ''}</div></div>`).join('')}</div><div class="row"><button class="btn" data-a="addp">+ Tambah penjualan belum dibayar</button></div>`;
  }
  function biayaLines(akt) { // V17: tabel ringkas – satu baris per belanja/biaya, judul kolom sekali, total di bawah
    if (!F.biaya.length) F.biaya.push({ ket: '', n: '', dompet: 'tunai' });
    const adaEst = (ev.estBiaya || []).some(x => (x.ket || '').trim() || num(x.n)), sudahEst = F.biaya.some(x => x.est != null);
    const ds = dompetB(), d0 = F.biaya[0].dompet || 'tunai', sama = F.biaya.every(b => (b.dompet || 'tunai') === d0);
    if (perBaris === null || !sama) perBaris = perBaris || !sama;
    const JN = [['', 'Biasa'], ['habis', 'Habis pakai'], ['lagi', 'Dipakai lagi']], pb = perBaris;
    return `${adaEst && !sudahEst && !F.final ? '<div class="box info">Event ini punya perkiraan biaya. <button class="btn sm" data-a="ambilest">Ambil perkiraan dari event</button></div>' : ''}
    <div class="row" style="margin:0 0 8px;gap:10px"><span class="mini" style="font-weight:700">Dibayar dari</span>${pb ? '' : `<select id="semuaDompet" style="width:200px">${ds.map(d => opt(d.id, d.nama, d0 === d.id)).join('')}</select>`}<label class="chk" style="font-size:13px"><input type="checkbox" id="perBaris"${pb ? ' checked' : ''}> beda per baris</label></div>
    <table class="tbl bya"><colgroup><col><col style="width:108px">${pb ? '<col style="width:120px">' : ''}<col style="width:116px"><col style="width:42px"></colgroup>
    <thead><tr><th>Keterangan</th><th class="r">Nominal (Rp)</th>${pb ? '<th>Dibayar dari</th>' : ''}<th>Jenis</th><th></th></tr></thead><tbody>
    ${F.biaya.map((b, i) => `<tr><td>${inp('biaya.' + i + '.ket', b.ket, `placeholder="${akt ? 'mis. susu, cup, es batu, transport' : 'mis. transport, es batu, parkir'}"`)}${b.est != null ? `<div class="mini" style="margin-top:3px">Perkiraan di event: <b>${rp(num(b.est))}</b></div>` : ''}${b.alat === 'lagi' ? `<div class="mini" style="margin-top:3px"><span class="chip warn">→ Peralatan</span> tidak dihitung biaya event${b.alatId && byId('peralatan', b.alatId) ? ` · <a href="#/operation/peralatan/${esc(b.alatId)}">lihat</a>` : ''}</div>` : ''}</td>
      <td>${inRp('biaya.' + i + '.n', b.n)}</td>${pb ? `<td>${dompetSel('biaya.' + i + '.dompet', b.dompet || 'tunai', 1)}</td>` : ''}
      <td><select data-f="biaya.${i}.alat">${JN.map(([v, l]) => opt(v, l, (b.alat || '') === v)).join('')}</select></td>
      <td><button class="btn x" data-a="rmb" data-i="${i}" aria-label="Hapus biaya" style="width:34px;min-height:34px">×</button></td></tr>`).join('')}</tbody>
    <tfoot><tr><td>Total ${akt ? 'belanja &amp; biaya event' : 'biaya event'}<div class="mini" style="font-weight:600">dihitung di laba</div></td><td class="r" id="btot"></td><td colspan="${pb ? 3 : 2}"></td></tr><tr id="balat-r"><td style="font-weight:600">Masuk Peralatan<div class="mini">dipakai lagi, bukan biaya event</div></td><td class="r" id="balat" style="font-weight:600"></td><td colspan="${pb ? 3 : 2}"></td></tr></tfoot></table>
    <div class="row" style="margin-top:10px"><button class="btn" data-a="addb">+ Tambah ${akt ? 'belanja/biaya' : 'biaya'}</button></div>
    ${picOpsi().length ? '<div class="box info" style="margin-top:8px">Event ini memakai <b>Dana PIC</b>. Belanja yang dibayar dari dana yang sudah ditransfer ke PIC pilih “Dibayar dari: Dana PIC …” (centang “beda per baris” bila campur). Baris itu tidak dicatat lagi di Kas; sisa/kekurangan diselesaikan di event.</div>' : ''}
    <p class="hint">${akt ? 'Masukkan semua belanja untuk event ini (bahan, kemasan, stiker, es) dan biaya operasional (transport, dll.). Tercatat otomatis di Kas – jangan dicatat lagi di Kas manual.' : 'Belanja bahan baku tidak diisi di sini (sudah masuk lewat HPP). Catat belanja bahan di Finance › Kas.'} Jenis: <b>Biasa</b> = belanja/biaya event; <b>Habis pakai</b> = alat dadakan untuk event ini saja (tetap biaya event); <b>Dipakai lagi</b> = alat untuk event berikutnya (masuk Peralatan, tidak dihitung biaya event).</p>`;
  }
  function biayaTot() { const bt = $('#btot'), ba = $('#balat'), br = $('#balat-r'); if (!bt) return; const t = F.biaya.filter(biayaHitung).reduce((a, b) => a + num(b.n), 0), al = F.biaya.filter(b => !biayaHitung(b)).reduce((a, b) => a + num(b.n), 0); bt.textContent = rp(t); ba.textContent = rp(al); br.hidden = !al; }
  function pvBox(h) { // perkiraan (dari event) vs aktual
    const est = (ev.estBiaya || []).filter(x => (x.ket || '').trim() || num(x.n));
    const paket = ev.jenis === 'paket' && (ev.paketId || num(ev.harga));
    if (!est.length && !paket) return '';
    const k = paket ? perkiraan(ev) : null, akt = h.mode === 'aktual';
    const keluarAkt = h.omzet - h.laba, estB = estTot(ev) + (k ? k.komisi + k.biayaBonus : 0); // Online V1.1: + fee/komisi mitra & biaya bonus promo
    const row = (l, p, a, lebihBaik, sub) => { const d = a - p; return `<tr${sub ? ' class="pvsub"' : ''}><td>${l}</td><td class="r">${rp(p)}</td><td class="r">${rp(a)}</td><td class="r ${d === 0 ? '' : (lebihBaik ? d > 0 : d < 0) ? 'pos' : 'neg'}">${d === 0 ? '—' : (d > 0 ? '+' : '−') + rp(Math.abs(d))}</td></tr>`; };
    const lines = F.biaya.filter(b => b.est != null).map(b => row('• termasuk ' + esc(b.ket || 'Biaya') + (b.alat === 'lagi' ? ' (ke Peralatan)' : ''), num(b.est), biayaHitung(b) ? num(b.n) : 0, false, 1)).join(''); // V17: rincian dari baris di atasnya, bukan baris terpisah
    let rows = '';
    if (k) {
      rows += row('Penjualan', k.total, h.penjualan, true);
      const blj = akt && k.belanja ? k.belanja : 0; // V17: modal aktual dibandingkan dengan perkiraan belanja kemasan penuh
      rows += akt ? row(blj ? 'Belanja bahan (kemasan penuh) + biaya event' : 'Modal bahan + biaya event', (blj || k.modal) + estB, keluarAkt, false) : row('Modal bahan', k.modal, h.hpp, false) + row('Biaya event', estB, h.biaya, false);
      rows += lines;
      rows += row('<b>Laba bersih</b>', blj ? k.total - blj - estB : k.labaBersih, h.laba, true);
    } else {
      const sewa = h.sewa || 0, sk = skenario(ev), estBagi = sk.target ? Math.round(sk.target * sk.harga * sk.bh / 100) : 0;
      if (sk.target) rows += row('Cup terjual', sk.target, h.cup, true).replace(/Rp\s?/g, '') + row('Penjualan', Math.round(sk.target * sk.harga), h.penjualan, true);
      rows += row('Biaya event' + (sewa ? ' + sewa booth' : ''), estB + sewa, h.biayaLain + sewa, false) + lines;
      if (h.bagi || estBagi) rows += row('Bagi hasil panitia', estBagi, h.bagi, false);
      if (sk.target) rows += row('<b>Laba bersih</b>', sk.hit(sk.target).laba, h.laba, true);
    }
    return `<div style="margin-top:12px"><h3>Perkiraan vs aktual</h3><table class="tbl pv"><thead><tr><th></th><th class="r">Perkiraan</th><th class="r">Aktual</th><th class="r">Selisih</th></tr></thead><tbody>${rows}</tbody></table><p class="hint" style="margin:6px 0 0">Perkiraan diambil dari data event saat ini.${akt && k ? (k.belanja ? ' Mode modal aktual: perkiraan belanja bahan kemasan penuh (kartu Kebutuhan bahan di event, termasuk cadangan) + perkiraan biaya event dibandingkan dengan semua belanja & biaya di bagian Belanja & biaya event. Perkiraan menganggap semua bahan dibeli baru (stok sisa belum dicatat).' : ' Mode modal aktual: belanja bahan dan biaya event dibandingkan bersama.') : ''} Baris “• termasuk …” adalah rincian dari baris di atasnya, bukan biaya tambahan. Hijau = lebih baik dari perkiraan, merah = lebih buruk. Pakai untuk memperbaiki perkiraan penawaran berikutnya.</p></div>`;
  }
  function sisaLines() {
    return `<p class="hint" style="margin:0">Sisa bahan yang tidak disimpan sebagai stok dan dijual (mis. dibeli partner). Dihitung sebagai pemasukan event.</p><div class="lines">${F.sisa.map((b, i) => `<div class="ln" style="grid-template-columns:minmax(0,1fr) 150px 160px 40px"><label>Barang${inp('sisa.' + i + '.ket', b.ket, 'placeholder="mis. beans 455 g, creamer 3 dus"')}</label><label>Nilai (Rp)${inRp('sisa.' + i + '.n', b.n)}</label><label>Uang masuk ke${dompetSel('sisa.' + i + '.dompet', b.dompet || 'tunai')}</label><button class="btn x" data-a="rms" data-i="${i}" aria-label="Hapus">×</button></div>`).join('')}</div><div class="row"><button class="btn" data-a="adds">+ Tambah sisa bahan dijual</button></div>`;
  }
  function calc() {
    const h = hitClosing(F, ev), el = $('#res'); if (!el) return;
    const akt = h.mode === 'aktual';
    const pemb = h.hppResep ? `<div class="box info" style="margin-top:10px">Pembanding: modal sesuai resep untuk ${fQ(h.cup)} ${h.jenis === 'percup' ? 'cup' : 'pax'} = <b>${rp(h.hppResep)}</b>.${akt ? ' Bila belanja bahan jauh di atas angka ini, ada bahan yang terbuang/sisa.' : ''}</div>` : '';
    if (h.jenis === 'percup') {
      const pc = $('#potcsv'); if (pc) pc.innerHTML = h.potCsv ? `<div class="box info">Potongan GoPay dari laporan (MDR/promo/potongan): <b>${rp(h.potCsv)}</b> – otomatis masuk biaya.</div>` : (F.qris.csv.length ? '<div class="box ok">Laporan GoPay: tidak ada potongan (MDR Rp 0).</div>' : '');
      const qr = $('#qrows');
      if (qr) {
        const c = { auto: 0, manual: 0, ambigu: 0, lain: 0 }; h.rows.forEach(r => c[r.st]++);
        qr.innerHTML = h.rows.length ? `<div class="row" style="margin-bottom:6px"><span class="chip ok">${c.auto} otomatis</span><span class="chip percup">${c.manual} dipilih</span>${c.ambigu ? `<span class="chip warn">${c.ambigu} perlu dipilih</span>` : ''}${c.lain ? `<span class="chip bad">${c.lain} tidak cocok</span>` : ''}</div>
          <table class="tbl qr"><thead><tr><th>No</th><th>Jam</th><th class="r">Nominal</th><th>Dikenali sebagai</th></tr></thead><tbody>${h.rows.map((r, i) => `<tr class="st-${r.st}"><td>${i + 1}</td><td class="mini">${r.src === 'csv' ? esc((ev.tanggalSelesai && ev.tanggalSelesai > ev.tanggal ? fDate(r.d, 1) + ' ' : '') + (r.t || '')) : 'manual'}</td><td class="r">${rp(r.n)}</td><td>${r.st === 'auto' ? esc(comboTxt(r.combo, h.ctx)) : r.st === 'lain' ? 'Tidak cocok dengan harga menu — dihitung omzet lain-lain' : `<select data-pick="${i}"${F.final ? ' disabled' : ''}><option value="">— pilih yang benar —</option>${r.opts.map((o, k) => opt(k, comboTxt(o, h.ctx), r.pick === k)).join('')}</select>`}</td></tr>`).join('')}</tbody></table>
          ${num(F.qris.totalApp) && num(F.qris.totalApp) !== h.omzetQ ? `<div class="box warn" style="margin-top:8px">Jumlah nominal (${rp(h.omzetQ)}) berbeda dengan total GoPay Merchant (${rp(num(F.qris.totalApp))}). Selisih ${rp(num(F.qris.totalApp) - h.omzetQ)} — cek baris yang terlewat.</div>` : num(F.qris.totalApp) ? '<div class="box ok" style="margin-top:8px">Cocok dengan total GoPay Merchant.</div>' : ''}` : '<p class="hint">Belum ada transaksi QRIS.</p>';
      }
      const all = [...new Set([...Object.keys(h.cupQ), ...Object.keys(h.cupT), ...Object.keys(h.cupP)])];
      const tbl = `<table class="tbl" style="margin-bottom:12px"><thead><tr><th>Menu</th><th class="r">QRIS</th><th class="r">Tunai</th><th class="r">Belum bayar</th><th class="r">Total</th></tr></thead><tbody>${all.map(k => `<tr><td>${esc(h.ctx[k] ? h.ctx[k].nama : '?')}</td><td class="r">${h.cupQ[k] || 0}</td><td class="r">${h.cupT[k] || 0}</td><td class="r">${h.cupP[k] || 0}</td><td class="r"><b>${(h.cupQ[k] || 0) + (h.cupT[k] || 0) + (h.cupP[k] || 0)}</b></td></tr>`).join('')}${F.tunai.cara === 'cup' && h.cupTunai ? `<tr><td>Cup tunai (campuran)</td><td class="r">—</td><td class="r">${h.cupTunai}</td><td class="r">—</td><td class="r">${h.cupTunai}</td></tr>` : ''}${all.length || h.cupTunai ? '' : '<tr><td colspan="5" class="mini">Belum ada penjualan.</td></tr>'}</tbody><tfoot><tr><td>Total cup</td><td class="r">${h.sumCupQ}</td><td class="r">${h.cupTunai}</td><td class="r">${h.cupPiutang}</td><td class="r">${fQ(h.cup)}</td></tr></tfoot></table>`;
      const jual = `<div><span>Penjualan QRIS</span><b>${rp(h.omzetQ)}</b></div><div><span>Penjualan tunai</span><b>${rp(h.omzetT)}</b></div>${h.piutang ? `<div><span>Penjualan belum dibayar${h.piutangBelum ? '' : ' (sudah lunas)'}</span><b>${rp(h.piutang)}</b></div>` : ''}`;
      el.innerHTML = `<h3>Hasil closing</h3>${tbl}<div class="sum">${akt ? `${jual}<div class="tot" style="font-size:15px"><span>Total penjualan</span><span>${rp(h.penjualan)}</span></div><div><span>Sisa bahan dijual</span><b>${rp(h.sisaJual)}</b></div><div class="tot" style="font-size:15px"><span>Total pemasukan</span><span>${rp(h.omzet)}</span></div>
          <div><span>Belanja & biaya event</span><b>− ${rp(h.biayaLain)}</b></div><div><span>Sewa booth</span><b>− ${rp(h.sewa)}</b></div>${h.bagi ? `<div><span>Bagi hasil panitia (${fQ(h.bhPct)}%)</span><b>− ${rp(h.bagi)}</b></div>` : ''}<div><span>Potongan QRIS</span><b>− ${rp(h.pot)}</b></div>`
        : `${jual}<div class="tot" style="font-size:15px"><span>Omzet (Pendapatan Kotor)</span><span>${rp(h.omzet)}</span></div><div><span>HPP (modal bahan)</span><b>− ${rp(h.hpp)}</b></div><div><span>Sewa booth</span><b>− ${rp(h.sewa)}</b></div>${h.bagi ? `<div><span>Bagi hasil panitia (${fQ(h.bhPct)}%)</span><b>− ${rp(h.bagi)}</b></div>` : ''}<div><span>Potongan QRIS</span><b>− ${rp(h.pot)}</b></div><div><span>Biaya lain</span><b>− ${rp(h.biayaLain)}</b></div>`}
        <div class="tot"><span>Laba event</span><span class="${sign(h.laba)}">${rp(h.laba)}</span></div></div>
        ${h.piutangBelum ? `<div class="box warn" style="margin-top:10px">Masih ada penjualan belum dibayar ${rp(h.piutangBelum)}.</div>` : ''}
        ${h.nAmb ? `<div class="box warn" style="margin-top:10px">${h.nAmb} transaksi QRIS perlu dipilih (baris kuning).</div>` : ''}
        ${h.nLain ? `<div class="box bad" style="margin-top:8px">${h.nLain} transaksi (${rp(h.omzetLain)}) tidak cocok dengan harga menu: cek harga promo/menu lain, atau salah ketik.</div>` : ''}
        ${F.tunai.cara !== 'cup' && h.omzetT && h.nilaiMenuT !== h.omzetT ? `<div class="box warn" style="margin-top:8px">Nilai menu tunai (${rp(h.nilaiMenuT)}) ≠ uang tunai (${rp(h.omzetT)}), selisih ${rp(h.omzetT - h.nilaiMenuT)}.</div>` : ''}${pemb}${pvBox(h)}`;
    } else {
      el.innerHTML = `<h3>Hasil closing</h3><div class="sum"><div><span>Penjualan</span><b>${rp(h.penjualan)}</b></div><div class="sub"><span>${esc(h.sumber)}</span><span></span></div>
        ${akt ? `<div><span>Sisa bahan dijual</span><b>${rp(h.sisaJual)}</b></div><div class="tot" style="font-size:15px"><span>Total pemasukan</span><span>${rp(h.omzet)}</span></div><div><span>Belanja & biaya event</span><b>− ${rp(h.biayaLain)}</b></div>` : `<div><span>HPP (modal bahan, ${h.cup} ${h.jenis === 'percup' ? 'cup' : 'pax'})</span><b>− ${rp(h.hpp)}</b></div><div><span>Biaya event</span><b>− ${rp(h.biayaLain)}</b></div>`}
        ${h.km ? `<div><span>${h.km.cara === 'reseller' ? 'Fee reseller' : 'Komisi referral'} ${esc(h.km.nama)} (${fQ(h.km.pct)}%)</span><b>− ${rp(h.komisi)}</b></div>` : ''}
        ${num(F.cupHabis) ? `<div class="sub"><span>Cup benar-benar habis</span><span>${num(F.cupHabis)} dari ${fQ(h.cup)} pax${h.cup - num(F.cupHabis) > 0 ? ' · sisa ' + fQ(h.cup - num(F.cupHabis)) : ''}</span></div>` : ''}
        <div class="tot"><span>Laba event</span><span class="${sign(h.laba)}">${rp(h.laba)}</span></div><div class="sub"><span>Persentase laba dari pemasukan</span><span>${pct(h.laba, h.omzet)}</span></div></div>${pemb}${pvBox(h)}`;
    }
  }
  V.calc = calc;
  const setPick = (i, v) => { const nc = F.qris.csv.length; if (i < nc) F.qris.csv[i].pick = v; else F.qris.rows[i - nc].pick = v; };
  V.input = e => {
    const el = e.target;
    if (el.id === 'qtx') {
      F.qris.teks = el.value; dirty = true;
      const old = F.qris.rows || [];
      F.qris.rows = parseNominal(el.value).map((n, i) => ({ n, pick: old[i] && old[i].n === n ? old[i].pick : null }));
      calc(); return;
    }
    if (el.dataset.pick != null) { setPick(+el.dataset.pick, el.value === '' ? null : +el.value); dirty = true; calc(); return; }
    if (el.id === 'semuaDompet') { F.biaya.forEach(b => { b.dompet = el.value; }); dirty = true; return; } // V17
    if (el.id === 'perBaris') { perBaris = el.checked; if (!perBaris) { const v = F.biaya[0].dompet || 'tunai'; F.biaya.forEach(b => { b.dompet = v; }); dirty = true; } const sc = $('#main').scrollTop; draw(); $('#main').scrollTop = sc; return; }
    if (!el.dataset.f) return;
    bindVal(el);
    const f = el.dataset.f;
    if (/^biaya\./.test(f)) biayaTot();
    if (f === 'tunai.cara') { const c = F.tunai.cara === 'cup'; $('#cara-cup').hidden = !c; $('#cara-man').hidden = c; }
    if (f === 'mode' || /^piutang\.\d+\.lunas$/.test(f) || /^biaya\.\d+\.alat$/.test(f)) { const sc = $('#main').scrollTop; if (/lunas$/.test(f)) { const p = F.piutang[+f.split('.')[1]]; if (p.lunas && !p.tglLunas) p.tglLunas = today(); } draw(); $('#main').scrollTop = sc; return; }
    calc();
  };
  async function simpan(final) {
    const h = hitClosing({ ...F, final: false }, ev);
    const rec = clone(F);
    rec.biaya = rec.biaya.filter(b => b.ket || num(b.n));
    rec.sisa = (rec.sisa || []).filter(b => b.ket || num(b.n));
    if (rec.piutang) rec.piutang = rec.piutang.filter(p => p.nama || num(p.cup) || num(p.n));
    if (final) {
      if (h.jenis === 'percup' && h.nAmb) { toast('Masih ada ' + h.nAmb + ' transaksi QRIS yang perlu dipilih (baris kuning).', 1); return; }
      rec.final = true; rec.tglClosing = today(); rec.snapshot = h.ctx;
    }
    rec.biaya.forEach(b => { if (b.alat === 'lagi' && num(b.n)) { if (!b.alatId) b.alatId = uid('AL'); } else delete b.alatId; if (!b.alat) delete b.alat; });
    rec.hasil = { mode: h.mode, omzet: h.omzet, hpp: h.hpp, biaya: h.biaya, laba: h.laba, cup: h.cup, hppResep: h.hppResep, penjualan: h.penjualan, sisaJual: h.sisaJual, ...(num(F.cupHabis) ? { cupHabis: num(F.cupHabis) } : {}), ...(h.komisi ? { komisi: h.komisi } : {}), ...(h.jenis === 'percup' ? { omzetQris: h.omzetQ, omzetTunai: h.omzetT, piutang: h.piutang, piutangBelum: h.piutangBelum, potQris: h.pot, sewa: h.sewa, ...(h.bagi ? { bagiHasil: h.bagi, bagiPct: h.bhPct } : {}), cupQris: h.cupQ, cupTunai: h.cupT, cupPiutang: h.cupP, cupTunaiCampuran: F.tunai.cara === 'cup' ? h.cupTunai : 0 } : { sumber: h.sumber }) };
    const r = await put('closing', rec, !ex);
    if (!r.ok) { saveErr(r, 'Closing'); if (r.code === 'conflict' || r.code === 'exists') { await loadAll(); dirty = false; rerender(); } return; }
    dirty = false;
    if (final) { // V14: status event "Ditutup" dihitung dari closing ini, tidak ditulis ke data event
      const nAlat = await alatDariClosing(rec);
      toast('Closing tersimpan dan event ditutup. Laba event: ' + rp(h.laba) + (nAlat ? ' · ' + nAlat + ' peralatan dicatat di Operation › Peralatan.' : ''));
    } else toast('Draf closing tersimpan.');
    rerender();
  }
  async function alatDariClosing(rec) { // peralatan dadakan "dipakai lagi" → Operation › Peralatan
    const tg = evAkhir(ev), lagi = rec.biaya.filter(b => b.alat === 'lagi' && num(b.n));
    for (const b of lagi) {
      const lama = byId('peralatan', b.alatId), data = { nama: (b.ket || '').trim() || 'Peralatan dari event', harga: String(num(b.n)), dompet: b.dompet || 'tunai', tglBeli: (lama && lama.tglBeli) || tg, dariClosing: ev.id };
      const r = lama ? await put('peralatan', { ...lama, ...data }, false) : await put('peralatan', { id: b.alatId, kategori: 'lain', kondisi: 'baik', catatan: 'Dibeli saat event ' + ev.nama + ' (' + ev.id + ')', servis: [], ...data }, true);
      if (!r.ok) saveErr(r, 'Peralatan');
    }
    const ids = new Set(lagi.map(b => b.alatId));
    for (const a of D.peralatan.filter(a => a.dariClosing === ev.id && !ids.has(a.id))) { const r = await del('peralatan', a); if (!r.ok) saveErr(r, 'Peralatan'); }
    return lagi.length;
  }
  V.act = async (a, b) => {
    const re = () => { dirty = true; const sc = $('#main').scrollTop; draw(); $('#main').scrollTop = sc; };
    if (a === 'addb') { F.biaya.push({ ket: '', n: '', dompet: perBaris ? 'tunai' : ((F.biaya[0] || {}).dompet || 'tunai') }); re(); }
    if (a === 'ambilest') { F.biaya = [...estKeBiaya(ev), ...F.biaya.filter(x => (x.ket || '').trim() || num(x.n))]; re(); toast('Perkiraan biaya dari event ditambahkan. Ubah nominalnya sesuai kenyataan.'); }
    if (a === 'rmb') { F.biaya.splice(+b.dataset.i, 1); re(); }
    if (a === 'adds') { F.sisa.push({ ket: '', n: '', dompet: 'tunai' }); re(); }
    if (a === 'rms') { F.sisa.splice(+b.dataset.i, 1); re(); }
    if (a === 'addp') { F.piutang.push({ nama: '', menuId: '', cup: '', n: '', lunas: false, tglLunas: '', dompet: 'tunai' }); re(); }
    if (a === 'rmp') { F.piutang.splice(+b.dataset.i, 1); re(); }
    if (a === 'csv') {
      const files = await api.pickGopay(); if (!files) return;
      if (!files.length) { toast('Tidak ada file CSV di dalam zip itu.', 1); return; }
      if ((F.qris.rows || []).length && confirm('Kotak nominal manual sudah berisi ' + F.qris.rows.length + ' transaksi. Kosongkan kotak manual supaya transaksi tidak terhitung dua kali?')) { F.qris.teks = ''; F.qris.rows = []; }
      const r = bacaGopay(files, ev, F.qris);
      if (!r.st.fileTrx && !r.st.filePot) { toast('File tidak dikenali sebagai laporan GoPay Merchant. Pilih file zip hasil ekspor, atau “Laporan Transaksi GoPay …csv”.', 1); return; }
      F.qris.csv = r.csv; F.qris.potFile = r.potFile; dirty = true;
      if (!num(F.qris.totalApp)) F.qris.totalApp = String(F.qris.csv.reduce((s, x) => s + x.n, 0) + (F.qris.rows || []).reduce((s, x) => s + x.n, 0));
      draw();
      toast(`Laporan GoPay dibaca: ${r.st.baru} transaksi baru` + (r.st.dobel ? `, ${r.st.dobel} sudah ada (dilewati)` : '') + (r.st.luar ? `, ${r.st.luar} di luar tanggal/jam event` : '') + (r.st.bukanSukses ? `, ${r.st.bukanSukses} tidak sukses (dilewati)` : '') + (r.st.pot ? `, ${r.st.pot} potongan` : '') + '. Tekan “Simpan draf”.');
    }
    if (a === 'csvdel') { if (!sure(b, 'Yakin hapus?')) return; F.qris.csv = []; F.qris.potFile = []; re(); toast('Data laporan GoPay dihapus dari closing ini (belum disimpan).'); }
    if (a === 'draft') simpan(false);
    if (a === 'final') { if (!sure(b, 'Yakin tutup event?')) return; simpan(true); }
    if (a === 'cdel') {
      if (!ex || ex.final) return;
      if (!sure(b, 'Yakin hapus draf closing?')) return;
      const r = await del('closing', ex); if (!r.ok) { saveErr(r, 'Closing'); return; }
      dirty = false; toast('Draf closing dihapus.'); go('#/operation/closing'); return;
    }
    if (a === 'reopen') {
      if (!sure(b, 'Yakin buka kembali?')) return;
      const r = await put('closing', { ...F, final: false }, false);
      if (!r.ok) { saveErr(r, 'Closing'); return; }
      dirty = false; toast('Closing dibuka kembali.'); rerender();
    }
  };
  V.onData = () => { if (!dirty) rerender(); else staleCheck('closing', ex); };
}

// ---------- Finance › HPP & Harga Jual ----------
ROUTES['finance/hpp'] = () => {
  const HJ = {}; // perubahan harga belum disimpan
  draw();
  function draw() {
    const hjN = m => num(HJ[m.id] ?? m.harga) || null;
    $('#view').innerHTML = head('Finance', 'HPP &amp; Harga Jual', 'HPP (Harga Pokok Penjualan) = modal bahan per cup, dihitung dari resep di Operation. Di sini Finance menetapkan harga jual.', '<button class="btn pri" data-a="save" id="saveHJ" disabled>Simpan harga</button>') + `
    <div class="grid">
    ${lst('hpp', { unit: 'menu',
      rows: menuJual(), groups: [{ def: 'semua', opts: [['semua', 'Semua'], ['aktif', 'Aktif', x => x.aktif !== false], ['non', 'Nonaktif', x => x.aktif === false]] }], cari: m => m.nama, ph: 'Cari menu…', sort: ['nama', 1], done: calc,
      cols: [{ k: 'nama', l: 'Menu', v: m => m.nama }, { k: 'hpp', l: 'HPP / cup', r: 1, v: m => { const h = hppMenu(m); return h.ada ? h.hpp : null; }, d0: -1 }, { k: 'hj', l: 'Harga jual (Rp)', w: '170px', v: hjN, d0: -1 }, { k: 'ut', l: 'Untung kotor / cup', r: 1, v: m => hjN(m) ? hjN(m) - hppMenu(m).hpp : null, d0: -1 }, { k: 'pc', l: 'Persentase modal', r: 1, v: m => hjN(m) ? hppMenu(m).hpp / hjN(m) : null }, { k: 'st', l: '' }],
      row: m => `<tr data-row="${esc(m.id)}"><td><a href="#/operation/menu/${esc(m.id)}"><b>${esc(m.nama)}</b></a>${m.aktif === false ? ' <span class="chip dark">Nonaktif</span>' : ''}</td><td class="r" data-c="hpp"></td><td><input data-hj="${esc(m.id)}" inputmode="numeric" value="${fN(HJ[m.id] ?? m.harga)}"></td><td class="r" data-c="ut"></td><td class="r" data-c="pc"></td><td data-c="st"></td></tr>`,
      empty0: '<div class="empty">Belum ada menu. Isi di Operation › Menu &amp; Resep.</div>'
    })}
    <div id="rawan"></div>
    <div class="card flat"><h3>Arti istilah</h3><p class="hint" style="margin:0"><b>HPP</b> = modal bahan per cup (kopi, susu, cup, dll.). <b>Untung kotor</b> = harga jual − HPP, belum dikurangi biaya event (transport, sewa booth). <b>Persentase modal</b> = HPP ÷ harga jual; makin kecil, makin besar ruang untung.</p></div>
    ${D.paket.length ? `<div><h2>Paket booth</h2>${lst('hpp_paket', { unit: 'paket',
      rows: D.paket.filter(p => p.aktif !== false), sort: ['nama', 1],
      cols: [{ k: 'nama', l: 'Paket', v: p => p.nama }, { k: 'pax', l: 'Pax', r: 1, v: p => hitPaket(p).cup, d0: -1 }, { k: 'harga', l: 'Harga paket', r: 1, v: p => hitPaket(p).harga, d0: -1 }, { k: 'modal', l: 'Modal bahan', r: 1, v: p => hitPaket(p).modal, d0: -1 }, { k: 'ut', l: 'Untung kotor', r: 1, v: p => hitPaket(p).untung, d0: -1 }, { k: 'pc', l: 'Persentase modal', r: 1, v: p => { const h = hitPaket(p); return h.harga ? h.modal / h.harga : null; } }],
      row: p => { const h = hitPaket(p); return `<tr class="click" data-go="#/commerce/paket/${esc(p.id)}"><td><b>${esc(p.nama)}</b></td><td class="r">${h.cup}</td><td class="r">${rp(h.harga)}</td><td class="r">${rp(h.modal)}</td><td class="r ${sign(h.untung)}">${rp(h.untung)}</td><td class="r">${pct(h.modal, h.harga)}</td></tr>`; }
    })}<p class="hint">Harga paket diatur di Commerce › Paket Booth.</p></div>` : ''}
    </div>`;
    calc();
  }
  function calc() {
    menuJual().forEach(m => {
      const tr = $(`tr[data-row="${CSS.escape(m.id)}"]`); if (!tr) return;
      const h = hppMenu(m), hj = num(HJ[m.id] ?? m.harga);
      tr.querySelector('[data-c=hpp]').innerHTML = h.ada ? rp(h.hpp) : '—';
      tr.querySelector('[data-c=ut]').innerHTML = hj && h.ada ? `<span class="${sign(hj - h.hpp)}">${rp(hj - h.hpp)}</span>` : '—';
      tr.querySelector('[data-c=pc]').textContent = hj && h.ada ? pct(h.hpp, hj) : '—';
      tr.querySelector('[data-c=st]').innerHTML = HJ[m.id] != null && num(HJ[m.id]) !== num(m.harga) ? '<span class="chip warn">Belum disimpan</span>' : !h.ada ? '<span class="chip warn">Resep kosong</span>' : !h.lengkap ? '<span class="chip warn">Harga bahan kurang</span>' : '';
    });
    const ms = menuAktif().map(m => ({ id: m.id, nama: m.nama, harga: num(HJ[m.id] ?? m.harga) }));
    const w = hargaRawan(ms), el = $('#rawan');
    if (el) el.innerHTML = w.length ? `<div class="box warn"><b>Harga rawan tertukar saat closing QRIS</b> (menu dikenali dari nominal transaksi):<ul>${w.map(x => `<li>${esc(x)}</li>`).join('')}</ul>Saran: bedakan harga, mis. selisih Rp 1.000–3.000, agar nominal tidak bisa berarti dua hal.</div>` : (ms.some(m => m.harga) ? '<div class="box ok">Semua harga menu aktif mudah dikenali dari nominal QRIS.</div>' : '');
    const ch = Object.keys(HJ).filter(id => byId('menu', id) && num(HJ[id]) !== num(byId('menu', id).harga));
    const b = $('#saveHJ'); if (b) { b.disabled = !ch.length; b.textContent = ch.length ? `Simpan harga (${ch.length})` : 'Simpan harga'; }
    dirty = ch.length > 0;
  }
  V.input = e => { const el = e.target; if (el.dataset.hj == null) return; const n = num(el.value); el.value = n ? n.toLocaleString('id-ID') : ''; HJ[el.dataset.hj] = n ? String(n) : ''; calc(); };
  V.act = async a => {
    if (a !== 'save') return;
    let ok = 0;
    for (const id of Object.keys(HJ)) {
      const m = byId('menu', id); if (!m || num(HJ[id]) === num(m.harga)) continue;
      const hj = byId('hargajual', id); // V14: harga jual disimpan di Finance, bukan di data menu
      const r = await put('hargajual', { ...(hj || { id }), harga: HJ[id] }, !hj);
      if (r.ok) { ok++; delete HJ[id]; } else saveErr(r, 'Menu ' + m.nama);
    }
    if (ok) toast(ok + ' harga tersimpan.');
    dirty = false; await loadAll(); draw();
  };
  V.onData = () => { if (!dirty) draw(); };
};

// ---------- Finance › Invoice (modul dari Monza Invoice V1) ----------
ROUTES['finance/invoice'] = (_id, q) => {
  if (_id === 'baru' && !q.open && !q.baru) return vInvoiceBaru(); // V12: pilih dari event / tanpa event
  if (!_id && !q.open && !q.baru) return vInvoiceList();
  $('#view').className = 'full';
  const qs = q.open ? '?open=' + encodeURIComponent(q.open) : q.baru ? '?baru=' + encodeURIComponent(q.baru) : '';
  $('#view').innerHTML = `<div class="bar" style="padding:10px 32px;justify-content:flex-start;gap:16px"><a class="back" href="#/finance/invoice" style="margin:0">← Kembali ke daftar</a><span class="crumb">Finance › Invoice</span><span class="mini">Invoice dari event otomatis terisi dan tertaut ke event-nya.</span></div><iframe class="inv-frame" id="invf" src="invoice.html${qs}" title="Modul Invoice"></iframe>`;
  V.onData = () => { const f = $('#invf'); if (f && f.contentWindow) f.contentWindow.postMessage('mz-data-changed', '*'); };
};
// V12: “+ Invoice baru” → pilih dari event atau tanpa event (form selalu kosong, bukan invoice terakhir yang dibuka)
function vInvoiceBaru() {
  const evs = D.events.filter(ev => ev.status !== 'batal' && !evInvoice(ev)).sort((a, b) => (b.tanggal || '').localeCompare(a.tanggal || ''));
  const paket = evs.filter(e => e.jenis !== 'percup');
  const row = e => `<tr class="click" data-go="#/finance/invoice?baru=${encodeURIComponent(JSON.stringify(evPrefill(e)))}"><td class="num">${fDate(e.tanggal, 1)}</td><td><b>${esc(e.nama)}</b><div class="mini">${esc(e.id)}</div></td><td>${jenisChip(e.jenis)}</td><td>${esc(e.eo || '—')}</td><td class="r">${e.jenis === 'paket' && dasarHarga(e) ? rp(linesTot(dealLines(e))) : '—'}</td></tr>`;
  $('#view').innerHTML = head('Finance › Invoice', 'Invoice baru', 'Pilih asal invoice. Invoice dari event otomatis terisi (paket, tambahan, promo) dan tertaut ke event-nya.', '<a class="btn" href="#/finance/invoice">Kembali ke daftar</a>') + `
  <div class="g2" style="align-items:start">
    <div class="card"><h3>Dari event <span class="chip ok">disarankan</span></h3><p class="hint" style="margin:0 0 10px">Event paket yang belum punya invoice. Klik satu baris.</p>
      ${paket.length ? `<div class="scroll"><table class="tbl"><thead><tr><th>Tanggal</th><th>Acara</th><th>Jenis</th><th>EO / klien</th><th class="r">Nilai deal</th></tr></thead><tbody>${paket.map(row).join('')}</tbody></table></div>` : '<div class="empty">Tidak ada event paket yang belum punya invoice.</div>'}</div>
    <div class="card"><h3>Tanpa event</h3><p class="hint" style="margin:0 0 12px">Untuk tagihan yang tidak terkait event di aplikasi, mis. pesanan kantor, event per cup yang perlu ditagih, atau tagihan lain. Pilih “Jenis invoice” (MZ-WD / MZ-EV) di form.</p>
      <a class="btn pri" href="#/finance/invoice?baru=${encodeURIComponent('{}')}">Buat invoice kosong</a></div>
  </div>`;
  V.onData = rerender;
}
// V8: halaman pertama Invoice = daftar semua invoice
function vInvoiceList() {
  const sisaOf = x => x.batal ? 0 : Math.max(0, invTot(x) - invPaid(x));
  const belum = D.invoices.filter(x => invStatus(x) === 'Belum lunas'), late = D.invoices.filter(invLate);
  const urutSt = x => x.batal ? 4 : invLate(x) ? 1 : invStatus(x) === 'Belum lunas' ? 2 : 3;
  $('#view').innerHTML = head('Finance', 'Invoice', 'Semua tagihan. Klik satu baris untuk membuka invoice-nya. “+ Invoice baru” bisa dari event (otomatis terisi) atau tanpa event (mis. pesanan kantor).', '<a class="btn pri" href="#/finance/invoice/baru">+ Invoice baru</a>') + `
  <div class="g3" style="margin-bottom:14px"><div class="card kpi"><span>Sisa tagihan belum lunas</span><b class="${belum.length ? 'neg' : ''}">${rp(belum.reduce((a, x) => a + sisaOf(x), 0))}</b></div><div class="card kpi"><span>Invoice belum lunas</span><b>${belum.length}</b></div><div class="card kpi"><span>Lewat batas pelunasan</span><b class="${late.length ? 'neg' : ''}">${late.length}</b></div></div>
  ${lst('invoice', { unit: 'invoice',
    rows: D.invoices,
    groups: [{ def: 'semua', opts: [['semua', 'Semua'], ['belum', 'Belum lunas', x => invStatus(x) === 'Belum lunas'], ['lunas', 'Lunas', x => invStatus(x) === 'Lunas'], ['lewat', 'Lewat batas', invLate], ['batal', 'Dibatalkan', x => !!x.batal]] }],
    cari: x => [x.no, x.eo, x.pic, x.acara, x.lokasi].join(' '), ph: 'Cari nomor, EO, acara…',
    sort: ['tgl', -1],
    cols: [
      { k: 'no', l: 'No. invoice', v: x => x.no },
      { k: 'eo', l: 'EO / klien', v: x => x.eo || '' },
      { k: 'acara', l: 'Acara', v: x => x.acara || '' },
      { k: 'tgl', l: 'Tanggal event', v: x => x.tglEv || '', d0: -1 },
      { k: 'tot', l: 'Total tagihan', r: 1, v: x => invTot(x), d0: -1 },
      { k: 'sisa', l: 'Sisa tagihan', r: 1, v: x => x.batal ? null : sisaOf(x), d0: -1 },
      { k: 'st', l: 'Status', v: urutSt }
    ],
    row: x => `<tr class="click" data-go="#/finance/invoice?open=${encodeURIComponent(x.no)}"><td><b>${esc(x.no)}</b></td><td>${esc(x.eo || '—')}</td><td>${esc(x.acara || '—')}<div class="mini">${esc(x.lokasi || '')}</div></td><td>${fDate(x.tglEv, 1)}</td><td class="r">${rp(invTot(x))}</td><td class="r ${sisaOf(x) ? 'neg' : ''}">${x.batal ? '—' : rp(sisaOf(x))}</td><td>${invChip(x)}${(() => { const ev = D.events.find(e => e.invoiceNo === x.no || x.eventId === e.id); return selisihInv(ev, x) ? ' <span class="chip warn" title="Total invoice berbeda dengan nilai deal di event">Beda dgn event</span>' : ''; })()}${invLate(x) ? '' : ''}</td></tr>`,
    empty0: '<div class="empty">Belum ada invoice. Buat dari Commerce › Event (“Buat invoice dari event ini”) atau tekan “+ Invoice baru”.</div>'
  })}`;
  V.onData = rerender;
}
window.addEventListener('message', async e => { // invoice dihapus dari dalam form → kembali ke daftar
  const d = e.data; if (!d || d.t !== 'mz-inv-deleted') return;
  await loadAll(); toast('Invoice ' + (d.no || '') + ' dihapus.'); go('#/finance/invoice');
});
// Isi form invoice otomatis dari event: nama paket + jumlah pax + tambahan + promo (dealLines)
const evPrefill = ev => { const L = dealLines(ev); return { jenis: ev.jenis, eo: ev.eo, pic: ev.pic, telp: ev.telp, acara: ev.nama, tglEv: ev.tanggal, lokasi: ev.lokasi, eventId: ev.id, items: L.length ? L : [{ d: 'Paket coffee booth', q: '1', h: '' }] }; };
window.addEventListener('message', e => {
  const d = e.data; if (!d || d.t !== 'mz-events-req' || !e.source) return;
  const evs = D.events.filter(ev => ev.jenis !== 'percup' && ev.status !== 'batal' && (ev.id === d.eventId || !evInvoice(ev) || (d.no && evInvoice(ev).no === d.no)))
    .sort((a, b) => (b.tanggal || '').localeCompare(a.tanggal || ''))
    .map(ev => ({ id: ev.id, label: (ev.tanggal ? fDate(ev.tanggal) + ' · ' : '') + ev.nama, data: evPrefill(ev) }));
  e.source.postMessage({ t: 'mz-events', events: evs }, '*');
});
window.addEventListener('message', async e => {
  const d = e.data; if (!d || d.t !== 'mz-inv-saved') return;
  await loadAll();
  for (const ev of D.events) {
    let ch = false;
    if (d.eventId && ev.id === d.eventId && ev.invoiceNo !== d.no) { ev.invoiceNo = d.no; ch = true; }
    else if (d.old && d.old !== d.no && ev.invoiceNo === d.old) { ev.invoiceNo = d.no; ch = true; }
    if (ch) { const r = await put('events', clone(ev), false); if (r.ok) toast('Invoice ' + d.no + ' tertaut ke event ' + ev.nama + '.'); else saveErr(r, 'Event'); }
  }
  { const iv = D.invoices.find(x => x.no === d.no); if (iv) await kunciDariInvoice(iv); } // Online V1.2: DP masuk → kunci tanggal DP & dasar komisi referral/duta
  renderSide();
});

// ---------- Kas: dompet, catatan otomatis, saldo ----------
const DOMPET_DEF = [{ id: 'bca', nama: 'Rekening BCA', saldoAwal: '', tglSaldoAwal: '' }, { id: 'gopay', nama: 'Saldo GoPay Merchant', saldoAwal: '', tglSaldoAwal: '' }, { id: 'tunai', nama: 'Kas tunai', saldoAwal: '', tglSaldoAwal: '' }];
const dompetList = () => { const d = (KASDOC.data && KASDOC.data.dompet) || []; return DOMPET_DEF.map(x => ({ ...x, ...(d.find(y => y.id === x.id) || {}) })); };
const PRIBADI = { sumbangan: 'Pribadi – sumbangan', talangan: 'Pribadi – talangan' };
const dompetNama = id => id === 'pribadi' ? 'Dana pribadi pemilik (bukan uang Monza)' : /^pic:/.test(id || '') ? 'Dana ' + (PIC_NAMA[id.slice(4)] || 'PIC') + ' (sudah ditransfer)' : PRIBADI[id] || (dompetList().find(d => d.id === id) || { nama: id || '—' }).nama;
const KAT_KELUAR = { bahan: 'Belanja bahan', pemasaran: 'Pemasaran', operasional: 'Operasional lain', penarikan: 'Penarikan pemilik / bagi hasil' };
const KAT_MASUK = { modal: 'Setoran modal', lain: 'Pemasukan lain' };
const KAT_BIAYA_LUAR = ['Beli aset', 'Perbaikan/servis', 'Pemasaran', 'Operasional lain']; // mengurangi laba bersih
const metodeDompet = m => /qris|gopay/i.test(m || '') ? 'gopay' : /tunai|cash/i.test(m || '') ? 'tunai' : 'bca';
function kasAuto() {
  const out = [], ov = (KASDOC.data && KASDOC.data.override) || {};
  D.invoices.forEach(x => (Array.isArray(x.pays) ? x.pays : []).forEach((p, i) => {
    if (!num(p.n)) return; const key = 'inv:' + x.no + ':' + i;
    out.push({ key, auto: 'Invoice', tgl: p.t || x.tgl || '', jenis: 'masuk', dompet: ov[key] || x.dompet || metodeDompet(x.metode), kategori: 'Pembayaran invoice', n: num(p.n), ket: x.no + ' · ' + (p.k || 'Pembayaran') + (x.eo ? ' · ' + x.eo : ''), link: '#/finance/invoice?open=' + encodeURIComponent(x.no), ubahDompet: true });
  }));
  D.closing.filter(c => c.final).forEach(c => {
    const ev = byId('events', c.eventId); if (!ev) return;
    const h = hitClosing(c, ev), tg = ev.tanggalSelesai && ev.tanggalSelesai > ev.tanggal ? ev.tanggalSelesai : ev.tanggal, link = '#/operation/closing/' + ev.id, nm = ev.nama;
    if (h.jenis === 'percup') {
      if (h.omzetQ) out.push({ key: 'cl:' + c.id + ':q', auto: 'Closing', tgl: tg, jenis: 'masuk', dompet: 'gopay', kategori: 'Penjualan event (QRIS)', n: h.omzetQ, ket: nm, link });
      if (h.omzetT) out.push({ key: 'cl:' + c.id + ':t', auto: 'Closing', tgl: tg, jenis: 'masuk', dompet: 'tunai', kategori: 'Penjualan event (tunai)', n: h.omzetT, ket: nm, link });
      if (h.pot) out.push({ key: 'cl:' + c.id + ':p', auto: 'Closing', tgl: tg, jenis: 'keluar', dompet: 'gopay', kategori: 'Biaya event', n: h.pot, ket: nm + ' · potongan QRIS', link, ev: true });
      if (h.bagi) out.push({ key: 'cl:' + c.id + ':bh', auto: 'Closing', tgl: tg, jenis: 'keluar', dompet: c.sewaDompet || 'bca', kategori: 'Biaya event', n: h.bagi, ket: nm + ' · bagi hasil panitia ' + fQ(h.bhPct) + '%', link, ev: true });
      if (h.sewa) out.push({ key: 'cl:' + c.id + ':s', auto: 'Closing', tgl: tg, jenis: 'keluar', dompet: c.sewaDompet || 'bca', kategori: 'Biaya event', n: h.sewa, ket: nm + ' · sewa booth', link, ev: true });
    }
    (c.biaya || []).forEach((b, i) => { if (num(b.n) && biayaHitung(b) && !/^pic:/.test(b.dompet || '')) out.push({ key: 'cl:' + c.id + ':b' + i, auto: 'Closing', tgl: tg, jenis: 'keluar', dompet: b.dompet || 'tunai', kategori: 'Biaya event', n: num(b.n), ket: nm + ' · ' + (b.ket || 'biaya'), link, ev: true }); });
    if (h.mode === 'aktual') (c.sisa || []).forEach((b, i) => { if (num(b.n)) out.push({ key: 'cl:' + c.id + ':sj' + i, auto: 'Closing', tgl: tg, jenis: 'masuk', dompet: b.dompet || 'tunai', kategori: 'Penjualan sisa bahan', n: num(b.n), ket: nm + ' · ' + (b.ket || 'sisa bahan'), link }); });
    (c.piutang || []).forEach((p, i) => { if (!p.lunas) return; const m = h.ctx[p.menuId], n = num(p.n) || (m ? num(p.cup) * m.harga : 0); if (n) out.push({ key: 'cl:' + c.id + ':pi' + i, auto: 'Closing', tgl: p.tglLunas || tg, jenis: 'masuk', dompet: p.dompet || 'tunai', kategori: 'Pelunasan penjualan', n, ket: nm + ' · dibayar ' + (p.nama || ''), link }); });
  });
  D.events.forEach(e => { // Online V1.1: dana PIC, komisi mitra, bagi laba ke UPS
    const lk = '#/commerce/event/' + e.id, nm = e.nama || e.id;
    Object.entries(e.danaPic || {}).forEach(([k, d]) => {
      if (!d || !num(d.n) || !d.tgl) return;
      out.push({ key: 'ev:' + e.id + ':pic:' + k, auto: 'Event', tgl: d.tgl, jenis: 'keluar', dompet: d.dompet || 'bca', kategori: 'Dana PIC event', n: num(d.n), ket: nm + ' · transfer ke ' + (d.nama || PIC_NAMA[k] || 'PIC'), link: lk });
      const b = d.beres; if (b && b.tgl && numS(b.n)) out.push({ key: 'ev:' + e.id + ':pic:' + k + ':b', auto: 'Event', tgl: b.tgl, jenis: numS(b.n) > 0 ? 'masuk' : 'keluar', dompet: b.dompet || 'bca', kategori: numS(b.n) > 0 ? 'Pengembalian sisa dana PIC' : 'Kekurangan dana PIC', n: Math.abs(numS(b.n)), ket: nm + ' · ' + (d.nama || PIC_NAMA[k] || 'PIC'), link: lk });
    });
    if (e.mitraBayar && e.mitraBayar.tgl && num(e.mitraBayar.n)) out.push({ key: 'ev:' + e.id + ':komisi', auto: 'Event', tgl: e.mitraBayar.tgl, jenis: 'keluar', dompet: e.mitraBayar.dompet || 'bca', kategori: 'Komisi mitra', n: num(e.mitraBayar.n), ket: nm + ' · ' + ((e.mitra && e.mitra.nama) || 'mitra'), link: lk });
    const bb = e.bagiLaba && e.bagiLaba.bayar; if (bb && bb.tgl && numS(bb.n)) out.push({ key: 'ev:' + e.id + ':bagilaba', auto: 'Event', tgl: bb.tgl, jenis: numS(bb.n) > 0 ? 'keluar' : 'masuk', dompet: bb.dompet || 'bca', kategori: numS(bb.n) > 0 ? 'Bagi laba ke UPS' : 'Bagi rugi dari UPS', n: Math.abs(numS(bb.n)), ket: nm, link: lk });
  });
  D.peralatan.forEach(a => {
    const src = a.dompet || 'bca', lk = '#/operation/peralatan/' + a.id;
    if (num(a.harga) && a.tglBeli && src === 'talangan') {
      out.push({ key: 'al:' + a.id, auto: 'Peralatan', tgl: a.tglBeli, jenis: 'keluar', dompet: 'pribadi', nonKas: true, kategori: 'Beli aset', n: num(a.harga), ket: a.nama + ' · dibeli pribadi (talangan)', link: lk });
      if (a.diganti && a.gantiTgl) out.push({ key: 'al:' + a.id + ':g', auto: 'Peralatan', tgl: a.gantiTgl, jenis: 'keluar', dompet: a.gantiDompet || 'bca', kategori: 'Ganti talangan pemilik', n: num(a.harga), ket: a.nama + ' · ganti talangan ke pemilik', link: lk });
    } else if (num(a.harga) && a.tglBeli && src !== 'sumbangan') out.push({ key: 'al:' + a.id, auto: 'Peralatan', tgl: a.tglBeli, jenis: 'keluar', dompet: src, kategori: 'Beli aset', n: num(a.harga), ket: a.nama, link: lk });
    (a.servis || []).forEach((s, i) => { if (num(s.biaya)) out.push({ key: 'al:' + a.id + ':s' + i, auto: 'Peralatan', tgl: s.tgl || '', jenis: 'keluar', dompet: s.dompet || 'tunai', kategori: 'Perbaikan/servis', n: num(s.biaya), ket: a.nama + (s.ket ? ' · ' + s.ket : ''), link: '#/operation/peralatan/' + a.id }); });
  });
  return out;
}
function kasAll() {
  const man = D.kas.map(k => ({ key: 'm:' + k.id, id: k.id, tgl: k.tgl, jenis: k.jenis, dompet: k.dompet, ke: k.ke, kategori: k.jenis === 'pindah' ? 'Pindah dompet' : k.jenis === 'masuk' ? (KAT_MASUK[k.kategori] || 'Pemasukan lain') : (KAT_KELUAR[k.kategori] || 'Operasional lain'), n: num(k.n), ket: k.ket || '' }));
  return [...kasAuto(), ...man].sort((a, b) => String(b.tgl).localeCompare(String(a.tgl)));
}
function saldoDompet(sampai, list) { // saldo per dompet sampai tanggal (inklusif); tanpa batas bila kosong
  const ds = dompetList(), s = {}; ds.forEach(d => s[d.id] = num(d.saldoAwal));
  const mulai = {}; ds.forEach(d => mulai[d.id] = d.tglSaldoAwal || '');
  (list || kasAll()).forEach(e => {
    if (sampai && e.tgl > sampai) return;
    const ok = id => (id in s) && (!mulai[id] || (e.tgl || '') >= mulai[id]);
    if (e.jenis === 'masuk' && ok(e.dompet)) s[e.dompet] = (s[e.dompet] || 0) + e.n;
    else if (e.jenis === 'keluar' && ok(e.dompet)) s[e.dompet] = (s[e.dompet] || 0) - e.n;
    else if (e.jenis === 'pindah') { if (ok(e.dompet)) s[e.dompet] = (s[e.dompet] || 0) - e.n; if (ok(e.ke)) s[e.ke] = (s[e.ke] || 0) + e.n; }
  });
  return s;
}
const talanganBelum = () => D.peralatan.filter(a => a.dompet === 'talangan' && num(a.harga) && !a.diganti);
const hppSet = s => (s.isi || []).reduce((a, r) => { const b = byId('bahan', r.bahanId); return a + (b ? dec(r.qty) * hargaSatuan(b) : 0); }, 0);

// ---------- V11: rentang waktu (Kas, Laba & Laporan) ----------
// Pilihan rentang diingat per perangkat (localStorage), terpisah untuk Kas dan Laporan.
const RG_KEY = 'mz_rentang_v11';
const RG_PRE = [['ini', 'Bulan ini'], ['lalu', 'Bulan lalu'], ['3b', '3 bulan terakhir'], ['thn', 'Tahun ini'], ['semua', 'Semua'], ['bulan', 'Pilih bulan'], ['khusus', 'Rentang khusus']];
const rgMem = () => { try { return JSON.parse(localStorage.getItem(RG_KEY) || '{}') || {}; } catch (e) { return {}; } };
const akhirBln = mon => mon + '-' + pad(new Date(+mon.slice(0, 4), +mon.slice(5, 7), 0).getDate());
const geserBln = (mon, n) => { const d = new Date(+mon.slice(0, 4), +mon.slice(5, 7) - 1 + n, 1); return d.getFullYear() + '-' + pad(d.getMonth() + 1); };
const geserHari = (s, n) => { const [y, m, d] = s.split('-').map(Number); return ymd(new Date(y, m - 1, d + n)); };
const isTgl = s => /^\d{4}-\d{2}-\d{2}$/.test(s || '');
function rentangData() { // tanggal paling awal & paling akhir yang ada di data
  let a = today(), z = today();
  const f = t => { if (!isTgl(t)) return; if (t < a) a = t; if (t > z) z = t; };
  D.events.forEach(e => { if (e.status !== 'batal') f(e.tanggal); }); kasAll().forEach(e => f(e.tgl)); dompetList().forEach(d => f(d.tglSaldoAwal));
  return { a, z };
}
function rentangDari(q, page) {
  const mem = rgMem(), m0 = mem[page] || {}, t = today(), mon = t.slice(0, 7);
  let r = q.r || (q.b ? 'bulan' : '') || m0.r || 'ini';
  if (!RG_PRE.some(x => x[0] === r)) r = 'ini';
  let b = /^\d{4}-\d{2}$/.test(q.b || '') ? q.b : /^\d{4}-\d{2}$/.test(m0.b || '') ? m0.b : mon, a, z;
  if (r === 'ini') { a = mon + '-01'; z = akhirBln(mon); }
  else if (r === 'lalu') { const p = geserBln(mon, -1); a = p + '-01'; z = akhirBln(p); }
  else if (r === '3b') { a = geserBln(mon, -2) + '-01'; z = akhirBln(mon); }
  else if (r === 'thn') { a = t.slice(0, 4) + '-01-01'; z = t.slice(0, 4) + '-12-31'; }
  else if (r === 'semua') { const d = rentangData(); a = d.a.slice(0, 7) + '-01'; z = akhirBln(d.z.slice(0, 7)); }
  else if (r === 'bulan') { a = b + '-01'; z = akhirBln(b); }
  else { a = isTgl(q.a) ? q.a : isTgl(m0.a) ? m0.a : mon + '-01'; z = isTgl(q.z) ? q.z : isTgl(m0.z) ? m0.z : t; if (a > z) [a, z] = [z, a]; }
  mem[page] = { r, b, ...(r === 'khusus' ? { a, z } : { a: m0.a, z: m0.z }) };
  try { localStorage.setItem(RG_KEY, JSON.stringify(mem)); } catch (e) { /* abaikan */ }
  const satu = a.slice(8) === '01' && z === akhirBln(a.slice(0, 7));
  const label = satu ? BLN[+a.slice(5, 7) - 1] + ' ' + a.slice(0, 4) : fDate(a, 1) + ' – ' + fDate(z, 1);
  const mons = []; for (let x = a.slice(0, 7); x <= z.slice(0, 7); x = geserBln(x, 1)) mons.push(x);
  const qs = 'r=' + r + (r === 'bulan' ? '&b=' + b : '') + (r === 'khusus' ? '&a=' + a + '&z=' + z : '');
  return { r, a, z, b, satu, label, mons, qs, hari: Math.round((new Date(z) - new Date(a)) / 864e5) + 1 };
}
const rgBarWeb = (Rg, base) => `<div class="rg rg-w" role="group" aria-label="Rentang waktu">${ddHtml({ aria: 'Rentang waktu', ic: '<em class="dd-i">Rentang</em>', label: (RG_PRE.find(x => x[0] === Rg.r) || RG_PRE[0])[1], opts: RG_PRE.map(([k, l]) => ({ l, on: Rg.r === k, href: `#/${base}?r=${k}${k === 'bulan' ? '&b=' + Rg.b : ''}${k === 'khusus' ? '&a=' + Rg.a + '&z=' + Rg.z : ''}` })) })}
  ${Rg.r === 'bulan' ? `<label class="rgi">Bulan<input type="month" id="rgB" value="${Rg.b}"></label>` : ''}${Rg.r === 'khusus' ? `<label class="rgi">Dari<input type="date" id="rgA" value="${Rg.a}"></label><label class="rgi">Sampai<input type="date" id="rgZ" value="${Rg.z}"></label>` : ''}
  <span class="rgl">${esc(Rg.satu ? Rg.label : Rg.label + ' · ' + Rg.hari + ' hari')}</span></div>`;
const rgBar = (Rg, base) => window.MONZA_WEB ? rgBarWeb(Rg, base) : `<div class="rg" role="group" aria-label="Rentang waktu">${RG_PRE.map(([k, l]) => `<a class="rgc${Rg.r === k ? ' on' : ''}" href="#/${base}?r=${k}${k === 'bulan' ? '&b=' + Rg.b : ''}${k === 'khusus' ? '&a=' + Rg.a + '&z=' + Rg.z : ''}">${l}</a>`).join('')}
  ${Rg.r === 'bulan' ? `<label class="rgi">Bulan<input type="month" id="rgB" value="${Rg.b}"></label>` : ''}${Rg.r === 'khusus' ? `<label class="rgi">Dari<input type="date" id="rgA" value="${Rg.a}"></label><label class="rgi">Sampai<input type="date" id="rgZ" value="${Rg.z}"></label>` : ''}
  <span class="rgl">${esc(Rg.satu ? Rg.label : Rg.label + ' · ' + Rg.hari + ' hari')}</span></div>`;
function rgInput(el, base) {
  if (el.id === 'rgB') { if (el.value) go('#/' + base + '?r=bulan&b=' + el.value); return true; }
  if (el.id === 'rgA' || el.id === 'rgZ') { const a = ($('#rgA') || {}).value, z = ($('#rgZ') || {}).value; if (isTgl(a) && isTgl(z)) go('#/' + base + '?r=khusus&a=' + a + '&z=' + z); return true; }
  return false;
}
function ringkasRentang(a, z, kasL) {
  const evs = D.events.filter(e => e.tanggal >= a && e.tanggal <= z && e.status !== 'batal').sort((x, y) => x.tanggal.localeCompare(y.tanggal));
  const tutup = evs.map(e => ({ e, c: byId('closing', e.id) })).filter(x => x.c && x.c.final && x.c.hasil);
  const belum = evs.filter(e => !(byId('closing', e.id) || {}).final && evState(e) !== 'rencana' && evState(e) !== 'konfirmasi');
  const t = k => tutup.reduce((s, x) => s + (x.c.hasil[k] || 0), 0);
  const kas = (kasL || kasAll()).filter(e => e.tgl >= a && e.tgl <= z);
  const luar = {}; KAT_BIAYA_LUAR.forEach(k => luar[k] = 0);
  kas.forEach(e => { if (e.jenis === 'keluar' && KAT_BIAYA_LUAR.includes(e.kategori)) luar[e.kategori] += e.n; });
  const totalLuar = sumv(luar), labaEvent = t('laba');
  const info = k => kas.filter(e => e.kategori === k).reduce((s, e) => s + e.n, 0);
  return { a, z, evs, tutup, belum, omzet: t('omzet'), hpp: t('hpp'), biaya: t('biaya'), labaEvent, luar, totalLuar, labaBersih: labaEvent - totalLuar, bahan: info('Belanja bahan'), gantiTal: info('Ganti talangan pemilik'), penarikan: info('Penarikan pemilik / bagi hasil'), masukLain: kas.filter(e => e.jenis === 'masuk' && (e.kategori === 'Setoran modal' || e.kategori === 'Pemasukan lain')).reduce((s, e) => s + e.n, 0) };
}
function ringkasBulan(mon) { return ringkasRentang(mon + '-01', akhirBln(mon)); } // dipakai Beranda & ringkasan iPhone

// ---------- V11: grafik (SVG buatan sendiri; tampil sama di aplikasi dan PDF) ----------
const GC = { omzet: '#C9A27A', laba: '#2f6b3a', rugi: '#BF1E1E', masuk: '#2f6b3a', keluar: '#BF1E1E', saldo: '#7A2A1F', bahan: '#7A2A1F', biaya: '#C9A27A', luar: '#E9D3B8', grid: '#EDE3D3', axis: '#D9C9B2', ink: '#3D2A22', mute: '#7A6253' };
const GR_KEY = 'mz_grafik_v11';
const grafikTampil = page => { try { return !(JSON.parse(localStorage.getItem(GR_KEY) || '{}') || {})[page]; } catch (e) { return true; } };
function grafikToggle(page, btn) {
  let m = {}; try { m = JSON.parse(localStorage.getItem(GR_KEY) || '{}') || {}; } catch (e) { /* abaikan */ }
  m[page] = !m[page]; try { localStorage.setItem(GR_KEY, JSON.stringify(m)); } catch (e) { /* abaikan */ }
  const box = $('#grafik'); if (box) box.hidden = !!m[page];
  if (btn) btn.innerHTML = m[page] ? 'Tampilkan grafik' : 'Sembunyikan grafik';
}
const grafikHead = page => `<div class="ghead"><h2>Grafik</h2><span class="sp"></span><button class="btn sm" data-a="grafik">${grafikTampil(page) ? 'Sembunyikan grafik' : 'Tampilkan grafik'}</button></div>`;
const jtS = v => { const a = Math.abs(v), s = v < 0 ? '−' : ''; if (a >= 1e9) return s + (a / 1e9).toFixed(1).replace('.', ',') + ' M'; if (a >= 1e6) return s + (a / 1e6).toFixed(a >= 1e7 ? 0 : 1).replace('.', ',').replace(',0', '') + ' jt'; if (a >= 1e3) return s + Math.round(a / 1e3) + ' rb'; return s + Math.round(a); };
function skala(vals) {
  const mx = Math.max(0, ...vals), mn = Math.min(0, ...vals), raw = (mx - mn) / 4 || 1, p = Math.pow(10, Math.floor(Math.log10(raw))), n = raw / p;
  const step = (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
  let top = Math.ceil(mx / step) * step, bot = Math.floor(mn / step) * step; if (top === bot) top = bot + step;
  const ticks = []; for (let v = bot; v <= top + step / 2; v += step) ticks.push(v);
  return { top, bot, ticks };
}
const tipRow = (c, n, v) => `<div><i style="background:${c}"></i>${esc(n)}<b>${rp(v)}</b></div>`;
// Grafik kolom/garis: o = { labels, tips (judul per kolom), bars: [{n, c, d, cf}], lines: [{n, c, d, area}], h }
function vChart(o) {
  const W = o.w || 700, H = o.h || 240, L = W < 600 ? 50 : 58, R = 14, T = 14, B = 30, pw = W - L - R, ph = H - T - B, n = o.labels.length;
  const bars = o.bars || [], lines = o.lines || [];
  const S = skala([...bars.flatMap(s => s.d), ...lines.flatMap(s => s.d.filter(v => v != null))]);
  const y = v => T + (S.top - v) / (S.top - S.bot) * ph, cw = pw / Math.max(1, n), cx = i => L + cw * i + cw / 2;
  let g = S.ticks.map(v => `<line x1="${L}" x2="${W - R}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" stroke="${v === 0 ? GC.axis : GC.grid}" stroke-width="1"/><text x="${L - 8}" y="${(y(v) + 4).toFixed(1)}" text-anchor="end" font-size="11" fill="${GC.mute}">${jtS(v)}</text>`).join('');
  const every = Math.max(1, Math.ceil(n / (W < 600 ? 10 : 12)));
  g += o.labels.map((l, i) => i % every ? '' : `<text x="${cx(i).toFixed(1)}" y="${H - 9}" text-anchor="middle" font-size="11" fill="${GC.mute}">${esc(l)}</text>`).join('');
  const nb = bars.length, bw = Math.min(26, (cw * 0.72) / Math.max(1, nb)), gap = nb > 1 ? 2 : 0;
  bars.forEach((s, k) => s.d.forEach((v, i) => {
    if (!v) return; const x = cx(i) - (nb * bw + (nb - 1) * gap) / 2 + k * (bw + gap), y1 = y(Math.max(v, 0)), y2 = y(Math.min(v, 0)), h = Math.max(1, y2 - y1), r = Math.min(4, bw / 2, h);
    const c = s.cf ? s.cf(v) : s.c;
    g += v > 0 ? `<path d="M${x.toFixed(1)},${y2.toFixed(1)}V${(y1 + r).toFixed(1)}q0,-${r} ${r},-${r}H${(x + bw - r).toFixed(1)}q${r},0 ${r},${r}V${y2.toFixed(1)}Z" fill="${c}"/>`
      : `<path d="M${x.toFixed(1)},${y1.toFixed(1)}V${(y2 - r).toFixed(1)}q0,${r} ${r},${r}H${(x + bw - r).toFixed(1)}q${r},0 ${r},-${r}V${y1.toFixed(1)}Z" fill="${c}"/>`;
  }));
  lines.forEach(s => {
    const pts = s.d.map((v, i) => v == null ? null : [cx(i), y(v)]).filter(Boolean); if (!pts.length) return;
    const d = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ',' + p[1].toFixed(1)).join('');
    if (s.area && pts.length > 1) g += `<path d="${d}L${pts[pts.length - 1][0].toFixed(1)},${y(Math.max(S.bot, 0)).toFixed(1)}L${pts[0][0].toFixed(1)},${y(Math.max(S.bot, 0)).toFixed(1)}Z" fill="${s.c}" fill-opacity=".09"/>`;
    g += `<path d="${d}" fill="none" stroke="${s.c}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>`;
    if (pts.length <= 40) g += pts.map(p => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="4" fill="${s.c}" stroke="#fff" stroke-width="2"/>`).join('');
  });
  g += o.labels.map((l, i) => { const tip = `<h4>${esc(o.tips ? o.tips[i] : l)}</h4>` + bars.map(s => tipRow(s.cf ? s.cf(s.d[i]) : s.c, s.n, s.d[i])).join('') + lines.map(s => s.d[i] == null ? '' : tipRow(s.c, s.n, s.d[i])).join(''); return `<rect class="hv" fill="transparent" x="${(L + cw * i).toFixed(1)}" y="${T}" width="${cw.toFixed(1)}" height="${ph}" data-tip="${esc(tip)}"/>`; }).join('');
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.aria || '')}">${g}</svg>`;
}
// Grafik batang mendatar: o = { labels, tips, series: [{n, c, d, cf}] }
function hChart(o) {
  const n = o.labels.length, ns = o.series.length, bh = ns > 1 ? 13 : 18, rowH = ns * bh + (ns - 1) * 3 + 14, W = o.w || 700, L = W < 600 ? 118 : 170, R = W < 600 ? 50 : 78, T = 6, H = T + n * rowH + 24, pw = W - L - R;
  const S = skala(o.series.flatMap(s => s.d)), x = v => L + (v - S.bot) / (S.top - S.bot) * pw;
  let g = S.ticks.map(v => `<line x1="${x(v).toFixed(1)}" x2="${x(v).toFixed(1)}" y1="${T}" y2="${H - 22}" stroke="${v === 0 ? GC.axis : GC.grid}"/><text x="${x(v).toFixed(1)}" y="${H - 6}" text-anchor="middle" font-size="11" fill="${GC.mute}">${jtS(v)}</text>`).join('');
  o.labels.forEach((l, i) => {
    const y0 = T + i * rowH + 7, mx = W < 600 ? 18 : 26, lab = l.length > mx ? l.slice(0, mx - 1) + '…' : l;
    g += `<text x="${L - 10}" y="${(y0 + (ns * bh + (ns - 1) * 3) / 2 + 4).toFixed(1)}" text-anchor="end" font-size="11.5" fill="${GC.ink}">${esc(lab)}</text>`;
    o.series.forEach((s, k) => {
      const v = s.d[i] || 0, yb = y0 + k * (bh + 3), x1 = x(Math.min(0, v)), x2 = x(Math.max(0, v)), w = Math.max(v ? 1.5 : 0, x2 - x1), r = Math.min(4, bh / 2, w), c = s.cf ? s.cf(v) : s.c;
      if (w) g += v >= 0 ? `<path d="M${x1.toFixed(1)},${yb}H${(x1 + w - r).toFixed(1)}q${r},0 ${r},${r}V${yb + bh - r}q0,${r} -${r},${r}H${x1.toFixed(1)}Z" fill="${c}"/>` : `<path d="M${x2.toFixed(1)},${yb}H${(x2 - w + r).toFixed(1)}q-${r},0 -${r},${r}V${yb + bh - r}q0,${r} ${r},${r}H${x2.toFixed(1)}Z" fill="${c}"/>`;
      g += `<text x="${(v >= 0 ? x2 + 6 : x(0) + 6).toFixed(1)}" y="${yb + bh / 2 + 4}" text-anchor="start" font-size="11" fill="${GC.mute}">${jtS(v)}</text>`;
    });
    const tip = `<h4>${esc(o.tips ? o.tips[i] : l)}</h4>` + o.series.map(s => tipRow(s.cf ? s.cf(s.d[i]) : s.c, s.n, s.d[i])).join('');
    g += `<rect class="hv" fill="transparent" x="0" y="${T + i * rowH}" width="${W}" height="${rowH}" data-tip="${esc(tip)}"/>`;
  });
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.aria || '')}">${g}</svg>`;
}
const legend = items => `<div class="glg">${items.map(([c, l, ln]) => `<span><i style="background:${c}${ln ? ';height:3px;margin-top:4px' : ''}"></i>${l}</span>`).join('')}</div>`;
// Batang bertumpuk "Ke mana uang pergi" (HTML, juga dipakai di PDF)
function uangPergi(R) {
  const lb = R.labaBersih, segs = [[GC.bahan, 'Modal bahan (resep)', R.hpp], [GC.biaya, 'Belanja & biaya event', R.biaya], [GC.luar, 'Pengeluaran di luar event', R.totalLuar], [GC.laba, 'Laba bersih', Math.max(0, lb)]].filter(s => s[2] > 0);
  const tot = segs.reduce((a, s) => a + s[2], 0);
  if (!R.omzet && !tot) return '<p class="mini" style="margin:0">Belum ada event yang ditutup atau pengeluaran di rentang ini.</p>';
  const p = v => tot ? Math.round(v / tot * 1000) / 10 : 0;
  return `<div class="gstack">${segs.map(s => `<i style="width:${p(s[2])}%;background:${s[0]}" data-tip="${esc(`<h4>${s[1]}</h4>` + tipRow(s[0], R.omzet ? Math.round(s[2] / R.omzet * 100) + '% dari omzet' : 'Nominal', s[2]))}"></i>`).join('')}</div>
    <div class="gsum">${segs.map(s => `<div><span><i style="background:${s[0]}"></i>${s[1]}</span><b>${rp(s[2])}${R.omzet ? ' · ' + Math.round(s[2] / R.omzet * 100) + '%' : ''}</b></div>`).join('')}${lb < 0 ? `<div><span><i style="background:${GC.rugi}"></i>Rugi bersih</span><b class="neg">${rp(lb)}</b></div>` : ''}</div>
    <p class="mini" style="margin:6px 0 0">Dari omzet ${rp(R.omzet)}. Event modal aktual: belanja bahan masuk “Belanja &amp; biaya event”.</p>`;
}
// Tooltip grafik: arahkan kursor ke kolom/bulan → angkanya muncul
(() => {
  let tip = null;
  const pos = e => { const w = tip.offsetWidth, h = tip.offsetHeight; let x = e.clientX + 14, y = e.clientY + 14; if (x + w > innerWidth - 8) x = e.clientX - w - 14; if (y + h > innerHeight - 8) y = e.clientY - h - 14; tip.style.left = x + 'px'; tip.style.top = y + 'px'; };
  document.addEventListener('mouseover', e => { const t = e.target.closest && e.target.closest('[data-tip]'); if (!t) return; if (!tip) { tip = document.createElement('div'); tip.id = 'gtip'; document.body.appendChild(tip); } tip.innerHTML = t.getAttribute('data-tip'); tip.hidden = false; pos(e); });
  document.addEventListener('mousemove', e => { if (tip && !tip.hidden && e.target.closest && e.target.closest('[data-tip]')) pos(e); });
  document.addEventListener('mouseout', e => { const t = e.target.closest && e.target.closest('[data-tip]'); if (tip && t && !(e.relatedTarget && t.contains(e.relatedTarget))) tip.hidden = true; });
  window.addEventListener('hashchange', () => { if (tip) tip.hidden = true; });
})();
// Kelompok waktu untuk grafik Kas: per hari bila rentang ≤ 45 hari, selain itu per bulan
function ember(Rg) {
  if (Rg.hari <= 45) { const out = []; for (let d = Rg.a; d <= Rg.z; d = geserHari(d, 1)) out.push({ a: d, z: d, l: String(+d.slice(8)), t: fDate(d) }); return out; }
  return Rg.mons.map(m => ({ a: m + '-01' < Rg.a ? Rg.a : m + '-01', z: akhirBln(m) > Rg.z ? Rg.z : akhirBln(m), l: BLS[+m.slice(5, 7) - 1] + (Rg.mons.length > 12 || Rg.mons[0].slice(0, 4) !== Rg.mons[Rg.mons.length - 1].slice(0, 4) ? " '" + m.slice(2, 4) : ''), t: BLN[+m.slice(5, 7) - 1] + ' ' + m.slice(0, 4) }));
}

// ---------- Finance › Kas ----------
ROUTES['finance/kas'] = (id, q) => {
  const Rg = rentangDari(q, 'kas'), rq = Rg.qs;
  const ex = id && id !== 'baru' && id !== 'saldo' ? byId('kas', id) : null;
  const mode = id === 'saldo' ? 'saldo' : (id === 'baru' || ex) ? 'form' : '';
  F = mode === 'form' ? (ex ? clone(ex) : { id: '', tgl: today(), jenis: 'keluar', dompet: 'tunai', ke: 'bca', kategori: 'bahan', n: '', ket: '' }) : mode === 'saldo' ? { dompet: clone(dompetList()) } : null;
  draw();
  function draw() {
    const all = kasAll(), s = saldoDompet('', all), ds = dompetList();
    const list = all.filter(e => (e.tgl || '') >= Rg.a && (e.tgl || '') <= Rg.z);
    const sumIn = list.filter(e => e.jenis === 'masuk').reduce((a, e) => a + e.n, 0), sumOut = list.filter(e => e.jenis === 'keluar' && !e.nonKas).reduce((a, e) => a + e.n, 0);
    const sAwal = sumv(saldoDompet(geserHari(Rg.a, -1), all)), sAkhir = sumv(saldoDompet(Rg.z, all));
    const belumSaldo = ds.every(d => !num(d.saldoAwal) && !d.tglSaldoAwal);
    const E = ember(Rg), t = today();
    const saldoS = E.map(b => b.a > t ? null : sumv(saldoDompet(b.z > t ? t : b.z, all)));
    const inS = E.map(b => list.filter(e => e.jenis === 'masuk' && e.tgl >= b.a && e.tgl <= b.z).reduce((a, e) => a + e.n, 0));
    const outS = E.map(b => list.filter(e => e.jenis === 'keluar' && !e.nonKas && e.tgl >= b.a && e.tgl <= b.z).reduce((a, e) => a + e.n, 0));
    const per = Rg.hari <= 45 ? 'per hari' : 'per bulan';
    let side = '';
    if (mode === 'form') side = `<div class="grid"><fieldset><legend>${ex ? 'Ubah catatan kas' : 'Catatan kas baru'}</legend>
      <div class="seg" role="radiogroup" aria-label="Jenis">${[['masuk', 'Uang masuk'], ['keluar', 'Uang keluar'], ['pindah', 'Pindah dompet']].map(([v, l]) => `<label><input type="radio" name="jk" data-f="jenis" value="${v}"${F.jenis === v ? ' checked' : ''}><span>${l}</span></label>`).join('')}</div>
      <div class="f2"><label>Tanggal${inp('tgl', F.tgl, 'type="date"')}</label><label>Nominal (Rp)${inRp('n', F.n)}</label></div>
      <div class="f2"><label>${F.jenis === 'pindah' ? 'Dari dompet' : 'Dompet'}<select data-f="dompet">${ds.map(d => opt(d.id, d.nama, F.dompet === d.id)).join('')}</select></label>
      ${F.jenis === 'pindah' ? `<label>Ke dompet<select data-f="ke">${ds.map(d => opt(d.id, d.nama, F.ke === d.id)).join('')}</select></label>` : `<label>Kategori<select data-f="kategori">${Object.entries(F.jenis === 'masuk' ? KAT_MASUK : KAT_KELUAR).map(([k, v]) => opt(k, v, F.kategori === k)).join('')}</select></label>`}</div>
      <label>Keterangan${inp('ket', F.ket, 'placeholder="mis. belanja susu & cup di toko X, pencairan GoPay"')}</label>
      <p class="hint">${F.jenis === 'pindah' ? 'Pindah dompet bukan biaya (mis. pencairan GoPay ke BCA, setor tunai ke bank).' : F.jenis === 'keluar' ? 'Beli aset & servis dicatat di Operation › Peralatan; belanja & biaya untuk event dicatat di Closing Event – semuanya otomatis muncul di Kas, jangan dicatat lagi di sini. “Belanja bahan” di sini untuk stok di luar event; bersama “Penarikan pemilik” tidak mengurangi laba bersih.' : ''}</p>
    </fieldset><div class="row"><button class="btn pri" data-a="save">Simpan</button><a class="btn" href="#/finance/kas?${rq}">Tutup</a><span class="sp"></span>${ex ? '<button class="btn danger" data-a="del">Hapus</button>' : ''}</div></div>`;
    else if (mode === 'saldo') side = `<div class="grid"><fieldset><legend>Saldo awal dompet</legend><p class="hint" style="margin:0">Isi saldo tiap dompet pada satu tanggal (mis. hari pertama memakai aplikasi). Catatan kas sebelum tanggal itu tidak dihitung lagi.</p>
      ${F.dompet.map((d, i) => `<div class="f2"><label>${esc(d.nama)} (Rp)${inRp('dompet.' + i + '.saldoAwal', d.saldoAwal)}</label><label>Per tanggal${inp('dompet.' + i + '.tglSaldoAwal', d.tglSaldoAwal, 'type="date"')}</label></div>`).join('')}
    </fieldset><div class="row"><button class="btn pri" data-a="saldo">Simpan saldo awal</button><a class="btn" href="#/finance/kas?${rq}">Tutup</a></div></div>`;
    else side = `<div class="card flat"><h3>Yang tercatat otomatis</h3><p class="hint" style="margin:0">Pembayaran invoice, penjualan & biaya event dari closing yang sudah ditutup, serta pembelian/servis peralatan (termasuk alat talangan pemilik: tampil “bukan kas” sampai diganti). Yang dicatat manual di sini: belanja bahan, pemasaran, operasional lain, pindah dompet, penarikan pemilik, setoran modal.</p></div>`;
    $('#view').innerHTML = head('Finance', 'Kas', 'Buku uang masuk dan keluar per dompet. Saldo dihitung otomatis.', `<a class="btn" href="#/finance/kas/saldo?${rq}">Atur saldo awal</a><a class="btn pri" href="#/finance/kas/baru?${rq}">+ Catatan kas</a>`) + `
    ${belumSaldo ? '<div class="box warn" style="margin-bottom:12px">Saldo awal dompet belum diisi, jadi saldo di bawah hanya menghitung catatan yang ada. Tekan “Atur saldo awal”.</div>' : ''}
    <div class="g3" style="margin-bottom:16px">${ds.map(d => `<div class="card kpi"><span>${esc(d.nama)} · saat ini</span><b class="${sign(s[d.id])}">${rp(s[d.id])}</b></div>`).join('')}</div>
    ${rgBar(Rg, 'finance/kas')}
    <div class="g4 rgk"><div class="card kpi"><span>Saldo awal rentang</span><b class="${sign(sAwal)}">${rp(sAwal)}</b><small>per ${fDate(geserHari(Rg.a, -1), 1)}</small></div><div class="card kpi"><span>Masuk</span><b class="pos">+ ${rp(sumIn)}</b></div><div class="card kpi"><span>Keluar</span><b class="neg">− ${rp(sumOut)}</b></div><div class="card kpi"><span>Saldo akhir rentang</span><b class="${sign(sAkhir)}">${rp(sAkhir)}</b><small>per ${fDate(Rg.z, 1)}</small></div></div>
    ${Math.round((sAkhir - sAwal) - (sumIn - sumOut)) ? `<p class="hint" style="margin:-8px 0 12px">Saldo akhir − saldo awal berbeda ${rp(Math.abs((sAkhir - sAwal) - (sumIn - sumOut)))} dari Masuk − Keluar karena sebagian catatan di rentang ini terjadi sebelum tanggal saldo awal dompetnya (lihat “Atur saldo awal”), jadi tidak mengubah saldo.</p>` : ''}
    ${grafikHead('kas')}
    <div id="grafik" class="g2 gwrap"${grafikTampil('kas') ? '' : ' hidden'}>
      <div class="card"><h3>Saldo total</h3><p class="mini" style="margin:0 0 4px">BCA + GoPay + Kas tunai, ${per}${Rg.z > t ? ' · sampai hari ini' : ''}</p>${vChart({ labels: E.map(b => b.l), tips: E.map(b => 'Saldo per ' + fDate(b.z > t ? t : b.z)), lines: [{ n: 'Saldo total', c: GC.saldo, d: saldoS, area: true }], w: 440, h: 230, aria: 'Grafik saldo total' })}</div>
      <div class="card"><h3>Masuk vs keluar</h3>${legend([[GC.masuk, 'Masuk'], [GC.keluar, 'Keluar']])}${vChart({ labels: E.map(b => b.l), tips: E.map(b => b.t), bars: [{ n: 'Masuk', c: GC.masuk, d: inS }, { n: 'Keluar', c: GC.keluar, d: outS }], w: 440, h: 214, aria: 'Grafik uang masuk dan keluar ' + per })}</div>
    </div>
    <div class="split" style="margin-top:16px"><div>
      ${lst('kas', { unit: 'catatan',
        rows: list,
        groups: [{ def: 'semua', opts: [['semua', 'Semua'], ['masuk', 'Masuk', e => e.jenis === 'masuk'], ['keluar', 'Keluar', e => e.jenis === 'keluar'], ['pindah', 'Pindah dompet', e => e.jenis === 'pindah']] },
          { def: 'semua', opts: [['semua', 'Semua dompet'], ...ds.map(d => [d.id, d.nama, e => e.dompet === d.id || (e.jenis === 'pindah' && e.ke === d.id)])] }],
        cari: e => [e.ket, e.kategori, e.auto].join(' '), ph: 'Cari keterangan…', sort: ['tgl', -1],
        cols: [{ k: 'tgl', l: 'Tanggal', v: e => e.tgl || '', d0: -1 }, { k: 'ket', l: 'Keterangan', v: e => e.ket || e.kategori }, { k: 'dompet', l: 'Dompet', v: e => dompetNama(e.dompet) }, { k: 'in', l: 'Masuk', r: 1, v: e => e.jenis === 'masuk' ? e.n : null, d0: -1 }, { k: 'out', l: 'Keluar', r: 1, v: e => e.jenis !== 'masuk' ? e.n : null, d0: -1 }],
        row: e => `<tr${e.id ? ` class="click" data-go="#/finance/kas/${esc(e.id)}?${rq}"` : ''}><td class="num">${fDate(e.tgl, 1)}</td><td>${esc(e.ket || e.kategori)}<div class="mini">${esc(e.kategori)}${e.auto ? ` · <span class="chip">otomatis – ${esc(e.auto)}</span> <a href="${e.link}">buka</a>` : ''}</div></td><td>${e.jenis === 'pindah' ? esc(dompetNama(e.dompet)) + ' → ' + esc(dompetNama(e.ke)) : e.ubahDompet ? `<select data-ov="${esc(e.key)}" style="min-height:32px;padding:3px 6px">${ds.map(d => opt(d.id, d.nama, e.dompet === d.id)).join('')}</select>` : esc(dompetNama(e.dompet))}</td><td class="r pos">${e.jenis === 'masuk' ? rp(e.n) : e.jenis === 'pindah' ? '<span class="mini">pindah</span>' : ''}</td><td class="r neg">${e.nonKas ? `<span class="mini" title="Dibeli dengan uang pribadi pemilik: mengurangi laba, tidak mengurangi saldo dompet">${rp(e.n)} · bukan kas</span>` : e.jenis === 'keluar' ? rp(e.n) : e.jenis === 'pindah' ? rp(e.n) : ''}</td></tr>`,
        empty0: '<div class="empty">Belum ada catatan kas di rentang ini.</div>'
      })}
    </div><div class="sticky">${side}</div></div>`;
  }
  V.input = e => {
    const el = e.target;
    if (rgInput(el, 'finance/kas')) return;
    if (el.dataset.ov) { setOverride(el.dataset.ov, el.value); return; }
    if (!el.dataset.f || !F) return;
    bindVal(el);
    if (el.dataset.f === 'jenis') { if (F.jenis === 'masuk' && !KAT_MASUK[F.kategori]) F.kategori = 'lain'; if (F.jenis === 'keluar' && !KAT_KELUAR[F.kategori]) F.kategori = 'bahan'; draw(); }
  };
  async function setOverride(key, val) {
    const d = clone(KASDOC.data || {}); d.override = { ...(d.override || {}), [key]: val };
    const r = await api.setDoc('kas', d, KASDOC.rev); if (!r.ok) { saveErr(r, 'Pengaturan kas'); await loadAll(); draw(); return; }
    KASDOC = { data: r.rec, rev: r.rec._rev }; toast('Dompet untuk pembayaran ini diubah.'); draw();
  }
  V.act = async (a, b) => {
    if (a === 'grafik') { grafikToggle('kas', b); return; }
    if (a === 'save') {
      if (!num(F.n) || !F.tgl) { toast('Isi tanggal dan nominal.', 1); return; }
      if (F.jenis === 'pindah' && F.dompet === F.ke) { toast('Dompet asal dan tujuan sama.', 1); return; }
      const isNew = !ex; if (isNew) F.id = uid('KS');
      const r = await put('kas', F, isNew);
      if (!r.ok) { saveErr(r, 'Catatan kas'); if (r.code === 'conflict') { await loadAll(); dirty = false; rerender(); } return; }
      dirty = false; toast('Catatan kas tersimpan.'); go('#/finance/kas?' + (F.tgl >= Rg.a && F.tgl <= Rg.z ? rq : 'r=bulan&b=' + F.tgl.slice(0, 7)));
    }
    if (a === 'del') { if (!sure(b, 'Yakin hapus?')) return; const r = await del('kas', ex); if (!r.ok) { saveErr(r, 'Catatan kas'); return; } dirty = false; toast('Catatan kas dihapus.'); go('#/finance/kas?' + rq); }
    if (a === 'saldo') {
      const d = clone(KASDOC.data || {}); d.dompet = F.dompet.map(x => ({ id: x.id, nama: x.nama, saldoAwal: x.saldoAwal || '', tglSaldoAwal: x.tglSaldoAwal || '' }));
      const r = await api.setDoc('kas', d, KASDOC.rev);
      if (!r.ok) { saveErr(r, 'Saldo awal'); await loadAll(); dirty = false; rerender(); return; }
      KASDOC = { data: r.rec, rev: r.rec._rev }; dirty = false; toast('Saldo awal tersimpan.'); go('#/finance/kas?' + rq);
    }
  };
  V.onData = () => { if (!dirty) rerender(); };
};

// ---------- Finance › Laba & Laporan ----------
function lapData(Rg) {
  const kasL = kasAll(), R = ringkasRentang(Rg.a, Rg.z, kasL);
  const tren = Rg.satu ? null : Rg.mons.map(m => { const a = m + '-01' < Rg.a ? Rg.a : m + '-01', z = akhirBln(m) > Rg.z ? Rg.z : akhirBln(m), x = ringkasRentang(a, z, kasL); return { l: BLS[+m.slice(5, 7) - 1] + (Rg.mons[0].slice(0, 4) !== Rg.mons[Rg.mons.length - 1].slice(0, 4) || Rg.mons.length > 12 ? " '" + m.slice(2, 4) : ''), t: BLN[+m.slice(5, 7) - 1] + ' ' + m.slice(0, 4) + (a.slice(8) !== '01' || z !== akhirBln(m) ? ' (' + fDate(a, 1) + ' – ' + fDate(z, 1) + ')' : ''), omzet: x.omzet, labaBersih: x.labaBersih, n: x.tutup.length }; });
  const ev = R.tutup.map(({ e, c }) => ({ nama: e.nama, tgl: e.tanggal, jenis: e.jenis, omzet: c.hasil.omzet, laba: c.hasil.laba })).sort((x, y) => y.laba - x.laba);
  const jen = [['paket', 'Paket (wedding)'], ['percup', 'Per cup']].map(([k, l]) => { const xs = R.tutup.filter(({ e }) => (e.jenis === 'percup' ? 'percup' : 'paket') === k); return { l, n: xs.length, omzet: xs.reduce((a, x) => a + x.c.hasil.omzet, 0), laba: xs.reduce((a, x) => a + x.c.hasil.laba, 0) }; }).filter(x => x.n);
  return { R, tren, ev, jen };
}
const lapCharts = (Rg, L, w2 = 440) => {
  const lc = v => v < 0 ? GC.rugi : GC.laba;
  const tren = L.tren ? `<div class="card gfull"><h3>Tren per bulan</h3>${legend([[GC.omzet, 'Omzet (Pendapatan Kotor)'], [GC.laba, 'Laba bersih', 1]])}${vChart({ labels: L.tren.map(x => x.l), tips: L.tren.map(x => x.t + ' · ' + x.n + ' event ditutup'), bars: [{ n: 'Omzet', c: GC.omzet, d: L.tren.map(x => x.omzet) }], lines: [{ n: 'Laba bersih', c: GC.laba, d: L.tren.map(x => x.labaBersih) }], h: 250, aria: 'Tren omzet dan laba bersih per bulan' })}</div>` : '';
  const ev = `<div class="card"><h3>Laba per event</h3><p class="mini" style="margin:0 0 6px">Urut dari laba terbesar · merah = rugi</p>${L.ev.length ? hChart({ labels: L.ev.map(x => x.nama), tips: L.ev.map(x => x.nama + ' · ' + fDate(x.tgl, 1) + ' · ' + (x.jenis === 'percup' ? 'Per cup' : 'Paket')), series: [{ n: 'Laba event', c: GC.laba, cf: lc, d: L.ev.map(x => x.laba) }], w: w2, aria: 'Laba per event' }) : '<p class="mini">Belum ada event yang ditutup di rentang ini.</p>'}</div>`;
  const jen = `<div class="card"><h3>Paket (wedding) vs Per cup</h3>${legend([[GC.omzet, 'Omzet'], [GC.laba, 'Laba event']])}${L.jen.length ? hChart({ labels: L.jen.map(x => x.l), tips: L.jen.map(x => x.l + ' · ' + x.n + ' event'), series: [{ n: 'Omzet', c: GC.omzet, d: L.jen.map(x => x.omzet) }, { n: 'Laba event', c: GC.laba, cf: lc, d: L.jen.map(x => x.laba) }], w: w2, aria: 'Perbandingan paket dan per cup' }) + `<p class="mini" style="margin:4px 0 0">${L.jen.map(x => x.l + ': ' + x.n + ' event, margin ' + pct(x.laba, x.omzet)).join(' · ')}</p>` : '<p class="mini">Belum ada event yang ditutup di rentang ini.</p>'}</div>`;
  return { tren, ev, jen };
};
// Online V1.1: bagi laba Monza–UPS per event & paket per ukuran cup (laporan)
function blLap(R) { return R.tutup.map(({ e }) => ({ e, b: bagiLabaHit(e) })).filter(x => x.b); }
function blLapCard(R, pdf) {
  const L = blLap(R), t = k => L.reduce((a, x) => a + x.b[k], 0);
  const rows = L.map(({ e, b }) => `<tr${pdf ? '' : ` class="click" data-go="#/commerce/event/${esc(e.id)}"`}><td>${fDate(e.tanggal, 1)}</td><td>${pdf ? esc(e.nama) : '<b>' + esc(e.nama) + '</b>'}<div class="mini">${esc(KONDISI_BL[b.kondisi] || '')}</div></td><td class="r">${rp(b.laba)}</td><td class="r">${rp(b.monza)}</td><td class="r">${rp(b.ups)}</td><td>${b.bayar ? 'Dibagi ' + fDate(b.bayar.tgl, 1) : b.batas ? 'Belum · batas ' + fDate(b.batas, 1) : 'Belum'}</td></tr>`).join('');
  const tbl = `<table class="tbl"><thead><tr><th>Tanggal</th><th>Event</th><th class="r">Laba</th><th class="r">Monza</th><th class="r">UPS</th><th>Status</th></tr></thead><tbody>${rows || '<tr><td colspan="6" class="mini">Belum ada event yang ditutup.</td></tr>'}</tbody>${L.length ? `<tfoot><tr><td colspan="2">Total</td><td class="r">${rp(t('laba'))}</td><td class="r">${rp(t('monza'))}</td><td class="r">${rp(t('ups'))}</td><td></td></tr></tfoot>` : ''}</table>`;
  return pdf ? tbl : `<div class="card"><h3>Bagi laba Monza – UPS</h3><div class="scroll">${tbl}</div><p class="hint">Aturan A (porsi ${fQ(dec(atur().porsiMonza))}% Monza). Kondisi turun lapangan &amp; honor pengganti diatur di masing-masing event. Pembayaran ke UPS tidak mengurangi laba bersih.</p></div>`;
}
function ukuranLapCard(R) {
  const G = {}; R.tutup.filter(({ e }) => e.jenis !== 'percup').forEach(({ e, c }) => { const pk = byId('paket', e.paketId), u = (pk && pk.ukuranCup) || '6,5 oz', g = G[u] || (G[u] = { n: 0, omzet: 0, laba: 0, alt: 0 }); g.n++; g.omzet += c.hasil.omzet; g.laba += c.hasil.laba; if (e.promoAlt) g.alt++; });
  const K = Object.keys(G).sort();
  return `<div class="card"><h3>Paket per ukuran cup</h3>${K.length ? `<table class="tbl"><thead><tr><th>Ukuran</th><th class="r">Event</th><th class="r">Omzet</th><th class="r">Laba</th></tr></thead><tbody>${K.map(u => `<tr><td>${esc(u)}${G[u].alt ? `<div class="mini">${G[u].alt} event memilih bonus cup 4 oz</div>` : ''}</td><td class="r">${G[u].n}</td><td class="r">${rp(G[u].omzet)}</td><td class="r ${sign(G[u].laba)}">${rp(G[u].laba)}</td></tr>`).join('')}</tbody></table>` : '<p class="hint" style="margin:0">Belum ada event paket yang ditutup.</p>'}<p class="hint">Untuk memantau apakah klien pindah dari cup 6,5 oz ke 4 oz. Ukuran diambil dari data paket (Commerce › Paket Booth).</p></div>`;
}
ROUTES['finance/laporan'] = (_id, q) => {
  const Rg = rentangDari(q, 'laporan'), judul = Rg.label;
  const L = lapData(Rg), R = L.R, sz = Rg.z > today() ? today() : Rg.z, s = saldoDompet(sz), ds = dompetList();
  const tagih = D.invoices.filter(x => !x.batal && invTot(x) - invPaid(x) > 0);
  const tal = talanganBelum();
  const piut = D.closing.flatMap(c => (c.piutang || []).filter(p => !p.lunas).map(p => { const e = byId('events', c.eventId) || {}, m = ctxMenus(c)[p.menuId]; return { ket: (p.nama || '?') + ' · ' + (e.nama || ''), n: num(p.n) || (m ? num(p.cup) * m.harga : 0) }; }));
  const margin = R.omzet ? Math.round(R.labaEvent / R.omzet * 100) : 0;
  const C = lapCharts(Rg, L);
  const evTbl = `<table class="tbl"><thead><tr><th>Tanggal</th><th>Event</th><th>Jenis</th><th class="r">Pemasukan</th><th class="r">HPP (resep)</th><th class="r">Biaya / belanja</th><th class="r">Laba</th></tr></thead><tbody>${R.tutup.map(({ e, c }) => `<tr class="click" data-go="#/operation/closing/${esc(e.id)}"><td>${fDate(e.tanggal, 1)}</td><td><b>${esc(e.nama)}</b></td><td>${jenisChip(e.jenis)}</td><td class="r">${rp(c.hasil.omzet)}</td><td class="r">${c.hasil.mode === 'aktual' ? '<span class="mini">modal aktual</span>' : rp(c.hasil.hpp)}</td><td class="r">${rp(c.hasil.biaya)}</td><td class="r ${sign(c.hasil.laba)}"><b>${rp(c.hasil.laba)}</b></td></tr>`).join('') || '<tr><td colspan="7" class="mini">Belum ada event yang ditutup di rentang ini.</td></tr>'}</tbody><tfoot><tr><td colspan="3">Total</td><td class="r">${rp(R.omzet)}</td><td class="r">${rp(R.hpp)}</td><td class="r">${rp(R.biaya)}</td><td class="r">${rp(R.labaEvent)}</td></tr></tfoot></table>`;
  $('#view').innerHTML = head('Finance', 'Laba &amp; Laporan', 'Laba dari event, pengeluaran di luar event, dan laba bersih untuk rentang waktu yang dipilih.', `<button class="btn pri" data-a="pdf">Unduh PDF</button>`) + `
  ${rgBar(Rg, 'finance/laporan')}
  ${R.belum.length ? `<div class="box warn" style="margin-bottom:12px">${R.belum.length} event di rentang ini belum ditutup (${R.belum.map(e => esc(e.nama)).join(', ')}) – labanya belum masuk laporan.</div>` : ''}
  <section class="bento">
    <article class="tile big dark c5 r2 lift">
      <span class="lbl">Laba bersih · ${esc(judul)}</span>
      <span class="val xl ${R.labaBersih < 0 ? 'neg' : ''}">${rp(R.labaBersih)}</span>
      <div class="lines2" style="margin-top:auto"><div><span>Laba dari event</span><b>${rp(R.labaEvent)}</b></div><div><span>Pengeluaran di luar event</span><b>− ${rp(R.totalLuar)}</b></div></div>
    </article>
    <article class="tile c4 lift"><span class="lbl">Omzet (Pendapatan Kotor)</span><span class="val">${rp(R.omzet)}</span><span class="sub">Uang masuk dari ${R.tutup.length} event yang sudah ditutup</span></article>
    <article class="tile c3 lift"><span class="lbl">Margin laba event</span><span class="val ${margin < 0 ? 'neg' : ''}">${R.omzet ? margin + '%' : '—'}</span><div class="meter"><i style="width:${Math.max(0, Math.min(100, margin))}%;background:var(--red)"></i></div><span class="sub">Bagian omzet yang menjadi laba</span></article>
    <article class="tile c7 lift"><span class="lbl">Ke mana uang pergi</span>${uangPergi(R)}</article>
  </section>
  ${grafikHead('laporan')}
  <div id="grafik" class="gwrap"${grafikTampil('laporan') ? '' : ' hidden'}>${C.tren}<div class="g2" style="align-items:start">${C.ev}${C.jen}</div></div>
  <section class="bento" style="margin-top:16px"><article class="tile c12"><h2 style="margin:0">Laba per event</h2><div class="scroll">${evTbl}</div></article></section>
  <div class="g2" style="margin-top:16px;align-items:start">${blLapCard(R)}${ukuranLapCard(R)}</div>
  <div class="g2" style="margin-top:16px;align-items:start">
    <div class="card"><h3>Rincian laba bersih</h3><div class="sum"><div><span>Laba dari event</span><b>${rp(R.labaEvent)}</b></div>${KAT_BIAYA_LUAR.map(k => `<div><span>${k}</span><b>− ${rp(R.luar[k])}</b></div>`).join('')}<div class="tot"><span>Laba bersih</span><span class="${sign(R.labaBersih)}">${rp(R.labaBersih)}</span></div></div>
      <p class="hint">Sebagai informasi (tidak mengurangi laba): belanja bahan ${rp(R.bahan)} – sudah masuk lewat HPP; penarikan pemilik / bagi hasil ${rp(R.penarikan)}; setoran modal & pemasukan lain ${rp(R.masukLain)}; ganti talangan pemilik ${rp(R.gantiTal)}. Alat sumbangan pemilik tidak mengurangi laba. Pembagian laba Monza–UPS ada di tabel Bagi laba (per event).</p></div>
    <div class="grid"><div class="card"><h3>Saldo dompet per ${fDate(sz, 1)}</h3><div class="sum">${ds.map(d => `<div><span>${esc(d.nama)}</span><b class="${sign(s[d.id])}">${rp(s[d.id])}</b></div>`).join('')}<div class="tot"><span>Total</span><span>${rp(sumv(s))}</span></div></div></div>
      ${tal.length ? `<div class="card"><h3>Talangan pemilik belum diganti</h3><div class="sum">${tal.map(a => `<div><span>${esc(a.nama)} · ${fDate(a.tglBeli, 1)}</span><b>${rp(num(a.harga))}</b></div>`).join('')}<div class="tot"><span>Total utang Monza ke pemilik</span><span>${rp(tal.reduce((s, a) => s + num(a.harga), 0))}</span></div></div></div>` : ''}
      <div class="card"><h3>Tagihan & penjualan belum dibayar (saat ini)</h3>${tagih.length || piut.length ? `<div class="sum">${tagih.map(x => `<div><span>${esc(x.no)} · ${esc(x.eo || '')}</span><b>${rp(invTot(x) - invPaid(x))}</b></div>`).join('')}${piut.map(p => `<div><span>${esc(p.ket)}</span><b>${rp(p.n)}</b></div>`).join('')}</div>` : '<p class="hint" style="margin:0">Semua sudah dibayar.</p>'}</div></div>
  </div>`;
  V.input = e => { rgInput(e.target, 'finance/laporan'); };
  V.act = async (a, b) => {
    if (a === 'grafik') { grafikToggle('laporan', b); return; }
    if (a !== 'pdf') return;
    const css = `@page{size:A4;margin:14mm 12mm}body{font-family:Helvetica,Arial,sans-serif;color:#2b1a14;font-size:11px;margin:0}h1{color:#BF1E1E;font-size:20px;margin:0}h2{font-size:13px;margin:16px 0 6px;color:#7A2A1F}h3{font-size:12px;margin:0 0 4px}table{width:100%;border-collapse:collapse}th,td{padding:5px 6px;border-bottom:1px solid #ecdcc4;text-align:left}th{background:#fbf1df;font-size:10px}.r{text-align:right}.tot td{font-weight:bold;border-top:2px solid #2b1a14}.k{display:flex;gap:8px;margin-top:10px}.k div{flex:1;border:1px solid #ecdcc4;border-radius:8px;padding:8px 10px}.k b{display:block;font-size:15px;margin-top:3px}.k .hl{background:#2B1A14;color:#FFF4E1;border-color:#2B1A14}.m,.mini{color:#7a6253;font-size:10px}.neg{color:#BF1E1E}.box{border:1px solid #ecdcc4;border-radius:8px;padding:10px 12px;margin-top:10px;break-inside:avoid}.pb{break-before:page}svg.chart{width:100%;height:auto;display:block}.glg{display:flex;gap:14px;font-size:10px;color:#7a6253;margin:2px 0 4px}.glg i{display:inline-block;width:9px;height:9px;border-radius:2px;margin-right:4px;vertical-align:-1px}.gstack{display:flex;gap:2px;height:20px;border-radius:5px;overflow:hidden;margin:8px 0}.gsum div{display:flex;justify-content:space-between;padding:3px 0;border-bottom:1px solid #f3eadc}.gsum i{display:inline-block;width:9px;height:9px;border-radius:2px;margin-right:6px}`;
    const row = (a, b, cls = '') => `<tr class="${cls}"><td>${a}</td><td class="r">${b}</td></tr>`;
    const box = h => `<div class="box">${h.replace(/^<div class="card[^"]*">/, '').replace(/<\/div>$/, '')}</div>`;
    const C2 = lapCharts(Rg, L, 700), p1chart = C2.tren ? box(C2.tren) : box(C2.ev);
    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>${css}</style></head><body>
      <h1>Laporan Monza Coffee – ${esc(judul)}</h1><div class="m">${fDate(Rg.a)} – ${fDate(Rg.z)} · dibuat ${fDate(today())}</div>
      <div class="k"><div class="hl">Laba bersih<b>${rp(R.labaBersih)}</b></div><div>Omzet (Pendapatan Kotor)<b>${rp(R.omzet)}</b></div><div>Laba dari event<b>${rp(R.labaEvent)}</b></div><div>Margin laba event<b>${R.omzet ? margin + '%' : '—'}</b></div></div>
      ${R.belum.length ? `<p class="m">Belum ditutup (labanya belum masuk): ${R.belum.map(e => esc(e.nama)).join(', ')}.</p>` : ''}
      ${p1chart}
      <div class="box"><h3>Ke mana uang pergi</h3>${uangPergi(R)}</div>
      <div class="pb"></div>
      ${C2.tren ? box(C2.ev) : ''}${box(C2.jen)}
      <h2>Laba per event</h2><table><tr><th>Tanggal</th><th>Event</th><th>Jenis</th><th class="r">Pemasukan</th><th class="r">HPP (resep)</th><th class="r">Biaya / belanja</th><th class="r">Laba</th></tr>${R.tutup.map(({ e, c }) => `<tr><td>${fDate(e.tanggal, 1)}</td><td>${esc(e.nama)}</td><td>${e.jenis === 'percup' ? 'Per cup' : 'Paket'}</td><td class="r">${rp(c.hasil.omzet)}</td><td class="r">${c.hasil.mode === 'aktual' ? 'modal aktual' : rp(c.hasil.hpp)}</td><td class="r">${rp(c.hasil.biaya)}</td><td class="r">${rp(c.hasil.laba)}</td></tr>`).join('') || '<tr><td colspan="7" class="m">Belum ada event yang ditutup.</td></tr>'}<tr class="tot"><td colspan="3">Total</td><td class="r">${rp(R.omzet)}</td><td class="r">${rp(R.hpp)}</td><td class="r">${rp(R.biaya)}</td><td class="r">${rp(R.labaEvent)}</td></tr></table>
      <div class="pb"></div>
      <h2>Laba bersih</h2><table>${row('Laba dari event', rp(R.labaEvent))}${KAT_BIAYA_LUAR.map(k => row(k, '− ' + rp(R.luar[k]))).join('')}${row('Laba bersih', rp(R.labaBersih), 'tot')}</table>
      <p class="m">Informasi: belanja bahan ${rp(R.bahan)} (sudah lewat HPP); penarikan pemilik / bagi hasil ${rp(R.penarikan)}; setoran modal & pemasukan lain ${rp(R.masukLain)}.</p>
      <h2>Bagi laba Monza – UPS</h2>${blLapCard(R, 1)}
      <h2>Saldo dompet per ${fDate(sz)}</h2><table>${ds.map(d => row(esc(d.nama), rp(s[d.id]))).join('')}${row('Total', rp(sumv(s)), 'tot')}</table>
      ${tal.length ? `<h2>Talangan pemilik belum diganti</h2><table>${tal.map(a => row(esc(a.nama) + ' · ' + fDate(a.tglBeli), rp(num(a.harga)))).join('')}${row('Total', rp(tal.reduce((s, a) => s + num(a.harga), 0)), 'tot')}</table>` : ''}
      <h2>Tagihan & penjualan belum dibayar</h2><table>${tagih.map(x => row(esc(x.no) + ' · ' + esc(x.eo || '') + ' · ' + esc(x.acara || ''), rp(invTot(x) - invPaid(x)))).join('')}${piut.map(p => row(esc(p.ket), rp(p.n))).join('')}${tagih.length || piut.length ? '' : row('Tidak ada', '')}</table>
    </body></html>`;
    const ok = await api.savePdf(html, (Rg.satu ? `Laporan Monza ${Rg.a.slice(0, 7)}` : `Laporan Monza ${Rg.a} sd ${Rg.z}`) + '.pdf');
    if (ok) toast(window.MONZA_WEB ? 'Pilih “Simpan sebagai PDF” di jendela cetak untuk menyimpan laporan.' : 'Laporan PDF tersimpan.');
  };
  V.onData = rerender;
};

// ---------- Operation › Set Kemasan ----------
ROUTES['operation/setkemasan'] = id => {
  const ex = id && id !== 'baru' ? byId('setkemasan', id) : null;
  const editing = id === 'baru' || !!ex;
  const dp = id === 'baru' && dupAmbil('setkemasan');
  F = editing ? (ex ? clone(ex) : dp || { id: '', nama: '', isi: [{ bahanId: '', qty: '1' }], catatan: '' }) : null;
  if (F && (!F.isi || !F.isi.length)) F.isi = [{ bahanId: '', qty: '1' }];
  const dipakai = s => D.menu.filter(m => (m.resep || []).some(r => r.setId === s.id));
  draw();
  if (dp) { dirty = true; toast('Salinan set dibuat. Ganti namanya, lalu Simpan set.'); }
  function draw() {
    const kem = [...D.bahan].sort((a, b) => (b.kategori === 'kemasan') - (a.kategori === 'kemasan') || a.nama.localeCompare(b.nama));
    $('#view').innerHTML = head('Operation', 'Set Kemasan', 'Kumpulan kemasan yang selalu dipakai bersama (mis. “Set Dingin” = cup plastik + tutup + sedotan + stiker). Cukup ditambahkan sekali ke resep; harganya dihitung dari harga tiap barang di Bahan.', '<a class="btn pri" href="#/operation/setkemasan/baru">+ Set baru</a>') + `
    <div class="split"><div>${lst('setkemasan', { unit: 'set kemasan',
      rows: D.setkemasan, cari: st => st.nama + ' ' + (st.isi || []).map(r => (byId('bahan', r.bahanId) || {}).nama || '').join(' '), ph: 'Cari set…', sort: ['nama', 1],
      cols: [{ k: 'nama', l: 'Set', v: st => st.nama }, { k: 'isi', l: 'Isi' }, { k: 'harga', l: 'Harga per set', r: 1, v: st => hppSet(st), d0: -1 }, { k: 'pakai', l: 'Dipakai', r: 1, v: st => dipakai(st).length, d0: -1 }],
      row: st => `<tr class="click" data-go="#/operation/setkemasan/${esc(st.id)}"><td><b>${esc(st.nama)}</b></td><td class="mini">${(st.isi || []).map(r => { const b = byId('bahan', r.bahanId); return b ? fQ(dec(r.qty)) + '× ' + esc(b.nama) : ''; }).filter(Boolean).join(', ')}</td><td class="r">${rp(hppSet(st))}</td><td class="r">${dipakai(st).length} menu</td></tr>`,
      empty0: '<div class="empty">Belum ada set. Isi dulu kemasan satuan di Bahan (kategori Kemasan &amp; pelengkap), lalu buat set di sini.</div>'
    })}</div>
    <div class="sticky">${editing ? `<div class="grid"><fieldset><legend>${ex ? 'Ubah set' : 'Set baru'}</legend>
      <label>Nama set${inp('nama', F.nama, 'placeholder="mis. Set Dingin, Set Panas"')}</label>
      <div class="lines">${F.isi.map((r, i) => `<div class="ln" style="grid-template-columns:minmax(0,1fr) 90px 40px"><label>Barang<select data-f="isi.${i}.bahanId"><option value="">— pilih —</option>${kem.map(b => opt(b.id, b.nama + ' (' + b.satuan + ')', r.bahanId === b.id)).join('')}</select></label><label>Jumlah${inp('isi.' + i + '.qty', r.qty, 'inputmode="decimal"')}</label><button class="btn x" data-a="rm" data-i="${i}" aria-label="Hapus">×</button></div>`).join('')}</div>
      <div class="row"><button class="btn" data-a="add">+ Tambah barang</button></div>
      <div class="box info" id="hs"></div>
    </fieldset><div class="row"><button class="btn pri" data-a="save">Simpan set</button><a class="btn" href="#/operation/setkemasan">Tutup</a>${ex ? '<button class="btn" data-a="dup">Duplikat</button>' : ''}<span class="sp"></span>${ex ? '<button class="btn danger" data-a="del">Hapus</button>' : ''}</div>
    ${ex && dipakai(ex).length ? `<p class="hint">Dipakai di: ${dipakai(ex).map(m => esc(m.nama)).join(', ')}.</p>` : ''}</div>` : '<div class="card flat"><h3>Cara pakai</h3><p class="hint" style="margin:0">Setelah set dibuat, di Menu &amp; Resep pilih set ini sebagai satu baris resep dengan jumlah 1. Bila harga cup naik, ubah di Bahan – harga set dan HPP menu ikut berubah.</p></div>'}</div></div>`;
    calc();
  }
  function calc() { const el = $('#hs'); if (el && F) el.innerHTML = `Harga per set: <b>${rp(hppSet(F))}</b>`; }
  V.calc = calc;
  V.act = async (a, b) => {
    if (a === 'dup') { dupMulai('setkemasan', '#/operation/setkemasan/baru'); return; }
    if (a === 'add') { F.isi.push({ bahanId: '', qty: '1' }); dirty = true; draw(); }
    if (a === 'rm') { F.isi.splice(+b.dataset.i, 1); if (!F.isi.length) F.isi.push({ bahanId: '', qty: '1' }); dirty = true; draw(); }
    if (a === 'save') {
      if (!F.nama.trim()) { toast('Isi nama set dulu.', 1); return; }
      const isNew = !ex; if (isNew) F.id = uid('SK');
      const r = await put('setkemasan', { ...F, isi: F.isi.filter(x => x.bahanId) }, isNew);
      if (!r.ok) { saveErr(r, 'Set'); if (r.code === 'conflict') { await loadAll(); dirty = false; rerender(); } return; }
      dirty = false; toast('Set tersimpan.'); go('#/operation/setkemasan');
    }
    if (a === 'del') {
      if (dipakai(ex).length) { toast('Set dipakai di resep ' + dipakai(ex).map(m => m.nama).join(', ') + '. Hapus dari resep dulu.', 1); return; }
      if (!sure(b, 'Yakin hapus?')) return; const r = await del('setkemasan', ex); if (!r.ok) { saveErr(r, 'Set'); return; }
      dirty = false; toast('Set dihapus.'); go('#/operation/setkemasan');
    }
  };
  V.onData = () => { if (!dirty) rerender(); };
};

// ---------- Operation › Peralatan ----------
const KAT_ALAT = { mesin: 'Mesin & alat kopi', booth: 'Perlengkapan booth', dekorasi: 'Dekorasi', lain: 'Lainnya' };
const KONDISI = { baik: 'Baik', servis: 'Perlu servis', rusak: 'Rusak', keluar: 'Dijual / hilang' };
ROUTES['operation/peralatan'] = id => {
  const ex = id && id !== 'baru' ? byId('peralatan', id) : null;
  const editing = id === 'baru' || !!ex;
  F = editing ? (ex ? clone(ex) : { id: '', nama: '', kategori: 'booth', tglBeli: today(), harga: '', dompet: 'bca', kondisi: 'baik', catatan: '', servis: [] }) : null;
  if (F) F.servis = F.servis || [];
  const bayarTxt = a => {
    if (!(num(a.harga) && a.tglBeli)) return '<span class="mini">— (tidak tercatat di Kas)</span>';
    if (a.dompet === 'sumbangan') return 'Pribadi – sumbangan';
    if (a.dompet === 'talangan') return 'Pribadi – talangan<div>' + (a.diganti ? `<span class="chip ok">Diganti ${fDate(a.gantiTgl, 1)}</span>` : '<span class="chip warn">Belum diganti</span>') + '</div>';
    return esc(dompetNama(a.dompet || 'bca'));
  };
  draw();
  function draw() {
    const arr = [...D.peralatan].sort((a, b) => (a.kategori || '').localeCompare(b.kategori || '') || a.nama.localeCompare(b.nama));
    const aktif = arr.filter(a => a.kondisi !== 'keluar'), total = aktif.reduce((s, a) => s + num(a.harga), 0);
    const tal = talanganBelum(), totTal = tal.reduce((s, a) => s + num(a.harga), 0);
    const ds = dompetList();
    $('#view').innerHTML = head('Operation', 'Peralatan', 'Daftar aset: barang yang dipakai berkali-kali. Harga beli dan biaya servis otomatis tercatat di Finance › Kas.', '<a class="btn pri" href="#/operation/peralatan/baru">+ Peralatan baru</a>') + `
    ${tal.length ? `<div class="box warn" style="margin-bottom:12px"><b>Talangan pemilik belum diganti: ${rp(totTal)}</b> (${tal.length} alat: ${tal.map(a => esc(a.nama)).join(', ')}). Saat Monza membayar, buka alatnya lalu tekan “Sudah diganti”.</div>` : ''}
    <div class="split"><div>${lst('peralatan', { unit: 'peralatan',
      rows: arr,
      groups: [{ def: 'semua', opts: [['semua', 'Semua'], ['baik', 'Baik', a => a.kondisi === 'baik'], ['servis', 'Perlu servis', a => a.kondisi === 'servis'], ['rusak', 'Rusak', a => a.kondisi === 'rusak'], ['keluar', 'Dijual / hilang', a => a.kondisi === 'keluar']] },
        { def: 'semua', opts: [['semua', 'Semua cara bayar'], ['talangan', 'Talangan belum diganti', a => tal.includes(a)]] }],
      cari: a => [a.nama, KAT_ALAT[a.kategori], a.catatan].join(' '), ph: 'Cari peralatan…', sort: ['tgl', -1],
      cols: [{ k: 'nama', l: 'Peralatan', v: a => a.nama }, { k: 'tgl', l: 'Tgl beli', v: a => a.tglBeli || '', d0: -1 }, { k: 'harga', l: 'Harga beli', r: 1, v: a => num(a.harga) || null, d0: -1 }, { k: 'bayar', l: 'Dibayar dari', v: a => a.dompet || '' }, { k: 'kond', l: 'Kondisi', v: a => ({ baik: 1, servis: 2, rusak: 3, keluar: 4 })[a.kondisi] || 5 }],
      row: a => `<tr class="click" data-go="#/operation/peralatan/${esc(a.id)}"><td><b>${esc(a.nama)}</b><div class="mini">${KAT_ALAT[a.kategori] || ''}${(a.servis || []).length ? ' · ' + a.servis.length + '× servis' : ''}</div></td><td>${fDate(a.tglBeli, 1)}</td><td class="r">${num(a.harga) ? rp(num(a.harga)) : '—'}</td><td>${bayarTxt(a)}</td><td>${a.kondisi === 'baik' ? '<span class="chip ok">Baik</span>' : a.kondisi === 'servis' ? '<span class="chip warn">Perlu servis</span>' : a.kondisi === 'rusak' ? '<span class="chip bad">Rusak</span>' : '<span class="chip dark">Dijual / hilang</span>'}</td></tr>`,
      foot: rows => `<tfoot><tr><td colspan="2">Total nilai beli (tanpa yang dijual/hilang)</td><td class="r">${rp(rows.filter(a => a.kondisi !== 'keluar').reduce((t, a) => t + num(a.harga), 0))}</td><td colspan="2"></td></tr></tfoot>`,
      empty0: '<div class="empty">Belum ada peralatan. Tambahkan mesin kopi, grinder, dispenser galon, meja, dekorasi booth, dst.</div>'
    })}</div>
    <div class="sticky">${editing ? `<div class="grid"><fieldset><legend>${ex ? 'Ubah peralatan' : 'Peralatan baru'}</legend>
      ${F.dariClosing ? `<div class="box info">Dicatat otomatis dari closing event <a href="#/operation/closing/${esc(F.dariClosing)}">${esc(F.dariClosing)}</a> (peralatan dadakan “dipakai lagi”). Nama, harga, dan dompet mengikuti closing; ubah di sana bila perlu.</div>` : ''}
      <label>Nama${inp('nama', F.nama, 'placeholder="mis. Dispenser galon, Meja lipat 120 cm"')}</label>
      <div class="f2"><label>Kategori<select data-f="kategori">${Object.entries(KAT_ALAT).map(([k, v]) => opt(k, v, F.kategori === k)).join('')}</select></label><label>Kondisi<select data-f="kondisi">${Object.entries(KONDISI).map(([k, v]) => opt(k, v, F.kondisi === k)).join('')}</select></label></div>
      <div class="f3"><label>Tanggal beli${inp('tglBeli', F.tglBeli, 'type="date"')}</label><label>Harga beli (Rp)${inRp('harga', F.harga)}</label><label>Dibayar dari<select data-f="dompet"><optgroup label="Uang Monza">${ds.map(d => opt(d.id, d.nama, (F.dompet || 'bca') === d.id)).join('')}</optgroup><optgroup label="Uang pribadi pemilik">${Object.entries(PRIBADI).map(([k, v]) => opt(k, v, F.dompet === k)).join('')}</optgroup></select></label></div>
      <p class="hint">${F.dompet === 'sumbangan' ? 'Sumbangan: alat tercatat, tidak ada uang keluar dari Kas, dan <b>tidak mengurangi laba</b>.' : F.dompet === 'talangan' ? 'Talangan: alat dibeli dengan uang pribadi dan akan diganti Monza. Harganya <b>mengurangi laba</b> bulan pembelian; uang baru keluar dari Kas saat ditandai “Sudah diganti”.' : 'Barang lama yang dibeli sebelum memakai aplikasi: isi harga tapi kosongkan tanggal beli agar tidak tercatat sebagai uang keluar.'}</p>
      <label>Catatan${inp('catatan', F.catatan, 'placeholder="mis. merek, nomor seri, garansi"')}</label>
    </fieldset>
    ${F.dompet === 'talangan' ? `<fieldset><legend>Penggantian ke pemilik</legend>${F.diganti ? `<div class="f2"><label>Tanggal diganti${inp('gantiTgl', F.gantiTgl, 'type="date"')}</label><label>Dibayar dari<select data-f="gantiDompet">${ds.map(d => opt(d.id, d.nama, (F.gantiDompet || 'bca') === d.id)).join('')}</select></label></div><div class="row"><span class="chip ok">Sudah diganti</span><span class="sp"></span><button class="btn sm ghost" data-a="unganti">Batalkan “sudah diganti”</button></div>` : `<div class="row"><span class="chip warn">Belum diganti</span><span class="mini">${num(F.harga) ? rp(num(F.harga)) : ''}</span><span class="sp"></span><button class="btn" data-a="ganti">Sudah diganti</button></div>`}</fieldset>` : ''}
    <fieldset><legend>Riwayat servis</legend>
      <div class="lines">${F.servis.map((s, i) => `<div class="ln" style="grid-template-columns:130px minmax(0,1fr) 120px 40px"><label>Tanggal${inp('servis.' + i + '.tgl', s.tgl, 'type="date"')}</label><label>Keterangan${inp('servis.' + i + '.ket', s.ket)}</label><label>Biaya (Rp)${inRp('servis.' + i + '.biaya', s.biaya)}</label><button class="btn x" data-a="rms" data-i="${i}" aria-label="Hapus">×</button></div><label style="margin-top:-4px">Dibayar dari<select data-f="servis.${i}.dompet">${ds.map(d => opt(d.id, d.nama, (s.dompet || 'tunai') === d.id)).join('')}</select></label>`).join('') || '<p class="hint" style="margin:0">Belum ada servis.</p>'}</div>
      <div class="row"><button class="btn" data-a="adds">+ Tambah servis</button></div>
    </fieldset>
    <div class="row"><button class="btn pri" data-a="save">Simpan</button><a class="btn" href="#/operation/peralatan">Tutup</a><span class="sp"></span>${ex ? '<button class="btn danger" data-a="del">Hapus</button>' : ''}</div></div>`
      : '<div class="card flat"><h3>Kenapa dicatat?</h3><p class="hint" style="margin:0">Supaya tahu aset apa saja yang dimiliki, kondisinya, dan kapan diservis. Harga beli dari uang Monza dicatat sebagai pengeluaran saat dibeli (tidak dibagi ke tiap event) dan mengurangi laba bersih bulan itu. Alat dari uang pribadi: pilih “Pribadi – sumbangan” (tidak mengurangi laba) atau “Pribadi – talangan” (diganti Monza nanti).</p></div>'}</div></div>`;
  }
  V.input = e => { const el = e.target; if (!el.dataset.f || !F) return; bindVal(el); if (el.dataset.f === 'dompet') { const s = $('#main').scrollTop; draw(); $('#main').scrollTop = s; } };
  V.act = async (a, b) => {
    if (a === 'ganti') { F.diganti = true; F.gantiTgl = F.gantiTgl || today(); F.gantiDompet = F.gantiDompet || 'bca'; dirty = true; draw(); toast('Isi tanggal dan dompet pembayarnya, lalu tekan Simpan.'); }
    if (a === 'unganti') { F.diganti = false; dirty = true; draw(); }
    if (a === 'adds') { F.servis.push({ tgl: today(), ket: '', biaya: '', dompet: 'tunai' }); dirty = true; draw(); }
    if (a === 'rms') { F.servis.splice(+b.dataset.i, 1); dirty = true; draw(); }
    if (a === 'save') {
      if (!F.nama.trim()) { toast('Isi nama peralatan dulu.', 1); return; }
      if (F.dompet === 'talangan' && F.diganti && !F.gantiTgl) { toast('Isi tanggal diganti.', 1); return; }
      const isNew = !ex; if (isNew) F.id = uid('AL');
      const rec = { ...F, servis: F.servis.filter(s => s.ket || num(s.biaya)) };
      if (rec.dompet !== 'talangan') { delete rec.diganti; delete rec.gantiTgl; delete rec.gantiDompet; }
      else if (!rec.diganti) { delete rec.gantiTgl; delete rec.gantiDompet; }
      const r = await put('peralatan', rec, isNew);
      if (!r.ok) { saveErr(r, 'Peralatan'); if (r.code === 'conflict') { await loadAll(); dirty = false; rerender(); } return; }
      dirty = false; toast('Peralatan tersimpan.'); go('#/operation/peralatan');
    }
    if (a === 'del') { if (!sure(b, 'Yakin hapus?')) return; const r = await del('peralatan', ex); if (!r.ok) { saveErr(r, 'Peralatan'); return; } dirty = false; toast('Peralatan dihapus. Catatan uang keluarnya ikut hilang dari Kas.'); go('#/operation/peralatan'); }
  };
  V.onData = () => { if (!dirty) rerender(); };
};

// ================= V4: Klien/EO, Promo, Penawaran Harga, Ringkasan iPhone =================
const normNm = s => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim();
const JENIS_KL = { eo: 'EO / Wedding organizer', klien: 'Klien langsung', penyelenggara: 'Penyelenggara event' };
const klienByNama = nm => normNm(nm) ? D.klien.find(k => normNm(k.nama) === normNm(nm)) || null : null;
const evKlienId = e => (e.klienId && byId('klien', e.klienId) ? e.klienId : (klienByNama(e.eo) || {}).id) || '';
function klienData(k) {
  const evs = D.events.filter(e => evKlienId(e) === k.id).sort((a, b) => String(b.tanggal).localeCompare(String(a.tanggal)));
  const invs = []; const add = x => { if (x && !invs.includes(x)) invs.push(x); };
  evs.forEach(e => add(evInvoice(e))); D.invoices.forEach(x => { if (normNm(x.eo) === normNm(k.nama)) add(x); });
  const pns = D.penawaran.filter(p => p.klienId === k.id || (!p.klienId && normNm(p.eo) === normNm(k.nama))).sort((a, b) => String(b.tgl).localeCompare(String(a.tgl)));
  const aktif = invs.filter(x => !x.batal);
  return { evs, invs, pns, tagihan: aktif.reduce((s, x) => s + invTot(x), 0), dibayar: invs.reduce((s, x) => s + invPaid(x), 0), sisa: aktif.reduce((s, x) => s + Math.max(0, invTot(x) - invPaid(x)), 0) };
}
const klienSel = val => `<select data-f="klienId"><option value="">— pilih dari daftar Klien/EO —</option>${[...D.klien].sort((a, b) => a.nama.localeCompare(b.nama)).map(k => opt(k.id, k.nama + (k.pic ? ' · ' + k.pic : ''), val === k.id)).join('')}</select>`;
function isiDariKlien(T) { const k = byId('klien', T.klienId); if (!k) return; T.eo = k.nama; T.pic = k.pic || T.pic || ''; T.telp = k.telp || T.telp || ''; }
async function klienBaruDari(T) { // simpan EO yang diketik sebagai klien baru, lalu tautkan
  const nm = String(T.eo || '').trim(); if (!nm) { toast('Isi nama EO / klien dulu.', 1); return false; }
  const ada = klienByNama(nm); if (ada) { T.klienId = ada.id; return true; }
  const r = await put('klien', { id: uid('KL'), nama: nm, jenis: 'eo', pic: T.pic || '', telp: T.telp || '', email: '', ig: '', alamat: '', catatan: '' }, true);
  if (!r.ok) { saveErr(r, 'Klien'); return false; }
  T.klienId = r.rec.id; toast('“' + nm + '” disimpan ke daftar Klien/EO.'); return true;
}

// ---- Promo ----
const BENTUK = { cup: 'Gratis pax', rp: 'Potongan rupiah', persen: 'Potongan persen', bonus: 'Bonus barang / layanan' }; // Online V1.1: bonus (mis. stiker custom, showcase mitra)
const UKURAN_CUP = ['6,5 oz', '4 oz'];
const is4oz = m => /4\s*oz/i.test(((m && m.ukuran) || '') + ' ' + ((m && m.nama) || ''));
const promoTxt = pr => pr.bentuk === 'bonus' ? 'bonus ' + (pr.isiBonus || pr.nama) : pr.bentuk === 'cup' ? 'gratis ' + num(pr.nilai) + ' pax' + (num(pr.alt4oz) ? ' (non-wedding boleh ' + num(pr.alt4oz) + ' cup 4 oz)' : '') : pr.bentuk === 'persen' ? 'potongan ' + fQ(dec(pr.nilai)) + '%' : 'potongan ' + rp(num(pr.nilai));
function promoNilai(pr, harga, pk) { // nilai promo dalam rupiah (untuk memilih yang terbesar)
  if (!pr) return { rp: 0, cup: 0, pot: 0, perCup: 0 };
  if (pr.bentuk === 'bonus') return { rp: 0, cup: 0, pot: 0, perCup: 0, biaya: num(pr.nilai) };
  if (pr.bentuk === 'cup') { const h = pk ? hitPaket(pk) : null, per = h && h.cup && h.harga ? h.harga / h.cup : 0, c = num(pr.nilai); return { rp: Math.round(c * per), cup: c, pot: 0, perCup: per }; }
  let pot = pr.bentuk === 'persen' ? Math.round(num(harga) * Math.min(100, dec(pr.nilai)) / 100) : num(pr.nilai);
  if (num(harga)) pot = Math.min(pot, num(harga));
  return { rp: pot, cup: 0, pot, perCup: 0 };
}
const dasarHarga = T => num(T.harga) + (T.items || []).reduce((s, it) => s + (num(it.q) || 1) * numS(it.h), 0);
const plusBulan = (s, n) => { const [y, m, d] = s.split('-').map(Number), dt = new Date(y, m - 1 + n, d); if (dt.getDate() !== d) dt.setDate(0); return ymd(dt); };
const pakaiKode = T => !!(T && T.mitra && T.mitra.cara === 'duta' && normKode(T.mitra.kode));
// Online V1.2: promo khusus kode Duta – deal paling lambat N bulan sejak tanggal konsultasi pertama
const kodePromoOk = (T, pr) => pakaiKode(T) && !!T.konsultasiAwal && (T.tglDeal || T.tgl || today()) <= plusBulan(T.konsultasiAwal, num(pr.bulanKode) || 1);
function promoCocok(T) {
  const t = T.tglDeal || T.tgl || today(), pk = byId('paket', T.paketId), base = dasarHarga(T);
  return D.promo.filter(pr => pr.aktif !== false
    && (!(pr.paketIds || []).length || (pr.paketIds || []).includes(T.paketId))
    && (!normNm(pr.sumber) || normNm(T.sumberDeal).includes(normNm(pr.sumber)))
    && (!pr.dari || t >= pr.dari) && (!pr.sampai || t <= pr.sampai)
    && (!pr.untukKode || kodePromoOk(T, pr)))
    .map(pr => ({ pr, v: promoNilai(pr, base, pk) })).sort((a, b) => b.v.rp - a.v.rp || b.v.cup - a.v.cup);
}
function setPromo(T) { if (T.jenis === 'percup') { T.promoId = ''; return []; } const c = promoCocok(T); T.promoId = T.promoOff ? '' : (c[0] ? c[0].pr.id : ''); return c; }
function promoOf(T) {
  const pr = T.promoId && byId('promo', T.promoId); if (!pr) return null;
  const v = promoNilai(pr, dasarHarga(T), byId('paket', T.paketId));
  if (pr.bentuk === 'cup' && T.promoAlt && num(pr.alt4oz)) { v.cup = num(pr.alt4oz); v.alt = true; } // Online V1.1: non-wedding memilih cup 4 oz
  return { pr, v };
}
const promoLine = P => P.pr.bentuk === 'bonus' ? { d: 'Bonus promo: ' + (P.pr.isiBonus || P.pr.nama), q: '1', h: '0' } : P.pr.bentuk === 'cup' ? { d: 'Bonus promo: Free ' + P.v.cup + (P.v.alt ? ' Cup 4 oz' : ' Pax'), q: '1', h: '0' } : { d: 'Potongan promo ' + P.pr.nama, q: '1', h: String(-P.v.pot) };
function bonusSebar(T, P, komp) { // sebaran pax bonus per menu; bonus 4 oz dibagi rata ke menu 4 oz yang aktif
  if (!P || !P.v.cup) return {};
  const m4 = P.v.alt ? menuAktif().filter(is4oz) : [];
  if (!m4.length) return bonusPakai(komp || komposisiOf(T), P.v.cup);
  const o = {}, per = Math.floor(P.v.cup / m4.length); let sisa = P.v.cup - per * m4.length;
  m4.forEach(m => { o[m.id] = per + (sisa > 0 ? 1 : 0); sisa--; }); return o;
}
function dealLines(T) { // baris rincian: paket + tambahan + promo (dipakai penawaran, event, invoice)
  const pk = byId('paket', T.paketId), L = [];
  if (pk || num(T.harga)) { const c = pk ? (kompKhusus(T) ? hitKomp(T).cup : hitPaket(pk).cup) : 0; L.push({ d: (pk ? pk.nama + (c && !/cup|pax/i.test(pk.nama) ? ' – ' + c + ' pax' : '') : 'Paket coffee booth') + sesiTxt(T), q: '1', h: String(num(T.harga)) }); }
  (T.items || []).filter(it => it.d || num(it.h)).forEach(it => L.push({ d: it.d || 'Tambahan', q: String(num(it.q) || 1), h: String(numS(it.h)) }));
  const P = promoOf(T); if (P) L.push(promoLine(P));
  return L;
}
const linesTot = L => L.reduce((s, it) => s + (num(it.q) || 1) * numS(it.h), 0);
// Selisih total invoice vs nilai deal di event (sejak V9) – null bila sama / tidak relevan
function selisihInv(ev, inv) {
  if (!ev || !inv || inv.batal || ev.jenis === 'percup') return null;
  const L = dealLines(ev); if (!L.length) return null;
  const deal = linesTot(L), t = invTot(inv); return deal === t ? null : { deal, t, d: t - deal, no: inv.no };
}
const selisihTxt = s => `<b>Total invoice ${esc(s.no)} (${rp(s.t)}) berbeda dengan nilai deal di event (${rp(s.deal)})</b>, selisih ${rp(Math.abs(s.d))} (invoice ${s.d > 0 ? 'lebih besar' : 'lebih kecil'}). Samakan salah satunya: tambahkan biaya di luar paket sebagai “Tambahan” di event, atau perbaiki baris di invoice. Laba akhir di Closing mengikuti total invoice.`;
function bonusPakai(komp, cup) { // sebar cup bonus sesuai komposisi (event atau paket)
  const o = {}, rows = (komp || []).filter(k => k.menuId && num(k.cup)), tot = rows.reduce((s, k) => s + num(k.cup), 0);
  if (!tot || !cup) return o;
  let sisa = cup; rows.forEach(k => { const n = Math.floor(cup * num(k.cup) / tot); o[k.menuId] = (o[k.menuId] || 0) + n; sisa -= n; });
  const big = rows.reduce((a, b) => num(b.cup) > num(a.cup) ? b : a); o[big.menuId] += sisa; return o;
}
// ---------- Online V1.1: mitra/referral, dua sesi, dana PIC, bagi laba Monza–UPS ----------
const CARA_MITRA = { reseller: 'Reseller (mitra membayar Monza, fee)', referral: 'Referral (klien membayar Monza, komisi)' };
const pctMitra = cara => dec(atur()[cara === 'reseller' ? 'resellerPct' : cara === 'duta' ? 'dutaPct' : 'referralPct']);
function komisiInfo(T, dasar) { // fee/komisi mitra = % × total tagihan paket (bonus promo Rp 0 tidak menambah dasar)
  const m = T && T.mitra; if (!m || !(m.klienId || m.kode)) return null;
  const p = dec(m.pct); if (!p) return null;
  const cara = m.cara === 'duta' ? 'duta' : m.cara === 'reseller' ? 'reseller' : 'referral';
  const dk = cara !== 'reseller' && num(m.dasar) ? num(m.dasar) : Math.max(0, dasar || 0); // Online V1.2: referral/duta – dasar dikunci saat DP masuk
  let nama;
  if (cara === 'duta') { const d = byId('duta', m.dutaId) || dutaByKode(m.kode); nama = d ? d.nama : (m.nama || '?'); }
  else { const k = byId('klien', m.klienId); nama = k ? k.nama : (m.nama || '?'); }
  return { nama, cara, kode: cara === 'duta' ? normKode(m.kode) : '', pct: p, dasar: dk, n: Math.round(dk * p / 100) };
}
const normKode = x => String(x || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const dutaByKode = k => { const n = normKode(k); return n ? D.duta.find(d => normKode(d.kode) === n) : null; };
function dpInfo(inv) { // tanggal DP: pembayaran yang membuat total terbayar mencapai dpPct% tagihan
  if (!inv || inv.batal) return null; const tot = invTot(inv); if (!(tot > 0)) return null;
  const need = tot * (dec(atur().dpPct) || 50) / 100; let acc = 0;
  for (const p of [...(inv.pays || [])].sort((a, b) => String(a.t || '').localeCompare(String(b.t || '')))) { acc += num(p.n); if (acc >= need - 0.5) return { tgl: p.t || '' }; }
  return null;
}
function kunciKomisi(T) { // referral/duta: simpan tanggal DP & dasar komisi begitu DP masuk (tambahan pax sesudahnya tidak menambah komisi)
  const m = T.mitra; if (!m || m.cara === 'reseller' || m.dpTgl) return;
  const dp = dpInfo(evInvoice(T)); if (!dp || !dp.tgl) return;
  m.dpTgl = dp.tgl; if (!num(m.dasar)) m.dasar = String(komisiDasar(T));
}
const komisiDasar = ev => { const inv = evInvoice(ev); return inv ? (inv.batal ? 0 : invTot(inv)) : linesTot(dealLines(ev)); };
function komisiStatus(ev) { // sudah / siap / tunggu / batal
  const km = komisiInfo(ev, komisiDasar(ev)); if (!km) return null;
  const inv = evInvoice(ev), st = evState(ev);
  if (ev.mitraBayar && ev.mitraBayar.tgl) return { km, st: 'sudah' };
  if (st === 'batal' || (inv && inv.batal)) return { km, st: 'batal' };
  const lunas = !!inv && invTot(inv) > 0 && invPaid(inv) >= invTot(inv);
  if (km.cara === 'reseller') return { km, st: (st === 'ditutup' || st === 'closing') && lunas ? 'siap' : 'tunggu', lunas };
  // Online V1.2: referral & Duta Monza – dibayar setelah DP masuk, paling lambat H+7 sesudah DP
  const dp = ev.mitra.dpTgl ? { tgl: ev.mitra.dpTgl } : dpInfo(inv);
  const batas = dp && dp.tgl ? plusHari(dp.tgl, num(atur().bayarHari) || 7) : '';
  return { km, st: dp ? 'siap' : 'tunggu', lunas, dp: dp ? dp.tgl : '', batas, telat: !!batas && batas < today() };
}
const sesiTxt = T => T && T.duaSesi && Array.isArray(T.sesi) && T.sesi.some(x => (x.nama || '').trim()) ? ' – dua sesi (' + T.sesi.map(x => (x.nama || '').trim()).filter(Boolean).join(' & ') + ')' : '';
const sesiDetail = T => T && T.duaSesi && Array.isArray(T.sesi) ? T.sesi.filter(x => (x.nama || '').trim() || x.jam || num(x.pax)).map(x => [(x.nama || 'Sesi').trim(), x.jam, num(x.pax) ? num(x.pax) + ' pax' : ''].filter(Boolean).join(' ')).join(' · ') : '';
function sesiFs(T, dis = '') {
  if (T.duaSesi && (!Array.isArray(T.sesi) || !T.sesi.length)) T.sesi = [{ nama: 'Akad', jam: '', pax: '' }, { nama: 'Resepsi', jam: '', pax: '' }];
  return `<fieldset${dis}><legend>Sesi layanan</legend>
    <label class="chk"><input type="checkbox" data-f="duaSesi"${T.duaSesi ? ' checked' : ''}> Dibagi dua sesi (satu lokasi, satu hari – mis. akad &amp; resepsi, coffee break 1 &amp; 2)</label>
    ${T.duaSesi ? T.sesi.map((x, i) => `<div class="f3"><label>Sesi ${i + 1}${inp('sesi.' + i + '.nama', x.nama || '', 'placeholder="mis. Akad"')}</label><label>Jam${inp('sesi.' + i + '.jam', x.jam || '', 'type="time"')}</label><label>Pax <span class="mini">(opsional)</span>${inp('sesi.' + i + '.pax', x.pax || '', 'data-t="int" inputmode="numeric"')}</label></div>`).join('') : ''}
    <p class="hint" style="margin:0">Klien membayar jumlah pax, bukan jumlah sesi. Sesi tampil di baris paket penawaran &amp; invoice.</p></fieldset>`;
}
const sesiBersih = T => { if (!T.duaSesi) { delete T.duaSesi; delete T.sesi; } else T.sesi = (T.sesi || []).map(x => ({ nama: (x.nama || '').trim(), jam: x.jam || '', pax: String(num(x.pax) || '') })); };
function dutaBentrok(T, d) { // kode tidak boleh dipakai untuk acara duta sendiri atau pasangannya (keluarga lain boleh)
  if (!d) return '';
  const nm = [d.nama, d.pasangan].map(normNm).filter(x => x.length >= 3), dig = x => String(x || '').replace(/\D/g, '').slice(-9);
  const orang = [T.eo, T.pic].map(normNm).filter(Boolean), acara = [T.nama, T.acara].map(normNm).filter(Boolean);
  for (const n of nm) { if (orang.includes(n) || acara.some(a => a.includes(n))) return 'Kode ini milik duta “' + d.nama + '”: tidak boleh dipakai untuk acara duta sendiri atau pasangannya (nama klien/acara cocok dengan “' + n + '”).'; }
  const t = dig(T.telp); if (t.length >= 8 && [d.wa, d.pasanganWa].some(w => dig(w) === t)) return 'Kode ini milik duta “' + d.nama + '”: nomor WA klien sama dengan nomor duta/pasangannya, jadi tidak boleh dipakai.';
  return '';
}
function mitraCek(T) { // pesan galat bila isian kode/mitra belum boleh disimpan
  const m = T.mitra; if (!m || m.cara !== 'duta') return '';
  const kode = normKode(m.kode); if (!kode) return '';
  const d = dutaByKode(kode); if (!d) return 'Kode “' + m.kode + '” belum terdaftar di Commerce › Duta Monza.';
  if (d.aktif === false && m.dutaId !== d.id) return 'Duta “' + d.nama + '” sedang tidak aktif, kodenya tidak bisa dipakai untuk event baru.';
  const b = dutaBentrok(T, d); if (b) return b;
  if (!T.konsultasiAwal) return 'Isi tanggal konsultasi pertama (tanggal chat WhatsApp pertama klien) agar promo kode & batas 1 bulan terhitung.';
  return '';
}
function dutaInfoHtml(T) {
  const m = T.mitra || {}, kode = normKode(m.kode); if (!kode) return '<div class="mini">Isi kode dari klien (mis. ANI7). Satu event hanya boleh satu kode; kode yang tercatat pertama dipakai.</div>';
  const d = dutaByKode(kode); if (!d) return `<div class="box warn">Kode “${esc(kode)}” belum terdaftar. Daftarkan dulu di <a href="#/commerce/duta">Duta Monza</a>.</div>`;
  const b = dutaBentrok(T, d);
  return `<div class="box ${b || d.aktif === false ? 'warn' : 'ok'}">Duta: <b>${esc(d.nama)}</b>${d.aktif === false ? ' (tidak aktif)' : ''}. ${b ? esc(b) : 'Komisi ' + fQ(pctMitra('duta')) + '% dibayar setelah DP ' + fQ(dec(atur().dpPct) || 50) + '% masuk, paling lambat H+' + (num(atur().bayarHari) || 7) + ' sesudah DP.'}</div>`;
}
function mitraFs(T, dis = '') {
  const m = T.mitra || {}, A = atur(), duta = m.cara === 'duta', mode = duta ? 'duta' : (m.klienId || m.mode === 'mitra') ? 'mitra' : '';
  const kunci = duta && m.kodeTgl && !isAdmin() ? ' disabled' : '';
  return `<fieldset${dis}><legend>Mitra / Duta Monza (opsional)</legend>
    <label>Asal klien<select data-f="mitra.mode"${kunci}><option value="">— tanpa mitra / kode —</option><option value="mitra"${mode === 'mitra' ? ' selected' : ''}>Mitra (EO/WO) – reseller atau referral</option><option value="duta"${mode === 'duta' ? ' selected' : ''}>Memakai kode Duta Monza</option></select></label>
    ${mode === 'mitra' ? `<div class="f3"><label>Mitra (dari daftar Klien/EO)<select data-f="mitra.klienId"><option value="">— pilih —</option>${[...D.klien].sort((a, b) => a.nama.localeCompare(b.nama)).map(k => opt(k.id, k.nama, m.klienId === k.id)).join('')}</select></label>
    ${m.klienId ? `<label>Cara kerja sama<select data-f="mitra.cara">${Object.entries(CARA_MITRA).map(([k, v]) => opt(k, v, (m.cara || 'referral') === k)).join('')}</select></label><label>Fee / komisi (%)${inp('mitra.pct', m.pct || '', 'inputmode="decimal"')}</label>` : ''}</div>` : ''}
    ${duta ? `<div class="f3"><label>Kode Duta${inp('mitra.kode', m.kode || '', 'autocapitalize="characters" placeholder="mis. ANI7"' + kunci)}</label><label>Tanggal konsultasi pertama${inp('konsultasiAwal', T.konsultasiAwal || '', 'type="date"')}</label><label>Komisi (%)${inp('mitra.pct', m.pct || '', 'inputmode="decimal"')}</label></div>
    <div id="dutaInfo">${dutaInfoHtml(T)}</div>${kunci ? '<div class="mini">Kode sudah tercatat, hanya Admin yang bisa mengubahnya (satu event satu kode).</div>' : ''}` : ''}
    ${mode && (duta || m.klienId) && (m.cara || 'referral') !== 'reseller' ? `<label>Dasar komisi (Rp) <span class="mini">(kosong = total tagihan; terkunci otomatis saat DP masuk dan disimpan)</span>${inRp('mitra.dasar', m.dasar || '', 'placeholder="otomatis"')}</label>` : ''}
    <p class="hint" style="margin:0">Reseller (mis. Rupa): fee ${fQ(dec(A.resellerPct))}%, dibayar setelah acara selesai dan paket lunas. Referral mitra: ${fQ(dec(A.referralPct))}% dan Duta Monza: ${fQ(dec(A.dutaPct))}%, dibayar setelah DP ${fQ(dec(A.dpPct) || 50)}% masuk (paling lambat H+${num(A.bayarHari) || 7}). Dasar = total tagihan paket saat DP; tambahan pax sesudah DP tidak menambah komisi, dan komisi yang sudah dibayar tidak ditarik bila klien batal. Bonus promo tidak dihitung. Harga ke klien tetap harga umum.</p></fieldset>`;
}
function mitraInput(T, f) { // true bila perlu gambar ulang
  if (f === 'mitra.mode') {
    const v = T.mitra && T.mitra.mode; T.mitra = T.mitra || {};
    if (!v) { delete T.mitra; setPromo(T); return true; }
    if (v === 'duta') { T.mitra = { cara: 'duta', mode: 'duta', kode: '', pct: String(pctMitra('duta')) }; setPromo(T); return true; }
    T.mitra = { cara: 'referral', mode: 'mitra', klienId: '', pct: '' }; setPromo(T); return true;
  }
  if (f === 'mitra.kode') { // tidak digambar ulang agar kolom tidak kehilangan fokus
    const d = dutaByKode(T.mitra.kode); T.mitra.dutaId = d ? d.id : ''; if (d) T.mitra.nama = d.nama; setPromo(T);
    const e = $('#dutaInfo'); if (e) e.innerHTML = dutaInfoHtml(T); const pe = $('#promo'); if (pe) pe.innerHTML = promoBox(T); return false;
  }
  if (f === 'mitra.klienId') { if (!T.mitra.klienId) { T.mitra = { cara: 'referral', mode: 'mitra', klienId: '', pct: '' }; return true; } if (!T.mitra.cara || T.mitra.cara === 'duta') T.mitra.cara = 'referral'; if (!dec(T.mitra.pct)) T.mitra.pct = String(pctMitra(T.mitra.cara)); return true; }
  if (f === 'mitra.cara') { T.mitra.pct = String(pctMitra(T.mitra.cara)); return true; }
  return false;
}
const mitraBersih = T => {
  const m = T.mitra; if (!m) { delete T.mitra; return; }
  const ekstra = { ...(num(m.dasar) ? { dasar: String(num(m.dasar)) } : {}), ...(m.dpTgl ? { dpTgl: m.dpTgl } : {}) };
  if (m.cara === 'duta') {
    const kode = normKode(m.kode); if (!kode) { delete T.mitra; return; }
    const d = dutaByKode(kode);
    T.mitra = { cara: 'duta', kode, dutaId: d ? d.id : (m.dutaId || ''), nama: d ? d.nama : (m.nama || ''), pct: String(dec(m.pct) || pctMitra('duta')), kodeTgl: m.kodeTgl || today(), ...ekstra }; return;
  }
  if (!m.klienId) { delete T.mitra; return; }
  const k = byId('klien', m.klienId); T.mitra = { klienId: m.klienId, nama: k ? k.nama : (m.nama || ''), cara: m.cara === 'reseller' ? 'reseller' : 'referral', pct: String(dec(m.pct) || pctMitra(m.cara)), ...(m.cara === 'reseller' ? {} : ekstra) };
};
// Dana PIC: Monza menalangi biaya event, transfer ke PIC UPS (bahan baku) & PIC Operation Monza (transport, kemasan, peralatan)
const PIC_NAMA = { ups: 'PIC UPS', monza: 'PIC Operation Monza' };
const PIC_UNTUK = { ups: 'belanja bahan baku', monza: 'transport, kemasan & peralatan' };
function picEst(ev) {
  let kb = null; try { kb = kebutuhan(ev); } catch (e) { kb = null; }
  const R = kb ? kb.rows : [], sum = f => R.filter(f).reduce((a, r) => a + r.biaya, 0);
  return { ups: sum(r => r.b.kategori !== 'kemasan'), monza: sum(r => r.b.kategori === 'kemasan') + estTot(ev) };
}
function picPakai(ev, k) { // pemakaian dana PIC = baris belanja closing yang dibayar dari dana PIC itu
  const cl = byId('closing', ev.id), L = cl ? (cl.biaya || []).filter(b => b.dompet === 'pic:' + k && num(b.n)) : [];
  return { n: L.reduce((a, b) => a + num(b.n), 0), tambahan: L.filter(b => b.est == null), ada: !!cl, final: !!(cl && cl.final) };
}
const picAda = ev => Object.values(ev.danaPic || {}).some(d => d && num(d.n));
const picBelumBeres = ev => Object.entries(ev.danaPic || {}).some(([k, d]) => d && num(d.n) && d.tgl && !(d.beres && d.beres.tgl) && picPakai(ev, k).final);
// Bagi laba Monza–UPS (aturan A tahap 7): pihak yang tidak turun menanggung biaya barista penggantinya
const KONDISI_BL = { dua: 'Kedua pihak turun', monza: 'Hanya Monza turun (UPS diganti barista sewaan)', ups: 'Hanya UPS turun (Monza diganti barista sewaan)', tidak: 'Tidak ada yang turun (semua barista sewaan)' };
function bagiLabaDefault(ev, kondisi) {
  const h = num(atur().honor), nb = num((byId('paket', ev.paketId) || {}).barista) || 2, slot = nb >= 2 ? h : 0;
  if (kondisi === 'monza') return { gantiMonza: '', gantiUps: String(slot || '') };
  if (kondisi === 'ups') return { gantiMonza: String(slot || ''), gantiUps: '' };
  if (kondisi === 'tidak') return nb >= 2 ? { gantiMonza: String(h), gantiUps: String(h) } : { gantiMonza: String(Math.round(h / 2)), gantiUps: String(Math.round(h / 2)) };
  return { gantiMonza: '', gantiUps: '' };
}
function bagiLabaHit(ev) {
  const cl = byId('closing', ev.id); if (!cl || !cl.final) return null;
  const laba = hitClosing(cl, ev).laba, B = ev.bagiLaba || {};
  const p = (String(B.porsi ?? '').trim() !== '' ? dec(B.porsi) : dec(atur().porsiMonza)) / 100, gM = num(B.gantiMonza), gU = num(B.gantiUps);
  const L0 = laba + gM + gU, monza = Math.round(L0 * p - gM), ups = laba - monza;
  const inv = evInvoice(ev), lunasTgl = inv && Array.isArray(inv.pays) ? inv.pays.map(x => x.t || '').sort().pop() || '' : '';
  const dasarTgl = [cl.tglClosing || '', lunasTgl].sort().pop(), batas = dasarTgl ? plusHari(dasarTgl, 7) : '';
  return { laba, p, gM, gU, L0, monza, ups, kondisi: B.kondisi || 'dua', bayar: B.bayar && B.bayar.tgl ? B.bayar : null, batas };
}
const bagiLabaPerlu = ev => { const b = bagiLabaHit(ev); return !!b && !b.bayar && (!!ev.bagiLaba || (ev.tanggal || '') >= atur().snkMulai); };
function picFs(F, ro) {
  const E = picEst(F), ds = dompetList(); F.danaPic = F.danaPic || {};
  const dsel = (f, v) => `<select data-f="${f}">${ds.map(x => opt(x.id, x.nama, (v || 'bca') === x.id)).join('')}</select>`;
  return `<fieldset${ro ? ' disabled' : ''}><legend>Dana PIC (Monza menalangi biaya event)</legend>
    <p class="hint" style="margin:0">Monza mentransfer dana sesuai estimasi ke tiap PIC. Setelah event, Operation mencatat belanja di Closing dengan “Dibayar dari: Dana PIC …”, lalu sisa atau kekurangan diselesaikan di sini. Transfer dan penyelesaian tercatat otomatis di Kas (bukan biaya; biaya event tetap dari Closing).</p>
    ${['ups', 'monza'].map(k => { const d = F.danaPic[k] || {};
      return `<div class="card flat" style="padding:10px 12px;display:grid;gap:8px"><div><b>${PIC_NAMA[k]}</b> <span class="mini">· ${PIC_UNTUK[k]} · estimasi ${rp(E[k])}</span></div>
      <div class="f2"><label>Nama PIC${inp('danaPic.' + k + '.nama', d.nama || '', 'placeholder="nama orang yang menerima dana"')}</label><label>Ditransfer (Rp)${inRp('danaPic.' + k + '.n', d.n || '', 'placeholder="' + (fN(Math.round(E[k])) || '0') + '"')}</label></div>
      <div class="f2"><label>Tanggal transfer${inp('danaPic.' + k + '.tgl', d.tgl || '', 'type="date"')}</label><label>Dari dompet${dsel('danaPic.' + k + '.dompet', d.dompet)}</label></div>
      <div id="picsum-${k}">${picSum(F, k)}</div></div>`; }).join('')}
  </fieldset>`;
}
function picSum(F, k) {
  const d = (F.danaPic || {})[k] || {}, pk = picPakai(F, k), sel = num(d.n) - pk.n, ds = dompetList();
  const dsel = (f, v) => `<select data-f="${f}">${ds.map(x => opt(x.id, x.nama, (v || 'bca') === x.id)).join('')}</select>`;
  return num(d.n) ? `<div class="sum"><div><span>Dipakai menurut closing</span><b>${pk.ada ? rp(pk.n) : 'closing belum ada'}</b></div>${pk.tambahan.length ? `<div class="sub"><span>Di luar perkiraan: ${esc(pk.tambahan.map(b => b.ket || 'biaya').join(', '))}</span><span>${rp(pk.tambahan.reduce((a, b) => a + num(b.n), 0))}</span></div>` : ''}<div class="tot"><span>${sel >= 0 ? 'Sisa dikembalikan PIC ke Monza' : 'Kekurangan dibayar Monza ke PIC'}</span><span>${rp(Math.abs(sel))}</span></div></div>
      ${pk.final ? `<div class="row"><label class="chk"><input type="checkbox" data-f="danaPic.${k}.beresOk"${d.beres && d.beres.tgl ? ' checked' : ''}> Selisih sudah diselesaikan</label>${d.beres && d.beres.tgl ? `<label style="display:flex;gap:6px;align-items:center">tanggal${inp('danaPic.' + k + '.beres.tgl', d.beres.tgl, 'type="date" style="width:auto"')}</label><label style="display:flex;gap:6px;align-items:center">${sel >= 0 ? 'masuk ke' : 'dari'}${dsel('danaPic.' + k + '.beres.dompet', d.beres.dompet)}</label>` : ''}</div>` : '<p class="hint" style="margin:0">Sisa atau kekurangan bisa diselesaikan setelah closing ditutup.</p>'}` : '';
}
function picBersih(T) {
  const o = {};
  for (const k of ['ups', 'monza']) { const d = (T.danaPic || {})[k]; if (!d || (!num(d.n) && !(d.nama || '').trim())) continue;
    const r = { nama: (d.nama || '').trim(), n: String(num(d.n) || ''), tgl: d.tgl || '', dompet: d.dompet || 'bca' };
    if (d.beres && d.beres.tgl) r.beres = { tgl: d.beres.tgl, dompet: d.beres.dompet || 'bca', n: String(num(d.n) - picPakai(T, k).n) };
    o[k] = r; }
  if (Object.keys(o).length) T.danaPic = o; else delete T.danaPic;
}
function komisiCard(F) {
  const ks = komisiStatus(F); if (!ks) return '';
  const { km, st } = ks, ro = !boleh('cf'), dp = km.cara !== 'reseller';
  const judul = km.cara === 'reseller' ? 'Fee reseller' : km.cara === 'duta' ? 'Komisi Duta Monza' : 'Komisi referral';
  const bayarBox = ro ? '' : `<div class="row" style="margin-top:8px"><input type="date" id="mtTgl" value="${today()}" style="width:auto" aria-label="Tanggal bayar komisi"><select id="mtDompet" style="width:auto" aria-label="Dibayar dari">${dompetList().map(x => opt(x.id, x.nama, x.id === 'bca')).join('')}</select><button class="btn sm pri" data-a="mtbayar">Catat komisi dibayar</button></div>`;
  return `<div class="card"><h3>${judul}</h3><div class="sum"><div><span>${esc(km.nama)}${km.kode ? ' · kode ' + esc(km.kode) : ''} · ${fQ(km.pct)}%</span><b>${rp(km.n)}</b></div><div class="sub"><span>Dasar: total tagihan paket${dp ? ' saat DP' : ''}</span><span>${rp(km.dasar)}</span></div></div>
    ${st === 'sudah' ? `<div class="box ok" style="margin-top:8px">Sudah dibayar ${fDate(F.mitraBayar.tgl, 1)} · ${esc(dompetNama(F.mitraBayar.dompet))} · ${rp(num(F.mitraBayar.n))}${ro ? '' : ' <button class="btn sm ghost" data-a="mtbatal">Batalkan catatan</button>'}</div>`
    : st === 'batal' ? '<div class="box info" style="margin-top:8px">Acara batal sebelum komisi dibayar – komisi tidak dibayar (kecuali diputuskan lain).</div>'
    : st === 'siap' ? (dp ? `<div class="box ${ks.telat ? 'bad' : 'warn'}" style="margin-top:8px">Siap dibayar: DP masuk ${fDate(ks.dp, 1)}. Bayar paling lambat <b>${fDate(ks.batas, 1)}</b>${ks.telat ? ' – sudah lewat batas!' : ''}.</div>` : '<div class="box warn" style="margin-top:8px">Siap dibayar: acara selesai dan paket lunas.</div>') + bayarBox
    : `<p class="hint" style="margin:8px 0 0">${dp ? 'Dibayar setelah DP ' + fQ(dec(atur().dpPct) || 50) + '% masuk (paling lambat H+' + (num(atur().bayarHari) || 7) + ').' : 'Dibayar setelah acara selesai dan paket lunas' + (ks.lunas ? '' : ' (invoice belum lunas)') + '.'}</p>`}</div>`;
}
function blSum(F) {
  const b = bagiLabaHit(F); if (!b) return '';
  const ro = !boleh('cf');
  return `<div class="sum" style="margin-top:8px"><div><span>Laba event (closing)</span><b class="${sign(b.laba)}">${rp(b.laba)}</b></div>
      ${b.gM || b.gU ? `<div class="sub"><span>+ honor barista pengganti (dikembalikan dulu)</span><span>${rp(b.gM + b.gU)}</span></div><div><span>Laba sebelum honor pengganti</span><b>${rp(b.L0)}</b></div>` : ''}
      <div class="tot"><span>Monza (${fQ(Math.round(b.p * 1000) / 10)}%${b.gM ? ' − pengganti' : ''})</span><span class="${sign(b.monza)}">${rp(b.monza)}</span></div>
      <div class="tot"><span>UPS (${fQ(Math.round((1 - b.p) * 1000) / 10)}%${b.gU ? ' − pengganti' : ''})</span><span class="${sign(b.ups)}">${rp(b.ups)}</span></div></div>
    ${b.bayar ? `<div class="box ok" style="margin-top:8px">Bagian UPS ${numS(b.bayar.n) >= 0 ? 'dibayar' : 'diterima dari UPS'} ${fDate(b.bayar.tgl, 1)} · ${esc(dompetNama(b.bayar.dompet))} · ${rp(Math.abs(numS(b.bayar.n)))}${ro ? '' : ' <button class="btn sm ghost" data-a="blbatal">Batalkan catatan</button>'}</div>`
    : `<p class="hint" style="margin:8px 0">Batas bagi laba: <b>${b.batas ? fDate(b.batas) : '—'}</b> (paling lambat H+7 dari pelunasan penuh dan closing).</p>${ro ? '' : `<div class="row"><input type="date" id="blTgl" value="${today()}" style="width:auto" aria-label="Tanggal bagi laba"><select id="blDompet" style="width:auto" aria-label="Dompet">${dompetList().map(x => opt(x.id, x.nama, x.id === 'bca')).join('')}</select><button class="btn sm pri" data-a="blbayar">Catat bagian UPS ${b.ups >= 0 ? 'dibayar' : 'diterima'}</button></div>`}`}`;
}
function bagiLabaCard(F) {
  const b = bagiLabaHit(F); if (!b) return '';
  const B = F.bagiLaba || {}, ro = !boleh('cf'), dis = ro ? ' disabled' : '';
  return `<div class="card"><h3>Bagi laba Monza – UPS</h3>
    <label>Kondisi turun lapangan<select data-f="bagiLaba.kondisi"${dis}>${Object.entries(KONDISI_BL).map(([k, v]) => opt(k, v, b.kondisi === k)).join('')}</select></label>
    <div class="f3" style="margin-top:8px"><label>Porsi Monza (%)${inp('bagiLaba.porsi', B.porsi ?? '', 'inputmode="decimal" placeholder="' + fQ(dec(atur().porsiMonza)) + '"' + dis)}</label><label>Pengganti Monza (Rp)${inRp('bagiLaba.gantiMonza', B.gantiMonza || '', dis)}</label><label>Pengganti UPS (Rp)${inRp('bagiLaba.gantiUps', B.gantiUps || '', dis)}</label></div>
    <div id="blsum">${blSum(F)}</div>
    <p class="hint">Aturan A (kesepakatan tahap 7): pihak yang tidak turun menanggung honor barista penggantinya. Honor pengganti yang dibayar dari uang event sudah ada di Closing; di sini dikembalikan dulu, lalu dikurangkan dari bagian pihak yang tidak turun. Tidak ada yang turun = 50:50 dari laba setelah honor. Rugi dibagi dengan rasio yang sama. Pembayaran ke UPS tercatat di Kas (bukan biaya).</p></div>`;
}
const blBersih = T => { const B = T.bagiLaba; if (!B) return; const o = {}; if (B.kondisi && B.kondisi !== 'dua') o.kondisi = B.kondisi; if (String(B.porsi ?? '').trim() !== '') o.porsi = String(dec(B.porsi)); if (num(B.gantiMonza)) o.gantiMonza = String(num(B.gantiMonza)); if (num(B.gantiUps)) o.gantiUps = String(num(B.gantiUps)); if (B.bayar && B.bayar.tgl) o.bayar = B.bayar; if (Object.keys(o).length) T.bagiLaba = o; else delete T.bagiLaba; };
function perkiraan(T) { // perkiraan untung kotor deal paket (sebelum closing)
  const pk = byId('paket', T.paketId), hk = hitKomp(T), h = hk.rows.length ? hk : null, P = promoOf(T), L = dealLines(T), total = linesTot(L);
  const modalCup = h && h.cup ? h.modal / h.cup : 0, bonus = P ? P.v.cup : 0;
  let modalBonus = bonus * modalCup;
  if (P && P.v.alt) modalBonus = Object.entries(bonusSebar(T, P)).reduce((a, [id, n]) => { const m = byId('menu', id); return a + n * (m ? hppMenu(m).hpp : modalCup); }, 0); // bonus cup 4 oz
  const modal = (h ? h.modal : 0) + modalBonus;
  const biayaBonus = P && P.v.biaya ? P.v.biaya : 0, km = komisiInfo(T, total), komisi = km ? km.n : 0;
  const biaya = estTot(T) + biayaBonus, untung = total - modal;
  let kb = null; try { kb = kebutuhan(T); } catch (e) { kb = null; } // V17: perkiraan belanja kemasan penuh (kartu Kebutuhan bahan)
  const belanja = kb && kb.rows.length ? kb.total : 0;
  return { pk, h, P, L, total, bonus, cup: (h ? h.cup : 0) + bonus, modal, untung, biaya, biayaBonus, km, komisi, labaBersih: untung - biaya - komisi, belanja, labaBelanja: total - belanja - biaya - komisi, belanjaKurang: kb ? kb.kurang : [], cad: kb ? kb.cad : 0, lengkap: !!(h && h.lengkap), khusus: kompKhusus(T), paxPaket: pk ? hitPaket(pk).cup : 0 };
}
// Kartu ringkasan perkiraan (dipakai di Event dan Penawaran)
function perkiraanCard(T, judul) {
  const k = perkiraan(T), est = (T.estBiaya || []).filter(b => (b.ket || '').trim() || num(b.n));
  return `<h3>${judul}</h3><div class="sum">${k.L.map(it => { const n = numS(it.h) * (num(it.q) || 1); return `<div><span>${esc(it.d)}</span><b class="${n < 0 ? 'neg' : ''}">${n ? rp(n) : 'Gratis'}</b></div>`; }).join('') || '<div><span class="mini">Pilih paket di kiri.</span><b></b></div>'}
    <div class="tot"><span>Nilai deal</span><span>${rp(k.total)}</span></div>
    <div><span>Pax${k.bonus ? ' (termasuk ' + k.bonus + ' bonus)' : ''}</span><b>${k.cup || '—'}</b></div>
    ${k.h ? k.h.rows.map(r => `<div class="sub"><span>${esc(r.m ? r.m.nama : '?')} · ${r.cup} pax</span><span>${rp(r.tot)}</span></div>`).join('') : ''}
    <div><span>Perkiraan modal bahan</span><b>− ${k.h ? rp(k.modal) : '—'}</b></div>
    <div class="tot"><span>Perkiraan untung kotor</span><span class="${sign(k.untung)}">${k.h ? rp(k.untung) : '—'}</span></div>
    ${est.map(b => `<div class="sub"><span>${esc(b.ket || 'Biaya')}</span><span>${num(b.n) ? rp(num(b.n)) : 'belum diisi'}</span></div>`).join('')}
    ${k.biayaBonus ? `<div class="sub"><span>Biaya bonus promo (${esc(k.P.pr.isiBonus || k.P.pr.nama)})</span><span>${rp(k.biayaBonus)}</span></div>` : ''}
    <div><span>Perkiraan biaya event</span><b>− ${rp(k.biaya)}</b></div>
    ${k.km ? `<div><span>${k.km.cara === 'reseller' ? 'Fee reseller' : 'Komisi referral'} ${esc(k.km.nama)} (${fQ(k.km.pct)}%)</span><b>− ${rp(k.komisi)}</b></div>` : ''}
    <div class="tot" style="font-size:15px"><span>Perkiraan laba bersih</span><span class="${sign(k.labaBersih)}">${k.h ? rp(k.labaBersih) : '—'}</span></div>
    <div class="sub"><span>Persentase laba dari nilai deal</span><span>${k.h ? pct(k.labaBersih, k.total) : '—'}</span></div>
    ${k.belanja ? `<div style="margin-top:8px"><span>Perkiraan belanja bahan (kemasan penuh${k.cad ? ', cadangan ' + fQ(k.cad) + '%' : ''})</span><b>− ${rp(k.belanja)}</b></div>
    <div class="sub"><span>Perkiraan biaya event${k.komisi ? ' + fee/komisi mitra' : ''}</span><span>− ${rp(k.biaya + k.komisi)}</span></div>
    <div class="tot" style="font-size:15px"><span>Laba bersih (belanja penuh)</span><span class="${sign(k.labaBelanja)}">${rp(k.labaBelanja)}</span></div>
    <div class="sub"><span>Persentase laba dari nilai deal</span><span>${pct(k.labaBelanja, k.total)}</span></div>` : ''}</div>
    <p class="hint">${k.h && !k.lengkap ? 'HPP menu belum lengkap – modal bisa lebih besar. ' : ''}${est.some(b => !num(b.n)) ? 'Ada biaya yang belum diisi nominalnya. ' : ''}Laba bersih (untung setelah semua biaya) = nilai deal − modal bahan resep − biaya event.${k.belanja ? ' Laba bersih (belanja penuh) = nilai deal − perkiraan belanja kemasan penuh (dari kartu Kebutuhan bahan) − biaya event; ini yang lebih dekat ke closing modal aktual bila tidak ada stok sisa.' + (k.belanjaKurang.length ? ' Harga beli belum lengkap: ' + esc(k.belanjaKurang.join(', ')) + '.' : '') : ''} Angka aktualnya dihitung di Closing.</p>`;
}
// ---------- V12: Skenario target penjualan (event per cup & penawaran per cup) ----------
const bagiPct = T => Math.min(100, Math.max(0, dec(T && T.bagiHasil) || 0));
function skenario(T) {
  const ids = T.menuIds && T.menuIds.length ? T.menuIds : menuAktif().map(m => m.id), tc = T.targetCup || {};
  const ms = ids.map(id => byId('menu', id)).filter(Boolean);
  const target = ms.reduce((a, m) => a + num(tc[m.id]), 0);
  const w = ms.map(m => ({ m, n: target ? num(tc[m.id]) : 1, h: hppMenu(m) })).filter(x => x.n > 0), tw = w.reduce((a, x) => a + x.n, 0);
  const harga = tw ? w.reduce((a, x) => a + x.n * num(x.m.harga), 0) / tw : 0, hpp = tw ? w.reduce((a, x) => a + x.n * x.h.hpp, 0) / tw : 0;
  const bh = bagiPct(T), kontrib = harga * (1 - bh / 100) - hpp, tetap = estTot(T) + num(T.sewaBooth);
  const bep = kontrib > 0 ? Math.max(1, Math.ceil(tetap / kontrib - 1e-9)) : null;
  const hit = n => { const omzet = Math.round(n * harga); return { n, omzet, bagi: Math.round(omzet * bh / 100), laba: Math.round(omzet * (1 - bh / 100) - n * hpp - tetap) }; };
  return { ms, w, target, harga, hpp, bh, kontrib, tetap, bep, hit, tanpaHarga: w.filter(x => !num(x.m.harga)).map(x => x.m.nama), hppKurang: w.filter(x => !x.h.lengkap).map(x => x.m.nama) };
}
function skenarioCard(T) {
  const s = skenario(T), H = '<h3>Skenario target penjualan</h3>';
  if (!s.ms.length) return H + '<p class="hint" style="margin:0">Pilih menu yang dijual dulu.</p>';
  if (!s.harga) return H + '<p class="hint" style="margin:0">Harga jual menu belum diatur. Isi di Finance › HPP &amp; Harga Jual.</p>';
  let ns = [];
  if (s.target) ns = [0.25, 0.5, 0.75, 1, 1.25, 1.5].map(f => Math.round(s.target * f));
  else if (s.bep) ns = [0.5, 1, 1.5, 2, 3].map(f => Math.round(s.bep * f));
  if (s.bep) ns.push(s.bep);
  ns = [...new Set(ns.filter(n => n > 0))].sort((a, b) => a - b);
  const rows = ns.map(n => { const r = s.hit(n), isB = n === s.bep, isT = n === s.target;
    return `<tr class="${isT ? 'sk-t' : isB ? 'sk-b' : ''}"><td>${n}${isB ? ' <span class="chip warn">BEP</span>' : ''}${isT ? ' <span class="chip ok">target</span>' : ''}</td><td class="r">${rp(r.omzet)}</td><td class="r ${r.laba < 0 ? 'neg' : r.laba > 0 ? 'pos' : ''}">${isB && Math.abs(r.laba) < s.kontrib ? '± ' + rp(0) : rp(r.laba)}${r.laba < 0 && !(isB && Math.abs(r.laba) < s.kontrib) ? ' <span class="mini">(rugi)</span>' : ''}</td></tr>`; }).join('');
  return H + `<div class="sum">
      <div><span>Harga jual rata-rata / cup</span><b>${rp(s.harga)}</b></div>
      ${s.bh ? `<div><span>Bagi hasil panitia (${fQ(s.bh)}%)</span><b>− ${rp(s.harga * s.bh / 100)}</b></div>` : ''}
      <div><span>HPP (modal bahan) rata-rata / cup</span><b>− ${rp(s.hpp)}</b></div>
      <div class="tot"><span>Untung per cup</span><span class="${sign(s.kontrib)}">${rp(s.kontrib)}</span></div>
      <div><span>Biaya tetap event<div class="mini">sewa booth + perkiraan biaya</div></span><b>${rp(s.tetap)}</b></div>
      <div class="tot" style="font-size:15px"><span>BEP (titik balik modal)</span><span>${s.bep ? s.bep + ' cup' : '—'}</span></div></div>
    ${s.kontrib <= 0 ? '<div class="box bad" style="margin-top:8px">Untung per cup nol atau minus: berapa pun cup terjual, event ini rugi. Cek harga jual, HPP, atau persentase bagi hasil.</div>' : ''}
    ${(() => { const A = atur(), oz = s.target * s.harga, sw = num(T.sewaBooth), w = []; if (sw && oz && sw > oz * dec(A.sewaMaxPct) / 100) w.push(`Sewa booth ${rp(sw)} = ${Math.round(sw / oz * 100)}% dari perkiraan omzet ${rp(oz)} (patokan maks. ${fQ(dec(A.sewaMaxPct))}%) – harus disetujui Monza &amp; UPS lebih dulu.`); if (sw && !oz) w.push(`Isi perkiraan cup terjual untuk mengecek patokan sewa booth maks. ${fQ(dec(A.sewaMaxPct))}% dari perkiraan omzet.`); if (s.bh > dec(A.bagiMaxPct)) w.push(`Bagi hasil panitia ${fQ(s.bh)}% di atas batas internal ${fQ(dec(A.bagiMaxPct))}%.`); return w.length ? `<div class="box warn" style="margin-top:8px"><b>Patokan festival</b><ul>${w.map(x => `<li>${x}</li>`).join('')}</ul></div>` : ''; })()}
    ${ns.length ? `<div class="scroll" style="margin-top:10px"><table class="tbl sk"><thead><tr><th>Cup terjual</th><th class="r">Omzet</th><th class="r">Laba bersih</th></tr></thead><tbody>${rows}</tbody></table></div>` : ''}
    <p class="hint">${s.target ? `Target = total “Perkiraan cup terjual per menu” (${s.target} cup); rata-rata harga & HPP mengikuti campuran menu itu.` : 'Isi “Perkiraan cup terjual per menu” untuk melihat baris target; sementara rata-rata harga & HPP memakai menu yang dijual dengan porsi sama.'} Omzet = Pendapatan Kotor. BEP (Break Even Point) = jumlah cup agar uang masuk sama dengan semua biaya (laba ± Rp 0). Laba bersih = omzet − bagi hasil − modal bahan − biaya event; belum termasuk potongan QRIS.${s.tanpaHarga.length ? ' Harga belum diatur: ' + esc(s.tanpaHarga.join(', ')) + '.' : ''}${s.hppKurang.length ? ' HPP belum lengkap: ' + esc(s.hppKurang.join(', ')) + '.' : ''}</p>`;
}
// ---------- V10: Kebutuhan bahan (jumlah fisik bahan & kemasan untuk satu event/penawaran) ----------
const SAT_PENDEK = { gram: 'g', ml: 'ml', pcs: 'pcs' };
const satP = b => SAT_PENDEK[b.satuan] || b.satuan || '';
function kebutuhanMenu(T) { // [{m, n, bonus}] jumlah pax/cup per menu
  if (T.jenis === 'percup') {
    const ids = (T.menuIds && T.menuIds.length ? T.menuIds : menuAktif().map(m => m.id));
    return ids.map(id => ({ m: byId('menu', id), n: num((T.targetCup || {})[id]), bonus: 0 })).filter(x => x.m && x.n);
  }
  const K = komposisiOf(T), o = {}, bo = {};
  K.forEach(k => { o[k.menuId] = (o[k.menuId] || 0) + num(k.cup); });
  const P = promoOf(T); if (P && P.v.cup) { const b = bonusSebar(T, P, K); for (const id in b) { o[id] = (o[id] || 0) + b[id]; bo[id] = b[id]; } }
  return Object.keys(o).map(id => ({ m: byId('menu', id), n: o[id], bonus: bo[id] || 0 })).filter(x => x.m && x.n);
}
// V14: cadangan (%) & ubahan bahan diisi Operation di operation/persiapan/<id event>.json; bila belum ada, dipakai isian awal di event/penawaran
const kbSrc = T => (T && T.id && byId('persiapan', T.id)) || T;
function kebutuhan(T, S) {
  S = S || kbSrc(T);
  const menus = kebutuhanMenu(T), map = {}, kurang = new Set();
  const add = (bid, q) => { const b = byId('bahan', bid); if (!b) { kurang.add('bahan terhapus'); return; } (map[bid] = map[bid] || { b, q: 0 }).q += q; };
  menus.forEach(({ m, n }) => resepEff(m).forEach(r => {
    if (r.setId) { const st = byId('setkemasan', r.setId); if (!st) { kurang.add('set kemasan terhapus'); return; } (st.isi || []).forEach(x => add(x.bahanId, dec(r.takaran) * dec(x.qty) * n)); }
    else if (r.bahanId) add(r.bahanId, dec(r.takaran) * n);
  }));
  const cad = Math.max(0, dec(S.cadangan) || 0), ed = S.bahanEdit || {};
  const rows = Object.values(map).map(({ b, q }) => {
    const hit = Math.ceil(q * (1 + cad / 100) - 1e-9), edit = ed[b.id] != null && String(ed[b.id]).trim() !== '';
    const siap = edit ? dec(ed[b.id]) : hit, bj = dec(b.beliJumlah);
    const pack = bj > 0 ? Math.ceil(siap / bj - 1e-9) : 0, biaya = pack ? pack * num(b.beliHarga) : siap * hargaSatuan(b);
    if (!hargaSatuan(b)) kurang.add(b.nama);
    return { b, resep: q, hit, siap, edit, bj, pack, biaya };
  }).sort((x, y) => (x.b.kategori === 'kemasan') - (y.b.kategori === 'kemasan') || x.b.nama.localeCompare(y.b.nama));
  return { menus, rows, cad, total: rows.reduce((a, r) => a + r.biaya, 0), kurang: [...kurang] };
}
const kbBeli = r => r.pack ? `${r.pack} × ${fQ(r.bj)} ${satP(r.b)}` : '—';
function kebutCard(T, ro, S, info) {
  S = S || kbSrc(T);
  const k = kebutuhan(T, S), dis = ro ? ' disabled' : '';
  if (!k.menus.length) return `<h3>Kebutuhan bahan</h3><p class="hint" style="margin:0">${T.jenis === 'percup' ? 'Isi <b>Perkiraan cup terjual</b> per menu di kiri, lalu kebutuhan bahan dihitung di sini.' : 'Pilih paket / isi komposisi menu dulu, lalu kebutuhan bahan dihitung di sini.'}</p>`;
  const grp = (kat, judul) => { const R = k.rows.filter(r => (r.b.kategori === 'kemasan') === (kat === 'kemasan')); return R.length ? `<tr class="kb-g"><td colspan="3">${judul}</td></tr>` + R.map(r => `<tr><td>${esc(r.b.nama)}<div class="mini">resep ${fQ(r.resep)} ${esc(satP(r.b))}</div></td><td class="r"><div class="kb-cell"><input class="kb-in" data-f="bahanEdit.${esc(r.b.id)}" inputmode="decimal" value="${r.edit ? esc(String(S.bahanEdit[r.b.id])) : ''}" placeholder="${fQ(r.hit)}"${dis} aria-label="Siapkan ${esc(r.b.nama)}"><span class="mini">${esc(satP(r.b))}</span></div><div class="mini kb-ed" id="kb-u-${esc(r.b.id)}">${r.edit ? 'diubah' : ''}</div></td><td class="r"><b id="kb-p-${esc(r.b.id)}">${kbBeli(r)}</b><div class="mini" id="kb-b-${esc(r.b.id)}">${rp(r.biaya)}</div></td></tr>`).join('') : ''; };
  const ada = k.rows.some(r => r.edit);
  return `<h3>Kebutuhan bahan</h3>${info || ''}
    <p class="hint" style="margin:0 0 8px">Dari ${k.menus.map(x => `${x.n}${x.bonus ? ' (termasuk ' + x.bonus + ' bonus)' : ''} × ${esc(x.m.nama)}`).join(', ')} × takaran resep. Internal – tidak tampil di PDF/WA.</p>
    <label class="kb-cad">Cadangan (%)<input data-f="cadangan" inputmode="decimal" value="${esc(S.cadangan || '')}" placeholder="0"${dis}></label>
    <p class="hint" style="margin:4px 0 8px">Tambahan untuk jaga-jaga (tumpah, tester). Kolom “Siapkan” boleh diubah langsung; kosongkan untuk kembali ke hitungan.</p>
    <div class="scroll"><table class="tbl kb"><thead><tr><th>Bahan</th><th class="r">Siapkan</th><th class="r">Beli</th></tr></thead><tbody>${grp('bahan', 'Bahan baku')}${grp('kemasan', 'Kemasan & pelengkap')}</tbody></table></div>
    <div class="sum" style="margin-top:8px"><div class="tot"><span>Perkiraan belanja</span><span id="kb-tot">${rp(k.total)}</span></div></div>
    <p class="hint">${k.kurang.length ? 'Harga/bahan belum lengkap: ' + esc(k.kurang.join(', ')) + '. ' : ''}Belanja dihitung per kemasan beli (dibulatkan ke atas), jadi bisa lebih besar dari modal bahan di perkiraan laba.</p>
    <div class="row"><button class="btn sm" data-a="kbcopy">Salin daftar belanja</button>${ada && !ro ? '<button class="btn sm ghost" data-a="kbreset">Kembalikan ke hitungan</button>' : ''}${S !== T && !ro ? '<span class="sp"></span><button class="btn sm pri" data-a="kbsave">Simpan persiapan bahan</button>' : ''}</div>`;
}
function kebutSync(T, id, full, ro, S, info) { // full = gambar ulang; selain itu hanya angka (agar ketikan tidak hilang)
  const el = $('#' + id); if (!el) return;
  const k = kebutuhan(T, S), key = k.menus.length + '|' + k.rows.map(r => r.b.id).join(',');
  if (full || el.dataset.key !== key) { el.innerHTML = kebutCard(T, ro, S, info); el.dataset.key = key; return; }
  k.rows.forEach(r => { const id2 = r.b.id; const p = document.getElementById('kb-p-' + id2), b = document.getElementById('kb-b-' + id2), u = document.getElementById('kb-u-' + id2); if (p) p.textContent = kbBeli(r); if (b) b.textContent = rp(r.biaya); if (u) u.textContent = r.edit ? 'diubah' : '';
    const inp2 = el.querySelector(`[data-f="bahanEdit.${CSS.escape(id2)}"]`); if (inp2) inp2.placeholder = fQ(r.hit); });
  const t = document.getElementById('kb-tot'); if (t) t.textContent = rp(k.total);
}
function kebutTeks(T, judul, S) {
  const k = kebutuhan(T, S), L = [`Kebutuhan bahan – ${judul}`, 'Menu: ' + k.menus.map(x => `${x.n} × ${x.m.nama}`).join(', ') + (k.cad ? ` · cadangan ${fQ(k.cad)}%` : '')];
  const g = (kat, j) => { const R = k.rows.filter(r => (r.b.kategori === 'kemasan') === (kat === 'kemasan')); if (R.length) { L.push('', j + ':'); R.forEach(r => L.push(`• ${r.b.nama}: ${fQ(r.siap)} ${satP(r.b)}${r.pack ? ` → beli ${kbBeli(r)}` : ''}`)); } };
  g('bahan', 'Bahan baku'); g('kemasan', 'Kemasan & pelengkap'); L.push('', 'Perkiraan belanja: ' + rp(k.total));
  return L.join('\n');
}
 function kebutAct(T, a, S) { // aksi tombol kartu; true bila dikenali
 if (a === 'kbcopy') { api.copy(kebutTeks(T, (T.nama || T.acara || 'acara') + (T.tanggal || T.tglEv ? ' (' + fDate(T.tanggal || T.tglEv) + ')' : ''), S)); toast('Daftar belanja disalin. Tempel di WhatsApp atau catatan.'); return true; }
  if (a === 'kbreset') { (S || T).bahanEdit = {}; dirty = true; return true; }
  return false;
}
const kebutBersih = T => { const e = {}; for (const k in (T.bahanEdit || {})) if (String(T.bahanEdit[k]).trim() !== '' && byId('bahan', k)) e[k] = String(T.bahanEdit[k]).trim(); if (Object.keys(e).length) T.bahanEdit = e; else delete T.bahanEdit; if (!String(T.cadangan || '').trim()) delete T.cadangan; };
// Penyunting komposisi menu & perkiraan biaya (dipakai form Event dan Penawaran)
function kompSiap(T) { if (!Array.isArray(T.komposisi) || !T.komposisi.length) T.komposisi = clone(kompBersih((byId('paket', T.paketId) || {}).komposisi)); if (!T.komposisi.length) T.komposisi.push({ menuId: '', cup: '' }); }
function kompStatus(T) {
  const pk = byId('paket', T.paketId); if (!pk) return '';
  const tot = kompBersih(T.komposisi).reduce((s, k) => s + num(k.cup), 0), pp = hitPaket(pk).cup;
  return `<div class="row">${kompKhusus(T) ? `<span class="chip warn">Diubah untuk acara ini</span><span class="mini">Paket aslinya: ${esc(kompTxt(pk.komposisi) || '—')}</span><span class="sp"></span><button class="btn sm ghost" data-a="resetk">Kembalikan ke komposisi paket</button>` : '<span class="chip ok">Sama dengan komposisi paket</span>'}</div>
    ${pp && tot && tot !== pp ? `<div class="box warn" style="margin-top:8px">Total komposisi <b>${tot} pax</b>, sedangkan paket ${pp} pax. Harga tetap harga kesepakatan; modal bahan dihitung dari ${tot} pax.</div>` : ''}`;
}
function kompEditor(T) {
  const pk = byId('paket', T.paketId);
  if (!pk) return '<p class="hint" style="margin:0">Pilih paket dulu. Komposisi menu awalnya ikut paket, lalu bisa diubah untuk acara ini.</p>';
  kompSiap(T);
  const ms = menuJual().filter(m => m.aktif !== false || T.komposisi.some(k => k.menuId === m.id)).sort((a, b) => a.nama.localeCompare(b.nama));
  return `<p class="hint" style="margin:0">Mis. 100 pax isi 80 Kopi Susu + 20 Americano. Harga tetap harga paket; yang berubah perkiraan modal bahan, sebaran pax bonus promo, dan isi awal Closing.</p>
    <div class="lines">${T.komposisi.map((k, i) => `<div class="ln" style="grid-template-columns:minmax(0,1fr) 120px 40px"><label>Menu<select data-f="komposisi.${i}.menuId"><option value="">— pilih menu —</option>${ms.map(m => opt(m.id, m.nama, k.menuId === m.id)).join('')}</select></label><label>Jumlah pax${inp('komposisi.' + i + '.cup', k.cup, 'data-t="int" inputmode="numeric"')}</label><button class="btn x" data-a="rmk" data-i="${i}" aria-label="Hapus baris">×</button></div>`).join('')}</div>
    <div class="row"><button class="btn sm" data-a="addk">+ Menu</button></div><div id="kompst">${kompStatus(T)}</div>`;
}
function estEditor(T, percup) {
  T.estBiaya = T.estBiaya || [];
  return `<p class="hint" style="margin:0">Biaya di luar bahan baku${percup ? ' (sewa booth sudah dihitung terpisah)' : ''}: transport, es batu, tol, parkir, peralatan dadakan, dll. Biaya tetap terisi dari template di Pengaturan. Saat Closing, baris ini jadi isi awal untuk angka aktual.</p>
    <div class="lines">${T.estBiaya.map((b, i) => `<div class="ln" style="grid-template-columns:minmax(0,1fr) 150px 40px"><label>Keterangan${inp('estBiaya.' + i + '.ket', b.ket, 'placeholder="mis. tol, parkir, beli termos"')}</label><label>Perkiraan (Rp)${inRp('estBiaya.' + i + '.n', b.n)}</label><button class="btn x" data-a="rme" data-i="${i}" aria-label="Hapus biaya">×</button></div>`).join('') || '<p class="hint" style="margin:0">Belum ada perkiraan biaya.</p>'}</div>
    <div class="row"><button class="btn sm" data-a="adde">+ Biaya</button><button class="btn sm ghost" data-a="tple">Ambil biaya tetap dari template</button></div>`;
}
// Aksi bersama penyunting di atas; kembalikan true bila aksi dikenali
function kompEstAct(T, a, b) {
  if (a === 'addk') { kompSiap(T); T.komposisi.push({ menuId: '', cup: '' }); return true; }
  if (a === 'rmk') { kompSiap(T); T.komposisi.splice(+b.dataset.i, 1); if (!T.komposisi.length) T.komposisi.push({ menuId: '', cup: '' }); return true; }
  if (a === 'resetk') { T.komposisi = []; kompSiap(T); return true; }
  if (a === 'adde') { T.estBiaya = T.estBiaya || []; T.estBiaya.push({ ket: '', n: '' }); return true; }
  if (a === 'rme') { T.estBiaya.splice(+b.dataset.i, 1); return true; }
  if (a === 'tple') { T.estBiaya = T.estBiaya || []; const ada = new Set(T.estBiaya.map(x => normNm(x.ket))); const baru = estDariTpl().filter(x => !ada.has(normNm(x.ket))); T.estBiaya.push(...baru); toast(baru.length ? baru.length + ' biaya tetap ditambahkan dari template.' : 'Semua biaya tetap dari template sudah ada.'); return true; }
  return false;
}
// Bersihkan sebelum simpan: komposisi disimpan hanya bila berbeda dari paket
function kompEstBersih(T) { if (kompKhusus(T)) T.komposisi = kompBersih(T.komposisi); else delete T.komposisi; T.estBiaya = (T.estBiaya || []).filter(b => (b.ket || '').trim() || num(b.n)).map(b => ({ ket: (b.ket || '').trim(), n: String(num(b.n) || '') })); }
function promoBox(T) {
  const c = promoCocok(T), P = promoOf(T);
  if (!c.length && !P) return `<div class="box info">Tidak ada promo yang cocok untuk paket, sumber deal, dan tanggal deal ini.</div>`;
  return `<div class="box ${P ? 'ok' : 'info'}">${P ? `Promo berlaku: <b>${esc(P.pr.nama)}</b> – ${esc(promoTxt(P.pr))}${P.v.rp ? ' (senilai ' + rp(P.v.rp) + ')' : ''}.${P.pr.untukKode ? ' Khusus kode Duta: deal + DP sampai ' + fDate(plusBulan(T.konsultasiAwal, num(P.pr.bulanKode) || 1)) + '.' : ''}` : 'Promo tidak dipakai.'}${c.length > 1 ? `<div class="mini">Promo lain yang juga cocok (tidak digabung, hanya yang terbesar berlaku): ${c.slice(1).map(x => esc(x.pr.nama)).join(', ')}.</div>` : ''}</div>
    ${P && P.pr.bentuk === 'cup' && num(P.pr.alt4oz) ? `<label class="chk" style="margin-top:6px"><input type="checkbox" data-f="promoAlt"${T.promoAlt ? ' checked' : ''}> Ganti bonus menjadi ${num(P.pr.alt4oz)} cup 4 oz (khusus acara non-wedding)</label>` : ''}
    <label class="chk" style="margin-top:6px"><input type="checkbox" data-f="promoOff"${T.promoOff ? ' checked' : ''}> Tanpa promo</label>`;
}
const sumberList = () => `<datalist id="dl-sumber">${[...new Set(D.promo.map(p => (p.sumber || '').trim()).filter(Boolean).concat(D.events.map(e => (e.sumberDeal || '').trim()).filter(Boolean)))].map(s => `<option value="${esc(s)}">`).join('')}</datalist>`;
function promoStat(pr) {
  const evs = D.events.filter(e => e.promoId === pr.id && e.status !== 'batal');
  let cup = 0, pot = 0, nilai = 0;
  evs.forEach(e => { const v = promoNilai(pr, dasarHarga(e), byId('paket', e.paketId)); cup += v.cup; pot += v.pot; const inv = evInvoice(e); nilai += inv ? invTot(inv) : linesTot(dealLines(e)); });
  return { evs, cup, pot, nilai };
}

ROUTES['commerce/promo'] = id => {
  const ex = id && id !== 'baru' ? byId('promo', id) : null;
  const editing = id === 'baru' || !!ex;
  F = editing ? (ex ? clone(ex) : { id: '', nama: '', bentuk: 'cup', nilai: '', paketIds: [], sumber: '', dari: '', sampai: '', aktif: true, catatan: '' }) : null;
  if (F) F.paketIds = F.paketIds || [];
  draw();
  function draw() {
    const arr = [...D.promo].sort((a, b) => (b.aktif !== false) - (a.aktif !== false) || a.nama.localeCompare(b.nama));
    const pkNama = pr => (pr.paketIds || []).length ? pr.paketIds.map(i => (byId('paket', i) || { nama: '?' }).nama).join(', ') : 'Semua paket';
    const periode = pr => pr.dari || pr.sampai ? (pr.dari ? fDate(pr.dari, 1) : '…') + ' – ' + (pr.sampai ? fDate(pr.sampai, 1) : '…') : 'Kapan saja';
    const habis = pr => pr.sampai && pr.sampai < today();
    $('#view').innerHTML = head('Commerce', 'Promo', 'Bonus untuk deal paket. Promo tidak digabung: bila satu deal memenuhi beberapa promo, hanya promo terbesar yang berlaku. Promo otomatis masuk ke penawaran, event, invoice, dan closing.', '<a class="btn pri" href="#/commerce/promo/baru">+ Promo baru</a>') + `
    <div class="split"><div>${lst('promo', { unit: 'promo',
      rows: arr,
      groups: [{ def: 'semua', opts: [['semua', 'Semua'], ['aktif', 'Aktif', pr => pr.aktif !== false && !habis(pr)], ['lewat', 'Lewat periode', pr => pr.aktif !== false && habis(pr)], ['non', 'Nonaktif', pr => pr.aktif === false]] }],
      cari: pr => [pr.nama, pr.sumber, pkNama(pr)].join(' '), ph: 'Cari promo…', sort: ['nama', 1],
      cols: [{ k: 'nama', l: 'Promo', v: pr => pr.nama }, { k: 'paket', l: 'Berlaku untuk', v: pkNama }, { k: 'dari', l: 'Periode deal', v: pr => pr.dari || pr.sampai || '', d0: -1 }, { k: 'pakai', l: 'Dipakai', r: 1, v: pr => promoStat(pr).evs.length, d0: -1 }, { k: 'bonus', l: 'Bonus diberikan', r: 1, v: pr => { const st = promoStat(pr); return st.cup || st.pot || null; }, d0: -1 }],
      row: pr => { const st = promoStat(pr); return `<tr class="click" data-go="#/commerce/promo/${esc(pr.id)}"><td><b>${esc(pr.nama)}</b><div class="mini">${esc(promoTxt(pr))}</div>${pr.aktif === false ? '<span class="chip dark">Nonaktif</span>' : habis(pr) ? '<span class="chip">Lewat periode</span>' : '<span class="chip ok">Aktif</span>'}</td><td>${esc(pkNama(pr))}<div class="mini">${pr.sumber ? 'Deal dari: ' + esc(pr.sumber) : 'Deal dari mana saja'}</div></td><td>${periode(pr)}</td><td class="r">${st.evs.length} event<div class="mini">${st.nilai ? 'nilai deal ' + rp(st.nilai) : ''}</div></td><td class="r">${st.cup ? st.cup + ' pax' : ''}${st.cup && st.pot ? '<br>' : ''}${st.pot ? rp(st.pot) : ''}${!st.cup && !st.pot ? '—' : ''}</td></tr>`; },
      empty0: '<div class="empty">Belum ada promo. Contoh: “Gratis 50 pax – deal di Wedding Showcase”, “Gratis 100 pax untuk paket 200 pax”.</div>'
    })}
    ${ex ? (() => { const st = promoStat(ex); return st.evs.length ? `<h2 style="margin-top:16px">Event yang memakai promo ini</h2><table class="tbl"><tbody>${st.evs.map(e => `<tr class="click" data-go="#/commerce/event/${esc(e.id)}"><td>${fDate(e.tanggal, 1)}</td><td><b>${esc(e.nama)}</b><div class="mini">${esc(e.eo || '')}</div></td><td>${evChip(e)}</td></tr>`).join('')}</tbody></table>` : ''; })() : ''}</div>
    <div class="sticky">${editing ? `<div class="grid"><fieldset><legend>${ex ? 'Ubah promo' : 'Promo baru'}</legend>
      <label>Nama promo${inp('nama', F.nama, 'placeholder="mis. Wedding Showcase – gratis 50 pax"')}</label>
      <div class="f2"><label>Bentuk bonus<select data-f="bentuk">${Object.entries(BENTUK).map(([k, v]) => opt(k, v, F.bentuk === k)).join('')}</select></label>
      <label>${F.bentuk === 'cup' ? 'Jumlah pax gratis' : F.bentuk === 'persen' ? 'Potongan (%)' : F.bentuk === 'bonus' ? 'Perkiraan biaya bonus ke Monza (Rp)' : 'Potongan (Rp)'}${F.bentuk === 'rp' || F.bentuk === 'bonus' ? inRp('nilai', F.nilai) : inp('nilai', F.nilai, 'inputmode="decimal"')}</label></div>
      ${F.bentuk === 'cup' ? `<label>Alternatif acara non-wedding: jumlah cup 4 oz <span class="mini">(opsional, mis. 50)</span>${inp('alt4oz', F.alt4oz || '', 'data-t="int" inputmode="numeric" placeholder="kosong = tidak ada"')}</label>` : ''}
      ${F.bentuk === 'bonus' ? `<label>Isi bonus (tampil di penawaran &amp; invoice)${inp('isiBonus', F.isiBonus || '', 'placeholder="mis. Stiker custom nama pasangan"')}</label><p class="hint" style="margin:0">Bonus berupa barang/layanan, ditulis sebagai baris Rp 0. Perkiraan biayanya mengurangi perkiraan laba; biaya sebenarnya dicatat di Closing.</p>` : ''}
      <div><div class="mini" style="font-weight:700;margin-bottom:6px">Berlaku untuk paket (kosongkan = semua paket)</div>
        ${D.paket.length ? `<div class="f2">${D.paket.map(p => `<label class="chk"><input type="checkbox" data-pk="${esc(p.id)}"${F.paketIds.includes(p.id) ? ' checked' : ''}> ${esc(p.nama)}</label>`).join('')}</div>` : '<p class="hint">Belum ada paket.</p>'}</div>
      <label>Syarat sumber deal (kosongkan = deal dari mana saja)${inp('sumber', F.sumber, 'list="dl-sumber" placeholder="mis. Wedding Showcase"')}</label>${sumberList()}
      <div class="f2"><label>Deal mulai tanggal${inp('dari', F.dari, 'type="date"')}</label><label>Deal sampai tanggal${inp('sampai', F.sampai, 'type="date"')}</label></div>
      <label class="chk"><input type="checkbox" data-f="untukKode"${F.untukKode ? ' checked' : ''}> Khusus klien yang memakai kode Duta Monza (kondisi 2 promo booking awal)</label>
      ${F.untukKode ? `<label>Batas deal + DP: berapa bulan sejak konsultasi pertama${inp('bulanKode', F.bulanKode || '1', 'data-t="int" inputmode="numeric"')}</label><p class="hint" style="margin:0">Tanpa kode: buat promo terpisah dengan tanggal deal 1 Jan–28 Feb 2027 (kondisi 1). Promo kode berlaku sepanjang rentang tanggal di atas.</p>` : ''}
      <label class="chk"><input type="checkbox" data-f="aktif"${F.aktif !== false ? ' checked' : ''}> Promo aktif</label>
      <label>Catatan${inp('catatan', F.catatan)}</label>
      <p class="hint">Sumber deal dicocokkan dengan kolom “Sumber deal” di penawaran/event (cukup mengandung kata yang sama, huruf besar-kecil diabaikan). Nilai promo gratis pax dihitung dari harga paket per pax, untuk menentukan promo terbesar.</p>
    </fieldset><div class="row"><button class="btn pri" data-a="save">Simpan promo</button><a class="btn" href="#/commerce/promo">Tutup</a><span class="sp"></span>${ex ? '<button class="btn danger" data-a="del">Hapus</button>' : ''}</div></div>`
      : '<div class="card flat"><h3>Cara kerja</h3><p class="hint" style="margin:0">Saat membuat penawaran atau event paket, isi “Sumber deal” dan tanggal deal. Promo yang cocok dipilih otomatis (yang terbesar). Gratis pax tampil sebagai baris bonus Rp 0 di invoice dan ikut dihitung di modal; potongan tampil sebagai baris minus di invoice.</p></div>'}</div></div>`;
  }
  V.input = e => {
    const el = e.target;
    if (el.dataset.pk) { const i = el.dataset.pk; F.paketIds = el.checked ? [...new Set([...F.paketIds, i])] : F.paketIds.filter(x => x !== i); dirty = true; return; }
    if (!el.dataset.f || !F) return; bindVal(el);
    if (el.dataset.f === 'bentuk') { F.nilai = ''; const s = $('#main').scrollTop; draw(); $('#main').scrollTop = s; }
    if (el.dataset.f === 'untukKode') { const s = $('#main').scrollTop; draw(); $('#main').scrollTop = s; }
  };
  V.act = async (a, b) => {
    if (a === 'save') {
      if (!F.nama.trim()) { toast('Isi nama promo dulu.', 1); return; }
      if (!F.untukKode) { delete F.untukKode; delete F.bulanKode; } else F.bulanKode = String(num(F.bulanKode) || 1);
      if (F.bentuk !== 'bonus' && !(F.bentuk === 'persen' ? dec(F.nilai) : num(F.nilai))) { toast('Isi nilai promo.', 1); return; }
      if (F.bentuk !== 'cup') delete F.alt4oz; if (F.bentuk !== 'bonus') delete F.isiBonus;
      if (F.dari && F.sampai && F.sampai < F.dari) { toast('Tanggal sampai sebelum tanggal mulai.', 1); return; }
      const isNew = !ex; if (isNew) F.id = uid('PR');
      const r = await put('promo', F, isNew);
      if (!r.ok) { saveErr(r, 'Promo'); if (r.code === 'conflict') { await loadAll(); dirty = false; rerender(); } return; }
      dirty = false; toast('Promo tersimpan.'); go('#/commerce/promo');
    }
    if (a === 'del') {
      const n = D.events.filter(e => e.promoId === F.id).length + D.penawaran.filter(p => p.promoId === F.id).length;
      if (n) { toast('Promo dipakai di ' + n + ' event/penawaran, jadi tidak dihapus. Jadikan nonaktif saja.', 1); return; }
      if (!sure(b, 'Yakin hapus?')) return; const r = await del('promo', ex); if (!r.ok) { saveErr(r, 'Promo'); return; }
      dirty = false; toast('Promo dihapus.'); go('#/commerce/promo');
    }
  };
  V.onData = () => { if (!dirty) rerender(); };
};

// ---- Klien / EO ----
ROUTES['commerce/klien'] = id => {
  const ex = id && id !== 'baru' ? byId('klien', id) : null;
  if (id && id !== 'baru' && !ex) { go('#/commerce/klien'); return; }
  const editing = id === 'baru' || !!ex;
  F = editing ? (ex ? clone(ex) : { id: '', nama: '', jenis: 'eo', pic: '', telp: '', email: '', ig: '', alamat: '', catatan: '' }) : null;
  function calon() { // nama EO dari event & invoice lama yang belum ada di daftar
    const m = new Map();
    const add = (nm, pic, telp, tgl) => { const k = normNm(nm); if (!k || klienByNama(nm)) return; const o = m.get(k); if (!o || String(tgl || '') > String(o.tgl || '')) m.set(k, { nama: String(nm).trim(), pic: pic || (o && o.pic) || '', telp: telp || (o && o.telp) || '', tgl }); };
    D.events.forEach(e => add(e.eo, e.pic, e.telp, e.tanggal)); D.invoices.forEach(x => add(x.eo, x.pic, x.telp, x.tgl));
    return [...m.values()];
  }
  draw();
  function draw() {
    const cl = calon();
    let left;
    if (ex) {
      const d = klienData(ex);
      left = `<div class="g3" style="grid-template-columns:repeat(4,minmax(0,1fr))"><div class="card kpi"><span>Event</span><b>${d.evs.length}</b></div><div class="card kpi"><span>Total tagihan</span><b>${rp(d.tagihan)}</b></div><div class="card kpi"><span>Sudah dibayar</span><b>${rp(d.dibayar)}</b></div><div class="card kpi"><span>Sisa tagihan</span><b class="${d.sisa ? 'neg' : ''}">${rp(d.sisa)}</b></div></div>
      <div class="row" style="margin:12px 0"><a class="btn pri" href="#/commerce/penawaran/baru?klien=${encodeURIComponent(ex.id)}">+ Penawaran untuk klien ini</a><a class="btn" href="#/commerce/event/baru?klien=${encodeURIComponent(ex.id)}">+ Event untuk klien ini</a></div>
      <h2>Riwayat event</h2>${d.evs.length ? `<table class="tbl"><tbody>${d.evs.map(e => { const inv = evInvoice(e); return `<tr class="click" data-go="#/commerce/event/${esc(e.id)}"><td>${fDate(e.tanggal, 1)}</td><td><b>${esc(e.nama)}</b><div class="mini">${esc(e.id)}</div></td><td>${jenisChip(e.jenis)}</td><td>${evChip(e)}${inv ? ' ' + invChip(inv) : ''}</td></tr>`; }).join('')}</tbody></table>` : '<div class="empty">Belum ada event.</div>'}
      <h2 style="margin-top:16px">Invoice</h2>${d.invs.length ? `<table class="tbl"><thead><tr><th>Invoice</th><th>Acara</th><th class="r">Tagihan</th><th class="r">Sisa</th><th></th></tr></thead><tbody>${d.invs.map(x => `<tr class="click" data-go="#/finance/invoice?open=${encodeURIComponent(x.no)}"><td><b>${esc(x.no)}</b></td><td>${esc(x.acara || '')}</td><td class="r">${rp(invTot(x))}</td><td class="r">${x.batal ? '—' : rp(Math.max(0, invTot(x) - invPaid(x)))}</td><td>${invChip(x)}</td></tr>`).join('')}</tbody></table>` : '<div class="empty">Belum ada invoice.</div>'}
      <h2 style="margin-top:16px">Penawaran</h2>${d.pns.length ? `<table class="tbl"><tbody>${d.pns.map(p => `<tr class="click" data-go="#/commerce/penawaran/${esc(p.id)}"><td>${fDate(p.tgl, 1)}</td><td><b>${esc(p.id)}</b><div class="mini">${esc(p.acara || '')}</div></td><td class="r">${pnTotTxt(p)}</td><td>${pnChip(p)}</td></tr>`).join('')}</tbody></table>` : '<div class="empty">Belum ada penawaran.</div>'}`;
    } else {
      const arr = [...D.klien].map(k => ({ k, d: klienData(k) })).sort((a, b) => a.k.nama.localeCompare(b.k.nama));
      left = `${cl.length ? `<div class="box info" style="margin-bottom:12px"><b>${cl.length} nama EO/klien</b> dari event & invoice lama belum ada di daftar (${cl.slice(0, 6).map(c => esc(c.nama)).join(', ')}${cl.length > 6 ? ', …' : ''}). <button class="btn sm" data-a="ambil">Tambahkan semua</button></div>` : ''}
      ${lst('klien', { unit: 'klien',
        rows: arr, cari: ({ k }) => [k.nama, k.pic, k.telp, k.email, k.ig].join(' '), ph: 'Cari nama, PIC, WA…', sort: ['nama', 1],
        cols: [{ k: 'nama', l: 'Klien / EO', v: x => x.k.nama }, { k: 'pic', l: 'Kontak', v: x => x.k.pic || '' }, { k: 'ev', l: 'Event', r: 1, v: x => x.d.evs.length, d0: -1 }, { k: 'tag', l: 'Total tagihan', r: 1, v: x => x.d.tagihan || null, d0: -1 }, { k: 'sisa', l: 'Sisa', r: 1, v: x => x.d.sisa || null, d0: -1 }, { k: 'akhir', l: 'Event terakhir', v: x => x.d.evs[0] ? x.d.evs[0].tanggal : '', d0: -1 }],
        row: ({ k, d }) => `<tr class="click" data-go="#/commerce/klien/${esc(k.id)}"><td><b>${esc(k.nama)}</b><div class="mini">${esc(JENIS_KL[k.jenis] || '')}</div></td><td>${esc(k.pic || '')}<div class="mini">${esc(k.telp || '')}</div></td><td class="r">${d.evs.length}</td><td class="r">${d.tagihan ? rp(d.tagihan) : '—'}</td><td class="r ${d.sisa ? 'neg' : ''}">${d.sisa ? rp(d.sisa) : '—'}</td><td>${d.evs[0] ? fDate(d.evs[0].tanggal, 1) : '—'}</td></tr>`,
        empty0: '<div class="empty">Belum ada klien/EO.</div>'
      })}`;
    }
    $('#view').innerHTML = head('Commerce', ex ? esc(ex.nama) : 'Klien / EO', ex ? esc(JENIS_KL[ex.jenis] || '') : 'Daftar EO dan klien beserta riwayat event, invoice, dan penawarannya.', ex ? '<a class="btn" href="#/commerce/klien">Kembali ke daftar</a>' : '<a class="btn pri" href="#/commerce/klien/baru">+ Klien baru</a>') + `
    <div class="split"><div>${left}</div>
    <div class="sticky">${editing ? `<div class="grid"><fieldset><legend>${ex ? 'Data klien' : 'Klien baru'}</legend>
      <label>Nama EO / klien${inp('nama', F.nama, 'placeholder="mis. Bloom Wedding Organizer"')}</label>
      <label>Jenis<select data-f="jenis">${Object.entries(JENIS_KL).map(([k, v]) => opt(k, v, F.jenis === k)).join('')}</select></label>
      <div class="f2"><label>Nama PIC${inp('pic', F.pic)}</label><label>No. WA / telepon${inp('telp', F.telp, 'inputmode="tel"')}</label></div>
      <div class="f2"><label>Instagram${inp('ig', F.ig)}</label><label>Email${inp('email', F.email, 'type="email"')}</label></div>
      <label>Alamat${inp('alamat', F.alamat)}</label>
      <label>Catatan<textarea data-f="catatan" placeholder="mis. biasa minta invoice H-30, suka paket 200 pax">${esc(F.catatan)}</textarea></label>
    </fieldset><div class="row"><button class="btn pri" data-a="save">Simpan</button><a class="btn" href="#/commerce/klien">Tutup</a><span class="sp"></span>${ex ? '<button class="btn danger" data-a="del">Hapus</button>' : ''}</div>
    ${ex ? '<p class="hint">Mengubah nama di sini tidak mengubah nama di invoice yang sudah terbit.</p>' : ''}</div>` : '<div class="card flat"><h3>Dipakai di mana?</h3><p class="hint" style="margin:0">Di Event dan Penawaran, pilih klien dari daftar agar nama, PIC, dan nomor WA terisi otomatis dan riwayatnya terkumpul di sini.</p></div>'}</div></div>`;
  }
  V.act = async (a, b) => {
    if (a === 'ambil') {
      const cl = calon(); let n = 0;
      for (const c of cl) { const r = await put('klien', { id: uid('KL'), nama: c.nama, jenis: 'eo', pic: c.pic, telp: c.telp, email: '', ig: '', alamat: '', catatan: '' }, true); if (r.ok) n++; }
      toast(n + ' klien/EO ditambahkan.'); rerender();
    }
    if (a === 'save') {
      if (!F.nama.trim()) { toast('Isi nama klien dulu.', 1); return; }
      const dup = klienByNama(F.nama); if (dup && dup.id !== F.id) { toast('Nama ini sudah ada di daftar.', 1); return; }
      const isNew = !ex; if (isNew) F.id = uid('KL');
      const r = await put('klien', F, isNew);
      if (!r.ok) { saveErr(r, 'Klien'); if (r.code === 'conflict') { await loadAll(); dirty = false; rerender(); } return; }
      dirty = false; toast('Klien tersimpan.'); go('#/commerce/klien/' + r.rec.id);
    }
    if (a === 'del') {
      const d = klienData(ex);
      if (d.evs.length || d.pns.length) { toast('Klien ini punya ' + d.evs.length + ' event dan ' + d.pns.length + ' penawaran, jadi tidak dihapus. Hapus dulu event dan penawarannya.', 1); return; }
      if (!sure(b, 'Yakin hapus?')) return; const r = await del('klien', ex); if (!r.ok) { saveErr(r, 'Klien'); return; }
      dirty = false; toast('Klien dihapus.'); go('#/commerce/klien');
    }
  };
  V.onData = () => { if (!dirty) rerender(); };
};

// ---- Penawaran Harga ----
const PN_ST = { draf: 'Draf', dikirim: 'Dikirim', diterima: 'Diterima (jadi event)', ditolak: 'Ditolak / batal' };
const pnLewat = p => ['draf', 'dikirim'].includes(p.status || 'draf') && p.berlaku && p.berlaku < today();
const pnChip = p => pnLewat(p) ? '<span class="chip warn">Lewat masa berlaku</span>' : p.status === 'diterima' ? '<span class="chip ok">Diterima</span>' : p.status === 'ditolak' ? '<span class="chip dark">Ditolak</span>' : p.status === 'dikirim' ? '<span class="chip red">Dikirim</span>' : '<span class="chip">Draf</span>';
function nextPnId(tgl) { const d = tgl || today(); const pre = 'PN-' + d.slice(2, 4) + d.slice(5, 7) + '-'; const max = D.penawaran.filter(x => (x.id || '').startsWith(pre)).reduce((m, x) => Math.max(m, num(x.id.slice(pre.length))), 0); return pre + pad(max + 1, 3); }
const plusHari = (s, n) => { const [y, m, d] = s.split('-').map(Number); return ymd(new Date(y, m - 1, d + n)); };
let LOGO_URL = '';
async function logoUrl() {
  if (LOGO_URL) return LOGO_URL;
  try { const b = await (await fetch('img/logo-cream.png')).blob(); LOGO_URL = await new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(b); }); } catch (e) { LOGO_URL = ''; }
  return LOGO_URL;
}
const profil = () => ({ ...PDEF, ...(PROF.data || {}) });
function pnWa(p) {
  const P = profil();
  if (p.jenis === 'percup') { const K = pnKetentuan(p); return `Halo ${p.pic || p.eo || ''},\n\nBerikut penawaran ${P.nama} untuk ${p.acara || 'acara Anda'}${p.tglEv ? ' (' + fDate(p.tglEv) + (p.lokasi ? ', ' + p.lokasi : '') + ')' : p.lokasi ? ' (' + p.lokasi + ')' : ''}.\n\nMenu & harga per cup:\n${pnMenus(p).map(m => '• ' + m.nama + ': ' + (num(m.harga) ? rp(num(m.harga)) : '-')).join('\n')}${K.length ? '\n\nKetentuan kerja sama:\n' + K.map(x => '• ' + x).join('\n') : ''}${p.catatan ? '\n\n' + p.catatan : ''}\n\nNomor penawaran: ${p.id}${p.berlaku ? '\nBerlaku sampai: ' + fDate(p.berlaku) : ''}\n\nTerima kasih 🙏\n${P.nama}`; }
  const L = dealLines(p), tot = linesTot(L);
  return `Halo ${p.pic || p.eo || ''},\n\nBerikut penawaran ${P.nama} untuk ${p.acara || 'acara Anda'}${p.tglEv ? ' (' + fDate(p.tglEv) + (p.lokasi ? ', ' + p.lokasi : '') + ')' : ''}:\n${L.map(it => '• ' + it.d + ': ' + (numS(it.h) < 0 ? '− ' + rp(-numS(it.h) * (num(it.q) || 1)) : numS(it.h) ? rp(numS(it.h) * (num(it.q) || 1)) : 'gratis')).join('\n')}\n\nTotal: ${rp(tot)}\nNomor penawaran: ${p.id}${p.berlaku ? '\nBerlaku sampai: ' + fDate(p.berlaku) : ''}\n\nTerima kasih 🙏\n${P.nama}`;
}
async function pnHtml(p) {
  const P = profil(), L = dealLines(p), tot = linesTot(L), logo = await logoUrl();
  const css = `@page{size:A4;margin:0}body{font-family:Helvetica,Arial,sans-serif;color:#2b1a14;font-size:12px;margin:0}.band{background:#BF1E1E;color:#FFF4E1;padding:26px 40px;display:flex;justify-content:space-between;align-items:center}.band img{height:54px}.ttl{text-align:right;font-weight:800;font-size:22px;letter-spacing:.06em}.ttl span{display:block;font-size:12px;font-weight:600;letter-spacing:0;opacity:.9}.wrap{padding:26px 40px}.meta{display:flex;gap:24px;margin-bottom:18px}.meta div{flex:1}.k{font-size:10px;text-transform:uppercase;letter-spacing:.1em;color:#7a6253;font-weight:700;display:block;margin-bottom:2px}h2{font-size:13px;color:#7A2A1F;margin:18px 0 6px}table{width:100%;border-collapse:collapse}th,td{padding:8px;border-bottom:1px solid #ecdcc4;text-align:left;vertical-align:top}th{background:#fbf1df;font-size:10px;text-transform:uppercase;letter-spacing:.06em}.r{text-align:right}.no{width:28px;color:#7a6253}.tot td{font-weight:800;font-size:14px;border-top:2px solid #2b1a14;border-bottom:0}.note{background:#fbf1df;border-radius:8px;padding:10px 12px;white-space:pre-wrap}.foot{margin-top:28px;display:flex;justify-content:space-between;align-items:flex-end}.foot .m{color:#7a6253;font-size:11px;line-height:1.6}.ttd{text-align:center;min-width:180px}.ttd b{display:block;margin-top:60px;border-top:1px solid #2b1a14;padding-top:4px}`;
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>${css}</style></head><body>
  <div class="band">${logo ? `<img src="${logo}" alt="">` : `<b style="font-size:22px">${esc(P.nama)}</b>`}<div class="ttl">PENAWARAN HARGA<span>${esc(p.id || '')}</span></div></div>
  <div class="wrap">
    <div class="meta"><div><span class="k">Tanggal</span><b>${fDate(p.tgl)}</b></div><div><span class="k">Berlaku sampai</span><b>${p.berlaku ? fDate(p.berlaku) : '—'}</b></div><div><span class="k">Kepada</span><b>${esc(p.eo || '—')}</b>${p.pic ? '<br>' + esc(p.pic) : ''}${p.telp ? '<br>' + esc(p.telp) : ''}</div></div>
    <div class="meta"><div><span class="k">Acara</span><b>${esc(p.acara || '—')}</b></div>${p.tglEv ? `<div><span class="k">Tanggal acara</span><b>${fDate(p.tglEv)}</b></div>` : ''}<div><span class="k">Lokasi</span><b>${esc(p.lokasi || '—')}</b></div></div>
    ${p.jenis === 'percup' ? `<h2>Menu &amp; harga per cup</h2>
    <table><tr><th class="no">No</th><th>Menu</th><th class="r">Harga / cup</th></tr>
    ${pnMenus(p).map((m, i) => `<tr><td class="no">${i + 1}</td><td>${esc(m.nama)}</td><td class="r">${num(m.harga) ? rp(num(m.harga)) : '—'}</td></tr>`).join('')}</table>
    ${pnKetentuan(p).length ? `<h2>Ketentuan kerja sama</h2><table>${pnKetentuan(p).map(x => `<tr><td>${esc(x)}</td></tr>`).join('')}</table>` : ''}` : `<h2>Rincian penawaran</h2>
    <table><tr><th class="no">No</th><th>Paket / item</th><th class="r">Jumlah</th></tr>
    ${L.map((it, i) => { const q = num(it.q) || 1, h = numS(it.h); return `<tr><td class="no">${i + 1}</td><td>${esc(it.d)}${q > 1 ? ` <span style="color:#7a6253">(${q} × ${rp(Math.abs(h))})</span>` : ''}</td><td class="r">${h < 0 ? '− ' + rp(-h * q) : h ? rp(h * q) : 'Gratis'}</td></tr>`; }).join('')}
    <tr class="tot"><td></td><td>Total</td><td class="r">${rp(tot)}</td></tr></table>`}
    ${sesiDetail(p) ? `<h2>Sesi layanan</h2><div class="note">${esc(sesiDetail(p))}</div>` : ''}
    ${p.catatan ? `<h2>Keterangan</h2><div class="note">${esc(p.catatan)}</div>` : ''}
    ${p.jenis !== 'percup' && (p.tgl || today()) >= atur().snkMulai ? `<h2>Syarat &amp; ketentuan</h2><ol style="margin:0;padding-left:18px;line-height:1.6">${atur().snk.map(x => `<li>${esc(x)}</li>`).join('')}</ol>` : ''}
    <div class="foot"><div class="m">${esc(P.nama)}<br>${P.wa ? 'WhatsApp ' + esc(P.wa) + '<br>' : ''}${P.ig ? 'Instagram ' + esc(P.ig) + '<br>' : ''}${esc(P.alamat || '')}</div><div class="ttd">Hormat kami,<b>${esc(P.nama)}</b></div></div>
  </div></body></html>`;
}

// V12: penawaran per cup (festival/bazar) – daftar harga per cup + sewa booth / bagi hasil, tanpa total tagihan
const pnMenus = p => (p.menuIds && p.menuIds.length ? p.menuIds.map(i => byId('menu', i)).filter(Boolean) : menuAktif());
const pnTotTxt = p => p.jenis === 'percup' ? '<span class="chip percup">Per cup</span>' : rp(linesTot(dealLines(p)));
const pnTotN = p => p.jenis === 'percup' ? null : linesTot(dealLines(p));
function pnKetentuan(p) { const L = []; if (num(p.sewaBooth)) L.push('Biaya sewa booth / tenant: ' + rp(num(p.sewaBooth))); if (bagiPct(p)) L.push('Bagi hasil untuk panitia: ' + fQ(bagiPct(p)) + '% dari total penjualan'); return L; }
function pnPercupFs(T, dis) {
  const ms = menuAktif().concat((T.menuIds || []).map(i => byId('menu', i)).filter(m => m && m.aktif === false));
  return `<fieldset${dis}><legend>Menu &amp; harga per cup</legend>
      ${ms.length ? `<div class="f2">${ms.map(m => `<label class="chk"><input type="checkbox" data-menu="${esc(m.id)}"${(T.menuIds || []).includes(m.id) ? ' checked' : ''}> ${esc(m.nama)} <span class="mini">${num(m.harga) ? rp(num(m.harga)) : 'harga belum diatur'}</span></label>`).join('')}</div>` : '<p class="hint">Belum ada menu aktif. Isi di Operation › Menu &amp; Resep.</p>'}
      <p class="hint" style="margin:0">Menu yang dicentang tampil di lembar penawaran beserta harga jualnya (dari Finance › HPP &amp; Harga Jual). Bila tidak dicentang satu pun, semua menu aktif dipakai.</p>
    </fieldset>
    <fieldset${dis}><legend>Kerja sama dengan panitia</legend>
      <div class="f2"><label>Biaya sewa booth / tenant (Rp)${inRp('sewaBooth', T.sewaBooth || '')}</label><label>Bagi hasil ke panitia (% dari penjualan)${inp('bagiHasil', T.bagiHasil || '', 'inputmode="decimal" placeholder="0"')}</label></div>
      <p class="hint" style="margin:0">Isi sesuai yang diminta/disepakati panitia (boleh salah satu atau keduanya). Tampil di lembar penawaran sebagai ketentuan kerja sama.</p>
    </fieldset>
    <fieldset${dis}><legend>Perkiraan cup terjual per menu (internal)</legend>
      <div class="f2">${pnMenus(T).map(m => `<label>${esc(m.nama)}${inp('targetCup.' + m.id, (T.targetCup || {})[m.id] || '', 'data-t="int" inputmode="numeric" placeholder="0"')}</label>`).join('')}</div>
      <p class="hint" style="margin:0">Total = target penjualan. Dipakai untuk skenario BEP & laba dan kebutuhan bahan; tidak tampil di PDF/WA.</p>
    </fieldset>`;
}

ROUTES['commerce/penawaran'] = (id, q) => {
  if (!id) return pnList(q);
  const ex = id !== 'baru' ? byId('penawaran', id) : null;
  if (id !== 'baru' && !ex) { go('#/commerce/penawaran'); return; }
  F = ex ? clone(ex) : { id: '', jenis: q.jenis === 'percup' ? 'percup' : 'paket', tgl: today(), berlaku: plusHari(today(), 14), status: 'draf', klienId: '', eo: '', pic: '', telp: '', acara: '', tglEv: '', lokasi: '', zonaId: atur().zonaBaru || '', paketId: '', harga: '', items: [], sumberDeal: '', promoId: '', promoOff: false, catatan: '', eventId: '', estBiaya: estDariTpl() };
  F.items = F.items || []; F.estBiaya = F.estBiaya || []; if (!F.jenis) F.jenis = 'paket'; F.menuIds = F.menuIds || []; F.targetCup = F.targetCup || {};
  if (!ex && q.klien) { F.klienId = q.klien; isiDariKlien(F); }
  if (!ex) setPromo(F);
  const kunci = () => !!F.eventId;
  draw();
  function draw() {
    const pakets = D.paket.filter(p => p.aktif !== false || p.id === F.paketId);
    const dis = kunci() ? ' disabled' : '';
    $('#view').innerHTML = head('Commerce › Penawaran Harga', ex ? esc(ex.id) : 'Penawaran baru', ex ? `${pnChip(ex)} ${esc(ex.acara || '')}` : 'Penawaran sebelum deal. Setelah klien setuju, tekan “Jadikan event” – lalu buat invoice dari event itu.', '<a class="btn" href="#/commerce/penawaran">Kembali ke daftar</a>') + `
    ${kunci() ? `<div class="box ok" style="margin-bottom:12px">Penawaran ini sudah menjadi event <a href="#/commerce/event/${esc(F.eventId)}">${esc(F.eventId)}</a>. Isi penawaran dikunci; perubahan dilakukan di event/invoice.</div>` : ''}
    <div class="split"><div class="grid">
      <fieldset${dis}><legend>Kepada</legend>
        <label>Klien / EO dari daftar${klienSel(F.klienId)}</label>
        <div class="f3"><label>Nama EO / klien${inp('eo', F.eo)}</label><label>Nama PIC${inp('pic', F.pic)}</label><label>No. WA / telepon${inp('telp', F.telp, 'inputmode="tel"')}</label></div>
        ${!F.klienId && F.eo && !klienByNama(F.eo) ? '<div class="row"><button class="btn sm" data-a="mkklien">Simpan “' + esc(F.eo) + '” ke daftar Klien/EO</button></div>' : ''}
      </fieldset>
      <fieldset${dis}><legend>Acara</legend>
        <div class="row"><span class="mini" style="font-weight:700">Jenis penawaran</span>
          <div class="seg" role="radiogroup" aria-label="Jenis penawaran">
            <label><input type="radio" name="pnjenis" data-f="jenis" value="paket"${F.jenis !== 'percup' ? ' checked' : ''}${ex ? ' disabled' : ''}><span>Paket (wedding/acara)</span></label>
            <label><input type="radio" name="pnjenis" data-f="jenis" value="percup"${F.jenis === 'percup' ? ' checked' : ''}${ex ? ' disabled' : ''}><span>Per cup (festival/bazar)</span></label>
          </div>${ex ? '<span class="mini">Jenis tidak bisa diubah setelah disimpan.</span>' : ''}</div>
        <label>Nama acara${inp('acara', F.acara, F.jenis === 'percup' ? 'placeholder="mis. Festival Kopi Bogor"' : 'placeholder="mis. Pernikahan Rina & Dimas"')}</label>
        <div class="f2"><label>Tanggal acara <span class="mini">(opsional – isi bila sudah pasti)</span>${inp('tglEv', F.tglEv, 'type="date"')}</label><label>Lokasi${inp('lokasi', F.lokasi)}</label></div>
        <p class="hint" style="margin:0">Tanggal acara baru wajib saat penawaran dijadikan event. Bila kosong, tidak tampil di PDF dan pesan WA.</p>
      </fieldset>
      ${F.jenis === 'percup' ? pnPercupFs(F, dis) : `<fieldset${dis}><legend>Paket, harga & promo</legend>
        <div class="f2"><label>Zona lokasi (harga all-in)${zonaSel(F.zonaId)}</label><div class="box info" style="align-self:end;margin:0">${zonaOf(F) ? `Zona ${esc(zonaOf(F).nama)}: harga paket ${numS(zonaOf(F).selisih) ? (numS(zonaOf(F).selisih) > 0 ? '+ ' : '− ') + rp(Math.abs(numS(zonaOf(F).selisih))) : 'standar'} · perkiraan transport ${rp(num(zonaOf(F).transport))} (internal)` : 'Tanpa zona: harga & transport diisi manual.'}</div></div>
        <div class="f2"><label>Paket booth<select data-f="paketId"><option value="">— pilih paket —</option>${pakets.map(p => opt(p.id, p.nama + (num(p.harga) ? ' · ' + rp(num(p.harga)) : ''), F.paketId === p.id)).join('')}</select></label><label>Harga paket ditawarkan (Rp)${inRp('harga', F.harga)}</label></div>
        <div class="mini" style="font-weight:700">Tambahan (opsional, mis. transport luar kota, jam tambahan)</div>
        <div class="lines">${F.items.map((it, i) => `<div class="ln" style="grid-template-columns:minmax(0,1fr) 70px 130px 40px"><label>Keterangan${inp('items.' + i + '.d', it.d)}</label><label>Qty${inp('items.' + i + '.q', it.q, 'data-t="int" inputmode="numeric"')}</label><label>Harga (Rp)${inRp('items.' + i + '.h', it.h)}</label><button class="btn x" data-a="rmi" data-i="${i}" aria-label="Hapus">×</button></div>`).join('')}</div>
        <div class="row"><button class="btn sm" data-a="addi">+ Tambahan</button></div>
        <div class="f2"><label>Sumber deal${inp('sumberDeal', F.sumberDeal, 'list="dl-sumber" placeholder="mis. Wedding Showcase, Instagram, referensi"')}</label><label>Tanggal penawaran (= tanggal deal)${inp('tgl', F.tgl, 'type="date"')}</label></div>${sumberList()}
        <div id="promo">${promoBox(F)}</div>
      </fieldset>
      <fieldset${dis}><legend>Komposisi menu acara ini</legend>${kompEditor(F)}</fieldset>
      ${sesiFs(F, dis)}${mitraFs(F, dis)}`}
      <fieldset${dis}><legend>Perkiraan biaya event (internal, tidak tampil di PDF)</legend>${estEditor(F, F.jenis === 'percup')}</fieldset>
      <fieldset${dis}><legend>Lain-lain</legend>
        <div class="f2"><label>Berlaku sampai${inp('berlaku', F.berlaku, 'type="date"')}</label><label>Status<select data-f="status">${Object.entries(PN_ST).filter(([k]) => k !== 'diterima' || F.status === 'diterima').map(([k, v]) => opt(k, v, (F.status || 'draf') === k)).join('')}</select></label></div>
        <label>Keterangan di lembar penawaran<textarea data-f="catatan" placeholder="${F.jenis === 'percup' ? 'mis. kebutuhan listrik 900 W, ukuran booth 3×3 m, 2 barista' : 'mis. termasuk 2 barista, durasi 4 jam; DP 50% untuk mengunci tanggal'}">${esc(F.catatan)}</textarea></label>
      </fieldset>
      <div class="row">${kunci() ? '' : '<button class="btn pri" data-a="save">Simpan penawaran</button>'}<button class="btn" data-a="pdf">Unduh PDF</button><button class="btn" data-a="wa">Salin pesan WA</button>${!kunci() && ex ? '<button class="btn" data-a="jadi">Jadikan event</button>' : ''}<span class="sp"></span>${ex && !kunci() ? '<button class="btn danger" data-a="del">Hapus</button>' : ''}</div>
    </div><div class="grid sticky"><div class="card" id="calc"></div><div class="card" id="kebut"></div></div></div>`;
    calc(true);
  }
  function calc(full) {
    const el = $('#calc'); if (!el) return;
    el.innerHTML = F.jenis === 'percup' ? skenarioCard(F) : perkiraanCard(F, 'Rincian & perkiraan laba');
    kebutSync(F, 'kebut', full, kunci());
  }
  V.calc = calc;
  V.input = e => {
    const el = e.target; if (!F) return;
    if (el.dataset.menu) { const mid = el.dataset.menu; F.menuIds = el.checked ? [...new Set([...(F.menuIds || []), mid])] : (F.menuIds || []).filter(x => x !== mid); dirty = true; redraw(); return; }
    if (!el.dataset.f) return; bindVal(el);
    const f = el.dataset.f;
    if (f === 'cadangan' || f.startsWith('bahanEdit.')) { kebutSync(F, 'kebut', false, kunci()); return; }
    if (f === 'klienId') { isiDariKlien(F); redraw(); return; }
    if (f === 'jenis') { setPromo(F); redraw(); return; }
    if (F.jenis === 'percup') { calc(f.startsWith('targetCup.') ? false : true); return; }
    if (f === 'zonaId') { terapkanZona(F); setPromo(F); redraw(); return; }
    if (f.startsWith('mitra.')) { if (mitraInput(F, f)) redraw(); else calc(); return; }
    if (f === 'duaSesi') { redraw(); return; }
    if (f === 'paketId') { const p = byId('paket', F.paketId); if (zonaOf(F)) terapkanZona(F); else if (p && !num(F.harga)) F.harga = String(num(p.harga) || ''); F.komposisi = []; }
    if (f.startsWith('komposisi.')) { const ks = $('#kompst'); if (ks) ks.innerHTML = kompStatus(F); }
    if (['paketId', 'harga', 'sumberDeal', 'tgl', 'konsultasiAwal', 'promoOff', 'promoAlt'].includes(f) || f.startsWith('items.')) { setPromo(F); if (f === 'paketId' || f === 'promoOff' || f === 'promoAlt') redraw(); else { const pe = $('#promo'); if (pe) pe.innerHTML = promoBox(F); } }
    calc();
  };
  function redraw() { const s = $('#main').scrollTop; draw(); $('#main').scrollTop = s; }
  async function simpan() {
    if (!F.eo.trim() && !F.acara.trim()) { toast('Isi nama EO/klien atau nama acara dulu.', 1); return false; }
    if (F.jenis === 'percup') {
      F.paketId = ''; F.harga = ''; F.items = []; F.promoId = ''; F.promoOff = false; delete F.komposisi;
      const tc = {}; for (const k in (F.targetCup || {})) if (num(F.targetCup[k])) tc[k] = String(num(F.targetCup[k])); F.targetCup = tc;
      if (!num(F.sewaBooth)) delete F.sewaBooth; if (!bagiPct(F)) delete F.bagiHasil; else F.bagiHasil = String(F.bagiHasil).trim();
      delete F.mitra; delete F.duaSesi; delete F.sesi; delete F.zonaId; delete F.promoAlt;
    } else { delete F.menuIds; delete F.targetCup; delete F.sewaBooth; delete F.bagiHasil; F.jenis = 'paket'; mitraBersih(F); sesiBersih(F); if (!F.zonaId) delete F.zonaId; if (!F.promoAlt) delete F.promoAlt; }
    { const me = F.jenis === 'paket' ? mitraCek(F) : ''; if (me) { toast(me, 1); return false; } }
    kompEstBersih(F); kebutBersih(F);
    const isNew = !ex && !F.id; if (isNew) F.id = nextPnId(F.tgl);
    let r = await put('penawaran', F, isNew || !F._rev);
    if (!r.ok && r.code === 'exists' && isNew) { await loadAll(); F.id = nextPnId(F.tgl); r = await put('penawaran', F, true); }
    if (!r.ok) { saveErr(r, 'Penawaran'); if (r.code === 'conflict') { await loadAll(); dirty = false; rerender(); } return false; }
    F = clone(r.rec); dirty = false; return true;
  }
  V.act = async (a, b) => {
    if (!kunci() && kompEstAct(F, a, b)) { dirty = true; redraw(); return; }
    if (a === 'kbcopy' || (a === 'kbreset' && !kunci())) { kebutAct(F, a); calc(true); return; }
    if (a === 'addi') { F.items.push({ d: '', q: '1', h: '' }); dirty = true; redraw(); }
    if (a === 'rmi') { F.items.splice(+b.dataset.i, 1); setPromo(F); dirty = true; redraw(); }
    if (a === 'mkklien') { if (await klienBaruDari(F)) { dirty = true; redraw(); } }
    if (a === 'save') { const baru = !ex; if (await simpan()) { toast('Penawaran tersimpan: ' + F.id); if (baru) go('#/commerce/penawaran/' + F.id); else rerender(); } }
    if (a === 'pdf') {
      if (!kunci() && (dirty || !ex)) { if (!(await simpan())) return; }
      const ok = await api.savePdf(await pnHtml(F), `Penawaran ${F.id} ${F.eo || ''}.pdf`.replace(/\s+/g, ' ').trim());
      if (ok) toast(window.MONZA_WEB ? 'Pilih “Simpan sebagai PDF” di jendela cetak untuk menyimpan penawaran.' : 'PDF penawaran tersimpan.');
      if (!ex) go('#/commerce/penawaran/' + F.id);
    }
    if (a === 'wa') { await api.copy(pnWa(F)); toast('Pesan WA disalin. Tempel di WhatsApp.'); }
    if (a === 'jadi') {
      if (!F.tglEv) { toast('Isi tanggal acara dulu (wajib untuk event), lalu tekan “Jadikan event” lagi.', 1); const t = $('[data-f="tglEv"]'); if (t) { t.scrollIntoView({ block: 'center' }); t.focus(); } return; }
      if (F.jenis !== 'percup' && !F.paketId && !num(F.harga)) { toast('Pilih paket atau isi harga dulu.', 1); return; }
      if (!sure(b, 'Yakin jadikan event?')) return;
      if (dirty && !(await simpan())) return;
      if (F.klienId === '' && F.eo && klienByNama(F.eo)) F.klienId = klienByNama(F.eo).id;
      const ev = F.jenis === 'percup' ? { id: nextEvId(F.tglEv), jenis: 'percup', nama: F.acara || ('Acara ' + (F.eo || '')), tanggal: F.tglEv, lokasi: F.lokasi, status: 'konfirmasi', catatan: F.catatan || '', klienId: F.klienId || '', eo: F.eo, pic: F.pic, telp: F.telp, paketId: '', harga: '', items: [], invoiceNo: '', sewaBooth: F.sewaBooth || '', menuIds: clone(F.menuIds || []), tglDeal: F.tgl, sumberDeal: F.sumberDeal || '', promoId: '', promoOff: false, penawaranId: F.id, estBiaya: clone(F.estBiaya || []), ...(bagiPct(F) ? { bagiHasil: F.bagiHasil } : {}), ...(Object.keys(F.targetCup || {}).length ? { targetCup: clone(F.targetCup) } : {}), ...(F.cadangan ? { cadangan: F.cadangan } : {}), ...(F.bahanEdit ? { bahanEdit: clone(F.bahanEdit) } : {}) }
        : { id: nextEvId(F.tglEv), jenis: 'paket', nama: F.acara || ('Acara ' + (F.eo || '')), tanggal: F.tglEv, lokasi: F.lokasi, status: 'konfirmasi', catatan: F.catatan || '', klienId: F.klienId || '', eo: F.eo, pic: F.pic, telp: F.telp, paketId: F.paketId, harga: F.harga, items: clone(F.items || []), invoiceNo: '', sewaBooth: '', menuIds: [], sumberDeal: F.sumberDeal || '', tglDeal: F.tgl, promoId: F.promoId || '', promoOff: !!F.promoOff, penawaranId: F.id, estBiaya: clone(F.estBiaya || []), ...(F.cadangan ? { cadangan: F.cadangan } : {}), ...(F.bahanEdit ? { bahanEdit: clone(F.bahanEdit) } : {}), ...(kompKhusus(F) ? { komposisi: kompBersih(F.komposisi) } : {}), ...(F.zonaId ? { zonaId: F.zonaId } : {}), ...(F.mitra ? { mitra: clone(F.mitra) } : {}), ...(F.duaSesi ? { duaSesi: true, sesi: clone(F.sesi || []) } : {}), ...(F.promoAlt ? { promoAlt: true } : {}), ...(F.konsultasiAwal ? { konsultasiAwal: F.konsultasiAwal } : {}) };
      let r = await put('events', ev, true);
      if (!r.ok && r.code === 'exists') { await loadAll(); ev.id = nextEvId(F.tglEv); r = await put('events', ev, true); }
      if (!r.ok) { saveErr(r, 'Event'); return; }
      const r2 = await put('penawaran', { ...F, status: 'diterima', eventId: r.rec.id }, false);
      if (!r2.ok) saveErr(r2, 'Penawaran');
      dirty = false; toast('Event ' + r.rec.id + ' dibuat.' + (ev.jenis === 'paket' ? ' Lanjutkan dengan “Buat invoice dari event ini”.' : '')); go('#/commerce/event/' + r.rec.id);
    }
    if (a === 'del') { if (!sure(b, 'Yakin hapus?')) return; const r = await del('penawaran', ex); if (!r.ok) { saveErr(r, 'Penawaran'); return; } dirty = false; toast('Penawaran dihapus.'); go('#/commerce/penawaran'); }
  };
  V.onData = () => { if (!dirty) rerender(); else staleCheck('penawaran', ex); };
};
function pnList(q) {
  if (q.f) { (LSTATE.penawaran || (LSTATE.penawaran = {})).f1 = q.f; lsSave(); }
  const st = p => p.status || 'draf';
  $('#view').innerHTML = head('Commerce', 'Penawaran Harga', 'Penawaran sebelum deal: paket (wedding/acara) atau per cup (festival/bazar). Penawaran yang disetujui dijadikan event; untuk paket, invoice dibuat dari event.', '<a class="btn pri" href="#/commerce/penawaran/baru">+ Penawaran baru</a>') + lst('penawaran', { unit: 'penawaran',
    rows: D.penawaran,
    groups: [{ def: 'semua', opts: [['semua', 'Paket & per cup'], ['paket', 'Paket', p => p.jenis !== 'percup'], ['percup', 'Per cup', p => p.jenis === 'percup']] }, { def: 'semua', opts: [['semua', 'Semua'], ['draf', 'Draf', p => st(p) === 'draf' && !pnLewat(p)], ['dikirim', 'Dikirim', p => st(p) === 'dikirim' && !pnLewat(p)], ['diterima', 'Diterima', p => st(p) === 'diterima'], ['ditolak', 'Ditolak', p => st(p) === 'ditolak'], ['lewat', 'Lewat masa berlaku', p => !!pnLewat(p)]] }],
    cari: p => [p.id, p.eo, p.pic, p.acara, p.lokasi].join(' '), ph: 'Cari nomor, klien, acara…', sort: ['tgl', -1],
    cols: [{ k: 'tgl', l: 'Nomor', v: p => String(p.tgl || '') + ' ' + p.id, d0: -1 }, { k: 'eo', l: 'Klien / acara', v: p => p.eo || p.acara || '' }, { k: 'tglEv', l: 'Tanggal acara', v: p => p.tglEv || '', d0: -1 }, { k: 'tot', l: 'Total', r: 1, v: pnTotN, d0: -1 }, { k: 'berlaku', l: 'Berlaku sampai', v: p => p.berlaku || '', d0: -1 }, { k: 'st', l: 'Status', v: p => pnLewat(p) ? 'lewat' : st(p) }],
    row: p => `<tr class="click" data-go="#/commerce/penawaran/${esc(p.id)}"><td><b>${esc(p.id)}</b><div class="mini">${fDate(p.tgl, 1)}</div></td><td>${esc(p.eo || '—')}<div class="mini">${esc(p.acara || '')}</div></td><td>${p.tglEv ? fDate(p.tglEv, 1) : '<span class="mini">belum ditentukan</span>'}</td><td class="r">${pnTotTxt(p)}</td><td>${fDate(p.berlaku, 1)}</td><td>${pnChip(p)}</td></tr>`,
    empty0: '<div class="empty">Belum ada penawaran. Tekan “+ Penawaran baru”.</div>'
  });
  V.onData = rerender;
}

// ---- Ringkasan PDF untuk iPhone ----
const RINGKAS_NAMA = 'Ringkasan Monza.pdf';
function ringkasHtml() {
  const t = today(), mon = t.slice(0, 7), R = ringkasBulan(mon), s = saldoDompet(), ds = dompetList();
  const batas = plusHari(t, 60);
  const up = D.events.filter(e => e.tanggal >= t && e.tanggal <= batas && !['batal', 'ditutup'].includes(evState(e))).sort((a, b) => a.tanggal.localeCompare(b.tanggal));
  const tunggu = D.events.filter(e => evState(e) === 'closing').sort((a, b) => a.tanggal.localeCompare(b.tanggal));
  const tagih = D.invoices.filter(x => !x.batal && invTot(x) - invPaid(x) > 0).sort((a, b) => String(a.jatuh || '').localeCompare(String(b.jatuh || '')));
  const piut = D.closing.flatMap(c => (c.piutang || []).filter(p => !p.lunas).map(p => { const e = byId('events', c.eventId) || {}, m = ctxMenus(c)[p.menuId]; return { ket: (p.nama || '?') + ' · ' + (e.nama || ''), n: num(p.n) || (m ? num(p.cup) * m.harga : 0) }; }));
  const tal = talanganBelum(), pns = D.penawaran.filter(p => ['draf', 'dikirim'].includes(p.status || 'draf'));
  const css = `*{box-sizing:border-box}body{font-family:Helvetica,Arial,sans-serif;color:#2b1a14;font-size:15px;margin:0}h1{color:#BF1E1E;font-size:26px;margin:0}h2{font-size:17px;margin:22px 0 6px;color:#7A2A1F;border-bottom:2px solid #BF1E1E;padding-bottom:3px}table{width:100%;border-collapse:collapse}td{padding:7px 4px;border-bottom:1px solid #ecdcc4;vertical-align:top}.r{text-align:right;white-space:nowrap}.m{color:#7a6253;font-size:13px}.k{display:flex;flex-wrap:wrap;gap:10px;margin-top:12px}.k div{flex:1 1 40%;border:1px solid #ecdcc4;border-radius:8px;padding:10px;background:#fffaf2}.k b{display:block;font-size:19px;margin-top:2px}.neg{color:#BF1E1E}.red{color:#BF1E1E;font-weight:bold}`;
  const row = (a, b, cls = '') => `<tr><td>${a}</td><td class="r ${cls}">${b}</td></tr>`;
  const none = '<p class="m">Tidak ada.</p>';
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>${css}</style></head><body>
  <h1>Ringkasan Monza Coffee</h1><div class="m">Diperbarui ${fDate(t)} · dari Monza Coffee Workspace</div>
  <div class="k"><div>Laba event ${BLN[+mon.slice(5) - 1]}<b class="${R.labaEvent < 0 ? 'neg' : ''}">${rp(R.labaEvent)}</b></div><div>Laba bersih ${BLN[+mon.slice(5) - 1]}<b class="${R.labaBersih < 0 ? 'neg' : ''}">${rp(R.labaBersih)}</b></div>
  ${ds.map(d => `<div>${esc(d.nama)}<b class="${s[d.id] < 0 ? 'neg' : ''}">${rp(s[d.id])}</b></div>`).join('')}<div>Tagihan belum lunas<b>${rp(tagih.reduce((a, x) => a + invTot(x) - invPaid(x), 0))}</b></div></div>
  <h2>Event 60 hari ke depan</h2>${up.length ? `<table>${up.map(e => { const inv = evInvoice(e); return `<tr><td><b>${fDate(e.tanggal)}</b> · ${esc(e.nama)}<div class="m">${e.jenis === 'percup' ? 'Per cup' : 'Paket'}${e.eo ? ' · ' + esc(e.eo) : ''}${e.lokasi ? ' · ' + esc(e.lokasi) : ''}</div></td><td class="r">${inv ? (inv.batal ? 'Dibatalkan' : invTot(inv) - invPaid(inv) > 0 ? 'Sisa ' + rp(invTot(inv) - invPaid(inv)) : 'Lunas') : e.jenis === 'paket' ? 'Belum ada invoice' : ''}</td></tr>`; }).join('')}</table>` : none}
  <h2>Menunggu closing</h2>${tunggu.length ? `<table>${tunggu.map(e => row(fDate(e.tanggal) + ' · ' + esc(e.nama), e.jenis === 'percup' ? 'Per cup' : 'Paket')).join('')}</table>` : none}
  <h2>Tagihan belum lunas</h2>${tagih.length ? `<table>${tagih.map(x => row(`${esc(x.no)} · ${esc(x.eo || '')}<div class="m">${esc(x.acara || '')} · batas ${fDate(x.jatuh)}${invLate(x) ? ' · <span class="red">lewat batas</span>' : ''}</div>`, rp(invTot(x) - invPaid(x)))).join('')}</table>` : none}
  ${piut.length ? `<h2>Penjualan belum dibayar</h2><table>${piut.map(p => row(esc(p.ket), rp(p.n))).join('')}</table>` : ''}
  ${tal.length ? `<h2>Talangan pemilik belum diganti</h2><table>${tal.map(a => row(esc(a.nama) + ' · ' + fDate(a.tglBeli), rp(num(a.harga)))).join('')}</table>` : ''}
  ${pns.length ? `<h2>Penawaran belum diputuskan</h2><table>${pns.map(p => row(`${esc(p.eo || '')} · ${esc(p.acara || '')}<div class="m">${esc(p.id)} · acara ${fDate(p.tglEv)}${pnLewat(p) ? ' · <span class="red">lewat masa berlaku</span>' : ''}</div>`, rp(linesTot(dealLines(p))))).join('')}</table>` : ''}
  </body></html>`;
}
async function simpanRingkasan(diam) {
  if (!api.saveRingkasan || !isAdmin()) return false;
  const r = await api.saveRingkasan(ringkasHtml(), RINGKAS_NAMA);
  if (!diam) toast(r && r.ok ? 'Ringkasan iPhone diperbarui (folder “Ringkasan iPhone” di folder data).' : 'Gagal menyimpan ringkasan.', !(r && r.ok));
  return !!(r && r.ok);
}
async function ringkasanOtomatis() { // sekali sehari saat aplikasi dibuka
  try { const st = api.statRingkasan ? await api.statRingkasan(RINGKAS_NAMA) : null; if (!st || ymd(new Date(st.mtime)) !== today()) await simpanRingkasan(true); } catch (e) { /* diam */ }
}

// ---------- V13: File data untuk Monza Workspace iPhone (hanya melihat) ----------
// Disimpan ke <folder>/Ringkasan iPhone/Monza iPhone Data.json setiap data berubah (jeda 4 detik).
// Isi = data yang perlu dilihat + hasil hitungan aplikasi ini, jadi angka di iPhone sama persis dengan laptop.
const IPHONE_NAMA = 'Monza iPhone Data.json';
function iphoneData() {
  const t = today(), P = profil(), kasL = kasAll(), ds = dompetList(), s = saldoDompet(null, kasL);
  const lines = L => L.map(it => ({ d: it.d, q: num(it.q) || 1, n: (num(it.q) || 1) * numS(it.h) }));
  const invS = x => x ? { no: x.no, tot: invTot(x), paid: invPaid(x), sisa: Math.max(0, invTot(x) - invPaid(x)), status: invStatus(x), late: !!invLate(x), batal: !!x.batal } : null;
  const ev = D.events.map(e => {
    const st = evState(e), c = byId('closing', e.id), inv = evInvoice(e), percup = e.jenis === 'percup', o = {
      id: e.id, nama: e.nama || '', tgl: e.tanggal || '', tglAkhir: e.tanggalSelesai && e.tanggalSelesai > e.tanggal ? e.tanggalSelesai : '', jenis: percup ? 'percup' : 'paket',
      st, stL: st === 'closing' ? 'Menunggu closing' : ST[st] || st, eo: e.eo || '', pic: e.pic || '', telp: e.telp || '', lokasi: e.lokasi || '', catatan: e.catatan || '',
      inv: invS(inv), hasil: c && c.final && c.hasil ? { mode: c.hasil.mode, omzet: c.hasil.omzet, hpp: c.hasil.hpp, biaya: c.hasil.biaya, laba: c.hasil.laba, cup: c.hasil.cup, bagi: c.hasil.bagiHasil || 0 } : null
    };
    try {
      if (percup) {
        const S = skenario(e); o.sewa = num(e.sewaBooth); o.bagiPct = S.bh;
        o.menu = S.ms.map(m => ({ nama: m.nama, harga: num(m.harga), cup: num((e.targetCup || {})[m.id]) }));
        if (S.harga) { let ns = S.target ? [0.25, 0.5, 0.75, 1, 1.25, 1.5].map(f => Math.round(S.target * f)) : S.bep ? [0.5, 1, 1.5, 2, 3].map(f => Math.round(S.bep * f)) : []; if (S.bep) ns.push(S.bep); ns = [...new Set(ns.filter(n => n > 0))].sort((a, b) => a - b);
          o.sken = { harga: S.harga, hpp: S.hpp, kontrib: S.kontrib, tetap: S.tetap, bep: S.bep, target: S.target, rows: ns.map(n => { const r = S.hit(n); return { n, omzet: r.omzet, laba: r.laba, bep: n === S.bep, target: n === S.target }; }) }; }
      } else {
        const k = perkiraan(e); o.deal = lines(k.L); o.nilai = k.total; o.pax = k.cup; o.bonus = k.bonus; o.komp = kompTxt(komposisiOf(e));
        o.perk = k.h ? { modal: k.modal, untung: k.untung, biaya: k.biaya, laba: k.labaBersih, lengkap: k.lengkap, belanja: k.belanja, labaBelanja: k.labaBelanja } : null; // V17: + belanja kemasan penuh
        const sl = selisihInv(e, inv); if (sl) o.selisih = { deal: sl.deal, inv: sl.t };
      }
      o.estBiaya = (e.estBiaya || []).filter(b => (b.ket || '').trim() || num(b.n)).map(b => ({ ket: b.ket || 'Biaya', n: num(b.n) }));
      { const ids = percup ? (skenario(e).ms || []).map(m => m.id) : komposisiOf(e).map(k => k.menuId); o.mn = [...new Set(ids)].map(id => ({ id, nama: (byId('menu', id) || {}).nama || id })); } // V15: menu untuk input closing dari iPhone
      const K = kebutuhan(e);
      if (K.rows.length) o.kebut = { cad: K.cad, total: K.total, kurang: K.kurang, menu: K.menus.map(x => ({ nama: x.m.nama, n: x.n, bonus: x.bonus })), rows: K.rows.map(r => ({ nama: r.b.nama, kat: r.b.kategori === 'kemasan' ? 'kemasan' : 'bahan', siap: r.siap, sat: satP(r.b), beli: kbBeli(r), biaya: r.biaya, edit: !!r.edit })) };
    } catch (err) { o.err = String(err && err.message || err); }
    return o;
  });
  const inv = D.invoices.map(x => ({ ...invS(x), eo: x.eo || '', pic: x.pic || '', telp: x.telp || '', acara: x.acara || '', tglEv: x.tglEv || '', lokasi: x.lokasi || '', tgl: x.tgl || '', jatuh: x.jatuh || '', eventId: x.eventId || '',
    items: (x.items || []).filter(it => it.d || numS(it.h)).map(it => ({ d: it.d || '', q: num(it.q) || 1, n: (num(it.q) || 1) * numS(it.h) })), pays: (Array.isArray(x.pays) ? x.pays : []).filter(p => num(p.n)).map(p => ({ k: p.k || 'Pembayaran', t: p.t || '', n: num(p.n) })) }));
  // ringkasan per bulan (dari bulan data paling awal sampai bulan ini) – iPhone menjumlahkan bulan-bulan dalam rentang
  const tgls = [...D.events.map(e => e.tanggal), ...kasL.map(e => e.tgl)].filter(isTgl).sort();
  const bulan = []; if (tgls.length) { let m = tgls[0].slice(0, 7); const akhir = t.slice(0, 7); while (m <= akhir) { const R = ringkasRentang(m + '-01', akhirBln(m), kasL); bulan.push({ m, omzet: R.omzet, hpp: R.hpp, biaya: R.biaya, labaEvent: R.labaEvent, luar: R.totalLuar, laba: R.labaBersih, n: R.tutup.length }); m = geserBln(m, 1); } }
  const piut = D.closing.flatMap(c => (c.piutang || []).filter(p => !p.lunas).map(p => { const e = byId('events', c.eventId) || {}, m = ctxMenus(c)[p.menuId]; return { nama: p.nama || '?', acara: e.nama || '', n: num(p.n) || (m ? num(p.cup) * m.harga : 0) }; }));
  return {
    fmt: 'monza-iphone', fv: 1, appv: INFO.version || '', dibuat: new Date().toISOString(), tgl: t, dev: INFO.device || '',
    profil: { nama: P.nama, wa: P.wa, bank: P.bank, rek: P.rek, an: P.an, qris: !!P.qris },
    dompet: ds.map(d => ({ id: d.id, nama: d.nama, saldoAwal: num(d.saldoAwal), mulai: d.tglSaldoAwal || '', saldo: s[d.id] || 0 })),
    kas: kasL.filter(e => !e.nonKas).map(e => ({ id: e.auto ? '' : (e.id || ''), tgl: e.tgl || '', jenis: e.jenis, dompet: e.dompet, ke: e.ke || '', kat: e.kategori, n: e.n, ket: e.ket || '', auto: e.auto || '' })),
    events: ev, invoices: inv, bulan, piutang: piut, raw: iphoneRaw(), // V16: data asli untuk tambah/ubah/hapus dari iPhone
    akun: AKUN_IPH.map(a => ({ id: a.id, nama: a.nama, peran: a.peran, salt: a.salt, hash: a.hash })), katMasuk: KAT_MASUK, katKeluar: KAT_KELUAR, // V15: login & form input iPhone
    talangan: talanganBelum().map(a => ({ nama: a.nama, tgl: a.tglBeli || '', n: num(a.harga) })),
    penawaran: D.penawaran.filter(p => ['draf', 'dikirim'].includes(p.status || 'draf')).map(p => ({ id: p.id, eo: p.eo || '', acara: p.acara || '', tglEv: p.tglEv || '', jenis: p.jenis === 'percup' ? 'percup' : 'paket', tot: p.jenis === 'percup' ? null : linesTot(dealLines(p)), berlaku: p.berlaku || '', lewat: !!pnLewat(p), status: p.status || 'draf' }))
  };
}
let iphTimer = null, iphLast = '';
// ---------- Online V1.1: file ringkasan untuk widget iPhone Claude (folder data › Ringkasan Widget/Monza Widget.json) ----------
// Ditulis website (semua peran) setiap data berubah; widget cukup membaca satu file ini (data selalu terbaru, tanpa menghitung ulang).
let wgTimer = 0, wgLast = '';
function widgetData() {
  const t = today(), mon = t.slice(0, 7), RB = ringkasBulan(mon), saldo = saldoDompet(t), ds = dompetList();
  const evNext = D.events.filter(e => e.tanggal >= t && !['batal', 'ditutup'].includes(evState(e))).sort((a, b) => a.tanggal.localeCompare(b.tanggal));
  const evRow = e => { const inv = evInvoice(e), pk = byId('paket', e.paketId), pax = e.jenis === 'paket' ? (perkiraan(e).cup || null) : null;
    return { id: e.id, nama: e.nama, tanggal: e.tanggal, tanggalSelesai: e.tanggalSelesai || '', jenis: e.jenis, paket: pk ? pk.nama : e.jenis === 'percup' ? 'Per cup' : '', pax, lokasi: e.lokasi || '', klien: e.eo || '', status: evState(e),
      bayar: inv ? (inv.batal ? 'batal' : invStatus(inv) === 'Lunas' ? 'lunas' : invPaid(inv) > 0 ? 'dp' : 'belum bayar') : (e.jenis === 'paket' ? 'belum ada invoice' : ''), sisa: inv && !inv.batal ? Math.max(0, invTot(inv) - invPaid(inv)) : null, link: '#/commerce/event/' + e.id }; };
  const tagih = D.invoices.filter(x => !x.batal && invTot(x) - invPaid(x) > 0).sort((a, b) => (invLate(b) - invLate(a)) || String(a.jatuh || '').localeCompare(String(b.jatuh || '')));
  const tunggu = D.events.filter(e => evState(e) === 'closing').sort((a, b) => a.tanggal.localeCompare(b.tanggal));
  const dekat = evNext[0] || null; let belanja = null;
  if (dekat) { try { const k = kebutuhan(dekat); belanja = { eventId: dekat.id, nama: dekat.nama, tanggal: dekat.tanggal, total: Math.round(k.total), cadangan: k.cad, kurangHarga: k.kurang, item: k.rows.map(r => ({ nama: r.b.nama, jumlah: Math.round(r.siap * 100) / 100, satuan: satP(r.b), beli: r.pack ? r.pack + ' × ' + fQ(r.bj) + ' ' + satP(r.b) : '', rp: Math.round(r.biaya), kemasan: r.b.kategori === 'kemasan' })) }; } catch (e) { belanja = null; } }
  return { fmt: 'monza-widget', fv: 1, dibuat: new Date().toISOString(), tanggal: t, versi: INFO.version || '', oleh: SESI ? SESI.nama : '',
    eventBerikut: evNext.slice(0, 5).map(evRow),
    tagihan: { jumlah: tagih.length, totalSisa: tagih.reduce((a, x) => a + invTot(x) - invPaid(x), 0), lewatBatas: tagih.filter(invLate).length, daftar: tagih.slice(0, 8).map(x => ({ no: x.no, klien: x.eo || '', acara: x.acara || '', tglEvent: x.tglEv || '', sisa: invTot(x) - invPaid(x), batas: x.jatuh || '', lewat: invLate(x) })) },
    kas: { total: sumv(saldo), saldoAwalDiisi: ds.some(d => num(d.saldoAwal) || d.tglSaldoAwal), dompet: ds.map(d => ({ id: d.id, nama: d.nama, saldo: saldo[d.id] || 0 })) },
    labaBulanIni: { bulan: mon, omzet: RB.omzet, labaEvent: RB.labaEvent, pengeluaranLuar: RB.totalLuar, labaBersih: RB.labaBersih, eventDitutup: RB.tutup.length, belumDitutup: RB.belum.length },
    menungguClosing: tunggu.slice(0, 8).map(e => ({ id: e.id, nama: e.nama, tanggal: e.tanggal, jenis: e.jenis, draf: !!byId('closing', e.id) })),
    belanjaTerdekat: belanja };
}
function widgetJadwal(ms = 5000) { clearTimeout(wgTimer); if (api.saveWidget && SESI) wgTimer = setTimeout(simpanWidget, ms); }
async function simpanWidget() {
  try { const d = widgetData(), sig = JSON.stringify({ ...d, dibuat: '' }); if (sig === wgLast) return true;
    const r = await api.saveWidget(JSON.stringify(d, null, 1)); if (r && r.ok) { wgLast = sig; return true; } } catch (e) { /* dicoba lagi saat data berubah */ }
  return false;
}
function iphoneJadwal(ms = 4000) { widgetJadwal(); clearTimeout(iphTimer); if (isAdmin() && MIG) iphTimer = setTimeout(simpanIphone, ms); } // V14: hanya laptop Admin
async function simpanIphone() {
  if (!api.saveIphone || !isAdmin()) return false;
  try {
    try { const ra = await api.akunIphone(); if (ra && ra.ok) AKUN_IPH = ra.akun; } catch (e) { /* tetap pakai daftar terakhir */ }
    const d = iphoneData(), sig = JSON.stringify({ ...d, dibuat: '' });
    if (sig === iphLast) return true; // tidak ada yang berubah
    const r = await api.saveIphone(JSON.stringify(d), IPHONE_NAMA);
    if (r && r.ok) iphLast = sig;
    return !!(r && r.ok);
  } catch (e) { console.error('Data iPhone gagal dibuat', e); return false; }
}

// ---------- V15: Kotak masuk usulan dari iPhone ----------
// iPhone menyimpan file usulan ke <folder data>/Masukan iPhone. Laptop yang dibuka menerapkannya lewat jalur simpan biasa
// (cek peran & revisi). Satu usulan hanya berlaku sekali: tiap data hasil usulan membawa penanda `iph` (id usulan).
const idAman = v => String(v || '').replace(/[^A-Za-z0-9]/g, '').slice(0, 24).toUpperCase();
async function putA(col, rec, isNew, actor) {
  const r = await api.save(col, rec, { isNew, expectRev: isNew ? 0 : (rec._rev || 0), actor });
  if (r.ok) { const i = D[col].findIndex(x => keyOf(col, x) === keyOf(col, r.rec)); if (i >= 0) D[col][i] = r.rec; else D[col].push(r.rec); }
  return r;
}
const gagalMsg = (r, apa) => r.code === 'denied' ? 'Peran pengirim tidak berhak mengubah ' + apa + '.' : r.code === 'conflict' ? apa + ' baru saja diubah dari perangkat lain.' : r.code === 'busy' ? 'File sedang disinkronkan OneDrive.' : 'Gagal menyimpan ' + apa + '.';
async function mBayar(it, actor) {
  const d = it.d || {}, n = num(d.n);
  for (let coba = 0; coba < 2; coba++) {
    const inv = D.invoices.find(x => x.no === d.no);
    if (!inv) return { ok: false, alasan: 'Invoice ' + d.no + ' tidak ditemukan.' };
    if (Array.isArray(inv.pays) && inv.pays.some(p => p.iph === it.id)) return { ok: true, sudah: true };
    if (!Array.isArray(inv.pays)) return { ok: false, alasan: 'Invoice ' + d.no + ' berformat lama; catat pembayaran di laptop.' };
    if (inv.batal) return { ok: false, alasan: 'Invoice ' + d.no + ' sudah dibatalkan.' };
    if (!(n > 0) || !isTgl(d.t)) return { ok: false, alasan: 'Tanggal atau nominal pembayaran tidak sah.' };
    const sisa = invTot(inv) - invPaid(inv);
    if (sisa <= 0) return { ok: false, alasan: 'Invoice ' + d.no + ' sudah lunas.' };
    if (n > sisa) return { ok: false, alasan: 'Nominal ' + rp(n) + ' melebihi sisa tagihan ' + rp(sisa) + '.' };
    const rec = clone(inv); rec.pays.push({ k: String(d.k || 'Pembayaran').slice(0, 40), t: d.t, n: String(n), s: true, iph: it.id }); rec.updated = Date.now(); rec.upd = today();
    const r = await putA('invoices', rec, false, actor);
    if (r.ok) return { ok: true };
    if (r.code === 'conflict' && !coba) { await loadAll(); continue; }
    return { ok: false, alasan: gagalMsg(r, 'invoice ' + d.no) };
  }
}
async function mKas(it, actor) {
  const d = it.d || {}, n = num(d.n), id = 'KS-IPH-' + idAman(it.id);
  if (!['masuk', 'keluar', 'pindah'].includes(d.jenis) || !(n > 0) || !isTgl(d.tgl)) return { ok: false, alasan: 'Jenis, tanggal, atau nominal catatan kas tidak sah.' };
  const ds = dompetList().map(x => x.id);
  if (!ds.includes(d.dompet) || (d.jenis === 'pindah' && (!ds.includes(d.ke) || d.ke === d.dompet))) return { ok: false, alasan: 'Dompet tidak dikenal atau asal dan tujuan sama.' };
  const kat = d.jenis === 'masuk' ? (KAT_MASUK[d.kategori] ? d.kategori : 'lain') : d.jenis === 'keluar' ? (KAT_KELUAR[d.kategori] ? d.kategori : 'bahan') : 'pindah';
  const rec = { id, tgl: d.tgl, jenis: d.jenis, dompet: d.dompet, ke: d.jenis === 'pindah' ? d.ke : 'bca', kategori: kat, n: String(n), ket: String(d.ket || '').slice(0, 120), iph: it.id };
  const r = await putA('kas', rec, true, actor);
  if (r.ok || r.code === 'exists') return { ok: true, sudah: !r.ok };
  return { ok: false, alasan: gagalMsg(r, 'catatan kas') };
}
async function mKlien(it, actor) {
  const d = it.d || {}, nm = String(d.nama || '').trim();
  if (!nm) return { ok: false, alasan: 'Nama klien kosong.' };
  const ada = klienByNama(nm); if (ada) return { ok: true, sudah: true, catatan: 'Klien sudah ada.' };
  const r = await putA('klien', { id: 'KL-IPH-' + idAman(it.id), nama: nm, jenis: 'eo', pic: String(d.pic || '').trim(), telp: String(d.telp || '').trim(), email: '', ig: '', alamat: '', catatan: '', iph: it.id }, true, actor);
  if (r.ok || r.code === 'exists') return { ok: true, sudah: !r.ok };
  return { ok: false, alasan: gagalMsg(r, 'klien') };
}
async function mEvent(it, actor) {
  const d = it.d || {}, nm = String(d.nama || '').trim();
  if (!nm || !isTgl(d.tanggal)) return { ok: false, alasan: 'Nama acara atau tanggal tidak sah.' };
  if (D.events.some(e => e.iph === it.id)) return { ok: true, sudah: true };
  const jenis = d.jenis === 'percup' ? 'percup' : 'paket', eo = String(d.eo || '').trim(), kl = eo ? klienByNama(eo) : null;
  for (let coba = 0; coba < 3; coba++) {
    const rec = { id: nextEvId(d.tanggal), jenis, nama: nm, tanggal: d.tanggal, lokasi: String(d.lokasi || '').trim(), status: 'rencana', catatan: String(d.catatan || '').trim(), klienId: kl ? kl.id : '', eo, pic: String(d.pic || '').trim(), telp: String(d.telp || '').trim(), paketId: '', harga: '', items: [], invoiceNo: '', sewaBooth: '', menuIds: [], tglDeal: today(), sumberDeal: '', promoId: '', promoOff: false, estBiaya: estDariTpl(), iph: it.id };
    if (jenis === 'percup') rec.targetCup = {};
    const r = await putA('events', rec, true, actor);
    if (r.ok) return { ok: true, catatan: 'Lengkapi paket & harga di laptop.' };
    if (r.code === 'exists') { await loadAll(); if (D.events.some(e => e.iph === it.id)) return { ok: true, sudah: true }; continue; }
    return { ok: false, alasan: gagalMsg(r, 'event') };
  }
  return { ok: false, alasan: 'Nomor event bentrok, coba lagi.' };
}
async function mClosing(it, actor) {
  const d = it.d || {}, ev = byId('events', d.eventId);
  if (!ev) return { ok: false, alasan: 'Event tidak ditemukan.' };
  if (evState(ev) !== 'closing') return { ok: false, alasan: 'Event "' + (ev.nama || ev.id) + '" tidak sedang menunggu closing (belum hari-H, dibatalkan, atau sudah ditutup).' };
  for (let coba = 0; coba < 2; coba++) {
    const ada = byId('closing', ev.id), rec = ada ? clone(ada) : newClosing(ev);
    if (rec.final) return { ok: false, alasan: 'Closing "' + (ev.nama || ev.id) + '" sudah ditutup.' };
    if ((rec.iph || []).includes(it.id)) return { ok: true, sudah: true };
    rec.biaya = Array.isArray(rec.biaya) ? rec.biaya : [];
    (d.biaya || []).forEach(b => { if (num(b.n) > 0) rec.biaya.push({ ket: String(b.ket || 'Biaya').slice(0, 80), n: String(num(b.n)), dompet: ['tunai', 'bca', 'gopay'].includes(b.dompet) ? b.dompet : 'tunai', iph: it.id }); });
    const jml = d.jml || {};
    Object.keys(jml).forEach(mid => {
      if (!byId('menu', mid) || jml[mid] === '' || jml[mid] == null) return;
      if (ev.jenis === 'percup') { rec.tunai = rec.tunai || { kasAkhir: '', modalAwal: '', cara: 'manual', manual: {}, cupAwal: '', cupAkhir: '' }; rec.tunai.manual = rec.tunai.manual || {}; rec.tunai.cara = 'manual'; rec.tunai.manual[mid] = String(num(jml[mid])); }
      else { rec.pakai = rec.pakai || {}; rec.pakai[mid] = String(num(jml[mid])); }
    });
    rec.iph = [...(rec.iph || []), it.id];
    const r = await putA('closing', rec, !ada, actor);
    if (r.ok) return { ok: true };
    if ((r.code === 'conflict' || r.code === 'exists') && !coba) { await loadAll(); continue; }
    return { ok: false, alasan: gagalMsg(r, 'draf closing') };
  }
}
// ================= V16: tambah / ubah / hapus dari iPhone di dalam menunya =================
// iPhone menerima data asli (raw) + nomor revisi. Ubahan dikirim sebagai rekaman utuh + revisi dasar (base).
// Laptop hanya mengambil isian yang memang bisa diubah di form iPhone, lalu menjalankan aturan simpan yang sama dengan form desktop.
const IPH_ZONA = { events: 'cf', invoices: 'cf', kas: 'cf', closing: 'op', bahan: 'op', setkemasan: 'op', menu: 'op', peralatan: 'op' }; // V17: menu Operation
function iphoneRaw() {
  const st = e => evState(e);
  return {
    events: D.events.map(e => ({ ...e, _st: st(e) })), invoices: D.invoices, kas: D.kas,
    closing: D.closing.filter(c => !c.final),
    clBaru: Object.fromEntries(D.events.filter(e => st(e) === 'closing' && !byId('closing', e.id)).map(e => [e.id, newClosing(e)])),
    clFinal: D.closing.filter(c => c.final).map(c => c.id),
    evPrefill: Object.fromEntries(D.events.filter(e => e.jenis !== 'percup').map(e => [e.id, evPrefill(e)])),
    klien: D.klien.map(k => ({ id: k.id, nama: k.nama || '', pic: k.pic || '', telp: k.telp || '' })),
    paket: D.paket.map(p => ({ id: p.id, nama: p.nama || '', harga: num(p.harga), aktif: p.aktif !== false, komposisi: kompBersih(p.komposisi), cup: hitPaket(p).cup })),
    menu: D.menu.map(m => ({ id: m.id, nama: m.nama || '', harga: num(m.harga), aktif: m.aktif !== false, resep: m.resep || [], catatan: m.catatan || '', _rev: m._rev || 0 })),
    // V17: menu Operation (Bahan, Set Kemasan, Menu & Resep, Peralatan)
    bahan: D.bahan, setkemasan: D.setkemasan, peralatan: D.peralatan,
    menuPakai: Object.fromEntries(D.menu.map(m => [m.id, menuDipakai(m.id)]).filter(x => x[1].length)),
    pribadi: PRIBADI, katAlat: KAT_ALAT, kondisi: KONDISI,
    tplBiaya: estDariTpl(), sumber: [...new Set(D.promo.map(p => (p.sumber || '').trim()).concat(D.events.map(e => (e.sumberDeal || '').trim())).filter(Boolean))],
    invNext: nextInvNoIph('WD')
  };
}
function nextInvNoIph(jns) {
  const d = new Date(), ym = String(d.getFullYear()).slice(2) + pad(d.getMonth() + 1);
  const max = D.invoices.reduce((m, x) => { const r = /^MZ-(WD|EV)-\d{4}-(\d+)$/.exec(x.no || ''); return r ? Math.max(m, num(r[2])) : m; }, 121);
  return 'MZ-' + (jns === 'EV' ? 'EV' : 'WD') + '-' + ym + '-' + pad(max + 1, 3);
}
const iphStr = (v, n = 300) => String(v == null ? '' : v).slice(0, n);
const iphTgl = v => isTgl(v) ? v : '';
const iphRows = (L, f) => (Array.isArray(L) ? L : []).slice(0, 60).map(f);
async function delA(col, rec, actor) {
  const r = await api.del(col, keyOf(col, rec), rec._rev || 0, { actor });
  if (r.ok) D[col] = D[col].filter(x => keyOf(col, x) !== keyOf(col, rec));
  return r;
}
const NAMA_KOL = { events: 'event', invoices: 'invoice', kas: 'catatan kas', closing: 'draf closing', bahan: 'bahan', setkemasan: 'set kemasan', menu: 'menu', peralatan: 'peralatan' };
const basiMsg = apa => apa + ' sudah diubah di perangkat lain sesudah data iPhone diambil. Ambil data terbaru di iPhone, lalu ulangi perubahannya.';
async function mSimpan(it, actor) {
  const d = it.d || {}, col = d.col, src = d.rec || {}, base = num(d.base);
  if (!IPH_ZONA[col]) return { ok: false, alasan: 'Jenis data tidak dikenal.' };
  const apa = NAMA_KOL[col];
  if (col === 'events') return mSimpanEvent(it, actor, src, base, apa);
  if (col === 'invoices') return mSimpanInv(it, actor, src, base, apa);
  if (col === 'kas') return mSimpanKas(it, actor, src, base, apa);
  if (col === 'closing') return mSimpanClosing(it, actor, src, base, apa);
  return mSimpanOp(it, actor, col, src, base, apa); // V17
}
// --- Event (sama dengan tombol "Simpan event" di desktop)
async function mSimpanEvent(it, actor, src, base, apa) {
  const ex = src.id ? byId('events', src.id) : null;
  if (!ex && src.id) return { ok: false, alasan: 'Event ' + src.id + ' sudah tidak ada (dihapus di perangkat lain).' };
  if (!ex && D.events.some(e => e.iph === it.id)) return { ok: true, sudah: true };
  if (ex && ex.iphU === it.id) return { ok: true, sudah: true };
  if (ex && (ex._rev || 0) !== base) return { ok: false, alasan: basiMsg('Event "' + (ex.nama || ex.id) + '"') };
  const F = ex ? clone(ex) : { id: '', jenis: src.jenis === 'percup' ? 'percup' : 'paket', nama: '', tanggal: '', lokasi: '', status: 'rencana', catatan: '', klienId: '', eo: '', pic: '', telp: '', paketId: '', harga: '', items: [], invoiceNo: '', sewaBooth: '', menuIds: [], tglDeal: today(), sumberDeal: '', promoId: '', promoOff: false, estBiaya: [] };
  F.nama = iphStr(src.nama, 160).trim(); F.tanggal = iphTgl(src.tanggal); F.lokasi = iphStr(src.lokasi, 200).trim(); F.catatan = iphStr(src.catatan, 2000);
  if (src.tanggalSelesai && isTgl(src.tanggalSelesai)) F.tanggalSelesai = src.tanggalSelesai; else delete F.tanggalSelesai;
  if (!(ex && evState(ex) === 'ditutup')) F.status = ST_COMMERCE.includes(src.status) ? src.status : 'rencana';
  F.eo = iphStr(src.eo, 160).trim(); F.pic = iphStr(src.pic, 120).trim(); F.telp = iphStr(src.telp, 40).trim();
  F.klienId = src.klienId && byId('klien', src.klienId) ? src.klienId : '';
  F.estBiaya = iphRows(src.estBiaya, b => ({ ket: iphStr(b.ket, 120), n: String(num(b.n) || '') }));
  if (F.jenis === 'paket') {
    F.paketId = src.paketId && byId('paket', src.paketId) ? src.paketId : '';
    F.harga = String(num(src.harga) || ''); F.sumberDeal = iphStr(src.sumberDeal, 120).trim(); F.tglDeal = iphTgl(src.tglDeal) || F.tglDeal || today(); F.promoOff = !!src.promoOff;
    F.items = iphRows(src.items, x => ({ d: iphStr(x.d, 160), q: String(num(x.q) || ''), h: String(numS(x.h) || '') }));
    F.komposisi = iphRows(src.komposisi, k => ({ menuId: byId('menu', k.menuId) ? k.menuId : '', cup: String(num(k.cup) || '') }));
  } else {
    F.sewaBooth = String(num(src.sewaBooth) || ''); F.bagiHasil = String(src.bagiHasil == null ? '' : src.bagiHasil).replace(/[^\d.,]/g, '').slice(0, 6);
    F.menuIds = (Array.isArray(src.menuIds) ? src.menuIds : []).filter(i => byId('menu', i));
    F.targetCup = {}; for (const k in (src.targetCup || {})) if (byId('menu', k)) F.targetCup[k] = String(num(src.targetCup[k]) || '');
  }
  if (!F.nama || !F.tanggal) return { ok: false, alasan: 'Nama acara dan tanggal event wajib diisi.' };
  if (F.tanggalSelesai && F.tanggalSelesai < F.tanggal) return { ok: false, alasan: 'Tanggal selesai sebelum tanggal event.' };
  // klien baru dari form event (seperti tombol "Simpan ke daftar Klien/EO")
  if (src.klienBaru && !F.klienId && F.eo) {
    const ada = klienByNama(F.eo);
    if (ada) F.klienId = ada.id;
    else { const rk = await putA('klien', { id: 'KL-IPH-' + idAman(it.id), nama: F.eo, jenis: 'eo', pic: F.pic, telp: F.telp, email: '', ig: '', alamat: '', catatan: '', iph: it.id }, true, actor); if (rk.ok || rk.code === 'exists') F.klienId = 'KL-IPH-' + idAman(it.id); }
  }
  if (F.jenis === 'paket') setPromo(F);
  // aturan simpan desktop (vEventForm › save)
  if (F.jenis !== 'paket') { F.promoId = ''; F.promoOff = false; delete F.komposisi; F.items = []; }
  if (F.jenis === 'paket' || !bagiPct(F)) delete F.bagiHasil; else F.bagiHasil = String(F.bagiHasil).trim();
  if (F.jenis === 'paket') delete F.targetCup; else { const tc = {}; for (const k in (F.targetCup || {})) if (num(F.targetCup[k])) tc[k] = String(num(F.targetCup[k])); if (Object.keys(tc).length) F.targetCup = tc; else delete F.targetCup; }
  kebutBersih(F);
  F.items = (F.items || []).filter(x => (x.d || '').trim() || numS(x.h));
  kompEstBersih(F); if (F.jenis !== 'paket') delete F.komposisi;
  if (ex) { F.iphU = it.id; const r = await putA('events', F, false, actor); return r.ok ? { ok: true } : { ok: false, alasan: r.code === 'conflict' ? basiMsg('Event') : gagalMsg(r, apa) }; }
  F.iph = it.id;
  for (let coba = 0; coba < 3; coba++) {
    F.id = nextEvId(F.tanggal);
    const r = await putA('events', F, true, actor);
    if (r.ok) return { ok: true };
    if (r.code === 'exists') { await loadAll(); if (D.events.some(e => e.iph === it.id)) return { ok: true, sudah: true }; continue; }
    return { ok: false, alasan: gagalMsg(r, apa) };
  }
  return { ok: false, alasan: 'Nomor event bentrok, coba lagi.' };
}
// --- Invoice (sama dengan simpan di modul Invoice desktop; nomor dibuat laptop)
async function mSimpanInv(it, actor, src, base, apa) {
  const ex = src.no ? D.invoices.find(x => x.no === src.no) : null;
  if (!ex && src.no) return { ok: false, alasan: 'Invoice ' + src.no + ' sudah tidak ada (dihapus di perangkat lain).' };
  if (!ex && D.invoices.some(x => x.iph === it.id)) return { ok: true, sudah: true };
  if (ex && ex.iphU === it.id) return { ok: true, sudah: true };
  if (ex && (ex._rev || 0) !== base) return { ok: false, alasan: basiMsg('Invoice ' + ex.no) };
  if (ex && !Array.isArray(ex.pays)) return { ok: false, alasan: 'Invoice ' + ex.no + ' berformat lama; ubah di laptop.' };
  const R = ex ? clone(ex) : { upd: today(), jns: src.jns === 'EV' ? 'EV' : 'WD', no: '', tgl: today(), metode: 'QRIS', dompet: '', catatan: '' };
  ['eo', 'pic', 'telp', 'acara', 'lokasi', 'metode', 'catatan'].forEach(k => { R[k] = iphStr(src[k], k === 'catatan' ? 2000 : 200); });
  R.tglEv = iphTgl(src.tglEv); R.jatuh = iphTgl(src.jatuh); R.dompet = ['', 'bca', 'gopay', 'tunai'].includes(src.dompet) ? src.dompet : '';
  if (src.jatuhKosong && !R.jatuh) R.jatuhKosong = true; else delete R.jatuhKosong;
  if (!ex && !R.jatuh && !R.jatuhKosong && R.tglEv) R.jatuh = geserHari(R.tglEv, -14);
  R.eventId = src.eventId && byId('events', src.eventId) ? src.eventId : '';
  R.items = iphRows(src.items, x => ({ d: iphStr(x.d, 200), q: String(num(x.q) || ''), h: String(numS(x.h) || '') })).filter(x => x.d.trim() || numS(x.h));
  if (!R.items.length) R.items = [{ d: '', q: '', h: '' }];
  R.pays = iphRows(src.pays, p => ({ k: iphStr(p.k, 60), t: iphTgl(p.t), n: String(num(p.n) || ''), ...(p.iph ? { iph: p.iph } : {}) })).filter(p => num(p.n));
  R.pays.forEach(p => { p.s = true; });
  if (!!src.batal !== !!R.batal) { R.batal = !!src.batal; R.tglBatal = R.batal ? today() : ''; }
  if (!R.batal) delete R.batal;
  R.upd = today(); R.updated = Date.now(); R.locked = true;
  if (ex) { R.iphU = it.id; R.orig = R.no; const r = await putA('invoices', R, false, actor); if (!r.ok) return { ok: false, alasan: r.code === 'conflict' ? basiMsg('Invoice') : gagalMsg(r, apa) }; await iphTautInv(R, actor); return { ok: true }; }
  R.iph = it.id;
  for (let coba = 0; coba < 3; coba++) {
    R.no = nextInvNoIph(R.jns); R.orig = R.no;
    const r = await putA('invoices', R, true, actor);
    if (r.ok) { await iphTautInv(R, actor); return { ok: true, catatan: 'Nomor invoice: ' + R.no }; }
    if (r.code === 'exists') { await loadAll(); if (D.invoices.some(x => x.iph === it.id)) return { ok: true, sudah: true }; continue; }
    return { ok: false, alasan: gagalMsg(r, apa) };
  }
  return { ok: false, alasan: 'Nomor invoice bentrok, coba lagi.' };
}
async function iphTautInv(R, actor) { // seperti pesan mz-inv-saved: event yang dipilih menyimpan nomor invoice
  const ev = R.eventId && byId('events', R.eventId); if (!ev || ev.invoiceNo === R.no) return;
  const e2 = clone(ev); e2.invoiceNo = R.no; await putA('events', e2, false, actor);
}
// --- Kas manual
async function mSimpanKas(it, actor, src, base, apa) {
  const ex = src.id ? byId('kas', src.id) : null;
  if (!ex && src.id) return { ok: false, alasan: 'Catatan kas sudah tidak ada (dihapus di perangkat lain).' };
  if (ex && ex.iphU === it.id) return { ok: true, sudah: true };
  if (ex && (ex._rev || 0) !== base) return { ok: false, alasan: basiMsg('Catatan kas') };
  const jenis = ['masuk', 'keluar', 'pindah'].includes(src.jenis) ? src.jenis : '', n = num(src.n), ds = dompetList().map(x => x.id);
  if (!jenis || !(n > 0) || !isTgl(src.tgl)) return { ok: false, alasan: 'Jenis, tanggal, atau nominal catatan kas tidak sah.' };
  if (!ds.includes(src.dompet) || (jenis === 'pindah' && (!ds.includes(src.ke) || src.ke === src.dompet))) return { ok: false, alasan: 'Dompet tidak dikenal atau asal dan tujuan sama.' };
  const kat = jenis === 'masuk' ? (KAT_MASUK[src.kategori] ? src.kategori : 'lain') : jenis === 'keluar' ? (KAT_KELUAR[src.kategori] ? src.kategori : 'bahan') : (ex ? ex.kategori : 'bahan');
  const R = { ...(ex ? clone(ex) : {}), id: ex ? ex.id : 'KS-IPH-' + idAman(it.id), tgl: src.tgl, jenis, dompet: src.dompet, ke: jenis === 'pindah' ? src.ke : (ex ? ex.ke : 'bca') || 'bca', kategori: kat, n: String(n), ket: iphStr(src.ket, 200) };
  if (ex) R.iphU = it.id; else R.iph = it.id;
  const r = await putA('kas', R, !ex, actor);
  if (r.ok || (!ex && r.code === 'exists')) return { ok: true, sudah: !r.ok };
  return { ok: false, alasan: r.code === 'conflict' ? basiMsg('Catatan kas') : gagalMsg(r, apa) };
}
// --- Draf closing (Operation): biaya, jumlah per menu, catatan. Menutup closing tetap di laptop.
async function mSimpanClosing(it, actor, src, base, apa) {
  const ev = byId('events', src.eventId || src.id);
  if (!ev) return { ok: false, alasan: 'Event tidak ditemukan.' };
  const ex = byId('closing', ev.id);
  if (ex && ex.final) return { ok: false, alasan: 'Closing "' + (ev.nama || ev.id) + '" sudah ditutup.' };
  if (ex && ex.iphU === it.id) return { ok: true, sudah: true };
  if (ex && (ex._rev || 0) !== base) return { ok: false, alasan: basiMsg('Draf closing "' + (ev.nama || ev.id) + '"') };
  if (!ex && base) return { ok: false, alasan: 'Draf closing "' + (ev.nama || ev.id) + '" sudah dihapus di perangkat lain.' };
  if (!ex && evState(ev) !== 'closing') return { ok: false, alasan: 'Event "' + (ev.nama || ev.id) + '" tidak sedang menunggu closing.' };
  const R = ex ? clone(ex) : newClosing(ev);
  R.biaya = iphRows(src.biaya, b => { const o = { ...b }; o.ket = iphStr(b.ket, 120); o.n = String(num(b.n) || ''); o.dompet = ['tunai', 'bca', 'gopay'].includes(b.dompet) ? b.dompet : 'tunai'; return o; }).filter(b => (b.ket || '').trim() || num(b.n));
  R.catatan = iphStr(src.catatan, 2000);
  if (ev.jenis === 'percup') { const m = (src.tunai || {}).manual || {}; R.tunai = R.tunai || { kasAkhir: '', modalAwal: '', cara: 'manual', manual: {}, cupAwal: '', cupAkhir: '' }; R.tunai.cara = 'manual'; R.tunai.manual = {}; for (const k in m) if (byId('menu', k) && m[k] !== '') R.tunai.manual[k] = String(num(m[k])); }
  else { const m = src.pakai || {}; R.pakai = {}; for (const k in m) if (byId('menu', k) && m[k] !== '') R.pakai[k] = String(num(m[k])); }
  R.iphU = it.id;
  const r = await putA('closing', R, !ex, actor);
  if (r.ok) return { ok: true };
  return { ok: false, alasan: r.code === 'conflict' || r.code === 'exists' ? basiMsg('Draf closing') : gagalMsg(r, apa) };
}
// --- Hapus (aturan sama dengan tombol hapus di desktop)
async function mHapus(it, actor) {
  const d = it.d || {}, col = d.col, key = d.key, base = num(d.base);
  if (!IPH_ZONA[col]) return { ok: false, alasan: 'Jenis data tidak dikenal.' };
  const rec = byId(col, key);
  if (!rec) return { ok: true, sudah: true, catatan: 'Sudah terhapus.' };
  if ((rec._rev || 0) !== base) return { ok: false, alasan: basiMsg((NAMA_KOL[col] || 'Data') + ' ' + key) };
  if (col === 'events') { const cl = byId('closing', rec.id), inv = evInvoice(rec); if (cl || inv) return { ok: false, alasan: 'Event "' + rec.nama + '" masih punya ' + [inv ? 'invoice ' + inv.no : '', cl ? (cl.final ? 'closing yang sudah ditutup' : 'draf closing') : ''].filter(Boolean).join(' dan ') + ', jadi belum bisa dihapus.' }; }
  if (col === 'invoices' && invPaid(rec) > 0) return { ok: false, alasan: 'Invoice ' + rec.no + ' sudah ada pembayaran, jadi tidak bisa dihapus; pakai "Tandai dibatalkan".' };
  if (col === 'closing' && rec.final) return { ok: false, alasan: 'Closing yang sudah ditutup tidak bisa dihapus.' };
  if (col === 'bahan') { const di = bahanDipakai(rec.id); if (di.length) return { ok: false, alasan: 'Bahan "' + rec.nama + '" dipakai di ' + di.join(', ') + '. Hapus dari resep dulu.' }; }
  if (col === 'setkemasan') { const di = D.menu.filter(m => (m.resep || []).some(r => r.setId === rec.id)).map(m => m.nama); if (di.length) return { ok: false, alasan: 'Set "' + rec.nama + '" dipakai di resep ' + di.join(', ') + '. Hapus dari resep dulu.' }; }
  if (col === 'menu') { const di = menuDipakai(rec.id); if (di.length) return { ok: false, alasan: 'Menu "' + rec.nama + '" dipakai di ' + di.slice(0, 3).join(', ') + '. Jadikan nonaktif saja.' }; }
  const r = await delA(col, rec, actor);
  return r.ok ? { ok: true } : { ok: false, alasan: r.code === 'conflict' ? basiMsg(NAMA_KOL[col]) : gagalMsg(r, NAMA_KOL[col]) };
}
// ================= V17: Bahan, Set Kemasan, Menu & Resep, Peralatan dari iPhone (aturan sama dengan form desktop) =================
const bahanDipakai = id => [...D.menu.filter(m => (m.resep || []).some(r => r.bahanId === id)).map(m => m.nama), ...D.setkemasan.filter(st => (st.isi || []).some(r => r.bahanId === id)).map(st => 'set ' + st.nama)];
const menuDipakai = id => [...new Set([...D.paket.filter(p => (p.komposisi || []).some(k => k.menuId === id)).map(p => 'paket ' + p.nama), ...D.events.filter(e => (e.menuIds || []).includes(id)).map(e => 'event ' + e.nama), ...D.closing.filter(c => c.snapshot && c.snapshot[id]).map(() => 'closing')])];
const decStr = (v, n = 20) => String(v == null ? '' : v).replace(/[^\d.,]/g, '').slice(0, n);
const PFX_OP = { bahan: 'BH', setkemasan: 'SK', menu: 'MN', peralatan: 'AL' };
async function mSimpanOp(it, actor, col, src, base, apa) {
  const ex = src.id ? byId(col, src.id) : null;
  if (!ex && src.id) return { ok: false, alasan: 'Data ' + apa + ' "' + (src.nama || src.id) + '" sudah tidak ada (dihapus di perangkat lain).' };
  if (!ex && D[col].some(x => x.iph === it.id)) return { ok: true, sudah: true };
  if (ex && ex.iphU === it.id) return { ok: true, sudah: true };
  if (ex && (ex._rev || 0) !== base) return { ok: false, alasan: basiMsg('Data ' + apa + ' "' + (ex.nama || ex.id) + '"') };
  const F = ex ? clone(ex) : { id: PFX_OP[col] + '-IPH-' + idAman(it.id) };
  F.nama = iphStr(src.nama, 160).trim();
  if (!F.nama) return { ok: false, alasan: 'Nama ' + apa + ' wajib diisi.' };
  let rec;
  if (col === 'bahan') {
    F.kategori = src.kategori === 'kemasan' ? 'kemasan' : 'bahan'; F.beliJumlah = decStr(src.beliJumlah); F.satuan = SAT[src.satuan] ? src.satuan : 'gram';
    F.beliHarga = String(num(src.beliHarga) || ''); F.tglHarga = iphTgl(src.tglHarga); F.catatan = iphStr(src.catatan, 500);
    rec = F;
  } else if (col === 'setkemasan') {
    F.isi = iphRows(src.isi, r => ({ bahanId: byId('bahan', r.bahanId) ? r.bahanId : '', qty: decStr(r.qty) })).filter(x => x.bahanId); F.catatan = iphStr(src.catatan, 500);
    rec = F;
  } else if (col === 'menu') {
    F.aktif = src.aktif !== false; F.catatan = iphStr(src.catatan, 2000);
    F.resep = iphRows(src.resep, r => r.setId && byId('setkemasan', r.setId) ? { setId: r.setId, takaran: decStr(r.takaran) } : r.bahanId && byId('bahan', r.bahanId) ? { bahanId: r.bahanId, takaran: decStr(r.takaran) } : null).filter(Boolean);
    if (!ex) F.harga = ''; // harga jual milik Finance: tidak diubah dari form menu (sama dengan desktop)
    rec = F;
  } else if (col === 'peralatan') {
    const ds = dompetList().map(d => d.id);
    F.kategori = KAT_ALAT[src.kategori] ? src.kategori : 'lain'; F.kondisi = KONDISI[src.kondisi] ? src.kondisi : 'baik';
    F.tglBeli = iphTgl(src.tglBeli); F.harga = String(num(src.harga) || ''); F.catatan = iphStr(src.catatan, 500);
    F.dompet = ds.includes(src.dompet) || PRIBADI[src.dompet] ? src.dompet : 'bca';
    F.servis = iphRows(src.servis, x => ({ tgl: iphTgl(x.tgl), ket: iphStr(x.ket, 160), biaya: String(num(x.biaya) || ''), dompet: ds.includes(x.dompet) ? x.dompet : 'tunai' })).filter(x => x.ket || num(x.biaya));
    if (F.dompet === 'talangan' && src.diganti) { F.diganti = true; F.gantiTgl = iphTgl(src.gantiTgl); F.gantiDompet = ds.includes(src.gantiDompet) ? src.gantiDompet : 'bca'; if (!F.gantiTgl) return { ok: false, alasan: 'Isi tanggal diganti untuk talangan "' + F.nama + '".' }; }
    else F.diganti = false;
    rec = { ...F };
    if (rec.dompet !== 'talangan') { delete rec.diganti; delete rec.gantiTgl; delete rec.gantiDompet; }
    else if (!rec.diganti) { delete rec.gantiTgl; delete rec.gantiDompet; }
    if (!ex) rec.servis = rec.servis || [];
  } else return { ok: false, alasan: 'Jenis data tidak dikenal.' };
  if (ex) rec.iphU = it.id; else rec.iph = it.id;
  const r = await putA(col, rec, !ex, actor);
  if (r.ok || (!ex && r.code === 'exists')) return { ok: true, sudah: !r.ok };
  return { ok: false, alasan: r.code === 'conflict' ? basiMsg('Data ' + apa) : gagalMsg(r, apa) };
}
const MASUK_FN = { bayar: mBayar, kas: mKas, klien: mKlien, event: mEvent, closing: mClosing, simpan: mSimpan, hapus: mHapus };
async function terapkanMasukan(it, actor) {
  const fn = MASUK_FN[it.jenis]; if (!fn) return { ok: false, alasan: 'Jenis usulan tidak dikenal (' + it.jenis + ').' };
  try { return await fn(it, actor); } catch (e) { return { ok: false, alasan: 'Kesalahan: ' + (e && e.message || e) }; }
}
function masukanTeks(it) {
  const d = it && it.d || {};
  switch (it && it.jenis) {
    case 'bayar': return `Pembayaran invoice ${d.no || '?'}: ${d.k || ''} ${rp(num(d.n))} (${d.t || ''})`;
    case 'kas': return `Catat kas ${d.jenis || ''}: ${rp(num(d.n))} – ${d.ket || d.kategori || ''} (${d.tgl || ''})`;
    case 'klien': return `Klien baru: ${d.nama || '?'}`;
    case 'event': return `Event baru: ${d.nama || '?'} (${d.tanggal || ''})`;
    case 'closing': return `Closing ${(byId('events', d.eventId) || {}).nama || d.eventId || '?'}: ${(d.biaya || []).length} biaya, ${Object.keys(d.jml || {}).length} menu`;
    case 'simpan': return (d.label || ((d.rec && (d.rec.id || d.rec.no)) ? 'Ubah ' : 'Tambah ') + (NAMA_KOL[d.col] || d.col)) + '';
    case 'hapus': return d.label || 'Hapus ' + (NAMA_KOL[d.col] || d.col) + ' ' + (d.key || '');
    default: return it ? 'Usulan ' + (it.jenis || '?') : 'File usulan';
  }
}
async function masukanJalan() {
  if (MASUK_BUSY || !SESI || !MIG || !api.masukanBaca) return;
  MASUK_BUSY = true;
  try {
    const rb = await api.masukanBaca(); let ok = 0, gagal = 0; const SUDAH = new Set(rb.sudahIds || []); // V16
    const tunggu = [];
    for (const fl of (rb.files || [])) {
      let hasil;
      if (!fl.actor) { if (!isAdmin()) continue; hasil = { ok: 0, gagal: (fl.items.length ? fl.items : [null]).map(it => ({ item: it, alasan: fl.alasan || 'File tidak sah.' })) }; } // V17: file tidak sah hanya diurus laptop Admin
      else {
        // V17: satu file hanya diterapkan otomatis oleh SATU laptop – laptop dengan peran pengirim. Laptop Admin tidak lagi ikut
        // menerapkan kiriman Najmul/Alfian (dua laptop yang terbuka bersamaan sebelum OneDrive sinkron bisa membuat data dobel/bentrok);
        // Admin hanya melihat daftar "menunggu" dan bisa menerapkannya manual bila laptop pengirim memang tidak dipakai.
        if (SESI.peran !== fl.actor.peran) { if (isAdmin() && MANUAL.has(fl.file)) MANUAL.delete(fl.file); else { if (isAdmin()) tunggu.push({ file: fl.file, actor: fl.actor, n: fl.items.length, dibuat: fl.dibuat }); continue; } }
        hasil = { ok: 0, gagal: [] };
        for (const it of fl.items) { if (it && SUDAH.has(it.id)) { hasil.ok++; continue; } const r = await terapkanMasukan(it, fl.actor); if (r.ok) { hasil.ok++; SUDAH.add(it.id); } else hasil.gagal.push({ item: it, alasan: r.alasan }); }
      }
      const rs = await api.masukanSelesai(fl.file, hasil, { actor: fl.actor || null });
      if (rs && rs.ok && !rs.sudah) { ok += hasil.ok; gagal += hasil.gagal.length; }
    }
    if (ok || gagal) { toast(`Usulan iPhone: ${ok} diterapkan${gagal ? ', ' + gagal + ' perlu dicek' : ''}.`, !!gagal); await loadAll(); renderSide(); V.onData && V.onData(); }
    TUNGGU = tunggu;
    const pr = await api.masukanPerlu(); PERLU = pr.items || []; renderAlerts(); if (location.hash === '#/masukan' && V.onData) V.onData();
  } catch (e) { console.error('Kotak masuk iPhone', e); }
  finally { MASUK_BUSY = false; }
}
ROUTES['masukan'] = () => {
  const dr = () => {
    const tg = TUNGGU.length && isAdmin() ? `<div class="card flat" style="margin-bottom:14px"><h3>Menunggu laptop peran pengirim</h3><p class="hint" style="margin-top:0">Kiriman ini diterapkan otomatis oleh laptop orang yang mengirim. Terapkan di laptop Admin <b>hanya bila laptop itu sedang tidak dipakai</b> (tertutup) dan OneDrive di laptop ini sudah selesai sinkron – bila dua laptop menerapkan file yang sama sebelum sinkron, data bisa dobel.</p>${TUNGGU.map((t, i) => `<div class="row" style="margin-top:6px"><span><b>${esc(t.actor.nama)}</b> (${esc(PERAN_NAMA[t.actor.peran] || t.actor.peran)}) · ${t.n} ubahan · ${t.dibuat ? esc(new Date(t.dibuat).toLocaleString('id-ID')) : ''}</span><span class="sp"></span><button class="btn sm" data-a="terapkan" data-i="${i}">Terapkan di laptop ini</button></div>`).join('')}</div>` : '';
    $('#view').innerHTML = head('Sistem', 'Kiriman dari iPhone', 'Usulan yang tidak bisa diterapkan otomatis ada di bawah. Baca alasannya, masukkan manual di laptop bila masih perlu, lalu tekan “Sudah dicek”.', '<a class="btn" href="#/">Beranda</a>') + tg + (PERLU.length ? `<div class="lines">${PERLU.map((p, i) => `<div class="card flat" style="padding:12px 14px;border-color:var(--red)"><div class="mini">${p.actor ? esc(p.actor.nama) + ' (' + esc(PERAN_NAMA[p.actor.peran] || p.actor.peran) + ')' : 'Pengirim tidak dikenal'} · ${p.dibuat ? esc(new Date(p.dibuat).toLocaleString('id-ID')) : ''}</div>${(p.gagal || []).map(g => `<div style="margin-top:6px"><b>${esc(masukanTeks(g.item))}</b><div class="neg">${esc(g.alasan || '')}</div></div>`).join('')}<div class="row" style="margin-top:8px"><button class="btn sm" data-a="dicek" data-i="${i}">Sudah dicek</button></div></div>`).join('')}</div>` : '<div class="empty">Tidak ada usulan yang perlu dicek.</div>');
  };
  V.act = async (a, b) => { if (a === 'terapkan') { const t = TUNGGU[+b.dataset.i]; if (!t || !sure(b, 'Laptop ' + t.actor.nama + ' sedang tertutup? Tekan lagi')) return; MANUAL.add(t.file); await masukanJalan(); dr(); return; } if (a === 'dicek') { const p = PERLU[+b.dataset.i]; if (!p) return; await api.masukanTutup(p.file); const pr = await api.masukanPerlu(); PERLU = pr.items || []; renderAlerts(); dr(); } };
  V.onData = dr; dr();
};

// ---------- V12: Alur Aplikasi (flowchart swimlane; file yang sama dengan artifact “Flowchart Monza Coffee Workspace”) ----------
ROUTES['alur'] = () => {
  $('#view').className = 'full';
  $('#view').innerHTML = `<div class="bar" style="padding:10px 32px;justify-content:flex-start;gap:16px"><span class="crumb">Sistem › Alur Aplikasi</span><span class="mini">Flowchart alur kerja aplikasi ini – ikut diperbarui di setiap versi baru.</span></div><iframe class="inv-frame" id="alurf" src="flowchart.html" title="Alur Aplikasi"></iframe>`;
};
// ---------- Online V1.2: Aturan harga & kerja sama (pindah dari Pengaturan ke Commerce; Najmul boleh mengelola) ----------
ROUTES['commerce/aturan'] = () => {
  F = { aturan: clone(atur()) }; F.aturan.snkTeks = F.aturan.snk.join('\n');
  const rev0 = ATURDOC.rev || 0;
  draw();
  function draw() {
    $('#view').innerHTML = head('Commerce', 'Aturan Harga &amp; Kerja Sama', 'Zona harga, fee/komisi mitra &amp; Duta Monza, honor, bagi laba, dan syarat &amp; ketentuan. Dikelola Commerce.') + `<div style="max-width:880px">
    <fieldset><legend>Aturan harga &amp; kerja sama (2027)</legend>
      <p class="hint" style="margin:0">Dipakai di event &amp; penawaran paket: harga all-in = harga paket (zona Standar) + selisih zona; perkiraan transport ikut zona. Juga fee/komisi mitra, honor barista pengganti, porsi bagi laba Monza–UPS, patokan festival, serta syarat &amp; ketentuan di penawaran dan invoice.</p>
      <div class="mini" style="font-weight:700">Zona harga</div>
      <div class="lines">${F.aturan.zona.map((z, i) => `<div class="ln" style="grid-template-columns:minmax(0,1fr) 130px 130px 40px"><label>Nama zona${inp('aturan.zona.' + i + '.nama', z.nama, 'placeholder="mis. Kota Bogor"')}</label><label>Selisih harga (Rp)${inp('aturan.zona.' + i + '.selisih', z.selisih, 'inputmode="numeric" placeholder="-150000"')}</label><label>Transport (Rp)${inRp('aturan.zona.' + i + '.transport', z.transport)}</label><button class="btn x" data-a="rmz" data-i="${i}" aria-label="Hapus zona">×</button></div>`).join('')}</div>
      <div class="row"><button class="btn sm" data-a="addz">+ Zona</button><label style="display:flex;gap:6px;align-items:center;margin-left:auto">Zona bawaan data baru<select data-f="aturan.zonaBaru"><option value="">— tanpa zona —</option>${F.aturan.zona.map(z => opt(z.id, z.nama, F.aturan.zonaBaru === z.id)).join('')}</select></label></div>
      <p class="hint" style="margin:0">Selisih harga boleh minus (diskon), mis. <b>-150000</b> untuk Kota Bogor.</p>
      <div class="f3"><label>Fee reseller (%)${inp('aturan.resellerPct', F.aturan.resellerPct, 'inputmode="decimal"')}</label><label>Komisi referral (%)${inp('aturan.referralPct', F.aturan.referralPct, 'inputmode="decimal"')}</label><label>Honor barista per slot (Rp)${inRp('aturan.honor', F.aturan.honor)}</label></div>
      <div class="f3"><label>Komisi Duta Monza (%)${inp('aturan.dutaPct', F.aturan.dutaPct, 'inputmode="decimal"')}</label><label>DP minimum untuk komisi referral/duta (%)${inp('aturan.dpPct', F.aturan.dpPct, 'inputmode="decimal"')}</label><label>Batas bayar komisi (hari setelah DP)${inp('aturan.bayarHari', F.aturan.bayarHari, 'inputmode="numeric"')}</label></div>
      <div class="f3"><label>Porsi laba Monza (%)${inp('aturan.porsiMonza', F.aturan.porsiMonza, 'inputmode="decimal"')}</label><label>Sewa booth festival maks. (% omzet)${inp('aturan.sewaMaxPct', F.aturan.sewaMaxPct, 'inputmode="decimal"')}</label><label>Bagi hasil panitia maks. (%)${inp('aturan.bagiMaxPct', F.aturan.bagiMaxPct, 'inputmode="decimal"')}</label></div>
      <label>Syarat &amp; ketentuan (satu baris = satu butir)<textarea data-f="aturan.snkTeks" style="min-height:150px">${esc(F.aturan.snkTeks)}</textarea></label>
      <label>Berlaku untuk penawaran &amp; invoice bertanggal mulai${inp('aturan.snkMulai', F.aturan.snkMulai, 'type="date"')}</label>
      <p class="hint" style="margin:0">Penawaran &amp; invoice sebelum tanggal ini tetap memakai syarat lama (pelunasan H-14, DP tidak dapat dikembalikan).</p>
      <div class="row"><span class="sp"></span><button class="btn pri" data-a="simpan">Simpan aturan</button></div>
    </fieldset>
    </div>`;
  }
  V.act = async (a, b) => {
    if (a === 'addz') { F.aturan.zona.push({ id: uid('ZN'), nama: '', selisih: '0', transport: '' }); dirty = true; const s = $('#main').scrollTop; draw(); $('#main').scrollTop = s; return; }
    if (a === 'rmz') { F.aturan.zona.splice(+b.dataset.i, 1); dirty = true; const s = $('#main').scrollTop; draw(); $('#main').scrollTop = s; return; }
    if (a === 'simpan') {
      const A = F.aturan, pc = v => String(dec(v) || 0);
      const zona = (A.zona || []).filter(z => (z.nama || '').trim()).map(z => ({ id: z.id || uid('ZN'), nama: z.nama.trim(), selisih: String(numS(z.selisih)), transport: String(num(z.transport) || '') }));
      const aturan = { zona, zonaBaru: zona.some(z => z.id === A.zonaBaru) ? A.zonaBaru : '', resellerPct: pc(A.resellerPct), referralPct: pc(A.referralPct), dutaPct: pc(A.dutaPct), dpPct: pc(A.dpPct) === '0' ? '50' : pc(A.dpPct), bayarHari: String(num(A.bayarHari) || 7), honor: String(num(A.honor) || ''), porsiMonza: pc(A.porsiMonza), sewaMaxPct: pc(A.sewaMaxPct), bagiMaxPct: pc(A.bagiMaxPct), snk: String(A.snkTeks || '').split('\n').map(x => x.trim()).filter(Boolean), snkMulai: A.snkMulai || '' };
      const r = await api.setDoc('aturan', { aturan }, rev0);
      if (!r || !r.ok) { saveErr(r || {}, 'Aturan harga'); await loadAll(); dirty = false; rerender(); return; }
      ATURDOC = await api.getDoc('aturan'); dirty = false; toast('Aturan harga & kerja sama tersimpan.'); rerender();
    }
  };
  V.onData = () => { if (!dirty) rerender(); };
};

// ---------- Online V1.2: Duta Monza (kode promosi di sosmed) ----------
const dutaTerkait = (d, m) => !!(m && m.cara === 'duta' && (m.dutaId === d.id || (normKode(d.kode) && normKode(m.kode) === normKode(d.kode))));
function dutaData(d) {
  const evs = D.events.filter(e => dutaTerkait(d, e.mitra)).sort((a, b) => String(b.tanggal || '').localeCompare(String(a.tanggal || '')));
  const pns = D.penawaran.filter(p => dutaTerkait(d, p.mitra)).sort((a, b) => String(b.tgl || '').localeCompare(String(a.tgl || '')));
  const deal = evs.filter(e => evState(e) !== 'batal'), kom = { sudah: 0, siap: 0, tunggu: 0 };
  deal.forEach(e => { const ks = komisiStatus(e); if (ks && kom[ks.st] != null) kom[ks.st] += ks.km.n; });
  return { evs, pns, deal, kom, tagihan: deal.reduce((a, e) => a + komisiDasar(e), 0), belum: kom.siap + kom.tunggu };
}
const monzaWaNo = () => { let n = String((PROF.data && PROF.data.wa) || PDEF.wa).replace(/\D/g, ''); if (n.startsWith('0')) n = '62' + n.slice(1); return n; };
function qrUrl(teks, px = 480) { // gambar QR (PNG) dibuat di browser, tanpa internet
  const q = qrcode(0, 'M'); q.addData(teks); q.make();
  const n = q.getModuleCount(), m = 4, cell = Math.max(2, Math.floor(px / (n + 2 * m))), c = document.createElement('canvas'); c.width = c.height = cell * (n + 2 * m);
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#000';
  for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) x.fillRect((k + m) * cell, (r + m) * cell, cell, cell);
  return c.toDataURL('image/png');
}
const dutaLink = d => 'https://wa.me/' + monzaWaNo() + '?text=' + encodeURIComponent('Halo Monza Coffee, saya mau tanya paket coffee booth. Kode Duta: ' + normKode(d.kode));
ROUTES['commerce/duta'] = id => {
  const ex = id && id !== 'baru' ? byId('duta', id) : null;
  if (id && id !== 'baru' && !ex) { go('#/commerce/duta'); return; }
  const editing = id === 'baru' || !!ex;
  F = editing ? (ex ? clone(ex) : { id: '', nama: '', kode: '', wa: '', pasangan: '', pasanganWa: '', rekening: '', aktif: true, catatan: '' }) : null;
  draw();
  function draw() {
    let left;
    if (ex) {
      const d = dutaData(ex);
      left = `<div class="g3" style="grid-template-columns:repeat(4,minmax(0,1fr))"><div class="card kpi"><span>Calon klien (penawaran)</span><b>${d.pns.length}</b></div><div class="card kpi"><span>Deal (event)</span><b>${d.deal.length}</b></div><div class="card kpi"><span>Komisi belum dibayar</span><b class="${d.belum ? 'neg' : ''}">${rp(d.belum)}</b></div><div class="card kpi"><span>Komisi sudah dibayar</span><b>${rp(d.kom.sudah)}</b></div></div>
      <div class="card" style="margin-top:12px"><h3>Tautan WhatsApp berkode</h3><p class="hint" style="margin:0 0 8px;word-break:break-all">${esc(dutaLink(ex))}</p><div class="row"><button class="btn sm pri" data-a="dutawa">Salin tautan</button><button class="btn sm" data-a="dutaqr">Unduh QR (PNG)</button></div><img id="dutaQr" alt="QR tautan WhatsApp duta ${esc(normKode(ex.kode))}" src="${qrUrl(dutaLink(ex))}" style="width:160px;height:160px;margin-top:10px;border:1px solid var(--line);border-radius:8px;background:#fff"><p class="hint" style="margin:8px 0 0">Duta menaruh tautan atau QR ini di bio/story/poster. Klien yang klik langsung membuka chat Monza dengan kode terisi; tanggal chat pertama dicatat Najmul sebagai tanggal konsultasi pertama.</p></div>
      <h2 style="margin-top:16px">Event dari kode ini</h2>${d.evs.length ? `<table class="tbl"><tbody>${d.evs.map(e => { const ks = komisiStatus(e); return `<tr class="click" data-go="#/commerce/event/${esc(e.id)}"><td>${fDate(e.tanggal, 1)}</td><td><b>${esc(e.nama)}</b><div class="mini">${esc(e.id)} · ${esc(e.eo || '')}</div></td><td class="r">${rp(komisiDasar(e))}</td><td>${ks ? (ks.st === 'sudah' ? '<span class="chip ok">Komisi dibayar</span>' : ks.st === 'siap' ? `<span class="chip ${ks.telat ? 'red' : 'warn'}">Siap dibayar${ks.batas ? ' · maks ' + fDate(ks.batas, 1) : ''}</span>` : ks.st === 'batal' ? '<span class="chip dark">Batal</span>' : '<span class="chip">Menunggu DP</span>') + ' ' + rp(ks.km.n) : ''}</td></tr>`; }).join('')}</tbody></table>` : '<div class="empty">Belum ada event dengan kode ini.</div>'}
      <h2 style="margin-top:16px">Penawaran dari kode ini</h2>${d.pns.length ? `<table class="tbl"><tbody>${d.pns.map(p => `<tr class="click" data-go="#/commerce/penawaran/${esc(p.id)}"><td>${fDate(p.tgl, 1)}</td><td><b>${esc(p.id)}</b><div class="mini">${esc(p.acara || p.eo || '')}</div></td><td class="r">${pnTotTxt(p)}</td><td>${pnChip(p)}</td></tr>`).join('')}</tbody></table>` : '<div class="empty">Belum ada penawaran dengan kode ini.</div>'}`;
    } else {
      const arr = [...D.duta].map(x => ({ x, d: dutaData(x) })), tot = arr.reduce((a, r) => ({ pn: a.pn + r.d.pns.length, deal: a.deal + r.d.deal.length, belum: a.belum + r.d.belum, sudah: a.sudah + r.d.kom.sudah, tagih: a.tagih + r.d.tagihan }), { pn: 0, deal: 0, belum: 0, sudah: 0, tagih: 0 });
      const top = arr.filter(r => r.d.deal.length).sort((a, b) => b.d.deal.length - a.d.deal.length || b.d.tagihan - a.d.tagihan)[0];
      left = `<div class="g3" style="grid-template-columns:repeat(4,minmax(0,1fr))"><div class="card kpi"><span>Duta aktif</span><b>${arr.filter(r => r.x.aktif !== false).length}</b></div><div class="card kpi"><span>Calon klien → deal</span><b>${tot.pn} → ${tot.deal}</b></div><div class="card kpi"><span>Komisi belum dibayar</span><b class="${tot.belum ? 'neg' : ''}">${rp(tot.belum)}</b></div><div class="card kpi"><span>Komisi sudah dibayar</span><b>${rp(tot.sudah)}</b></div></div>
      ${top ? `<div class="box info" style="margin:12px 0">Duta terbaik: <b>${esc(top.x.nama)}</b> (${top.d.deal.length} deal · ${rp(top.d.tagihan)}).</div>` : ''}
      ${lst('duta', { unit: 'duta', rows: arr, cari: ({ x }) => [x.nama, x.kode, x.wa].join(' '), ph: 'Cari nama atau kode…', sort: ['nama', 1],
        cols: [{ k: 'nama', l: 'Duta', v: r => r.x.nama }, { k: 'kode', l: 'Kode', v: r => r.x.kode }, { k: 'pn', l: 'Calon klien', r: 1, v: r => r.d.pns.length, d0: -1 }, { k: 'deal', l: 'Deal', r: 1, v: r => r.d.deal.length, d0: -1 }, { k: 'belum', l: 'Komisi belum dibayar', r: 1, v: r => r.d.belum || null, d0: -1 }, { k: 'sudah', l: 'Sudah dibayar', r: 1, v: r => r.d.kom.sudah || null, d0: -1 }],
        row: ({ x, d }) => `<tr class="click" data-go="#/commerce/duta/${esc(x.id)}"><td><b>${esc(x.nama)}</b>${x.aktif === false ? ' <span class="chip dark">Tidak aktif</span>' : ''}</td><td><b>${esc(normKode(x.kode))}</b></td><td class="r">${d.pns.length}</td><td class="r">${d.deal.length}</td><td class="r ${d.belum ? 'neg' : ''}">${d.belum ? rp(d.belum) : '—'}</td><td class="r">${d.kom.sudah ? rp(d.kom.sudah) : '—'}</td></tr>`,
        empty0: '<div class="empty">Belum ada Duta Monza. Tambahkan duta dan kodenya, lalu bagikan tautan WhatsApp berkodenya.</div>' })}`;
    }
    $('#view').innerHTML = head('Commerce', ex ? esc(ex.nama) : 'Duta Monza', ex ? 'Kode ' + esc(normKode(ex.kode)) : 'Siapa saja boleh jadi Duta Monza. Duta membagikan kode; klien yang deal memakai kode itu memberi komisi ke duta.', ex ? '<a class="btn" href="#/commerce/duta">Kembali ke daftar</a>' : '<a class="btn pri" href="#/commerce/duta/baru">+ Duta baru</a>') + `
    <div class="split"><div>${left}</div>
    <div class="sticky">${editing ? `<div class="grid"><fieldset><legend>${ex ? 'Data duta' : 'Duta baru'}</legend>
      <label>Nama duta${inp('nama', F.nama)}</label>
      <div class="f2"><label>Kode (unik, huruf/angka)${inp('kode', F.kode, 'autocapitalize="characters" placeholder="mis. ANI7"')}</label><label>No. WA duta${inp('wa', F.wa, 'inputmode="tel"')}</label></div>
      <div class="f2"><label>Nama pasangan <span class="mini">(kode tidak boleh dipakai untuk acaranya)</span>${inp('pasangan', F.pasangan || '')}</label><label>No. WA pasangan${inp('pasanganWa', F.pasanganWa || '', 'inputmode="tel"')}</label></div>
      <label>Rekening / e-wallet untuk komisi${inp('rekening', F.rekening || '', 'placeholder="mis. BCA 1234567 a.n. …"')}</label>
      <label class="chk"><input type="checkbox" data-f="aktif"${F.aktif !== false ? ' checked' : ''}> Duta aktif</label>
      <label>Catatan<textarea data-f="catatan">${esc(F.catatan || '')}</textarea></label>
      <p class="hint" style="margin:0">Aturan: acara duta sendiri dan pasangannya tidak boleh memakai kode; keluarga lain boleh. Satu event satu kode, satu kode boleh dipakai banyak event.</p>
    </fieldset><div class="row"><button class="btn pri" data-a="save">Simpan</button><a class="btn" href="#/commerce/duta">Tutup</a><span class="sp"></span>${ex ? '<button class="btn danger" data-a="del">Hapus</button>' : ''}</div></div>` : '<div class="card flat"><h3>Dipakai di mana?</h3><p class="hint" style="margin:0">Di Event dan Penawaran, pilih “Memakai kode Duta Monza”, ketik kodenya, dan isi tanggal konsultasi pertama. Komisi duta dibayar setelah DP masuk (maks. H+7) dan ikut tercatat sebagai biaya event.</p></div>'}</div></div>`;
  }
  V.act = async (a, b) => {
    if (a === 'dutaqr') { const l = document.createElement('a'); l.href = qrUrl(dutaLink(ex), 900); l.download = 'QR Duta ' + normKode(ex.kode) + '.png'; document.body.appendChild(l); l.click(); l.remove(); toast('QR diunduh. Tempel di poster atau story duta.'); return; }
    if (a === 'dutawa') { await api.copy(dutaLink(ex)); toast('Tautan WhatsApp disalin.'); return; }
    if (a === 'save') {
      F.kode = normKode(F.kode);
      if (!F.nama.trim()) { toast('Isi nama duta dulu.', 1); return; }
      if (F.kode.length < 3) { toast('Kode minimal 3 huruf/angka.', 1); return; }
      const dup = dutaByKode(F.kode); if (dup && dup.id !== F.id) { toast('Kode ' + F.kode + ' sudah dipakai duta lain (' + dup.nama + ').', 1); return; }
      const isNew = !ex; if (isNew) F.id = uid('DT');
      const r = await put('duta', F, isNew);
      if (!r.ok) { saveErr(r, 'Duta'); if (r.code === 'conflict') { await loadAll(); dirty = false; rerender(); } return; }
      dirty = false; toast('Duta tersimpan.'); go('#/commerce/duta/' + r.rec.id);
    }
    if (a === 'del') {
      const d = dutaData(ex);
      if (d.evs.length || d.pns.length) { toast('Duta ini punya ' + d.evs.length + ' event dan ' + d.pns.length + ' penawaran, jadi tidak dihapus. Tandai tidak aktif saja.', 1); return; }
      if (!sure(b, 'Yakin hapus?')) return; const r = await del('duta', ex); if (!r.ok) { saveErr(r, 'Duta'); return; }
      dirty = false; toast('Duta dihapus.'); go('#/commerce/duta');
    }
  };
  V.onData = () => { if (!dirty) rerender(); };
};

// ---------- Pengaturan ----------
const PDEF = { nama: 'Monza Coffee', alamat: 'Bogor, Indonesia', wa: '+62 851-2336-3060', ig: '@monzacoffee.id', ttd: '', bank: 'BCA', rek: '4970956692', an: 'Najmul Mujahidah', qris: '' }; // sama dengan bawaan modul Invoice V1
ROUTES['pengaturan'] = () => {
  F = { ...PDEF, ...(PROF.data || {}) };
  F.biayaTpl = clone(biayaTpl());
  const rev0 = PROF.rev;
  let AK = null; // V14: daftar akun (Admin)
  if (isAdmin()) api.akunList().then(r => { if (r && r.ok) { AK = r.akun.map(a => ({ ...a, sandi: '' })); const el = $('#akunBox'); if (el) el.innerHTML = akunHtml(); } });
  draw();
  function akunHtml() {
    if (!AK) return '<p class="hint">Memuat akun…</p>';
    return `<div class="lines">${AK.map((a, i) => `<div class="ln akun-ln"><label>Nama<input data-ak="${i}|nama" value="${esc(a.nama)}"></label><label>Peran<select data-ak="${i}|peran"${a.id === 'admin' ? ' disabled' : ''}>${Object.entries(PERAN_NAMA).map(([k, v]) => opt(k, v, a.peran === k)).join('')}</select></label><label>Kata sandi baru<input type="password" data-ak="${i}|sandi" value="${esc(a.sandi || '')}" placeholder="${a.adaSandi ? 'biarkan kosong' : 'wajib diisi'}" autocomplete="new-password"></label><button class="btn sm pri" data-a="aksave" data-i="${i}">Simpan</button></div>
      <div class="mini" style="margin:-4px 0 6px">${a.adaSandi ? 'Sudah punya kata sandi' : '<b style="color:var(--red)">Belum punya kata sandi – belum bisa masuk</b>'}${a.id !== 'admin' ? ` · <label class="chk" style="display:inline-flex"><input type="checkbox" data-ak="${i}|aktif"${a.aktif !== false ? ' checked' : ''}> aktif</label>` : ''}</div>`).join('')}</div>
      <div class="row"><button class="btn sm" data-a="akadd">+ Akun</button></div>
      <p class="hint">Kata sandi dibuat dan di-reset oleh Admin saja (minimal 4 huruf/angka), disimpan sebagai kode acak (hash) di <b>pengaturan/akun.json</b>. Ini pagar di aplikasi, bukan keamanan sungguhan: siapa pun yang membuka folder OneDrive tetap bisa membuka file data.</p>`;
  }
  function jejakHtml() {
    if (!JEJAK.length) return '<p class="hint" style="margin:0">Tidak ada. Semua file terakhir disimpan oleh peran pemilik bagiannya.</p>';
    return `<div class="lines">${JEJAK.slice(0, 40).map((j, i) => `<div class="card flat" style="padding:10px 12px;border-color:var(--red)"><b class="neg">${esc(j.ket)}</b><div class="mini">${j.upd ? esc(new Date(j.upd).toLocaleString('id-ID')) : ''}${j.dev ? ' · perangkat ' + esc(j.dev) : ''}</div><div class="row" style="margin-top:6px"><button class="btn sm" data-a="jkok" data-i="${i}">Sudah dicek</button></div></div>`).join('')}</div>${JEJAK.length > 40 ? `<p class="hint">… dan ${JEJAK.length - 40} lainnya.</p>` : ''}`;
  }
  function draw() {
    if (!isAdmin()) { // V14: selain Admin hanya folder data, sapaan, dan akun sendiri
      $('#view').innerHTML = head('Sistem', 'Pengaturan', 'Pengaturan aplikasi (Data Monza, template biaya, akun) hanya bisa diubah Admin.') + `
      <div class="g2" style="align-items:start"><div class="grid">
        <div class="card"><h2>Akun</h2><p style="margin:0 0 8px">Masuk sebagai <b>${esc(SESI.nama)}</b> – ${esc(PERAN_NAMA[SESI.peran])}.</p><p class="hint" style="margin:0 0 10px">Bisa menambah &amp; mengubah: <b>${(PERAN_ZONA[SESI.peran] || []).map(z => ZONA_NAMA[z]).join(', ')}</b>. Bagian lain hanya dilihat. Lupa kata sandi? Minta Admin me-reset.</p><button class="btn" data-a="keluar">Keluar</button></div>
        <div class="card"><h2>Folder data</h2><p style="margin:0 0 8px;word-break:break-all"><b>${esc(INFO.folder || '')}</b></p>
          <div class="row"><button class="btn" data-a="folder">Ganti folder…</button><button class="btn" data-a="open">Buka folder</button></div>
          <p class="hint">Pilih folder <b>Data Aplikasi</b> di OneDrive yang sama dengan laptop lain. Setelah ganti folder, masuk lagi.</p></div>
      </div><div class="grid">
        <div class="card"><h2>Sapaan &amp; tur aplikasi</h2><div class="row"><button class="btn" data-a="wzplay">Putar ulang sapaan</button><button class="btn" data-a="wztour">Buka tur aplikasi</button></div></div>
        <div class="card flat"><h3>Tentang aplikasi</h3><p class="hint" style="margin:0">${esc(INFO.name || 'Monza Coffee Workspace')} versi ${esc(INFO.version || '')} · perangkat ${esc(INFO.device || '')}.</p></div>
      </div></div>`;
      return;
    }
    $('#view').innerHTML = head('Sistem', 'Pengaturan', 'Akun & peran, cadangan data, folder data, impor dari Monza Invoice V1, template biaya tetap event, Data Monza (kop invoice), dan salinan konflik OneDrive. Hanya Admin.') + `
    <div class="g2" style="align-items:start"><div class="grid">
      <div class="card"><h2>Akun &amp; peran</h2><div id="akunBox">${akunHtml()}</div></div>
      <div class="card"><h2>Jejak pengubah ${JEJAK.length ? `<span class="chip red">${JEJAK.length}</span>` : ''}</h2><p class="hint" style="margin:0 0 10px">Setiap file mencatat siapa yang terakhir menyimpan. Peringatan merah muncul bila file diubah oleh peran yang bukan pemilik bagiannya, atau disimpan tanpa login (aplikasi V13). Ini deteksi setelah kejadian, bukan pencegahan.</p>${jejakHtml()}</div>
      <div class="card"><h2>Cadangan data</h2><p class="hint" style="margin:0 0 10px">Menyalin <b>seluruh</b> folder data ke folder baru bertanggal di sebelahnya (ikut tersimpan di OneDrive), mis. “Cadangan Data Aplikasi - 2026-12-13 2130”. Recycle Bin dan riwayat versi file OneDrive tetap bisa dipakai memulihkan.</p>
        <button class="btn pri" data-a="backup">Cadangkan data</button><div id="bkres" style="margin-top:8px"></div></div>
      <div class="card"><h2>Pemindahan data V14</h2>${MIG ? `<p style="margin:0 0 6px">Sudah dijalankan <b>${esc(new Date(MIG.tgl).toLocaleString('id-ID'))}</b> oleh ${esc(MIG.oleh || '')} (${esc(MIG.perangkat || '')}).</p><p class="hint" style="margin:0 0 6px">Salinan dibuat: ${MIG.jumlah.hargajual} harga jual menu · ${MIG.jumlah.persiapan} persiapan bahan · ${MIG.jumlah.dompet ? 'data dompet Kas' : 'tanpa data dompet'}. File lama V13 tidak diubah.</p><p class="hint" style="margin:0 0 10px;word-break:break-all">Cadangan otomatis: ${esc(MIG.cadangan || '')}</p>
        <button class="btn danger" data-a="migundo">Batalkan pemindahan data</button><p class="hint">Hanya bila ingin kembali ke V13. File baru V14 dipindah ke folder <b>_batal_migrasi_v14</b> (tidak dihapus). Perubahan harga jual, persiapan bahan, dan saldo awal dompet sesudah pemindahan tidak terbawa ke V13.</p>` : '<p class="hint">Belum dijalankan.</p>'}</div>
      <div class="card"><h2>Folder data</h2><p style="margin:0 0 8px;word-break:break-all"><b>${esc(INFO.folder || '')}</b></p>
        <div class="row"><button class="btn" data-a="folder">Ganti folder…</button><button class="btn" data-a="open">Buka folder</button></div>
        <p class="hint">Pilih folder di OneDrive yang sama di MacBook dan Windows. Ganti folder tidak memindahkan data lama. Edit di satu perangkat pada satu waktu, dan tunggu OneDrive selesai sinkron.</p></div>
      <div class="card"><h2>Impor dari Monza Invoice V1</h2><p class="hint" style="margin:0 0 10px">Menyalin semua invoice dan Data Monza dari folder data V1 ke workspace. Invoice dengan nomor yang sudah ada dilewati. Folder V1 tidak diubah.</p>
        <button class="btn" data-a="v1">Pilih folder data V1…</button><div id="v1res" style="margin-top:8px"></div></div>
      <div class="card"><h2>Salinan konflik OneDrive ${CONF.length ? `<span class="chip red">${CONF.length}</span>` : ''}</h2>
        ${CONF.length ? `<p class="hint" style="margin:0 0 10px">Terjadi bila satu data diubah di dua perangkat sebelum OneDrive selesai sinkron. Pilih salinan mana yang dipakai. File yang diganti/dibuang tidak hilang — dipindah ke folder <b>_cadangan_konflik</b>.</p>
          <div class="lines">${CONF.map((c, i) => `<div class="card flat" style="padding:10px 12px"><b>${esc(c.id)}</b><div class="mini" style="word-break:break-all">${esc(c.file)}${c.dev ? ' · dari ' + esc(c.dev) : ''}${c.upd ? ' · ' + esc(new Date(c.upd).toLocaleString('id-ID')) : ''}</div><div class="row" style="margin-top:8px"><button class="btn sm" data-a="keep" data-i="${i}">Pakai salinan ini</button><button class="btn sm danger" data-a="drop" data-i="${i}">Buang salinan</button></div></div>`).join('')}</div>`
        : '<p class="hint" style="margin:0">Tidak ada salinan konflik. Bagus.</p>'}</div>
      <div class="card"><h2>Sapaan &amp; tur aplikasi</h2><p class="hint" style="margin:0 0 10px">Sapaan peluncuran “New Chapter Monza Coffee” tampil penuh sekali di tiap perangkat; pembukaan berikutnya cukup logo sebentar. Tur menjelaskan alur kerja aplikasi.</p>
        <div class="row"><button class="btn" data-a="wzplay">Putar ulang sapaan</button><button class="btn" data-a="wztour">Buka tur aplikasi</button></div></div>
      <div class="card flat"><h3>Tentang</h3><p class="hint" style="margin:0">Masuk sebagai ${esc(SESI.nama)} (Admin). ${esc(INFO.name || 'Monza Coffee Workspace')} versi ${esc(INFO.version || '')} · perangkat ${esc(INFO.device || '')}. Berjalan tanpa internet; semua data ada di folder data di atas.</p></div>
    </div>
    <div class="grid"><fieldset><legend>Template biaya tetap event</legend>
      <p class="hint" style="margin:0">Biaya yang hampir selalu keluar di setiap event (mis. Transport, Es batu, nanti juga kru). Otomatis terisi di <b>Perkiraan biaya event</b> setiap event &amp; penawaran baru; nominal tetap bisa diubah per event. Biaya kadang-kadang (tol, parkir, peralatan dadakan) ditambah langsung di event.</p>
      <div class="lines">${F.biayaTpl.map((b, i) => `<div class="ln" style="grid-template-columns:minmax(0,1fr) 150px 40px"><label>Keterangan${inp('biayaTpl.' + i + '.ket', b.ket, 'placeholder="mis. Transport"')}</label><label>Nominal biasa (Rp)${inRp('biayaTpl.' + i + '.n', b.n)}</label><button class="btn x" data-a="rmt" data-i="${i}" aria-label="Hapus">×</button></div>`).join('') || '<p class="hint" style="margin:0">Template kosong.</p>'}</div>
      <div class="row"><button class="btn sm" data-a="addt">+ Biaya tetap</button><span class="sp"></span><button class="btn pri" data-a="prof">Simpan template</button></div>
    </fieldset>
    <fieldset><legend>Data Monza Coffee (kop invoice)</legend>
      <label>Nama usaha${inp('nama', F.nama)}</label>
      <div class="f2"><label>Instagram${inp('ig', F.ig)}</label><label>WhatsApp${inp('wa', F.wa, 'inputmode="tel"')}</label></div>
      <label>Lokasi${inp('alamat', F.alamat)}</label>
      <label>Nama penanda tangan${inp('ttd', F.ttd)}</label>
      <div class="f2"><label>Bank${inp('bank', F.bank)}</label><label>No. rekening${inp('rek', F.rek, 'inputmode="numeric"')}</label></div>
      <label>Atas nama (a.n.)${inp('an', F.an)}</label>
      <label>Gambar QRIS Monza<input type="file" id="qrIn" accept="image/png,image/jpeg"></label>
      <div class="row" id="qrBox">${F.qris ? `<img src="${F.qris}" alt="QRIS" style="width:90px;border-radius:6px;background:#fff;border:1px solid var(--line)"><button class="btn sm" data-a="qrdel">Hapus QRIS</button>` : '<span class="mini">Belum ada gambar QRIS.</span>'}</div>
      ${PROF.data ? '' : '<div class="box info">Data Monza belum tersimpan di folder ini. Impor dari V1 atau isi lalu simpan.</div>'}
      <div class="row"><button class="btn pri" data-a="prof">Simpan Data Monza</button></div>
    </fieldset></div></div>`;
  }
  V.input = e => {
    const el = e.target;
    if (el.dataset.ak) { const [i, k] = el.dataset.ak.split('|'); AK[+i][k] = el.type === 'checkbox' ? el.checked : el.value; return; }
    if (el.id === 'qrIn') {
      const f = el.files && el.files[0]; if (!f) return;
      const im = new Image(), u = URL.createObjectURL(f);
      im.onload = () => { const m = 520, k = Math.min(1, m / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); F.qris = c.toDataURL('image/jpeg', .9); dirty = true; draw(); toast('QRIS terpasang. Tekan “Simpan Data Monza”.'); };
      im.onerror = () => { URL.revokeObjectURL(u); toast('Gambar QRIS tidak bisa dibaca.', 1); }; im.src = u; return;
    }
    if (el.dataset.f) bindVal(el);
  };
  V.act = async (a, b) => {
    if (a === 'keluar') { keluar(); return; }
    if (a === 'akadd') { AK.push({ id: '', nama: '', peran: 'commerce', adaSandi: false, aktif: true, sandi: '' }); $('#akunBox').innerHTML = akunHtml(); return; }
    if (a === 'aksave') {
      const x = AK[+b.dataset.i]; if (!x.id && !x.sandi) { toast('Akun baru perlu kata sandi.', 1); return; }
      const r = await api.akunSet({ id: x.id, nama: x.nama, peran: x.peran, aktif: x.aktif !== false, sandi: x.sandi || '' }); iphoneJadwal(1500);
      if (!r || !r.ok) { toast((r && r.msg) || 'Akun gagal disimpan.', 1); return; }
      AK = r.akun.map(y => ({ ...y, sandi: '' })); $('#akunBox').innerHTML = akunHtml(); toast('Akun ' + x.nama + ' tersimpan' + (x.sandi ? ' dengan kata sandi baru.' : '.'));
      const st = await api.authStatus(); if (st.sesi) { SESI = st.sesi; renderSide(); } return;
    }
    if (a === 'jkok') { const j = JEJAK[+b.dataset.i]; try { const ok = JSON.parse(localStorage.getItem(JK_LS) || '{}'); ok[j.key] = 1; localStorage.setItem(JK_LS, JSON.stringify(ok)); } catch (e) {} jejakCek(); const d = dirty; draw(); dirty = d; renderAlerts(); return; }
    if (a === 'backup') { b.disabled = true; b.textContent = 'Menyalin…'; const r = await api.backup(); b.disabled = false; b.textContent = 'Cadangkan data'; const el = $('#bkres'); if (r && r.ok) { if (el) el.innerHTML = `<div class="box ok">Cadangan dibuat: ${r.files} file di<br><b style="word-break:break-all">${esc(r.folder)}</b></div>`; toast('Cadangan data dibuat.'); } else toast('Cadangan gagal: ' + ((r && r.msg) || ''), 1); return; }
    if (a === 'migundo') { if (!sure(b, 'Yakin batalkan pemindahan?')) return; const r = await api.migrasiUndo(); if (!r || !r.ok) { toast((r && r.msg) || 'Gagal.', 1); return; } toast('Pemindahan data V14 dibatalkan. Aplikasi akan memuat ulang.'); setTimeout(() => location.reload(), 1200); return; }
    if (a === 'wzplay') { if (window.MZWelcome) MZWelcome.play(); return; }
    if (a === 'wztour') { if (window.MZWelcome) MZWelcome.tour(); return; }
    if (a === 'folder') { if (dirty && !confirm('Perubahan belum disimpan. Lanjut ganti folder?')) return; const f = await api.chooseFolder(); if (f) { dirty = false; location.reload(); } }
    if (a === 'open') api.openFolder();
    if (a === 'v1') {
      const r = await api.importV1(); if (!r) return;
      if (!r.ok) { toast(r.msg, 1); return; }
      const msg = `Impor V1 selesai: ${r.copied} invoice disalin${r.skipped ? `, ${r.skipped} dilewati (nomor sudah ada)` : ''}${r.broken ? `, ${r.broken} file tidak terbaca` : ''}.${r.profil ? ' Data Monza ikut disalin.' : ''}`;
      await loadAll(); renderSide(); if (!dirty) rerender(); toast(msg); const v = $('#v1res'); if (v) v.innerHTML = `<div class="box ok">${esc(msg)}</div>`;
    }
    if (a === 'keep' || a === 'drop') {
      if (!sure(b)) return;
      const c = CONF[+b.dataset.i]; const r = await api.resolve(c.file, a); if (!r.ok) { toast((r && r.msg) || 'Gagal membereskan salinan.', 1); return; }
      await loadAll(); renderSide(); toast(a === 'keep' ? 'Salinan dipakai; data lama dipindah ke _cadangan_konflik.' : 'Salinan dipindah ke _cadangan_konflik.'); const d = dirty; draw(); dirty = d; renderAlerts();
    }
    if (a === 'qrdel') { F.qris = ''; dirty = true; draw(); }
    if (a === 'addt') { F.biayaTpl.push({ ket: '', n: '' }); dirty = true; draw(); }
    if (a === 'rmt') { F.biayaTpl.splice(+b.dataset.i, 1); dirty = true; draw(); }
    if (a === 'prof') {
      const { _rev, _upd, _dev, ...p } = F;
      p.biayaTpl = (F.biayaTpl || []).filter(x => (x.ket || '').trim()).map(x => ({ ket: x.ket.trim(), n: String(num(x.n) || '') }));
      const r = await api.setProfil(p, rev0);
      if (!r.ok) { toast('Data Monza baru saja diubah dari perangkat lain' + (r.current && r.current._dev ? ' (' + r.current._dev + ')' : '') + '. Versi terbaru dimuat — ulangi perubahan lalu simpan lagi.', 1); PROF = await api.getProfil(); dirty = false; rerender(); return; }
      PROF = { data: r.rec, rev: r.rec._rev }; dirty = false; toast('Data Monza & template biaya tersimpan.'); rerender();
    }
  };
  V.onData = () => { if (!dirty) rerender(); };
};

// Pengaman tampilan: halaman utama tidak boleh ikut tergulir (bila tergulir, seluruh jendela tampak kosong)
const fixScroll = () => { const r = document.scrollingElement || document.documentElement; if (r.scrollTop || r.scrollLeft) r.scrollTo(0, 0); if (document.body.scrollTop) document.body.scrollTop = 0; };
window.addEventListener('scroll', fixScroll, true);
document.addEventListener('focusin', () => requestAnimationFrame(fixScroll));

// ================= V14: hanya-lihat per peran, jejak pengubah, login & pemindahan data =================
let RO_Z = null;
// Tombol yang tetap boleh dipakai saat hanya melihat (tidak menulis data)
const RO_OK = new Set(['kbcopy', 'pdf', 'wa', 'grafik', 'bukaRingkas', 'wzplay', 'wztour']);
function roApply() {
  const v = $('#view'); if (!v.classList.contains('ro')) return;
  v.querySelectorAll('input,select,textarea').forEach(el => { if (el.closest('.rw,.lv-bar,.rg') || el.dataset.lsq || el.type === 'search') return; if (!el.disabled) el.disabled = true; });
  v.querySelectorAll('[data-a]').forEach(b => { if (b.closest('.rw') || RO_OK.has(b.dataset.a)) return; b.style.display = 'none'; });
  v.querySelectorAll('a[href*="/baru"],a[href*="baru="]').forEach(a => { if (!a.closest('.rw')) a.style.display = 'none'; });
}
new MutationObserver(() => roApply()).observe($('#view'), { childList: true, subtree: true });
function aturZona(k) {
  const z = zonaRute(k); RO_Z = z && !boleh(z) ? z : null;
  $('#view').classList.toggle('ro', !!RO_Z); roApply();
}
// Jejak pengubah: file yang terakhir disimpan oleh peran yang bukan pemilik zonanya (atau tanpa login setelah pemindahan V14)
const JK_LS = 'mz_jejak_ok_v14';
let JEJAK = [];
const COL_NAMA = { events: 'Event', paket: 'Paket', klien: 'Klien', penawaran: 'Penawaran', promo: 'Promo', invoices: 'Invoice', kas: 'Catatan kas', hargajual: 'Harga jual', bahan: 'Bahan', menu: 'Menu', closing: 'Closing', setkemasan: 'Set kemasan', peralatan: 'Peralatan', persiapan: 'Persiapan bahan', duta: 'Duta Monza' };
function jejakCek() {
  JEJAK = []; if (!MIG) return;
  let ok = {}; try { ok = JSON.parse(localStorage.getItem(JK_LS) || '{}') || {}; } catch (e) {}
  const cek = (nama, z, r, key) => {
    if (!r || ok[key]) return;
    if (r._peran) { if (!(PERAN_ZONA[r._peran] || []).includes(z)) JEJAK.push({ key, ket: `${nama} disimpan ${r._by || '?'} (${PERAN_NAMA[r._peran] || r._peran}) – bagian ${ZONA_NAMA[z]}`, upd: r._upd, dev: r._dev }); }
    else if (r._upd && r._upd > MIG.tgl) JEJAK.push({ key, tanpa: true, ket: `${nama} disimpan tanpa login dari ${r._dev || 'perangkat tidak dikenal'} (kemungkinan aplikasi V13 atau diubah di luar aplikasi)`, upd: r._upd, dev: r._dev });
  };
  COLS.forEach(c => D[c].forEach(r => cek(`${COL_NAMA[c]} “${c === 'invoices' ? r.no : r.nama || r.id}”`, ZONA[c], r, c + '/' + keyOf(c, r) + '@' + (r._rev || 0))));
  if (KASDOC.data) cek('Data dompet Kas', 'cf', KASDOC.data, 'doc/kas@' + (KASDOC.data._rev || 0));
  if (ATURDOC.data) cek('Aturan harga & kerja sama', 'cf', ATURDOC.data, 'doc/aturan@' + (ATURDOC.data._rev || 0));
  if (PROF.data) cek('Data Monza (kop invoice)', 'adm', PROF.data, 'doc/profil@' + (PROF.data._rev || 0));
  JEJAK.sort((a, b) => String(b.upd || '').localeCompare(String(a.upd || '')));
}
async function keluar() {
  if (dirty && !confirm('Perubahan belum disimpan. Tetap keluar?')) return;
  dirty = false; await api.logout(); location.hash = '#/beranda'; location.reload();
}
document.addEventListener('click', e => { if (e.target.id === 'keluarBtn') keluar(); });

// ---------- Layar masuk / siapkan akun / pemindahan data ----------
const gate = html => { let g = $('#gate'); if (!g) { g = document.createElement('div'); g.id = 'gate'; document.body.appendChild(g); } g.innerHTML = `<div class="gate-card"><img src="img/logo-red.png" alt="Monza Coffee" class="gate-logo">${html}</div>`; g.hidden = false; return g; };
const gateTutup = () => { const g = $('#gate'); if (g) g.remove(); };
const gateFoot = st => `<div class="gate-foot"><div>Folder data: <b title="${esc(st.folder)}">${esc(st.folder.split(/[\\/]/).slice(-3).join('/'))}</b></div><div>Perangkat ${esc(st.device)} · Versi ${esc(st.version)}</div><button class="btn sm ghost" data-g="folder">Ganti folder data…</button></div>`;
async function gerbang() {
  const st = await api.authStatus();
  if (st.sesi) { SESI = st.sesi; MIG = st.migrasi; return MIG ? mulaiApp() : layarMigrasi(st); }
  if (st.akunRusak) { const g = gate(`<h1>Tunggu sebentar</h1><p class="lead">File akun sedang disinkronkan OneDrive. Tunggu ikon OneDrive “Up to date”, lalu coba lagi.</p><div class="row"><button class="btn pri" data-g="ulang">Coba lagi</button></div>${gateFoot(st)}`); return ikatGate(g, st); }
  if (!st.akunAda) {
    const ada = st.isi.events + st.isi.invoices + st.isi.menu;
    const g = gate(`<h1>Siapkan akun Admin</h1>
      <p class="lead">Folder data ini belum punya akun. ${ada ? `Folder berisi ${st.isi.events} event, ${st.isi.invoices} invoice, dan ${st.isi.menu} menu.` : '<b>Folder ini masih kosong.</b>'}</p>
      ${ada ? '' : '<div class="box warn">Najmul/Alfian: jangan buat akun di sini. Tekan “Ganti folder data…” dan pilih folder <b>Data Aplikasi</b> di OneDrive yang sama dengan laptop Admin.</div>'}
      <p class="hint">Hanya pemilik (Admin) yang membuat akun ini, sekali saja. Akun Najmul (Commerce &amp; Finance) dan Alfian (Operation) ikut dibuat; kata sandinya diisi Admin di Pengaturan.</p>
      <label>Kata sandi Admin<input type="password" id="gs1" autocomplete="new-password"></label>
      <label>Ulangi kata sandi<input type="password" id="gs2" autocomplete="new-password"></label>
      <div class="gate-err" id="gerr"></div>
      <div class="row"><button class="btn pri" data-g="setup">Buat akun Admin</button></div>${gateFoot(st)}`);
    return ikatGate(g, st);
  }
  const akun = st.akun;
  const g = gate(`<h1>Masuk</h1><p class="lead">Pilih nama Anda, lalu ketik kata sandi.</p>
    <div class="gate-users">${akun.map((a, i) => `<button class="gate-u${i === 0 ? ' on' : ''}" data-u="${esc(a.id)}"${a.adaSandi ? '' : ' disabled title="Belum punya kata sandi – minta Admin membuatnya"'}><b>${esc(a.nama)}</b><span>${esc(PERAN_NAMA[a.peran] || a.peran)}${a.adaSandi ? '' : ' · belum ada kata sandi'}</span></button>`).join('')}</div>
    <label>Kata sandi<input type="password" id="gpw" autocomplete="current-password"></label>
    <div class="gate-err" id="gerr"></div>
    <div class="row"><button class="btn pri" data-g="login">Masuk</button></div>${gateFoot(st)}`);
  const first = akun.find(a => a.adaSandi); if (first) { g.querySelectorAll('.gate-u').forEach(b => b.classList.toggle('on', b.dataset.u === first.id)); }
  setTimeout(() => { const i = $('#gpw'); if (i) i.focus(); }, 50);
  ikatGate(g, st);
}
function ikatGate(g, st) {
  const err = m => { const e = $('#gerr'); if (e) e.textContent = m || ''; };
  const act = async a => {
    if (a === 'ulang') return gerbang();
    if (a === 'folder') { const f = await api.chooseFolder(); if (f) { INFO = await api.info(); gerbang(); } return; }
    if (a === 'setup') {
      const p1 = $('#gs1').value, p2 = $('#gs2').value;
      if (p1 !== p2) return err('Kedua kata sandi tidak sama.');
      const r = await api.authSetup(p1); if (!r.ok) return err(r.msg);
      return gerbang();
    }
    if (a === 'login') {
      const u = g.querySelector('.gate-u.on'); if (!u) return err('Pilih nama dulu.');
      const r = await api.login(u.dataset.u, $('#gpw').value); if (!r.ok) { err(r.msg); $('#gpw').select(); return; }
      return gerbang();
    }
  };
  g.onclick = e => { const u = e.target.closest('.gate-u'); if (u && !u.disabled) { g.querySelectorAll('.gate-u').forEach(b => b.classList.toggle('on', b === u)); const i = $('#gpw'); if (i) i.focus(); return; } const b = e.target.closest('[data-g]'); if (b) act(b.dataset.g); };
  g.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); act($('#gpw') ? 'login' : $('#gs1') ? 'setup' : 'ulang'); } };
}
function layarMigrasi(st) {
  if (SESI.peran !== 'admin') {
    const g = gate(`<h1>Menunggu Admin</h1><p class="lead">Folder data ini masih memakai susunan V13. Admin perlu membuka V14 di laptopnya dan menjalankan <b>pemindahan data V14</b> sekali, baru aplikasi bisa dipakai.</p><div class="row"><button class="btn pri" data-g="ulang">Cek lagi</button><button class="btn" data-g="keluar">Keluar</button></div>${gateFoot(st)}`);
    g.onclick = e => { const b = e.target.closest('[data-g]'); if (!b) return; if (b.dataset.g === 'keluar') keluar(); else gerbang(); };
    return;
  }
  const g = gate(`<h1>Pemindahan data V14</h1>
    <p class="lead">Sekali saja, sebelum V14 dipakai. Supaya setiap data punya satu penulis, tiga jenis data disalin ke tempat barunya:</p>
    <ul class="gate-list"><li><b>Harga jual menu</b> → bagian Finance (sebelumnya di data menu, Operation)</li><li><b>Cadangan (%) &amp; ubahan bahan</b> kartu Kebutuhan bahan → bagian Operation (sebelumnya di data event)</li><li><b>Data dompet Kas</b> (saldo awal) → bagian Finance (sebelumnya di Pengaturan)</li></ul>
    <div class="box info">Aman: <b>cadangan lengkap dibuat otomatis</b> dulu; file lama V13 <b>tidak diubah dan tidak dihapus</b>; jumlah data dicocokkan – bila tidak cocok, pemindahan dibatalkan. Status event Selesai/Ditutup mulai V14 dihitung dari Closing.</div>
    <div class="box warn">Pastikan OneDrive sudah “Up to date” dan semua laptop lain menutup aplikasi V13.</div>
    <div class="gate-err" id="gerr"></div><div id="gres"></div>
    <div class="row"><button class="btn pri" data-g="mig">Jalankan pemindahan data</button><button class="btn" data-g="keluar">Keluar</button></div>${gateFoot(st)}`);
  g.onclick = async e => {
    const b = e.target.closest('[data-g]'); if (!b) return;
    if (b.dataset.g === 'keluar') return keluar();
    if (b.dataset.g === 'lanjut') return gerbang();
    if (b.dataset.g === 'mig') {
      b.disabled = true; b.textContent = 'Memindahkan… (membuat cadangan dulu)';
      const r = await api.migrasi();
      if (!r.ok) { b.disabled = false; b.textContent = 'Coba lagi'; $('#gerr').textContent = r.msg || 'Gagal.'; return; }
      $('#gres').innerHTML = `<div class="box ok"><b>Selesai.</b> ${r.jumlah.hargajual} harga jual menu, ${r.jumlah.persiapan} persiapan bahan${r.jumlah.dompet ? ', dan data dompet Kas' : ''} sudah disalin dan dicocokkan.<br>Cadangan otomatis: <span style="word-break:break-all">${esc(r.cadangan)}</span></div>`;
      b.outerHTML = '<button class="btn pri" data-g="lanjut">Lanjut ke aplikasi</button>';
    }
  };
}
let mulaiSekali = false;
async function mulaiApp() {
  gateTutup(); document.body.classList.add('masuk');
  INFO = await api.info();
  await loadAll(); renderSide(); route();
  masukanJalan();
  if (isAdmin()) setTimeout(ringkasanOtomatis, 1500);
  if (mulaiSekali) return; mulaiSekali = true;
  let busy = false;
  api.onChange(async () => { if (busy || !SESI) return; busy = true; try { await loadAll(); renderSide(); renderAlerts(); V.onData && V.onData(); await masukanJalan(); } finally { busy = false; } });
  api.onChooseFolder(async () => { const f = await api.chooseFolder(); if (f) { dirty = false; location.reload(); } });
}

// ---------- Mulai ----------
async function start() {
  if (!api) { $('#view').innerHTML = '<div class="empty" style="margin-top:40px">Halaman ini harus dibuka dari aplikasi Monza Coffee Workspace.</div>'; return; }
  INFO = await api.info();
  await gerbang();
}
start();
})();