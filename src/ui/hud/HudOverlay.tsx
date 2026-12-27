import { useEffect } from 'react';
import { formatRupiah } from '../../data/economy/prices';
import { soundEngine } from '../../game/audio/SoundEngine';
import { GraphicsQuality, useGameStore, WeatherMode } from '../../game/core/gameStore';
import { DRAW_DISTANCE_BUDGETS } from '../../game/engine/renderDistance';
import { getRouteById, useJobStore } from '../../game/jobs/jobStore';
import { formatClock, getTimeBandLabel, useLifeStore } from '../../game/life/lifeStore';
import { MiniMapWidget } from '../map/MiniMapWidget';
import {
  CameraFirstIcon,
  CameraThirdIcon,
  CloseIcon,
  KeyboardIcon,
  SoundOffIcon,
  SoundOnIcon,
  WeatherRainIcon,
  WeatherSunIcon,
  WeatherWetIcon,
} from './HudIcons';
import { MotoSpeedometer } from './MotoSpeedometer';

const FOOT_CONTROLS = [
  { keys: 'WASD', label: 'Jalan' },
  { keys: 'Shift', label: 'Lari' },
  { keys: 'E', label: 'Interaksi' },
  { keys: 'F', label: 'Naik Motor' },
  { keys: 'Tab / I / J / M', label: 'Menu Game' },
  { keys: 'C', label: 'Kamera' },
  { keys: 'G', label: 'Cuaca' },
] as const;

const VEHICLE_CONTROLS = [
  { keys: 'W / S', label: 'Gas / Rem' },
  { keys: 'A / D', label: 'Belok' },
  { keys: 'Z / X', label: 'Sein Kiri / Kanan' },
  { keys: 'K / L', label: 'Klakson / Lampu' },
  { keys: 'E', label: 'Jemput / Antar' },
  { keys: 'Spasi', label: 'Rem Tangan' },
  { keys: 'C / F', label: 'Kamera / Turun' },
] as const;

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

