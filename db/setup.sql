-- PingPong LMS PMM — SETUP LENGKAP (skema + kandungan awal)
-- Tampal SEMUA kandungan fail ini dalam Neon SQL Editor dan tekan Run sekali sahaja.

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

-- Kandungan awal: 14 minggu, 81 video, 120 soalan
-- Jalankan SELEPAS schema.sql (Neon Console → SQL Editor)

insert into weeks (n,title,summary,quiz_count,quiz_minutes,quiz_from) values
(1,'Pengenalan Pingpong','Sejarah ringkas, peralatan (bet, bola, meja, jaring) dan pukulan asas.',10,10,array[1]),
(2,'Peraturan & Sistem Permainan','Sistem mata 11, giliran servis, let, perseorangan dan beregu.',10,10,array[2]),
(3,'Cara Pegang Bet','Shakehand vs penhold, kelebihan, kelemahan dan kesilapan biasa.',10,10,array[3]),
(4,'Stance & Kedudukan Asas','Posisi sedia, jarak dari meja dan imbangan badan.',10,10,array[4]),
(5,'Footwork Asas','Langkah sisi, langkah silang dan kembali ke posisi asal.',10,10,array[5]),
(6,'Forehand Drive','Ayunan, titik sentuhan, putaran pinggang dan follow-through.',10,10,array[6]),
(7,'Backhand Drive','Teknik backhand dan gabungan forehand–backhand.',10,10,array[7]),
(8,'Ulangkaji + Kuiz Pertengahan','Rumusan minggu 1–7. Kuiz 20 soalan daripada semua topik awal.',20,20,array[1,2,3,4,5,6,7]),
(9,'Servis Asas','Peraturan servis sah, servis pendek dan panjang.',10,10,array[9]),
(10,'Servis Berputar (Spin)','Topspin, backspin, sidespin dan cara membaca putaran lawan.',10,10,array[10]),
(11,'Push & Chop','Pukulan bertahan dan kawalan bola rendah.',10,10,array[11]),
(12,'Loop & Smash','Topspin loop dan smash bola tinggi.',10,10,array[12]),
(13,'Beregu & Taktik','Giliran pukulan beregu, strategi servis–terima dan taktik asas.',10,10,array[13]),
(14,'Ulangkaji Akhir + Kuiz Akhir','Rumusan keseluruhan, sejarah 100 tahun ITTF dan semangat kesukanan. Kuiz 30 soalan.',30,30,array[1,2,3,4,5,6,7,9,10,11,12,13])
on conflict (n) do nothing;

