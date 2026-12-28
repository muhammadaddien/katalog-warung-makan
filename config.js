/**
 * Konfigurasi koneksi Frontend (GitHub Pages) ke Backend Google Apps Script API.
 * Jika Anda membuat deployment Apps Script baru dengan URL berbeda, cukup ubah API_URL di sini.
 */
window.WARUNG_CONFIG = {
  API_URL: "https://script.google.com/macros/s/AKfycbwgtwXQw6uYyVXjmW7Da5NbM8Z959hIoyMkrftlaqag2p41Ytu8ZwxdMra2N1FkETE/exec",
  FALLBACK_WARUNG: {
    nama: "Warung Makan Area Kampus Kuningan",
    alamat: "Area Kampus, Kab. Kuningan",
    jamBuka: "Setiap Hari · 09.00 – 16.00 WIB",
    statusToko: "BUKA",
    mapsUrl: "https://www.google.com/maps/search/?api=1&query=Universitas+Kuningan+Jawa+Barat"
  },
  LOCAL_PHOTOS: {
    M01: "./assets/nasi-ayam-bakar.jpg",
    M02: "./assets/nasi-ayam-goreng.jpg",
    M03: "./assets/paket-katering.jpg"
  }
};
