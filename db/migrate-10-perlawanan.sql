-- PingPong LMS PMM — migrate 10: pengurusan perlawanan (meja, giliran, umpire, skor)
-- Perlu migrate-07 hingga 09 dijalankan dahulu. Jalankan SEKALI dalam Neon SQL Editor. Selamat dijalankan semula.

alter table tournaments drop constraint if exists tournaments_status_check;
alter table tournaments add constraint tournaments_status_check check (status in ('draf', 'daftar', 'undi', 'main', 'tamat'));
alter table tournaments add column if not exists tables int not null default 3;
alter table tournaments add column if not exists match_minutes int not null default 15;

create table if not exists t_matches (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references t_events(id) on delete cascade,
  round int not null,                 -- liga: pusingan round-robin; kalah mati: 1 = pusingan pertama
  num int not null,                   -- nombor perlawanan dalam pusingan (kalah mati) / dalam kumpulan (liga)
  grp text,                           -- huruf kumpulan (liga)
  e1 uuid references t_entries(id) on delete set null,
  e2 uuid references t_entries(id) on delete set null,
  status text not null default 'tunggu' check (status in ('tunggu', 'sedia', 'main', 'selesai', 'bye', 'kosong')),
  table_no int,
  umpire uuid references students(id) on delete set null,
  declined uuid[] not null default '{}',
  sets jsonb,                         -- [[11,7],[9,11],[11,5]] dari sudut e1
  winner uuid references t_entries(id) on delete set null,
  walkover boolean not null default false,
  seq int not null default 0,
  called_at timestamptz,
  finished_at timestamptz,
  scored_by text
);
create unique index if not exists t_matches_uq on t_matches (event_id, round, num, coalesce(grp, ''));
create index if not exists t_matches_status_idx on t_matches (status);
