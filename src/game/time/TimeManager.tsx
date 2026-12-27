import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGameStore } from '../core/gameStore';
import { useLifeStore } from '../life/lifeStore';

// 1 real second advances 2 in-game minutes (1 full 24h cycle = 12 real minutes).
const IN_GAME_MINUTES_PER_REAL_SECOND = 2.0;

export function TimeManager() {
  const accumRef = useRef(0);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.1);
    const life = useLifeStore.getState();
    if (life.timePaused || life.activeModal !== null) return;

    accumRef.current += dt;
    // Batch clock & needs updates every 0.5s so React HUD stays fast and never churns at 60Hz.
    if (accumRef.current >= 0.5) {
      const elapsed = accumRef.current;
      accumRef.current = 0;
      const isSprinting = useGameStore.getState().movementState === 'run';
      life.tickSimulation(elapsed * IN_GAME_MINUTES_PER_REAL_SECOND, isSprinting);
    }
  });

  return null;
}
