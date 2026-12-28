/**
 * ============================================================================
 * BACKEND JSON API — KATALOG WARUNG MAKAN KAMPUS KUNINGAN (v2.0)
 * Terpisah dari Frontend (GitHub Pages) agar bebas banner Google & bebas bug multi-akun.
 *
 * CARA UPDATE DI GOOGLE APPS SCRIPT:
 * 1. Buka Google Sheets warung (pastikan Share tetap Restricted/Private).
 * 2. Klik Extensions -> Apps Script -> ganti seluruh isi Code.gs dengan file ini -> Save.
 * 3. Jalankan fungsi "setupSheets" 1 kali (aman: tidak menghapus data lama).
 * 4. Periksa Project Settings -> Script Properties:
 *    - OWNER_PIN      : PIN rahasia pemilik (default awal: 231001, wajib diganti)
 *    - WA_WARUNG      : nomor WhatsApp Business warung (format 628xxxxxxxxxx)
 *    - NAMA_WARUNG    : nama warung
 *    - JAM_BUKA       : contoh "Setiap Hari · 09.00 – 16.00 WIB"
 *    - ALAMAT_SINGKAT : contoh "Area Kampus, Kab. Kuningan"
 *    - MAPS_URL       : tautan Google Maps pin lokasi warung
 *    - STATUS_TOKO    : BUKA atau TUTUP (bisa diubah 1 ketuk dari kelola.html)
 * 5. Deploy -> Manage deployments -> Edit (pensil) -> Version: New version -> Deploy
 *    (Execute as: Me | Who has access: Anyone).
 * ============================================================================
 */

const SHEET_MENU = "Menu";
const SHEET_STOK = "Stok";
const SHEET_ORDERS = "Orders";

const DEFAULT_OWNER_PIN = "231001";
const DEFAULT_WA_WARUNG = "6281234567890";
const DEFAULT_NAMA_WARUNG = "Warung Makan Area Kampus Kuningan";
const DEFAULT_JAM_BUKA = "Setiap Hari · 09.00 – 16.00 WIB";
const DEFAULT_ALAMAT = "Area Kampus, Kab. Kuningan";
const DEFAULT_MAPS_URL = "https://www.google.com/maps/search/?api=1&query=Universitas+Kuningan+Jawa+Barat";
const HARGA_TETAP_PORSI = 10000;
const MIN_PORSI_KATERING = 10;

const MAX_PIN_ATTEMPTS = 5;
const LOCKOUT_MS = 15 * 60 * 1000; // 15 menit

/**
 * Inisialisasi atau migrasi aman 3 tab Google Sheets (Menu, Stok, Orders)
 * beserta nilai awal PropertiesService tanpa menghapus data yang sudah ada.
 */
