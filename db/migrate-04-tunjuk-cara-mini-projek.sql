-- Tunjuk Cara & Mini Projek: penghantaran video pelajar + rubrik digital (CLS3A, /60).
-- Jalankan sekali dalam Neon SQL Editor. Selamat dijalankan berulang kali.
create table if not exists assessments (
  id text primary key,
  title text not null,
  instructions text not null default '',
  rubric jsonb not null,
  is_open boolean not null default true,
  due_at date
);

create table if not exists submissions (
  id uuid primary key default gen_random_uuid(),
  assessment_id text not null references assessments(id) on delete cascade,
  student_id uuid not null references students(id) on delete cascade,
  video_url text not null,
  note text not null default '',
  submitted_at timestamptz not null default now(),
  scores jsonb,
  total int,
  max_total int,
  comment text not null default '',
  graded_at timestamptz,
  unique (assessment_id, student_id)
);

insert into assessments (id, title, instructions, rubric) values
  ('tunjuk-cara', 'Tunjuk Cara', 'Rakam video anda menunjukkan teknik pingpong yang ditetapkan oleh pensyarah (cth. pegangan bet, stance, forehand dan backhand drive, servis). Muat naik video ke YouTube (pilih Unlisted) atau Google Drive (tetapkan "Sesiapa yang ada pautan boleh melihat"), kemudian tampal pautannya di bawah.', '{"cls": "CLS3A", "criteria": [{"id": "A", "title": "Teknik / Kaedah", "desc": "Boleh menunjukkan teknik/kaedah asas dalam melaksanakan aktiviti yang dipelajari", "max": 20, "levels": ["Sangat jelas, tepat dan sangat memuaskan", "Jelas dan memuaskan", "Jelas tetapi ada satu/dua teknik yang tidak tepat", "Kurang jelas dan ada banyak teknik yang tidak tepat", "Kurang jelas dan tidak memuaskan"]}, {"id": "B", "title": "Praktikal", "desc": "Boleh menunjukkan secara praktikal aktiviti yang dipelajari dengan betul", "max": 20, "levels": ["Tunjuk secara praktikal teknik yang betul dan berkemahiran tinggi", "Tunjuk secara praktikal teknik yang betul dan berkemahiran baik", "Tunjuk secara praktikal dengan menggunakan teknik yang satu/dua yang salah tetapi berkeyakinan", "Tunjuk secara praktikal dengan menggunakan teknik yang banyak salah dan tetapi berkeyakinan", "Tunjuk secara praktikal dengan menggunakan teknik yang salah dan tidak berkeyakinan"]}, {"id": "C", "title": "Kemahiran", "desc": "Mempamerkan kemahiran yang dipelajari untuk melaksanakan aktiviti", "max": 10, "levels": ["Kemahiran menggunakan teknik yang betul dan berkesan mengikut kriteria", "Kemahiran menggunakan teknik yang betul dan mengikut kriteria", "Kemahiran menggunakan teknik yang baik tetapi tidak mengikut kriteria", "Kemahiran menggunakan teknik yang banyak salah dan tidak mengikut kriteria", "Kemahiran tidak menggunakan sebarang teknik yang betul dan tidak mengikut kriteria"]}, {"id": "D", "title": "Daya Usaha", "desc": "Mempamerkan daya usaha dalam melaksanakan aktiviti", "max": 10, "levels": ["Mempamerkan daya usaha dengan cemerlang", "Mempamerkan daya usaha dengan baik", "Mempamerkan daya usaha dengan sederhana baik", "Mempamerkan daya usaha dengan kurang baik", "Tidak mempamerkan daya usaha"]}]}'::jsonb),
  ('mini-projek', 'Mini Projek', 'Hasilkan video mini projek mengikut tugasan yang diberi oleh pensyarah. Muat naik video ke YouTube (pilih Unlisted) atau Google Drive (tetapkan "Sesiapa yang ada pautan boleh melihat"), kemudian tampal pautannya di bawah.', '{"cls": "CLS3A", "criteria": [{"id": "A", "title": "Teknik / Kaedah", "desc": "Boleh menunjukkan teknik/kaedah asas dalam melaksanakan aktiviti yang dipelajari", "max": 20, "levels": ["Sangat jelas, tepat dan sangat memuaskan", "Jelas dan memuaskan", "Jelas tetapi ada satu/dua teknik yang tidak tepat", "Kurang jelas dan ada banyak teknik yang tidak tepat", "Kurang jelas dan tidak memuaskan"]}, {"id": "B", "title": "Praktikal", "desc": "Boleh menunjukkan secara praktikal aktiviti yang dipelajari dengan betul", "max": 20, "levels": ["Tunjuk secara praktikal teknik yang betul dan berkemahiran tinggi", "Tunjuk secara praktikal teknik yang betul dan berkemahiran baik", "Tunjuk secara praktikal dengan menggunakan teknik yang satu/dua yang salah tetapi berkeyakinan", "Tunjuk secara praktikal dengan menggunakan teknik yang banyak salah dan tetapi berkeyakinan", "Tunjuk secara praktikal dengan menggunakan teknik yang salah dan tidak berkeyakinan"]}, {"id": "C", "title": "Kemahiran", "desc": "Mempamerkan kemahiran yang dipelajari untuk melaksanakan aktiviti", "max": 10, "levels": ["Kemahiran menggunakan teknik yang betul dan berkesan mengikut kriteria", "Kemahiran menggunakan teknik yang betul dan mengikut kriteria", "Kemahiran menggunakan teknik yang baik tetapi tidak mengikut kriteria", "Kemahiran menggunakan teknik yang banyak salah dan tidak mengikut kriteria", "Kemahiran tidak menggunakan sebarang teknik yang betul dan tidak mengikut kriteria"]}, {"id": "D", "title": "Daya Usaha", "desc": "Mempamerkan daya usaha dalam melaksanakan aktiviti", "max": 10, "levels": ["Mempamerkan daya usaha dengan cemerlang", "Mempamerkan daya usaha dengan baik", "Mempamerkan daya usaha dengan sederhana baik", "Mempamerkan daya usaha dengan kurang baik", "Tidak mempamerkan daya usaha"]}]}'::jsonb)
on conflict (id) do nothing;
