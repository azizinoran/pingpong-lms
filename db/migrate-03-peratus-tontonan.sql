-- Syarat masa tonton = peratus daripada jumlah masa video setiap minggu (lalai 90%).
-- Jalankan sekali dalam Neon SQL Editor. Selamat dijalankan berulang kali.
alter table settings add column if not exists watch_percent int not null default 90;
