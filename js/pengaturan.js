// ============================================================
//  PENGATURAN SEKOLAH (identitas, penanda tangan, daftar pilihan)
//  Disimpan di tabel `pengaturan` (Supabase) — tidak perlu ubah kode.
// ============================================================

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const NAMA_BULAN = ["Januari","Februari","Maret","April","Mei","Juni","Juli","Agustus","September","Oktober","November","Desember"];
const IKON_SEKOLAH = `<svg viewBox="0 0 24 24" class="crest-ph"><path d="M3 10l9-5 9 5-9 5-9-5zM7 12.2V17c2.8 2 7.2 2 10 0v-4.8"/></svg>`;

// apakah identitas utama sudah diisi
function pengaturanLengkap(p){
  return !!((p?.nama_sekolah||"").trim() && (p?.kepsek_nama||"").trim() && (p?.bendahara_nama||"").trim());
}

// Terapkan pengaturan ke seluruh tampilan (dipanggil tiap kali data dimuat)
function terapkanPengaturan(p){
  p = p || {};
  setMasterDariPengaturan(p);
  const tahun = parseInt(p.tahun, 10) || new Date().getFullYear();

  // judul halaman & logo header
  document.title = `Laporan Dana Revitalisasi SMK ${tahun}`;
  const crest = document.getElementById("crestLogo");
  if(crest){
    crest.innerHTML = p.logo_url
      ? `<img src="${esc(p.logo_url)}" alt="Logo ${esc(p.nama_sekolah||"sekolah")}">`
      : IKON_SEKOLAH;
  }

  // pilihan bulan mengikuti tahun anggaran
  const sel = document.getElementById("selBulan");
  if(sel){
    const opsi = NAMA_BULAN.map((b,i) => {
      const v = `${tahun}-${String(i+1).padStart(2,"0")}`;
      return `<option value="${v}">${b} ${tahun}</option>`;
    }).join("");
    sel.innerHTML = `<option value="all">Semua Bulan</option>` + opsi;
    if(STATE.bulan !== "all" && !STATE.bulan.startsWith(tahun + "-")) STATE.bulan = "all";
    sel.value = STATE.bulan;
  }

  // filter kategori: opsi pekerjaan upah
  const og = document.getElementById("fltKategoriUpah");
  if(og){
    og.innerHTML = `<option value="upah">Semua Upah</option>` +
      window.MASTER.pekerjaan.map(x => `<option value="${esc(x.value)}">${esc(x.label)}</option>`).join("");
    const fk = document.getElementById("fltKategori");
    if(fk){
      if(![...fk.options].some(o => o.value === STATE.kategori)) STATE.kategori = "all";
      fk.value = STATE.kategori;
    }
  }

  // form: kartu pilihan pekerjaan upah
  const grid = document.getElementById("pkGrid");
  if(grid){
    grid.innerHTML = window.MASTER.pekerjaan.length
      ? window.MASTER.pekerjaan.map((x,i) => `
        <input type="radio" name="pekerjaan" id="pk_${esc(x.value)}" value="${esc(x.value)}"${i===0?" checked":""}>
        <label for="pk_${esc(x.value)}"><span class="pk-dot"></span><span>${esc(x.label)}</span></label>`).join("")
      : `<div class="pk-kosong">Belum ada daftar pekerjaan. Tambahkan lewat menu <b>Pengaturan</b>.</div>`;
  }

  // tombol Dokumentasi hanya jika link Drive diisi
  document.getElementById("btnDrive")?.classList.toggle("hidden", !(p.drive_url||"").trim());

  // panel "lengkapi pengaturan" (khusus pengelola)
  document.getElementById("bannerSetup")?.classList.toggle("hidden", !isPengelola() || pengaturanLengkap(p));
}
window.terapkanPengaturan = terapkanPengaturan;

