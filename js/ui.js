// ============================================================
//  UI: render ringkasan, tabel, modal
// ============================================================
const rp = (n) => "Rp " + (n || 0).toLocaleString("id-ID");
// "Rp" dan nominal dipisah agar bisa dibuat rata kiri-kanan saat cetak
const rpSplit = (n) => `<span class="rp-sym">Rp</span><span class="rp-num">${(n||0).toLocaleString("id-ID")}</span>`;
const initials = (name="") => name.trim().split(/\s+/).slice(0,2).map(w=>w[0]||"").join("").toUpperCase();
const fmtTgl = (d) => {
  const dt = new Date(d + "T00:00:00");
  const bulan = dt.toLocaleDateString("id-ID",{month:"short"});
  return {
    hari: dt.toLocaleDateString("id-ID",{day:"2-digit",month:"short"}),
    thn: dt.getFullYear(),
    // format cetak: 07-Sep-26
    cetak: `${String(dt.getDate()).padStart(2,"0")}-${bulan}-${String(dt.getFullYear()).slice(-2)}`
  };
};

let STATE = { pengaturan:null, rows:[], bulan:"all", cari:"", dari:"", sampai:"", jenis:"all", kategori:"all", kurang:false, isu:null, page:1, perPage:(window.innerWidth <= 640 ? 5 : 10) };

// ---- Indikator loading global ----
function showLoading(text="Memproses…"){
  const el = document.getElementById("loadingOverlay");
  if(!el) return;
  document.getElementById("loadingText").textContent = text;
  el.classList.add("show");
}
function hideLoading(){
  document.getElementById("loadingOverlay")?.classList.remove("show");
}
window.showLoading = showLoading;
window.hideLoading = hideLoading;

// ---- Dialog custom (pengganti alert/confirm/prompt) ----
function showDialog({ title, body, icon="ask", input=null, okText="Oke", cancelText="Batal", showCancel=true }){
  return new Promise((resolve)=>{
    const ov = document.getElementById("dlgOverlay");
    const iconEl = document.getElementById("dlgIcon");
    const inpWrap = document.getElementById("dlgInputWrap");
    const inp = document.getElementById("dlgInput");
    const btnOk = document.getElementById("dlgOk");
    const btnCancel = document.getElementById("dlgCancel");

    document.getElementById("dlgTitle").textContent = title || "Konfirmasi";
    document.getElementById("dlgBody").textContent = body || "";
    iconEl.className = "dlg-icon " + icon;
    iconEl.textContent = icon === "warn" ? "!" : icon === "info" ? "i" : "?";

    if(input !== null){
      inpWrap.classList.remove("hidden");
      inp.value = input;
    } else {
      inpWrap.classList.add("hidden");
    }
    btnOk.textContent = okText;
    btnCancel.textContent = cancelText;
    btnCancel.style.display = showCancel ? "" : "none";

    ov.classList.add("show");
    if(input !== null) setTimeout(()=>inp.focus(), 60); else btnOk.focus();

    const cleanup = ()=>{
      ov.classList.remove("show");
      btnOk.onclick = null; btnCancel.onclick = null;
      ov.onclick = null; inp.onkeydown = null;
    };
    const done = (val)=>{ cleanup(); resolve(val); };

    btnOk.onclick = ()=> done(input !== null ? inp.value : true);
    btnCancel.onclick = ()=> done(input !== null ? null : false);
    ov.onclick = (e)=>{ if(e.target === ov) done(input !== null ? null : false); };
    inp.onkeydown = (e)=>{ if(e.key === "Enter") done(inp.value); };
  });
}
// pembungkus praktis
const uiAlert   = (body, title="Informasi", icon="info") =>
  showDialog({ title, body, icon, showCancel:false });
const uiConfirm = (body, title="Konfirmasi", icon="ask") =>
  showDialog({ title, body, icon });
const uiPrompt  = (body, def="", title="Masukkan Data") =>
  showDialog({ title, body, icon:"ask", input:def });
window.showDialog = showDialog;

async function loadTransaksi() {
  STATE.pengaturan = await getPengaturan();
  if(window.terapkanPengaturan) terapkanPengaturan(STATE.pengaturan); // daftar pilihan, logo, tahun, dll.
  const raw = await fetchTransaksi(STATE.bulan);
  const R = hitungRingkasan(raw, STATE.pengaturan.pagu_anggaran);
  STATE.rows = R.rows;
  catatPenerima(STATE.rows);
  STATE.page = 1;
  renderSummary(R, STATE.pengaturan);
  renderTable();
}
window.loadTransaksi = loadTransaksi;

// ---- Pencarian nominal ----
// "3450000", "3.450.000", "Rp 3.450.000" → cocok bila angka termuat di nominal
// "500rb", "2,1jt"                        → cocok bila nominal persis
function bacaAngkaCari(q){
  const t = String(q||"").toLowerCase().replace(/rp/g,"").replace(/\s/g,"");
  if(!t) return null;
  const m = t.match(/^(\d+(?:[.,]\d+)?)(rb|ribu|jt|juta)$/);
  if(m){
    const v = parseFloat(m[1].replace(",", ".")) * (m[2].startsWith("r") ? 1e3 : 1e6);
    return { persis: Math.round(v) };
  }
  if(/^[\d.,]+$/.test(t)){
    const d = t.replace(/[.,]/g,"");
    if(d.length >= 3) return { bagian: d };
  }
  return null;
}
function cocokNominal(r, a){
  if(!a) return false;
  const n = Number(r.nominal) || 0;
  return a.persis !== undefined ? n === a.persis : String(n).includes(a.bagian);
}
// nominal format id-ID dengan bagian yang cocok disorot <mark>
function sorotNominal(n, a){
  const s = (n||0).toLocaleString("id-ID");
  if(!a) return s;
  if(a.persis !== undefined) return (Number(n) === a.persis) ? `<mark>${s}</mark>` : s;
  const i = String(Number(n)||0).indexOf(a.bagian);
  if(i < 0) return s;
  const akhir = i + a.bagian.length - 1;
  let out = "", di = 0;
  for(const ch of s){
    if(/\d/.test(ch)){ out += (di === i ? "<mark>" : "") + ch + (di === akhir ? "</mark>" : ""); di++; }
    else out += ch;
  }
  return out;
}
const rpSplitCari = (n, a) => `<span class="rp-sym">Rp</span><span class="rp-num">${sorotNominal(n, a)}</span>`;

