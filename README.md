# JOGJA LIFE

Simulator kehidupan 3D open-world berbasis browser berlatar skala 1:1 Yogyakarta (Condongcatur, Ringroad Utara, Pakuwon Mall, Simpang Kentungan, Jl. Kaliurang, Balairung & Bundaran UGM, Jl. Affandi/Gejayan, Jl. Colombo, Jl. Sudirman, Monumen Tugu Pal Putih, hingga Koridor Jl. Malioboro).

## Fitur Utama

- **Peta Open-World 1:1 Yogyakarta (~4,2 km x 4,2 km):** Dilengkapi streaming chunk dinamis dan distance culling (preset Grafik Rendah 56m untuk hemat RAM <= 4 GB, Sedang 95m, Tinggi 155m).
- **Yamaha RX-King 2-Tak:** Setang dan roda depan berbelok 26 derajat, kemiringan badan saat menikung, asap knalpot 2-tak, kaki kiri turun saat berhenti, klakson (`K`), lampu depan (`L`), sein kiri/kanan (`Z`/`X`), serta servis, cuci, cat ulang 5 warna, dan 3 upgrade performa di Bengkel Motor Pak Budi.
- **Simulasi Kehidupan & Ekonomi Lokal:** Lapar, Energi, Kebersihan, Mood, uang tunai & saldo bank (Rp), Warung Bu Sari (dengan sistem keakraban & diskon 15%), Kedai Kopi, Gerobak Bakso, SPBU Baranaga, Minimarket & ATM, interior 3D Kos Condongcatur, Tas Bekal (`I`), dan simpan otomatis di IndexedDB.
- **Pekerjaan & Progresi Bab 1 sampai Bab 4:** Order kurir paket dan ojol bonceng penumpang (`J`), deteksi otomatis penemuan landmark Yogyakarta, lalu lintas lajur kiri ber-supir (Angkot, Pikap, Skutik, Bus TransJogja) yang mematuhi lampu lalu lintas aktif.
- **Cuaca & Siklus Waktu:** Hujan basah dengan genangan reflektif beriak, sehabis hujan, dan cerah, beserta siklus Pagi, Siang, Sore, dan Malam.

## Kontrol Utama

- `WASD` + `Shift`: Jalan / lari (atau gas, rem, belok saat naik motor)
- `F`: Naik / turun Yamaha RX-King
- `E`: Interaksi dengan toko, warga, kursi, pintu kos, atau jemput/antar order
- `M`: Peta Taktis 1:1 Yogyakarta & Pindah Cepat bersama RX-King
- `J`: Papan Order Kurir/Ojol & Target Bab 1 sampai Bab 4
- `I`: Tas Bekal
- `Tab`: Status, Pengaturan Grafik/RAM, & Simpan Lokal
- `C`: Ganti kamera (Orang Ketiga / Orang Pertama atau Kokpit Motor)
- `G`: Ganti cuaca (`Hujan Basah` / `Sehabis Hujan` / `Cerah`)
- `Z` / `X` / `K` / `L`: Sein kiri, sein kanan, klakson, lampu depan motor

## Menjalankan Secara Lokal

Membutuhkan **Node.js 18+**:

```bash
npm install
npm run dev
```

Build produksi web:

```bash
npm run build
```

## Menjalankan & Build Aplikasi Desktop Offline (Linux / Windows / macOS)

Game ini bisa dijalankan sebagai aplikasi desktop 100% offline (tanpa browser, tekan `F11` untuk layar penuh):

```bash
# Jalankan langsung di jendela desktop offline
npm run desktop:run

# Build file portable Linux (.AppImage) ke folder release/
npm run desktop:build:linux

# Build file portable Windows (.exe) ke folder release/
npm run desktop:build:win
```

## Deploy (Vercel / Cloudflare Pages / Netlify)

Proyek ini adalah aplikasi statis Vite tanpa backend (penyimpanan game lokal di browser via IndexedDB):

- **Build command:** `npm run build`
- **Output directory:** `dist`

## Kredit Aset

Lihat [ASSETS_CREDITS.md](ASSETS_CREDITS.md) untuk daftar lengkap aset 3D dan tekstur PBR CC0 yang digunakan.
