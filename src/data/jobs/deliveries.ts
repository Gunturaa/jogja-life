export interface DistrictLandmark {
  id: string;
  name: string;
  shortName: string;
  position: [number, number, number];
}

export const DISTRICT_LANDMARKS: DistrictLandmark[] = [
  { id: 'bengkel', name: 'Bengkel Motor Pak Budi', shortName: 'Bengkel', position: [-42.0, 0, -2.2] },
  { id: 'spbu', name: 'SPBU Baranaga', shortName: 'SPBU', position: [-23.5, 0, -1.0] },
  { id: 'coffee', name: 'Kedai Kopi Larung', shortName: 'Kopi', position: [-10.2, 0, -1.8] },
  { id: 'warung', name: 'Warung Bu Sari', shortName: 'Warung', position: [-4.5, 0, -2.0] },
  { id: 'kos', name: 'Kos Condongcatur', shortName: 'Kos', position: [6.8, 0, -1.2] },
  { id: 'pos-rt', name: 'Pos Kamling RT 04', shortName: 'Pos RT', position: [27.5, 0, -22.5] },
  { id: 'minimarket', name: 'Minimarket Kilato', shortName: 'Minimarket', position: [32.5, 0, -0.8] },
  { id: 'ruko', name: 'Deret Ruko Utara', shortName: 'Ruko', position: [45.0, 0, -2.5] },
  { id: 'joglo', name: 'Pendopo Joglo', shortName: 'Joglo', position: [-23.5, 0, 15.0] },
  { id: 'mushola', name: 'Mushola Al-Ikhlas', shortName: 'Mushola', position: [-4.0, 0, 15.0] },
  { id: 'bakso', name: 'Bakso Mas Eko', shortName: 'Bakso', position: [41.0, 0, 15.8] },
  { id: 'terminal-cc', name: 'Terminal Condongcatur', shortName: 'Terminal CC', position: [18.5, 0, -245.0] },
  { id: 'pakuwon', name: 'Pakuwon Mall Jogja', shortName: 'Pakuwon', position: [340.0, 0, 12.0] },
  { id: 'kentungan', name: 'Simpang Kentungan (Jakal)', shortName: 'Kentungan', position: [-1460.0, 0, 7.2] },
  { id: 'ugm', name: 'Balairung Kampus UGM', shortName: 'Kampus UGM', position: [-1460.0, 0, 1270.0] },
  { id: 'bundaran-ugm', name: 'Bundaran UGM', shortName: 'Bundaran UGM', position: [-1460.0, 0, 1935.0] },
  { id: 'gejayan', name: 'Simpang Gejayan · Colombo', shortName: 'Gejayan', position: [18.5, 0, 1935.0] },
  { id: 'tugu', name: 'Monumen Tugu Yogyakarta', shortName: 'Tugu Jogja', position: [-2380.0, 0, 2680.0] },
  { id: 'malioboro', name: 'Koridor Jl. Malioboro', shortName: 'Malioboro', position: [-2380.0, 0, 3560.0] },
];

export interface DeliveryRoute {
  id: string;
  jobType: 'courier' | 'ojol';
  title: string;
  passengerName?: string;
  passengerModel?: 'worker' | 'shopkeeper';
  pickupName: string;
  pickupPosition: [number, number, number];
  dropoffName: string;
  dropoffPosition: [number, number, number];
  reward: number;
  timeLimitSeconds: number;
  difficulty: 'Mudah' | 'Sedang' | 'Cepat';
}