insert into videos (week,position,youtube_id,title,channel,duration_sec) values
(1,0,'E-0zDMg5JgQ','The Fascinating History of Table Tennis','Table Tennis Central',530),
(1,1,'k-MzcgTA-Mw','A beginner''s guide to table tennis (key shots)','Tom Lodziak',688),
(1,2,'pYN-fOYFYYo','The Ultimate Table Tennis Equipment Guide','Andreas Levenko',714),
(1,3,'dP3VXYvpcNs','Mistakes when choosing first table tennis rackets','PingSunday',385),
(1,4,'Fgc5MT4Jco0','3 biggest mistakes players make when buying a table tennis bat','Tom Lodziak',482),
(2,0,'9ZoEMXyP9Lc','Basic Rules of Table Tennis – A Beginner’s Guide','PingSkills',518),
(2,1,'SPO57-MouV8','Ping Pong Rules | Table Tennis Rules','The School Of Sports',832),
(2,2,'lwOwIBWkxl4','Rules of Table Tennis: How to Play','Mr.Animate',189),
(2,3,'s9ELscafqVs','Table Tennis Service Rules You NEED to Know!','PingSkills',331),
(2,4,'0ro1_9XRCvk','Table Tennis Rules for Doubles: How to Score and Rotate','RacketSports',251),
(2,5,'ZWgX_k4Z1NQ','Doubles Serving Rules','PingSkills',93),
(3,0,'XqChkbRIp2Y','How to Hold a Table Tennis Bat: Shakehand or Penhold','PingSkills',210),
(3,1,'zt9emvSlceE','How to Hold the Racket Like a Pro – Grip Tutorial','Learn Table Tennis',366),
(3,2,'I3jYjIcCIag','3 Ways to Hold a Table Tennis Racket (Full Grip Guide)','Andreas Levenko',690),
(3,3,'Cf-EPAWd_zQ','How to Perfect Your Shakehand Grip','GlobalTTStudio',721),
(3,4,'Abk-bK3bnkw','4 Basic Penhold Grip','MLFM Table Tennis',536),
(3,5,'_Zq-OHCNx7o','How To Hold a Table Tennis Bat','PingSkills',243),
(4,0,'j0N1ohnL498','The Correct Table Tennis Stance Every Beginner Should Learn','PingSkills',171),
(4,1,'GA25nMSPFx0','Basic Stance in Table Tennis','PingSkills',136),
(4,2,'R-aXdtGSSBE','Ready Position In Table Tennis','Prospin95 Table Tennis',230),
(4,3,'spoumRQdZHc','Fix Your Stance in 10 Minutes','GlobalTTStudio',700),
(4,4,'yqPytmDA1kQ','Two world champions demonstrate the receiving stance and footwork','Table tennis teaching channel',540),
(4,5,'fCRyWA8-7Jo','Stop Coming Back to the Ready Position! Do This Instead','PingSkills',147),
(5,0,'f3QwxKWHKbU','Table tennis footwork for beginners','Tom Lodziak',397),
(5,1,'M0v5SvlD1oQ','Basic Footwork in Table Tennis','PingSkills',243),
(5,2,'tYEplzfvD5Q','Training 101: Table Tennis Stance and Footwork','PingSkills',556),
(5,3,'gYe7jaiZ9_0','3 Key Tips to Improve Your Footwork','Learn Table Tennis',195),
(5,4,'TLXGDLGzZt8','The 3 Essential Footwork Patterns','GlobalTTStudio',900),
(5,5,'lUTLexlAmSU','Side to Side Footwork from basic to advanced','TI LONG',509),
(5,6,'Y0blg9GWGis','5-Min Table Tennis Footwork Workout (Shadow Training)','ElevateYourPing',311),
(6,0,'GxAqmTLZLh0','Table Tennis Forehand Lesson: Master the Basics','PingSkills',231),
(6,1,'h-Qqe0Ty9KI','How to play a forehand drive in table tennis','Tom Lodziak',482),
(6,2,'Abe_FicwtAE','How to play table tennis – Forehand Drive','World Table Tennis',179),
(6,3,'ZW9bduR7FXk','A Beginner''s Guide to the Flawless Forehand Drive','GlobalTTStudio',900),
(6,4,'Lk_KTusbjDk','The most important technique – forehand drive','Table tennis teaching channel',466),
(6,5,'PsZfazXZXEA','Fix the 4 Biggest Mistakes in Your Forehand Drive','GlobalTTStudio',844),
(7,0,'W_ZfwwhGsl8','Table Tennis Backhand Lesson: Master the Basics','PingSkills',185),
(7,1,'CoDTUlBznFo','How To Play Table Tennis – Backhand Drive','World Table Tennis',176),
(7,2,'cgdeQllLahE','How to play a backhand drive in table tennis','Tom Lodziak',502),
(7,3,'xnMf8J6UFZs','Learning Forehand Drive & Backhand Drive','MLFM Table Tennis',459),
(7,4,'a31xjYk_WPQ','Master Backhand Drive – Building a Solid Backhand','TT FULL SPIN',568),
(7,5,'ATd38ewLMqs','How to Correct Your Backhand Drive Form','GlobalTTStudio',587),
(7,6,'bo0YJYzEJl4','Basic Backhand Drive','Table Tennis Review',343),
(8,0,'k-MzcgTA-Mw','A beginner''s guide to table tennis (key shots)','Tom Lodziak',688),
(8,1,'yrFQCOcTlFY','10 Tips To Become A Better Table Tennis Player Quickly','TableTennisDaily',682),
(8,2,'8ODwCuLXt5c','10 Table Tennis Tips to Become a Better Player','PingSkills',514),
(8,3,'5gyAPALQs7w','What is the most effective way of winning points?','Tom Lodziak',455),
(9,0,'B5HVrxujvdc','How to do a Legal Serve? – All Service Rules','Learn Table Tennis',158),
(9,1,'oL5BQuBuMHY','4 simple serves for beginner players','Tom Lodziak',580),
(9,2,'5rgEAfbz-5A','The BEST Backspin Serve Tutorial','Nick Rudd TT',197),
(9,3,'WqCJMuUoaPc','How to do top quality BACKHAND serves','Tom Lodziak',453),
(9,4,'TEi6HWYSkPY','How to Do a Pendulum Backspin Serve','ElevateYourPing',202),
(9,5,'bQTenTT3bz0','How to serve a backspin ball that bounces back','TT SpinMaster',541),
(9,6,'NNUmKbtbgTY','5 Table Tennis Serve Strategies to Win More Points','PingSkills',204),
(10,0,'eMUPrs3vvpI','How to Serve Topspin, Backspin and Sidespin','PingSkills',823),
(10,1,'RLqMeXUYlmk','How to Return ANY Serve – A Complete Guide','Ping To Pong',508),
(10,2,'Gd_NwMPeTJk','The Inch Power Serve: Maximum Sidespin','GlobalTTStudio',641),
(10,3,'ndvqyOfxspA','3 KILLER Serves for ALL Players','Nick Rudd TT',365),
(10,4,'D2hk2kkCdfI','Never Fear Backspin Again','GlobalTTStudio',794),
(11,0,'x6wQmAoTA_o','Forehand Push','PingSkills',191),
(11,1,'djC3oPr8B7s','How to Play the Perfect Push in Table Tennis','PingSkills',196),
(11,2,'aVC4iRFzCO8','Power of the push','Tom Lodziak',385),
(11,3,'Bx42fxo5NoE','3 Tips for a Better Short Push','PingSkills',471),
(11,4,'IfvkGn1vgvg','Forehand and backhand push (Zhang Jike)','Table tennis teaching channel',279),
(11,5,'g4n0YXKt8FU','Forehand Chop: Defend with Backspin','PingSkills',193),
(11,6,'XsPcnT1jq6Q','How to "Chop & Push" – Defensive Technique','Dublin Table Tennis Club',604),
(11,7,'gSSlb_5aEvk','How to do wicked chops','Tom Lodziak',386),
(12,0,'XcS7ol2GP10','Super reliable forehand loop technique','Tom Lodziak',388),
(12,1,'fYIUoU-FhkI','Forehand topspin – beginner to advanced in 5 stages','Tom Lodziak',610),
(12,2,'o_Mok51bfkA','Forehand Loop Is a MUST… Let’s Learn It Now','PingPongPowerhouse',195),
(12,3,'I99BjizeWeE','Forehand Loop for Beginners – Basic Technique & Feel','TT SpinMaster',668),
(12,4,'1ErhXTIplXE','Unbeatable Forehand: Loop, Drive, Smash Tutorial','Nick Rudd TT',676),
(12,5,'3EtitCzSYqY','Master the Modern Forehand Topspin Loop','GlobalTTStudio',1080),
(13,0,'TAD-X3SLuRM','Table Tennis Doubles: Essential Rules & Winning Strategies','PingSkills',774),
(13,1,'CaUz3b1mRkQ','10 BEST TACTICS to win points in table tennis','Tom Lodziak',928),
(13,2,'Yxnj6qMaW1k','5 Most Effective Strategies To Win At Table Tennis','TableTennisDaily',665),
(13,3,'x2WTsgm_UGw','5 Easy Tactics to Outplay Your Opponent','Rational Table Tennis Analysis',377),
(13,4,'ccJGzqTlEGI','How to win points against MUCH STRONGER players','Tom Lodziak',564),
(14,0,'GZCYLy8NRnY','Who is the TT GOAT? | 100 Years of Table Tennis','ITTFWorld',2483),
(14,1,'64aC8auRVbc','Easiest way to win a point in table tennis','Tom Lodziak',419),
(14,2,'v3SnxtxGHWY','How These 10 Players Changed Table Tennis Forever','Beyond The Podium',428);

