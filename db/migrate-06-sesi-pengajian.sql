-- PingPong LMS PMM — migrate 06: Sesi Pengajian (data & kandungan ikut sesi)
-- Jalankan SEKALI dalam Neon SQL Editor. Semua data sedia ada menjadi "Sesi 2 2026/2027" (sesi aktif).
-- Selamat dijalankan semula.

create table if not exists terms (
  id serial primary key,
  name text not null unique,
  is_active boolean not null default false,
  locked boolean not null default false,
  created_at timestamptz not null default now()
);
create unique index if not exists terms_one_active on terms (is_active) where is_active;
insert into terms (name, is_active) select 'Sesi 2 2026/2027', true where not exists (select 1 from terms);

-- Tetapan: satu baris bagi setiap sesi
alter table settings add column if not exists term_id int references terms(id) on delete cascade;
update settings set term_id = (select id from terms order by id limit 1) where term_id is null;
alter table settings alter column term_id set not null;
alter table settings drop constraint if exists settings_pkey;
alter table settings drop constraint if exists settings_id_check;
create unique index if not exists settings_term_uq on settings (term_id);

-- Pelajar: no. matrik unik dalam sesi yang sama
alter table students add column if not exists term_id int references terms(id) on delete cascade;
update students set term_id = (select id from terms order by id limit 1) where term_id is null;
alter table students alter column term_id set not null;
alter table students drop constraint if exists students_matrik_key;
create unique index if not exists students_term_matrik_uq on students (term_id, matrik);
create index if not exists students_term_idx on students (term_id);

-- Minggu, video & soalan: kandungan ikut sesi
do $$ declare r record; begin
  for r in select conrelid::regclass as t, conname from pg_constraint where contype = 'f' and confrelid = 'weeks'::regclass loop
    execute format('alter table %s drop constraint %I', r.t, r.conname);
  end loop;
end $$;
alter table weeks add column if not exists term_id int references terms(id) on delete cascade;
update weeks set term_id = (select id from terms order by id limit 1) where term_id is null;
alter table weeks alter column term_id set not null;
alter table weeks drop constraint if exists weeks_pkey;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'weeks_term_pk') then
    alter table weeks add constraint weeks_term_pk primary key (term_id, n);
  end if;
end $$;

alter table videos add column if not exists term_id int;
update videos set term_id = (select id from terms order by id limit 1) where term_id is null;
alter table videos alter column term_id set not null;
alter table videos add constraint videos_week_term_fk foreign key (term_id, week) references weeks (term_id, n) on delete cascade;
drop index if exists videos_week_idx;
create index if not exists videos_term_week_idx on videos (term_id, week, position);

alter table questions add column if not exists term_id int;
update questions set term_id = (select id from terms order by id limit 1) where term_id is null;
alter table questions alter column term_id set not null;
alter table questions add constraint questions_week_term_fk foreign key (term_id, week) references weeks (term_id, n) on delete cascade;
drop index if exists questions_week_idx;
create index if not exists questions_term_week_idx on questions (term_id, week);

-- Tunjuk Cara & Mini Projek: tetapan & rubrik ikut sesi
do $$ declare r record; begin
  for r in select conrelid::regclass as t, conname from pg_constraint where contype = 'f' and confrelid = 'assessments'::regclass loop
    execute format('alter table %s drop constraint %I', r.t, r.conname);
  end loop;
end $$;
alter table assessments add column if not exists term_id int references terms(id) on delete cascade;
update assessments set term_id = (select id from terms order by id limit 1) where term_id is null;
alter table assessments alter column term_id set not null;
alter table assessments drop constraint if exists assessments_pkey;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'assessments_term_pk') then
    alter table assessments add constraint assessments_term_pk primary key (term_id, id);
  end if;
end $$;
