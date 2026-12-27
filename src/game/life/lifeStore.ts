import { create } from 'zustand';
import {
  ECONOMY_CONFIG,
  formatRupiah,
  LOCATION_META,
  RX_KING_UPGRADES,
  RxKingUpgradeId,
  ServiceLocationId,
  ShopMenuItem,
} from '../../data/economy/prices';
import {
  getRxKingPaint,
  INVENTORY_ITEMS,
  RxKingPaintId,
} from '../../data/items/items';
import { soundEngine } from '../audio/SoundEngine';
import { useGameStore } from '../core/gameStore';

export interface TransactionRecord {
  id: number;
  label: string;
  amount: number;
  source: 'cash' | 'bank';
  day: number;
  timeText: string;
}

export interface LifeSnapshot {
  day: number;
  timeMinutes: number;
  cash: number;
  bank: number;
  kosRentedUntilDay: number;
  hunger: number;
  energy: number;
  hygiene: number;
  mood: number;
  vehicleFuel: number;
  vehicleCondition: number;
  vehicleCleanliness: number;
  vehiclePaintId: RxKingPaintId;
  vehicleUpgrades: Record<RxKingUpgradeId, boolean>;
  inventory: Record<string, number>;
  npcAffinity: Record<string, number>;
}

export function clampStat(v: number): number {
  return Math.max(0, Math.min(100, v));
}

