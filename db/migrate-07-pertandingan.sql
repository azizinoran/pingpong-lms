-- PingPong LMS PMM — migrate 07: Pertandingan dalaman (pendaftaran, jemputan pasangan, undian)
-- Perlu migrate-06 dijalankan dahulu. Jalankan SEKALI dalam Neon SQL Editor. Selamat dijalankan semula.

create table if not exists tournaments (
  id uuid primary key default gen_random_uuid(),
  term_id int not null references terms(id) on delete cascade,
  name text not null,
  status text not null default 'draf' check (status in ('draf', 'daftar', 'undi', 'tamat')),
  created_at timestamptz not null default now()
);
create index if not exists tournaments_term_idx on tournaments (term_id);
-- false = setiap pelajar hanya boleh menyertai SATU kategori dalam pertandingan ini
alter table tournaments add column if not exists multi_event boolean not null default false;

-- Kategori: single = Perseorangan, double = Beregu, mixed = Campuran
create table if not exists t_events (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references tournaments(id) on delete cascade,
  kind text not null check (kind in ('single', 'double', 'mixed')),
  format text not null default 'kalah' check (format in ('liga', 'kalah')),
  groups int not null default 8 check (groups between 2 and 16),
  bracket int not null default 32 check (bracket in (8, 16, 32, 64)),
  pool text[] not null default '{}',   -- petak undian yang belum diambil
  unique (tournament_id, kind)
);

create table if not exists t_entries (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references t_events(id) on delete cascade,
  p1 uuid not null references students(id) on delete cascade,
  p2 uuid references students(id) on delete cascade,
  slot text,                      -- huruf kumpulan (liga) atau nombor petak carta (kalah mati)
  drawn_at timestamptz,
  created_at timestamptz not null default now(),
  unique (event_id, p1),
  unique (event_id, p2)
);

create table if not exists t_requests (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references t_events(id) on delete cascade,
  from_id uuid not null references students(id) on delete cascade,
  to_id uuid not null references students(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'rejected', 'cancelled')),
  created_at timestamptz not null default now(),
  responded_at timestamptz
);
create index if not exists t_requests_to_idx on t_requests (to_id, status);
create unique index if not exists t_requests_one_out on t_requests (event_id, from_id) where status = 'pending';