function setupSheets() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  // 1. Tab Menu
  let shMenu = ss.getSheetByName(SHEET_MENU);
  if (!shMenu) {
    shMenu = ss.insertSheet(SHEET_MENU);
    shMenu.getRange("A1:F1").setValues([[
      "id", "nama", "harga", "status", "deskripsi", "foto_url"
    ]]);
    shMenu.getRange("A2:F4").setValues([
      [
        "M01",
        "Nasi Ayam Bakar",
        HARGA_TETAP_PORSI,
        "Tersedia",
        "Nasi putih hangat, paha/dada ayam bakar bumbu kecap manis gurih, tempe goreng, lalapan kol segar, dan sambal.",
        ""
      ],
      [
        "M02",
        "Nasi Ayam Goreng",
        HARGA_TETAP_PORSI,
        "Tersedia",
        "Nasi putih hangat, ayam goreng kremes keemasan, tempe goreng, kol goreng renyah, dan sambal khas warung.",
        ""
      ],
      [
        "M03",
        "Paket Katering / Acara",
        HARGA_TETAP_PORSI,
        "Tersedia",
        "Pesanan rombongan untuk acara kampus, rapat, atau akhir pekan (minimal 10 porsi). Pilih campur, bakar saja, atau goreng saja.",
        ""
      ]
    ]);
    shMenu.getRange("A1:F1").setFontWeight("bold").setBackground("#F5E6E6");
    shMenu.autoResizeColumns(1, 6);
  } else if (shMenu.getLastRow() >= 2) {
    // Tambahkan M03 (Paket Katering) bila belum ada
    const ids = shMenu.getRange(2, 1, shMenu.getLastRow() - 1, 1).getValues().map(function (r) {
      return String(r[0]).trim();
    });
    if (ids.indexOf("M03") === -1) {
      shMenu.appendRow([
        "M03",
        "Paket Katering / Acara",
        HARGA_TETAP_PORSI,
        "Tersedia",
        "Pesanan rombongan untuk acara kampus, rapat, atau akhir pekan (minimal 10 porsi). Pilih campur, bakar saja, atau goreng saja.",
        ""
      ]);
    }
  }

  // 2. Tab Stok
  let shStok = ss.getSheetByName(SHEET_STOK);
  if (!shStok) {
    shStok = ss.insertSheet(SHEET_STOK);
    shStok.getRange("A1:F1").setValues([[
      "id", "nama_bahan", "jumlah", "satuan", "batas_min", "terakhir_update"
    ]]);
    const nowStr = formatWaktuWib_(new Date(), "dd/MM/yyyy HH:mm");
    shStok.getRange("A2:F4").setValues([
      ["S01", "Daging Ayam", 15, "kg", 5, nowStr],
      ["S02", "Beras", 20, "kg", 5, nowStr],
      ["S03", "Cabai & Bumbu", 4, "kg", 1, nowStr]
    ]);
    shStok.getRange("A1:F1").setFontWeight("bold").setBackground("#F5E6E6");
    shStok.autoResizeColumns(1, 6);
  }

  // 3. Tab Orders (termasuk kolom no_wa & catatan)
  let shOrders = ss.getSheetByName(SHEET_ORDERS);
  if (!shOrders) {
    shOrders = ss.insertSheet(SHEET_ORDERS);
    shOrders.getRange("A1:L1").setValues([[
      "kode_order", "tanggal", "waktu", "nama_pemesan", "rincian_pesanan",
      "total_porsi", "total_harga", "cara_ambil", "rencana_bayar", "status",
      "no_wa", "catatan"
    ]]);
    shOrders.getRange("A1:L1").setFontWeight("bold").setBackground("#F5E6E6");
    shOrders.autoResizeColumns(1, 12);
  } else {
    if (!String(shOrders.getRange("K1").getValue() || "").trim()) {
      shOrders.getRange("K1").setValue("no_wa").setFontWeight("bold").setBackground("#F5E6E6");
    }
    if (!String(shOrders.getRange("L1").getValue() || "").trim()) {
      shOrders.getRange("L1").setValue("catatan").setFontWeight("bold").setBackground("#F5E6E6");
    }
  }

  // Hapus Sheet1 bawaan bila kosong
  const defaultSheet = ss.getSheetByName("Sheet1");
  if (defaultSheet && ss.getSheets().length > 3 && defaultSheet.getLastRow() === 0) {
    ss.deleteSheet(defaultSheet);
  }

  // Inisialisasi PropertiesService jika belum terisi
  const props = PropertiesService.getScriptProperties();
  const defaults = {
    OWNER_PIN: DEFAULT_OWNER_PIN,
    WA_WARUNG: DEFAULT_WA_WARUNG,
    NAMA_WARUNG: DEFAULT_NAMA_WARUNG,
    JAM_BUKA: DEFAULT_JAM_BUKA,
    ALAMAT_SINGKAT: DEFAULT_ALAMAT,
    STATUS_TOKO: "BUKA",
    MAPS_URL: DEFAULT_MAPS_URL
  };
  Object.keys(defaults).forEach(function (key) {
    if (!props.getProperty(key)) {
      props.setProperty(key, defaults[key]);
    }
  });

  Logger.log("Setup & migrasi database v2.0 selesai.");
}

/**
 * Helper cepat untuk mengganti pengaturan warung dari editor Apps Script.
 */
