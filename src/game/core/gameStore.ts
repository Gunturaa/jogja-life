import { create } from 'zustand';
import { CAMERA_CONFIG, PLAYER_CONFIG, VEHICLE_CONFIG } from './config';

export type CameraMode = 'third-person' | 'first-person';
export type MovementState = 'idle' | 'walk' | 'run' | 'sit';
export type ControlMode = 'foot' | 'vehicle';
export type WeatherMode = 'rain' | 'wet' | 'clear';
export type GraphicsQuality = 'high' | 'medium' | 'low';
export type TurnSignalState = 'off' | 'left' | 'right';
export type ActiveZone = 'condongcatur' | 'kos-interior';

export interface ActiveInteractableInfo {
  id: string;
  title: string;
  verb: string;
  keyHint?: string;
}

export interface SeatTarget {
  id: string;
  seatPosition: [number, number, number];
  facingYaw: number;
  standPosition: [number, number, number];
}

export interface FeedbackBanner {
  id: number;
  title: string;
  body: string;
}

interface GameStoreState {
  cameraMode: CameraMode;
  controlMode: ControlMode;
  weather: WeatherMode;
  graphicsQuality: GraphicsQuality;
  audioEnabled: boolean;
  headlightOn: boolean;
  turnSignal: TurnSignalState;
  activeZone: ActiveZone;
  pointerLocked: boolean;
  movementState: MovementState;
  vehicleSpeedKmh: number;
  vehicleGearLabel: string;
  activeInteractable: ActiveInteractableInfo | null;
  seatedTarget: SeatTarget | null;
  feedback: FeedbackBanner | null;
  controlsExpanded: boolean;
  assetsLoadedCount: number;
  assetsTotalCount: number;
  failedAssets: string[];
  toggleCameraMode: () => void;
  setCameraMode: (mode: CameraMode) => void;
  setControlMode: (mode: ControlMode) => void;
  cycleWeather: () => void;
  setWeather: (weather: WeatherMode) => void;
  cycleGraphicsQuality: () => void;
  setGraphicsQuality: (quality: GraphicsQuality) => void;
  toggleAudio: () => void;
  toggleHeadlight: () => void;
  toggleTurnSignal: (dir: 'left' | 'right') => void;
  clearTurnSignal: () => void;
  setActiveZone: (zone: ActiveZone) => void;
  setPointerLocked: (locked: boolean) => void;
  setMovementState: (state: MovementState) => void;
  setVehicleTelemetry: (speedKmh: number, gearLabel: string) => void;
  setActiveInteractable: (info: ActiveInteractableInfo | null) => void;
  setSeatedTarget: (target: SeatTarget | null) => void;
  showFeedback: (title: string, body: string) => void;
  clearFeedback: () => void;
  toggleControlsExpanded: () => void;
  registerAssetLoaded: () => void;
  registerAssetFailed: (name: string) => void;
}

let feedbackSeq = 0;

const WEATHER_ORDER: WeatherMode[] = ['rain', 'wet', 'clear'];
const QUALITY_ORDER: GraphicsQuality[] = ['high', 'medium', 'low'];
const QUALITY_STORAGE_KEY = 'jogja_life_graphics_quality';

function detectInitialGraphicsQuality(): GraphicsQuality {
  try {
    const saved = window.localStorage.getItem(QUALITY_STORAGE_KEY);
    if (saved === 'high' || saved === 'medium' || saved === 'low') {
      return saved;
    }
  } catch {
    // Ignore storage access errors in restricted browser contexts.
  }

  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  if (typeof mem === 'number') {
    if (mem <= 4) return 'low';
    if (mem <= 6) return 'medium';
  }
  return 'high';
}