// ------------------------------------------------------------
//  MODAL PENGATURAN
// ------------------------------------------------------------
let DRAFT = null;      // salinan pengaturan yang sedang diedit
let PAKAI = null;      // jumlah pemakaian item di transaksi
let LOGO_BARU = null;  // file logo yang dipilih (diunggah saat simpan)
let LOGO_PREVIEW = ""; // object URL pratinjau logo baru

const JUDUL_LIST = { pj:"Penanggung Jawab", toko:"Toko/Rekanan", pk:"Pekerjaan Upah" };

async function bukaPengaturan(){
  const p = STATE.pengaturan || {};
  DRAFT = {
    pj:   (p.penanggung_jawab || []).map(n => ({ nama:String(n), asal:String(n) })),
    toko: (p.toko || []).map(n => ({ nama:String(n), asal:String(n) })),
    pk:   (p.pekerjaan || []).map(x => ({ nama:String(x.label), value:String(x.value) })),
    logo_url: p.logo_url || ""
  };
  LOGO_BARU = null;
  if(LOGO_PREVIEW){ URL.revokeObjectURL(LOGO_PREVIEW); LOGO_PREVIEW = ""; }

  const f = document.getElementById("formSet");
  f.nama_sekolah.value   = p.nama_sekolah || "";
  f.kota.value           = p.kota || "";
  f.tahun.value          = p.tahun || new Date().getFullYear();
  f.drive_url.value      = p.drive_url || "";
  f.kepsek_nama.value    = p.kepsek_nama || "";
  f.kepsek_nip.value     = p.kepsek_nip || "";
  f.bendahara_nama.value = p.bendahara_nama || "";
  f.bendahara_nip.value  = p.bendahara_nip || "";
  f.logo.value = "";

  pilihTabSet("set1");
  renderLogoSet();
  pratinjauTtd();
  PAKAI = null;
  renderListSet();
  document.getElementById("setOverlay").classList.remove("hidden");

  try { PAKAI = await hitungPemakaian(); }
  catch(err){ PAKAI = { gagal:true }; console.error(err); }
  renderListSet();
}
function tutupPengaturan(){
  document.getElementById("setOverlay").classList.add("hidden");
  if(LOGO_PREVIEW){ URL.revokeObjectURL(LOGO_PREVIEW); LOGO_PREVIEW = ""; }
}
function pilihTabSet(id){
  document.querySelectorAll("#setOverlay .set-tab").forEach(t => t.classList.toggle("on", t.dataset.t === id));
  ["set1","set2","set3"].forEach(x => document.getElementById(x).classList.toggle("hidden", x !== id));
}

function renderLogoSet(){
  const src = LOGO_PREVIEW || DRAFT.logo_url;
  document.getElementById("setLogoPrev").innerHTML = src ? `<img src="${esc(src)}" alt="Logo">` : IKON_SEKOLAH;
  document.getElementById("setLogoHapus").classList.toggle("hidden", !src);
}
function pilihLogoSet(e){
  const file = e.target.files[0];
  if(!file) return;
  if(!file.type.startsWith("image/")){ uiAlert("Pilih file gambar (PNG atau JPG).", "Logo", "warn"); return; }
  LOGO_BARU = file;
  if(LOGO_PREVIEW) URL.revokeObjectURL(LOGO_PREVIEW);
  LOGO_PREVIEW = URL.createObjectURL(file);
  renderLogoSet();
}
function hapusLogoSet(){
  LOGO_BARU = null;
  if(LOGO_PREVIEW){ URL.revokeObjectURL(LOGO_PREVIEW); LOGO_PREVIEW = ""; }
  DRAFT.logo_url = "";
  document.getElementById("formSet").logo.value = "";
  renderLogoSet();
}