function konfigurasiWarung() {
  const props = PropertiesService.getScriptProperties();
  props.setProperties({
    OWNER_PIN: "231001",        // Ganti dengan PIN rahasia pemilik
    WA_WARUNG: "6281234567890", // Ganti dengan nomor WhatsApp Business warung (628...)
    NAMA_WARUNG: DEFAULT_NAMA_WARUNG,
    JAM_BUKA: DEFAULT_JAM_BUKA,
    ALAMAT_SINGKAT: DEFAULT_ALAMAT,
    MAPS_URL: DEFAULT_MAPS_URL
  });
  Logger.log("Konfigurasi warung berhasil disimpan.");
}

/**
 * Endpoint HTTP GET (CORS-ready JSON API).
 * - ?action=health  -> Cek status API
 * - ?action=catalog (default) -> Mengembalikan data publik warung & menu
 */
function doGet(e) {
  try {
    const params = (e && e.parameter) ? e.parameter : {};
    const action = String(params.action || "catalog").trim();

    if (action === "health") {
      return jsonResponse_({ ok: true, service: "katalog-warung-api", version: "2.0" });
    }
    if (action === "catalog") {
      return jsonResponse_(getPublicCatalog());
    }
    return jsonResponse_({ ok: false, error: "Action GET tidak dikenali." });
  } catch (err) {
    return jsonResponse_({ ok: false, error: err && err.message ? err.message : String(err) });
  }
}

/**
 * Endpoint HTTP POST (menerima Content-Type: text/plain agar tanpa CORS preflight).
 */
function doPost(e) {
  try {
    const raw = (e && e.postData && e.postData.contents) ? e.postData.contents : "{}";
    const body = JSON.parse(raw);
    const action = String(body.action || "").trim();

    if (action === "submitOrder") {
      return jsonResponse_(submitOrder(body));
    }
    if (action === "ownerDashboard") {
      return jsonResponse_(getOwnerDashboard(body.pin));
    }
    if (action === "toggleStoreStatus") {
      return jsonResponse_(toggleStoreStatus(body.pin));
    }
    if (action === "toggleMenuStatus") {
      return jsonResponse_(toggleMenuStatus(body.pin, body.menuId));
    }
    if (action === "updateStockDelta") {
      return jsonResponse_(updateStockDelta(body.pin, body.stokId, body.delta));
    }
    if (action === "updateOrderStatus") {
      return jsonResponse_(updateOrderStatus(body.pin, body.rowNum, body.status));
    }
    if (action === "toggleOrderStatus") {
      return jsonResponse_(toggleOrderStatus(body.pin, body.rowNum));
    }

    return jsonResponse_({ ok: false, error: "Action POST tidak dikenali." });
  } catch (err) {
    return jsonResponse_({ ok: false, error: err && err.message ? err.message : String(err) });
  }
}

function jsonResponse_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function getWarungPublicInfo_() {
  const props = PropertiesService.getScriptProperties();
  const statusRaw = String(props.getProperty("STATUS_TOKO") || "BUKA").trim().toUpperCase();
  return {
    nama: props.getProperty("NAMA_WARUNG") || DEFAULT_NAMA_WARUNG,
    alamat: props.getProperty("ALAMAT_SINGKAT") || DEFAULT_ALAMAT,
    jamBuka: props.getProperty("JAM_BUKA") || DEFAULT_JAM_BUKA,
    statusToko: statusRaw === "TUTUP" ? "TUTUP" : "BUKA",
    mapsUrl: props.getProperty("MAPS_URL") || DEFAULT_MAPS_URL
  };
}

/**
 * Mengambil data publik katalog (HANYA info warung & tab Menu).
 * TIDAK mengirim isi tab Orders, Stok, WA warung/pembeli, maupun PIN.
 */
