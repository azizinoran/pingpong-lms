# PingPong LMS PMM

LMS pingpong untuk 14 minggu. Pelajar menonton video YouTube, sistem menjejak masa tonton, dan kuiz dibuka selepas 1 jam tontonan. Pensyarah ada dashboard lengkap.
Dibina dengan **Next.js 15 + PostgreSQL (Neon)**, dan di-deploy di **Vercel**.

## Ciri utama

**Pelajar**
- **Daftar kali pertama** dengan no. matrik dan cipta kata laluan sendiri. Hanya matrik dalam senarai kelas boleh mendaftar, dan setiap matrik hanya boleh didaftar sekali.
- Log masuk seterusnya dengan matrik + kata laluan (disimpan sebagai hash scrypt). Akaun dikunci 15 minit selepas 5 cubaan salah.
- Video dimainkan melalui embed rasmi YouTube (mod privasi `youtube-nocookie.com`), dan nama channel dipaparkan.
- Masa hanya dikira bila video **sedang dimainkan** dan **tab dibuka**. Selepas 15 minit tanpa interaksi, video dijeda dengan soalan "Masih menonton?".
- Kuiz dibuka bila masa tonton mencapai **90% daripada jumlah masa video minggu itu** (dikira automatik bagi setiap minggu) **dan** setiap video ditonton sekurang-kurangnya 80%.
- Soalan dan pilihan jawapan disusun rawak. Ada pemasa, bilangan cubaan boleh ditetapkan (lalai 2, markah tertinggi dikira), dan jawapan disemak di server.

**Pensyarah** (`/pensyarah`)
- **Ringkasan**: KPI kelas, graf kadar siap kuiz dan purata markah setiap minggu, taburan markah, kemajuan ikut kumpulan, serta senarai pelajar yang belum log masuk, ketinggalan, atau mempunyai purata bawah 50%.
- **Markah**: buku markah M1–M14 (markah tertinggi setiap minggu), purata kuiz dijawab, markah keseluruhan, pemberat ke markah kursus, purata kelas, sejarah setiap cubaan pelajar, eksport CSV dan cetak.
- **Pertandingan dalaman**: pensyarah mencipta pertandingan (Perseorangan Lelaki/Wanita, Beregu Lelaki/Wanita, Campuran, atau Terbuka; format liga kumpulan atau kalah mati); kategori Lelaki/Wanita hanya dipaparkan kepada pelajar yang layak (BIN/BINTI atau A/L, A/P pada nama; nama lain ditetapkan jantinanya oleh pensyarah di tab Pelajar) di menu Anjurkan Pertandingan. Pelajar mendaftar di Sertai Pertandingan; Beregu/Campuran melalui jemputan rakan (terima/tolak). Selepas pendaftaran ditutup, pelajar menekan Undi untuk mendapat kumpulan atau petak carta; pensyarah boleh mengundi baki secara automatik atau set semula undian.
- **Pengurusan perlawanan**: selepas undian, pensyarah tekan Mulakan perlawanan. Sistem menjana perlawanan (liga round-robin, kalah mati semua pusingan dengan BYE) dan memanggil perlawanan ke meja yang kosong secara automatik mengikut giliran (bilangan meja boleh diubah bila-bila masa). Umpire dilantik automatik: kalah mati = pemain yang kalah di meja itu menjadi umpire perlawanan seterusnya; liga = ahli kumpulan yang lapang; jika tiada, calon paling adil yang tidak sedang bermain. Umpire memasukkan skor (best of 3, 11 mata) dari dashboard sendiri; kedudukan liga dan carta dikemas kini serta-merta. Pensyarah boleh tukar umpire, pulangkan perlawanan ke giliran, rekod W/O, betulkan atau batalkan keputusan, dan memaparkan Papan perlawanan di TV.
- **Sesi Pengajian**: data dan kandungan disimpan ikut sesi. Cipta sesi baru dengan menyalin kandungan (minggu, video, soalan, tetapan, rubrik) daripada sesi lain; pelajar dan markah tidak disalin. Hanya pelajar sesi aktif boleh log masuk. Sesi lama dikunci secara automatik apabila sesi lain diaktifkan, dan boleh dibuka kunci untuk mengubah markah. Pilihan "Sesi" di bahagian atas dashboard pensyarah menukar sesi yang dilihat.
- **Tunjuk Cara & Mini Projek**: pelajar hantar pautan video (YouTube/Google Drive); pensyarah tonton video terbenam dan menilai dengan rubrik digital CLS3A (klik markah), komen, simpan & seterusnya, benarkan hantar semula. Rubrik, arahan, tarikh akhir dan buka/tutup boleh disunting.
- **Pelajar**: import dari Excel (salin-tampal) atau CSV, jadual minit dan markah setiap minggu, status daftar setiap pelajar, eksport CSV, reset kata laluan, reset kuiz, padam pelajar.
- **Kandungan & tetapan**: tambah, ubah, susun atau padam video YouTube; urus bank soalan; tetapkan tarikh buka minggu dan bilangan soalan kuiz; ubah syarat minit dan % tontonan, serta bilangan cubaan kuiz.
- **Pelajar**: tambah pelajar secara manual, pilih beberapa pelajar dan padam sekali gus.

