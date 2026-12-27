import { create } from 'zustand';
import { DELIVERY_ROUTES, DeliveryRoute } from '../../data/jobs/deliveries';
import { formatRupiah } from '../../data/economy/prices';
import { soundEngine } from '../audio/SoundEngine';
import { useGameStore } from '../core/gameStore';
import { useLifeStore } from '../life/lifeStore';
import { saveGameToIndexedDb } from '../save/saveManager';

export interface ActiveDeliveryJob {
  routeId: string;
  stage: 'pickup' | 'dropoff';
  remainingSeconds: number;
}

export interface NewcomerStoryFlags {
  ateFood: boolean;
  rodeMotorcycle: boolean;
  completedDelivery: boolean;
  restedAtKos: boolean;
  chapterBonusClaimed: boolean;
}

export interface Chapter2StoryFlags {
  usedInventoryItem: boolean;
  servicedBike: boolean;
  repaintedBike: boolean;
  bankedOrRented: boolean;
  chapter2BonusClaimed: boolean;
}

export interface Chapter3StoryFlags {
  befriendedSari: boolean;
  visitedUgm: boolean;
  visitedTugu: boolean;
  threeDeliveries: boolean;
  chapter3BonusClaimed: boolean;
}

export interface Chapter4StoryFlags {
  visitedMalioboro: boolean;
  visitedPakuwon: boolean;
  upgradedBike: boolean;
  savedOneMillion: boolean;
  chapter4BonusClaimed: boolean;
}

export interface JobSnapshot {
  completedDeliveries: number;
  reputation: number;
  story: NewcomerStoryFlags;
  chapter2: Chapter2StoryFlags;
  chapter3: Chapter3StoryFlags;
  chapter4: Chapter4StoryFlags;
}

export const INITIAL_JOB_SNAPSHOT: JobSnapshot = {
  completedDeliveries: 0,
  reputation: 0,
  story: {
    ateFood: false,
    rodeMotorcycle: false,
    completedDelivery: false,
    restedAtKos: false,
    chapterBonusClaimed: false,
  },
  chapter2: {
    usedInventoryItem: false,
    servicedBike: false,
    repaintedBike: false,
    bankedOrRented: false,
    chapter2BonusClaimed: false,
  },
  chapter3: {
    befriendedSari: false,
    visitedUgm: false,
    visitedTugu: false,
    threeDeliveries: false,
    chapter3BonusClaimed: false,
  },
  chapter4: {
    visitedMalioboro: false,
    visitedPakuwon: false,
    upgradedBike: false,
    savedOneMillion: false,
    chapter4BonusClaimed: false,
  },
};

interface JobStoreState extends JobSnapshot {
  activeJob: ActiveDeliveryJob | null;
  acceptJob: (routeId: string) => { ok: boolean; message: string };
  cancelJob: () => void;
  advanceJobStage: () => void;
  tickJobTimer: (dt: number) => void;
  markStoryFlag: (key: keyof Omit<NewcomerStoryFlags, 'chapterBonusClaimed'>) => void;
  markChapter2Flag: (key: keyof Omit<Chapter2StoryFlags, 'chapter2BonusClaimed'>) => void;
  markChapter3Flag: (key: keyof Omit<Chapter3StoryFlags, 'chapter3BonusClaimed'>) => void;
  markChapter4Flag: (key: keyof Omit<Chapter4StoryFlags, 'chapter4BonusClaimed'>) => void;
  applyJobSnapshot: (snap: JobSnapshot) => void;
  resetJobs: () => void;
}

export function getRouteById(routeId: string): DeliveryRoute | undefined {
  return DELIVERY_ROUTES.find((r) => r.id === routeId);
}

