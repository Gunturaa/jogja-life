export interface NpcProfile {
  id: string;
  name: string;
  role: string;
  greeting: string;
  chatReply: string;
  localTip: string;
  treatReply: string;
  perkLabel?: string;
}

export function getAffinityTier(value: number): 'Kenalan' | 'Akrab' | 'Sahabat' {
  if (value >= 60) return 'Sahabat';
  if (value >= 25) return 'Akrab';
  return 'Kenalan';
}

export const NPC_PROFILES: Record<string, NpcProfile> = {
  'npc-sari': {
    id: 'npc-sari',
    name: 'Bu Sari',
    role: 'Pemilik Warung Bu Sari',
    greeting: 'Monggo mampir Mas, nasi kucing sama teh hangatnya baru matang.',
    chatReply: 'Alhamdulillah warung ramai terus sejak banyak anak kos baru di Condongcatur.',
    localTip: 'Kalau sudah akrab sama Ibu, belanja di Warung Bu Sari dapat potongan 15% ya Mas.',
    treatReply: 'Wah matur nuwun banget Mas, malah ditraktir es teh. Semoga rezekinya lancar!',
    perkLabel: 'Akrab (>= 25): Diskon 15% di Warung Bu Sari',
  },
  'npc-rina': {
    id: 'npc-rina',
    name: 'Mbak Rina',
    role: 'Mahasiswi Area Jakal',
    greeting: 'Condongcatur kalau sore sering gerimis ya, enak naik motor pelan-pelan.',
    chatReply: 'Saya sering bolak-balik ke Kafe Mahasiswa di Koridor Jakal utara lewat perempatan ini.',
    localTip: 'Coba ambil order Ojol di tombol J, bayarannya lumayan kalau antar sampai Kampus Utara.',
    treatReply: 'Makasih banyak es tehnya! Pas banget lagi haus habis jalan kaki.',
  },
  'npc-wati': {
    id: 'npc-wati',
    name: 'Ibu Wati',
    role: 'Warga Condongcatur Selatan',
    greeting: 'Kalau bensin tinggal dikit, SPBU Baranaga di barat sana buka terus kok.',
    chatReply: 'Sekarang lampu merah di perempatan sudah aktif lagi, jadi lebih tertib buat menyeberang.',
    localTip: 'Bengkel Pak Budi di ujung barat juga bisa ngecat ulang tangki RX-King biar makin gagah.',
    treatReply: 'Aduh repot-repot banget Mas, matur nuwun ya es tehnya segar sekali.',
  },
  'npc-dewi': {
    id: 'npc-dewi',
    name: 'Mbak Dewi',
    role: 'Karyawan Ruko Timur',
    greeting: 'Mau ke Minimarket dulu beli air mineral, habis jalan jauh.',
    chatReply: 'Enaknya di Minimarket Kilato ada mesin ATM sekalian, jadi gampang setor hasil kerja.',
    localTip: 'Simpan beberapa bekal atau bensin eceran ke Tas (tombol I) biar aman pas perjalanan jauh.',
    treatReply: 'Wah asyik, terima kasih traktirannya Mas! Semangat terus kerja di Jogja.',
  },
  'npc-endang': {
    id: 'npc-endang',
    name: 'Ibu Endang',
    role: 'Warga Perempatan',
    greeting: 'Rame banget ya perempatan Condongcatur jam segini.',
    chatReply: 'Angkot 07 sama pikap sekarang selalu berhenti rapi pas lampu merah nyala.',
    localTip: 'Jangan lupa nyalakan sein kiri (Z) atau kanan (X) pas belok di perempatan ya Mas.',
    treatReply: 'Matur nuwun Mas, sopan banget orangnya.',
  },
  'npc-nisa': {
    id: 'npc-nisa',
    name: 'Mbak Nisa',
    role: 'Mahasiswi Seni',
    greeting: 'Motor RX-King-mu suaranya khas banget, Mas!',
    chatReply: 'Di utara lewat Gapura Koridor Jakal ada Warung Burjo sama Pendopo Kampus yang adem.',
    localTip: 'Kalau capek, masuk saja langsung ke kamar Kos Condongcatur buat istirahat.',
    treatReply: 'Makasih ya es tehnya! Kapan-kapan saya pesan ojol ke Kafe Jakal ya.',
  },
  'npc-retno': {
    id: 'npc-retno',
    name: 'Bu Retno',
    role: 'Warga Dekat Mushola',
    greeting: 'Habis dari Mushola Al-Ikhlas, adem suasananya.',
    chatReply: 'Kalau habis hujan, jalanan Condongcatur kelihatan mengilap kena lampu warung.',
    localTip: 'Cuci motor di Bengkel Pak Budi bikin cat RX-King kembali kinclong habis kena hujan.',
    treatReply: 'Alhamdulillah, matur nuwun banyak Mas atas es tehnya.',
  },
  'npc-tari': {
    id: 'npc-tari',
    name: 'Mbak Tari',
    role: 'Pekerja Lepas',
    greeting: 'Kalau butuh tambahan uang, coba ambil orderan kurir atau ojol lewat tombol J.',
    chatReply: 'Target Bab 1 dan Bab 2 di menu J kasih bonus uang tunai lumayan buat bayar kos.',
    localTip: 'Sewa kos sekarang bisa pilih paket mingguan 7 hari atau bulanan 30 hari.',
    treatReply: 'Wah makasih traktirannya! Semoga makin betah tinggal di Condongcatur.',
  },
};