Kandungan awal: **14 minggu, 81 video dan 120 soalan** dalam Bahasa Melayu.

---

## Pemasangan

### 1. Neon: cipta jadual dan isi kandungan
1. Daftar di <https://neon.tech> dan cipta projek baharu (region **AWS Asia Pacific (Singapore)**).
2. Dalam Neon Console, buka **SQL Editor**.
3. Tampal kandungan `db/schema.sql` dan tekan **Run**.
4. Tampal kandungan `db/seed.sql` dan tekan **Run**. Ini memasukkan 14 minggu, 81 video dan 120 soalan.
   *(Atau tampal `db/setup.sql` sahaja, yang menggabungkan kedua-duanya.)*
   > Database yang dicipta dengan versi lama: jalankan `db/migrate-01-kata-laluan.sql` `db/migrate-02-cubaan-kuiz.sql` dan `db/migrate-03-peratus-tontonan.sql`, `db/migrate-04-tunjuk-cara-mini-projek.sql`, `db/migrate-05-rubrik-mini-projek.sql`, `db/migrate-06-sesi-pengajian.sql`, `db/migrate-07-pertandingan.sql`, `db/migrate-08-kategori-jantina.sql`, `db/migrate-09-jantina-pelajar.sql`, `db/migrate-10-perlawanan.sql` (sekali sahaja, ikut turutan).
5. Tekan **Connect**, hidupkan **Connection pooling**, kemudian salin connection string (`postgresql://…-pooler…`). String ni **RAHSIA**, jadi jangan kongsikan dengan sesiapa.

> Database hanya diakses oleh server Next.js melalui `DATABASE_URL`. Pelayar pelajar tidak boleh menyambung ke database secara terus.

### 2. Vercel: deploy
1. Buka <https://vercel.com/new> dan **Import** repo `azizinoran/pingpong-lms`.
2. Di bahagian **Environment Variables**, tambah:

| Nama | Nilai |
|---|---|
| `DATABASE_URL` | Connection string Neon (pooled) |
| `SESSION_SECRET` | Rentetan rawak, sekurang-kurangnya 32 aksara |
| `ADMIN_PASSWORD` | Kata laluan untuk papan pensyarah |

3. Tekan **Deploy**. Selepas siap, anda akan dapat pautan seperti `https://pingpong-lms.vercel.app`.

> Untuk dapatkan `SESSION_SECRET`, taip `openssl rand -hex 32` dalam terminal, atau tekan papan kekunci secara rawak sebanyak 40 aksara.

### 3. Mula guna
1. Buka `https://<pautan-anda>/pensyarah` dan log masuk dengan `ADMIN_PASSWORD`.
2. Pergi ke tab **Pelajar → Import senarai pelajar**. Salin 3 lajur dari Excel (**Nama, Matrik, Kumpulan**), tampal, kemudian tekan **Import**.
3. Kongsi pautan `https://<pautan-anda>` kepada pelajar. Mereka pilih **Daftar kali pertama**, masukkan no. matrik dan cipta kata laluan.
4. Pantau siapa yang belum mendaftar di tab **Ringkasan**. Kalau pelajar lupa kata laluan, buka tab **Pelajar → Urus → Reset kata laluan**, dan pelajar tu daftar semula.

## Pembangunan tempatan
```bash
cp .env.example .env.local   # isi nilai sebenar
npm install
npm run dev                  # http://localhost:3000
```

## Struktur
```
app/
  page.tsx, LoginForm.tsx         log masuk pelajar
  pelajar/                        laman utama, minggu (WeekPlayer), kuiz (QuizClient)
  pensyarah/login                 log masuk pensyarah
  pensyarah/(panel)/              ringkasan, pelajar, kandungan
  api/                            auth, progress, quiz, admin/*
lib/                              db (postgres.js → Neon), sesi JWT, logik kuiz & liputan video
db/schema.sql, seed.sql           skema & kandungan awal
middleware.ts                     lindungi /pelajar, /pensyarah, /api/admin
```