function getPublicCatalog() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const shMenu = ss.getSheetByName(SHEET_MENU);
  const menus = [];

  if (shMenu && shMenu.getLastRow() >= 2) {
    const rows = shMenu.getRange(2, 1, shMenu.getLastRow() - 1, 6).getValues();
    rows.forEach(function (r) {
      if (r[0] && r[1]) {
        const id = String(r[0]).trim();
        const rawUrl = String(r[5] || "").trim();
        // Abaikan link viewer Google Drive (/view) agar frontend otomatis pakai foto lokal yang tajam
        const safeDirectUrl = (rawUrl && /^https?:\/\//i.test(rawUrl) && rawUrl.indexOf("drive.google.com/file/") === -1)
          ? rawUrl
          : "";
        menus.push({
          id: id,
          nama: String(r[1]).trim(),
          harga: Number(r[2]) || HARGA_TETAP_PORSI,
          status: String(r[3] || "Tersedia").trim(),
          deskripsi: String(r[4] || "").trim(),
          foto_url: safeDirectUrl,
          isCatering: id === "M03" || String(r[1]).toLowerCase().indexOf("katering") >= 0
        });
      }
    });
  }

  return {
    ok: true,
    warung: getWarungPublicInfo_(),
    menus: menus
  };
}

/**
 * Mencatat pesanan baru dengan validasi server (status toko, status menu,
 * min 10 porsi katering, hitung ulang harga Rp10.000, LockService).
 */
