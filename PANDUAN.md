# Sistem Penerimaan Tamu — Undangan Veteran

Aplikasi PWA untuk mencatat kehadiran tamu di meja registrasi, dipakai lewat browser tablet.
Data tersinkron **realtime antar semua tablet** melalui Supabase.

---

## 1. Deploy ke Netlify (5 menit, gratis, tanpa akun)

1. Buka **https://app.netlify.com/drop**
2. **Seret folder `tamu-veteran`** (folder utuh, bukan isinya) ke area drop di halaman itu.
3. Tunggu ±20 detik. Netlify memberi URL gratis, contoh:
   `https://cheerful-otter-a1b2c3.netlify.app`
4. Salin URL itu. **Ini URL yang dibuka di semua tablet.**

> Tanpa login, situs aktif 24 jam lalu bisa hilang. **Daftar akun gratis** saat diminta
> (klik "Claim your site") supaya URL-nya permanen. Setelah punya akun, Anda juga bisa
> mengganti nama URL di Site settings → Change site name, misal `tamu-veteran.netlify.app`.

Alternatif gratis lain (cara sama, seret folder): **Vercel**, **Cloudflare Pages**.

---

## 2. Pasang di Tablet (lakukan H-1, di WiFi yang bagus)

Lakukan pada **setiap tablet**:

1. Buka URL Netlify tadi di **Chrome** (Android) atau **Safari** (iPad).
2. Pasang sebagai aplikasi:
   - **Android/Chrome:** menu ⋮ → *Tambahkan ke layar Utama* / *Install app*
   - **iPad/Safari:** tombol Bagikan ⬆️ → *Tambahkan ke Layar Utama*
3. Buka dari ikon di layar utama (tampil layar penuh tanpa address bar).
4. Isi **Nama Meja / Petugas** — contoh: `Meja 1`, `Meja 2`, `Pintu Utara`.
   Nama ini terekam di setiap check-in, jadi ketahuan tamu dicatat lewat meja mana.
5. Masukkan **PIN: `2026`**

Setelah sekali dibuka, aplikasi tersimpan di tablet dan tetap bisa dipakai walau internet putus.

**Penting:** buka & login di setiap tablet **sebelum hari-H**, jangan di lokasi acara.
Ini memastikan aplikasi sudah ter-cache dan tidak bergantung WiFi venue saat dipasang.

---

## 3. Cara Pakai

### Menandai tamu hadir
- Ketik nama di kolom pencarian → **ketuk kartu tamu** → berubah hijau, jam tercatat otomatis.
- Ketuk lagi untuk **membatalkan** (kalau salah tap).
- Pencarian pintar: mengabaikan sapaan. Ketik `kevin` tetap menemukan **Mr. Kevin**;
  ketik `daniel` menemukan **Bapak Daniel Agus**. Bisa juga cari dengan
  nama perusahaan, nomor urut, atau digit nomor HP.

### Tamu tidak ada di daftar (walk-in)
- Tekan tombol **＋ Tamu Baru** (kanan bawah).
- Isi nama (wajib), perusahaan/HP/catatan (opsional) → **Simpan & Tandai Hadir**.
- Tamu walk-in ditandai label biru **WALK-IN** dan ikut masuk rekap serta export.

### Catatan per tamu
- Tekan tombol **✎** kecil di kartu tamu → tulis catatan → Simpan.
- Contoh: *"titip kado"*, *"duduk meja VIP"*, *"datang bersama 2 orang"*.
- Filter **Ada Catatan** untuk melihat semuanya sekaligus.

### Filter cepat
`Semua` · `Belum Hadir` · `Sudah Hadir` · `Walk-in` · `Ada Catatan`

### Rekap & Export
Tab **📊 Rekap & Export**:
- Statistik langsung: jumlah hadir, belum hadir, walk-in, persentase kehadiran.
- Riwayat check-in beserta jam dan meja pencatat.
- Export **CSV** (siap dibuka Excel) — semua tamu / hanya hadir / belum hadir.
- Export **JSON** sebagai backup mentah.

---

## 4. Nama Kembar

Daftar asli punya beberapa baris dengan nama sama (Ibu Irene Wiranata ×4, Jimmy Ruslim ×4,
Bapak Arya Rusli ×3, Kusnadi Budiman ×2, Muljadi ×2, Dharmadi ×2).

