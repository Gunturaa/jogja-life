import { VEHICLE_CONFIG, WORLD_CONFIG } from '../core/config';
import { INVENTORY_ITEMS, RxKingPaintId } from '../../data/items/items';
import { runtimeSim, useGameStore, WeatherMode } from '../core/gameStore';
import { clampStat, INITIAL_LIFE_SNAPSHOT, LifeSnapshot, useLifeStore } from '../life/lifeStore';
import { INITIAL_JOB_SNAPSHOT, JobSnapshot, useJobStore } from '../jobs/jobStore';

const DB_NAME = 'jogja_life_db';
const DB_VERSION = 1;
const STORE_NAME = 'saves';
const SLOT_KEY = 'slot_1';
const SAVE_SCHEMA_VERSION = 1;

export interface JogjaSavePayload {
  version: number;
  savedAt: string;
  life: LifeSnapshot;
  jobs?: JobSnapshot;
  weather: WeatherMode;
  playerPosition: [number, number, number];
  playerYaw: number;
  vehiclePosition: [number, number, number];
  vehicleYaw: number;
}

function isFiniteNum(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

function clampCoordX(v: number): number {
  return Math.max(WORLD_CONFIG.westExtent + 1.5, Math.min(WORLD_CONFIG.eastExtent - 1.5, v));
}

function clampCoordZ(v: number): number {
  return Math.max(WORLD_CONFIG.northExtent + 1.5, Math.min(WORLD_CONFIG.southExtent - 1.5, v));
}

function parseTuple3(raw: unknown): [number, number, number] | null {
  if (!Array.isArray(raw) || raw.length !== 3) return null;
  if (!isFiniteNum(raw[0]) || !isFiniteNum(raw[1]) || !isFiniteNum(raw[2])) return null;
  return [clampCoordX(raw[0]), Math.max(0.05, Math.min(5, raw[1])), clampCoordZ(raw[2])];
}

export function validateSavePayload(raw: unknown): JogjaSavePayload | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (obj.version !== SAVE_SCHEMA_VERSION) return null;
  if (typeof obj.savedAt !== 'string') return null;

  const lifeRaw = obj.life as Record<string, unknown> | undefined;
  if (!lifeRaw || typeof lifeRaw !== 'object') return null;

  if (
    !isFiniteNum(lifeRaw.day) ||
    !isFiniteNum(lifeRaw.timeMinutes) ||
    !isFiniteNum(lifeRaw.cash) ||
    !isFiniteNum(lifeRaw.bank) ||
    !isFiniteNum(lifeRaw.kosRentedUntilDay) ||
    !isFiniteNum(lifeRaw.hunger) ||
    !isFiniteNum(lifeRaw.energy) ||
    !isFiniteNum(lifeRaw.hygiene) ||
    !isFiniteNum(lifeRaw.mood) ||
    !isFiniteNum(lifeRaw.vehicleFuel)
  ) {
    return null;
  }

  const weatherRaw = obj.weather;
  const weather: WeatherMode =
    weatherRaw === 'rain' || weatherRaw === 'wet' || weatherRaw === 'clear' ? weatherRaw : 'rain';

  const playerPos = parseTuple3(obj.playerPosition);
  const vehiclePos = parseTuple3(obj.vehiclePosition);
  if (!playerPos || !vehiclePos) return null;

  const playerYaw = isFiniteNum(obj.playerYaw) ? obj.playerYaw : Math.PI;
  const vehicleYaw = isFiniteNum(obj.vehicleYaw) ? obj.vehicleYaw : VEHICLE_CONFIG.spawnYaw;

  const jobsRaw = obj.jobs as Record<string, unknown> | undefined;
  let jobs: JobSnapshot = {
    ...INITIAL_JOB_SNAPSHOT,
    story: { ...INITIAL_JOB_SNAPSHOT.story },
    chapter2: { ...INITIAL_JOB_SNAPSHOT.chapter2 },
    chapter3: { ...INITIAL_JOB_SNAPSHOT.chapter3 },
    chapter4: { ...INITIAL_JOB_SNAPSHOT.chapter4 },
  };
  if (jobsRaw && typeof jobsRaw === 'object') {
    const storyRaw = jobsRaw.story as Record<string, unknown> | undefined;
    const ch2Raw = jobsRaw.chapter2 as Record<string, unknown> | undefined;
    const ch3Raw = jobsRaw.chapter3 as Record<string, unknown> | undefined;
    const ch4Raw = jobsRaw.chapter4 as Record<string, unknown> | undefined;
    jobs = {
      completedDeliveries: isFiniteNum(jobsRaw.completedDeliveries)
        ? Math.max(0, Math.floor(jobsRaw.completedDeliveries))
        : 0,
      reputation: isFiniteNum(jobsRaw.reputation) ? Math.max(0, Math.floor(jobsRaw.reputation)) : 0,
      story: {
        ateFood: Boolean(storyRaw?.ateFood),
        rodeMotorcycle: Boolean(storyRaw?.rodeMotorcycle),
        completedDelivery: Boolean(storyRaw?.completedDelivery),
        restedAtKos: Boolean(storyRaw?.restedAtKos),
        chapterBonusClaimed: Boolean(storyRaw?.chapterBonusClaimed),
      },
      chapter2: {
        usedInventoryItem: Boolean(ch2Raw?.usedInventoryItem),
        servicedBike: Boolean(ch2Raw?.servicedBike),
        repaintedBike: Boolean(ch2Raw?.repaintedBike),
        bankedOrRented: Boolean(ch2Raw?.bankedOrRented),
        chapter2BonusClaimed: Boolean(ch2Raw?.chapter2BonusClaimed),
      },
      chapter3: {
        befriendedSari: Boolean(ch3Raw?.befriendedSari),
        visitedUgm: Boolean(ch3Raw?.visitedUgm),
        visitedTugu: Boolean(ch3Raw?.visitedTugu),
        threeDeliveries: Boolean(ch3Raw?.threeDeliveries),
        chapter3BonusClaimed: Boolean(ch3Raw?.chapter3BonusClaimed),
      },
      chapter4: {
        visitedMalioboro: Boolean(ch4Raw?.visitedMalioboro),
        visitedPakuwon: Boolean(ch4Raw?.visitedPakuwon),
        upgradedBike: Boolean(ch4Raw?.upgradedBike),
        savedOneMillion: Boolean(ch4Raw?.savedOneMillion),
        chapter4BonusClaimed: Boolean(ch4Raw?.chapter4BonusClaimed),
      },
    };
  }

  const paintRaw = lifeRaw.vehiclePaintId;
  const vehiclePaintId: RxKingPaintId =
    paintRaw === 'black' ||
    paintRaw === 'maroon' ||
    paintRaw === 'blue' ||
    paintRaw === 'green' ||
    paintRaw === 'pearl'
      ? paintRaw
      : INITIAL_LIFE_SNAPSHOT.vehiclePaintId;

  const upgRaw = lifeRaw.vehicleUpgrades as Record<string, unknown> | undefined;
  const vehicleUpgrades = {
    exhaust: Boolean(upgRaw?.exhaust),
    carbEco: Boolean(upgRaw?.carbEco),
    rainTires: Boolean(upgRaw?.rainTires),
  };

  const inventory: Record<string, number> = {};
  const invRaw = lifeRaw.inventory;
  if (invRaw && typeof invRaw === 'object') {
    for (const [key, val] of Object.entries(invRaw as Record<string, unknown>)) {
      if (INVENTORY_ITEMS[key] && isFiniteNum(val) && val >= 1) {
        inventory[key] = Math.min(9, Math.floor(val));
      }
    }
  } else {
    Object.assign(inventory, INITIAL_LIFE_SNAPSHOT.inventory);
  }

  const npcAffinity: Record<string, number> = {};
  const affRaw = lifeRaw.npcAffinity;
  if (affRaw && typeof affRaw === 'object') {
    for (const [key, val] of Object.entries(affRaw as Record<string, unknown>)) {
      if (typeof key === 'string' && isFiniteNum(val)) {
        npcAffinity[key] = clampStat(val);
      }
    }
  }

  return {
    version: SAVE_SCHEMA_VERSION,
    savedAt: obj.savedAt,
    weather,
    playerPosition: playerPos,
    playerYaw,
    vehiclePosition: vehiclePos,
    vehicleYaw,
    jobs,
    life: {
      day: Math.max(1, Math.floor(lifeRaw.day)),
      timeMinutes: ((lifeRaw.timeMinutes % 1440) + 1440) % 1440,
      cash: Math.max(0, Math.round(lifeRaw.cash)),
      bank: Math.max(0, Math.round(lifeRaw.bank)),
      kosRentedUntilDay: Math.max(0, Math.floor(lifeRaw.kosRentedUntilDay)),
      hunger: clampStat(lifeRaw.hunger),
      energy: clampStat(lifeRaw.energy),
      hygiene: clampStat(lifeRaw.hygiene),
      mood: clampStat(lifeRaw.mood),
      vehicleFuel: clampStat(lifeRaw.vehicleFuel),
      vehicleCondition: isFiniteNum(lifeRaw.vehicleCondition)
        ? clampStat(lifeRaw.vehicleCondition)
        : INITIAL_LIFE_SNAPSHOT.vehicleCondition,
      vehicleCleanliness: isFiniteNum(lifeRaw.vehicleCleanliness)
        ? clampStat(lifeRaw.vehicleCleanliness)
        : INITIAL_LIFE_SNAPSHOT.vehicleCleanliness,
      vehiclePaintId,
      vehicleUpgrades,
      inventory,
      npcAffinity,
    },
  };
}

function openSaveDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB tidak tersedia di browser ini.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Gagal membuka penyimpanan lokal.'));
  });
}

export async function saveGameToIndexedDb(): Promise<{ ok: boolean; savedAt?: string; message: string }> {
  try {
    const life = useLifeStore.getState();
    const job = useJobStore.getState();
    const game = useGameStore.getState();
    const savedAt = new Date().toISOString();

    const isInsideKos = game.activeZone === 'kos-interior';
    const savedPlayerPos: [number, number, number] = isInsideKos
      ? [...WORLD_CONFIG.kosExteriorDoorPos]
      : [
          runtimeSim.playerPosition.x,
          Math.max(0.12, runtimeSim.playerPosition.y),
          runtimeSim.playerPosition.z,
        ];

    const payload: JogjaSavePayload = {
      version: SAVE_SCHEMA_VERSION,
      savedAt,
      weather: game.weather,
      playerPosition: savedPlayerPos,
      playerYaw: runtimeSim.playerFacingYaw,
      vehiclePosition: [
        runtimeSim.vehicle.x,
        Math.max(0.16, runtimeSim.vehicle.y),
        runtimeSim.vehicle.z,
      ],
      vehicleYaw: runtimeSim.vehicle.yaw,
      jobs: {
        completedDeliveries: job.completedDeliveries,
        reputation: job.reputation,
        story: { ...job.story },
        chapter2: { ...job.chapter2 },
        chapter3: { ...job.chapter3 },
        chapter4: { ...job.chapter4 },
      },
      life: {
        day: life.day,
        timeMinutes: life.timeMinutes,
        cash: life.cash,
        bank: life.bank,
        kosRentedUntilDay: life.kosRentedUntilDay,
        hunger: life.hunger,
        energy: life.energy,
        hygiene: life.hygiene,
        mood: life.mood,
        vehicleFuel: life.vehicleFuel,
        vehicleCondition: life.vehicleCondition,
        vehicleCleanliness: life.vehicleCleanliness,
        vehiclePaintId: life.vehiclePaintId,
        vehicleUpgrades: { ...life.vehicleUpgrades },
        inventory: { ...life.inventory },
        npcAffinity: { ...life.npcAffinity },
      },
    };

    const db = await openSaveDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(payload, SLOT_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Gagal menulis save data.'));
    });
    db.close();

    useLifeStore.getState().setLastSavedAt(savedAt);
    return { ok: true, savedAt, message: 'Progres permainan berhasil disimpan ke browser.' };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Gagal menyimpan progres.',
    };
  }
}