function submitOrder(payload) {
  const warung = getWarungPublicInfo_();
  if (warung.statusToko === "TUTUP") {
    throw new Error("Maaf, warung sedang TUTUP. Silakan pesan kembali saat warung buka.");
  }
  if (!payload || !String(payload.namaPemesan || "").trim()) {
    throw new Error("Nama singkat pemesan wajib diisi.");
  }
  const noWaPemesan = normalizeWaNumber_(payload.noWaPemesan);
  if (!noWaPemesan) {
    throw new Error("Nomor WhatsApp pemesan wajib diisi dengan format benar (contoh: 081234567890).");
  }
  if (!Array.isArray(payload.items) || payload.items.length === 0) {
    throw new Error("Pilih minimal 1 porsi menu terlebih dahulu.");
  }

  const allowedAmbil = [
    "Ambil Sendiri",
    "Ojek Lokal Arahan Warung",
    "Ojek Pilihan Sendiri"
  ];
  const allowedBayar = ["Tunai", "Transfer", "QRIS"];
  const allowedSambal = ["Sedang", "Pedas"];
  const allowedKatering = ["Campur Bakar & Goreng", "Ayam Bakar Saja", "Ayam Goreng Saja"];

  const caraAmbil = allowedAmbil.indexOf(payload.caraAmbil) >= 0 ? payload.caraAmbil : "Ambil Sendiri";
  const rencanaBayar = allowedBayar.indexOf(payload.rencanaBayar) >= 0 ? payload.rencanaBayar : "Tunai";
  const namaPemesan = String(payload.namaPemesan).trim().slice(0, 60);
  const catatan = String(payload.catatan || "").trim().slice(0, 140) || "-";

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);

  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const shOrders = ss.getSheetByName(SHEET_ORDERS);
    if (!shOrders) {
      throw new Error("Tab Orders belum siap. Jalankan setupSheets() terlebih dahulu.");
    }

    const catalog = getPublicCatalog();
    const menuById = {};
    catalog.menus.forEach(function (m) { menuById[m.id] = m; });

    let totalPorsi = 0;
    let totalHarga = 0;
    const rincianLines = [];

    payload.items.forEach(function (item) {
      const id = String(item.id || "").trim();
      const qty = Math.max(0, Math.min(500, parseInt(item.qty, 10) || 0));
      const menu = menuById[id];

      if (qty <= 0) return;
      if (!menu) {
        throw new Error("Menu tidak ditemukan di katalog.");
      }
      if (menu.status !== "Tersedia") {
        throw new Error("Menu \"" + menu.nama + "\" sedang Habis dan tidak dapat dipesan.");
      }
      if (menu.isCatering && qty < MIN_PORSI_KATERING) {
        throw new Error(menu.nama + " minimal pemesanan " + MIN_PORSI_KATERING + " porsi.");
      }

      const hargaSatuan = Number(menu.harga) || HARGA_TETAP_PORSI;
      const subtotal = qty * hargaSatuan;
      totalPorsi += qty;
      totalHarga += subtotal;

      if (menu.isCatering) {
        const paket = allowedKatering.indexOf(item.varian) >= 0 ? item.varian : "Campur Bakar & Goreng";
        const sambal = allowedSambal.indexOf(item.sambal) >= 0 ? item.sambal : "Sedang";
        rincianLines.push(qty + "x " + menu.nama + " (" + paket + ", Sambal " + sambal + ") = Rp" + formatRupiah_(subtotal));
      } else {
        const sambal = allowedSambal.indexOf(item.sambal) >= 0 ? item.sambal : "Sedang";
        rincianLines.push(qty + "x " + menu.nama + " (Sambal " + sambal + ") = Rp" + formatRupiah_(subtotal));
      }
    });

    if (totalPorsi === 0) {
      throw new Error("Tidak ada porsi valid yang dipilih.");
    }

    const now = new Date();
    const tglStr = formatWaktuWib_(now, "yyyy-MM-dd");
    const jamStr = formatWaktuWib_(now, "HH:mm");

    let orderHariIni = 0;
    if (shOrders.getLastRow() >= 2) {
      const tglCols = shOrders.getRange(2, 2, shOrders.getLastRow() - 1, 1).getDisplayValues();
      tglCols.forEach(function (row) {
        if (String(row[0]).trim() === tglStr) orderHariIni++;
      });
    }
    const kodeOrder = "#" + String(orderHariIni + 1).padStart(2, "0");
    const rincianText = rincianLines.join("; ");

    if (!String(shOrders.getRange("K1").getValue() || "").trim()) {
      shOrders.getRange("K1").setValue("no_wa");
    }
    if (!String(shOrders.getRange("L1").getValue() || "").trim()) {
      shOrders.getRange("L1").setValue("catatan");
    }

    shOrders.appendRow([
      kodeOrder,
      tglStr,
      jamStr,
      namaPemesan,
      rincianText,
      totalPorsi,
      totalHarga,
      caraAmbil,
      rencanaBayar,
      "Diproses",
      noWaPemesan,
      catatan
    ]);

    const props = PropertiesService.getScriptProperties();
    const waWarung = String(props.getProperty("WA_WARUNG") || DEFAULT_WA_WARUNG).replace(/[^0-9]/g, "");

    const pesanLines = [
      "Halo *" + warung.nama + "*, saya mau pesan:",
      "Kode Antrean: *" + kodeOrder + "*",
      "Nama: *" + namaPemesan + "*",
      "",
      "*Rincian Pesanan:*",
      rincianLines.map(function (l) { return "- " + l; }).join("\n"),
      "",
      "Total: *" + totalPorsi + " porsi (Rp" + formatRupiah_(totalHarga) + ")*",
      "Cara Ambil: *" + caraAmbil + "*",
      "Rencana Bayar: *" + rencanaBayar + "*",
      catatan !== "-" ? "Catatan: " + catatan : "",
      "",
      "Mohon konfirmasi kesepakatan pengambilan & pembayaran di chat ini ya. Terima kasih."
    ].filter(function (line, idx, arr) {
      return !(line === "" && arr[idx - 1] === "");
    });

    const pesanWa = pesanLines.join("\n");
    const waUrl = "https://wa.me/" + waWarung + "?text=" + encodeURIComponent(pesanWa);

    return {
      ok: true,
      kodeOrder: kodeOrder,
      tanggal: tglStr,
      waktu: jamStr,
      totalPorsi: totalPorsi,
      totalHarga: totalHarga,
      status: "Diproses",
      waUrl: waUrl,
      pesanWa: pesanWa
    };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Verifikasi PIN Pemilik di server + proteksi kunci sementara 15 menit setelah 5x gagal.
 */
