import { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { interactableRegistry } from '../interaction/interactables';
import { getRouteById, useJobStore } from './jobStore';
import { WaitingOjolPassenger } from './OjolPassengerMesh';

export function DeliveryBeacon() {
  const activeJob = useJobStore((s) => s.activeJob);
  const ringRef = useRef<THREE.Mesh>(null);
  const beamRef = useRef<THREE.Mesh>(null);
  const timerAccumRef = useRef(0);

  const route = activeJob ? getRouteById(activeJob.routeId) : undefined;
  const targetPos =
    route && activeJob
      ? activeJob.stage === 'pickup'
        ? route.pickupPosition
        : route.dropoffPosition
      : null;

  useEffect(() => {
    if (!activeJob || !route || !targetPos) return;

    const isPickup = activeJob.stage === 'pickup';
    const isOjol = route.jobType === 'ojol';
    const pName = route.passengerName ?? 'Penumpang';

    const title = isOjol
      ? isPickup
        ? `Jemput ${pName} (${route.pickupName})`
        : `Turunkan ${pName} di ${route.dropoffName}`
      : isPickup
        ? `Ambil di ${route.pickupName}`
        : `Serahkan di ${route.dropoffName}`;

    const unregister = interactableRegistry.register({
      id: 'active-delivery-point',
      title,
      getVerb: () =>
        isOjol
          ? isPickup
            ? 'Jemput Penumpang'
            : 'Turunkan Penumpang'
          : isPickup
            ? 'Ambil Pesanan'
            : 'Serahkan Pesanan',
      position: [targetPos[0], 1.0, targetPos[2]],
      radius: 4.5,
      onInteract: () => {
        useJobStore.getState().advanceJobStage();
      },
    });

    return unregister;
  }, [activeJob?.routeId, activeJob?.stage, route, targetPos]);

  useFrame(({ clock }, rawDelta) => {
    const dt = Math.min(rawDelta, 0.1);
    const job = useJobStore.getState().activeJob;
    if (!job) return;

    timerAccumRef.current += dt;
    if (timerAccumRef.current >= 1.0) {
      const step = timerAccumRef.current;
      timerAccumRef.current = 0;
      useJobStore.getState().tickJobTimer(step);
    }

    if (ringRef.current) {
      const pulse = 1 + Math.sin(clock.elapsedTime * 3.2) * 0.08;
      ringRef.current.scale.set(pulse, pulse, 1);
    }
    if (beamRef.current) {
      beamRef.current.rotation.y = clock.elapsedTime * 0.7;
    }
  });

  if (!targetPos || !activeJob || !route) return null;

  const isOjol = route.jobType === 'ojol';
  const beaconColor = activeJob.stage === 'pickup' ? '#e0a947' : '#e07a47';

  return (
    <group>
      <group position={[targetPos[0], 0.08, targetPos[2]]}>
        <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.95, 1.28, 32]} />
          <meshBasicMaterial color={beaconColor} transparent opacity={0.85} side={THREE.DoubleSide} />
        </mesh>
        <mesh ref={beamRef} position={[0, 3.8, 0]}>
          <cylinderGeometry args={[0.16, 0.52, 7.6, 12, 1, true]} />
          <meshBasicMaterial
            color={beaconColor}
            transparent
            opacity={0.22}
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>
      </group>

      {isOjol && activeJob.stage === 'pickup' && (
        <WaitingOjolPassenger
          model={route.passengerModel ?? 'worker'}
          position={targetPos}
        />
      )}
    </group>
  );
}