// ---- Kelengkapan data (khusus pengelola) ----
const ISU_DATA = {
  bukti: { label:"Tanpa bukti",               cek:r => !r.bukti_url },
  toko:  { label:"Toko/penerima kosong",      cek:r => r.jenis === "keluar" && !(r.nama_toko||"").trim() },
  pj:    { label:"Penanggung jawab kosong",   cek:r => !(r.penanggung_jawab||"").trim() },
  kat:   { label:"Kategori belum ditetapkan", cek:r => r.jenis === "keluar" && !r.kategori },
  pk:    { label:"Upah tanpa pekerjaan",      cek:r => r.kategori === "upah" && !r.pekerjaan }
};
const isuDari = (r) => Object.keys(ISU_DATA).filter(k => ISU_DATA[k].cek(r));

function renderBannerKurang(){
  const el = document.getElementById("bannerKurang");
  if(!el) return;
  const kurang = isPengelola() ? STATE.rows.filter(r => isuDari(r).length) : [];
  if(!kurang.length){
    el.classList.add("hidden"); el.innerHTML = "";
    STATE.kurang = false; STATE.isu = null;
    return;
  }
  const chips = Object.keys(ISU_DATA).map(k => {
    const n = STATE.rows.filter(ISU_DATA[k].cek).length;
    return n ? `<button type="button" class="bk-chip${STATE.isu === k ? " on" : ""}" onclick="pilihIsu('${k}')">${ISU_DATA[k].label} (${n})</button>` : "";
  }).join("");
  el.innerHTML = `
    <span class="bk-ico">!</span>
    <div class="bk-txt">
      <div><b>${kurang.length} transaksi</b> datanya belum lengkap.</div>
      <div class="bk-isu">${chips}</div>
    </div>
    <button type="button" class="btn bk-btn${STATE.kurang ? " on" : ""}" onclick="toggleKurang()">${STATE.kurang ? "Tampilkan semua" : "Tampilkan"}</button>`;
  el.classList.remove("hidden");
}
function toggleKurang(){
  STATE.kurang = !STATE.kurang;
  if(!STATE.kurang) STATE.isu = null;
  STATE.page = 1; renderTable();
}
function pilihIsu(k){
  STATE.isu = (STATE.isu === k) ? null : k;
  STATE.kurang = true;
  STATE.page = 1; renderTable();
}
window.toggleKurang = toggleKurang;
window.pilihIsu = pilihIsu;

function applyFilter(rows){
  let out = rows;
  // filter jenis
  if(STATE.jenis !== "all") out = out.filter(r => r.jenis === STATE.jenis);
  // filter kategori (barang / upah / sewa / pekerjaan tertentu) — hanya pengeluaran
  if(STATE.kategori !== "all"){
    out = out.filter(r => {
      if(r.jenis !== "keluar") return false;
      const kat = kategoriDari(r);
      if(["barang","upah","sewa","jasa","pajak"].includes(STATE.kategori)) return kat === STATE.kategori;
      return kat === "upah" && r.pekerjaan === STATE.kategori;
    });
  }
  // filter rentang tanggal
  if(STATE.dari)   out = out.filter(r => r.tanggal >= STATE.dari);
  if(STATE.sampai) out = out.filter(r => r.tanggal <= STATE.sampai);
  // pencarian teks & nominal
  const q = STATE.cari.toLowerCase().trim();
  if(q){
    const a = bacaAngkaCari(q);
    out = out.filter(r =>
      cocokNominal(r, a) ||
      (a?.persis === undefined && (                 // singkatan rb/jt hanya mencari nominal
        (r.uraian||"").toLowerCase().includes(q) ||
        (r.nama_toko||"").toLowerCase().includes(q) ||
        (r.penanggung_jawab||"").toLowerCase().includes(q) ||
        (isPengelola() && (r.keterangan||"").toLowerCase().includes(q))))); // keterangan hanya untuk pengelola
  }
  return out;
}

