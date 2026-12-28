# Katalog Produk Online - Warung Makan

Katalog menu online berbasis web statis yang terhubung ke Google Apps Script dan Google Sheets.

## Struktur Berkas
- `index.html` - Katalog Pembeli mobile-first (foto menu asli + zoom, input porsi langsung, paket katering min. 10 porsi, status BUKA/TUTUP, catatan opsional, tombol Lokasi & Bagikan, riwayat antrean terakhir, PWA).
- `kelola.html` - Panel Pemilik terpisah (kunci PIN + proteksi 5x salah, sakelar BUKA/TUTUP 1 ketuk, filter antrean `Diproses`/`Siap Ambil`/`Selesai`, notifikasi WA pemesan saat klik `Tandai Siap Ambil`, stok bahan manual, rekap per menu & tombol salin laporan harian).
- `config.js` - Konfigurasi URL API Google Apps Script dan aset foto lokal.
- `styles.css` - Tema antarmuka kuliner (*Bricolage Grotesque* + *Plus Jakarta Sans*).
- `manifest.json` & `assets/` - Foto masakan asli teroptimasi dan ikon PWA.
- `backend/Code.gs` - Skrip Google Apps Script API (`doGet` & `doPost`) untuk Google Sheets (`Menu`, `Stok`, `Orders`).

## Cara Sinkronkan Backend (`backend/Code.gs`)
1. Buka Google Spreadsheet warung -> **Extensions -> Apps Script**.
2. Ganti seluruh isi `Code.gs` dengan isi `backend/Code.gs` dari repository ini -> **Save**.
3. Jalankan fungsi **`setupSheets`** 1 kali (aman: tidak menghapus data lama, hanya melengkapi menu `M03` katering dan kolom `catatan` di tab `Orders`).
4. Atur properti di **Project Settings -> Script Properties** (`OWNER_PIN`, `WA_WARUNG`, `NAMA_WARUNG`, `JAM_BUKA`, `ALAMAT_SINGKAT`, `MAPS_URL`, `STATUS_TOKO`).
5. Klik **Deploy -> Manage deployments -> Edit (ikon pensil) -> Version: New version -> Deploy** (*Execute as: Me*, *Who has access: Anyone*).
6. Pastikan `API_URL` di `config.js` sama dengan URL `/exec` deployment Anda.
