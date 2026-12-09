// ============================================================
//  DATA PILIHAN (penanggung jawab, toko/rekanan, pekerjaan upah)
//  Isinya diambil dari menu Pengaturan (tabel `pengaturan` di Supabase).
//  Tidak perlu diedit di sini.
// ============================================================
window.MASTER = {
  penanggungJawab: [],   // ["Nama, gelar", ...]
  toko: [],              // ["Toko A", ...]
  pekerjaan: []          // [{ value:"kode", label:"Upah Rehab ...", singkat:"Rehab ..." }]
};

// isi MASTER dari baris pengaturan
window.setMasterDariPengaturan = (p) => {
  const arr = (v) => Array.isArray(v) ? v : [];
  window.MASTER.penanggungJawab = arr(p?.penanggung_jawab).map(String).filter(s => s.trim());
  window.MASTER.toko = arr(p?.toko).map(String).filter(s => s.trim());
  window.MASTER.pekerjaan = arr(p?.pekerjaan)
    .filter(x => x && x.value && x.label)
    .map(x => ({ value: String(x.value), singkat: String(x.label), label: "Upah " + String(x.label) }));
};

// nama pekerjaan dari kodenya (singkat = tanpa kata "Upah")
window.pekerjaanLabel = (v, singkat = false) => {
  const p = window.MASTER.pekerjaan.find(x => x.value === v);
  return p ? (singkat ? p.singkat : p.label) : "Tanpa pekerjaan";
};