function renderSummary(R, p){
  document.getElementById("sekolahName").textContent =
    `Tahun Anggaran ${p.tahun || "—"} · ${(p.nama_sekolah||"").trim() || "Nama sekolah belum diatur"} · Pembukuan Kas Transparan`;
  document.getElementById("vPagu").textContent = rp(p.pagu_anggaran);
  document.getElementById("vMasuk").textContent = rp(R.masuk);
  document.getElementById("vKeluar").textContent = rp(R.keluar);
  document.getElementById("vSaldo").textContent = rp(R.saldoAkhir);
  document.getElementById("vBank").textContent = rp(R.sisaBank);
  // pengeluaran pada bulan kalender berjalan
  const now = new Date();
  const blnIni = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,"0")}`;
  const keluarBulanIni = R.rows
    .filter(r => r.jenis === "keluar" && (r.tanggal||"").startsWith(blnIni))
    .reduce((s,r) => s + (r.nominal||0), 0);
  document.getElementById("vBulanIni").textContent = rp(keluarBulanIni);
  document.getElementById("vJumlah").textContent = R.jumlah;
  const pct = Math.min(R.serapan,100);
  document.getElementById("progBar").style.width = pct + "%";
  document.getElementById("progLbl").innerHTML =
    `Terserap ${pct.toFixed(1)}% · <span class="num">${rp(R.keluar)}</span> dari pagu`;
}

// kategori sebuah transaksi pengeluaran (data lama tanpa kategori = barang)
function kategoriDari(r){
  return ["upah","sewa","jasa","pajak"].includes(r.kategori) ? r.kategori : "barang";
}

// uraian + label kategori (Barang / Upah · pekerjaan / Sewa / Jasa / Pajak) di tabel
function uraianDenganKategori(r){
  let lbl = "";
  if(r.jenis === "keluar"){
    const kat = kategoriDari(r);
    lbl = kat === "upah" ? `<span class="kat kat-up">Upah · ${window.pekerjaanLabel(r.pekerjaan, true)}</span>`
        : kat === "sewa" ? `<span class="kat kat-sw">Sewa</span>`
        : kat === "jasa" ? `<span class="kat kat-js">Jasa</span>`
        : kat === "pajak" ? `<span class="kat kat-pj">Pajak</span>`
        : `<span class="kat kat-brg">Barang</span>`;
  }
  // label data yang belum lengkap (khusus pengelola)
  const isu = isPengelola() ? isuDari(r) : [];
  const miss = isu.length ? `<div class="miss">${isu.map(k => `<span>${ISU_DATA[k].label}</span>`).join("")}</div>` : "";
  return `<div class="desc-wrap">${r.uraian}${lbl}${miss}</div>`;
}

function renderTable(printAll=false){
  renderBannerKurang();
  let filtered = applyFilter(STATE.rows);
  // filter "belum lengkap" (khusus pengelola, hanya tampilan tabel)
  if(isPengelola() && STATE.kurang){
    filtered = filtered.filter(r => STATE.isu ? ISU_DATA[STATE.isu].cek(r) : isuDari(r).length);
  }
  const cariAngka = bacaAngkaCari(STATE.cari);
  const total = STATE.rows.length;
  const totalPages = Math.max(1, Math.ceil(filtered.length / STATE.perPage));
  if(STATE.page > totalPages) STATE.page = totalPages;
  const start = printAll ? 0 : (STATE.page - 1) * STATE.perPage;
  const pageRows = printAll ? filtered : filtered.slice(start, start + STATE.perPage);

  const tb = document.getElementById("tbody");
  if(!filtered.length){
    tb.innerHTML = STATE.rows.length
      ? `<tr><td colspan="12" class="empty">Tidak ada transaksi yang cocok dengan filter atau pencarian.</td></tr>`
      : `<tr><td colspan="12" class="empty">Belum ada transaksi. ${isPengelola()?"Klik <b>Tambah Transaksi</b> untuk mulai mencatat.":""}</td></tr>`;
  } else {
    tb.innerHTML = pageRows.map((r,idx)=>{
      const no = start + idx + 1;
      const t = fmtTgl(r.tanggal);
      const bukti = r.bukti_url
        ? `<a class="proof-link" href="javascript:void(0)" onclick="showImg('${r.bukti_url}')">Lihat bukti</a>`
        : `<span class="dash">—</span>`;
      const aksi = isPengelola()
        ? `<div class="act"><button class="ibtn edit" onclick='openEdit(${JSON.stringify(JSON.stringify(r))})'>Ubah</button>
           <button class="ibtn del" onclick="hapus('${r.id}')">Hapus</button></div>`
        : `<span class="dash">—</span>`;
      const kurang = isPengelola() && isuDari(r).length;
      return `<tr class="${kurang ? "kurang" : ""}">
        <td class="num" data-label="No">${no}</td>
        <td class="date" data-label="Tanggal"><span class="tgl-layar">${t.hari} ${t.thn}</span><span class="tgl-cetak">${t.cetak}</span></td>
        <td class="desc" data-label="Uraian">${uraianDenganKategori(r)}</td>
        <td data-label="Pemasukan" class="${r.jenis==='masuk'?'amt-in num':'dash'}">${r.jenis==='masuk'?rpSplitCari(r.nominal, cariAngka):'—'}</td>
        <td data-label="Pengeluaran" class="${r.jenis==='keluar'?'amt-out num':'dash'}">${r.jenis==='keluar'?rpSplitCari(r.nominal, cariAngka):'—'}</td>
        <td class="amt-bal num" data-label="Saldo">${rpSplit(r.saldoBerjalan)}</td>
        <td data-label="Toko / Penerima">${r.nama_toko||"—"}</td>
        <td data-label="Penanggung Jawab"><div class="pj"><span class="ava">${initials(r.penanggung_jawab)}</span>${r.penanggung_jawab}</div></td>
        ${isPengelola() ? `<td class="ket" data-label="Keterangan">${r.keterangan||"—"}</td>` : ""}
        <td data-label="Bukti">${bukti}</td>
        <td data-label="Aksi">${aksi}</td>
      </tr>`;
    }).join("");
  }

  // info + pagination
  const from = filtered.length ? start + 1 : 0;
  const to = Math.min(start + STATE.perPage, filtered.length);
  document.getElementById("footInfo").textContent =
    `Menampilkan ${from}–${to} dari ${filtered.length} transaksi` +
    (filtered.length !== total ? ` (difilter dari ${total})` : "");
  renderPagination(totalPages);

  // jika panel rekap sedang terbuka, perbarui isinya mengikuti filter
  const rekapEl = document.getElementById("rekapPanel");
  if(rekapEl && !rekapEl.classList.contains("hidden")){
    rekapEl.innerHTML = buildRekap();
  }
}

function renderPagination(totalPages){
  const el = document.getElementById("pagination");
  if(!el) return;
  if(totalPages <= 1){ el.innerHTML = ""; return; }
  const p = STATE.page;
  const btn = (label, target, disabled=false, active=false) =>
    `<button class="pg-btn${active?" active":""}" ${disabled?"disabled":""} onclick="gotoPage(${target})">${label}</button>`;

  // buat rentang nomor halaman ringkas
  let nums = [];
  const win = 1;
  for(let i=1;i<=totalPages;i++){
    if(i===1 || i===totalPages || (i>=p-win && i<=p+win)) nums.push(i);
    else if(nums[nums.length-1] !== "…") nums.push("…");
  }
  const numsHtml = nums.map(n => n==="…" ? `<span class="pg-dots">…</span>` : btn(n, n, false, n===p)).join("");

  el.innerHTML =
    btn("‹ Sebelumnya", p-1, p===1) + numsHtml + btn("Berikutnya ›", p+1, p===totalPages);
}

function gotoPage(n){ STATE.page = n; renderTable(); window.scrollTo({top:document.querySelector('.table-wrap').offsetTop-20,behavior:'smooth'}); }
window.gotoPage = gotoPage;


// ---- Modal Transaksi ----
function openAdd(){ openModal(); }
function openEdit(jsonStr){ openModal(JSON.parse(jsonStr)); }

// isi dropdown dari data master
function isiDropdown(){
  const opt = (v,l)=>`<option value="${v}">${l}</option>`;
  const pj = document.querySelector('#formTx [name=penanggung_jawab]');
  pj.innerHTML = `<option value="">— pilih —</option>` +
    window.MASTER.penanggungJawab.map(n=>opt(n,n)).join("");
  const tk = document.querySelector('#formTx [name=nama_toko]');
  tk.innerHTML = `<option value="">— pilih toko/rekanan —</option>` +
    window.MASTER.toko.map(n=>opt(n,n)).join("") +
    `<option value="__lain">+ Toko/rekanan lain…</option>`;
}

function openModal(data=null){
  isiDropdown();
  isiPenerima();
  document.getElementById("mTitle").textContent = data ? "Ubah Transaksi" : "Tambah Transaksi";
  const f = document.getElementById("formTx");
  f.reset();
  document.getElementById("tokoLainWrap").style.display = "none";
  f.dataset.id = data?.id || "";
  if(data){
    f.tanggal.value = data.tanggal;
    f.uraian.value = data.uraian;
    f.jenis.value = data.jenis;
    f.nominal.value = data.nominal;
    // toko: jika tidak ada di daftar, pakai "toko lain"
    if(data.nama_toko && !window.MASTER.toko.includes(data.nama_toko)){
      f.nama_toko.value = "__lain";
      document.getElementById("tokoLainWrap").style.display = "";
      f.nama_toko_lain.value = data.nama_toko;
    } else {
      f.nama_toko.value = data.nama_toko || "";
    }
    // penanggung jawab yang sudah tidak ada di daftar tetap ditampilkan
    if(data.penanggung_jawab && ![...f.penanggung_jawab.options].some(o => o.value === data.penanggung_jawab)){
      f.penanggung_jawab.add(new Option(data.penanggung_jawab, data.penanggung_jawab));
    }
    f.penanggung_jawab.value = data.penanggung_jawab;
    f.keterangan.value = data.keterangan || "";
  }
  document.getElementById("compressInfo").textContent = "";
  setKategoriForm(data);  // kategori Barang/Upah (default Barang)
  document.getElementById("overlay").classList.remove("hidden");
}
function closeModal(){ document.getElementById("overlay").classList.add("hidden"); }

// ============================================================
//  KATEGORI PENGELUARAN: BARANG / UPAH / SEWA / JASA (form)
// ============================================================

// daftar nama penerima upah yang pernah dicatat (untuk dropdown)
const _penerimaDikenal = new Set();
function catatPenerima(rows){
  rows.forEach(r => {
    if(r.jenis === "keluar" && r.kategori === "upah" && r.nama_toko) _penerimaDikenal.add(r.nama_toko.trim());
  });
}
function isiPenerima(){
  const sel = document.querySelector('#formTx [name=penerima]');
  const nama = [..._penerimaDikenal].sort((a,b)=>a.localeCompare(b,"id"));
  sel.innerHTML = `<option value="">— pilih penerima —</option>` +
    nama.map(n=>`<option value="${n.replace(/"/g,"&quot;")}">${n}</option>`).join("") +
    `<option value="__lain">+ Penerima lain…</option>`;
}
// nama penerima yang dipilih / diketik
function ambilPenerima(f){
  return (f.penerima.value === "__lain" ? f.penerima_lain.value : f.penerima.value).trim();
}
function kategoriForm(f){
  return f.querySelector("input[name=kategori]:checked")?.value || "barang";
}

