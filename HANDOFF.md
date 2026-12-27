# JOGJA LIFE: Project Handoff Guide

Dokumen ini berisi seluruh konteks teknis, preferensi pengguna, progres fitur, dan catatan penting agar agen di sesi atau akun baru dapat langsung melanjutkan pengembangan **JOGJA LIFE** tanpa kehilangan konteks.

---

## 1. Ringkasan Proyek & Lokasi File

- **Judul:** JOGJA LIFE (Simulasi Kehidupan 3D Open-World berlatar Condongcatur & Koridor Jakal, Sleman, D.I. Yogyakarta)
- **Folder Proyek:** `/home/gunturaa/Documents/jogja-life`
- **Dokumen GDD Utama:** `/home/gunturaa/Downloads/JOGJA_LIFE_GDD.md`
- **Panduan Desain & Palet WCAG AA:** `DESIGN.md`
- **Kredit & Lisensi Aset 3D:** `ASSETS_CREDITS.md`
- **Sumber Aset Eksternal:**
  - `https://github.com/PandhuWibowo/asia-3d-assets` (bangunan, karakter Rocketbox 80-tulang, kendaraan, properti, tekstur CC0 Poly Haven)
  - Yamaha RX-King 2-Tak milik pengguna (sudah dioptimasi dari 42,6 MB ke 5,24 MB di `public/assets/models/rx_king.glb`)

---

## 2. Tech Stack & Batasan Lingkungan

- **Node.js:** `v18.19.1` (JANGAN upgrade ke Vite 6+ karena butuh Node 20+).
- **Stack:** Vite 5 (`^5.4.11`), React 18, TypeScript 5.6, Three.js `0.169`, `@react-three/fiber@8`, `@react-three/drei@9`, `@react-three/rapier@1.5`, Zustand `4.5`.
- **Perintah Utama:**
  - Dev server: `npm run dev` (`http://127.0.0.1:5173/`)
  - Build produksi: `npm run build` (`tsc --noEmit && vite build`)

---

## 3. Preferensi Pengguna & Arah Visual (Wajib Dipertahankan)

1. **Bahasa:** Bahasa Indonesia alami untuk seluruh UI dan komunikasi. Hindari simbol em dash (`—`) dan hindari dekorasi AI generik (`antislop` mode **DURING**).
2. **HUD Minimalis Berbasis Ikon:** Jangan penuhi layar dengan teks panjang. Gunakan tombol ikon 44x44px dengan huruf pintasan kecil di sudut (`C`, `Tab`, `J`, `M`, `I`, `G`, `H`, `L`, `Z`, `K`, `X`) dan palet WCAG AA dari `DESIGN.md` (`#1B1917`, `#24211E`, `#F5F0E6`, `#C7BFB2`, aksen terakota `#E07A47`).
3. **Ramah RAM Kecil (<= 4 GB):** Semua model GLB besar sudah dikompresi WebP. Preset grafis `Low / Medium / High` otomatis mendeteksi `navigator.deviceMemory <= 4` menjadi `low` dan disimpan di `localStorage`. Jangan tambah render pass berat (hanya boleh 1 `<MeshReflectorMaterial>` untuk seluruh genangan jalan).
4. **Protagonis:** Karakter anak muda bergaya streetwear hoodie arang gelap (`player_body.glb` + `player_jacket.glb` + `player_hair.glb` + hood/tali kurva yang pas dengan kontur jaket).
5. **Motor Utama:** Yamaha RX-King 2-Tak dengan setang & roda depan ikut berbelok di sumbu rake 26 derajat, roda berputar, badan miring saat belok, asap knalpot 2-tak tipis, kaki kiri turun menapak aspal saat berhenti (`< 0.45 m/s`), kamera chase halus natural, klakson (`K`), lampu depan (`L`), dan lampu sein kiri/kanan (`Z`/`X`).

---

## 4. Fitur yang Sudah Jadi (Status: v1.0 Lengkap & Terverifikasi Browser)

