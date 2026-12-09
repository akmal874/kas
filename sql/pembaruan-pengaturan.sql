-- ============================================================
--  PEMBARUAN: Menu Pengaturan & kategori Jasa
--  KHUSUS database SMKN 3 Kepulauan Selayar (repo `kas`).
--  Jalankan SEKALI di Supabase → SQL Editor, SEBELUM push kode baru.
--  Tidak mengubah/menghapus transaksi. Aman dijalankan ulang:
--  nilai yang sudah diisi tidak akan ditimpa.
-- ============================================================

-- 1. Kolom baru di tabel pengaturan
alter table public.pengaturan
  add column if not exists kota             text,
  add column if not exists kepsek_nama      text,
  add column if not exists kepsek_nip       text,
  add column if not exists bendahara_nama   text,
  add column if not exists bendahara_nip    text,
  add column if not exists drive_url        text,
  add column if not exists logo_url         text,
  add column if not exists penanggung_jawab jsonb not null default '[]'::jsonb,
  add column if not exists toko             jsonb not null default '[]'::jsonb,
  add column if not exists pekerjaan        jsonb not null default '[]'::jsonb;

-- 2. Kategori Jasa
alter table public.transaksi drop constraint if exists transaksi_kategori_chk;
alter table public.transaksi add constraint transaksi_kategori_chk
  check (kategori is null or kategori in ('barang','upah','sewa','jasa'));

-- 3. Isi pengaturan dengan nilai yang selama ini tertulis di kode
--    (hanya jika masih kosong)
update public.pengaturan set
  kota           = coalesce(nullif(trim(kota), ''),           'Kepulauan Selayar'),
  kepsek_nama    = coalesce(nullif(trim(kepsek_nama), ''),    'Drs. H. Muhammad Nur, M.M.'),
  bendahara_nama = coalesce(nullif(trim(bendahara_nama), ''), 'Akmal Iskandar, S.Pi'),
  drive_url      = coalesce(nullif(trim(drive_url), ''),      'https://drive.google.com/drive/folders/13fE7La7nPvh2zXn0_s3thsZ8ryikgnmy?usp=drive_link'),
  logo_url       = coalesce(nullif(trim(logo_url), ''),       'assets/logo.png'),

  -- penanggung jawab: daftar lama + nama yang sudah dipakai di transaksi
  penanggung_jawab = case when jsonb_array_length(penanggung_jawab) > 0 then penanggung_jawab else (
    select coalesce(jsonb_agg(nama order by nama), '[]'::jsonb) from (
      select distinct trim(n) as nama from (
        select jsonb_array_elements_text('["Akmal Iskandar, S.Pi","Edwar Agus, S.Pd","Zul Fikar, S.Pd","Muhadir, S.Pi","Syahrul Raja, S.Pd"]'::jsonb) as n
        union all
        select penanggung_jawab from public.transaksi
      ) a where trim(coalesce(n, '')) <> ''
    ) b) end,

  -- toko/rekanan: daftar lama + toko yang sudah dipakai di transaksi (bukan penerima upah)
  toko = case when jsonb_array_length(toko) > 0 then toko else (
    select coalesce(jsonb_agg(nama order by nama), '[]'::jsonb) from (
      select distinct trim(n) as nama from (
        select jsonb_array_elements_text('["Toko Kawan Baru","Toko Sinar Jaya","Toko Cipta Jaya"]'::jsonb) as n
        union all
        select nama_toko from public.transaksi
        where jenis = 'keluar' and coalesce(kategori, 'barang') <> 'upah'
      ) a where trim(coalesce(n, '')) <> ''
    ) b) end,

  -- pekerjaan upah (kode tetap sama agar rekap tidak berubah)
  pekerjaan = case when jsonb_array_length(pekerjaan) > 0 then pekerjaan else
    '[{"value":"nkpi","label":"Rehab Kelas NKPI"},
      {"value":"nkn","label":"Rehab Kelas NKN"},
      {"value":"perpus","label":"Rehab Perpustakaan"},
      {"value":"toilet","label":"Pembangunan Toilet Baru"}]'::jsonb end,

  updated_at = now()
where id = 1;

-- 4. Cek hasil
select nama_sekolah, tahun, kota, kepsek_nama, bendahara_nama, logo_url,
       jsonb_array_length(penanggung_jawab) as jml_penanggung_jawab,
       jsonb_array_length(toko)             as jml_toko_rekanan,
       jsonb_array_length(pekerjaan)        as jml_pekerjaan
from public.pengaturan where id = 1;
