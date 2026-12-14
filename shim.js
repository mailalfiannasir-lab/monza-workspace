// Penghubung modul Invoice (asal Monza Invoice V1) ke penyimpanan Monza Coffee Workspace.
// - Invoice disimpan di <folder>/finance/invoices/ lewat window.monza (preload).
// - Setiap simpan membawa nomor revisi (_rev); bila file sudah diubah dari perangkat lain, simpan ditolak (code 'conflict').
// - Invoice baru dengan nomor yang ternyata sudah ada ditolak (code 'exists') agar halaman memberi nomor berikutnya.
// - Data Monza (profil) hanya dibaca di sini; diubah di menu Pengaturan workspace.
(function () {
  const api = window.monza;
  if (!api) return;

  let runSnap = null;
  const db = {
    collection: () => ({
      doc: id => ({
        set: async (rec, opts) => {
          const r = await api.save('invoices', rec, opts || {});
          if (!r.ok) throw { code: r.code, current: r.current };
          return r;
        },
        delete: () => api.del('invoices', id)
      }),
      onSnapshot: next => {
        runSnap = async () => {
          try {
            const r = await api.list('invoices');
            next({ docs: r.items.map(x => ({ data: () => x })), metadata: { fromCache: false } });
          } catch (e) { /* folder belum tersedia */ }
        };
        runSnap();
        return () => {};
      }
    }),
    refresh: () => (runSnap ? runSnap() : Promise.resolve()),
    doc: () => ({
      get: async () => { const p = await api.getProfil(); return { exists: !!p.data, data: () => p.data }; },
      set: async () => true // profil diubah di Pengaturan workspace
    })
  };

  const downloads = {
    save: async ({ filename, data }) => {
      const bytes = data instanceof Blob ? new Uint8Array(await data.arrayBuffer()) : new Uint8Array(data);
      const ok = await api.saveFile(filename, bytes);
      if (!ok) throw { code: 'declined' };
      return { status: 'saved' };
    }
  };

  window.claude = { use: name => Promise.resolve(name === 'db' ? db : name === 'downloads' ? downloads : null) };

  try {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: t => api.copy(t) }, configurable: true });
  } catch (e) {}

  // Workspace memberi tahu bila data di folder berubah (mis. selesai sinkron OneDrive).
  window.addEventListener('message', e => { if (e.data === 'mz-data-changed' && runSnap) runSnap(); });
  if (window.parent === window) api.onChange(() => runSnap && runSnap());
})();