### MVP v0.1 (Milestone 1 sampai 6: Terverifikasi Build & Browser)
- **Karakter & Kamera:** Gerak WASD + Shift lari, kamera 3P orbit anti-tembus dinding (Rapier raycast) + 1P (`C`), duduk di kursi warung (`E`).
- **Yamaha RX-King 2-Tak:** Naik/turun (`F`), fisika gas/rem/belok/handbrake, audio mesin 2-tak & hujan (`SoundEngine.ts`), BBM berkurang saat dipakai & bisa diisi di SPBU Baranaga.
- **Distrik Condongcatur PBR & Cuaca Basah:** Perempatan zebra cross, 17 bangunan/properti dengan collider, tekstur PBR CC0 Poly Haven, efek jalan basah, genangan reflektif beriak saat hujan (`WetWaterSystem.tsx`), siklus Pagi/Siang/Sore/Malam (`TimeManager.tsx`).
- **Simulasi Hidup & Save Lokal:** Kas tunai & saldo bank (Rp), Lapar/Energi/Kebersihan/Mood, simpan otomatis ke IndexedDB (`jogja_life_db` di `saveManager.ts`).
- **NPC & Lalu Lintas Lajur Kiri:** Pejalan kaki di trotoar (`NpcManager.tsx`) + Angkot 07, Mobil Pikap, dan Skutik Maxi melintas di lajur kiri (`TrafficManager.tsx`), lengkap dengan **supir duduk di setir kanan** pada Angkot/Pikap dan **pengendara ojol berhelm yang menurunkan kaki kiri saat berhenti** pada Skutik Maxi (`TrafficDriver.tsx`).
- **Kerja Kurir (`J`), Bab 1 *Pendatang Baru*, & Peta (`M`):** 5 rute kurir paket, 4 target pembuka (bonus Rp50.000), peta SVG penuh + radar mini-map kanan atas.

### Pembaruan v0.2 (Terpasang & Lulus `npm run build`)
- **Tas Bekal / Inventori (`I`):** `src/data/items/items.ts`, `src/ui/inventory/InventoryModal.tsx`. Tombol `Ke Tas` tersedia di Warung, Kedai Kopi, dan Minimarket (termasuk bensin eceran 2-tak).
- **Bengkel Motor Pak Budi:** Servis Mesin 2-Tak (Rp25.000), Cuci Motor (Rp15.000), dan **Cat Ulang Tangki, Tepong, & Spakbor Depan RX-King 3D** dengan 5 pilihan warna (Hitam Standar, Merah Marun Klasik, Biru Cobra, Hijau Botol, Putih Mutiara, Rp35.000).
- **Ekonomi Kos & ATM:** Sewa Kos mingguan (7 hari Rp135.000) & bulanan (30 hari Rp500.000), ATM Minimarket setor/tarik tunai, serta **Bab 2: *Kehidupan Baru*** (bonus Rp75.000).
- **Lampu Merah Aktif, Klakson (`K`), & Lampu Sein (`Z`/`X`):** `TrafficLightController.tsx` & `trafficLightState.ts` mengendalikan 4 tiang lampu lalu lintas hidup di Perempatan Condongcatur yang dipatuhi lalu lintas NPC.
- **Order Ojol Penumpang (Bonceng RX-King):** `OjolPassengerMesh.tsx` & rute `ojol` di `deliveries.ts` memungkinkan pemain menjemput penumpang langsung dari atas RX-King (`E`) dan memboncengnya di jok belakang hingga tujuan.
- **Dialog & Keakraban NPC:** `dialogues.ts` & `NpcDialogueModal.tsx` dengan 3 pilihan obrolan; jika keakraban **Bu Sari** >= 25 (*Akrab*), Warung Bu Sari otomatis memberi **Diskon 15%**.
- **Interior Kamar Kos 3D:** `KosRoomInterior.tsx` di koordinat terisolasi `[0, 36, 0]` (kasur, meja belajar, lemari, pintu keluar), diakses lewat tombol `Masuk Kamar` di pintu Kos Condongcatur.
- **Layar Awal Open-World (`StartScreen.tsx`):** Layar judul PC di atas dunia 3D Condongcatur live, tombol `Lanjutkan Permainan` (membaca ringkasan Hari/Jam/Kas dari IndexedDB) atau `Mulai Bermain`, serta pemilih preset Grafik & Jarak Render (`Rendah Hemat RAM 56m`, `Sedang 95m`, `Tinggi 155m`) sejak detik pertama.
- **Upgrade Performa RX-King di Bengkel Pak Budi:** 3 upgrade permanen (tersimpan di IndexedDB): *Knalpot Racing & Porting Stage 1* (`Rp120.000`, top speed 128 km/jam & +18% akselerasi), *Stelan Karbu & Oli Samping Irit* (`Rp85.000`, -35% BBM & aus mesin), dan *Ban Touring Hujan* (`Rp65.000`, +22% rem & +12% belok).
- **Progresi Lengkap Bab 1 sampai Bab 4 & Penemuan Lokasi Otomatis:**
  - **Bab 1: Pendatang Baru** (+Rp50.000)
  - **Bab 2: Kehidupan Baru** (+Rp75.000)
  - **Bab 3: Mulai Berkembang** (+Rp125.000: akrab Bu Sari, kunjungi Kampus UGM, kunjungi Tugu Jogja, 3 order kurir/ojol)
  - **Bab 4: Hidup Sesuai Pilihan** (+Rp200.000: jelajahi Malioboro, kunjungi Pakuwon Mall, pasang 1 upgrade RX-King, total kas+bank >= Rp1.000.000)
