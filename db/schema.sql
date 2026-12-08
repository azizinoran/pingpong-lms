-- =========================================================
-- PingPong LMS PMM — skema PostgreSQL (Neon)
-- Jalankan dalam Neon Console → SQL Editor (sekali sahaja)
-- Hanya server Next.js (melalui DATABASE_URL) mengakses database.
-- =========================================================

create table if not exists settings (
  id int primary key default 1 check (id = 1),
  min_minutes int not null default 60,   -- tidak digunakan lagi (diganti watch_percent)
  watch_percent int not null default 90, -- % daripada jumlah masa video minggu
  coverage numeric not null default 0.8,
  sequential boolean not null default true,
  check_minutes int not null default 15,
  max_attempts int not null default 2
);
insert into settings (id) values (1) on conflict do nothing;

create table if not exists students (
  id uuid primary key default gen_random_uuid(),
  matrik text not null unique,
  nama text not null,
  kumpulan text not null default '',
  password_hash text,              -- null = belum daftar
  registered_at timestamptz,
  failed_attempts int not null default 0,
  locked_until timestamptz,
  last_login timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists weeks (
  n int primary key check (n between 1 and 14),
  title text not null,
  summary text not null default '',
  quiz_count int not null default 10,
  quiz_minutes int not null default 10,
  quiz_from int[] not null,
  opens_at date
);

create table if not exists videos (
  id uuid primary key default gen_random_uuid(),
  week int not null references weeks(n) on delete cascade,
  position int not null default 0,
  youtube_id text not null,
  title text not null,
  channel text not null default '',
  duration_sec int not null default 0
);
create index if not exists videos_week_idx on videos(week, position);

create table if not exists questions (
  id uuid primary key default gen_random_uuid(),
  week int not null references weeks(n) on delete cascade,
  text text not null,
  options text[] not null check (array_length(options, 1) between 2 and 6),
  correct int not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists questions_week_idx on questions(week);

create table if not exists progress (
  student_id uuid not null references students(id) on delete cascade,
  week int not null references weeks(n) on delete cascade,
  seconds int not null default 0,
  videos jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (student_id, week)
);

create table if not exists quiz_sessions (
  student_id uuid not null references students(id) on delete cascade,
  week int not null references weeks(n) on delete cascade,
  started_at timestamptz not null default now(),
  items jsonb not null,
  primary key (student_id, week)
);

create table if not exists quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references students(id) on delete cascade,
  week int not null references weeks(n) on delete cascade,
  score int not null,
  total int not null,
  pct int not null,
  answers jsonb not null default '[]'::jsonb,
  duration_sec int not null default 0,
  submitted_at timestamptz not null default now(),
  attempt_no int not null default 1,
  unique (student_id, week, attempt_no)
);