Sesuai permintaan, tiap baris tetap **terpisah**. Untuk menghindari salah tap,
kartu diberi label oranye **KEMBAR 1/4**, **KEMBAR 2/4**, dst. Aturan operasional:
*tandai dari urutan paling atas dulu*, satu ketukan per orang yang masuk.

---

## 5. Indikator di Layar

| Tanda | Arti |
|---|---|
| 🟢 titik hijau (kiri atas) | Tersambung, data tersinkron ke semua tablet |
| 🟡 titik kuning berkedip | Sedang menyinkronkan |
| 🔴 titik merah | Offline — perubahan disimpan lokal di tablet |
| ⏳ kotak kuning kiri bawah | Jumlah perubahan yang menunggu terkirim |

**Kalau WiFi venue putus:** aplikasi tetap jalan penuh. Semua check-in disimpan di
tablet dan terkirim otomatis begitu internet kembali. Angka ⏳ akan hilang sendiri
saat sudah tersinkron.

---

## 6. Yang Perlu Diperhatikan (jujur)

- **PIN `2026` bukan pengaman kuat.** Ini penghalang operasional agar orang tidak
  sengaja mengubah data. Siapa pun yang punya URL bisa membuka isi daftar tamu
  (termasuk nomor HP). Jangan sebar URL-nya di luar tim.
- **Realtime butuh internet.** Sudah ada mode offline penuh sebagai jaring pengaman,
  tapi antar-tablet tidak saling melihat perubahan selama offline — baru selaras
  setelah tersambung kembali.
- **Backup manual.** Di akhir acara (atau tiap 1 jam), buka tab Rekap → **Backup JSON**.
  Murah dan menyelamatkan kalau ada kejadian tak terduga.
- **Colok charger** — layar dijaga tetap menyala selama aplikasi terbuka, jadi baterai
  lebih boros dari biasanya.

---

## 7. Uji Coba Sebelum Hari-H (wajib, 5 menit)

1. Buka aplikasi di **2 tablet** sekaligus.
2. Tandai 1 tamu hadir di tablet A → pastikan **muncul otomatis** di tablet B dalam ~1 detik.
3. Matikan WiFi tablet A → tandai 2 tamu → titik jadi merah, muncul ⏳ 2.
4. Nyalakan WiFi lagi → ⏳ hilang, tablet B ikut terupdate.
5. Buka tab Rekap → **Export CSV** → pastikan file terbuka rapi di Excel.
6. **Reset:** setelah uji coba, batalkan semua tamu uji (ketuk lagi kartunya sampai
   abu-abu) dan hapus tamu walk-in uji di tab Rekap (ikon 🗑).

---

## 8. Data Teknis

| Item | Nilai |
|---|---|
| Total tamu terdaftar | **67** |
| PIN akses | `2026` |
| Database | Supabase — project `umaracateringmaster` (Singapura) |
| Tabel | `tamu_events`, `tamu_guests` |
| Event ID | `d3fcaddf-d769-42fb-ab5d-d5c0fa0930e3` |

**Mengubah PIN:** jalankan di Supabase SQL Editor —
```sql
update tamu_events set pin = 'PIN_BARU'
where id = 'd3fcaddf-d769-42fb-ab5d-d5c0fa0930e3';
```

**Menutup acara** (kunci semua perubahan setelah selesai) —
```sql
update tamu_events set is_active = false
where id = 'd3fcaddf-d769-42fb-ab5d-d5c0fa0930e3';
```

### Menambah tamu ke daftar undangan
```sql
insert into tamu_guests (event_id, no_urut, nama, company, handphone)
values ('d3fcaddf-d769-42fb-ab5d-d5c0fa0930e3', 70, 'Nama Tamu', 'PT Contoh', '+62 8xx');
```

### Memakai ulang untuk acara berikutnya
Buat event baru, lalu ganti `eventId` di baris ~10 file `app.js` dan deploy ulang:
```sql
insert into tamu_events (nama, tanggal, lokasi, pin)
values ('Nama Acara', '2026-12-31', 'Lokasi', '1234') returning id;
```