// tampil/sembunyi elemen form sesuai Jenis & Kategori
// mode: "load" (buka form), "jenis", "kategori", "pekerjaan", "penerima" (klik pengguna)
function syncKategori(mode){
  const f = document.getElementById("formTx");
  const keluar = f.jenis.value === "keluar";
  const kat = kategoriForm(f);
  const upah = keluar && kat === "upah";

  document.getElementById("wrapKategori").classList.toggle("hidden", !keluar);
  document.getElementById("wrapPekerjaan").classList.toggle("hidden", !upah);
  // Barang, Sewa, Jasa & Pajak: Toko/Rekanan | Upah: Nama Penerima Upah
  document.getElementById("wrapToko").classList.toggle("hidden", upah);
  document.getElementById("tokoLainWrap").style.display =
    (!upah && f.nama_toko.value === "__lain") ? "" : "none";
  document.getElementById("wrapPenerima").classList.toggle("hidden", !upah);
  document.getElementById("wrapPenerimaLain").classList.toggle("hidden", !(upah && f.penerima.value === "__lain"));

  if(mode === "load" || mode === "jenis" || mode === "penerima") return;

  // awalan uraian otomatis yang sedang terpakai (jika ada)
  const prefixLama = window.MASTER.pekerjaan
    .map(p => p.label + " – ")
    .find(p => f.uraian.value.startsWith(p));

  if(upah){
    // uraian otomatis diawali nama pekerjaan
    const kode = f.querySelector("input[name=pekerjaan]:checked")?.value;
    const prefixBaru = window.pekerjaanLabel(kode) + " – ";
    if(!f.uraian.value.trim()) f.uraian.value = prefixBaru;
    else if(prefixLama) f.uraian.value = prefixBaru + f.uraian.value.slice(prefixLama.length);
  } else if(prefixLama && f.uraian.value.trim() === prefixLama.trim()){
    // keluar dari Upah: hapus uraian otomatis yang belum ditambah apa-apa
    f.uraian.value = "";
  }
}

// atur kategori saat form dibuka: tambah (data=null → Barang) atau ubah
function setKategoriForm(data){
  const f = document.getElementById("formTx");
  const kat = ["upah","sewa","jasa","pajak"].includes(data?.kategori) ? data.kategori : "barang";
  f.querySelector(`input[name=kategori][value="${kat}"]`).checked = true;
  const kode = data?.pekerjaan || window.MASTER.pekerjaan[0]?.value;
  const r = f.querySelector(`input[name=pekerjaan][value="${kode}"]`);
  if(r) r.checked = true;

  // penerima upah: nama disimpan di kolom nama_toko
  f.penerima.value = "";
  f.penerima_lain.value = "";
  if(kat === "upah" && data?.nama_toko){
    const nama = data.nama_toko.trim();
    if([...f.penerima.options].some(o => o.value === nama)) f.penerima.value = nama;
    else { f.penerima.value = "__lain"; f.penerima_lain.value = nama; }
    // kosongkan isian toko agar tidak terbawa jika kategori diganti
    f.nama_toko.value = "";
    f.nama_toko_lain.value = "";
  }
  syncKategori("load");
}

