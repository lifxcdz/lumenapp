# LUMEN APK Center

Situs unduhan APK yang statis dan sederhana. **Tanpa admin panel, tanpa password, tanpa database, tanpa PHP.**
APK diunggah secara manual ke satu folder, lalu satu file JSON mengatur versi dan catatan rilisnya.

## Struktur

```
data/releases.json      ← satu-satunya file yang Anda edit (versi + catatan rilis)
public/downloads/       ← taruh file .apk di sini
public/                 ← isi situs (HTML, CSS, JS)
scripts/build.mjs       ← otomatis menghitung ukuran file + checksum SHA-256
```

## Cara tercepat
Taruh file APK di `public/downloads/` (beri nama seperti `LUMEN-1.2.0.apk`), lalu push. APK otomatis tampil dengan versi dari nama file dan tanggal dari file. Catatan rilis tidak wajib, tetapi bisa ditambahkan dengan cara di bawah.

## Ikon aplikasi (otomatis)
Ikon diambil langsung dari dalam APK saat build, jadi tidak perlu mengunggah ikon manual. Ikon tampil di kartu rilis terbaru, logo header, dan favicon. Jika ikon tidak ditemukan, situs memakai logo huruf "L".
Batasan: ikon yang hanya berupa XML (adaptive icon tanpa PNG/WebP cadangan) atau yang nama resource-nya diacak oleh shrinker tidak bisa dibaca. Solusinya: taruh gambar ikon bernama `icon.png` (atau `.webp`, `.jpg`, `.svg`) di `public/assets/`. File itu otomatis dipakai sebagai cadangan. Untuk ikon berbeda per rilis, isi `"icon": "/assets/nama.png"` pada rilis tersebut di `data/releases.json`.

## Cara merilis versi baru dengan catatan (3 langkah)

1. **Taruh file APK** di folder `public/downloads/`, misalnya `LUMEN-1.2.0.apk`.
2. **Tambahkan satu blok** di `data/releases.json`, pada bagian `releases`:

   ```json
   {
     "version": "1.2.0",
     "date": "2026-12-10",
     "file": "LUMEN-1.2.0.apk",
     "notes": [
       "Tampilan baru yang lebih rapi",
       "Perbaikan bug dan peningkatan performa"
     ]
   }
   ```
3. **Commit dan push** ke GitHub (atau jalankan `vercel --prod`). Vercel membangun ulang situs otomatis.

Ukuran file dan checksum SHA-256 dihitung otomatis. Rilis terbaru ditentukan dari `date`, dan rilis lama tetap tampil di Riwayat versi.

### Isi field

| Field | Wajib | Keterangan |
|---|---|---|
| `version` | ya | Nomor versi, mis. `1.2.0` |
| `file` | salah satu | Nama file di `public/downloads/` |
| `url` | salah satu | Tautan unduhan eksternal (lihat catatan ukuran di bawah) |
| `date` | tidak | Format `YYYY-MM-DD`. Jika kosong, dipakai tanggal file |
| `notes` | tidak | Daftar poin perubahan |
| `minAndroid` | tidak | Mengganti kebutuhan Android untuk rilis ini |

Informasi umum aplikasi (nama, deskripsi, kebutuhan Android) ada di bagian `app` pada file yang sama.

## Menghapus atau menyembunyikan rilis
Hapus blok rilis dari `data/releases.json` (dan file APK-nya bila perlu), lalu deploy ulang.

## Deploy ke Vercel
1. Upload folder ini ke GitHub, lalu **Add New → Project** di Vercel dan pilih repositori.
2. Tidak perlu environment variable. Pengaturan build sudah ada di `vercel.json`.
3. Setiap push akan memperbarui situs.

## Catatan penting
- **Batas ukuran file:** GitHub menolak file di atas 100 MB per file, dan Vercel membatasi ukuran file statis. Untuk APK yang besar, unggah ke GitHub Releases atau penyimpanan lain, lalu isi `"url"` sebagai ganti `"file"`. Checksum tidak dihitung otomatis untuk `url`, tetapi Anda bisa mengisi `"sha256"` secara manual.
- **Pembaruan di Android:** agar APK baru dikenali sebagai update, package name dan signing key harus sama dengan versi sebelumnya.
- **Uji lokal:** `npm run build`, lalu buka folder `public` dengan server statis apa pun (mis. `npx serve public`).
