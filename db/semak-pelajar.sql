-- SEMAK KENAPA KUIZ PELAJAR BELUM DIBUKA
-- Tukar 'XXXXXXXX' kepada no. matrik pelajar (huruf besar), kemudian Run dalam Neon SQL Editor.
with pel as (
  select id, nama from students where matrik = 'XXXXXXXX'
),
syarat as (
  select week, floor(sum(duration_sec) * (select watch_percent from settings where id = 1) / 100.0 / 60) as minit_perlu
  from videos group by week
)
select
  p.week                                                    as minggu,
  round(p.seconds / 60.0, 1)                                as minit_ditonton,
  sy.minit_perlu,
  v.position + 1                                            as video_no,
  left(v.title, 45)                                         as tajuk_video,
  round(coalesce((p.videos -> v.youtube_id ->> 'd')::int, v.duration_sec) / 60.0, 1) as minit_video,
  case
    when p.videos -> v.youtube_id ->> 'x' is not null then 100
    else least(100, round(100.0 * coalesce((
      select sum((r ->> 1)::int - (r ->> 0)::int + 1)
      from jsonb_array_elements(coalesce(p.videos -> v.youtube_id -> 'r', '[]'::jsonb)) r
    ), 0) / greatest(1, coalesce((p.videos -> v.youtube_id ->> 'd')::int, v.duration_sec) - 2)))
  end                                                       as peratus_ditonton,
  (select count(*) from quiz_attempts q where q.student_id = p.student_id and q.week = p.week) as cubaan_kuiz
from pel
join progress p on p.student_id = pel.id
join videos v   on v.week = p.week
join syarat sy  on sy.week = p.week
order by p.week, v.position;
