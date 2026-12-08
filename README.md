# PingPong LMS PMM

LMS pingpong untuk 14 minggu. Pelajar menonton video YouTube, sistem menjejak masa tonton, dan kuiz dibuka selepas 1 jam tontonan. Pensyarah ada dashboard lengkap.
Dibina dengan **Next.js 15 + PostgreSQL (Neon)**, dan di-deploy di **Vercel**.

## Ciri utama

**Pelajar**
- Log masuk dengan **no. matrik + PIN 4 digit**. Akaun dikunci 15 minit selepas 5 cubaan salah.
- Video dimainkan melalui embed rasmi YouTube (mod privasi `youtube-nocookie.com`), dan nama channel dipaparkan.
- Masa hanya dikira bila video **sedang dimainkan** dan **tab dibuka**. Selepas 15 minit tanpa interaksi, video dijeda dengan soalan "Masih menonton?".
- Kuiz dibuka bila masa tonton cukup 60 minit **dan** setiap video ditonton sekurang-kurangnya 80%.
- Soalan dan pilihan jawapan disusun rawak. Ada pemasa, satu cubaan sahaja, dan jawapan disemak di server.

**Pensyarah** (`/pensyarah`)
- **Ringkasan**: KPI kelas, graf kadar siap kuiz dan purata markah setiap minggu, taburan markah, kemajuan ikut kumpulan, serta senarai pelajar yang belum log masuk, ketinggalan, atau mempunyai purata bawah 50%.
- **Pelajar**: import dari Excel (salin-tampal) atau CSV, jadual minit dan markah setiap minggu, eksport CSV, cetak slip PIN, reset PIN, reset kuiz, padam pelajar.
- **Kandungan & tetapan**: tambah, ubah, susun atau padam video YouTube; urus bank soalan; tetapkan tarikh buka minggu dan bilangan soalan kuiz; ubah syarat minit dan % tontonan.

Kandungan awal: **14 minggu, 81 video dan 120 soalan** dalam Bahasa Melayu.

---

## Pemasangan

### 1. Neon: cipta jadual dan isi kandungan
1. Daftar di <https://neon.tech> dan cipta projek baharu (region **AWS Asia Pacific (Singapore)**).
2. Dalam Neon Console, buka **SQL Editor**.
3. Tampal kandungan `db/schema.sql` dan tekan **Run**.
4. Tampal kandungan `db/seed.sql` dan tekan **Run**. Ini memasukkan 14 minggu, 81 video dan 120 soalan.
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
3. Tekan **Cetak slip PIN** dan edarkan slip tersebut kepada pelajar.
4. Pelajar boleh mula di `https://<pautan-anda>`.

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
