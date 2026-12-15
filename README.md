# LUMEN APK Center — Vercel (tanpa PHP)

Website statis HTML/CSS/JavaScript dengan API serverless Node.js Vercel dan Vercel Blob untuk penyimpanan APK. Tidak menggunakan PHP.

## Fitur
- Satu aplikasi: LUMEN.
- Daftar APK dan riwayat versi diambil dari file APK yang benar-benar tersimpan di Vercel Blob.
- Panel admin untuk mengunggah APK versi baru.
- Catatan rilis, ukuran file, tanggal upload, tautan unduh.
- Responsif untuk HP dan desktop.
- Tidak menampilkan rilis contoh/dummy.

## Deploy ke Vercel
1. Buat project Vercel dari folder ini atau upload repository GitHub.
2. Di dashboard Vercel, buka **Storage → Blob** lalu buat Blob Store dan hubungkan ke project.
3. Buka **Settings → Environment Variables** dan tambahkan:
   - `ADMIN_PASSWORD` = password admin yang kuat.
   - `BLOB_READ_WRITE_TOKEN` biasanya ditambahkan otomatis saat Blob Store dihubungkan. Jika belum, salin token dari Blob Store.
4. Redeploy project setelah menambah/mengubah environment variables.
5. Buka domain website. Panel Admin ada di bagian bawah halaman.

## Upload APK
- Masuk ke bagian Admin.
- Masukkan `ADMIN_PASSWORD`.
- Isi versi dan catatan rilis.
- Pilih file `.apk`, lalu tekan Unggah.
- APK dan metadata tersimpan di Vercel Blob. Rilis lama tetap ada di daftar versi.

## Jalankan lokal
Butuh Node.js dan Vercel CLI:
```bash
npm install
npm i -g vercel
vercel dev
```
Buat file `.env` berdasarkan `.env.example` dan isi token Blob serta password admin.

## Catatan
- Endpoint upload menggunakan mekanisme client upload Vercel Blob; ukuran upload mengikuti batas dan dukungan Vercel Blob yang berlaku.
- Jangan menaruh password admin di file HTML/JavaScript. Atur hanya melalui Environment Variables.
- Untuk Android menerima APK baru sebagai update, package name dan signing key harus sama dengan APK versi sebelumnya.
- Browser tidak dapat menjamin teks atau file tidak bisa disalin. Pembatasan salin hanya penghalang ringan, bukan keamanan.
