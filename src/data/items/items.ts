export type ItemCategory = 'food' | 'drink' | 'care' | 'fuel';

export interface InventoryItemDef {
  id: string;
  name: string;
  category: ItemCategory;
  description: string;
  price: number;
  hungerDelta?: number;
  energyDelta?: number;
  hygieneDelta?: number;
  moodDelta?: number;
  fuelDelta?: number;
}

export const INVENTORY_ITEMS: Record<string, InventoryItemDef> = {
  'nasi-kucing': {
    id: 'nasi-kucing',
    name: 'Nasi Kucing',
    category: 'food',
    description: 'Bungkusan nasi sambal teri praktis untuk dibawa.',
    price: 3_000,
    hungerDelta: 18,
    energyDelta: 4,
    moodDelta: 4,
  },
  'es-teh': {
    id: 'es-teh',
    name: 'Es Teh Manis',
    category: 'drink',
    description: 'Teh manis segar untuk pelepas dahaga di jalan.',
    price: 4_000,
    hungerDelta: 8,
    energyDelta: 5,
    moodDelta: 6,
  },
  'makan-warung': {
    id: 'makan-warung',
    name: 'Nasi Bungkus Warung',
    category: 'food',
    description: 'Porsi lengkap nasi, lauk, dan sayur rumahan.',
    price: 15_000,
    hungerDelta: 48,
    energyDelta: 14,
    moodDelta: 10,
  },
  'kopi-susu': {
    id: 'kopi-susu',
    name: 'Kopi Susu Botol',
    category: 'drink',
    description: 'Kopi susu Jogja untuk menjaga tenaga tetap fokus.',
    price: 8_000,
    hungerDelta: 6,
    energyDelta: 22,
    moodDelta: 12,
  },
  'roti-bakar': {
    id: 'roti-bakar',
    name: 'Roti Bakar Cokelat',
    category: 'food',
    description: 'Camilan manis yang mudah dimakan kapan saja.',
    price: 10_000,
    hungerDelta: 28,
    energyDelta: 8,
    moodDelta: 8,
  },
  'air-mineral': {
    id: 'air-mineral',
    name: 'Air Mineral Botol',
    category: 'drink',
    description: 'Air minum kemasan dari Minimarket Kilato.',
    price: 4_000,
    hungerDelta: 6,
    energyDelta: 6,
  },
  'mie-cup': {
    id: 'mie-cup',
    name: 'Mie Cup Instan',
    category: 'food',
    description: 'Bekal cepat saji untuk mengganjal lapar.',
    price: 7_000,
    hungerDelta: 25,
    energyDelta: 5,
    moodDelta: 3,
  },
  'perlengkapan-mandi': {
    id: 'perlengkapan-mandi',
    name: 'Tisu Basah & Sabun Segar',
    category: 'care',
    description: 'Menyegarkan badan setelah kehujanan di jalan.',
    price: 10_000,
    hygieneDelta: 38,
    moodDelta: 8,
  },
  'bensin-botol': {
    id: 'bensin-botol',
    name: 'Bensin Eceran 2-Tak',
    category: 'fuel',
    description: 'Cadangan bensin darurat (+30% BBM) saat tangki menipis.',
    price: 12_000,
    fuelDelta: 30,
  },
};

export type RxKingPaintId = 'black' | 'maroon' | 'blue' | 'green' | 'pearl';

export interface RxKingPaintOption {
  id: RxKingPaintId;
  name: string;
  hex: string;
  price: number;
}

export const RX_KING_PAINTS: RxKingPaintOption[] = [
  { id: 'black', name: 'Hitam Standar', hex: '#14171c', price: 35_000 },
  { id: 'maroon', name: 'Merah Marun Klasik', hex: '#8c1d18', price: 35_000 },
  { id: 'blue', name: 'Biru Cobra', hex: '#1d4d85', price: 35_000 },
  { id: 'green', name: 'Hijau Botol', hex: '#1e5c3a', price: 35_000 },
  { id: 'pearl', name: 'Putih Mutiara', hex: '#d7d3c8', price: 35_000 },
];

export function getRxKingPaint(id: RxKingPaintId): RxKingPaintOption {
  return RX_KING_PAINTS.find((p) => p.id === id) ?? RX_KING_PAINTS[0];
}