function formatObjectiveTimer(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

export function HudOverlay() {
  const cameraMode = useGameStore((s) => s.cameraMode);
  const controlMode = useGameStore((s) => s.controlMode);
  const weather = useGameStore((s) => s.weather);
  const graphicsQuality = useGameStore((s) => s.graphicsQuality);
  const audioEnabled = useGameStore((s) => s.audioEnabled);
  const activeInteractable = useGameStore((s) => s.activeInteractable);
  const feedback = useGameStore((s) => s.feedback);
  const controlsExpanded = useGameStore((s) => s.controlsExpanded);
  const assetsLoadedCount = useGameStore((s) => s.assetsLoadedCount);
  const assetsTotalCount = useGameStore((s) => s.assetsTotalCount);
  const failedAssets = useGameStore((s) => s.failedAssets);

  const day = useLifeStore((s) => s.day);
  const timeMinutes = useLifeStore((s) => s.timeMinutes);
  const cash = useLifeStore((s) => s.cash);
  const inventory = useLifeStore((s) => s.inventory);
  const activeModal = useLifeStore((s) => s.activeModal);
  const openModal = useLifeStore((s) => s.openModal);

  const activeJob = useJobStore((s) => s.activeJob);
  const activeRoute = activeJob ? getRouteById(activeJob.routeId) : undefined;

  const toggleCameraMode = useGameStore((s) => s.toggleCameraMode);
  const cycleWeather = useGameStore((s) => s.cycleWeather);
  const toggleAudio = useGameStore((s) => s.toggleAudio);
  const toggleControlsExpanded = useGameStore((s) => s.toggleControlsExpanded);
  const clearFeedback = useGameStore((s) => s.clearFeedback);

  useEffect(() => {
    if (!feedback) return;
    const timer = window.setTimeout(() => {
      clearFeedback();
    }, 4500);
    return () => window.clearTimeout(timer);
  }, [feedback, clearFeedback]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && feedback && !useLifeStore.getState().activeModal) {
        clearFeedback();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [feedback, clearFeedback]);

  if (activeModal !== null) {
    return (
      <div className="hud-layer" aria-label="Antarmuka JOGJA LIFE">
        <h1 className="sr-only">JOGJA LIFE Distrik Condongcatur</h1>
      </div>
    );
  }

  const isLoading = assetsLoadedCount < assetsTotalCount;
  const isRiding = controlMode === 'vehicle';
  const bagCount = Object.values(inventory).reduce((sum, n) => sum + n, 0);
  const activeControls = isRiding ? VEHICLE_CONTROLS : FOOT_CONTROLS;

  const cameraLabel = isRiding
    ? cameraMode === 'third-person'
      ? 'Kamera Kejar Motor'
      : 'Kamera Kokpit Motor'
    : cameraMode === 'third-person'
      ? 'Kamera Orang Ketiga'
      : 'Kamera Orang Pertama';

  const WeatherIcon =
    weather === 'rain' ? WeatherRainIcon : weather === 'wet' ? WeatherWetIcon : WeatherSunIcon;

  return (
    <div className="hud-layer" aria-label="Antarmuka JOGJA LIFE">
      <h1 className="sr-only">JOGJA LIFE Distrik Condongcatur</h1>

      {/* TOP-LEFT: Whisper-quiet single Game Menu trigger + contextual game alert feed */}
      <header className="game-hud-tl">
        <div className="game-tl-bar">
          <button
            type="button"
            className="game-menu-trigger"
            onClick={() => openModal('status')}
            aria-label={`Buka Menu Game (Tab). Tas berisi ${bagCount} item`}
            title="Menu Game: Peta, Order, Tas, Status [Tab]"
          >
            <span className="game-trigger-label">MENU</span>
            <kbd className="game-key-badge">Tab</kbd>
            {bagCount > 0 && (
              <span className="game-trigger-count" title={`${bagCount} item di Tas [I]`}>
                {bagCount}
              </span>
            )}
          </button>

          <button
            type="button"
            className={controlsExpanded ? 'game-micro-btn game-micro-btn-active' : 'game-micro-btn'}
            onClick={toggleControlsExpanded}
            aria-expanded={controlsExpanded}
            aria-controls="hud-controls-list"
            aria-label={controlsExpanded ? 'Sembunyikan panduan tombol' : 'Tampilkan panduan tombol'}
            title="Panduan Tombol"
          >
            <KeyboardIcon size={16} />
          </button>
        </div>

        {controlsExpanded && (
          <dl id="hud-controls-list" className="game-controls-flyout">
            {activeControls.map((item) => (
              <div className="game-control-row" key={item.keys}>
                <dt>
                  <kbd className="game-key-badge">{item.keys}</kbd>
                </dt>
                <dd>{item.label}</dd>
              </div>
            ))}
          </dl>
        )}

        {feedback && (
          <div className="game-alert-feed" role="status" aria-live="polite">
            <div className="game-alert-body">
              <strong className="game-alert-title">{feedback.title}</strong>
              <span className="game-alert-desc">{feedback.body}</span>
            </div>
            <button
              type="button"
              className="game-alert-close"
              onClick={clearFeedback}
              aria-label="Tutup notifikasi"
              title="Tutup [Esc]"
            >
              <CloseIcon size={14} />
            </button>
          </div>
        )}
      </header>

      {/* TOP-RIGHT: Classic Open-World Cash, Clock, Micro Utility Strip & Active Objective */}
      <aside className="game-hud-tr" aria-live="polite">
        <div className="game-cash-plate" title={`Uang Tunai ${formatRupiah(cash)}`}>
          <span className="game-cash-value">{formatRupiah(cash)}</span>
        </div>

        <div className="game-clock-strip">
          <span className="game-clock-time">{formatClock(timeMinutes)}</span>
          <span className="game-clock-sep" aria-hidden="true">
            ·
          </span>
          <span className="game-clock-day">
            H{day} {getTimeBandLabel(timeMinutes).toUpperCase()}
          </span>

          <div className="game-util-icons">
            <button
              type="button"
              className="game-micro-btn"
              onClick={toggleCameraMode}
              aria-pressed={cameraMode === 'first-person'}
              aria-label={`${cameraLabel} (C)`}
              title={`${cameraLabel} [C]`}
            >
              {cameraMode === 'first-person' ? (
                <CameraFirstIcon size={15} />
              ) : (
                <CameraThirdIcon size={15} />
              )}
            </button>

            <button
              type="button"
              className="game-micro-btn"
              onClick={cycleWeather}
              aria-label={`Cuaca: ${WEATHER_LABELS[weather]} (G)`}
              title={`Cuaca: ${WEATHER_LABELS[weather]} [G] · Grafik ${QUALITY_LABELS[graphicsQuality]} (${DRAW_DISTANCE_BUDGETS[graphicsQuality].labelMeters}m)`}
            >
              <WeatherIcon size={15} />
            </button>

            <button
              type="button"
              className="game-micro-btn"
              onClick={() => {
                soundEngine.unlock();
                toggleAudio();
              }}
              aria-pressed={!audioEnabled}
              aria-label={audioEnabled ? 'Bisukan suara' : 'Aktifkan suara'}
              title={audioEnabled ? 'Suara Aktif' : 'Suara Bisu'}
            >
              {audioEnabled ? <SoundOnIcon size={15} /> : <SoundOffIcon size={15} />}
            </button>
          </div>
        </div>

        {activeJob && activeRoute && (
          <button
            type="button"
            className="game-objective-tracker"
            onClick={() => openModal('jobs')}
            aria-label="Lihat detail order aktif"
          >
            <div className="game-objective-head">
              <span className="game-objective-type">
                {activeRoute.jobType === 'ojol' ? 'ORDER OJOL' : 'ORDER KURIR'}
              </span>
              <span className="game-objective-timer">
                {formatObjectiveTimer(activeJob.remainingSeconds)}
              </span>
            </div>
            <span className="game-objective-text">
              {activeRoute.jobType === 'ojol'
                ? activeJob.stage === 'pickup'
                  ? `Jemput ${activeRoute.passengerName ?? 'Penumpang'} di ${activeRoute.pickupName}`
                  : `Antar ${activeRoute.passengerName ?? 'Penumpang'} ke ${activeRoute.dropoffName}`
                : activeJob.stage === 'pickup'
                  ? `Ambil pesanan di ${activeRoute.pickupName}`
                  : `Antar pesanan ke ${activeRoute.dropoffName}`}
            </span>
          </button>
        )}

        {isLoading && (
          <div className="game-loading-tag" role="status">
            MEMUAT DUNIA {assetsLoadedCount}/{assetsTotalCount}
          </div>
        )}

        {failedAssets.length > 0 && (
          <div className="game-loading-tag game-loading-warn" role="alert">
            Placeholder: {failedAssets.join(', ')}
          </div>
        )}
      </aside>

      {/* CENTER RETICLE (First-Person on foot only) */}
      {cameraMode === 'first-person' && !isRiding && (
        <div className="hud-reticle" aria-hidden="true" />
      )}

      {/* BOTTOM-LEFT: Classic Open-World Tactical Radar + Fused Hunger/Energy Bars */}
      <section className="game-hud-bl" aria-label="Radar Distrik dan Kondisi Karakter">
        <MiniMapWidget />
      </section>

      {/* BOTTOM-CENTER: Authentic Game Interaction Keycap Prompt */}
      {activeInteractable && (
        <div className="game-hud-bc" aria-live="polite">
          <div className="game-interact-prompt" role="status">
            <kbd className="game-interact-key">{activeInteractable.keyHint ?? 'E'}</kbd>
            <div className="game-interact-labels">
              <span className="game-interact-verb">{activeInteractable.verb}</span>
              <span className="game-interact-title">{activeInteractable.title}</span>
            </div>
          </div>
        </div>
      )}

      {/* BOTTOM-RIGHT: Authentic RX-King SVG Speedometer Cluster (riding) */}
      {isRiding && (
        <div className="game-hud-br">
          <MotoSpeedometer />
        </div>
      )}
    </div>
  );
}