function verifyOwnerPin(pin) {
  const props = PropertiesService.getScriptProperties();
  const now = Date.now();
  const lockUntil = Number(props.getProperty("OWNER_LOCK_UNTIL") || 0);
  if (lockUntil > now) {
    const sisaMenit = Math.ceil((lockUntil - now) / 60000);
    throw new Error("Terlalu banyak percobaan PIN salah. Coba lagi dalam " + sisaMenit + " menit.");
  }

  const savedPin = String(props.getProperty("OWNER_PIN") || DEFAULT_OWNER_PIN).trim();
  const inputPin = String(pin == null ? "" : pin).trim();

  if (!inputPin || inputPin !== savedPin) {
    const fails = Number(props.getProperty("OWNER_FAIL_COUNT") || 0) + 1;
    if (fails >= MAX_PIN_ATTEMPTS) {
      props.setProperty("OWNER_LOCK_UNTIL", String(now + LOCKOUT_MS));
      props.setProperty("OWNER_FAIL_COUNT", "0");
      throw new Error("PIN salah 5 kali. Panel dikunci sementara selama 15 menit.");
    }
    props.setProperty("OWNER_FAIL_COUNT", String(fails));
    throw new Error("PIN Pemilik salah. Sisa percobaan: " + (MAX_PIN_ATTEMPTS - fails) + " kali.");
  }

  props.deleteProperty("OWNER_FAIL_COUNT");
  props.deleteProperty("OWNER_LOCK_UNTIL");
  return true;
}

/**
 * Mengambil seluruh data Panel Pemilik termasuk rekap harian per menu.
 */
