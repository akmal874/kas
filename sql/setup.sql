-- ============================================================
--  SETUP DATABASE LENGKAP — Laporan Dana Bantuan Revitalisasi SMK
--  Untuk sekolah baru. Cara pakai: Supabase → SQL Editor → New query
--  → tempel semua → Run. Tidak ada yang perlu diubah di file ini.
--  Aman dijalankan ulang (tidak menghapus atau menimpa data).
--  Setelah selesai: login di aplikasi → menu Pengaturan untuk mengisi
--  nama sekolah, logo, penanda tangan, dan daftar pilihan.
-- ============================================================

-- 1. TABEL PENGATURAN (identitas sekolah, pagu, daftar pilihan)
create table if not exists public.pengaturan (
  id            int primary key default 1,
  nama_sekolah  text    default '',
  tahun         int     default extract(year from now())::int,
  pagu_anggaran bigint  default 0,
  updated_at    timestamptz default now(),
  constraint singleton check (id = 1)
);
alter table public.pengaturan
  add column if not exists kota             text,
  add column if not exists kepsek_nama      text,
  add column if not exists kepsek_nip       text,
  add column if not exists bendahara_nama   text,
  add column if not exists bendahara_nip    text,
  add column if not exists drive_url        text,
  add column if not exists logo_url         text,
  add column if not exists penanggung_jawab jsonb not null default '[]'::jsonb,  -- ["Nama", ...]
  add column if not exists toko             jsonb not null default '[]'::jsonb,  -- ["Toko/Rekanan", ...]
  add column if not exists pekerjaan        jsonb not null default '[]'::jsonb;  -- [{"value":"kode","label":"Nama pekerjaan"}, ...]
insert into public.pengaturan (id) values (1) on conflict do nothing;

-- 2. TABEL TRANSAKSI
create table if not exists public.transaksi (
  id                uuid primary key default gen_random_uuid(),
  tanggal           date        not null,
  uraian            text        not null,
  jenis             text        not null check (jenis in ('masuk','keluar')),
  nominal           bigint      not null check (nominal >= 0),
  pajak             text        default 'tanpa',   -- tidak dipakai lagi, dibiarkan untuk data lama
  pajak_nominal     bigint      default 0,         -- tidak dipakai lagi, dibiarkan untuk data lama
  nama_toko         text,                          -- toko/rekanan atau penerima upah
  penanggung_jawab  text        not null,
  bukti_url         text,
  keterangan        text,
  created_at        timestamptz default now()
);

-- kategori Barang / Upah / Sewa / Jasa / Pajak & kode pekerjaan upah
alter table public.transaksi
  add column if not exists kategori  text,
  add column if not exists pekerjaan text;
alter table public.transaksi drop constraint if exists transaksi_kategori_chk;
alter table public.transaksi add constraint transaksi_kategori_chk
  check (kategori is null or kategori in ('barang','upah','sewa','jasa','pajak'));

create index if not exists idx_transaksi_tanggal on public.transaksi (tanggal);

-- 3. KEAMANAN TABEL (publik hanya membaca, pengelola login boleh menulis)
alter table public.transaksi  enable row level security;
alter table public.pengaturan enable row level security;

drop policy if exists "publik_baca_transaksi"     on public.transaksi;
drop policy if exists "publik_baca_pengaturan"    on public.pengaturan;
drop policy if exists "pengelola_tulis_transaksi" on public.transaksi;
drop policy if exists "pengelola_ubah_pengaturan" on public.pengaturan;

create policy "publik_baca_transaksi"  on public.transaksi  for select using (true);
create policy "publik_baca_pengaturan" on public.pengaturan for select using (true);
create policy "pengelola_tulis_transaksi" on public.transaksi
  for all to authenticated using (true) with check (true);
create policy "pengelola_ubah_pengaturan" on public.pengaturan
  for update to authenticated using (true) with check (true);

-- Hak akses tabel (project Supabase baru tidak lagi memberikannya otomatis)
grant usage on schema public to anon, authenticated;
grant select on public.pengaturan, public.transaksi to anon, authenticated;
grant insert, update, delete on public.transaksi to authenticated;
grant update on public.pengaturan to authenticated;

-- 4. STORAGE untuk foto bukti & logo (bucket 'bukti', publik bisa melihat)
insert into storage.buckets (id, name, public)
values ('bukti', 'bukti', true)
on conflict (id) do update set public = true;

drop policy if exists "bukti_publik_baca"      on storage.objects;
drop policy if exists "bukti_pengelola_unggah" on storage.objects;
drop policy if exists "bukti_pengelola_ubah"   on storage.objects;
drop policy if exists "bukti_pengelola_hapus"  on storage.objects;

create policy "bukti_publik_baca" on storage.objects
  for select to public using (bucket_id = 'bukti');
create policy "bukti_pengelola_unggah" on storage.objects
  for insert to authenticated with check (bucket_id = 'bukti');
create policy "bukti_pengelola_ubah" on storage.objects
  for update to authenticated using (bucket_id = 'bukti') with check (bucket_id = 'bukti');
create policy "bukti_pengelola_hapus" on storage.objects
  for delete to authenticated using (bucket_id = 'bukti');
