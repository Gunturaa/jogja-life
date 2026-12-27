import React, { Component, Suspense, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { CuboidCollider, RigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import { ASSET_PATHS } from '../core/config';
import { SignalColor, stepTrafficLightState, trafficLightState } from './trafficLightState';

interface SignalPoleProps {
  position: [number, number, number];
  rotationY: number;
  axis: 'ew' | 'ns';
}

interface LampMats {
  red: THREE.MeshStandardMaterial[];
  amber: THREE.MeshStandardMaterial[];
  green: THREE.MeshStandardMaterial[];
}

function applySignalMaterials(mats: LampMats, color: SignalColor) {
  for (const m of mats.red) {
    const on = color === 'red';
    m.color.set(on ? '#ff3b30' : '#2c1212');
    m.emissive.set(on ? '#ff2a1f' : '#000000');
    m.emissiveIntensity = on ? 4.2 : 0;
  }
  for (const m of mats.amber) {
    const on = color === 'yellow';
    m.color.set(on ? '#ffc93c' : '#2e240f');
    m.emissive.set(on ? '#ffb300' : '#000000');
    m.emissiveIntensity = on ? 4.0 : 0;
  }
  for (const m of mats.green) {
    const on = color === 'green';
    m.color.set(on ? '#34d87a' : '#10291b');
    m.emissive.set(on ? '#1ed760' : '#000000');
    m.emissiveIntensity = on ? 4.2 : 0;
  }
}

function TrafficSignalPole({ position, rotationY, axis }: SignalPoleProps) {
  const { scene } = useGLTF(ASSET_PATHS.trafficLight);
  const lastColorRef = useRef<SignalColor | null>(null);

  const { cloned, lampMats } = useMemo(() => {
    const copy = scene.clone(true);
    const mats: LampMats = { red: [], amber: [], green: [] };

    copy.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      obj.castShadow = true;
      obj.receiveShadow = true;

      const cloneLamp = (mat: THREE.Material) => {
        if (!(mat instanceof THREE.MeshStandardMaterial)) return mat;
        const n = mat.name.toLowerCase();
        if (n.includes('lamp_red')) {
          const c = mat.clone();
          mats.red.push(c);
          return c;
        }
        if (n.includes('lamp_amber')) {
          const c = mat.clone();
          mats.amber.push(c);
          return c;
        }
        if (n.includes('lamp_green')) {
          const c = mat.clone();
          mats.green.push(c);
          return c;
        }
        return mat;
      };

      if (Array.isArray(obj.material)) {
        obj.material = obj.material.map(cloneLamp);
      } else if (obj.material) {
        obj.material = cloneLamp(obj.material);
      }
    });

    return { cloned: copy, lampMats: mats };
  }, [scene]);

  useEffect(() => {
    return () => {
      lampMats.red.forEach((m) => m.dispose());
      lampMats.amber.forEach((m) => m.dispose());
      lampMats.green.forEach((m) => m.dispose());
    };
  }, [lampMats]);

  useFrame(() => {
    const cur = axis === 'ew' ? trafficLightState.ewSignal : trafficLightState.nsSignal;
    if (lastColorRef.current !== cur) {
      lastColorRef.current = cur;
      applySignalMaterials(lampMats, cur);
    }
  });

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[0.25, 3.0, 0.25]} position={[0, 3.0, 0]} />
      </RigidBody>
      <primitive object={cloned} />
    </group>
  );
}

class SignalBoundary extends Component<{ children: React.ReactNode }, { hasError: boolean }> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    return this.state.hasError ? null : this.props.children;
  }
}

export function TrafficLightController() {
  useFrame((_, rawDelta) => {
    stepTrafficLightState(Math.min(rawDelta, 0.05));
  });

  return (
    <SignalBoundary>
      <Suspense fallback={null}>
        <group>
          {/* NW corner facing South-bound (NS) and East-bound (EW) traffic at Perempatan Condongcatur */}
          <TrafficSignalPole position={[13.6, 0, 2.6]} rotationY={Math.PI} axis="ns" />
          {/* SE corner facing North-bound (NS) traffic */}
          <TrafficSignalPole position={[23.4, 0, 11.8]} rotationY={0} axis="ns" />
          {/* SW corner facing East-bound (EW) traffic */}
          <TrafficSignalPole position={[13.6, 0, 11.8]} rotationY={-Math.PI / 2} axis="ew" />
          {/* NE corner facing West-bound (EW) traffic */}
          <TrafficSignalPole position={[23.4, 0, 2.6]} rotationY={Math.PI / 2} axis="ew" />
        </group>
      </Suspense>
    </SignalBoundary>
  );
}
