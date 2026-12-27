import { Suspense, useCallback, useEffect, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { CuboidCollider, Physics, RigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import { CAMERA_CONFIG } from '../game/core/config';
import { useGameStore } from '../game/core/gameStore';
import { inputManager } from '../game/engine/InputManager';
import { soundEngine } from '../game/audio/SoundEngine';
import { CameraRig } from '../game/camera/CameraRig';
import { PlayerController } from '../game/player/PlayerController';
import { MotorcycleController } from '../game/vehicles/MotorcycleController';
import { JogjaWorldStreamer } from '../game/world/streaming/JogjaWorldStreamer';
import { KosRoomInterior } from '../game/world/interiors/KosRoomInterior';
import { WeatherEnvironment } from '../game/weather/WeatherEnvironment';
import { WetWaterSystem } from '../game/weather/WetWaterSystem';
import { TimeManager } from '../game/time/TimeManager';
import { NpcManager } from '../game/npc/NpcManager';
import { TrafficManager } from '../game/traffic/TrafficManager';
import { TrafficLightController } from '../game/traffic/TrafficLightController';
import { DeliveryBeacon } from '../game/jobs/DeliveryBeacon';
import { useLifeStore } from '../game/life/lifeStore';
import { saveGameToIndexedDb } from '../game/save/saveManager';
import { HudOverlay } from '../ui/hud/HudOverlay';
import { ActionModal } from '../ui/menus/ActionModal';
import { GameMenuScreen } from '../ui/menus/GameMenuScreen';
import { NpcDialogueModal } from '../ui/menus/NpcDialogueModal';
import { StartScreen } from '../ui/menus/StartScreen';
import { SceneErrorBoundary } from './SceneErrorBoundary';

export function App() {
  const weather = useGameStore((s) => s.weather);
  const graphicsQuality = useGameStore((s) => s.graphicsQuality);
  const activeZone = useGameStore((s) => s.activeZone);
  const [gameStarted, setGameStarted] = useState(false);

  useEffect(() => {
    if (!gameStarted) return;

    const detachInput = inputManager.attach();
    const unsubWeather = inputManager.onCycleWeather(() => {
      if (useLifeStore.getState().activeModal === null) {
        useGameStore.getState().cycleWeather();
      }
    });
    const unsubStatus = inputManager.onToggleStatus(() => {
      const life = useLifeStore.getState();
      life.openModal(life.activeModal === 'status' ? null : 'status');
    });
    const unsubJobs = inputManager.onToggleJobs(() => {
      const life = useLifeStore.getState();
      life.openModal(life.activeModal === 'jobs' ? null : 'jobs');
    });
    const unsubMap = inputManager.onToggleMap(() => {
      const life = useLifeStore.getState();
      life.openModal(life.activeModal === 'map' ? null : 'map');
    });
    const unsubInventory = inputManager.onToggleInventory(() => {
      const life = useLifeStore.getState();
      life.openModal(life.activeModal === 'inventory' ? null : 'inventory');
    });

    const handlePointerLockChange = () => {
      const locked = document.pointerLockElement !== null;
      useGameStore.getState().setPointerLocked(locked);
    };

    const unlockAudioOnce = () => {
      soundEngine.unlock();
    };

    const autoSaveId = window.setInterval(() => {
      void saveGameToIndexedDb();
    }, 45_000);

    document.addEventListener('pointerlockchange', handlePointerLockChange);
    window.addEventListener('keydown', unlockAudioOnce, { once: true });

    return () => {
      detachInput();
      unsubWeather();
      unsubStatus();
      unsubJobs();
      unsubMap();
      unsubInventory();
      window.clearInterval(autoSaveId);
      document.removeEventListener('pointerlockchange', handlePointerLockChange);
      window.removeEventListener('keydown', unlockAudioOnce);
    };
  }, [gameStarted]);

  const handleCanvasMouseDown = useCallback(
    (event: React.MouseEvent<HTMLDivElement>) => {
      if (!gameStarted || event.button !== 0 || useLifeStore.getState().activeModal !== null) return;
    soundEngine.unlock();
    inputManager.startCanvasDrag();

    const target = event.target;
    if (
      target instanceof HTMLCanvasElement &&
      document.pointerLockElement !== target &&
      typeof target.requestPointerLock === 'function'
    ) {
      try {
        const result = target.requestPointerLock() as unknown as Promise<void> | undefined;
        if (result && typeof result.catch === 'function') {
          result.catch(() => {
            // Pointer lock may be declined in embedded previews; drag-look remains active.
          });
        }
      } catch {
        // Fallback to drag-look if pointer lock throws synchronously.
      }
    }
  },
    [gameStarted]
  );

  return (
    <main className="game-shell">
      <SceneErrorBoundary>
        <div className="game-viewport" onMouseDown={handleCanvasMouseDown}>
          <Canvas
            shadows
            dpr={graphicsQuality === 'low' ? [1, 1] : [1, 2]}
            gl={{
              antialias: graphicsQuality !== 'low',
              toneMapping: THREE.ACESFilmicToneMapping,
              toneMappingExposure: weather === 'rain' ? 1.02 : 1.06,
            }}
            camera={{
              fov: CAMERA_CONFIG.thirdPersonFov,
              near: 0.1,
              far: 260,
              position: [-2.4, 2.5, 8.2],
            }}
          >
            <WeatherEnvironment weather={weather} quality={graphicsQuality} />
            {gameStarted && <TimeManager />}

            <Physics gravity={[0, -18, 0]}>
              <RigidBody type="fixed" colliders={false}>
                {/* Single lightweight static ground collider spanning the entire 1:1 Yogyakarta world */}
                <CuboidCollider
                  args={[2000, 0.5, 2400]}
                  position={[-1000, -0.5, 1750]}
                />
              </RigidBody>
              <Suspense fallback={null}>
                <JogjaWorldStreamer weather={weather} quality={graphicsQuality} />
              </Suspense>
              <KosRoomInterior />
              {activeZone === 'condongcatur' && (
                <WetWaterSystem weather={weather} quality={graphicsQuality} />
              )}
              <TrafficLightController />
              <NpcManager quality={graphicsQuality} />
              <TrafficManager weather={weather} quality={graphicsQuality} />
              <DeliveryBeacon />
              <MotorcycleController />
              <PlayerController />
              <CameraRig />
            </Physics>
          </Canvas>
        </div>

        {!gameStarted ? (
          <StartScreen onEnterWorld={() => setGameStarted(true)} />
        ) : (
          <>
            <HudOverlay />
            <GameMenuScreen />
            <ActionModal />
            <NpcDialogueModal />
          </>
        )}
      </SceneErrorBoundary>
    </main>
  );
}
