# PingPong LMS PMM — Panduan Pasang

Sistem ini ada dua fail sahaja:

| Fail | Fungsi |
|---|---|
| `index.html` | Laman web pelajar dan papan pensyarah (video YouTube, jejak masa tonton, kuiz) |
| `Code.gs` | Backend Google Apps Script. Ia simpan pelajar, masa tonton dan markah ke Google Sheet. Bank 120 soalan ada di sini. |

Kalau `API_URL` masih kosong, sistem berjalan dalam **mod demo**. Dalam mod ini data hanya disimpan dalam pelayar, dan syarat tontonan diringkaskan kepada 1 minit untuk uji.

---

## Langkah 1: Sediakan Google Sheet + backend (±10 minit)

1. Buka <https://sheets.new> dan namakan Sheet tu, contohnya **PingPong LMS PMM**.
2. Pilih menu **Extensions → Apps Script**.
3. Padam kod asal, kemudian tampal **semua** kandungan `Code.gs`.
4. Di baris atas, tukar `ADMIN_PIN` (contoh: `'PMM2026'`) kepada PIN rahsia kau.
5. Tekan **Save**.
6. Pilih **Deploy → New deployment → ⚙ Select type → Web app**, kemudian tetapkan:
   - Execute as: **Me**
   - Who has access: **Anyone**
7. Tekan **Deploy**, kemudian **Authorize access** dan benarkan akaun Google kau.
8. Salin **Web app URL** (berakhir dengan `/exec`).

> Tab `Pelajar`, `Progress`, `Kuiz` dan `Sesi` akan dicipta sendiri bila pelajar pertama log masuk.

## Langkah 2: Sambungkan laman web

Buka `index.html` dan cari bahagian `CONFIG` di atas skrip:

```js
const CONFIG = {
  API_URL: 'https://script.google.com/macros/s/XXXX/exec', // ← tampal URL tadi
  MIN_MINUTES: 60,          // minit tontonan sebelum kuiz dibuka
  COVERAGE: 0.8,            // setiap video mesti ditonton 80%
  SEMESTER_START: '',       // contoh '2027-01-05' untuk buka minggu ikut tarikh
  SEQUENTIAL: true,         // minggu seterusnya dibuka selepas kuiz minggu lepas
  CHECK_MINUTES: 15         // pop-up "Masih menonton?"
};
```

## Langkah 3: Hos percuma di GitHub Pages

1. Cipta repo baharu di GitHub (contoh `pingpong-lms`).
2. Upload `index.html` ke repo tu.
3. Pergi ke **Settings → Pages → Branch: main / root → Save**.
4. Selepas 1–2 minit, pautan untuk pelajar akan siap: `https://azizinoran.github.io/pingpong-lms/`

## Cara guna

**Pelajar**: log masuk dengan nama dan no. matrik. Pilih minggu, tonton video, dan bila masa tonton cukup 60 minit serta setiap video ditonton 80%, butang **Mula kuiz** akan terbuka. Pelajar dapat satu cubaan sahaja, dengan had masa 10 minit (minggu 8: 20 minit, minggu 14: 30 minit).

**Pensyarah**: buka `…/#admin`, masukkan PIN, dan lihat jadual minit dan markah semua pelajar. Butang **Muat turun CSV** ada untuk rekod. Ada juga fungsi **Reset kuiz** kalau pelajar perlu menjawab semula. Semua data mentah juga ada dalam Google Sheet.

## Peraturan sistem

- Masa hanya dikira bila video **sedang dimainkan** dan **tab LMS dibuka**. Kalau pelajar tukar tab, masa berhenti.
- Selepas 15 minit tanpa interaksi, video dijeda dengan soalan "Masih menonton?".
- Soalan dipilih rawak daripada bank, dan pilihan jawapan disusun rawak. Jawapan disemak di server, jadi kunci jawapan tidak ada dalam laman web pelajar.
- Kuiz minggu 8 mengandungi 20 soalan rawak daripada minggu 1–7. Kuiz minggu 14 mengandungi 30 soalan rawak daripada semua topik.
- Kalau masa kuiz tamat atau pelajar tutup pelayar, jawapan yang sempat dipilih dihantar automatik.

## Ubah kandungan

- **Video**: ubah senarai `WEEKS` dalam `index.html`. Formatnya `V('ID_YOUTUBE','Tajuk','Channel',tempoh_saat)`.
- **Soalan**: ubah `BANK` dalam `Code.gs`. Formatnya `['Soalan', ['A','B','C','D'], indeks_jawapan_betul]`. Selepas ubah, buat **Deploy → Manage deployments → Edit → New version**.

## Nota video

Semua video dimainkan melalui embed rasmi YouTube (mod privasi `youtube-nocookie.com`) dan kredit channel dipaparkan. Kalau ada pemilik video yang menutup fungsi embed, sistem akan tandakan video itu dan memaparkan pautan "Buka di YouTube". Video tersebut tidak dikira dalam syarat 80%.