insert into questions (week,text,options,correct) values
(1,'Berapakah diameter bola pingpong rasmi?',array['40 mm','38 mm','44 mm','50 mm'],0),
(1,'Berapakah anggaran berat bola pingpong rasmi?',array['2.7 gram','1.5 gram','5 gram','10 gram'],0),
(1,'Apakah saiz meja pingpong rasmi?',array['2.74 m × 1.525 m','3.00 m × 1.50 m','2.50 m × 1.20 m','2.74 m × 1.83 m'],0),
(1,'Berapakah ketinggian permukaan meja dari lantai?',array['76 cm','70 cm','90 cm','60 cm'],0),
(1,'Berapakah ketinggian jaring pingpong?',array['15.25 cm','10 cm','20 cm','12.5 cm'],0),
(1,'Pingpong bermula sebagai permainan rekreasi di negara mana?',array['England','China','Jepun','Jerman'],0),
(1,'Pingpong mula dipertandingkan di Sukan Olimpik pada tahun?',array['1988','1972','1996','2000'],0),
(1,'Apakah nama badan induk pingpong peringkat antarabangsa?',array['ITTF','FIFA','BWF','FIBA'],0),
(1,'Jenis getah bet yang paling sesuai untuk pemula ialah?',array['Getah terbalik (inverted) permukaan licin','Getah pimpel panjang','Bet tanpa getah','Getah keras tanpa span'],0),
(1,'Mengikut peraturan, warna getah pada dua belah bet mestilah?',array['Satu belah hitam, satu belah warna terang yang berbeza','Kedua-dua belah warna sama','Bebas mengikut citarasa','Kedua-dua belah putih'],0),
(2,'Satu set (game) dimenangi oleh pemain yang terlebih dahulu mencapai?',array['11 mata','15 mata','21 mata','10 mata'],0),
(2,'Jika mata 10-10 (deuce), bagaimana set dimenangi?',array['Pemain perlu mendahului 2 mata','Pemain pertama mencapai 12 mata','Pemain mendahului 1 mata','Pemain pertama mencapai 15 mata'],0),
(2,'Dalam keadaan biasa, giliran servis bertukar setiap?',array['2 mata','1 mata','5 mata','Setiap set sahaja'],0),
(2,'Selepas mata 10-10, giliran servis bertukar setiap?',array['1 mata','2 mata','5 mata','Tidak bertukar lagi'],0),
(2,'Apakah maksud "let"?',array['Rali diulang tanpa mata diberi','Mata kepada penerima','Mata kepada pemain servis','Pemain diberi amaran'],0),
(2,'Servis menyentuh jaring kemudian jatuh betul di gelanggang lawan. Keputusannya?',array['Let, servis diulang','Mata kepada lawan','Mata kepada pemain servis','Servis salah dan pemain hilang giliran'],0),
(2,'Dalam permainan beregu, servis mesti dibuat?',array['Secara pepenjuru dari petak kanan ke petak kanan lawan','Lurus ke petak bertentangan','Ke mana-mana bahagian meja','Dari petak kiri ke petak kiri lawan'],0),
(2,'Dalam beregu, bagaimana pemain memukul bola semasa rali?',array['Bergilir-gilir antara pasangan','Sesiapa yang paling dekat','Pemain yang sama boleh pukul dua kali','Ketua pasukan sahaja'],0),
(2,'Perlawanan pingpong biasanya dimainkan secara?',array['Terbaik daripada 3, 5 atau 7 set','Satu set sahaja','Terbaik daripada 2 set','10 set tetap'],0),
(2,'Pemain menyentuh permukaan meja dengan tangan bebas semasa rali. Keputusannya?',array['Pemain itu hilang mata','Dibenarkan','Let','Amaran sahaja'],0),
(3,'Genggaman bet yang paling popular di dunia ialah?',array['Shakehand','Penhold','Seemiller','Genggaman dua tangan'],0),
(3,'Kenapa genggaman penhold dinamakan sedemikian?',array['Cara memegangnya seperti memegang pen','Ia dicipta oleh pemain bernama Pen','Ia digunakan dengan dua tangan','Ia hanya digunakan di Jepun'],0),
(3,'Dalam genggaman shakehand, jari telunjuk diletakkan?',array['Di muka belakang bet, sepanjang tepi bawah','Melilit pemegang','Di tengah muka forehand','Di hujung atas bet'],0),
(3,'Apakah kelebihan utama genggaman shakehand?',array['Seimbang untuk pukulan forehand dan backhand','Hanya forehand yang kuat','Tidak perlu backhand langsung','Sesuai untuk bertahan sahaja'],0),
(3,'Apakah kelebihan genggaman penhold?',array['Pergelangan lebih bebas, baik untuk servis dan bola pendek','Backhand jadi lebih mudah','Lebih kuat bertahan jauh dari meja','Tiada sebarang kelebihan'],0),
(3,'Kesilapan genggaman yang paling biasa dalam kalangan pemula ialah?',array['Menggenggam terlalu ketat sehingga pergelangan kaku','Menggenggam dengan santai','Bet berada dalam kedudukan neutral','Jari telunjuk di belakang bet'],0),
(3,'Dalam genggaman shakehand, ibu jari diletakkan?',array['Di muka forehand, berhampiran pemegang','Di muka belakang bet','Melilit hujung pemegang','Di hujung atas bet'],0),
(3,'Apakah kelemahan utama genggaman penhold tradisional?',array['Pukulan backhand lebih sukar','Forehand menjadi lemah','Tidak boleh membuat servis','Tiada kelemahan'],0),
(3,'Adakah peraturan ITTF menetapkan cara menggenggam bet?',array['Tidak, pemain bebas memilih','Ya, wajib shakehand','Ya, wajib penhold','Bergantung pada kategori umur'],0),
(3,'Genggaman "neutral" bermaksud?',array['Bet tidak condong ke arah forehand atau backhand','Bet dipegang dengan dua jari','Bet dipegang di hujung atas','Bet ditukar tangan setiap pukulan'],0),
(4,'Dalam posisi sedia, jarak antara kaki sepatutnya?',array['Lebih lebar sedikit daripada bahu','Rapat antara satu sama lain','Berdiri atas satu kaki','Sangat lebar seperti split'],0),
(4,'Dalam posisi sedia, lutut sepatutnya?',array['Dibengkokkan sedikit','Lurus dan kaku','Dibengkokkan sepenuhnya','Satu lutut di lantai'],0),
(4,'Berat badan semasa posisi sedia diletakkan pada?',array['Bahagian hadapan tapak kaki','Tumit','Satu kaki sahaja','Bahagian luar tapak kaki'],0),
(4,'Bagaimana kedudukan badan atas semasa posisi sedia?',array['Condong sedikit ke hadapan','Tegak lurus','Condong ke belakang','Membongkok sepenuhnya'],0),
(4,'Jarak yang sesuai dari meja untuk pemula ialah?',array['Kira-kira satu panjang lengan','Rapat sehingga menyentuh meja','Kira-kira 3 meter','Kira-kira 5 meter'],0),
(4,'Pemain tangan kanan biasanya bersedia dengan berdiri?',array['Sedikit ke sebelah backhand (kiri) meja','Tepat di tengah garisan meja','Jauh di sebelah kanan meja','Di sisi tepi meja'],0),
(4,'Di manakah kedudukan bet semasa posisi sedia?',array['Di hadapan badan dalam kedudukan neutral','Di belakang badan','Di bawah paras meja','Di atas kepala'],0),
(4,'Kenapa lutut perlu dibengkokkan semasa bersedia?',array['Supaya cepat bergerak dan seimbang','Supaya kelihatan profesional','Supaya tidak penat','Kerana diwajibkan peraturan'],0),
(4,'Bagi pemain tangan kanan, kaki kanan biasanya berada?',array['Sedikit ke belakang berbanding kaki kiri','Jauh ke hadapan','Rapat dengan kaki kiri','Diangkat dari lantai'],0),
(4,'Siku tangan pemukul semasa posisi sedia biasanya?',array['Bengkok kira-kira 90 darjah','Lurus sepenuhnya','Dirapatkan ke dada','Diangkat ke atas kepala'],0),
(5,'Langkah yang paling kerap digunakan dalam pingpong ialah?',array['Langkah sisi (side step)','Lompat tinggi','Langkah silang sahaja','Lari ke belakang'],0),
(5,'Semasa langkah sisi, kaki sepatutnya?',array['Tidak bersilang','Bersilang setiap langkah','Bergerak satu kaki sahaja','Dirapatkan sepenuhnya'],0),
(5,'Langkah silang (cross step) sesuai digunakan untuk?',array['Mengejar bola yang sangat jauh ke sisi','Bola pendek dekat jaring','Membuat servis','Berehat antara rali'],0),
(5,'Prinsip "kaki dahulu, baru pukul" bermaksud?',array['Bergerak ke posisi yang betul sebelum memukul','Menendang bola dahulu','Memukul sambil berdiri diam','Menggerakkan kaki selepas pukulan'],0),
(5,'Selepas membuat pukulan, pemain sepatutnya?',array['Kembali ke posisi seimbang dan bersedia','Berdiri tegak dan berehat','Berundur jauh dari meja','Berhenti dan melihat bola'],0),
(5,'Kesilapan "menjangkau dengan tangan" berlaku apabila pemain?',array['Tidak menggerakkan kaki dan hanya meregang lengan','Bergerak terlalu awal','Menggunakan langkah sisi','Berdiri terlalu jauh'],0),
(5,'Untuk bola pendek dekat jaring, pemain tangan kanan biasanya?',array['Melangkah ke hadapan dengan kaki kanan','Melangkah ke belakang dengan kaki kiri','Melompat dengan dua kaki','Kekal di tempat'],0),
(5,'Semasa bergerak, pusat graviti sepatutnya?',array['Rendah dan stabil','Tinggi dan tegak','Berubah-ubah sesuka hati','Di atas kepala'],0),
(5,'Apakah maksud latihan bayang (shadow practice)?',array['Mengulang pergerakan pukulan dan kaki tanpa bola','Bermain dalam bilik gelap','Menonton bayang pemain lain','Bermain dengan bola hitam'],0),
(5,'Footwork yang baik membantu pemain untuk?',array['Sampai ke bola lebih awal dan memukul dengan seimbang','Membuat servis lebih tinggi','Mengelak daripada memukul','Menukar bet dengan cepat'],0),
(6,'Forehand drive ialah pukulan?',array['Serangan asas dengan topspin ringan','Bertahan dengan backspin','Jenis servis','Pukulan lob tinggi'],0),
(6,'Bagi pemain tangan kanan, kaki mana sedikit ke belakang semasa forehand drive?',array['Kaki kanan','Kaki kiri','Kedua-dua kaki sejajar','Tiada kaki di belakang'],0),
(6,'Apakah fungsi putaran pinggang semasa forehand drive?',array['Menjana kuasa pukulan','Mengelak bola','Menukar genggaman','Mengurangkan kelajuan bola'],0),
(6,'Titik sentuhan yang sesuai untuk forehand drive pemula ialah?',array['Di hadapan badan, sekitar kemuncak lantunan','Di belakang badan','Di bawah paras meja','Selepas bola jatuh ke lantai'],0),
(6,'Sudut bet semasa forehand drive ialah?',array['Tertutup sedikit (condong ke hadapan)','Terbuka sepenuhnya ke atas','Menegak terbalik','Mendatar seperti dulang'],0),
(6,'Pukulan forehand drive yang lengkap biasanya berakhir dengan bet?',array['Berhampiran dahi, seperti tabik hormat','Di belakang badan','Menghala ke lantai','Di paras pinggang'],0),
(6,'Kesilapan "siku terbang" bermaksud?',array['Siku diangkat tinggi dan jauh dari badan','Siku dirapatkan ke badan','Siku dibengkokkan 90 darjah','Siku tidak bergerak langsung'],0),
(6,'Gerakan forehand drive yang betul datang daripada?',array['Gabungan kaki, pinggang dan lengan','Pergelangan tangan sahaja','Jari sahaja','Bahu sahaja tanpa badan'],0),
(6,'Bagi pemain tangan kanan, berat badan semasa forehand drive berpindah dari?',array['Kaki kanan ke kaki kiri','Kaki kiri ke kaki kanan','Tumit ke tumit','Tidak berpindah langsung'],0),
(6,'Pusat graviti yang terlalu tinggi semasa forehand akan menyebabkan?',array['Hilang keseimbangan dan kawalan','Pukulan lebih kuat','Bola lebih berputar','Tiada kesan'],0),
(7,'Backhand drive dimainkan di kawasan?',array['Hadapan badan','Sisi kanan badan','Belakang badan','Atas kepala'],0),
(7,'Posisi kaki untuk backhand drive asas ialah?',array['Menghadap meja dengan kaki hampir selari','Berdiri menyisi meja','Berdiri atas satu kaki','Kaki dirapatkan'],0),
(7,'Pukulan backhand drive bermula dengan bet berhampiran?',array['Perut / tengah badan','Bahu kanan','Lutut','Atas kepala'],0),
(7,'Pergerakan utama backhand drive datang daripada?',array['Lengan bawah dengan siku sebagai paksi','Putaran badan penuh','Lompatan kaki','Bahu sahaja'],0),
(7,'Kesilapan biasa semasa backhand drive ialah?',array['Siku bergerak terlalu banyak','Siku dijadikan paksi','Bet bermula di hadapan perut','Menghadap meja'],0),
(7,'Bagaimana penamat (follow-through) backhand drive?',array['Bet ke hadapan dan sedikit ke atas, menghala sasaran','Bet ke belakang badan','Bet ke lantai','Bet berhenti serta-merta'],0),
(7,'Kenapa backhand penting untuk pemain?',array['Banyak bola datang ke kawasan tengah dan kiri badan','Ia hanya digunakan untuk servis','Ia wajib dalam peraturan','Ia tidak penting'],0),
(7,'Sudut bet semasa backhand drive ialah?',array['Tertutup sedikit','Terbuka sepenuhnya','Menegak ke sisi','Mendatar ke siling'],0),
(7,'Untuk menggabungkan forehand dan backhand, pemain perlu?',array['Kembali ke posisi neutral antara pukulan','Kekal dalam posisi forehand','Menukar tangan','Berdiri jauh dari meja'],0),
(7,'Titik sentuhan untuk backhand drive ialah?',array['Di hadapan badan, sekitar kemuncak lantunan','Di sisi kanan badan','Di belakang badan','Selepas bola jatuh dari meja'],0),
(9,'Semasa servis, bola mesti dilambung sekurang-kurangnya?',array['16 cm','5 cm','30 cm','1 meter'],0),
(9,'Sebelum servis, bola mesti diletakkan?',array['Di atas tapak tangan yang terbuka dan rata','Di celah jari','Di atas bet','Digenggam dalam tangan'],0),
(9,'Semasa servis, bola mesti berada?',array['Di atas paras meja dan di belakang garisan hujung','Di bawah paras meja','Di atas meja di tengah gelanggang','Di sisi jaring'],0),
(9,'Dalam servis perseorangan, bola mesti?',array['Melantun sekali di gelanggang sendiri, kemudian sekali di gelanggang lawan','Terus ke gelanggang lawan tanpa lantunan','Melantun dua kali di gelanggang sendiri','Melantun di lantai dahulu'],0),
(9,'Apakah peraturan tentang menyembunyikan bola semasa servis?',array['Bola tidak boleh disembunyikan daripada penerima','Boleh disembunyikan dengan badan','Boleh disembunyikan dengan lengan bebas','Tiada peraturan berkaitan'],0),
(9,'Servis backspin dihasilkan dengan menggosok bahagian?',array['Bawah bola','Atas bola','Sisi bola','Tengah bola secara rata'],0),
(9,'Servis topspin dihasilkan dengan menggosok bahagian?',array['Atas / belakang atas bola','Bawah bola','Sisi bola sahaja','Tidak menggosok bola'],0),
(9,'Servis sidespin dihasilkan dengan menggosok bahagian?',array['Sisi bola','Bawah bola','Atas bola','Tengah bola secara rata'],0),
(9,'Apakah tujuan utama servis pendek?',array['Menyukarkan lawan untuk menyerang','Memberi bola mudah kepada lawan','Menjimatkan tenaga','Melambatkan permainan'],0),
(9,'Bagaimana bola sepatutnya dilambung semasa servis?',array['Hampir menegak tanpa putaran','Menyerong ke arah lawan','Dengan putaran dari jari','Dilontar terus ke bet lawan'],0),
(10,'Bola topspin apabila melantun akan?',array['Menjunam dan melantun ke hadapan dengan laju','Berhenti di tempat','Melantun kembali ke jaring','Tidak melantun'],0),
(10,'Jika bola backspin dipukul dengan bet rata, bola cenderung?',array['Jatuh ke bawah atau ke jaring','Terbang tinggi keluar meja','Melencong ke kiri','Tiada kesan'],0),
(10,'Untuk membalas bola backspin, sudut bet perlu?',array['Dibuka sedikit','Ditutup rapat','Menegak ke sisi','Dipusing terbalik'],0),
(10,'Untuk membalas bola topspin, sudut bet perlu?',array['Ditutup sedikit','Dibuka sepenuhnya','Mendatar ke siling','Tidak penting'],0),
(10,'Sidespin akan menyebabkan bola?',array['Melencong ke kiri atau kanan','Melantun lebih tinggi sahaja','Berhenti selepas lantunan','Bergerak lebih perlahan sahaja'],0),
(10,'Cara terbaik untuk membaca putaran servis lawan ialah?',array['Perhatikan arah gerakan bet semasa sentuhan bola','Melihat muka lawan','Mendengar bunyi bola sahaja','Meneka secara rawak'],0),
(10,'Servis tanpa putaran (no-spin) sering mengelirukan kerana?',array['Ia disangka backspin, lalu lawan mengangkat bola tinggi','Ia terlalu laju','Ia tidak sah','Ia selalu kena jaring'],0),
(10,'Getah bet yang mempunyai geseran tinggi membolehkan pemain?',array['Menghasilkan lebih banyak putaran','Memukul tanpa putaran','Bola menjadi lebih berat','Melanggar peraturan'],0),
(10,'Putaran dihasilkan dengan cara?',array['Menggosok (brush) bola, bukan memukul rata','Memukul bola dengan tepi bet','Memukul sekuat mungkin secara rata','Melambung bola tinggi'],0),
(10,'Servis backspin yang sangat kuat boleh menyebabkan bola?',array['Melantun kembali ke arah jaring','Melantun lebih jauh ke belakang lawan','Terbang ke atas','Pecah'],0),
(11,'Pukulan push ialah?',array['Pukulan pendek berbackspin di atas meja','Pukulan smash laju','Servis panjang','Pukulan lob tinggi'],0),
(11,'Sudut bet semasa membuat push ialah?',array['Terbuka','Tertutup rapat','Menegak','Terbalik'],0),
(11,'Push paling sesuai digunakan untuk membalas?',array['Bola pendek yang berbackspin','Bola tinggi','Smash lawan','Bola topspin laju yang panjang'],0),
(11,'Pukulan chop biasanya dimainkan?',array['Jauh dari meja untuk bertahan dengan backspin','Rapat ke jaring','Semasa servis','Di atas kepala'],0),
(11,'Arah gerakan bet semasa chop ialah?',array['Dari atas ke bawah dan ke hadapan','Dari bawah ke atas','Dari kiri ke kanan sahaja','Tiada gerakan'],0),
(11,'Push pendek yang berkesan mestilah?',array['Rendah, pendek dan sukar diserang','Tinggi dan panjang','Laju dan keluar meja','Tanpa putaran dan tinggi'],0),
(11,'Untuk membuat push pendek, pemain perlu?',array['Melangkah rapat ke meja','Berundur jauh','Melompat','Berdiri di sisi meja'],0),
(11,'Pemain yang banyak menggunakan chop dikenali sebagai?',array['Pemain bertahan (defender)','Pemain smash','Pemain servis','Pengadil'],0),
(11,'Semasa push, pergelangan tangan sepatutnya?',array['Santai untuk kawalan yang lebih baik','Sangat tegang','Dikunci sepenuhnya','Dipusing laju'],0),
(11,'Apakah risiko jika push terlalu tinggi?',array['Memberi peluang lawan untuk menyerang','Bola menjadi lebih berputar','Lawan hilang mata','Tiada risiko'],0),
(12,'Loop ialah pukulan?',array['Topspin berat yang dihasilkan dengan menggosok bola','Backspin bertahan','Servis pendek','Pukulan tanpa putaran'],0),
(12,'Apakah beza utama antara drive dan loop?',array['Loop lebih banyak gosokan dan putaran, drive lebih banyak hentakan','Drive lebih banyak putaran','Tiada beza','Loop hanya untuk servis'],0),
(12,'Semasa loop terhadap bola backspin, arah ayunan lebih?',array['Ke atas','Ke bawah','Ke sisi kiri','Ke belakang'],0),
(12,'Semasa loop terhadap bola topspin, arah ayunan lebih?',array['Ke hadapan','Ke bawah','Ke belakang','Menegak ke atas sahaja'],0),
(12,'Smash paling sesuai digunakan untuk?',array['Bola tinggi, bagi menamatkan rali','Bola pendek rendah dekat jaring','Servis','Bola backspin rendah'],0),
(12,'Bagaimanakah ciri pukulan smash?',array['Laju dan kuat ke hadapan dengan sedikit putaran','Perlahan dan tinggi','Banyak backspin','Pendek dekat jaring'],0),
(12,'Kuasa utama pukulan loop datang daripada?',array['Kaki dan putaran pinggang','Jari sahaja','Pergelangan sahaja','Kepala'],0),
(12,'Sebelum loop terhadap backspin, bet bermula?',array['Rendah, di bawah paras bola','Di atas kepala','Di belakang badan pada paras bahu','Di atas meja'],0),
(12,'Bola lob yang tinggi paling sesuai dibalas dengan?',array['Smash','Push','Chop rendah','Servis'],0),
(12,'Kesilapan biasa semasa belajar loop ialah?',array['Berdiri terlalu rapat dengan meja','Membengkokkan lutut','Menggunakan putaran pinggang','Menggosok bola'],0),
(13,'Dalam beregu, selepas memukul bola anda sepatutnya?',array['Beri ruang kepada pasangan untuk memukul','Kekal di hadapan meja','Pukul bola sekali lagi','Duduk'],0),
(13,'Isyarat tangan di bawah meja dalam beregu digunakan untuk?',array['Memberitahu pasangan jenis servis yang akan dibuat','Meminta masa rehat','Memanggil pengadil','Menyapa lawan'],0),
(13,'Taktik asas untuk menyukarkan lawan ialah menghantar bola ke?',array['Sudut lebar atau ke arah siku lawan','Tepat ke bet lawan','Tengah meja yang mudah','Tempat sama setiap kali'],0),
(13,'Kenapa bola ke arah siku (crossover) lawan sukar dibalas?',array['Lawan perlu memilih antara forehand atau backhand','Bola menjadi lebih perlahan','Ia tidak sah','Lawan boleh guna dua tangan'],0),
(13,'Apakah tujuan mempelbagaikan servis?',array['Mengelirukan lawan','Menjimatkan tenaga','Mematuhi peraturan','Melambatkan permainan'],0),
(13,'Konsistensi dalam permainan bermaksud?',array['Kurangkan kesilapan sendiri dan pulangkan bola ke meja','Sentiasa smash setiap bola','Bermain dengan risiko tinggi','Menukar bet selalu'],0),
(13,'Servis panjang yang laju ke backhand lawan bertujuan?',array['Mengejutkan lawan dan memaksa pulangan lemah','Memberi bola mudah','Melambatkan permainan','Mengelak lawan'],0),
(13,'Serangan bola ketiga (third ball attack) bermaksud?',array['Menyerang bola selepas lawan memulangkan servis anda','Menyerang servis lawan','Membuat servis tiga kali','Memukul tiga bola serentak'],0),
(13,'Apabila bertemu pemain yang lebih kuat, strategi yang baik ialah?',array['Guna kekuatan sendiri dan sasarkan kelemahan lawan','Menyerah awal','Bermain tanpa rancangan','Smash semua bola'],0),
(13,'Dalam beregu, jika pemain yang sama memukul bola dua kali berturut-turut?',array['Pasukan itu hilang mata','Dibenarkan','Let','Amaran sahaja'],0);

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
  ('mini-projek', 'Mini Projek', 'Hasilkan video mini projek mengikut tugasan yang diberi oleh pensyarah. Muat naik video ke YouTube (pilih Unlisted) atau Google Drive (tetapkan "Sesiapa yang ada pautan boleh melihat"), kemudian tampal pautannya di bawah.', '{"cls": "CLS3d", "criteria": [{"id": "A", "domain": "CLS3d Kepimpinan", "title": "Keberkesanan Kepimpinan", "desc": "Kebolehan memimpin anggota kumpulan untuk mencapai objektif projek", "max": 10, "levels": ["Mempamerkan bukti jelas kebolehan memimpin anggota kumpulan dengan berkesan dalam mencapai objektif.", "Boleh memimpin anggota kumpulan sehingga projek mencapai objektif dengan berkesan.", "Boleh memimpin anggota kumpulan sehingga projek mencapai objektif dengan keberkesanan yang baik dan memerlukan sedikit penambahbaikan.", "Boleh memimpin anggota kumpulan sehingga projek mencapai objektif tetapi dengan kesan yang terhad dan memerlukan penambahbaikan.", "Tiada bukti jelas kebolehan memimpin anggota kumpulan secara berkesan dalam mencapai objektif."]}, {"id": "B", "domain": "CLS3d Kepimpinan", "title": "Bimbingan", "desc": "Menyumbang idea atau membuat keputusan", "max": 10, "levels": ["Sentiasa menyumbang idea atau membuat keputusan.", "Sering menyumbang idea atau membuat keputusan.", "Kadang-kadang menyumbang idea atau membuat keputusan.", "Jarang menyumbang idea atau membuat keputusan.", "Tiada menyumbang idea atau membuat keputusan."]}, {"id": "C", "domain": "CLS3d Kerja Berpasukan", "title": "Kerjasama", "desc": "Membina hubungan yang baik dan bekerjasama serta bertanggungjawab dengan anggota kumpulan", "max": 10, "levels": ["Mempamerkan bukti jelas kebolehan membina hubungan yang baik dan bekerjasama serta bertanggungjawab dengan anggota kumpulan secara berkesan dalam mencapai objektif.", "Boleh membina hubungan yang baik dan bekerjasama serta bertanggungjawab dengan anggota kumpulan untuk mencapai objektif yang sama.", "Boleh membina hubungan yang baik dan bekerjasama serta bertanggungjawab dengan anggota kumpulan untuk mencapai objektif yang sama tetapi memerlukan sedikit penambahbaikan.", "Boleh membina hubungan yang baik dan bekerjasama dengan anggota kumpulan dengan kesan terhad untuk mencapai objektif yang sama tetapi memerlukan penambahbaikan.", "Tiada bukti jelas kebolehan membina hubungan yang baik dan bekerjasama dengan anggota kumpulan untuk mencapai objektif."]}, {"id": "D", "domain": "CLS3d Kerja Berpasukan", "title": "Kesungguhan", "desc": "Kesungguhan dalam melaksanakan tugasan yang diberi", "max": 10, "levels": ["Menunjukkan kesungguhan yang cemerlang dalam melaksanakan tugasan yang diberi.", "Menunjukkan kesungguhan yang baik dalam melaksanakan tugasan yang diberi.", "Menunjukkan kesungguhan yang minimum dalam melaksanakan tugasan yang diberi.", "Kurang menunjukkan kesungguhan dalam melaksanakan tugasan yang diberi.", "Tidak menunjukkan kesungguhan dalam melaksanakan tugasan yang diberi."]}]}'::jsonb)
on conflict (id) do nothing;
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
-- PingPong LMS PMM — migrate 09: jantina pelajar ditetapkan pensyarah (untuk nama tanpa BIN/BINTI)
-- Jalankan SEKALI dalam Neon SQL Editor. Selamat dijalankan semula.
alter table students add column if not exists sex text;
alter table students drop constraint if exists students_sex_check;
alter table students add constraint students_sex_check check (sex in ('L', 'P'));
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