- **Lalu Lintas & Pejalan Kaki Koridor 1:1:** 8 kendaraan lalu lintas (Angkot, Pikap, Skutik Ojol, Bus TransJogja) otomatis hadir di koridor aktif (Ringroad Utara, Jakal, Gejayan, Jl. Sudirman, Malioboro) plus pengunjung pejalan kaki beranimasi di Pakuwon Mall, Balairung UGM, Tugu Yogyakarta, dan Malioboro.
- **Efek Suara Lengkap (`SoundEngine.ts`):** Mesin RX-King 2-tak, hujan, klakson, chime transaksi Rupiah (`playCashChime`), dan chime pencapaian/bab (`playSuccessChime`).
- **Peta Open-World Yogyakarta Skala 1:1 Nyata (`~4.2 km × 4.2 km`, `v1.0`):** `JogjaRoadNetwork.ts`, `JogjaWorldStreamer.tsx`, dan `TuguMonumentMesh.tsx` membangun jaringan jalan nyata Yogyakarta berbasis proyeksi koordinat GPS OpenStreetMap (0,0 di Simpang Empat Condongcatur `18.5, 7.2`):
  - **Terminal Condongcatur (`18.5, -245`, 250m Utara via Jl. Anggajaya I):** Shelter kanopi, 2 bus TransJogja (`city_bus_lod1.glb`), angkot, Kopi Tuku, dan tenda pecel lele.
  - **Pakuwon Mall Yogyakarta (`340, 7.2`, 340m Timur di sisi selatan Ringroad Utara):** Model mal modern realistis `pakuwon_mall_lod1.glb`, JPO penyeberangan (`pedestrian_bridge_lod1.glb`), bus halte TransJogja, dan Fore Coffee.
  - **Ringroad Utara (`Jl. Padjajaran`, 1.92 km Barat-Timur, lebar 18.4 m):** Median tengah berkanstin hitam-putih + tanaman + lampu PJU ganda + 2 JPO hingga **Simpang Kentungan (`-1460, 7.2`, 1.48 km Barat)** lengkap dengan SPBU Kentungan & lampu merah.
  - **Jl. Kaliurang -> Balairung UGM (`-1460, 1270`) -> Bundaran UGM (`-1460, 1935`):** Model arsitektur kolonial-Jawa realistis `balairung_ugm_lod1.glb`, lapangan Boulevard UGM, dan bundaran air mancur bertekstur batu PBR CC0 (`tugu_stone`).
  - **Jl. Affandi (Gejayan) & Jl. Colombo:** Menghubungkan Simpang Condongcatur 1.93 km ke selatan lalu 1.48 km ke barat langsung ke Bundaran UGM.
  - **Tugu Pal Putih Yogyakarta (`-2380, 2680`) & Koridor Malioboro (`z = 2698..3780`, 1.1 km Selatan):** Simpang empat penuh (Jl. A.M. Sangaji Utara, Jl. Diponegoro Barat, Jl. Sudirman Timur, Jl. Mangkubumi Selatan) dengan apron bata terakota, Monumen Tugu bertekstur batu kapur PBR CC0 + plakat perunggu `YOGYAKARTA / TUGU PAL PUTIH` + relief ulir emas + mustaka emas, ruko heritage 4 sudut, andong, becak, lalu masuk Malioboro dengan trotoar bata terakota PBR CC0 (`malioboro_paver`), lampu antik hijau, gapura hijau Malioboro, warung batik, andong/delman (`delman_lod2.glb`), becak, dan tenda lesehan.
  - **Gunung Merapi (`merapi_volcano_lod1.glb`):** Siluet gunung di cakrawala utara (preset Medium/High).
  - **Pindah Cepat (`M`):** Daftar 9 lokasi utama di Peta Taktis memiliki tombol `Menuju` untuk pindah cepat bersama Yamaha RX-King (top speed 113 km/h, 5 gigi).