export async function loadGameFromIndexedDb(): Promise<{ ok: boolean; found: boolean; message: string }> {
  try {
    const db = await openSaveDb();
    const raw = await new Promise<unknown>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(SLOT_KEY);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error ?? new Error('Gagal membaca save data.'));
    });
    db.close();

    if (raw === undefined || raw === null) {
      return { ok: false, found: false, message: 'Belum ada data simpanan lokal.' };
    }

    const validated = validateSavePayload(raw);
    if (!validated) {
      return {
        ok: false,
        found: true,
        message: 'Data simpanan rusak atau format lama; dilewati dengan aman.',
      };
    }

    useLifeStore.getState().applySnapshot(validated.life, validated.savedAt);
    if (validated.jobs) {
      useJobStore.getState().applyJobSnapshot(validated.jobs);
    }
    const game = useGameStore.getState();
    game.setWeather(validated.weather);
    game.setControlMode('foot');
    game.setSeatedTarget(null);

    runtimeSim.playerTeleportTarget = validated.playerPosition;
    runtimeSim.playerFacingYaw = validated.playerYaw;
    runtimeSim.cameraYaw = validated.playerYaw + Math.PI;
    runtimeSim.cameraSnapRequested = true;
    runtimeSim.vehicleTeleportTarget = {
      position: validated.vehiclePosition,
      yaw: validated.vehicleYaw,
    };

    return { ok: true, found: true, message: 'Data simpanan lokal berhasil dimuat.' };
  } catch (err) {
    return {
      ok: false,
      found: false,
      message: err instanceof Error ? err.message : 'Gagal memuat penyimpanan lokal.',
    };
  }
}

export interface SavedGameSummary {
  day: number;
  timeMinutes: number;
  cash: number;
  savedAt: string;
}

export async function peekSavedGameSummary(): Promise<SavedGameSummary | null> {
  try {
    const db = await openSaveDb();
    const raw = await new Promise<unknown>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(SLOT_KEY);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    db.close();
    const validated = validateSavePayload(raw);
    if (!validated) return null;
    return {
      day: validated.life.day,
      timeMinutes: validated.life.timeMinutes,
      cash: validated.life.cash,
      savedAt: validated.savedAt,
    };
  } catch {
    return null;
  }
}

export async function clearSavedGame(): Promise<void> {
  try {
    const db = await openSaveDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(SLOT_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore delete errors if DB was never created.
  }
}