function pratinjauTtd(){
  const f = document.getElementById("formSet");
  const nip = (v) => { const d = v.replace(/\D/g,""); return d ? "NIP. " + d : ""; };
  const tgl = new Date().toLocaleDateString("id-ID",{day:"numeric",month:"long",year:"numeric"});
  document.getElementById("pvKota").textContent  = (f.kota.value.trim() ? f.kota.value.trim() + ", " : "") + tgl;
  document.getElementById("pvKs").textContent    = f.kepsek_nama.value.trim() || "(Nama Kepala Sekolah)";
  document.getElementById("pvKsNip").textContent = nip(f.kepsek_nip.value);
  document.getElementById("pvBd").textContent    = f.bendahara_nama.value.trim() || "(Nama Bendahara)";
  document.getElementById("pvBdNip").textContent = nip(f.bendahara_nip.value);
}

// jumlah transaksi yang memakai item (null = sedang dihitung)
function jumlahPakai(k, item){
  if(!PAKAI || PAKAI.gagal) return null;
  if(k === "pk") return PAKAI.pk[item.value] || 0;
  if(!item.asal) return 0;
  return (k === "pj" ? PAKAI.pj : PAKAI.toko)[item.asal] || 0;
}

function renderListSet(){
  const el = document.getElementById("setLists");
  el.innerHTML = Object.keys(JUDUL_LIST).map(k => {
    const items = DRAFT[k];
    const baris = items.length ? items.map((it,i) => {
      const n = jumlahPakai(k, it);
      const kunci = n === null || n > 0;
      const badge = n === null ? `<span class="set-used muted">${PAKAI?.gagal ? "?" : "…"}</span>`
                  : n > 0 ? `<span class="set-used">dipakai ${n}</span>` : "";
      const judul = n === null ? (PAKAI?.gagal ? "Pemakaian tidak terbaca — hapus dinonaktifkan" : "Menghitung pemakaian…")
                  : n > 0 ? "Sudah dipakai transaksi — hanya bisa diubah namanya" : "Hapus";
      return `<div class="set-item">
        <input value="${esc(it.nama)}" data-k="${k}" data-i="${i}" class="set-ed" maxlength="120">
        ${badge}
        <button type="button" class="set-del" data-k="${k}" data-i="${i}" ${kunci ? "disabled" : ""} title="${judul}">
          <svg viewBox="0 0 24 24"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/></svg></button>
      </div>`;
    }).join("") : `<div class="set-item set-empty">Belum ada pilihan.</div>`;
    return `<div class="set-lst">
      <div class="set-lst-hd"><h4>${JUDUL_LIST[k]}</h4><span>${items.length} pilihan</span></div>
      ${baris}
      <div class="set-add"><input id="setAdd_${k}" placeholder="Tambah ${JUDUL_LIST[k].toLowerCase()} baru…" maxlength="120">
        <button type="button" class="btn" data-add="${k}">+ Tambah</button></div>
    </div>`;
  }).join("") +
  `<div class="hint">Untuk <b>Pekerjaan Upah</b>, cukup tulis nama pekerjaannya (mis. "Rehab Kelas NKPI"). Di form otomatis menjadi "Upah Rehab Kelas NKPI".<br>
   Mengubah nama penanggung jawab atau toko/rekanan hanya berlaku untuk transaksi berikutnya; transaksi lama tetap memakai nama lama.</div>`;

  el.querySelectorAll(".set-ed").forEach(inp => inp.oninput = () => { DRAFT[inp.dataset.k][inp.dataset.i].nama = inp.value; });
  el.querySelectorAll(".set-del").forEach(b => b.onclick = () => {
    if(b.disabled) return;
    DRAFT[b.dataset.k].splice(+b.dataset.i, 1);
    renderListSet();
  });
  el.querySelectorAll("[data-add]").forEach(b => {
    const k = b.dataset.add, inp = document.getElementById("setAdd_" + k);
    const tambah = () => {
      const v = inp.value.trim();
      if(!v) return;
      if(DRAFT[k].some(x => x.nama.trim().toLowerCase() === v.toLowerCase())){ uiAlert(`"${v}" sudah ada di daftar.`, JUDUL_LIST[k], "info"); return; }
      DRAFT[k].push(k === "pk" ? { nama:v, value:null } : { nama:v, asal:null });
      renderListSet();
      document.getElementById("setAdd_" + k)?.focus();
    };
    b.onclick = tambah;
    inp.onkeydown = (e) => { if(e.key === "Enter"){ e.preventDefault(); tambah(); } };
  });
}

