import React, { Component, Suspense, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { runtimeSim, useGameStore } from '../core/gameStore';
import { CullTier, getCullDistance } from '../engine/renderDistance';

const reportedUrls = new Set<string>();
const tempWorldPos = new THREE.Vector3();

interface LoadedGltfProps {
  url: string;
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number | [number, number, number];
  castShadow?: boolean;
  receiveShadow?: boolean;
  cullTier?: CullTier;
  cullPadding?: number;
}

function LoadedGltf({
  url,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  scale = 1,
  castShadow = true,
  receiveShadow = true,
  cullTier = 'building',
  cullPadding = 0,
}: LoadedGltfProps) {
  const { scene } = useGLTF(url);
  const groupRef = useRef<THREE.Group>(null);
  const quality = useGameStore((s) => s.graphicsQuality);
  const framePhaseRef = useRef(Math.floor(Math.abs(position[0] * 7 + position[2] * 13)) % 6);

  const effectiveCastShadow =
    castShadow && !(quality === 'low' && (cullTier === 'prop' || cullTier === 'medium'));

  const cloned = useMemo(() => {
    const copy = scene.clone(true);
    copy.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = effectiveCastShadow;
        obj.receiveShadow = receiveShadow;
        obj.frustumCulled = true;
      }
    });
    return copy;
  }, [scene, effectiveCastShadow, receiveShadow]);

  useEffect(() => {
    if (!reportedUrls.has(url)) {
      reportedUrls.add(url);
      useGameStore.getState().registerAssetLoaded();
    }
  }, [url]);

  useFrame(() => {
    if (cullTier === 'always' || !groupRef.current) return;
    framePhaseRef.current = (framePhaseRef.current + 1) % 6;
    if (framePhaseRef.current !== 0) return;

    // Measure true world-space coordinates so assets nested inside streamed district groups cull accurately.
    groupRef.current.getWorldPosition(tempWorldPos);
    const tierBonus = cullTier === 'building' ? 28 : cullTier === 'medium' ? 10 : 0;
    const maxDist =
      getCullDistance(useGameStore.getState().graphicsQuality, cullTier) + tierBonus + cullPadding;

    const dx = tempWorldPos.x - runtimeSim.playerPosition.x;
    const dz = tempWorldPos.z - runtimeSim.playerPosition.z;
    const distSq = dx * dx + dz * dz;

    const currentlyVisible = groupRef.current.visible;
    const threshold = currentlyVisible ? maxDist + 4 : maxDist;
    const shouldShow = distSq <= threshold * threshold;
    if (currentlyVisible !== shouldShow) {
      groupRef.current.visible = shouldShow;
    }
  });

  return (
    <group ref={groupRef} position={position} rotation={rotation} scale={scale}>
      <primitive object={cloned} />
    </group>
  );
}

interface AssetBoundaryProps {
  label: string;
  fallback: React.ReactNode;
  children: React.ReactNode;
}

interface AssetBoundaryState {
  hasError: boolean;
}

class AssetErrorBoundary extends Component<AssetBoundaryProps, AssetBoundaryState> {
  state: AssetBoundaryState = { hasError: false };

  static getDerivedStateFromError(): AssetBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(): void {
    useGameStore.getState().registerAssetFailed(this.props.label);
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

export interface AssetModelProps extends LoadedGltfProps {
  label: string;
  fallback: React.ReactNode;
}

export function AssetModel({ label, fallback, ...rest }: AssetModelProps) {
  return (
    <AssetErrorBoundary label={label} fallback={fallback}>
      <Suspense fallback={fallback}>
        <LoadedGltf {...rest} />
      </Suspense>
    </AssetErrorBoundary>
  );
}