function getOwnerDashboard(pin) {
  verifyOwnerPin(pin);

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const catalog = getPublicCatalog();

  // 1. Stok bahan
  const shStok = ss.getSheetByName(SHEET_STOK);
  const stokList = [];
  if (shStok && shStok.getLastRow() >= 2) {
    const sRows = shStok.getRange(2, 1, shStok.getLastRow() - 1, 6).getValues();
    sRows.forEach(function (r) {
      if (r[0]) {
        stokList.push({
          id: String(r[0]).trim(),
          nama_bahan: String(r[1] || "").trim(),
          jumlah: Number(r[2]) || 0,
          satuan: String(r[3] || "").trim(),
          batas_min: Number(r[4]) || 0,
          terakhir_update: String(r[5] || "").trim()
        });
      }
    });
  }

  // 2. Order hari ini & rekap per menu
  const shOrders = ss.getSheetByName(SHEET_ORDERS);
  const todayStr = formatWaktuWib_(new Date(), "yyyy-MM-dd");
  const ordersToday = [];
  let totalPorsiHariIni = 0;
  let totalPemasukanHariIni = 0;
  const perMenuMap = {};

  if (shOrders && shOrders.getLastRow() >= 2) {
    const oVals = shOrders.getRange(2, 1, shOrders.getLastRow() - 1, 12).getValues();
    const oDisp = shOrders.getRange(2, 1, shOrders.getLastRow() - 1, 12).getDisplayValues();

    oVals.forEach(function (r, idx) {
      const tglCell = String(oDisp[idx][1]).trim();
      if (tglCell === todayStr) {
        const porsi = Number(r[5]) || 0;
        const harga = Number(r[6]) || 0;
        const rincian = String(r[4] || "").trim();

        totalPorsiHariIni += porsi;
        totalPemasukanHariIni += harga;

        // Parsing rincian per menu: "2x Nasi Ayam Bakar (Sambal Pedas) = Rp20.000; ..."
        rincian.split(";").forEach(function (part) {
          const m = part.trim().match(/^(\d+)x\s+([^(]+?)(?:\s*\(|=)/);
          if (m) {
            const q = parseInt(m[1], 10) || 0;
            const mName = m[2].trim();
            if (!perMenuMap[mName]) perMenuMap[mName] = { nama: mName, porsi: 0, pemasukan: 0 };
            perMenuMap[mName].porsi += q;
            perMenuMap[mName].pemasukan += q * HARGA_TETAP_PORSI;
          }
        });

        const orderObj = {
          rowNum: idx + 2,
          kodeOrder: String(r[0]).trim(),
          waktu: String(oDisp[idx][2]).trim(),
          namaPemesan: String(r[3]).trim(),
          rincian: rincian,
          totalPorsi: porsi,
          totalHarga: harga,
          caraAmbil: String(r[7]).trim(),
          rencanaBayar: String(r[8]).trim(),
          status: String(r[9] || "Diproses").trim(),
          noWa: normalizeWaNumber_(oDisp[idx][10]),
          catatan: String(oDisp[idx][11] || "").trim()
        };
        orderObj.notifWaUrl = buildReadyWaUrl_(catalog.warung.nama, orderObj);
        ordersToday.push(orderObj);
      }
    });
  }

  ordersToday.reverse();
  const perMenuList = Object.keys(perMenuMap).map(function (k) { return perMenuMap[k]; })
    .sort(function (a, b) { return b.porsi - a.porsi; });

  return {
    ok: true,
    warung: catalog.warung,
    menus: catalog.menus,
    stok: stokList,
    orders: ordersToday,
    rekap: {
      tanggal: todayStr,
      totalPorsi: totalPorsiHariIni,
      totalPemasukan: totalPemasukanHariIni,
      jumlahOrder: ordersToday.length,
      perMenu: perMenuList
    }
  };
}

/**
 * Mengubah status toko BUKA <-> TUTUP (1 ketuk dari Panel Pemilik).
 */
function toggleStoreStatus(pin) {
  verifyOwnerPin(pin);
  const props = PropertiesService.getScriptProperties();
  const cur = String(props.getProperty("STATUS_TOKO") || "BUKA").trim().toUpperCase();
  const next = cur === "TUTUP" ? "BUKA" : "TUTUP";
  props.setProperty("STATUS_TOKO", next);
  return getOwnerDashboard(pin);
}

/**
 * Mengubah status menu Tersedia <-> Habis.
 */
function toggleMenuStatus(pin, menuId) {
  verifyOwnerPin(pin);
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const shMenu = ss.getSheetByName(SHEET_MENU);
  if (!shMenu || shMenu.getLastRow() < 2) {
    throw new Error("Tab Menu kosong.");
  }
  const rows = shMenu.getRange(2, 1, shMenu.getLastRow() - 1, 4).getValues();
  for (let i = 0; i < rows.length; i++) {
    if (String(rows[i][0]).trim() === String(menuId).trim()) {
      const nextStatus = String(rows[i][3]).trim() === "Tersedia" ? "Habis" : "Tersedia";
      shMenu.getRange(i + 2, 4).setValue(nextStatus);
      return getOwnerDashboard(pin);
    }
  }
  throw new Error("Menu tidak ditemukan.");
}

/**
 * Menambah atau mengurangi stok bahan secara manual (+ / -).
 */
function updateStockDelta(pin, stokId, delta) {
  verifyOwnerPin(pin);
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const shStok = ss.getSheetByName(SHEET_STOK);
  if (!shStok || shStok.getLastRow() < 2) {
    throw new Error("Tab Stok kosong.");
  }
  const change = Number(delta);
  if (isNaN(change) || change === 0) {
    throw new Error("Perubahan stok tidak valid.");
  }
  const rows = shStok.getRange(2, 1, shStok.getLastRow() - 1, 3).getValues();
  const nowStr = formatWaktuWib_(new Date(), "dd/MM/yyyy HH:mm");
  for (let i = 0; i < rows.length; i++) {
    if (String(rows[i][0]).trim() === String(stokId).trim()) {
      const nextQty = Math.max(0, (Number(rows[i][2]) || 0) + change);
      shStok.getRange(i + 2, 3).setValue(nextQty);
      shStok.getRange(i + 2, 6).setValue(nowStr);
      return getOwnerDashboard(pin);
    }
  }
  throw new Error("Bahan stok tidak ditemukan.");
}

/**
 * Memperbarui status order ke "Diproses", "Siap Ambil", atau "Selesai".
 * Jika berubah menjadi "Siap Ambil", mengembalikan tautan notifikasi WA pemesan.
 */
function updateOrderStatus(pin, rowNum, newStatus) {
  verifyOwnerPin(pin);
  const allowed = ["Diproses", "Siap Ambil", "Selesai"];
  const targetStatus = allowed.indexOf(newStatus) >= 0 ? newStatus : "Siap Ambil";

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const shOrders = ss.getSheetByName(SHEET_ORDERS);
  const row = parseInt(rowNum, 10);
  if (!shOrders || isNaN(row) || row < 2 || row > shOrders.getLastRow()) {
    throw new Error("Baris pesanan tidak valid.");
  }

  shOrders.getRange(row, 10).setValue(targetStatus);
  const dashboard = getOwnerDashboard(pin);
  let notifiedOrder = null;

  if (targetStatus === "Siap Ambil") {
    const vals = shOrders.getRange(row, 1, 1, 12).getValues()[0];
    const disp = shOrders.getRange(row, 1, 1, 12).getDisplayValues()[0];
    const orderInfo = {
      rowNum: row,
      kodeOrder: String(vals[0]).trim(),
      namaPemesan: String(vals[3]).trim(),
      rincian: String(vals[4]).trim(),
      totalPorsi: Number(vals[5]) || 0,
      totalHarga: Number(vals[6]) || 0,
      caraAmbil: String(vals[7]).trim(),
      rencanaBayar: String(vals[8]).trim(),
      noWa: normalizeWaNumber_(disp[10]),
      catatan: String(disp[11] || "").trim()
    };
    notifiedOrder = {
      kodeOrder: orderInfo.kodeOrder,
      namaPemesan: orderInfo.namaPemesan,
      noWa: orderInfo.noWa,
      newStatus: targetStatus,
      notifWaUrl: buildReadyWaUrl_(dashboard.warung.nama, orderInfo)
    };
  }

  dashboard.notifiedOrder = notifiedOrder;
  return dashboard;
}

/**
 * Alias kompatibel untuk mengubah status Diproses <-> Siap Ambil.
 */
function toggleOrderStatus(pin, rowNum) {
  verifyOwnerPin(pin);
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const shOrders = ss.getSheetByName(SHEET_ORDERS);
  const row = parseInt(rowNum, 10);
  if (!shOrders || isNaN(row) || row < 2 || row > shOrders.getLastRow()) {
    throw new Error("Baris pesanan tidak valid.");
  }
  const cur = String(shOrders.getRange(row, 10).getValue()).trim();
  return updateOrderStatus(pin, row, cur === "Siap Ambil" ? "Diproses" : "Siap Ambil");
}

function normalizeWaNumber_(raw) {
  let digits = String(raw == null ? "" : raw).replace(/[^0-9]/g, "");
  if (!digits) return "";
  if (digits.indexOf("0") === 0) {
    digits = "62" + digits.slice(1);
  } else if (digits.indexOf("8") === 0) {
    digits = "62" + digits;
  }
  if (digits.length < 10 || digits.length > 15) return "";
  return digits;
}

function buildReadyWaUrl_(namaWarung, order) {
  const lines = [
    "Halo *" + order.namaPemesan + "*, pesanan Anda di *" + namaWarung + "* sudah *SIAP DIAMBIL*!",
    "",
    "Kode Antrean: *" + order.kodeOrder + "*",
    "Rincian: " + order.rincian,
    "Total: *" + order.totalPorsi + " porsi (Rp" + formatRupiah_(order.totalHarga) + ")*",
    "Cara Ambil: *" + order.caraAmbil + "*",
    "Rencana Bayar: *" + order.rencanaBayar + "*",
    "",
    "Silakan segera diambil atau koordinasikan dengan ojek pilihan Anda. Terima kasih!"
  ];
  const targetPhone = order.noWa ? order.noWa : "";
  return "https://wa.me/" + targetPhone + "?text=" + encodeURIComponent(lines.join("\n"));
}

function formatWaktuWib_(dateObj, pattern) {
  return Utilities.formatDate(dateObj, "Asia/Jakarta", pattern);
}

function formatRupiah_(angka) {
  return Number(angka || 0).toLocaleString("id-ID");
}
