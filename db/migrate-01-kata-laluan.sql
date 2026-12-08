-- Kemas kini untuk database yang SUDAH menjalankan setup.sql versi PIN.
-- Jalankan sekali dalam Neon SQL Editor. Selamat dijalankan berulang kali.
alter table students add column if not exists password_hash text;
alter table students add column if not exists registered_at timestamptz;
alter table students drop column if exists pin;
