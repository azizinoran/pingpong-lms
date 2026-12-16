-- PingPong LMS PMM — migrate 09: jantina pelajar ditetapkan pensyarah (untuk nama tanpa BIN/BINTI)
-- Jalankan SEKALI dalam Neon SQL Editor. Selamat dijalankan semula.
alter table students add column if not exists sex text;
alter table students drop constraint if exists students_sex_check;
alter table students add constraint students_sex_check check (sex in ('L', 'P'));
