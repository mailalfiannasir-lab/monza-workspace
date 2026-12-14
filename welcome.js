// V6 – Sapaan peluncuran ("New Chapter Monza Coffee") + tur aplikasi.
// Tampil penuh sekali di tiap perangkat (disimpan di perangkat, bukan di folder data);
// pembukaan berikutnya cukup logo ±1 detik. Bisa diputar ulang dari Pengaturan.
// Semua kelas & id diawali "wz" agar tidak bentrok dengan gaya aplikasi.
(() => {
const KEY = 'mz_sapaan_v6';
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const LOGO = 'img/logo-red.png', LOGOW = 'img/logo-cream.png';
const IC = {
  event: '<path d="M4 6h16v14H4zM4 10h16M8 3v4M16 3v4"/>',
  paket: '<path d="M3 8l9-5 9 5v8l-9 5-9-5zM3 8l9 5 9-5M12 13v8"/>',
  promo: '<path d="M3 12V4h8l10 10-8 8zM7.5 8.5h.01"/>',
  menu: '<path d="M4 8h13v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM17 10h2a2 2 0 0 1 0 4h-2"/>',
  closing: '<path d="M4 12l5 5L20 6"/>',
  invoice: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6"/>',
  kas: '<path d="M3 7h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM3 7l12-4v4M17 13h.01"/>',
  laporan: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'
};
const svg = (k, st = '') => `<svg class="wz-i" viewBox="0 0 24 24"${st ? ` style="${st}"` : ''}>${IC[k]}</svg>`;
const ARROW = '<svg class="wz-i" viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
const TILES = [['event', 'Event', -430, -170, -80], ['paket', 'Paket', -300, 120, 60], ['menu', 'Resep', -150, -250, -220], ['promo', 'Promo', 170, -260, -160], ['invoice', 'Invoice', 330, -120, 40], ['closing', 'Closing', 420, 140, -120], ['kas', 'Kas', 150, 230, -40], ['laporan', 'Laporan', -110, 260, -260]];

const CSS = `
#wz{position:fixed;inset:0;z-index:9000;pointer-events:none;font-family:Manrope,system-ui,sans-serif;color:#2B1A14}
#wz>*{pointer-events:auto}
#wz button{font:inherit;cursor:pointer}
#wz .wz-i{fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
#wz-splash{position:fixed;inset:0;overflow:hidden;display:none;background:radial-gradient(1100px 700px at 50% 38%,#FFF9F0 0%,rgba(255,249,240,0) 60%),radial-gradient(900px 600px at 85% 110%,#F6E6D2 0%,rgba(246,230,210,0) 60%),radial-gradient(700px 500px at 5% 0%,#F9EBDD 0%,rgba(249,235,221,0) 60%),#FBF7F1}
#wz-splash.wz-hide{pointer-events:none}
#wz .wz-stage{position:absolute;inset:0;perspective:1100px;perspective-origin:50% 42%}
#wz .wz-world{position:absolute;left:50%;top:42%;width:0;height:0;transform-style:preserve-3d}
#wz .wz-tile{position:absolute;left:-38px;top:-38px;width:76px;height:76px;border-radius:22px;background:rgba(255,255,255,.92);border:1px solid #EDE3D3;box-shadow:0 18px 40px -12px rgba(122,42,31,.22),0 2px 0 rgba(255,255,255,.9) inset;display:grid;place-items:center;color:#BF1E1E;opacity:0;will-change:transform,opacity}
#wz .wz-tile svg{width:30px;height:30px}
#wz .wz-tile small{position:absolute;top:84px;left:50%;transform:translateX(-50%);white-space:nowrap;font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#7A6253}
#wz .wz-orbit{position:absolute;left:0;top:0;transform-style:preserve-3d;opacity:0}
#wz .wz-o{position:absolute;left:-26px;top:-26px;width:52px;height:52px;border-radius:16px;background:rgba(255,255,255,.75);border:1px solid #EDE3D3;display:grid;place-items:center;color:#BF1E1E;box-shadow:0 12px 26px -12px rgba(122,42,31,.25)}
#wz .wz-o svg{width:22px;height:22px}
#wz .wz-ring{position:absolute;left:50%;top:42%;width:10px;height:10px;margin:-5px 0 0 -5px;border-radius:50%;border:1.5px solid #BF1E1E;opacity:0;pointer-events:none}
#wz .wz-glow{position:absolute;left:50%;top:42%;width:520px;height:520px;margin:-260px 0 0 -260px;border-radius:50%;background:radial-gradient(circle,rgba(191,30,30,.10),rgba(191,30,30,0) 62%);opacity:0;pointer-events:none}
#wz .wz-hero{position:absolute;left:50%;top:42%;transform:translate(-50%,-50%);display:flex;flex-direction:column;align-items:center;text-align:center;width:min(900px,92vw)}
#wz .wz-logo{width:clamp(220px,26vw,330px);opacity:0;filter:drop-shadow(0 18px 30px rgba(122,42,31,.18))}
#wz .wz-logo img{width:100%;display:block}
#wz .wz-badge{margin-top:30px;display:inline-flex;align-items:center;gap:10px;padding:8px 16px 8px 10px;border-radius:999px;background:rgba(255,255,255,.8);border:1px solid #EDE3D3;font-size:12px;font-weight:800;letter-spacing:.18em;text-transform:uppercase;color:#7A2A1F;opacity:0}
#wz .wz-badge i{width:22px;height:22px;border-radius:50%;background:#BF1E1E;display:grid;place-items:center;color:#fff}
#wz .wz-badge i svg{width:12px;height:12px;stroke-width:2.4}
#wz .wz-title{margin:18px 0 0;font-size:clamp(32px,3.9vw,54px);line-height:1.05;font-weight:800;letter-spacing:-.025em;color:#2B1A14}
#wz .wz-title span{display:inline-block;opacity:0}
#wz .wz-title span.wz-r{color:#BF1E1E}
#wz .wz-line{margin:16px 0 0;font-size:clamp(16px,1.5vw,19px);color:#7A6253;font-weight:700;letter-spacing:.04em;opacity:0}
#wz .wz-cta{margin-top:30px;display:flex;flex-direction:column;align-items:center;gap:12px;opacity:0}
#wz .wz-go{position:relative;border:0;border-radius:999px;padding:16px 34px;background:#BF1E1E;color:#fff;font-weight:800;font-size:16px;display:inline-flex;align-items:center;gap:10px;box-shadow:0 16px 34px -12px rgba(191,30,30,.6),0 1px 0 rgba(255,255,255,.25) inset;transition:transform .25s cubic-bezier(.34,1.4,.5,1),box-shadow .25s,background .2s}
#wz .wz-go:hover{transform:translateY(-2px) scale(1.02);background:#A51818}
#wz .wz-go:active{transform:scale(.98)}
#wz .wz-go svg{width:18px;height:18px;stroke-width:2.2;transition:transform .25s}
#wz .wz-go:hover svg{transform:translateX(3px)}
#wz .wz-go::after{content:"";position:absolute;inset:-6px;border-radius:999px;border:1.5px solid rgba(191,30,30,.35);animation:wzPulse 2.4s cubic-bezier(.2,.7,.2,1) infinite;opacity:0}
@keyframes wzPulse{0%{transform:scale(.92);opacity:.9}70%{transform:scale(1.12);opacity:0}100%{opacity:0}}
#wz .wz-tl{border:0;background:none;color:#7A6253;font-weight:700;font-size:14px;padding:4px 8px;border-radius:8px;display:inline-flex;align-items:center;gap:6px}
#wz .wz-tl:hover{color:#A51818}
#wz .wz-tl svg{width:16px;height:16px}
#wz .wz-amen{position:absolute;left:0;right:0;bottom:7vh;text-align:center;font-style:italic;font-weight:500;font-size:clamp(15px,1.3vw,18px);letter-spacing:.06em;color:#7A2A1F;opacity:0}
#wz .wz-amen::before,#wz .wz-amen::after{content:"";display:inline-block;width:34px;height:1px;background:#C9A27A;vertical-align:middle;margin:0 14px;opacity:.7}
#wz .wz-skip{position:absolute;right:22px;top:18px;border:0;background:none;color:#7A6253;font-size:12px;font-weight:700;letter-spacing:.06em;opacity:0;transition:opacity .4s}
#wz-splash:hover .wz-skip{opacity:.7}
#wz-quick{position:fixed;inset:0;display:none;place-items:center;background:#FBF7F1;pointer-events:none}
#wz-quick img{width:220px}
#wz-tour{position:fixed;inset:0;background:#FBF7F1;display:none}
#wz .wz-bar{position:absolute;left:0;right:0;top:0;height:64px;display:flex;align-items:center;gap:16px;padding:0 28px;z-index:3;background:linear-gradient(#FBF7F1 70%,rgba(251,247,241,0))}
#wz .wz-bar img{height:26px}
#wz .wz-bar b{font-size:12px;letter-spacing:.16em;text-transform:uppercase;color:#7A6253;font-weight:800}
#wz .wz-bar .wz-fl{flex:1}
#wz .wz-bar button{border:1px solid #EDE3D3;background:#fff;border-radius:999px;padding:8px 16px;font-weight:700;font-size:13px;color:#3D2A22}
#wz .wz-prog{position:absolute;left:0;top:0;height:3px;background:#BF1E1E;width:0;z-index:4}
#wz .wz-sc{position:absolute;inset:0;overflow-y:auto;scroll-behavior:smooth}
#wz .wz-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.15fr);gap:4vw;max-width:1240px;margin:0 auto;padding:0 4vw}
#wz .wz-steps{padding:30vh 0 20vh}
#wz .wz-st{min-height:72vh;display:flex;flex-direction:column;justify-content:center;opacity:.28;transform:translateY(20px);transition:opacity .6s cubic-bezier(.2,.7,.2,1),transform .6s cubic-bezier(.2,.7,.2,1)}
#wz .wz-st.on{opacity:1;transform:none}
#wz .wz-n{display:inline-flex;align-items:center;gap:10px;font-size:12px;font-weight:800;letter-spacing:.16em;text-transform:uppercase;color:#A51818}
#wz .wz-n i{width:30px;height:30px;border-radius:10px;background:#FBE9E6;display:grid;place-items:center}
#wz .wz-n i svg{width:17px;height:17px}
#wz .wz-st h2{margin:14px 0 10px;font-size:clamp(28px,3vw,40px);line-height:1.1;letter-spacing:-.02em;font-weight:800;color:#2B1A14}
#wz .wz-st p{margin:0;color:#7A6253;font-size:16px;max-width:460px;line-height:1.5}
#wz .wz-st ul{margin:18px 0 0;padding:0;list-style:none;display:grid;gap:8px}
#wz .wz-st li{display:flex;gap:10px;align-items:flex-start;font-weight:500;color:#3D2A22}
#wz .wz-st li::before{content:"";flex:none;width:6px;height:6px;border-radius:50%;background:#C9A27A;margin-top:9px}
#wz .wz-vis{position:sticky;top:0;height:100vh;display:flex;align-items:center;perspective:1400px}
#wz .wz-win{position:relative;width:100%;aspect-ratio:16/11;border-radius:22px;background:#fff;border:1px solid #EDE3D3;box-shadow:0 40px 80px -30px rgba(122,42,31,.35);transform-style:preserve-3d;transition:transform .9s cubic-bezier(.2,.7,.2,1);overflow:hidden}
#wz .wz-top{height:38px;border-bottom:1px solid #EDE3D3;display:flex;align-items:center;gap:7px;padding:0 14px;background:#FFFCF8}
#wz .wz-top i{width:10px;height:10px;border-radius:50%;background:#F3EADC}
#wz .wz-top span{margin-left:10px;font-size:12px;font-weight:700;color:#7A6253}
#wz .wz-scr{position:absolute;left:0;right:0;top:38px;bottom:0;padding:22px;opacity:0;transform:translateY(16px) scale(.98);transition:opacity .5s,transform .6s cubic-bezier(.2,.7,.2,1);pointer-events:none}
#wz .wz-scr.on{opacity:1;transform:none}
#wz .wz-sk{height:10px;border-radius:5px;background:#F3EADC}
#wz .wz-card{background:#fff;border:1px solid #EDE3D3;border-radius:14px;padding:14px}
#wz .wz-row{display:flex;gap:12px;align-items:center}
#wz .wz-fl{flex:1}
#wz .wz-chip{display:inline-block;padding:3px 10px;border-radius:999px;font-size:11px;font-weight:800;background:#FBE9E6;color:#A51818}
#wz .wz-chip.c{background:#FFF4E1;color:#7A2A1F}
#wz .wz-chip.g{background:#e6f1e2;color:#2f6b3a}
#wz .wz-cal{display:grid;grid-template-columns:repeat(7,1fr);gap:6px;margin-top:14px}
#wz .wz-cal b{aspect-ratio:1.4;border-radius:8px;background:#FBF3E6}
#wz .wz-scr.on .wz-cal b.ev{background:#BF1E1E;animation:wzPop .5s cubic-bezier(.34,1.4,.5,1) both}
#wz .wz-scr.on .wz-cal b.ev2{background:#C9A27A;animation:wzPop .5s cubic-bezier(.34,1.4,.5,1) .15s both}
@keyframes wzPop{from{transform:scale(.4);opacity:0}}
#wz .wz-stk{display:flex;height:16px;border-radius:8px;overflow:hidden;margin:14px 0 8px}
#wz .wz-stk i{display:block;height:100%;transform-origin:left}
#wz .wz-scr.on .wz-stk i{animation:wzGrow .9s cubic-bezier(.2,.7,.2,1) both}
@keyframes wzGrow{from{transform:scaleX(0)}}
#wz .wz-inv{border-radius:14px;overflow:hidden;border:1px solid #EDE3D3}
#wz .wz-inv .h{background:#BF1E1E;color:#fff;padding:14px 16px;display:flex;justify-content:space-between;align-items:center}
#wz .wz-inv .h img{height:22px}
#wz .wz-inv .h b{font-size:12px;letter-spacing:.14em}
#wz .wz-inv .b{padding:14px 16px;display:grid;gap:10px}
#wz .wz-scr.on .wz-fill{animation:wzIn .6s cubic-bezier(.2,.7,.2,1) both}
@keyframes wzIn{from{opacity:0;transform:translateX(-12px)}}
#wz .wz-chk{width:74px;height:74px;border-radius:50%;background:#FBE9E6;display:grid;place-items:center;color:#BF1E1E;margin:6px auto 14px}
#wz .wz-chk svg{width:36px;height:36px;stroke-width:2.6;stroke-dasharray:30;stroke-dashoffset:30}
#wz .wz-scr.on .wz-chk svg{animation:wzDraw .7s cubic-bezier(.2,.7,.2,1) .25s forwards}
@keyframes wzDraw{to{stroke-dashoffset:0}}
#wz .wz-bars{display:flex;align-items:flex-end;gap:10px;height:150px;margin-top:16px;padding:0 4px;border-bottom:1px solid #EDE3D3}
#wz .wz-bars i{flex:1;border-radius:8px 8px 0 0;background:#E9D3B8;transform-origin:bottom}
#wz .wz-bars i:last-child{background:#BF1E1E}
#wz .wz-scr.on .wz-bars i{animation:wzRise .8s cubic-bezier(.2,.7,.2,1) both}
@keyframes wzRise{from{transform:scaleY(0)}}
@media (prefers-reduced-motion:reduce){#wz .wz-go::after{animation:none}#wz .wz-st{transition:none;transform:none}#wz *{animation:none!important}}
@media (max-width:860px){#wz .wz-grid{grid-template-columns:1fr}#wz .wz-vis{position:relative;height:auto;padding-top:80px}#wz .wz-steps{padding-top:6vh}}
`;

const STEPS = [
  { k: 'event', t: 'Event & Booking', h: 'Semua dimulai dari event.', p: 'Catat setiap pesanan: wedding dan acara dengan paket, atau festival yang dijual per cup.',
    b: ['Tanggal, lokasi, EO, dan PIC di satu kartu', 'Status dari rencana sampai ditutup', 'Penawaran harga bisa langsung jadi event'],
    v: () => `<div class="wz-row"><b style="font-size:18px">Kalender event</b><span class="wz-fl"></span><span class="wz-chip">Paket</span><span class="wz-chip c">Per cup</span></div>
      <div class="wz-cal">${Array.from({ length: 28 }, (_, i) => `<b class="${[5, 12, 19].includes(i) ? 'ev' : [9, 23].includes(i) ? 'ev2' : ''}"></b>`).join('')}</div>
      <div class="wz-card" style="margin-top:14px"><div class="wz-row"><span class="wz-chip">Wedding</span><div style="flex:1;display:grid;gap:7px"><div class="wz-sk" style="width:60%"></div><div class="wz-sk" style="width:35%"></div></div></div></div>` },
  { k: 'paket', t: 'Paket & Promo', h: 'Paket dan promo, terhitung sendiri.', p: 'Susun paket berdasarkan jumlah pax dan menu. Modal bahan dihitung dari resep, promo yang cocok terpilih otomatis.',
    b: ['Komposisi menu per paket', 'Modal bahan (HPP) langsung terlihat', 'Promo gratis pax atau potongan harga'],
    v: () => `<div class="wz-card"><div class="wz-row"><b>Paket Wedding</b><span class="wz-fl"></span><span class="wz-chip c">pax</span></div>
      <div class="wz-stk"><i style="width:42%;background:#BF1E1E"></i><i style="width:28%;background:#C9A27A;animation-delay:.12s"></i><i style="width:18%;background:#E9D3B8;animation-delay:.24s"></i><i style="width:12%;background:#7A2A1F;animation-delay:.36s"></i></div>
      <div class="wz-row" style="gap:16px;font-size:12px;color:#7A6253;font-weight:700"><span>● Kopi susu</span><span>● Americano</span><span>● Non-kopi</span></div></div>
      <div class="wz-card" style="margin-top:12px;display:flex;gap:12px;align-items:center"><span class="wz-chip g">Promo aktif</span><div class="wz-sk" style="width:45%"></div></div>` },
  { k: 'invoice', t: 'Invoice', h: 'Tagihan rapi dalam sekali klik.', p: 'Pilih event, dan nama paket, jumlah pax, serta promo langsung terisi. Tinggal cek, lalu kirim.',
    b: ['Ambil dari event, tanpa ketik ulang', 'Unduh PDF atau salin pesan WA', 'DP dan pelunasan tercatat'],
    v: () => `<div class="wz-inv"><div class="h"><img src="${LOGOW}" alt=""><b>INVOICE</b></div><div class="b">
      <div class="wz-row wz-fill"><div class="wz-sk" style="width:40%"></div><span class="wz-fl"></span><div class="wz-sk" style="width:22%"></div></div>
      <div class="wz-row wz-fill" style="animation-delay:.15s"><div class="wz-sk" style="width:55%"></div><span class="wz-fl"></span><div class="wz-sk" style="width:18%"></div></div>
      <div class="wz-row wz-fill" style="animation-delay:.3s"><span class="wz-chip g">Bonus promo</span><span class="wz-fl"></span><div class="wz-sk" style="width:12%"></div></div>
      <div class="wz-fill" style="height:34px;border-radius:8px;background:#BF1E1E;margin-top:6px;animation-delay:.45s"></div></div></div>` },
  { k: 'closing', t: 'Closing Event', h: 'Tutup event, ketahui labanya.', p: 'Setelah acara selesai, catat penjualan, belanja, dan sisa bahan. Laba per event keluar dengan sendirinya.',
    b: ['Modal aktual atau modal resep', 'Penjualan QRIS dan tunai', 'Pembanding modal sesuai resep'],
    v: () => `<div class="wz-chk">${svg('closing')}</div>
      <div class="wz-card" style="display:grid;gap:12px"><div class="wz-row"><div class="wz-sk" style="width:35%"></div><span class="wz-fl"></span><div class="wz-sk" style="width:20%"></div></div>
      <div class="wz-row"><div class="wz-sk" style="width:45%"></div><span class="wz-fl"></span><div class="wz-sk" style="width:16%"></div></div>
      <div class="wz-row" style="border-top:1px solid #EDE3D3;padding-top:12px"><b>Laba event</b><span class="wz-fl"></span><span class="wz-chip g">tersimpan</span></div></div>` },
  { k: 'kas', t: 'Kas', h: 'Setiap rupiah tahu tempatnya.', p: 'Uang masuk dan keluar tercatat per dompet. Pembayaran invoice dan hasil closing masuk otomatis.',
    b: ['Rekening BCA, GoPay Merchant, kas tunai', 'Catatan otomatis dari invoice & closing', 'Saldo selalu terkini'],
    v: () => `<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:12px">${['BCA', 'GoPay', 'Tunai'].map((n, i) => `<div class="wz-card wz-fill" style="animation-delay:${i * .12}s"><b style="font-size:12px;color:#7A6253;letter-spacing:.1em">${n.toUpperCase()}</b><div class="wz-sk" style="width:70%;margin-top:12px;height:14px"></div></div>`).join('')}</div>
      <div class="wz-card" style="margin-top:12px;display:grid;gap:10px">${[0, 1, 2].map(i => `<div class="wz-row wz-fill" style="animation-delay:${.3 + i * .1}s"><span class="wz-chip ${i === 1 ? 'c' : 'g'}">${i === 1 ? 'Keluar' : 'Masuk'}</span><div class="wz-sk" style="width:${50 - i * 8}%"></div></div>`).join('')}</div>` },
  { k: 'laporan', t: 'Laba & Laporan', h: 'Lihat Monza bertumbuh.', p: 'Omzet (pendapatan kotor), laba bersih, dan laba per event tersusun per bulan, siap diunduh sebagai PDF.',
    b: ['Ringkasan bulanan', 'Ke mana uang event pergi', 'PDF laporan untuk dibagikan'],
    v: () => `<div class="wz-row"><b>Laba per bulan</b><span class="wz-fl"></span><span class="wz-chip c">PDF</span></div>
      <div class="wz-bars">${[38, 52, 46, 64, 58, 80].map((h, i) => `<i style="height:${h}%;animation-delay:${i * .08}s"></i>`).join('')}</div>` }
];
const TILT = [[8, -14], [6, 12], [4, -8], [7, 10], [5, -12], [3, 8]];

// ---------- bangun DOM ----------
const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
const root = document.createElement('div'); root.id = 'wz';
root.innerHTML = `
<div id="wz-splash" role="dialog" aria-label="New Chapter Monza Coffee">
  <div class="wz-glow"></div>
  <div class="wz-stage"><div class="wz-world"><div class="wz-orbit"></div></div></div>
  <div class="wz-hero">
    <div class="wz-logo"><img src="${LOGO}" alt="Monza Coffee"></div>
    <div class="wz-badge"><i><svg class="wz-i" viewBox="0 0 24 24"><path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6L3.4 9.3l6-.7z"/></svg></i>New Chapter Monza Coffee</div>
    <h1 class="wz-title"><span>Where</span> <span>every</span> <span class="wz-r">celebration</span> <span>begins.</span></h1>
    <p class="wz-line">Monza Workspace</p>
    <div class="wz-cta"><button class="wz-go" data-wz="go">Get Started ${ARROW}</button>
      <button class="wz-tl" data-wz="tour"><svg class="wz-i" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M10 8.5l5 3.5-5 3.5z"/></svg>Take the tour</button></div>
  </div>
  <div class="wz-amen">Be, and It is.</div>
  <button class="wz-skip" data-wz="skip">Lewati · Esc</button>
</div>
<div id="wz-quick"><img src="${LOGO}" alt=""></div>
<div id="wz-tour" aria-label="Tur Monza Workspace">
  <div class="wz-prog"></div>
  <div class="wz-bar"><img src="${LOGO}" alt=""><b>Tur aplikasi</b><span class="wz-fl"></span><button data-wz="tclose">Tutup tur</button></div>
  <div class="wz-sc"><div class="wz-grid">
    <div class="wz-steps">${STEPS.map((s, i) => `<section class="wz-st" data-i="${i}"><span class="wz-n"><i>${svg(s.k)}</i>${String(i + 1).padStart(2, '0')} · ${s.t}</span><h2>${s.h}</h2><p>${s.p}</p><ul>${s.b.map(x => `<li>${x}</li>`).join('')}</ul></section>`).join('')}
      <section class="wz-st" data-i="end" style="min-height:70vh"><span class="wz-n">Siap?</span><h2>Where every celebration begins.</h2><p>Semua alur kerja Monza kini ada di satu tempat.</p><div style="margin-top:26px"><button class="wz-go" data-wz="tclose">Get Started ${ARROW}</button></div></section></div>
    <div class="wz-vis"><div class="wz-win"><div class="wz-top"><i></i><i></i><i></i><span class="wz-wt">Monza Workspace</span></div>
      ${STEPS.map((s, i) => `<div class="wz-scr" data-i="${i}">${s.v()}</div>`).join('')}
      <div class="wz-scr" data-i="end" style="display:grid;place-items:center;align-content:center;gap:22px"><img src="${LOGO}" alt="" style="width:220px"><div style="display:grid;grid-template-columns:repeat(4,52px);gap:12px">${Object.keys(IC).map((k, i) => `<div class="wz-card wz-fill" style="padding:0;height:52px;display:grid;place-items:center;color:#BF1E1E;animation-delay:${i * .06}s">${svg(k, 'width:22px;height:22px')}</div>`).join('')}</div></div>
    </div></div>
  </div></div>
</div>`;
document.body.appendChild(root);
const q = s => root.querySelector(s), qa = s => [...root.querySelectorAll(s)];
const S = q('#wz-splash'), world = q('.wz-world'), orbit = q('.wz-orbit'), hero = q('.wz-hero');
TILES.forEach(([k, n]) => { const d = document.createElement('div'); d.className = 'wz-tile'; d.innerHTML = svg(k) + `<small>${n}</small>`; world.appendChild(d); });
const ORB = TILES.map(([k]) => { const d = document.createElement('div'); d.className = 'wz-o'; d.innerHTML = svg(k); orbit.appendChild(d); return d; });
const words = qa('.wz-title span');
let ang = 0;
const placeOrbit = () => ORB.forEach((d, i) => { const a = ang + i / ORB.length * Math.PI * 2; d.style.transform = `translate3d(${Math.cos(a) * 580}px,${Math.sin(a) * 240 + 20}px,${Math.sin(a) * 300 - 150}px)`; d.style.opacity = (.2 + .8 * (Math.sin(a) + 1) / 2).toFixed(2); });
placeOrbit();

// ---------- kemiringan 3D (hanya selama sapaan tampil) ----------
let mx = 0, my = 0, cx = 0, cy = 0, raf = 0;
addEventListener('pointermove', e => { mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5; });
function loop() { cx += (mx - cx) * .06; cy += (my - cy) * .06; if (!RM) { ang += .0016; placeOrbit(); }
  world.style.transform = `rotateY(${cx * 16}deg) rotateX(${-cy * 12}deg)`;
  hero.style.transform = `translate(-50%,-50%) translate3d(${cx * -14}px,${cy * -10}px,0)`;
  raf = requestAnimationFrame(loop); }

// ---------- urutan gerak ----------
let anims = [], timers = [], done = false;
const A = (el, kf, o) => { const a = el.animate(kf, { fill: 'both', easing: 'cubic-bezier(.2,.7,.2,1)', ...o }); anims.push(a); return a; };
const T = (ms, f) => timers.push(setTimeout(f, ms));
function reset() { anims.forEach(a => a.cancel()); anims = []; timers.forEach(clearTimeout); timers = []; done = false;
  S.getAnimations().forEach(a => a.cancel()); S.classList.remove('wz-hide'); S.style.display = 'block'; cancelAnimationFrame(raf); raf = requestAnimationFrame(loop); }
const shown = el => el.style.display && el.style.display !== 'none';

function play() {
  reset();
  try { localStorage.setItem(KEY, '1'); } catch (e) {}
  if (RM) return finalState(0);
  const tiles = qa('.wz-tile');
  A(S, [{ opacity: 0 }, { opacity: 1 }], { duration: 400 });
  tiles.forEach((t, i) => { const [, , x, y, z] = TILES[i];
    A(t, [{ opacity: 0, transform: `translate3d(${x * 1.5}px,${y * 1.5 + 80}px,${z - 900}px) rotateY(${x > 0 ? -40 : 40}deg)` },
          { opacity: 1, transform: `translate3d(${x}px,${y}px,${z}px) rotateY(${x > 0 ? -12 : 12}deg)` }],
      { duration: 1300, delay: 150 + i * 90, easing: 'cubic-bezier(.16,1,.3,1)' }); });
  T(1750, () => tiles.forEach((t, i) => { const [, , x, y, z] = TILES[i];
    A(t, [{ opacity: 1, transform: `translate3d(${x}px,${y}px,${z}px) rotateY(${x > 0 ? -12 : 12}deg)` }, { opacity: 0, transform: 'translate3d(0,0,60px) rotateY(0) scale(.35)' }],
      { duration: 700, delay: i * 35, easing: 'cubic-bezier(.7,0,.3,1)' }); }));
  T(2350, () => {
    const sh = 'drop-shadow(0 18px 30px rgba(122,42,31,.18))';
    A(q('.wz-logo'), [{ opacity: 0, transform: 'scale(.6) translateY(110px)', filter: 'blur(10px) ' + sh }, { opacity: 1, transform: 'scale(1.06) translateY(110px)', filter: 'blur(0) ' + sh, offset: .55 }, { opacity: 1, transform: 'scale(1) translateY(110px)', filter: 'blur(0) ' + sh }], { duration: 900 });
    A(q('.wz-glow'), [{ opacity: 0, transform: 'scale(.4)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 1200 });
    [0, 180, 360].forEach(d => { const r = document.createElement('div'); r.className = 'wz-ring'; S.appendChild(r);
      A(r, [{ opacity: .55, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(70)' }], { duration: 1600, delay: d, easing: 'cubic-bezier(.1,.6,.3,1)' }).finished.then(() => r.remove(), () => r.remove()); });
  });
  T(3200, () => { A(q('.wz-logo'), [{ transform: 'translateY(110px)' }, { transform: 'translateY(0)' }], { duration: 800, easing: 'cubic-bezier(.65,0,.25,1)' });
    A(orbit, [{ opacity: 0 }, { opacity: .55 }], { duration: 1600, delay: 400 }); });
  T(3700, () => A(q('.wz-badge'), [{ opacity: 0, transform: 'translateY(12px) scale(.96)' }, { opacity: 1, transform: 'none' }], { duration: 600 }));
  T(3950, () => words.forEach((w, i) => A(w, [{ opacity: 0, transform: 'translateY(.5em) rotateX(-40deg)', filter: 'blur(6px)' }, { opacity: 1, transform: 'none', filter: 'blur(0)' }], { duration: 700, delay: i * 70 })));
  T(4500, () => A(q('.wz-line'), [{ opacity: 0, transform: 'translateY(10px)', letterSpacing: '.2em' }, { opacity: 1, transform: 'none', letterSpacing: '.04em' }], { duration: 800 }));
  T(4900, () => A(q('.wz-cta'), [{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { duration: 700 }));
  T(6100, () => { A(q('.wz-amen'), [{ opacity: 0, letterSpacing: '.3em', filter: 'blur(4px)' }, { opacity: 1, letterSpacing: '.06em', filter: 'blur(0)' }], { duration: 1600, easing: 'cubic-bezier(.3,0,.2,1)' }); done = true; });
}
function finalState(fade = 400) {
  reset(); done = true;
  qa('.wz-tile').forEach(t => A(t, [{ opacity: 0 }], { duration: 0 }));
  [q('.wz-logo'), q('.wz-badge'), q('.wz-line'), q('.wz-cta'), q('.wz-amen'), ...words].forEach(el => A(el, [{ opacity: 0 }, { opacity: 1 }], { duration: fade }));
  A(orbit, [{ opacity: 0 }, { opacity: RM ? .4 : .55 }], { duration: fade });
}
function exit(after) {
  timers.forEach(clearTimeout); timers = []; S.classList.add('wz-hide');
  const out = RM ? [{ opacity: 1 }, { opacity: 0 }] : [{ opacity: 1, transform: 'scale(1)', filter: 'blur(0)' }, { opacity: 0, transform: 'scale(1.08)', filter: 'blur(8px)' }];
  S.animate(out, { duration: RM ? 200 : 650, easing: 'cubic-bezier(.6,0,.2,1)', fill: 'forwards' }).finished.then(() => {
    S.style.display = 'none'; S.getAnimations().forEach(a => a.cancel()); anims.forEach(a => a.cancel()); anims = []; cancelAnimationFrame(raf); if (after) after(); });
}
function quick() {
  const Q = q('#wz-quick'); Q.style.display = 'grid';
  if (RM) { setTimeout(() => { Q.style.display = 'none'; }, 400); return; }
  Q.animate([{ opacity: 1 }, { opacity: 1, offset: .75 }, { opacity: 0 }], { duration: 1100, easing: 'ease', fill: 'forwards' }).finished.then(() => { Q.style.display = 'none'; Q.getAnimations().forEach(a => a.cancel()); });
  Q.firstElementChild.animate([{ opacity: 0, transform: 'scale(.85)', filter: 'blur(8px)' }, { opacity: 1, transform: 'scale(1)', filter: 'blur(0)', offset: .4 }, { opacity: 1, transform: 'scale(1.03)' }], { duration: 1100, easing: 'cubic-bezier(.2,.7,.2,1)' });
}
// hentikan semuanya seketika (dipakai uji otomatis)
function close() { timers.forEach(clearTimeout); anims.forEach(a => a.cancel()); cancelAnimationFrame(raf); ['#wz-splash', '#wz-quick', '#wz-tour'].forEach(s => { q(s).style.display = 'none'; }); }

// ---------- tur ----------
let cur = null;
function setStep(i) { if (i === cur) return; cur = i;
  qa('.wz-st').forEach(s => s.classList.toggle('on', s.dataset.i === String(i)));
  qa('.wz-scr').forEach(s => { const on = s.dataset.i === String(i); if (on) { s.classList.remove('on'); void s.offsetWidth; } s.classList.toggle('on', on); });
  q('.wz-wt').textContent = i === 'end' ? 'Monza Workspace' : 'Monza Workspace › ' + STEPS[i].t;
  q('.wz-win').style.transform = RM || i === 'end' ? 'none' : `rotateX(${TILT[i][0]}deg) rotateY(${TILT[i][1]}deg)`; }
const sc = q('.wz-sc');
const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { const d = e.target.dataset.i; setStep(d === 'end' ? 'end' : +d); } }), { root: sc, rootMargin: '-45% 0px -45% 0px' });
qa('.wz-st').forEach(s => io.observe(s));
sc.addEventListener('scroll', () => { q('.wz-prog').style.width = (sc.scrollTop / Math.max(1, sc.scrollHeight - sc.clientHeight) * 100) + '%'; });
function tour() { const t = q('#wz-tour'); t.style.display = 'block'; sc.scrollTop = 0; cur = null; setStep(0);
  if (!RM) t.animate([{ opacity: 0, transform: 'translateY(30px)' }, { opacity: 1, transform: 'none' }], { duration: 600, easing: 'cubic-bezier(.2,.7,.2,1)' }); }
function tourClose() { const t = q('#wz-tour'); t.animate([{ opacity: 1 }, { opacity: 0 }], { duration: RM ? 1 : 350 }).finished.then(() => { t.style.display = 'none'; }); }

root.addEventListener('click', e => { const b = e.target.closest('[data-wz]'); if (!b) return; const a = b.dataset.wz;
  if (a === 'go') exit(); if (a === 'tour') exit(tour); if (a === 'skip') finalState(); if (a === 'tclose') tourClose(); });
addEventListener('keydown', e => {
  if (e.key === 'Escape') { if (shown(q('#wz-tour'))) { e.stopPropagation(); tourClose(); } else if (shown(S) && !S.classList.contains('wz-hide')) { e.stopPropagation(); done ? exit() : finalState(); } }
  else if (e.key === 'Enter' && done && shown(S) && !S.classList.contains('wz-hide')) { e.preventDefault(); exit(); }
}, true);

window.MZWelcome = { play, quick, tour, close };
// mulai: penuh sekali per perangkat, berikutnya versi singkat
let seen = false; try { seen = localStorage.getItem(KEY) === '1'; } catch (e) {}
if (seen) quick(); else play();
})();