// nilai kategori & pekerjaan untuk disimpan (pemasukan → kosong)
function ambilKategoriForm(f){
  if(f.jenis.value !== "keluar") return { kategori:null, pekerjaan:null };
  const kat = kategoriForm(f);
  const pk = kat === "upah" ? (f.querySelector("input[name=pekerjaan]:checked")?.value || null) : null;
  return { kategori:kat, pekerjaan:pk };
}

async function submitTx(e){
  e.preventDefault();
  const f = e.target;

  // Validasi: transaksi upah wajib ada nama penerima
  if(f.jenis.value === "keluar" && kategoriForm(f) === "upah" && !ambilPenerima(f)){
    await uiAlert("Isi Nama Penerima Upah terlebih dahulu.", "Data Belum Lengkap", "warn");
    return;
  }

  // Validasi: total pemasukan tidak boleh melebihi pagu
  const jenisBaru = f.jenis.value;
  const nominalBaru = parseInt(f.nominal.value, 10) || 0;
  if(jenisBaru === "masuk"){
    const pagu = STATE.pengaturan?.pagu_anggaran || 0;
    const editId = f.dataset.id; // kecualikan baris yang sedang diedit
    const masukLain = STATE.rows
      .filter(r => r.jenis === "masuk" && String(r.id) !== String(editId))
      .reduce((s, r) => s + (r.nominal || 0), 0);
    const totalMasuk = masukLain + nominalBaru;
    if(pagu > 0 && totalMasuk > pagu){
      const lebih = totalMasuk - pagu;
      const ok = await uiConfirm(
        `Total penarikan (Rp ${totalMasuk.toLocaleString("id-ID")}) ` +
        `melebihi pagu anggaran (Rp ${pagu.toLocaleString("id-ID")}) ` +
        `sebesar Rp ${lebih.toLocaleString("id-ID")}.\n\n` +
        `Lanjutkan menyimpan?`,
        "Melebihi Pagu", "warn"
      );
      if(!ok) return; // batal simpan
    }
  }

  // Pengingat: bukti belum diunggah (transaksi tetap boleh disimpan)
  const rowLama = f.dataset.id ? STATE.rows.find(r => String(r.id) === String(f.dataset.id)) : null;
  if(!f.bukti.files[0] && !rowLama?.bukti_url){
    const lanjut = await showDialog({
      title: "Tanpa Bukti", icon: "warn", okText: "Tetap Simpan", cancelText: "Kembali",
      body: "Bukti transaksi belum diunggah.\n\nTransaksi tetap bisa disimpan, dan bukti dapat ditambahkan nanti lewat tombol Ubah."
    });
    if(!lanjut) return;
  }

  const btn = document.getElementById("btnSimpan");
  btn.disabled = true; btn.textContent = "Menyimpan…";
  showLoading("Menyimpan transaksi…");
  try{
    let bukti_url = null;
    const file = f.bukti.files[0];
    if(file){
      btn.textContent = "Mengompres & mengunggah…";
      showLoading("Mengompres & mengunggah bukti…");
      const up = await uploadBukti(file);
      bukti_url = up.url;
    }

    const payload = {
      tanggal: f.tanggal.value,
      uraian: f.uraian.value,
      jenis: f.jenis.value,
      nominal: parseInt(f.nominal.value,10),
      nama_toko: (f.nama_toko.value === "__lain" ? (f.nama_toko_lain.value || null) : (f.nama_toko.value || null)),
      penanggung_jawab: f.penanggung_jawab.value,
      keterangan: f.keterangan.value || null
    };
    Object.assign(payload, ambilKategoriForm(f));
    if(payload.kategori === "upah") payload.nama_toko = ambilPenerima(f); // penerima upah disimpan di kolom nama_toko
    if(bukti_url) payload.bukti_url = bukti_url;

    if(f.dataset.id) await updateTransaksi(f.dataset.id, payload);
    else await addTransaksi(payload);

    closeModal();
    await loadTransaksi();
  }catch(err){ await uiAlert("Gagal menyimpan: " + err.message, "Gagal", "warn"); }
  finally{ hideLoading(); btn.disabled=false; btn.textContent="Simpan"; }
}

async function hapus(id){
  const r = STATE.rows.find(x => String(x.id) === String(id));
  const detail = r
    ? `Tanggal : ${fmtTgl(r.tanggal).cetak}\n` +
      `Uraian  : ${r.uraian}\n` +
      `Jenis   : ${r.jenis === "masuk" ? "Pemasukan" : "Pengeluaran"}\n` +
      `Nominal : Rp ${(r.nominal||0).toLocaleString("id-ID")}`
    : "Transaksi ini";
  const ok = await uiConfirm(
    `Hapus transaksi berikut?\n\n${detail}\n\nTindakan tidak bisa dibatalkan.`,
    "Hapus Transaksi", "warn"
  );
  if(!ok) return;
  showLoading("Menghapus…");
  try{ await deleteTransaksi(id); await loadTransaksi(); }
  catch(err){ await uiAlert("Gagal menghapus: " + err.message, "Gagal", "warn"); }
  finally{ hideLoading(); }
}

// ============================================================
//  EDITOR FOTO (Cropper.js) — crop & putar sebelum upload
// ============================================================
let _cropper = null;

