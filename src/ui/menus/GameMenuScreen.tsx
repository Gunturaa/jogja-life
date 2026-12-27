import { useEffect, useState } from 'react';
import { formatRupiah } from '../../data/economy/prices';
import { INVENTORY_ITEMS, InventoryItemDef, ItemCategory } from '../../data/items/items';
import { DELIVERY_ROUTES } from '../../data/jobs/deliveries';
import { soundEngine } from '../../game/audio/SoundEngine';
import { PLAYER_CONFIG, VEHICLE_CONFIG } from '../../game/core/config';
import { GraphicsQuality, runtimeSim, useGameStore, WeatherMode } from '../../game/core/gameStore';
import { DRAW_DISTANCE_BUDGETS } from '../../game/engine/renderDistance';
import { getRouteById, useJobStore } from '../../game/jobs/jobStore';
import { formatClock, getTimeBandLabel, useLifeStore } from '../../game/life/lifeStore';
import { JOGJA_HUBS, JOGJA_ROAD_CHUNKS } from '../../game/world/streaming/JogjaRoadNetwork';
import {
  clearSavedGame,
  loadGameFromIndexedDb,
  saveGameToIndexedDb,
} from '../../game/save/saveManager';
import {
  BagIcon,
  BankIcon,
  BriefcaseIcon,
  CloseIcon,
  MapIcon,
  UserStatusIcon,
  WalletIcon,
} from '../hud/HudIcons';

type MenuTabId = 'map' | 'jobs' | 'inventory' | 'status';

const MENU_TABS: Array<{ id: MenuTabId; label: string; keyHint: string }> = [
  { id: 'map', label: 'Peta Distrik', keyHint: 'M' },
  { id: 'jobs', label: 'Order & Target', keyHint: 'J' },
  { id: 'inventory', label: 'Tas Bekal', keyHint: 'I' },
  { id: 'status', label: 'Status & Sistem', keyHint: 'Tab' },
];

const MAP_MIN_X = -2650;
const MAP_MAX_X = 560;
const MAP_MIN_Z = -380;
const MAP_MAX_Z = 3920;
const VIEW_W = 460;
const VIEW_H = 560;

function toMapX(worldX: number): number {
  return ((worldX - MAP_MIN_X) / (MAP_MAX_X - MAP_MIN_X)) * VIEW_W;
}

function toMapY(worldZ: number): number {
  return ((worldZ - MAP_MIN_Z) / (MAP_MAX_Z - MAP_MIN_Z)) * VIEW_H;
}

const CATEGORY_LABELS: Record<ItemCategory, string> = {
  food: 'Makanan',
  drink: 'Minuman',
  care: 'Perawatan',
  fuel: 'Cadangan BBM',
};

const WEATHER_LABELS: Record<WeatherMode, string> = {
  rain: 'Hujan Basah',
  wet: 'Sehabis Hujan',
  clear: 'Cerah',
};

const QUALITY_LABELS: Record<GraphicsQuality, string> = {
  high: 'Tinggi',
  medium: 'Sedang',
  low: 'Rendah',
};

