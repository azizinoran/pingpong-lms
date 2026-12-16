-- PingPong LMS PMM — migrate 08: kategori ikut jantina (Perseorangan Lelaki/Wanita, Beregu Lelaki/Wanita, Campuran, Terbuka)
-- Perlu migrate-07 dijalankan dahulu. Jalankan SEKALI dalam Neon SQL Editor. Selamat dijalankan semula.
alter table t_events add column if not exists gender text not null default 'all';
alter table t_events drop constraint if exists t_events_gender_check;
alter table t_events add constraint t_events_gender_check check (gender in ('all', 'L', 'P'));
alter table t_events drop constraint if exists t_events_tournament_id_kind_key;
create unique index if not exists t_events_cat_uq on t_events (tournament_id, kind, gender);
-- Liga boleh 1 kumpulan (semua bertemu semua); carta kalah mati boleh 4 (separuh akhir)
alter table t_events drop constraint if exists t_events_groups_check;
alter table t_events add constraint t_events_groups_check check (groups between 1 and 16);
alter table t_events drop constraint if exists t_events_bracket_check;
alter table t_events add constraint t_events_bracket_check check (bracket in (4, 8, 16, 32, 64));