export const DELIVERY_ROUTES: DeliveryRoute[] = [
  {
    id: 'warung-ke-mushola',
    jobType: 'courier',
    title: 'Antar Snack Pengajian ke Mushola',
    pickupName: 'Warung Bu Sari',
    pickupPosition: [-4.5, 0, 0.8],
    dropoffName: 'Mushola Al-Ikhlas',
    dropoffPosition: [-4.0, 0, 14.5],
    reward: 15_000,
    timeLimitSeconds: 110,
    difficulty: 'Mudah',
  },
  {
    id: 'warung-ke-pos',
    jobType: 'courier',
    title: 'Antar Nasi Bungkus ke Pos RT 04',
    pickupName: 'Warung Bu Sari',
    pickupPosition: [-4.5, 0, 0.8],
    dropoffName: 'Pos Kamling RT 04',
    dropoffPosition: [25.0, 0, -22.5],
    reward: 18_000,
    timeLimitSeconds: 115,
    difficulty: 'Mudah',
  },
  {
    id: 'kopi-ke-bengkel',
    jobType: 'courier',
    title: 'Antar Kopi Susu ke Bengkel',
    pickupName: 'Kedai Kopi Larung',
    pickupPosition: [-10.2, 0, 0.8],
    dropoffName: 'Bengkel Motor Pak Budi',
    dropoffPosition: [-42.0, 0, 0.5],
    reward: 20_000,
    timeLimitSeconds: 105,
    difficulty: 'Sedang',
  },
  {
    id: 'minimarket-ke-joglo',
    jobType: 'courier',
    title: 'Antar Galon & Belanjaan ke Joglo',
    pickupName: 'Minimarket Kilato',
    pickupPosition: [32.5, 0, 1.2],
    dropoffName: 'Pendopo Joglo',
    dropoffPosition: [-23.5, 0, 14.8],
    reward: 26_000,
    timeLimitSeconds: 120,
    difficulty: 'Sedang',
  },
  {
    id: 'bakso-ke-kos',
    jobType: 'courier',
    title: 'Antar Bakso Hangat ke Kos',
    pickupName: 'Bakso Mas Eko',
    pickupPosition: [41.0, 0, 13.8],
    dropoffName: 'Kos Condongcatur',
    dropoffPosition: [6.8, 0, 0.8],
    reward: 24_000,
    timeLimitSeconds: 95,
    difficulty: 'Cepat',
  },
  // Ojol passenger routes (ride with pillion passenger on the Yamaha RX-King across 1:1 Yogyakarta)
  {
    id: 'ojol-kampus',
    jobType: 'ojol',
    title: 'Ojol: Antar Mbak Rina ke Terminal Condongcatur',
    passengerName: 'Mbak Rina',
    passengerModel: 'worker',
    pickupName: 'Warung Bu Sari',
    pickupPosition: [-2.8, 0, 1.8],
    dropoffName: 'Terminal Condongcatur',
    dropoffPosition: [18.5, 0, -230.0],
    reward: 24_000,
    timeLimitSeconds: 130,
    difficulty: 'Mudah',
  },
  {
    id: 'ojol-pakuwon',
    jobType: 'ojol',
    title: 'Ojol: Antar Mbak Nisa ke Pakuwon Mall Jogja',
    passengerName: 'Mbak Nisa',
    passengerModel: 'worker',
    pickupName: 'Kos Condongcatur',
    pickupPosition: [8.8, 0, 1.8],
    dropoffName: 'Lobi Pakuwon Mall Jogja',
    dropoffPosition: [336.0, 0, 16.0],
    reward: 26_000,
    timeLimitSeconds: 140,
    difficulty: 'Mudah',
  },
  {
    id: 'ojol-ugm',
    jobType: 'ojol',
    title: 'Ojol: Antar Mbak Rina ke Balairung UGM (2.7 km)',
    passengerName: 'Mbak Rina',
    passengerModel: 'worker',
    pickupName: 'Kos Condongcatur',
    pickupPosition: [8.8, 0, 1.8],
    dropoffName: 'Balairung Kampus UGM',
    dropoffPosition: [-1466.0, 0, 1270.0],
    reward: 42_000,
    timeLimitSeconds: 260,
    difficulty: 'Sedang',
  },
  {
    id: 'ojol-tugu',
    jobType: 'ojol',
    title: 'Ojol: Antar Bu Retno ke Tugu Jogja (4.1 km)',
    passengerName: 'Bu Retno',
    passengerModel: 'shopkeeper',
    pickupName: 'Warung Bu Sari',
    pickupPosition: [-2.8, 0, 1.8],
    dropoffName: 'Tugu Pal Putih Jogja',
    dropoffPosition: [-2380.0, 0, 2690.0],
    reward: 54_000,
    timeLimitSeconds: 340,
    difficulty: 'Sedang',
  },
  {
    id: 'ojol-malioboro',
    jobType: 'ojol',
    title: 'Ojol: Antar Mbak Tari ke Jl. Malioboro (5.0 km)',
    passengerName: 'Mbak Tari',
    passengerModel: 'worker',
    pickupName: 'Minimarket Kilato',
    pickupPosition: [32.5, 0, 1.8],
    dropoffName: 'Koridor Jl. Malioboro',
    dropoffPosition: [-2380.0, 0, 3555.0],
    reward: 65_000,
    timeLimitSeconds: 400,
    difficulty: 'Cepat',
  },
  {
    id: 'kurir-pakuwon',
    jobType: 'courier',
    title: 'Antar Paket ke Pakuwon Mall Jogja',
    pickupName: 'Warung Bu Sari',
    pickupPosition: [-4.5, 0, 0.8],
    dropoffName: 'Lobi Pakuwon Mall',
    dropoffPosition: [336.0, 0, 16.0],
    reward: 24_000,
    timeLimitSeconds: 135,
    difficulty: 'Mudah',
  },
];
