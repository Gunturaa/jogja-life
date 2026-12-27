import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { runtimeSim, useGameStore } from '../core/gameStore';
import { DRAW_DISTANCE_BUDGETS } from '../engine/renderDistance';

interface DistrictChunkProps {
  center: [number, number];
  halfExtentX: number;
  halfExtentZ: number;
  children: React.ReactNode;
}

/**
 * Chunk-level distance visibility culler: hides an entire district's visual subtree
 * whenever its bounding box lies beyond the active graphics preset's draw distance.
 * Physics colliders stay static and lightweight while GPU draw calls drop to zero for far districts.
 */
export function DistrictChunk({
  center,
  halfExtentX,
  halfExtentZ,
  children,
}: DistrictChunkProps) {
  const groupRef = useRef<THREE.Group>(null);
  const frameRef = useRef(0);

  useFrame(() => {
    frameRef.current = (frameRef.current + 1) % 5;
    if (frameRef.current !== 0 || !groupRef.current) return;

    const quality = useGameStore.getState().graphicsQuality;
    const drawDist = DRAW_DISTANCE_BUDGETS[quality].buildingMaxDist + 8;

    const px = runtimeSim.playerPosition.x;
    const pz = runtimeSim.playerPosition.z;

    // Shortest distance from player to this chunk's AABB in XZ.
    const dx = Math.max(0, Math.abs(px - center[0]) - halfExtentX);
    const dz = Math.max(0, Math.abs(pz - center[1]) - halfExtentZ);
    const distSq = dx * dx + dz * dz;

    const currentlyVisible = groupRef.current.visible;
    const threshold = currentlyVisible ? drawDist + 6 : drawDist;
    const shouldShow = distSq <= threshold * threshold;

    if (currentlyVisible !== shouldShow) {
      groupRef.current.visible = shouldShow;
    }
  });

  return <group ref={groupRef}>{children}</group>;
}