// buat kode pekerjaan baru yang unik dari namanya
function kodePekerjaan(nama, dipakai){
  const dasar = nama.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,30) || "pekerjaan";
  let kode = dasar, i = 2;
  while(dipakai.has(kode)) kode = `${dasar}-${i++}`;
  dipakai.add(kode);
  return kode;
}

// bersihkan daftar: hapus kosong & duplikat (tanpa membedakan huruf besar/kecil)
function rapikanDaftar(items){
  const lihat = new Set(), out = [];
  items.forEach(it => {
    const nama = (it.nama||"").trim();
    if(!nama || lihat.has(nama.toLowerCase())) return;
    lihat.add(nama.toLowerCase());
    out.push({ ...it, nama });
  });
  return out;
}

async function simpanPengaturanForm(e){
  e.preventDefault();
  const f = document.getElementById("formSet");
  const tahun = parseInt(f.tahun.value, 10);
  if(!(tahun >= 2000 && tahun <= 2100)){ pilihTabSet("set1"); await uiAlert("Tahun anggaran tidak valid.", "Pengaturan", "warn"); return; }
  const drive = f.drive_url.value.trim();
  if(drive && !/^https?:\/\//i.test(drive)){ pilihTabSet("set1"); await uiAlert("Link Google Drive harus diawali https://", "Pengaturan", "warn"); return; }

  // nama pekerjaan disimpan tanpa awalan "Upah" (ditambahkan otomatis di form)
  const pk = rapikanDaftar(DRAFT.pk.map(x => ({ ...x, nama: (x.nama||"").trim().replace(/^upah\s+/i, "") })));
  const kodeAda = new Set(pk.filter(x => x.value).map(x => x.value));
  const pekerjaan = pk.map(x => ({ value: x.value || kodePekerjaan(x.nama, kodeAda), label: x.nama }));

  const data = {
    nama_sekolah:   f.nama_sekolah.value.trim(),
    kota:           f.kota.value.trim(),
    tahun,
    drive_url:      drive,
    kepsek_nama:    f.kepsek_nama.value.trim(),
    kepsek_nip:     f.kepsek_nip.value.replace(/\D/g,""),
    bendahara_nama: f.bendahara_nama.value.trim(),
    bendahara_nip:  f.bendahara_nip.value.replace(/\D/g,""),
    penanggung_jawab: rapikanDaftar(DRAFT.pj).map(x => x.nama),
    toko:             rapikanDaftar(DRAFT.toko).map(x => x.nama),
    pekerjaan,
    updated_at: new Date().toISOString()
  };

  const btn = document.getElementById("btnSimpanSet");
  btn.disabled = true;
  showLoading("Menyimpan pengaturan…");
  try{
    const logoLama = (STATE.pengaturan || {}).logo_url || "";
    let logo_url = DRAFT.logo_url;
    if(LOGO_BARU){
      showLoading("Mengunggah logo…");
      logo_url = await uploadLogo(LOGO_BARU);
    }
    data.logo_url = logo_url || null;
    await simpanPengaturan(data);
    // hapus file logo lama di storage jika diganti/dihapus
    if(logoLama && logoLama !== logo_url) await hapusFileBukti(logoLama);
    tutupPengaturan();
    await loadTransaksi();
  }catch(err){
    await uiAlert("Gagal menyimpan pengaturan: " + err.message, "Gagal", "warn");
  }finally{
    hideLoading();
    btn.disabled = false;
  }
}

Object.assign(window, { bukaPengaturan, tutupPengaturan, pilihTabSet, pilihLogoSet, hapusLogoSet, pratinjauTtd, simpanPengaturanForm });
