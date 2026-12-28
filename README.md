# Katalog Produk Online — Warung Makan Area Kampus Kuningan (v2.0)

Praktikum E-Business (`SINFCP2150`) · Kelompok 1 `SINFC-2023-02` · Universitas Kuningan.

Versi ini memisahkan **Frontend statis (GitHub Pages)** dan **Backend JSON API (Google Apps Script + Google Sheets)** agar:
- Bebas banner peringatan Google Apps Script.
- Bebas bug multi-akun Google Drive di Chrome HP Android.
- Tetap **Rp0** tanpa hosting/domain berbayar, tanpa komisi platform, dan Google Sheets tetap **Restricted/Private**.

## Struktur Berkas
- `index.html` — Katalog Pembeli mobile-first (foto asli + zoom modal, input porsi langsung, paket katering min. 10 porsi, status BUKA/TUTUP, catatan opsional, tombol Lokasi & Bagikan, riwayat antrean terakhir, PWA).
- `kelola.html` — Panel Pemilik terpisah (kunci PIN + proteksi 5x salah, sakelar BUKA/TUTUP 1 ketuk, filter antrean `Diproses`/`Siap Ambil`/`Selesai`, notifikasi WA pemesan saat klik `Tandai Siap Ambil`, stok bahan manual, rekap per menu & tombol salin laporan harian).
- `config.js` — Konfigurasi URL API Google Apps Script dan aset foto lokal.
- `styles.css` — Tema kuliner modern (*Bricolage Grotesque* + *Plus Jakarta Sans*, aksesibilitas kontras tinggi).
- `manifest.json` & `assets/` — Foto masakan asli teroptimasi dan ikon PWA.
- `backend/Code.gs` — Skrip Google Apps Script API (`doGet` & `doPost`) untuk Google Sheets (`Menu`, `Stok`, `Orders`).

## Cara Sinkronkan Backend (`backend/Code.gs`)
1. Buka Google Spreadsheet warung -> **Extensions -> Apps Script**.
2. Ganti seluruh isi `Code.gs` dengan isi `backend/Code.gs` dari repository ini -> **Save**.
3. Jalankan fungsi **`setupSheets`** 1 kali (aman: tidak menghapus data lama, hanya melengkapi menu `M03` katering dan kolom `catatan` di tab `Orders`).
4. Klik **Deploy -> Manage deployments -> Edit (ikon pensil) -> Version: New version -> Deploy** (*Execute as: Me*, *Who has access: Anyone*).
5. Pastikan `API_URL` di `config.js` sama dengan URL `/exec` deployment Anda.
