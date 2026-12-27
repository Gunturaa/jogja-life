import { useEffect, useState } from 'react';
import { formatRupiah } from '../../data/economy/prices';
import { soundEngine } from '../../game/audio/SoundEngine';
import { GraphicsQuality, useGameStore } from '../../game/core/gameStore';
import { DRAW_DISTANCE_BUDGETS } from '../../game/engine/renderDistance';
import { formatClock, getTimeBandLabel, useLifeStore } from '../../game/life/lifeStore';
import {
  clearSavedGame,
  loadGameFromIndexedDb,
  peekSavedGameSummary,
  SavedGameSummary,
} from '../../game/save/saveManager';
import { useJobStore } from '../../game/jobs/jobStore';
import { PLAYER_CONFIG, VEHICLE_CONFIG } from '../../game/core/config';
import { runtimeSim } from '../../game/core/gameStore';

interface StartScreenProps {
  onEnterWorld: () => void;
}

const QUALITY_OPTIONS: Array<{
  id: GraphicsQuality;
  label: string;
  note: string;
}> = [
  { id: 'low', label: 'Rendah (Hemat RAM)', note: `Jarak ${DRAW_DISTANCE_BUDGETS.low.labelMeters}m` },
  { id: 'medium', label: 'Sedang', note: `Jarak ${DRAW_DISTANCE_BUDGETS.medium.labelMeters}m` },
  { id: 'high', label: 'Tinggi', note: `Jarak ${DRAW_DISTANCE_BUDGETS.high.labelMeters}m` },
];

export function StartScreen({ onEnterWorld }: StartScreenProps) {
  const graphicsQuality = useGameStore((s) => s.graphicsQuality);
  const setGraphicsQuality = useGameStore((s) => s.setGraphicsQuality);
  const assetsLoadedCount = useGameStore((s) => s.assetsLoadedCount);
  const assetsTotalCount = useGameStore((s) => s.assetsTotalCount);

  const [savedSummary, setSavedSummary] = useState<SavedGameSummary | null>(null);
  const [checkedSave, setCheckedSave] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let mounted = true;
    void peekSavedGameSummary().then((summary) => {
      if (!mounted) return;
      setSavedSummary(summary);
      setCheckedSave(true);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const handleContinue = async () => {
    if (busy) return;
    setBusy(true);
    soundEngine.unlock();
    const res = await loadGameFromIndexedDb();
    if (res.ok) {
      useGameStore.getState().showFeedback('Lanjutkan Permainan', res.message);
    }
    onEnterWorld();
  };

  const handleStartNew = async () => {
    if (busy) return;
    setBusy(true);
    soundEngine.unlock();
    if (savedSummary) {
      await clearSavedGame();
      useLifeStore.getState().resetLife();
      useJobStore.getState().resetJobs();
      const game = useGameStore.getState();
      game.setActiveZone('condongcatur');
      game.setControlMode('foot');
      game.setSeatedTarget(null);
      runtimeSim.playerTeleportTarget = [...PLAYER_CONFIG.spawnPosition];
      runtimeSim.vehicleTeleportTarget = {
        position: [...VEHICLE_CONFIG.spawnPosition],
        yaw: VEHICLE_CONFIG.spawnYaw,
      };
      runtimeSim.cameraSnapRequested = true;
    }
    useGameStore
      .getState()
      .showFeedback(
        'Selamat Datang di Yogyakarta',
        'Tekan F di dekat Yamaha RX-King untuk berkendara, atau buka Peta 1:1 dengan tombol M.'
      );
    onEnterWorld();
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Enter' && checkedSave && !busy) {
        event.preventDefault();
        if (savedSummary) {
          void handleContinue();
        } else {
          void handleStartNew();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const loadingPct = Math.min(100, Math.round((assetsLoadedCount / Math.max(1, assetsTotalCount)) * 100));

  return (
    <section className="game-start-overlay" aria-label="Layar Utama JOGJA LIFE">
      <div className="game-start-panel">
        <div className="game-start-head">
          <span className="game-start-kicker">SIMULATOR KEHIDUPAN · PETA 1:1 YOGYAKARTA</span>
          <h1 className="game-start-title">JOGJA LIFE</h1>
          <p className="game-start-sub">
            Jelajahi Condongcatur, Ringroad Utara, Pakuwon Mall, Kampus UGM, Tugu Pal Putih,
            hingga Malioboro dengan Yamaha RX-King 2-Tak.
          </p>
        </div>

        <div className="game-start-actions">
          {savedSummary ? (
            <>
              <button
                type="button"
                className="game-btn game-btn-primary game-start-cta"
                disabled={busy}
                onClick={handleContinue}
              >
                <span>Lanjutkan Permainan</span>
                <small className="game-start-save-meta">
                  Hari {savedSummary.day} · {formatClock(savedSummary.timeMinutes)} (
                  {getTimeBandLabel(savedSummary.timeMinutes)}) · {formatRupiah(savedSummary.cash)}
                </small>
              </button>
              <button
                type="button"
                className="game-btn game-start-secondary"
                disabled={busy}
                onClick={handleStartNew}
              >
                Mulai Baru dari Hari 1
              </button>
            </>
          ) : (
            <button
              type="button"
              className="game-btn game-btn-primary game-start-cta"
              disabled={busy}
              onClick={handleStartNew}
            >
              <span>Mulai Bermain</span>
              <small className="game-start-save-meta">
                Condongcatur · Hari 1 · Tekan Enter
              </small>
            </button>
          )}
        </div>

        <div className="game-start-quality" role="group" aria-label="Pilihan Kualitas Grafik dan RAM">
          <span className="game-start-label">PRESET GRAFIK &amp; JARAK RENDER</span>
          <div className="game-start-quality-grid">
            {QUALITY_OPTIONS.map((opt) => {
              const active = graphicsQuality === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  className={
                    active
                      ? 'game-start-qbtn game-start-qbtn-active'
                      : 'game-start-qbtn'
                  }
                  aria-pressed={active}
                  onClick={() => setGraphicsQuality(opt.id)}
                >
                  <strong>{opt.label}</strong>
                  <span>{opt.note}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="game-start-footer">
          <span>WASD Jalan · F Naik Motor · E Interaksi · M Peta 1:1 · Tab Menu</span>
          {loadingPct < 100 && (
            <span className="game-start-load">Aset dunia {loadingPct}%</span>
          )}
        </div>
      </div>
    </section>
  );
}
