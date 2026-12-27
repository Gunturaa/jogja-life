export function formatRupiah(amount: number): string {
  const safe = Math.round(Number.isFinite(amount) ? amount : 0);
  const sign = safe < 0 ? '-' : '';
  const formatted = Math.abs(safe)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${sign}Rp${formatted}`;
}

export const ECONOMY_CONFIG = {
  initialCash: 150_000,
  initialBank: 650_000,
  monthlyKosRent: 500_000,
  weeklyKosRent: 135_000,
  dailyKosStay: 25_000,
  kosRentDays: 30,
  kosWeeklyDays: 7,
  motorcycleWashPrice: 15_000,
  motorcycleServicePrice: 25_000,
  motorcycleRepaintPrice: 35_000,
} as const;

export type RxKingUpgradeId = 'exhaust' | 'carbEco' | 'rainTires';

export interface RxKingUpgradeDef {
  id: RxKingUpgradeId;
  name: string;
  description: string;
  effectLabel: string;
  price: number;
}

export const RX_KING_UPGRADES: RxKingUpgradeDef[] = [
  {
    id: 'exhaust',
    name: 'Knalpot Racing & Porting Stage 1',
    description: 'Tarikan 2-tak makin spontan untuk menaklukkan Ringroad Utara.',
    effectLabel: 'Top Speed 128 km/jam · +18% Akselerasi',
    price: 120_000,
  },
  {
    id: 'carbEco',
    name: 'Stelan Karbu & Oli Samping Irit',
    description: 'Setelan bensin hemat untuk perjalanan jauh 1:1 ke Malioboro.',
    effectLabel: '-35% Konsumsi BBM · -35% Aus Mesin',
    price: 85_000,
  },
  {
    id: 'rainTires',
    name: 'Ban Touring Hujan Dual-Compound',
    description: 'Daya cengkeram kuat saat pengereman mendadak di aspal basah.',
    effectLabel: '+22% Daya Rem · +12% Stabilitas Belok',
    price: 65_000,
  },
];

export type ServiceLocationId =
  | 'warung'
  | 'coffee'
  | 'bakso'
  | 'minimarket'
  | 'spbu'
  | 'bengkel'
  | 'kos';

export interface ShopMenuItem {
  id: string;
  name: string;
  description: string;
  price: number;
  storable?: boolean;
  hungerDelta?: number;
  energyDelta?: number;
  hygieneDelta?: number;
  moodDelta?: number;
  fuelDelta?: number;
  advanceMinutes?: number;
}

export const LOCATION_META: Record<
  ServiceLocationId,
  { title: string; subtitle: string; items: ShopMenuItem[] }
> = {
  warung: {
    title: 'Warung Bu Sari',
    subtitle: 'Masakan rumahan dan angkringan harian di Condongcatur.',
    items: [
      {
        id: 'nasi-kucing',
        name: 'Nasi Kucing',
        description: 'Porsi ringan pengganjal lapar.',
        price: 3_000,
        storable: true,
        hungerDelta: 18,
        energyDelta: 4,
        moodDelta: 4,
      },
      {
        id: 'es-teh',
        name: 'Es Teh Manis',
        description: 'Minuman segar pelepas dahaga.',
        price: 4_000,
        storable: true,
        hungerDelta: 8,
        energyDelta: 5,
        moodDelta: 6,
      },
      {
        id: 'makan-warung',
        name: 'Makan Warung Lengkap',
        description: 'Nasi, lauk, sayur hangat, dan teh.',
        price: 15_000,
        storable: true,
        hungerDelta: 48,
        energyDelta: 14,
        moodDelta: 10,
      },
    ],
  },
  coffee: {
    title: 'Kedai Kopi Larung',
    subtitle: 'Kopi hangat dan camilan pinggir jalan Condongcatur.',
    items: [
      {
        id: 'kopi-susu',
        name: 'Kopi Susu Jogja',
        description: 'Memulihkan energi dan suasana hati.',
        price: 8_000,
        storable: true,
        hungerDelta: 6,
        energyDelta: 22,
        moodDelta: 12,
      },
      {
        id: 'roti-bakar',
        name: 'Roti Bakar Cokelat',
        description: 'Camilan hangat teman santai.',
        price: 10_000,
        storable: true,
        hungerDelta: 28,
        energyDelta: 8,
        moodDelta: 8,
      },
    ],
  },
  bakso: {
    title: 'Gerobak Bakso Mas Eko',
    subtitle: 'Bakso kuah panas seberang deret ruko.',
    items: [
      {
        id: 'bakso-kuah',
        name: 'Semangkuk Bakso',
        description: 'Kuah kaldu hangat, cocok saat gerimis.',
        price: 12_000,
        hungerDelta: 42,
        energyDelta: 10,
        moodDelta: 12,
      },
      {
        id: 'es-jeruk-bakso',
        name: 'Es Jeruk Peras',
        description: 'Segar untuk menemani makan bakso.',
        price: 5_000,
        hungerDelta: 6,
        energyDelta: 5,
        moodDelta: 7,
      },
    ],
  },
  minimarket: {
    title: 'Minimarket Kilato 24 Jam',
    subtitle: 'Kebutuhan harian, bekal tas, dan layanan ATM.',
    items: [
      {
        id: 'air-mineral',
        name: 'Air Mineral Botol',
        description: 'Menyegarkan di tengah perjalanan.',
        price: 4_000,
        storable: true,
        hungerDelta: 6,
        energyDelta: 6,
      },
      {
        id: 'mie-cup',
        name: 'Mie Cup Instan',
        description: 'Cepat saji untuk mengganjal perut.',
        price: 7_000,
        storable: true,
        hungerDelta: 25,
        energyDelta: 5,
        moodDelta: 3,
      },
      {
        id: 'perlengkapan-mandi',
        name: 'Paket Sabun & Segar',
        description: 'Meningkatkan kebersihan badan.',
        price: 10_000,
        storable: true,
        hygieneDelta: 38,
        moodDelta: 8,
      },
      {
        id: 'bensin-botol',
        name: 'Bensin Eceran 2-Tak',
        description: 'Cadangan BBM darurat (+30%) disimpan di tas.',
        price: 12_000,
        storable: true,
        fuelDelta: 30,
      },
    ],
  },
  spbu: {
    title: 'SPBU Baranaga Condongcatur',
    subtitle: 'Pengisian bahan bakar untuk Yamaha RX-King 2-Tak.',
    items: [
      {
        id: 'bbm-hemat',
        name: 'Isi Bensin 2-Tak (+45%)',
        description: 'Pengisian standar untuk keliling distrik.',
        price: 10_000,
        fuelDelta: 45,
      },
      {
        id: 'bbm-penuh',
        name: 'Isi Tangki Penuh (+100%)',
        description: 'Isi penuh tangki bahan bakar motor.',
        price: 20_000,
        fuelDelta: 100,
      },
    ],
  },
  bengkel: {
    title: 'Bengkel Motor Pak Budi',
    subtitle: 'Servis mesin, cuci motor, dan cat bodi Yamaha RX-King.',
    items: [],
  },
  kos: {
    title: 'Kos Condongcatur',
    subtitle: 'Tempat tinggal sederhana untuk beristirahat dan mandi.',
    items: [],
  },
};