function bukaEditorFoto(file) {
  return new Promise((resolve) => {
    // jika Cropper.js gagal dimuat, lewati editor
    if (typeof Cropper === "undefined") { resolve(file); return; }

    const overlay = document.getElementById("cropOverlay");
    const img = document.getElementById("cropImg");
    const url = URL.createObjectURL(file);

    const tutup = (hasil) => {
      if (_cropper) { _cropper.destroy(); _cropper = null; }
      URL.revokeObjectURL(url);
      img.onload = null;
      img.removeAttribute("src");
      overlay.classList.add("hidden");
      resolve(hasil);
    };

    document.getElementById("cropKiri").onclick  = () => _cropper && _cropper.rotate(-90);
    document.getElementById("cropKanan").onclick = () => _cropper && _cropper.rotate(90);
    document.getElementById("cropReset").onclick = () => _cropper && _cropper.reset();
    document.getElementById("cropBatal").onclick = () => tutup(null);
    document.getElementById("cropPakai").onclick = () => {
      if (!_cropper) return tutup(file);
      const canvas = _cropper.getCroppedCanvas({ maxWidth: 2000, maxHeight: 2000, fillColor: "#fff" });
      if (!canvas) return tutup(file);
      canvas.toBlob((blob) => {
        if (!blob) return tutup(file);
        const nama = file.name.replace(/\.[^.]+$/, "") + ".jpg";
        tutup(new File([blob], nama, { type: "image/jpeg" }));
      }, "image/jpeg", 0.92);
    };

    img.onload = () => {
      _cropper = new Cropper(img, {
        viewMode: 1, autoCropArea: 1, dragMode: "move",
        background: false, responsive: true
      });
    };
    overlay.classList.remove("hidden");
    img.src = url;
  });
}

// masukkan file hasil edit ke input utama (name="bukti")
function setFileBukti(file) {
  const inpKamera = document.getElementById("inpKamera");
  const inpGaleri = document.getElementById("inpGaleri");
  const dt = new DataTransfer();
  dt.items.add(file);
  inpKamera.files = dt.files;
  if (inpGaleri) inpGaleri.value = "";
}

// pilih file (kamera / galeri) → edit → preview kompres
async function onPickFile(e){
  const fileAsli = e.target.files[0];
  const el = document.getElementById("compressInfo");
  if(!fileAsli){ el.textContent=""; return; }

  const file = await bukaEditorFoto(fileAsli);
  if(!file){                                   // pengguna menekan Batal
    document.getElementById("inpKamera").value = "";
    const g = document.getElementById("inpGaleri"); if (g) g.value = "";
    el.textContent = "";
    return;
  }
  setFileBukti(file);

  el.textContent = "Mengompres…";
  const { blob } = await compressImage(file);
  const hemat = Math.max(0, Math.round((1 - blob.size / fileAsli.size) * 100));
  el.textContent = `Ukuran: ${humanSize(fileAsli.size)} → ${humanSize(blob.size)} (hemat ${hemat}%)`;
}

// ---- Pagu ----
async function ubahPagu(){
  const cur = STATE.pengaturan?.pagu_anggaran || 0;
  const val = await uiPrompt("Masukkan Pagu Anggaran (angka saja):", String(cur), "Ubah Pagu Anggaran");
  if(val === null) return;
  const n = parseInt(String(val).replace(/\D/g,""),10);
  if(isNaN(n)) return uiAlert("Angka tidak valid.", "Gagal", "warn");
  try{ await setPagu(n); await loadTransaksi(); }
  catch(err){ await uiAlert("Gagal: " + err.message, "Gagal", "warn"); }
}

// ---- Lightbox ----
function showImg(url){
  const lb=document.createElement("div");
  lb.className="lightbox"; lb.onclick=()=>lb.remove();
  lb.innerHTML=`<img src="${url}">`;
  document.body.appendChild(lb);
}

// ---- Rekap pengeluaran per bulan, per toko/penerima, Barang/Upah/Sewa ----
function buildRekap(){
  const rows = applyFilter(STATE.rows).filter(r => r.jenis === "keluar");
  const namaBulan = (kunci)=>{
    const [y,m] = kunci.split("-");
    return new Date(y, m-1, 1).toLocaleDateString("id-ID",{month:"long",year:"numeric"});
  };

  // per bulan
  const perBulan = {};
  rows.forEach(r=>{ const k = (r.tanggal||"").slice(0,7); perBulan[k]=(perBulan[k]||0)+(r.nominal||0); });
  const bulanKeys = Object.keys(perBulan).sort();

  // per toko / penerima (5 terbesar, sisanya digabung "Lainnya")
  const perToko = {};
  rows.forEach(r=>{
    const k = (r.nama_toko||"").trim() || "Tanpa nama";
    if(!perToko[k]) perToko[k] = { total:0, n:0 };
    perToko[k].total += (r.nominal||0); perToko[k].n++;
  });
  const urutToko = Object.entries(perToko).sort((a,b)=>b[1].total - a[1].total);
  const tokoTop = urutToko.slice(0,5);
  const tokoSisa = urutToko.slice(5);
  if(tokoSisa.length) tokoTop.push(["Lainnya", {
    total: tokoSisa.reduce((s,[,v])=>s+v.total,0),
    n: tokoSisa.reduce((s,[,v])=>s+v.n,0)
  }]);

  const totalKeluar = rows.reduce((s,r)=>s+(r.nominal||0),0);
  const baris = (label,val)=>`<div class="rekap-row"><span>${label}</span><span class="val">${rp(val)}</span></div>`;

  const bulanHtml = bulanKeys.length
    ? bulanKeys.map(k=>baris(namaBulan(k), perBulan[k])).join("")
    : `<div class="rekap-row"><span>Belum ada pengeluaran</span><span class="val">—</span></div>`;

  const tokoHtml = tokoTop.length
    ? tokoTop.map(([nama,v])=>`<div class="rekap-row"><span>${nama}<span class="sm">${v.n} transaksi</span></span><span class="val">${rp(v.total)}</span></div>`).join("")
    : `<div class="rekap-row"><span>Belum ada pengeluaran</span><span class="val">—</span></div>`;

  return `
    <div class="rekap-card">
      <h4>Pengeluaran per Bulan</h4>
      ${bulanHtml}
      <div class="rekap-row rekap-total"><span>Total</span><span class="val">${rp(totalKeluar)}</span></div>
    </div>
    <div class="rekap-card">
      <h4>Pengeluaran per Toko / Penerima</h4>
      ${tokoHtml}
      <div class="rekap-row rekap-total"><span>Total</span><span class="val">${rp(totalKeluar)}</span></div>
    </div>
    ${buildRekapKategori(rows)}`;
}