function formatTimer(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

function conditionLabel(value: number): string {
  if (value >= 70) return 'Baik';
  if (value >= 35) return 'Cukup';
  return 'Rendah';
}

function formatSavedTimestamp(iso: string | null): string {
  if (!iso) return 'Belum disimpan';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Tersimpan';
  return date.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatItemEffects(item: InventoryItemDef): string {
  const parts: string[] = [];
  if (item.hungerDelta) parts.push(`+${item.hungerDelta} Lapar`);
  if (item.energyDelta) parts.push(`+${item.energyDelta} Energi`);
  if (item.hygieneDelta) parts.push(`+${item.hygieneDelta} Kebersihan`);
  if (item.moodDelta) parts.push(`+${item.moodDelta} Mood`);
  if (item.fuelDelta) parts.push(`+${item.fuelDelta}% BBM`);
  return parts.join(' · ');
}

function isMenuTab(modal: string | null): modal is MenuTabId {
  return modal === 'map' || modal === 'jobs' || modal === 'inventory' || modal === 'status';
}

export function GameMenuScreen() {
  const activeModal = useLifeStore((s) => s.activeModal);
  const openModal = useLifeStore((s) => s.openModal);
  const closeModal = useLifeStore((s) => s.closeModal);

  const day = useLifeStore((s) => s.day);
  const timeMinutes = useLifeStore((s) => s.timeMinutes);
  const timePaused = useLifeStore((s) => s.timePaused);
  const cash = useLifeStore((s) => s.cash);
  const bank = useLifeStore((s) => s.bank);
  const kosRentedUntilDay = useLifeStore((s) => s.kosRentedUntilDay);
  const hunger = useLifeStore((s) => s.hunger);
  const energy = useLifeStore((s) => s.energy);
  const hygiene = useLifeStore((s) => s.hygiene);
  const mood = useLifeStore((s) => s.mood);
  const vehicleFuel = useLifeStore((s) => s.vehicleFuel);
  const vehicleCondition = useLifeStore((s) => s.vehicleCondition);
  const vehicleCleanliness = useLifeStore((s) => s.vehicleCleanliness);
  const inventory = useLifeStore((s) => s.inventory);
  const lastSavedAt = useLifeStore((s) => s.lastSavedAt);
  const transactions = useLifeStore((s) => s.transactions);

  const useInventoryItem = useLifeStore((s) => s.useInventoryItem);
  const toggleTimePaused = useLifeStore((s) => s.toggleTimePaused);
  const advanceTime = useLifeStore((s) => s.advanceTime);
  const resetLife = useLifeStore((s) => s.resetLife);

  const activeJob = useJobStore((s) => s.activeJob);
  const completedDeliveries = useJobStore((s) => s.completedDeliveries);
  const reputation = useJobStore((s) => s.reputation);
  const story = useJobStore((s) => s.story);
  const chapter2 = useJobStore((s) => s.chapter2);
  const chapter3 = useJobStore((s) => s.chapter3);
  const chapter4 = useJobStore((s) => s.chapter4);
  const acceptJob = useJobStore((s) => s.acceptJob);
  const cancelJob = useJobStore((s) => s.cancelJob);

  const cameraMode = useGameStore((s) => s.cameraMode);
  const weather = useGameStore((s) => s.weather);
  const graphicsQuality = useGameStore((s) => s.graphicsQuality);
  const audioEnabled = useGameStore((s) => s.audioEnabled);
  const toggleCameraMode = useGameStore((s) => s.toggleCameraMode);
  const cycleWeather = useGameStore((s) => s.cycleWeather);
  const cycleGraphicsQuality = useGameStore((s) => s.cycleGraphicsQuality);
  const toggleAudio = useGameStore((s) => s.toggleAudio);

  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [, setMapTick] = useState(0);

  const isOpen = isMenuTab(activeModal);
  const activeTab: MenuTabId = isOpen ? activeModal : 'status';

  useEffect(() => {
    setNotice(null);
  }, [activeModal]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeModal();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, closeModal]);

  useEffect(() => {
    if (!isOpen || activeTab !== 'map') return;
    const id = window.setInterval(() => setMapTick((t) => t + 1), 220);
    return () => window.clearInterval(id);
  }, [isOpen, activeTab]);

  if (!isOpen) return null;

  const activeRoute = activeJob ? getRouteById(activeJob.routeId) : undefined;
  const targetPos =
    activeJob && activeRoute
      ? activeJob.stage === 'pickup'
        ? activeRoute.pickupPosition
        : activeRoute.dropoffPosition
      : null;

  const bagEntries = Object.entries(inventory)
    .filter(([, qty]) => qty > 0)
    .map(([id, qty]) => ({ def: INVENTORY_ITEMS[id], qty }))
    .filter((e): e is { def: InventoryItemDef; qty: number } => Boolean(e.def));
  const totalBagItems = bagEntries.reduce((sum, e) => sum + e.qty, 0);

  const stats = [
    { label: 'Lapar', value: Math.round(hunger) },
    { label: 'Energi', value: Math.round(energy) },
    { label: 'Kebersihan', value: Math.round(hygiene) },
    { label: 'Mood', value: Math.round(mood) },
    { label: 'BBM RX-King', value: Math.round(vehicleFuel) },
    { label: 'Mesin RX-King', value: Math.round(vehicleCondition) },
    { label: 'Kilap Cat Motor', value: Math.round(vehicleCleanliness) },
  ];

  const checklist1 = [
    { label: 'Beli makanan pertama di Warung / Kedai', done: story.ateFood },
    { label: 'Kendarai Yamaha RX-King 2-Tak (F)', done: story.rodeMotorcycle },
    { label: 'Selesaikan 1 pengantaran kurir / ojol', done: story.completedDelivery },
    { label: 'Sewa atau istirahat di Kos Condongcatur', done: story.restedAtKos },
  ];
  const done1 = checklist1.filter((c) => c.done).length;

  const checklist2 = [
    { label: 'Gunakan item bekal dari Tas (I)', done: chapter2.usedInventoryItem },
    { label: 'Cuci atau servis mesin RX-King di Bengkel Pak Budi', done: chapter2.servicedBike },
    { label: 'Ganti warna cat tangki RX-King di Bengkel', done: chapter2.repaintedBike },
    { label: 'Transaksi ATM Minimarket atau bayar sewa Kos', done: chapter2.bankedOrRented },
  ];
  const done2 = checklist2.filter((c) => c.done).length;

  const checklist3 = [
    { label: 'Akrab dengan Bu Sari di Warung (Keakraban >= 25%)', done: chapter3.befriendedSari },
    { label: 'Kunjungi Kampus & Bundaran UGM (Jl. Kaliurang)', done: chapter3.visitedUgm },
    { label: 'Kunjungi Monumen Tugu Pal Putih Yogyakarta', done: chapter3.visitedTugu },
    { label: 'Selesaikan 3 order kurir / ojol', done: chapter3.threeDeliveries },
  ];
  const done3 = checklist3.filter((c) => c.done).length;

  const checklist4 = [
    { label: 'Jelajahi Koridor Jl. Malioboro', done: chapter4.visitedMalioboro },
    { label: 'Kunjungi Pakuwon Mall di Ringroad Timur', done: chapter4.visitedPakuwon },
    { label: 'Pasang 1 upgrade performa RX-King di Bengkel Pak Budi', done: chapter4.upgradedBike },
    { label: 'Kumpulkan total dana (Kas + Bank) >= Rp1.000.000', done: chapter4.savedOneMillion },
  ];
  const done4 = checklist4.filter((c) => c.done).length;

  const handleSave = async () => {
    setBusy(true);
    const res = await saveGameToIndexedDb();
    setNotice({ ok: res.ok, text: res.message });
    setBusy(false);
  };

  const handleLoad = async () => {
    setBusy(true);
    const res = await loadGameFromIndexedDb();
    setNotice({ ok: res.ok, text: res.message });
    setBusy(false);
  };

  const handleReset = async () => {
    setBusy(true);
    await clearSavedGame();
    resetLife();
    useJobStore.getState().resetJobs();
    const game = useGameStore.getState();
    game.setActiveZone('condongcatur');
    game.clearTurnSignal();
    game.setControlMode('foot');
    game.setSeatedTarget(null);
    runtimeSim.playerTeleportTarget = [...PLAYER_CONFIG.spawnPosition];
    runtimeSim.vehicleTeleportTarget = {
      position: [...VEHICLE_CONFIG.spawnPosition],
      yaw: VEHICLE_CONFIG.spawnYaw,
    };
    game.showFeedback('Mulai Baru', 'Progres dan posisi dikembalikan ke awal Hari 1.');
    setBusy(false);
  };

  const handleFastTravel = (
    name: string,
    pos: [number, number, number],
    yaw: number
  ) => {
    const game = useGameStore.getState();
    game.setActiveZone('condongcatur');
    game.setSeatedTarget(null);
    game.setControlMode('foot');
    const sideX = Math.cos(yaw) * 1.65;
    const sideZ = -Math.sin(yaw) * 1.65;
    runtimeSim.playerTeleportTarget = [pos[0] + sideX, 0.22, pos[2] + sideZ];
    runtimeSim.playerFacingYaw = yaw;
    runtimeSim.cameraYaw = yaw + Math.PI;
    runtimeSim.cameraPitch = 0.16;
    runtimeSim.cameraSnapRequested = true;
    runtimeSim.vehicleTeleportTarget = {
      position: [pos[0], 0.22, pos[2]],
      yaw,
    };
    closeModal();
    game.showFeedback('Pindah Cepat (RX-King)', `Tiba di ${name}. Tekan F untuk naik RX-King.`);
  };

  const px = toMapX(runtimeSim.playerPosition.x);
  const py = toMapY(runtimeSim.playerPosition.z);
  const vx = toMapX(runtimeSim.vehicle.x);
  const vy = toMapY(runtimeSim.vehicle.z);

  const renderTabIcon = (id: MenuTabId) => {
    if (id === 'map') return <MapIcon size={16} />;
    if (id === 'jobs') return <BriefcaseIcon size={16} />;
    if (id === 'inventory') return <BagIcon size={16} />;
    return <UserStatusIcon size={16} />;
  };

  return (
    <div
      className="game-menu-screen"
      role="dialog"
      aria-modal="true"
      aria-label="Menu Permainan JOGJA LIFE"
    >
      {/* Top Game Navigation Bar */}
      <header className="game-menu-topbar">
        <div className="game-menu-brand">
          <span className="game-brand-title">JOGJA LIFE</span>
          <span className="game-brand-meta">
            HARI {day} · {formatClock(timeMinutes)} · {getTimeBandLabel(timeMinutes).toUpperCase()}
          </span>
        </div>

        <nav className="game-menu-tabs" aria-label="Menu Utama Permainan">
          {MENU_TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                className={active ? 'game-tab-btn game-tab-btn-active' : 'game-tab-btn'}
                aria-current={active ? 'page' : undefined}
                onClick={() => openModal(tab.id)}
              >
                {renderTabIcon(tab.id)}
                <span>{tab.label}</span>
                {tab.id === 'inventory' && totalBagItems > 0 && (
                  <span className="game-tab-count">{totalBagItems}</span>
                )}
                <kbd className="game-key-badge">{tab.keyHint}</kbd>
              </button>
            );
          })}
        </nav>

        <div className="game-menu-right">
          <div className="game-menu-balances">
            <span className="game-bal-cash" title="Uang Tunai">
              <WalletIcon size={14} /> {formatRupiah(cash)}
            </span>
            <span className="game-bal-bank" title="Saldo Bank">
              <BankIcon size={14} /> {formatRupiah(bank)}
            </span>
          </div>

          <button
            type="button"
            className="game-close-btn"
            onClick={closeModal}
            aria-label="Kembali ke permainan"
            title="Kembali [Esc]"
          >
            <span>LANJUT</span>
            <CloseIcon size={15} />
          </button>
        </div>
      </header>

      {/* Main Game Menu Body */}
      <div className="game-menu-body">
        {notice && (
          <div
            className={notice.ok ? 'game-notice game-notice-ok' : 'game-notice game-notice-err'}
            role="status"
          >
            {notice.text}
          </div>
        )}

        {/* TAB 1: TACTICAL DISTRICT MAP */}
        {activeTab === 'map' && (
          <div className="game-split-map">
            <section className="game-frame game-map-stage" aria-label="Peta Taktis Condongcatur dan Koridor Jakal">
              <svg
                className="game-map-svg"
                viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
                role="img"
                aria-label="Peta jalan dan lokasi Distrik Condongcatur serta Koridor Jakal"
              >
                <rect width={VIEW_W} height={VIEW_H} fill="#141311" />

                {/* Full 1:1 Yogyakarta Road Corridors (4.2km x 4.2km real OSM proportions) */}
                {JOGJA_ROAD_CHUNKS.map((c) => {
                  const isX = c.axis === 'x';
                  const x1 = toMapX(isX ? c.centerX - c.length / 2 : c.centerX);
                  const y1 = toMapY(isX ? c.centerZ : c.centerZ - c.length / 2);
                  const x2 = toMapX(isX ? c.centerX + c.length / 2 : c.centerX);
                  const y2 = toMapY(isX ? c.centerZ : c.centerZ + c.length / 2);
                  return (
                    <line
                      key={c.id}
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke={c.style === 'ringroad' ? '#5e584e' : '#4a4640'}
                      strokeWidth={c.style === 'ringroad' ? 7.5 : 5}
                      strokeLinecap="square"
                    />
                  );
                })}

                {/* Condongcatur Core Cross */}
                <line
                  x1={toMapX(-64)}
                  y1={toMapY(7.2)}
                  x2={toMapX(64)}
                  y2={toMapY(7.2)}
                  stroke="#5e584e"
                  strokeWidth={7.5}
                />
                <line
                  x1={toMapX(18.5)}
                  y1={toMapY(-64)}
                  x2={toMapX(18.5)}
                  y2={toMapY(64)}
                  stroke="#4a4640"
                  strokeWidth={5}
                />

                {/* Bundaran UGM & Simpang Tugu roundabouts */}
                <circle cx={toMapX(-1460)} cy={toMapY(1935)} r={8.5} fill="#3b3833" stroke="#80786e" strokeWidth="1.2" />
                <circle cx={toMapX(-1460)} cy={toMapY(1935)} r={3.2} fill="#3c6e3b" />
                <circle cx={toMapX(-2380)} cy={toMapY(2680)} r={9.5} fill="#3b3833" stroke="#e87d4b" strokeWidth="1.4" />
                <circle cx={toMapX(-2380)} cy={toMapY(2680)} r={3.2} fill="#f5f0e6" />

                {/* Authentic Road Labels (spaced cleanly with zero overlap) */}
                <text x={toMapX(-720)} y={toMapY(145)} textAnchor="middle" fill="#a8a095" fontSize="8" fontWeight="700">
                  JL. PADJAJARAN (RINGROAD UTARA · 1.9 KM)
                </text>
                <text x={toMapX(-1380)} y={toMapY(720)} textAnchor="start" fill="#a8a095" fontSize="8" fontWeight="700">
                  JL. KALIURANG
                </text>
                <text x={toMapX(85)} y={toMapY(980)} textAnchor="start" fill="#a8a095" fontSize="8" fontWeight="700">
                  JL. AFFANDI
                </text>
                <text x={toMapX(-720)} y={toMapY(1855)} textAnchor="middle" fill="#a8a095" fontSize="8" fontWeight="700">
                  JL. COLOMBO
                </text>
                <text x={toMapX(-1860)} y={toMapY(2795)} textAnchor="middle" fill="#a8a095" fontSize="8" fontWeight="700">
                  JL. SUDIRMAN
                </text>
                <text x={toMapX(-2290)} y={toMapY(3360)} textAnchor="start" fill="#e87d4b" fontSize="8.5" fontWeight="800">
                  MALIOBORO
                </text>

                {/* Major Landmark Pins */}
                {[
                  { id: 'cc-core', shortName: 'Condongcatur', x: 18.5, z: 7.2 },
                  ...JOGJA_HUBS,
                ].map((lm) => {
                  const lx = toMapX(lm.x);
                  const ly = toMapY(lm.z);
                  const labelOffset =
                    lm.id === 'pakuwon-mall'
                      ? { dx: 0, dy: 16, anchor: 'middle' as const }
                      : lm.id === 'cc-core'
                        ? { dx: -8, dy: -9, anchor: 'end' as const }
                        : lm.id === 'kentungan'
                          ? { dx: -6, dy: -10, anchor: 'middle' as const }
                          : lm.id === 'tugu-jogja'
                            ? { dx: 10, dy: -13, anchor: 'start' as const }
                            : { dx: 0, dy: -9, anchor: 'middle' as const };
                  return (
                    <g key={lm.id}>
                      <rect x={lx - 4} y={ly - 4} width={8} height={8} fill="#c8c0b4" />
                      <text
                        x={lx + labelOffset.dx}
                        y={ly + labelOffset.dy}
                        textAnchor={labelOffset.anchor}
                        fill="#f5f0e6"
                        fontSize="9"
                        fontWeight="800"
                      >
                        {lm.shortName}
                      </text>
                    </g>
                  );
                })}

                {/* Active Objective Target */}
                {targetPos && (
                  <g>
                    <circle
                      cx={toMapX(targetPos[0])}
                      cy={toMapY(targetPos[2])}
                      r={12}
                      fill="none"
                      stroke="#e87d4b"
                      strokeWidth="2.4"
                    />
                    <circle
                      cx={toMapX(targetPos[0])}
                      cy={toMapY(targetPos[2])}
                      r={4.5}
                      fill="#e87d4b"
                    />
                  </g>
                )}

                {/* RX-King marker */}
                <rect
                  x={vx - 5}
                  y={vy - 5}
                  width={10}
                  height={10}
                  fill="#e87d4b"
                  stroke="#121110"
                  strokeWidth="1.5"
                />

                {/* Player marker */}
                <circle cx={px} cy={py} r={5.8} fill="#f5f0e6" stroke="#121110" strokeWidth="2" />
              </svg>
            </section>

            <aside className="game-frame game-map-sidebar">
              <h2 className="game-section-title">Legenda & Lokasi</h2>
              <ul className="legend-list">
                <li>
                  <span className="legend-dot legend-player" /> Posisi Kamu
                </li>
                <li>
                  <span className="legend-dot legend-bike" /> Yamaha RX-King 2-Tak
                </li>
                <li>
                  <span className="legend-dot legend-target" /> Tujuan Order Aktif
                </li>
                <li>
                  <span className="legend-dot legend-traffic" /> Lalu Lintas Aktif
                </li>
                <li>
                  <span className="legend-dot legend-poi" /> Titik Lokasi Distrik
                </li>
              </ul>

              <h3 className="game-sub-title">Pindah Cepat Yogyakarta 1:1 (Bersama RX-King)</h3>
              <ul className="game-poi-list">
                <li className="game-poi-item">
                  <div>
                    <span>Simpang Condongcatur & Kos</span>
                    <small style={{ display: 'block' }}>Titik Awal · 0 m</small>
                  </div>
                  <button
                    type="button"
                    className="game-btn game-poi-go-btn"
                    onClick={() =>
                      handleFastTravel('Condongcatur', [...VEHICLE_CONFIG.spawnPosition], VEHICLE_CONFIG.spawnYaw)
                    }
                  >
                    Menuju
                  </button>
                </li>
                {JOGJA_HUBS.map((hub) => (
                  <li key={hub.id} className="game-poi-item">
                    <div>
                      <span>{hub.shortName}</span>
                      <small style={{ display: 'block' }}>{hub.areaTag}</small>
                    </div>
                    <button
                      type="button"
                      className="game-btn game-poi-go-btn"
                      onClick={() => handleFastTravel(hub.name, hub.spawnPos, hub.spawnYaw)}
                    >
                      Menuju
                    </button>
                  </li>
                ))}
              </ul>
            </aside>
          </div>
        )}

        {/* TAB 2: COURIER & OJOL JOBS + CHAPTER PROGRESS */}
        {activeTab === 'jobs' && (
          <div className="game-split-2col">
            <section className="game-col-stack" aria-label="Papan Order Ojol dan Kurir">
              {activeJob && activeRoute && (
                <div className="game-frame game-active-order">
                  <div className="game-row-info">
                    <span className="game-tag-accent">ORDER SEDANG BERJALAN</span>
                    <strong>{activeRoute.title}</strong>
                    <p>
                      {activeJob.stage === 'pickup'
                        ? `Menuju titik jemput/ambil: ${activeRoute.pickupName}`
                        : `Menuju tujuan: ${activeRoute.dropoffName}`}{' '}
                      · Sisa waktu {formatTimer(activeJob.remainingSeconds)}
                    </p>
                  </div>
                  <button type="button" className="game-btn" onClick={cancelJob}>
                    Batalkan
                  </button>
                </div>
              )}

              <div className="game-frame">
                <h2 className="game-section-title">Order Ojol Penumpang (Bonceng RX-King)</h2>
                <div className="game-list">
                  {DELIVERY_ROUTES.filter((r) => r.jobType === 'ojol').map((route) => {
                    const isCurrent = activeJob?.routeId === route.id;
                    return (
                      <div className="game-list-row" key={route.id}>
                        <div className="game-row-info">
                          <strong>{route.title}</strong>
                          <p>
                            {route.pickupName} ke {route.dropoffName} · {route.difficulty} ·{' '}
                            {formatTimer(route.timeLimitSeconds)}
                          </p>
                          <span className="game-reward-line">
                            {formatRupiah(route.reward)} · +15 Reputasi
                          </span>
                        </div>
                        <button
                          type="button"
                          className={activeJob ? 'game-btn' : 'game-btn game-btn-primary'}
                          disabled={activeJob !== null}
                          onClick={() => {
                            const res = acceptJob(route.id);
                            setNotice({ ok: res.ok, text: res.message });
                            if (res.ok) closeModal();
                          }}
                        >
                          {isCurrent ? 'Aktif' : 'Ambil Ojol'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="game-frame">
                <h2 className="game-section-title">Order Kurir Antar Paket</h2>
                <div className="game-list">
                  {DELIVERY_ROUTES.filter((r) => r.jobType === 'courier').map((route) => {
                    const isCurrent = activeJob?.routeId === route.id;
                    return (
                      <div className="game-list-row" key={route.id}>
                        <div className="game-row-info">
                          <strong>{route.title}</strong>
                          <p>
                            {route.pickupName} ke {route.dropoffName} · {route.difficulty} ·{' '}
                            {formatTimer(route.timeLimitSeconds)}
                          </p>
                          <span className="game-reward-line">
                            {formatRupiah(route.reward)} · +10 Reputasi
                          </span>
                        </div>
                        <button
                          type="button"
                          className={activeJob ? 'game-btn' : 'game-btn game-btn-primary'}
                          disabled={activeJob !== null}
                          onClick={() => {
                            const res = acceptJob(route.id);
                            setNotice({ ok: res.ok, text: res.message });
                            if (res.ok) closeModal();
                          }}
                        >
                          {isCurrent ? 'Aktif' : 'Ambil Order'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>

            <aside className="game-col-stack" aria-label="Progres Bab dan Reputasi">
              <div className="game-frame game-rep-strip">
                <div>
                  <span className="game-stat-kicker">PENGANTARAN SELESAI</span>
                  <strong className="game-stat-big">{completedDeliveries}</strong>
                </div>
                <div>
                  <span className="game-stat-kicker">REPUTASI JOGJA</span>
                  <strong className="game-stat-big">{reputation}</strong>
                </div>
              </div>

              <div className="game-frame">
                <h2 className="game-section-title">
                  Bab 1: Pendatang Baru ({done1}/4){' '}
                  <span className="game-title-meta">
                    {story.chapterBonusClaimed ? 'Bonus Diterima' : '+Rp50.000'}
                  </span>
                </h2>
                <ul className="story-list">
                  {checklist1.map((item) => (
                    <li
                      key={item.label}
                      className={item.done ? 'story-item story-item-done' : 'story-item'}
                    >
                      <span className="story-marker">{item.done ? '[SELESAI]' : '[BELUM]'}</span>
                      <span>{item.label}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="game-frame">
                <h2 className="game-section-title">
                  Bab 2: Kehidupan Baru ({done2}/4){' '}
                  <span className="game-title-meta">
                    {chapter2.chapter2BonusClaimed ? 'Bonus Diterima' : '+Rp75.000'}
                  </span>
                </h2>
                <ul className="story-list">
                  {checklist2.map((item) => (
                    <li
                      key={item.label}
                      className={item.done ? 'story-item story-item-done' : 'story-item'}
                    >
                      <span className="story-marker">{item.done ? '[SELESAI]' : '[BELUM]'}</span>
                      <span>{item.label}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="game-frame">
                <h2 className="game-section-title">
                  Bab 3: Mulai Berkembang ({done3}/4){' '}
                  <span className="game-title-meta">
                    {chapter3.chapter3BonusClaimed ? 'Bonus Diterima' : '+Rp125.000'}
                  </span>
                </h2>
                <ul className="story-list">
                  {checklist3.map((item) => (
                    <li
                      key={item.label}
                      className={item.done ? 'story-item story-item-done' : 'story-item'}
                    >
                      <span className="story-marker">{item.done ? '[SELESAI]' : '[BELUM]'}</span>
                      <span>{item.label}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="game-frame">
                <h2 className="game-section-title">
                  Bab 4: Hidup Sesuai Pilihan ({done4}/4){' '}
                  <span className="game-title-meta">
                    {chapter4.chapter4BonusClaimed ? 'Bonus Diterima' : '+Rp200.000'}
                  </span>
                </h2>
                <ul className="story-list">
                  {checklist4.map((item) => (
                    <li
                      key={item.label}
                      className={item.done ? 'story-item story-item-done' : 'story-item'}
                    >
                      <span className="story-marker">{item.done ? '[SELESAI]' : '[BELUM]'}</span>
                      <span>{item.label}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </aside>
          </div>
        )}

        {/* TAB 3: GAME INVENTORY SLOTS */}
        {activeTab === 'inventory' && (
          <div className="game-split-2col">
            <section className="game-frame" aria-label="Slot Tas Bekal">
              <h2 className="game-section-title">
                Tas Bekal ({totalBagItems} Item)
              </h2>
              {bagEntries.length === 0 ? (
                <p className="modal-empty">
                  Tas masih kosong. Beli makanan, minuman, atau bensin eceran di Warung Bu Sari,
                  Kedai Kopi Larung, atau Minimarket Kilato lalu pilih tombol Ke Tas.
                </p>
              ) : (
                <div className="game-inv-grid">
                  {bagEntries.map(({ def, qty }) => {
                    const effects = formatItemEffects(def);
                    return (
                      <div className="game-inv-slot" key={def.id}>
                        <div className="game-inv-slot-top">
                          <span className="game-inv-cat">{CATEGORY_LABELS[def.category]}</span>
                          <span className="game-inv-qty">{qty}x</span>
                        </div>
                        <strong className="game-inv-name">{def.name}</strong>
                        <p className="game-inv-desc">{def.description}</p>
                        {effects && <span className="game-reward-line">{effects}</span>}
                        <button
                          type="button"
                          className="game-btn game-btn-primary game-inv-use-btn"
                          onClick={() => {
                            const res = useInventoryItem(def.id);
                            setNotice({ ok: res.ok, text: res.message });
                            if (res.ok) {
                              const jobs = useJobStore.getState();
                              jobs.markChapter2Flag('usedInventoryItem');
                              if (def.hungerDelta) {
                                jobs.markStoryFlag('ateFood');
                              }
                              useGameStore.getState().showFeedback('Tas Bekal', res.message);
                              void saveGameToIndexedDb();
                            }
                          }}
                        >
                          Pakai
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            <aside className="game-frame" aria-label="Kondisi Saat Ini">
              <h2 className="game-section-title">Kondisi Karakter & Motor</h2>
              <div className="stat-bar-list">
                {stats.slice(0, 5).map((st) => (
                  <div className="stat-bar-item" key={st.label}>
                    <div className="stat-bar-head">
                      <span>{st.label}</span>
                      <span>
                        {st.value}% ({conditionLabel(st.value)})
                      </span>
                    </div>
                    <div
                      className="stat-bar-track"
                      role="progressbar"
                      aria-label={st.label}
                      aria-valuenow={st.value}
                      aria-valuemin={0}
                      aria-valuemax={100}
                    >
                      <div
                        className={
                          st.value < 25 ? 'stat-bar-fill stat-bar-fill-low' : 'stat-bar-fill'
                        }
                        style={{ width: `${st.value}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </aside>
          </div>
        )}

        {/* TAB 4: STATUS, SETTINGS & SAVE SYSTEM */}
        {activeTab === 'status' && (
          <div className="game-split-2col">
            <section className="game-col-stack">
              <div className="game-frame">
                <h2 className="game-section-title">Status Karakter & Yamaha RX-King</h2>
                <div className="stat-bar-list">
                  {stats.map((st) => (
                    <div className="stat-bar-item" key={st.label}>
                      <div className="stat-bar-head">
                        <span>{st.label}</span>
                        <span>
                          {st.value}% ({conditionLabel(st.value)})
                        </span>
                      </div>
                      <div
                        className="stat-bar-track"
                        role="progressbar"
                        aria-label={st.label}
                        aria-valuenow={st.value}
                        aria-valuemin={0}
                        aria-valuemax={100}
                      >
                        <div
                          className={
                            st.value < 25 ? 'stat-bar-fill stat-bar-fill-low' : 'stat-bar-fill'
                          }
                          style={{ width: `${st.value}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="game-frame">
                <h2 className="game-section-title">Keuangan & Tempat Tinggal</h2>
                <dl className="finance-list">
                  <div className="finance-row">
                    <dt>Uang Tunai</dt>
                    <dd className="text-cash">{formatRupiah(cash)}</dd>
                  </div>
                  <div className="finance-row">
                    <dt>Saldo Bank</dt>
                    <dd>{formatRupiah(bank)}</dd>
                  </div>
                  <div className="finance-row">
                    <dt>Kos Condongcatur</dt>
                    <dd>
                      {kosRentedUntilDay >= day
                        ? `Aktif s.d. Hari ${kosRentedUntilDay}`
                        : 'Belum sewa berkala'}
                    </dd>
                  </div>
                </dl>

                <h3 className="game-sub-title">Riwayat Transaksi Terakhir</h3>
                {transactions.length === 0 ? (
                  <p className="modal-empty">
                    Belum ada transaksi. Kunjungi Warung Bu Sari, SPBU, atau Bengkel Pak Budi.
                  </p>
                ) : (
                  <ul className="tx-list">
                    {transactions.slice(0, 5).map((tx) => (
                      <li className="tx-row" key={tx.id}>
                        <span>
                          {tx.label} <small>(H{tx.day} {tx.timeText})</small>
                        </span>
                        <strong>{formatRupiah(tx.amount)}</strong>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>

            <aside className="game-col-stack">
              <div className="game-frame">
                <h2 className="game-section-title">Pengaturan Permainan</h2>
                <div className="game-settings-grid">
                  <button type="button" className="game-btn" onClick={cycleGraphicsQuality}>
                    Grafik: {QUALITY_LABELS[graphicsQuality]} (Jarak{' '}
                    {DRAW_DISTANCE_BUDGETS[graphicsQuality].labelMeters}m)
                  </button>
                  <button type="button" className="game-btn" onClick={cycleWeather}>
                    Cuaca: {WEATHER_LABELS[weather]}
                  </button>
                  <button type="button" className="game-btn" onClick={toggleCameraMode}>
                    Kamera: {cameraMode === 'third-person' ? 'Orang Ketiga' : 'Orang Pertama'}
                  </button>
                  <button
                    type="button"
                    className="game-btn"
                    onClick={() => {
                      soundEngine.unlock();
                      toggleAudio();
                    }}
                  >
                    Suara: {audioEnabled ? 'Aktif' : 'Bisu'}
                  </button>
                </div>
              </div>

              <div className="game-frame">
                <h2 className="game-section-title">Siklus Waktu</h2>
                <div className="game-action-wrap">
                  <button type="button" className="game-btn" onClick={toggleTimePaused}>
                    {timePaused ? 'Lanjutkan Waktu' : 'Jeda Waktu'}
                  </button>
                  <button type="button" className="game-btn" onClick={() => advanceTime(120)}>
                    Maju +2 Jam
                  </button>
                  <button type="button" className="game-btn" onClick={() => advanceTime(360)}>
                    Maju +6 Jam
                  </button>
                </div>
              </div>

              <div className="game-frame">
                <h2 className="game-section-title">
                  Simpan Lokal <span className="game-title-meta">{formatSavedTimestamp(lastSavedAt)}</span>
                </h2>
                <div className="game-action-wrap">
                  <button
                    type="button"
                    className="game-btn game-btn-primary"
                    disabled={busy}
                    onClick={handleSave}
                  >
                    Simpan Sekarang
                  </button>
                  <button type="button" className="game-btn" disabled={busy} onClick={handleLoad}>
                    Muat Data
                  </button>
                  <button type="button" className="game-btn" disabled={busy} onClick={handleReset}>
                    Mulai Baru
                  </button>
                </div>
              </div>
            </aside>
          </div>
        )}
      </div>
    </div>
  );
}