export const useJobStore = create<JobStoreState>((set, get) => ({
  ...INITIAL_JOB_SNAPSHOT,
  activeJob: null,

  acceptJob: (routeId) => {
    const s = get();
    if (s.activeJob) {
      return { ok: false, message: 'Selesaikan atau batalkan order aktif terlebih dahulu.' };
    }
    const route = getRouteById(routeId);
    if (!route) {
      return { ok: false, message: 'Order tidak ditemukan.' };
    }
    set({
      activeJob: {
        routeId: route.id,
        stage: 'pickup',
        remainingSeconds: route.timeLimitSeconds,
      },
    });
    useGameStore
      .getState()
      .showFeedback(
        'Order Kurir Diterima',
        `Ambil pesanan di ${route.pickupName}, lalu antar ke ${route.dropoffName} (${formatRupiah(route.reward)}).`
      );
    return { ok: true, message: `Order dimulai. Menuju ${route.pickupName}.` };
  },

  cancelJob: () => {
    if (!get().activeJob) return;
    set({ activeJob: null });
    useGameStore.getState().showFeedback('Order Dibatalkan', 'Order kurir aktif telah dibatalkan.');
  },

  advanceJobStage: () => {
    const s = get();
    if (!s.activeJob) return;
    const route = getRouteById(s.activeJob.routeId);
    if (!route) {
      set({ activeJob: null });
      return;
    }

    if (s.activeJob.stage === 'pickup') {
      set({
        activeJob: {
          ...s.activeJob,
          stage: 'dropoff',
        },
      });
      const isOjol = route.jobType === 'ojol';
      useGameStore
        .getState()
        .showFeedback(
          isOjol ? `${route.passengerName ?? 'Penumpang'} Naik Motor` : 'Pesanan Diambil',
          isOjol
            ? `Bonceng ${route.passengerName ?? 'penumpang'} ke ${route.dropoffName} dengan hati-hati.`
            : `Antar pesanan ke ${route.dropoffName} sebelum waktu habis.`
        );
      return;
    }

    // Dropoff completed: pay cash reward directly and update reputation & story progress.
    const isOjol = route.jobType === 'ojol';
    useLifeStore
      .getState()
      .receiveIncome(isOjol ? `Ojol: ${route.dropoffName}` : `Kurir: ${route.title}`, route.reward, -5, 10);

    const nextStory: NewcomerStoryFlags = {
      ...s.story,
      completedDelivery: true,
    };

    const nextDeliveries = s.completedDeliveries + 1;
    set({
      activeJob: null,
      completedDeliveries: nextDeliveries,
      reputation: s.reputation + (isOjol ? 15 : 10),
      story: nextStory,
    });

    useGameStore
      .getState()
      .showFeedback(
        isOjol ? 'Pengantaran Ojol Selesai' : 'Pengantaran Selesai',
        `Kamu menerima ${formatRupiah(route.reward)} tunai (+${isOjol ? 15 : 10} Reputasi).`
      );

    get().markStoryFlag('completedDelivery');
    if (nextDeliveries >= 3) {
      get().markChapter3Flag('threeDeliveries');
    }
    const lifeAfter = useLifeStore.getState();
    if (lifeAfter.cash + lifeAfter.bank >= 1_000_000) {
      get().markChapter4Flag('savedOneMillion');
    }
    void saveGameToIndexedDb();
  },

  tickJobTimer: (dt) => {
    const s = get();
    if (!s.activeJob) return;
    const nextSec = s.activeJob.remainingSeconds - dt;
    if (nextSec <= 0) {
      set({ activeJob: null });
      useGameStore
        .getState()
        .showFeedback('Waktu Order Habis', 'Pengantaran terlambat dan dibatalkan otomatis.');
      return;
    }
    set({
      activeJob: {
        ...s.activeJob,
        remainingSeconds: nextSec,
      },
    });
  },

  markStoryFlag: (key) => {
    const s = get();
    if (s.story[key] && s.story.chapterBonusClaimed) return;

    const updated: NewcomerStoryFlags = {
      ...s.story,
      [key]: true,
    };

    const allDone =
      updated.ateFood &&
      updated.rodeMotorcycle &&
      updated.completedDelivery &&
      updated.restedAtKos;

    if (allDone && !updated.chapterBonusClaimed) {
      updated.chapterBonusClaimed = true;
      useLifeStore.getState().receiveIncome('Bonus Bab 1: Pendatang Baru', 50_000, 0, 15);
      soundEngine.playSuccessChime(useGameStore.getState().audioEnabled);
      useGameStore
        .getState()
        .showFeedback(
          'Bab 1 Pendatang Baru Selesai',
          'Semua target awal tercapai! Bonus Rp50.000 masuk ke uang tunai. Selamat menjelajah Jogja bebas!'
        );
    }

    set({ story: updated });
  },

  markChapter2Flag: (key) => {
    const s = get();
    if (s.chapter2[key] && s.chapter2.chapter2BonusClaimed) return;

    const updated: Chapter2StoryFlags = {
      ...s.chapter2,
      [key]: true,
    };

    const allDone =
      updated.usedInventoryItem &&
      updated.servicedBike &&
      updated.repaintedBike &&
      updated.bankedOrRented;

    if (allDone && !updated.chapter2BonusClaimed) {
      updated.chapter2BonusClaimed = true;
      useLifeStore.getState().receiveIncome('Bonus Bab 2: Kehidupan Baru', 75_000, 0, 18);
      soundEngine.playSuccessChime(useGameStore.getState().audioEnabled);
      useGameStore
        .getState()
        .showFeedback(
          'Bab 2 Kehidupan Baru Selesai',
          'Semua target mandiri tercapai! Bonus Rp75.000 masuk ke uang tunai.'
        );
    }

    set({ chapter2: updated });
  },

  markChapter3Flag: (key) => {
    const s = get();
    if (s.chapter3[key] && s.chapter3.chapter3BonusClaimed) return;

    const updated: Chapter3StoryFlags = {
      ...s.chapter3,
      [key]: true,
    };

    const allDone =
      updated.befriendedSari &&
      updated.visitedUgm &&
      updated.visitedTugu &&
      updated.threeDeliveries;

    if (allDone && !updated.chapter3BonusClaimed) {
      updated.chapter3BonusClaimed = true;
      useLifeStore.getState().receiveIncome('Bonus Bab 3: Mulai Berkembang', 125_000, 0, 20);
      soundEngine.playSuccessChime(useGameStore.getState().audioEnabled);
      useGameStore
        .getState()
        .showFeedback(
          'Bab 3 Mulai Berkembang Selesai',
          'Kamu makin dikenal di Yogyakarta! Bonus Rp125.000 masuk ke uang tunai.'
        );
    }

    set({ chapter3: updated });
  },

  markChapter4Flag: (key) => {
    const s = get();
    if (s.chapter4[key] && s.chapter4.chapter4BonusClaimed) return;

    const updated: Chapter4StoryFlags = {
      ...s.chapter4,
      [key]: true,
    };

    const allDone =
      updated.visitedMalioboro &&
      updated.visitedPakuwon &&
      updated.upgradedBike &&
      updated.savedOneMillion;

    if (allDone && !updated.chapter4BonusClaimed) {
      updated.chapter4BonusClaimed = true;
      useLifeStore.getState().receiveIncome('Bonus Bab 4: Hidup Sesuai Pilihan', 200_000, 0, 25);
      soundEngine.playSuccessChime(useGameStore.getState().audioEnabled);
      useGameStore
        .getState()
        .showFeedback(
          'Bab 4 Hidup Sesuai Pilihan Selesai',
          'Selamat! Semua target utama JOGJA LIFE tercapai (+Rp200.000). Lanjutkan petualangan bebasmu!'
        );
    }

    set({ chapter4: updated });
  },

  applyJobSnapshot: (snap) =>
    set({
      completedDeliveries: snap.completedDeliveries,
      reputation: snap.reputation,
      story: { ...snap.story },
      chapter2: { ...INITIAL_JOB_SNAPSHOT.chapter2, ...(snap.chapter2 ?? {}) },
      chapter3: { ...INITIAL_JOB_SNAPSHOT.chapter3, ...(snap.chapter3 ?? {}) },
      chapter4: { ...INITIAL_JOB_SNAPSHOT.chapter4, ...(snap.chapter4 ?? {}) },
      activeJob: null,
    }),

  resetJobs: () =>
    set({
      ...INITIAL_JOB_SNAPSHOT,
      story: { ...INITIAL_JOB_SNAPSHOT.story },
      chapter2: { ...INITIAL_JOB_SNAPSHOT.chapter2 },
      chapter3: { ...INITIAL_JOB_SNAPSHOT.chapter3 },
      chapter4: { ...INITIAL_JOB_SNAPSHOT.chapter4 },
      activeJob: null,
    }),
}));