export function formatClock(timeMinutes: number): string {
  const total = ((Math.floor(timeMinutes) % 1440) + 1440) % 1440;
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function getTimeBandLabel(timeMinutes: number): string {
  const hour = (((timeMinutes % 1440) + 1440) % 1440) / 60;
  if (hour >= 5 && hour < 10) return 'Pagi';
  if (hour >= 10 && hour < 15) return 'Siang';
  if (hour >= 15 && hour < 18.5) return 'Sore';
  if (hour >= 18.5 && hour < 22) return 'Malam';
  return 'Dini Hari';
}

export interface ActionResult {
  ok: boolean;
  message: string;
}

export type AppModalId = ServiceLocationId | 'status' | 'jobs' | 'map' | 'inventory' | 'npc' | null;

interface LifeStoreState extends LifeSnapshot {
  activeModal: AppModalId;
  activeNpcId: string | null;
  timePaused: boolean;
  lastSavedAt: string | null;
  transactions: TransactionRecord[];

  openModal: (modal: AppModalId) => void;
  openNpcDialogue: (npcId: string) => void;
  closeModal: () => void;
  toggleTimePaused: () => void;
  setLastSavedAt: (iso: string | null) => void;

  tickSimulation: (deltaInGameMinutes: number, sprinting: boolean) => void;
  consumeFuel: (amount: number) => void;
  applyVehicleWear: (conditionDelta: number, cleanlinessDelta: number) => void;
  advanceTime: (minutes: number) => void;
  receiveIncome: (label: string, amount: number, energyDelta?: number, moodDelta?: number) => void;

  buyShopItem: (locationId: ServiceLocationId, item: ShopMenuItem) => ActionResult;
  buyToInventory: (locationId: ServiceLocationId, item: ShopMenuItem) => ActionResult;
  useInventoryItem: (itemId: string) => ActionResult;
  interactNpcSocial: (npcId: string, kind: 'chat' | 'tip' | 'treat') => ActionResult;
  washMotorcycle: () => ActionResult;
  serviceMotorcycle: () => ActionResult;
  repaintMotorcycle: (paintId: RxKingPaintId) => ActionResult;
  installMotorcycleUpgrade: (upgradeId: RxKingUpgradeId) => ActionResult;
  withdrawCash: (amount: number) => ActionResult;
  depositCash: (amount: number) => ActionResult;
  rentKosWeekly: () => ActionResult;
  rentKosMonthly: () => ActionResult;
  sleepAtKos: (hours: number) => ActionResult;
  showerAtKos: () => ActionResult;

  applySnapshot: (snap: LifeSnapshot, savedAt: string | null) => void;
  resetLife: () => void;
}

let txSeq = 0;

export const INITIAL_LIFE_SNAPSHOT: LifeSnapshot = {
  day: 1,
  timeMinutes: 15 * 60 + 30,
  cash: ECONOMY_CONFIG.initialCash,
  bank: ECONOMY_CONFIG.initialBank,
  kosRentedUntilDay: 0,
  hunger: 78,
  energy: 84,
  hygiene: 88,
  mood: 82,
  vehicleFuel: 74,
  vehicleCondition: 86,
  vehicleCleanliness: 68,
  vehiclePaintId: 'black',
  vehicleUpgrades: {
    exhaust: false,
    carbEco: false,
    rainTires: false,
  },
  inventory: {
    'air-mineral': 1,
  },
  npcAffinity: {},
};

function pushTx(
  list: TransactionRecord[],
  label: string,
  amount: number,
  source: 'cash' | 'bank',
  day: number,
  timeMinutes: number
): TransactionRecord[] {
  const next: TransactionRecord = {
    id: ++txSeq,
    label,
    amount,
    source,
    day,
    timeText: formatClock(timeMinutes),
  };
  return [next, ...list].slice(0, 10);
}

export const useLifeStore = create<LifeStoreState>((set, get) => ({
  ...INITIAL_LIFE_SNAPSHOT,
  activeModal: null,
  activeNpcId: null,
  timePaused: false,
  lastSavedAt: null,
  transactions: [],

  openModal: (activeModal) => {
    if (activeModal && document.pointerLockElement) {
      document.exitPointerLock();
    }
    set({ activeModal });
  },

  openNpcDialogue: (npcId) => {
    if (document.pointerLockElement) {
      document.exitPointerLock();
    }
    set({ activeModal: 'npc', activeNpcId: npcId });
  },

  closeModal: () => set({ activeModal: null }),

  toggleTimePaused: () => set((s) => ({ timePaused: !s.timePaused })),

  setLastSavedAt: (lastSavedAt) => set({ lastSavedAt }),

  tickSimulation: (deltaMinutes, sprinting) => {
    if (deltaMinutes <= 0) return;
    set((s) => {
      if (s.timePaused) return s;

      const rawMinutes = s.timeMinutes + deltaMinutes;
      const dayIncrement = Math.floor(rawMinutes / 1440);
      const nextMinutes = ((rawMinutes % 1440) + 1440) % 1440;
      const nextDay = s.day + dayIncrement;

      const hours = deltaMinutes / 60;
      const hungerDrain = hours * 2.0;
      const energyDrain = hours * (sprinting ? 4.2 : 1.5) + (s.hunger < 20 ? hours * 1.4 : 0);
      const hygieneDrain = hours * 0.9;

      const nextHunger = clampStat(s.hunger - hungerDrain);
      const nextEnergy = clampStat(s.energy - energyDrain);
      const nextHygiene = clampStat(s.hygiene - hygieneDrain);

      let moodDrift = 0;
      if (nextHunger < 20 || nextEnergy < 20) moodDrift = -hours * 2.2;
      else if (nextHunger > 65 && nextEnergy > 55 && nextHygiene > 55) moodDrift = hours * 0.8;
      const nextMood = clampStat(s.mood + moodDrift);

      return {
        day: nextDay,
        timeMinutes: nextMinutes,
        hunger: nextHunger,
        energy: nextEnergy,
        hygiene: nextHygiene,
        mood: nextMood,
      };
    });
  },

  consumeFuel: (amount) => {
    if (amount <= 0) return;
    set((s) => {
      const next = clampStat(s.vehicleFuel - amount);
      return Math.abs(next - s.vehicleFuel) < 0.01 ? s : { vehicleFuel: next };
    });
  },

  applyVehicleWear: (conditionDelta, cleanlinessDelta) => {
    if (conditionDelta <= 0 && cleanlinessDelta <= 0) return;
    set((s) => ({
      vehicleCondition: clampStat(s.vehicleCondition - conditionDelta),
      vehicleCleanliness: clampStat(s.vehicleCleanliness - cleanlinessDelta),
    }));
  },

  advanceTime: (minutes) => {
    set((s) => {
      const raw = s.timeMinutes + minutes;
      const days = Math.floor(raw / 1440);
      return {
        day: s.day + days,
        timeMinutes: ((raw % 1440) + 1440) % 1440,
      };
    });
  },

  receiveIncome: (label, amount, energyDelta = 0, moodDelta = 0) => {
    if (amount <= 0) return;
    soundEngine.playCashChime(useGameStore.getState().audioEnabled);
    set((s) => ({
      cash: s.cash + amount,
      energy: clampStat(s.energy + energyDelta),
      mood: clampStat(s.mood + moodDelta),
      transactions: pushTx(s.transactions, label, amount, 'cash', s.day, s.timeMinutes),
    }));
  },

  buyShopItem: (locationId, item) => {
    const s = get();
    const hasWarungDiscount =
      locationId === 'warung' && (s.npcAffinity['npc-sari'] ?? 0) >= 25;
    const effectivePrice = hasWarungDiscount ? Math.round(item.price * 0.85) : item.price;

    if (item.fuelDelta && s.vehicleFuel >= 99.5) {
      return { ok: false, message: 'Tangki bahan bakar RX-King sudah penuh.' };
    }
    if (s.cash < effectivePrice) {
      return {
        ok: false,
        message: `Uang tunai kurang (${formatRupiah(s.cash)}). Tarik tunai di ATM Minimarket terlebih dulu.`,
      };
    }

    const rawMin = s.timeMinutes + (item.advanceMinutes ?? 5);
    const dayInc = Math.floor(rawMin / 1440);
    const nextMin = ((rawMin % 1440) + 1440) % 1440;
    const locTitle = LOCATION_META[locationId].title;

    set({
      cash: s.cash - effectivePrice,
      day: s.day + dayInc,
      timeMinutes: nextMin,
      hunger: clampStat(s.hunger + (item.hungerDelta ?? 0)),
      energy: clampStat(s.energy + (item.energyDelta ?? 0)),
      hygiene: clampStat(s.hygiene + (item.hygieneDelta ?? 0)),
      mood: clampStat(s.mood + (item.moodDelta ?? 0)),
      vehicleFuel: clampStat(s.vehicleFuel + (item.fuelDelta ?? 0)),
      transactions: pushTx(
        s.transactions,
        `${item.name} (${locTitle})`,
        -effectivePrice,
        'cash',
        s.day,
        s.timeMinutes
      ),
    });

    soundEngine.playCashChime(useGameStore.getState().audioEnabled);
    return {
      ok: true,
      message: hasWarungDiscount
        ? `Berhasil membeli ${item.name} seharga ${formatRupiah(effectivePrice)} (diskon akrab 15%).`
        : `Berhasil membeli ${item.name} seharga ${formatRupiah(effectivePrice)}.`,
    };
  },

  buyToInventory: (locationId, item) => {
    const s = get();
    const def = INVENTORY_ITEMS[item.id];
    if (!def) {
      return { ok: false, message: 'Barang ini tidak bisa dimasukkan ke tas.' };
    }
    const hasWarungDiscount =
      locationId === 'warung' && (s.npcAffinity['npc-sari'] ?? 0) >= 25;
    const effectivePrice = hasWarungDiscount ? Math.round(item.price * 0.85) : item.price;

    const currentCount = s.inventory[item.id] ?? 0;
    if (currentCount >= 9) {
      return { ok: false, message: `Stok ${def.name} di tas sudah penuh (maksimal 9).` };
    }
    if (s.cash < effectivePrice) {
      return {
        ok: false,
        message: `Uang tunai kurang (${formatRupiah(s.cash)}). Tarik tunai di ATM Minimarket terlebih dulu.`,
      };
    }

    const locTitle = LOCATION_META[locationId].title;
    set({
      cash: s.cash - effectivePrice,
      inventory: {
        ...s.inventory,
        [item.id]: currentCount + 1,
      },
      transactions: pushTx(
        s.transactions,
        `Beli bekal: ${def.name} (${locTitle})`,
        -effectivePrice,
        'cash',
        s.day,
        s.timeMinutes
      ),
    });

    soundEngine.playCashChime(useGameStore.getState().audioEnabled);
    return {
      ok: true,
      message: `${def.name} disimpan ke Tas (${currentCount + 1}x). Tekan I untuk memakainya.`,
    };
  },

  useInventoryItem: (itemId) => {
    const s = get();
    const qty = s.inventory[itemId] ?? 0;
    const def = INVENTORY_ITEMS[itemId];
    if (!def || qty <= 0) {
      return { ok: false, message: 'Item tidak tersedia di tas.' };
    }
    if (def.fuelDelta && s.vehicleFuel >= 99.5) {
      return { ok: false, message: 'Tangki bahan bakar RX-King sudah penuh.' };
    }

    const nextInv = { ...s.inventory };
    if (qty <= 1) {
      delete nextInv[itemId];
    } else {
      nextInv[itemId] = qty - 1;
    }

    set({
      inventory: nextInv,
      hunger: clampStat(s.hunger + (def.hungerDelta ?? 0)),
      energy: clampStat(s.energy + (def.energyDelta ?? 0)),
      hygiene: clampStat(s.hygiene + (def.hygieneDelta ?? 0)),
      mood: clampStat(s.mood + (def.moodDelta ?? 0)),
      vehicleFuel: clampStat(s.vehicleFuel + (def.fuelDelta ?? 0)),
    });

    return {
      ok: true,
      message: `${def.name} digunakan.`,
    };
  },

  interactNpcSocial: (npcId, kind) => {
    const s = get();
    const current = s.npcAffinity[npcId] ?? 0;

    if (kind === 'treat') {
      const cost = 4_000;
      if (s.cash < cost) {
        return { ok: false, message: `Uang tunai kurang (${formatRupiah(s.cash)}) untuk traktir es teh.` };
      }
      const nextVal = clampStat(current + 18);
      set({
        cash: s.cash - cost,
        mood: clampStat(s.mood + 8),
        npcAffinity: { ...s.npcAffinity, [npcId]: nextVal },
        transactions: pushTx(s.transactions, 'Traktir Es Teh Warga', -cost, 'cash', s.day, s.timeMinutes),
      });
      return { ok: true, message: `Keakraban naik ke ${Math.round(nextVal)}% (+18).` };
    }

    const delta = kind === 'chat' ? 8 : 4;
    const moodDelta = kind === 'chat' ? 3 : 2;
    const nextVal = clampStat(current + delta);
    const rawMin = s.timeMinutes + 5;
    const dayInc = Math.floor(rawMin / 1440);
    set({
      day: s.day + dayInc,
      timeMinutes: ((rawMin % 1440) + 1440) % 1440,
      mood: clampStat(s.mood + moodDelta),
      npcAffinity: { ...s.npcAffinity, [npcId]: nextVal },
    });
    return { ok: true, message: `Keakraban naik ke ${Math.round(nextVal)}% (+${delta}).` };
  },

  washMotorcycle: () => {
    const s = get();
    const cost = ECONOMY_CONFIG.motorcycleWashPrice;
    if (s.vehicleCleanliness >= 98) {
      return { ok: false, message: 'Yamaha RX-King masih bersih dan mengilap.' };
    }
    if (s.cash < cost) {
      return { ok: false, message: `Uang tunai kurang (${formatRupiah(s.cash)}) untuk cuci motor.` };
    }

    const rawMin = s.timeMinutes + 20;
    const dayInc = Math.floor(rawMin / 1440);
    set({
      cash: s.cash - cost,
      day: s.day + dayInc,
      timeMinutes: ((rawMin % 1440) + 1440) % 1440,
      vehicleCleanliness: 100,
      mood: clampStat(s.mood + 12),
      transactions: pushTx(
        s.transactions,
        'Cuci Motor RX-King (Bengkel Pak Budi)',
        -cost,
        'cash',
        s.day,
        s.timeMinutes
      ),
    });

    return { ok: true, message: 'RX-King selesai dicuci! Cat bodi kembali mengilap (100%).' };
  },

  serviceMotorcycle: () => {
    const s = get();
    const cost = ECONOMY_CONFIG.motorcycleServicePrice;
    if (s.vehicleCondition >= 98) {
      return { ok: false, message: 'Kondisi mesin RX-King masih prima (100%).' };
    }
    if (s.cash < cost) {
      return { ok: false, message: `Uang tunai kurang (${formatRupiah(s.cash)}) untuk servis mesin.` };
    }

    const rawMin = s.timeMinutes + 35;
    const dayInc = Math.floor(rawMin / 1440);
    set({
      cash: s.cash - cost,
      day: s.day + dayInc,
      timeMinutes: ((rawMin % 1440) + 1440) % 1440,
      vehicleCondition: 100,
      mood: clampStat(s.mood + 8),
      transactions: pushTx(
        s.transactions,
        'Servis Mesin 2-Tak (Bengkel Pak Budi)',
        -cost,
        'cash',
        s.day,
        s.timeMinutes
      ),
    });

    return { ok: true, message: 'Servis karburator dan oli samping selesai. Mesin kembali prima (100%).' };
  },

  repaintMotorcycle: (paintId) => {
    const s = get();
    const option = getRxKingPaint(paintId);
    if (s.vehiclePaintId === option.id) {
      return { ok: false, message: `RX-King sudah menggunakan cat ${option.name}.` };
    }
    if (s.cash < option.price) {
      return {
        ok: false,
        message: `Uang tunai kurang (${formatRupiah(s.cash)}) untuk cat ulang (${formatRupiah(option.price)}).`,
      };
    }

    const rawMin = s.timeMinutes + 40;
    const dayInc = Math.floor(rawMin / 1440);
    set({
      cash: s.cash - option.price,
      day: s.day + dayInc,
      timeMinutes: ((rawMin % 1440) + 1440) % 1440,
      vehiclePaintId: option.id,
      vehicleCleanliness: 100,
      mood: clampStat(s.mood + 16),
      transactions: pushTx(
        s.transactions,
        `Cat RX-King: ${option.name}`,
        -option.price,
        'cash',
        s.day,
        s.timeMinutes
      ),
    });

    soundEngine.playCashChime(useGameStore.getState().audioEnabled);
    return { ok: true, message: `Tangki dan bodi RX-King berhasil dicat ${option.name}!` };
  },

  installMotorcycleUpgrade: (upgradeId) => {
    const s = get();
    const def = RX_KING_UPGRADES.find((u) => u.id === upgradeId);
    if (!def) {
      return { ok: false, message: 'Upgrade tidak ditemukan.' };
    }
    if (s.vehicleUpgrades[upgradeId]) {
      return { ok: false, message: `${def.name} sudah terpasang di RX-King.` };
    }
    if (s.cash < def.price) {
      return {
        ok: false,
        message: `Uang tunai kurang (${formatRupiah(s.cash)}) untuk ${def.name} (${formatRupiah(def.price)}).`,
      };
    }

    const rawMin = s.timeMinutes + 45;
    const dayInc = Math.floor(rawMin / 1440);
    set({
      cash: s.cash - def.price,
      day: s.day + dayInc,
      timeMinutes: ((rawMin % 1440) + 1440) % 1440,
      vehicleUpgrades: {
        ...s.vehicleUpgrades,
        [upgradeId]: true,
      },
      vehicleCondition: 100,
      mood: clampStat(s.mood + 18),
      transactions: pushTx(
        s.transactions,
        `Upgrade RX-King: ${def.name}`,
        -def.price,
        'cash',
        s.day,
        s.timeMinutes
      ),
    });
    soundEngine.playSuccessChime(useGameStore.getState().audioEnabled);
    return { ok: true, message: `${def.name} berhasil dipasang! ${def.effectLabel}.` };
  },

  withdrawCash: (amount) => {
    const s = get();
    if (amount <= 0 || s.bank < amount) {
      return { ok: false, message: `Saldo bank tidak cukup (${formatRupiah(s.bank)}).` };
    }
    set({
      bank: s.bank - amount,
      cash: s.cash + amount,
      transactions: pushTx(
        s.transactions,
        'Tarik tunai ATM Minimarket',
        amount,
        'cash',
        s.day,
        s.timeMinutes
      ),
    });
    return { ok: true, message: `Tarik tunai ${formatRupiah(amount)} berhasil.` };
  },

  depositCash: (amount) => {
    const s = get();
    if (amount <= 0 || s.cash < amount) {
      return { ok: false, message: `Uang tunai tidak cukup (${formatRupiah(s.cash)}).` };
    }
    set({
      cash: s.cash - amount,
      bank: s.bank + amount,
      transactions: pushTx(
        s.transactions,
        'Setor tunai ke rekening bank',
        -amount,
        'cash',
        s.day,
        s.timeMinutes
      ),
    });
    return { ok: true, message: `Setor tunai ${formatRupiah(amount)} ke bank berhasil.` };
  },

  rentKosWeekly: () => {
    const s = get();
    const cost = ECONOMY_CONFIG.weeklyKosRent;
    const baseDay = Math.max(s.day, s.kosRentedUntilDay);
    const untilDay = baseDay + ECONOMY_CONFIG.kosWeeklyDays;

    if (s.cash >= cost) {
      set({
        cash: s.cash - cost,
        kosRentedUntilDay: untilDay,
        mood: clampStat(s.mood + 8),
        transactions: pushTx(
          s.transactions,
          'Sewa Kos Condongcatur (7 hari)',
          -cost,
          'cash',
          s.day,
          s.timeMinutes
        ),
      });
      return {
        ok: true,
        message: `Sewa kos mingguan lunas dari uang tunai. Aktif sampai Hari ${untilDay}.`,
      };
    }

    if (s.bank >= cost) {
      set({
        bank: s.bank - cost,
        kosRentedUntilDay: untilDay,
        mood: clampStat(s.mood + 8),
        transactions: pushTx(
          s.transactions,
          'Transfer Sewa Kos (7 hari)',
          -cost,
          'bank',
          s.day,
          s.timeMinutes
        ),
      });
      return {
        ok: true,
        message: `Sewa kos mingguan lunas via transfer bank. Aktif sampai Hari ${untilDay}.`,
      };
    }

    return {
      ok: false,
      message: `Dana tunai maupun saldo bank belum cukup (${formatRupiah(cost)}).`,
    };
  },

  rentKosMonthly: () => {
    const s = get();
    const cost = ECONOMY_CONFIG.monthlyKosRent;
    const isAlreadyRented = s.kosRentedUntilDay >= s.day;
    if (isAlreadyRented) {
      return {
        ok: false,
        message: `Sewa kos masih aktif hingga Hari ${s.kosRentedUntilDay}.`,
      };
    }

    if (s.cash >= cost) {
      const untilDay = s.day + ECONOMY_CONFIG.kosRentDays;
      set({
        cash: s.cash - cost,
        kosRentedUntilDay: untilDay,
        mood: clampStat(s.mood + 12),
        transactions: pushTx(s.transactions, 'Sewa Kos Condongcatur (30 hari)', -cost, 'cash', s.day, s.timeMinutes),
      });
      return {
        ok: true,
        message: `Sewa kos lunas dari uang tunai. Aktif sampai Hari ${untilDay}.`,
      };
    }

    if (s.bank >= cost) {
      const untilDay = s.day + ECONOMY_CONFIG.kosRentDays;
      set({
        bank: s.bank - cost,
        kosRentedUntilDay: untilDay,
        mood: clampStat(s.mood + 12),
        transactions: pushTx(s.transactions, 'Transfer Sewa Kos (30 hari)', -cost, 'bank', s.day, s.timeMinutes),
      });
      return {
        ok: true,
        message: `Sewa kos lunas via transfer bank (${formatRupiah(cost)}). Aktif sampai Hari ${untilDay}.`,
      };
    }

    return {
      ok: false,
      message: `Dana tunai maupun saldo bank belum cukup untuk sewa kos (${formatRupiah(cost)}).`,
    };
  },

  sleepAtKos: (hours) => {
    const s = get();
    const isRented = s.kosRentedUntilDay >= s.day;
    const fee = isRented ? 0 : ECONOMY_CONFIG.dailyKosStay;
    if (fee > 0 && s.cash < fee) {
      return {
        ok: false,
        message: `Uang tunai kurang untuk menginap harian (${formatRupiah(fee)}).`,
      };
    }

    const rawMin = s.timeMinutes + hours * 60;
    const dayInc = Math.floor(rawMin / 1440);
    const nextMin = ((rawMin % 1440) + 1440) % 1440;

    set({
      cash: s.cash - fee,
      day: s.day + dayInc,
      timeMinutes: nextMin,
      energy: clampStat(s.energy + hours * 11),
      hunger: clampStat(s.hunger - hours * 2.0),
      mood: clampStat(s.mood + 10),
      transactions:
        fee > 0
          ? pushTx(s.transactions, 'Menginap Harian Kos', -fee, 'cash', s.day, s.timeMinutes)
          : s.transactions,
    });

    return {
      ok: true,
      message:
        fee > 0
          ? `Istirahat ${hours} jam selesai (biaya harian ${formatRupiah(fee)}). Energi pulih.`
          : `Istirahat ${hours} jam di kamar kos selesai. Energi pulih.`,
    };
  },

  showerAtKos: () => {
    const s = get();
    const isRented = s.kosRentedUntilDay >= s.day;
    if (!isRented) {
      return {
        ok: false,
        message: 'Sewa kamar kos terlebih dahulu untuk menggunakan kamar mandi gratis.',
      };
    }

    const rawMin = s.timeMinutes + 20;
    const dayInc = Math.floor(rawMin / 1440);
    set({
      day: s.day + dayInc,
      timeMinutes: ((rawMin % 1440) + 1440) % 1440,
      hygiene: 100,
      mood: clampStat(s.mood + 8),
    });
    return { ok: true, message: 'Mandi segar selesai. Kebersihan kembali 100%.' };
  },

  applySnapshot: (snap, savedAt) =>
    set({
      ...snap,
      vehicleUpgrades: {
        ...INITIAL_LIFE_SNAPSHOT.vehicleUpgrades,
        ...(snap.vehicleUpgrades ?? {}),
      },
      inventory: { ...snap.inventory },
      npcAffinity: { ...(snap.npcAffinity ?? {}) },
      lastSavedAt: savedAt,
    }),

  resetLife: () =>
    set({
      ...INITIAL_LIFE_SNAPSHOT,
      vehicleUpgrades: { ...INITIAL_LIFE_SNAPSHOT.vehicleUpgrades },
      inventory: { ...INITIAL_LIFE_SNAPSHOT.inventory },
      npcAffinity: {},
      transactions: [],
      lastSavedAt: null,
      activeModal: null,
      activeNpcId: null,
    }),
}));
