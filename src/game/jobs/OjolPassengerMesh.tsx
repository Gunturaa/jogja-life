import React, { Component, Suspense, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { ASSET_PATHS } from '../core/config';
import { SIT_RIDE_POSE } from '../player/sitPoseData';

const PELVIS_REST_Y = 0.82825;

function SeatedPassengerModel({ model }: { model: 'worker' | 'shopkeeper' }) {
  const url = model === 'shopkeeper' ? ASSET_PATHS.npcShopkeeper : ASSET_PATHS.npcWorker;
  const { scene } = useGLTF(url);
  const groupRef = useRef<THREE.Group>(null);

  const cloned = useMemo(() => {
    const copy = cloneSkinned(scene);
    const boneByName = new Map<string, THREE.Bone>();

    copy.traverse((obj) => {
      if (obj instanceof THREE.Bone) {
        boneByName.set(obj.name, obj);
      }
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        obj.frustumCulled = false;
      }
    });

    const pelvis = boneByName.get('pelvis');
    if (pelvis) {
      pelvis.position.set(0, PELVIS_REST_Y, 0);
    }

    for (const [boneName, q] of Object.entries(SIT_RIDE_POSE)) {
      const bone = boneByName.get(boneName);
      if (bone) {
        bone.quaternion.set(q[0], q[1], q[2], q[3]).normalize();
      }
    }

    return copy;
  }, [scene]);

  useFrame(({ clock }) => {
    if (!groupRef.current) return;
    groupRef.current.rotation.z = Math.sin(clock.elapsedTime * 3.2) * 0.015;
  });

  return (
    <group ref={groupRef} position={[0, 0.05, -0.56]} scale={0.94}>
      <primitive object={cloned} />
    </group>
  );
}

function WaitingPassengerModel({
  model,
  position,
}: {
  model: 'worker' | 'shopkeeper';
  position: [number, number, number];
}) {
  const url = model === 'shopkeeper' ? ASSET_PATHS.npcShopkeeper : ASSET_PATHS.npcWorker;
  const { scene } = useGLTF(url);
  const groupRef = useRef<THREE.Group>(null);

  const cloned = useMemo(() => {
    const copy = cloneSkinned(scene);
    copy.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        obj.frustumCulled = false;
      }
    });
    return copy;
  }, [scene]);

  useFrame(({ clock }) => {
    if (!groupRef.current) return;
    groupRef.current.rotation.y = Math.sin(clock.elapsedTime * 1.4) * 0.25;
  });

  return (
    <group ref={groupRef} position={[position[0] + 0.7, 0.09, position[2]]}>
      <primitive object={cloned} />
    </group>
  );
}

class PassengerBoundary extends Component<{ children: React.ReactNode }, { hasError: boolean }> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    return this.state.hasError ? null : this.props.children;
  }
}

export function PillionPassenger({ model }: { model: 'worker' | 'shopkeeper' }) {
  return (
    <PassengerBoundary>
      <Suspense fallback={null}>
        <SeatedPassengerModel model={model} />
      </Suspense>
    </PassengerBoundary>
  );
}

export function WaitingOjolPassenger({
  model,
  position,
}: {
  model: 'worker' | 'shopkeeper';
  position: [number, number, number];
}) {
  return (
    <PassengerBoundary>
      <Suspense fallback={null}>
        <WaitingPassengerModel model={model} position={position} />
      </Suspense>
    </PassengerBoundary>
  );
}