- **Streaming Chunk Mount/Unmount Nyata (Hemat RAM):** `JogjaWorldStreamer.tsx` memantau posisi pemain tiap 250ms dan hanya me-mount 1 sampai 2 chunk jalan/landmark terdekat (`Low`: radius mount 118 m, visual cull 56 m, `camera.far = 62 m`, kabut halus 20-56 m), sehingga seluruh 45+ chunk kota jauh benar-benar tidak dirender dan tidak membebani RAM maupun GPU.
- **Perombakan Game UI Open-World (`v0.2`):** `HudOverlay.tsx`, `MiniMapWidget.tsx`, `MotoSpeedometer.tsx`, `GameMenuScreen.tsx`, `ActionModal.tsx`, `NpcDialogueModal.tsx` dirombak menjadi HUD open-world PC (radar taktis kiri bawah + bar lapar/energi menyatu, saldo Rupiah & objektif kanan atas, dial SVG RX-King kanan bawah, Menu Game layar penuh 4 tab, panel toko/bengkel sisi kiri dengan live 3D preview, serta dialog NPC sinematik di sepertiga bawah).
- **Distance Culling & Jarak Render Dinamis (Hemat RAM):** `renderDistance.ts` + culling per objek di `AssetModel.tsx`, `NpcManager.tsx`, `TrafficManager.tsx`, `CameraRig.tsx`, dan `WeatherEnvironment.tsx`. Pada preset `Rendah (Low)`, kamera `far` dipotong ke 62m, kabut halus di 20-56m, dan objek jauh tidak dirender (prop 26m, pohon/kios 40m, bangunan 56m, NPC 34m, lalu lintas 48m).

---

## 5. Catatan Teknis Kritis (Jangan Sampai Rusak!)

1. **Sanitasi Nama Node GLB:** `GLTFLoader` Three.js menghapus titik & spasi (`Handle.001_31` menjadi `Handle001_31`). Selalu pakai helper `normalizeNodeName()` saat mencocokkan node di `rx_king.glb`.
2. **Bug Animasi Rocketbox CUBICSPLINE:** Klip CMU mocap di aset Rocketbox memiliki flip tanda kuaternion (`dot = -1.0`) yang bikin kaki glitch. Selalu jalankan `sanitizeAnimationClips()` (`src/game/engine/animationUtils.ts`).
3. **Jangan Akumulasi Rotasi Tulang di `useFrame`:** Untuk pose duduk/berkendara, selalu hitung dari kuaternion dasar `SIT_RIDE_POSE`: `bone.quaternion.copy(BASE_Q).multiply(deltaQ)`.
4. **Ground Collider Rapier di Luar `<Suspense>`:** `<CuboidCollider>` tanah utama di `src/app/App.tsx` (mencakup `z = -132..+68`) WAJIB tetap berada langsung di bawah `<Physics>` di luar `<Suspense>`, agar pemain dan RX-King tidak jatuh ke bawah `y = 0` saat tekstur dimuat.
5. **Mutasi `bodyScene` oleh `PlayerModel.tsx`:** `PlayerModel.tsx` menempelkan mesh hoodie/rambut langsung ke `player_body.glb` cache. Karenanya, `TrafficDriver.tsx` sengaja meng-clone dengan `SkeletonUtils.clone()`, membersihkan attachment player, lalu mengembalikan `pelvis.position.y = 0.82825` dan `SIT_RIDE_POSE`.
6. **Simpanan Saat di Dalam Kamar Kos:** `saveManager.ts` otomatis menyimpan posisi luar pintu kos (`WORLD_CONFIG.kosExteriorDoorPos`) jika pemain menekan Simpan saat berada di interior kamar kos (`y = 36`).

---

## 6. Status Verifikasi v1.0 & Ide Pengembangan Lanjutan

- **Status Build & QA v1.0:**
  - `npm run build` (`tsc --noEmit && vite build`) lulus bersih dengan `exit code 0` dan nol peringatan circular chunk.
  - Kode lama tidak terpakai telah dibersihkan dan `sanitizeAnimationClips` telah digabung ke `src/game/engine/animationUtils.ts`.
  - Uji visual dan fungsional end-to-end di browser lulus dengan **0 console errors** dan **0 failed network requests** (50/50 sukses) pada Layar Awal, Pakuwon Mall, Balairung UGM, Tugu Yogyakarta 4 arah, Malioboro, Bab 1 sampai Bab 4, berkendara RX-King, dan preset Grafik Rendah 56m.
- **Ide pengembangan lanjutan (v1.1+):**
  - Kendaraan tambahan yang bisa dikendarai/dibeli (sepeda ontel atau mobil pikap/angkot).
  - Interior bangunan tambahan (Warung / Minimarket / Bengkel) atau perluasan selatan ke Titik Nol Kilometer & Alun-Alun Utara.
  - Suara ambient kota Jogja lebih kaya (suasana pagi/malam, klakson angkot NPC saat berhenti).