// rekap Barang / Upah / Sewa / Jasa / Pajak + rincian upah per pekerjaan
function buildRekapKategori(keluar){
  const jml = a => a.reduce((s,r)=>s+(Number(r.nominal)||0),0);
  const persen = (n,t) => t ? (n/t*100) : 0;
  const f1 = n => n.toLocaleString("id-ID",{minimumFractionDigits:1,maximumFractionDigits:1});
  const angka = n => (n||0).toLocaleString("id-ID");

  const upahRows = keluar.filter(r => kategoriDari(r) === "upah");
  const sewaRows = keluar.filter(r => kategoriDari(r) === "sewa");
  const jasaRows = keluar.filter(r => kategoriDari(r) === "jasa");
  const pjkRows  = keluar.filter(r => kategoriDari(r) === "pajak");
  const brgRows  = keluar.filter(r => kategoriDari(r) === "barang");
  const totKeluar = jml(keluar), totUpah = jml(upahRows), totSewa = jml(sewaRows), totJasa = jml(jasaRows), totPjk = jml(pjkRows), totBrg = jml(brgRows);
  const pBrg = persen(totBrg, totKeluar), pUpah = persen(totUpah, totKeluar), pSewa = persen(totSewa, totKeluar), pJasa = persen(totJasa, totKeluar), pPjk = persen(totPjk, totKeluar);

  // semua pekerjaan di daftar selalu tampil meski nilainya 0
  const per = window.MASTER.pekerjaan.map(p => {
    const rs = upahRows.filter(r => r.pekerjaan === p.value);
    return { nama:p.singkat, n:rs.length, total:jml(rs) };
  });
  const tanpa = upahRows.filter(r => !window.MASTER.pekerjaan.some(p => p.value === r.pekerjaan));
  if(tanpa.length) per.push({ nama:"Tanpa pekerjaan", n:tanpa.length, total:jml(tanpa) });

  const barisUpah = per.map(x => {
    const p = persen(x.total, totUpah);
    return `<tr>
      <td>${x.nama}</td>
      <td class="c">${x.n}</td>
      <td class="r num">${angka(x.total)}</td>
      <td><div class="ru-porsi"><div class="ru-bar"><i style="width:${p}%"></i></div><span>${f1(p)}%</span></div></td>
    </tr>`;
  }).join("");

  return `
    <div class="rekap-card rekap-wide">
      <h4>Barang, Upah, Sewa, Jasa &amp; Pajak</h4>
      <div class="ru-split">
        <div class="ru-mini ru-brg"><div class="l">Total Barang</div><div class="v num">${rp(totBrg)}</div>
          <div class="p">${f1(pBrg)}% dari pengeluaran · ${brgRows.length} transaksi</div></div>
        <div class="ru-mini ru-up"><div class="l">Total Upah</div><div class="v num">${rp(totUpah)}</div>
          <div class="p">${f1(pUpah)}% dari pengeluaran · ${upahRows.length} transaksi</div></div>
        <div class="ru-mini ru-sw"><div class="l">Total Sewa</div><div class="v num">${rp(totSewa)}</div>
          <div class="p">${f1(pSewa)}% dari pengeluaran · ${sewaRows.length} transaksi</div></div>
        <div class="ru-mini ru-js"><div class="l">Total Jasa</div><div class="v num">${rp(totJasa)}</div>
          <div class="p">${f1(pJasa)}% dari pengeluaran · ${jasaRows.length} transaksi</div></div>
        <div class="ru-mini ru-pj"><div class="l">Total Pajak</div><div class="v num">${rp(totPjk)}</div>
          <div class="p">${f1(pPjk)}% dari pengeluaran · ${pjkRows.length} transaksi</div></div>
      </div>
      <div class="ru-stack"><i style="width:${pBrg}%;background:#2F5C6E"></i><i style="width:${pUpah}%;background:#A9741C"></i><i style="width:${pSewa}%;background:#6B4E8A"></i><i style="width:${pJasa}%;background:#A33E6A"></i><i style="width:${pPjk}%;background:#4E6B3A"></i></div>
      <div class="ru-tbl">
        <table>
          <thead><tr><th>Pekerjaan (Upah)</th><th class="c">Transaksi</th><th class="r">Total Upah (Rp)</th><th>Porsi</th></tr></thead>
          <tbody>${barisUpah}</tbody>
          <tfoot><tr><td>Total Upah</td><td class="c">${upahRows.length}</td><td class="r num">${angka(totUpah)}</td><td></td></tr></tfoot>
        </table>
      </div>
    </div>`;
}

function toggleRekap(){
  const panel = document.getElementById("rekapPanel");
  const btn = document.getElementById("btnRekap");
  if(panel.classList.contains("hidden")){
    panel.innerHTML = buildRekap();
    panel.classList.remove("hidden");
    if(btn) btn.textContent = "Tutup Rekap";
  } else {
    panel.classList.add("hidden");
    if(btn) btn.textContent = "Lihat Rekap";
  }
}
window.toggleRekap = toggleRekap;

// ---- Unduh PDF (via dialog cetak → Save as PDF) ----
async function unduhPDF(){
  const flag = "pdfHintShown";
  if(!sessionStorage.getItem(flag)){
    await uiAlert(
      'Pada dialog cetak, pilih tujuan "Simpan sebagai PDF" / "Save as PDF", lalu klik Simpan.',
      "Cara Unduh PDF", "info"
    );
    sessionStorage.setItem(flag, "1");
  }
  cetakLaporan(); // fungsi cetak yang sudah ada di print.js
}
window.unduhPDF = unduhPDF;

// ---- Buka folder Google Drive arsip ----
// link diatur di menu Pengaturan
function bukaDrive(){
  const url = (STATE.pengaturan?.drive_url || "").trim();
  if(url) window.open(url, "_blank", "noopener");
}
window.bukaDrive = bukaDrive;

// ---- Login modal ----
async function doLogin(e){
  e.preventDefault();
  const f=e.target;
  try{ await login(f.email.value, f.password.value); document.getElementById("loginOverlay").classList.add("hidden"); }
  catch(err){ document.getElementById("loginErr").textContent = "Login gagal: "+err.message; }
}

// toggle input "toko lain"
function onTokoChange(e){
  document.getElementById("tokoLainWrap").style.display = e.target.value==="__lain" ? "" : "none";
}

