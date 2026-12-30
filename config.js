/**
 * Konfigurasi koneksi Frontend (GitHub Pages) ke Backend Google Apps Script API.
 * Jika Anda membuat deployment Apps Script baru dengan URL berbeda, cukup ubah API_URL di sini.
 */
window.WARUNG_CONFIG = {
  API_URL: "https://script.google.com/macros/s/AKfycbz6ov4S1FdMwYoNh7gnDWtOggH_GAl7OcbIPptG8FEKoDvke1W9fh7ZG7noGgerdjyq/exec",
  FALLBACK_WARUNG: {
    nama: "Warung Makan",
    alamat: "",
    jamBuka: "Setiap Hari · 09.00 - 16.00 WIB",
    statusToko: "BUKA",
    mapsUrl: "https://maps.app.goo.gl/eyiZs8Jtg4ecNRGJ8"
  },
  LOCAL_PHOTOS: {
    M01: "./assets/nasi-ayam-bakar.jpg",
    M02: "./assets/nasi-ayam-goreng.jpg",
    M03: "./assets/paket-katering.jpg"
  }
};
