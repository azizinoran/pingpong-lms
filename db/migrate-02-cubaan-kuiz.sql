-- Benarkan lebih daripada satu cubaan kuiz (markah tertinggi dikira).
-- Jalankan sekali dalam Neon SQL Editor. Selamat dijalankan berulang kali.
alter table settings add column if not exists max_attempts int not null default 2;
alter table quiz_attempts add column if not exists attempt_no int not null default 1;
alter table quiz_attempts drop constraint if exists quiz_attempts_student_id_week_key;
create unique index if not exists quiz_attempts_try_idx on quiz_attempts (student_id, week, attempt_no);