Object.assign(window,{openAdd,openEdit,closeModal,submitTx,hapus,onPickFile,ubahPagu,showImg,doLogin,onTokoChange,toggleRekap,unduhPDF,bukaDrive});

// ---- Bind toolbar ----
window.addEventListener("DOMContentLoaded", async ()=>{
  document.getElementById("selBulan").onchange = (e)=>{ STATE.bulan=e.target.value; loadTransaksi(); };
  document.getElementById("inpCari").oninput = (e)=>{ STATE.cari=e.target.value; STATE.page=1; renderTable(); };

  // filter rentang tanggal & jenis (#6)
  document.getElementById("fltDari").onchange   = (e)=>{ STATE.dari=e.target.value; STATE.page=1; renderTable(); };
  document.getElementById("fltSampai").onchange = (e)=>{ STATE.sampai=e.target.value; STATE.page=1; renderTable(); };
  document.getElementById("fltJenis").onchange  = (e)=>{ STATE.jenis=e.target.value; STATE.page=1; renderTable(); };

  // filter kategori (opsi pekerjaan diisi dari Pengaturan)
  const fltKat = document.getElementById("fltKategori");
  fltKat.onchange = (e)=>{ STATE.kategori=e.target.value; STATE.page=1; renderTable(); };

  document.getElementById("btnResetFilter").onclick = ()=>{
    STATE.dari=""; STATE.sampai=""; STATE.jenis="all"; STATE.kategori="all"; STATE.cari="";
    STATE.kurang=false; STATE.isu=null;
    document.getElementById("fltDari").value="";
    document.getElementById("fltSampai").value="";
    document.getElementById("fltJenis").value="all";
    fltKat.value="all";
    document.getElementById("inpCari").value="";
    STATE.page=1; renderTable();
  };

  // form: kartu pilihan pekerjaan upah diisi dari Pengaturan (terapkanPengaturan)
  document.getElementById("formTx").addEventListener("change", (e)=>{
    if(["jenis","kategori","pekerjaan","penerima"].includes(e.target.name)) syncKategori(e.target.name);
  });

  // rekap (#4) & unduh PDF (#5)
  const btnRekap = document.getElementById("btnRekap");
  if(btnRekap) btnRekap.onclick = toggleRekap;
  const btnPdf = document.getElementById("btnPdf");
  if(btnPdf) btnPdf.onclick = unduhPDF;
  const btnDrive = document.getElementById("btnDrive");
  if(btnDrive) btnDrive.onclick = bukaDrive;

  document.getElementById("btnExcel").onclick = ()=>exportExcel(applyFilter(STATE.rows), hitungRingkasan(STATE.rows,STATE.pengaturan.pagu_anggaran), {nama_sekolah:STATE.pengaturan.nama_sekolah, pagu:STATE.pengaturan.pagu_anggaran, tahun:STATE.pengaturan.tahun});
  document.getElementById("btnCetak").onclick = cetakLaporan;
  document.getElementById("btnLogin").onclick = ()=>document.getElementById("loginOverlay").classList.remove("hidden");
  document.getElementById("btnLogout").onclick = logout;

  await initAuth();

  if (window.SUPABASE_SIAP === false) {
    const tb = document.getElementById("tbody");
    if (tb) tb.innerHTML =
      `<tr><td colspan="12" class="empty">
        <b>Supabase belum dikonfigurasi.</b><br>
        Buka file <code>js/config.js</code> lalu isi <code>SUPABASE_URL</code> dan
        <code>SUPABASE_ANON_KEY</code> sesuai project Anda.<br>
        Lihat panduan di file <b>PANDUAN-INSTALASI.md</b>.
      </td></tr>`;
    document.getElementById("sekolahName").textContent =
      "Konfigurasi diperlukan — lihat PANDUAN-INSTALASI.md";
    return;
  }

  try {
    await loadTransaksi();
  } catch (err) {
    const tb = document.getElementById("tbody");
    if (tb) tb.innerHTML =
      `<tr><td colspan="12" class="empty">Gagal memuat data: ${err.message}.<br>
       Periksa kredensial di <code>js/config.js</code> dan pastikan tabel Supabase sudah dibuat (jalankan <code>sql/setup.sql</code>).</td></tr>`;
    console.error(err);
  }
});

// Sesuaikan jumlah transaksi per halaman berdasarkan lebar layar
window.addEventListener("resize", () => {
  const target = window.innerWidth <= 640 ? 5 : 10;
  if (STATE.perPage !== target) {
    STATE.perPage = target;
    if (STATE.rows.length) renderTable();
  }
});

// ============================================================
//  BERSIHKAN BUKTI TAK TERPAKAI (khusus pengelola)
// ============================================================
async function bersihkanBukti() {
  const btn = document.getElementById("btnBersih");
  const teksAsli = btn.innerHTML;
  btn.disabled = true;
  btn.textContent = "Memeriksa…";
  try {
    const { yatim, totalFile, dipakai } = await cariBuktiYatim();
    if (!yatim.length) {
      await uiAlert(`Tidak ada file tak terpakai. Total ${totalFile} file, semuanya masih dipakai.`);
      return;
    }
    // pengaman: batalkan jika data transaksi tidak terbaca, agar tidak menghapus semua file
    if (dipakai === 0 && STATE.rows.some(r => r.bukti_url)) {
      await uiAlert("Pembersihan dibatalkan karena data transaksi tidak terbaca dengan benar. Muat ulang halaman lalu coba lagi.");
      return;
    }
    const ok = await uiConfirm(`Ditemukan ${yatim.length} dari ${totalFile} file bukti yang tidak terpakai. Hapus permanen dari Supabase? Tindakan ini tidak bisa dibatalkan.`);
    if (!ok) return;
    btn.textContent = "Menghapus…";
    const n = await hapusBuktiYatim(yatim);
    await uiAlert(`${n} file tak terpakai berhasil dihapus.`);
  } catch (err) {
    await uiAlert("Gagal membersihkan: " + err.message);
  } finally {
    btn.disabled = false;
    btn.innerHTML = teksAsli;
  }
}
window.bersihkanBukti = bersihkanBukti;