export const useGameStore = create<GameStoreState>((set) => ({
  cameraMode: 'third-person',
  controlMode: 'foot',
  weather: 'rain',
  graphicsQuality: detectInitialGraphicsQuality(),
  audioEnabled: true,
  headlightOn: true,
  turnSignal: 'off',
  activeZone: 'condongcatur',
  pointerLocked: false,
  movementState: 'idle',
  vehicleSpeedKmh: 0,
  vehicleGearLabel: 'N',
  activeInteractable: null,
  seatedTarget: null,
  feedback: null,
  controlsExpanded: false,
  assetsLoadedCount: 0,
  assetsTotalCount: 25,
  failedAssets: [],

  toggleCameraMode: () =>
    set((s) => ({
      cameraMode: s.cameraMode === 'third-person' ? 'first-person' : 'third-person',
    })),

  setCameraMode: (mode) => set({ cameraMode: mode }),

  setControlMode: (controlMode) =>
    set((s) => (s.controlMode === controlMode ? s : { controlMode })),

  cycleWeather: () =>
    set((s) => {
      const next = WEATHER_ORDER[(WEATHER_ORDER.indexOf(s.weather) + 1) % WEATHER_ORDER.length];
      return { weather: next };
    }),

  setWeather: (weather) => set({ weather }),

  cycleGraphicsQuality: () =>
    set((s) => {
      const next =
        QUALITY_ORDER[(QUALITY_ORDER.indexOf(s.graphicsQuality) + 1) % QUALITY_ORDER.length];
      try {
        window.localStorage.setItem(QUALITY_STORAGE_KEY, next);
      } catch {
        // Ignore storage write errors.
      }
      return { graphicsQuality: next };
    }),

  setGraphicsQuality: (graphicsQuality) =>
    set(() => {
      try {
        window.localStorage.setItem(QUALITY_STORAGE_KEY, graphicsQuality);
      } catch {
        // Ignore storage write errors.
      }
      return { graphicsQuality };
    }),

  toggleAudio: () => set((s) => ({ audioEnabled: !s.audioEnabled })),

  toggleHeadlight: () => set((s) => ({ headlightOn: !s.headlightOn })),

  toggleTurnSignal: (dir) =>
    set((s) => ({ turnSignal: s.turnSignal === dir ? 'off' : dir })),

  clearTurnSignal: () => set((s) => (s.turnSignal === 'off' ? s : { turnSignal: 'off' })),

  setActiveZone: (activeZone) => set({ activeZone }),

  setPointerLocked: (locked) => set({ pointerLocked: locked }),

  setMovementState: (movementState) =>
    set((s) => (s.movementState === movementState ? s : { movementState })),

  setVehicleTelemetry: (vehicleSpeedKmh, vehicleGearLabel) =>
    set((s) =>
      s.vehicleSpeedKmh === vehicleSpeedKmh && s.vehicleGearLabel === vehicleGearLabel
        ? s
        : { vehicleSpeedKmh, vehicleGearLabel }
    ),

  setActiveInteractable: (info) =>
    set((s) => {
      if (
        s.activeInteractable?.id === info?.id &&
        s.activeInteractable?.verb === info?.verb &&
        s.activeInteractable?.title === info?.title &&
        s.activeInteractable?.keyHint === info?.keyHint
      ) {
        return s;
      }
      return { activeInteractable: info };
    }),

  setSeatedTarget: (seatedTarget) => set({ seatedTarget }),

  showFeedback: (title, body) =>
    set({
      feedback: {
        id: ++feedbackSeq,
        title,
        body,
      },
    }),

  clearFeedback: () => set({ feedback: null }),

  toggleControlsExpanded: () => set((s) => ({ controlsExpanded: !s.controlsExpanded })),

  registerAssetLoaded: () =>
    set((s) => ({ assetsLoadedCount: Math.min(s.assetsTotalCount, s.assetsLoadedCount + 1) })),

  registerAssetFailed: (name) =>
    set((s) =>
      s.failedAssets.includes(name)
        ? s
        : {
            failedAssets: [...s.failedAssets, name],
            assetsLoadedCount: Math.min(s.assetsTotalCount, s.assetsLoadedCount + 1),
          }
    ),
}));

// Mutable frame-rate telemetry shared between simulation, vehicle, weather, and camera without React re-renders.
export const runtimeSim = {
  playerPosition: {
    x: PLAYER_CONFIG.spawnPosition[0] as number,
    y: PLAYER_CONFIG.spawnPosition[1] as number,
    z: PLAYER_CONFIG.spawnPosition[2] as number,
  },
  playerFacingYaw: Math.PI as number,
  playerTeleportTarget: null as [number, number, number] | null,
  vehicleTeleportTarget: null as { position: [number, number, number]; yaw: number } | null,
  playerColliderHandle: null as number | null,
  cameraYaw: CAMERA_CONFIG.initialYaw as number,
  cameraPitch: CAMERA_CONFIG.initialPitch as number,
  cameraSnapRequested: false as boolean,
  vehicle: {
    x: VEHICLE_CONFIG.spawnPosition[0] as number,
    y: VEHICLE_CONFIG.spawnPosition[1] as number,
    z: VEHICLE_CONFIG.spawnPosition[2] as number,
    yaw: VEHICLE_CONFIG.spawnYaw as number,
    speed: 0 as number,
    steer: 0 as number,
    steerNormalized: 0 as number,
    lean: 0 as number,
    throttle: 0 as number,
    braking: false as boolean,
    colliderHandle: null as number | null,
  },
  trafficPositions: [] as Array<{ x: number; z: number }>,
};
