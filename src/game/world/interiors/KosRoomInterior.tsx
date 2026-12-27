import { useEffect } from 'react';
import { CuboidCollider, RigidBody } from '@react-three/rapier';
import { WORLD_CONFIG } from '../../core/config';
import { runtimeSim, useGameStore } from '../../core/gameStore';
import { interactableRegistry } from '../../interaction/interactables';
import { useJobStore } from '../../jobs/jobStore';
import { useLifeStore } from '../../life/lifeStore';
import { saveGameToIndexedDb } from '../../save/saveManager';

const [OX, OY, OZ] = WORLD_CONFIG.kosInteriorOrigin;

export function KosRoomInterior() {
  const activeZone = useGameStore((s) => s.activeZone);

  useEffect(() => {
    if (activeZone !== 'kos-interior') return;

    const cleanups = [
      interactableRegistry.register({
        id: 'kos-room-exit',
        title: 'Keluar ke Jalan Condongcatur',
        getVerb: () => 'Keluar',
        position: [OX, OY + 1.0, OZ + 2.15],
        radius: 1.9,
        onInteract: () => {
          const game = useGameStore.getState();
          game.setActiveZone('condongcatur');
          runtimeSim.playerTeleportTarget = [...WORLD_CONFIG.kosExteriorDoorPos];
          runtimeSim.playerFacingYaw = 0;
          game.showFeedback('Keluar Kamar Kos', 'Kembali ke halaman Kos Condongcatur.');
        },
      }),
      interactableRegistry.register({
        id: 'kos-room-bed',
        title: 'Kasur Kamar Kos',
        getVerb: () => 'Tidur 6 Jam',
        position: [OX - 1.45, OY + 0.6, OZ - 1.05],
        radius: 2.1,
        onInteract: () => {
          const res = useLifeStore.getState().sleepAtKos(6);
          useGameStore.getState().showFeedback('Kasur Kos', res.message);
          if (res.ok) {
            useJobStore.getState().markStoryFlag('restedAtKos');
            void saveGameToIndexedDb();
          }
        },
      }),
      interactableRegistry.register({
        id: 'kos-room-bath',
        title: 'Kamar Mandi & Lemari',
        getVerb: () => 'Mandi Segar',
        position: [OX + 1.95, OY + 1.0, OZ + 0.45],
        radius: 1.9,
        onInteract: () => {
          const res = useLifeStore.getState().showerAtKos();
          useGameStore.getState().showFeedback('Kamar Mandi Kos', res.message);
          if (res.ok) {
            void saveGameToIndexedDb();
          }
        },
      }),
      interactableRegistry.register({
        id: 'kos-room-desk',
        title: 'Meja Belajar & Catatan Keuangan',
        getVerb: () => 'Buka Status',
        position: [OX + 1.45, OY + 0.9, OZ - 1.55],
        radius: 1.9,
        onInteract: () => {
          useLifeStore.getState().openModal('status');
        },
      }),
    ];

    return () => cleanups.forEach((fn) => fn());
  }, [activeZone]);

  return (
    <group position={[OX, OY, OZ]}>
      {/* Solid room shell colliders (5.4m x 4.8m x 3.0m) */}
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[2.9, 0.2, 2.6]} position={[0, -0.2, 0]} />
        <CuboidCollider args={[2.9, 0.2, 2.6]} position={[0, 3.1, 0]} />
        <CuboidCollider args={[2.9, 1.6, 0.18]} position={[0, 1.5, -2.48]} />
        <CuboidCollider args={[2.9, 1.6, 0.18]} position={[0, 1.5, 2.48]} />
        <CuboidCollider args={[0.18, 1.6, 2.6]} position={[-2.78, 1.5, 0]} />
        <CuboidCollider args={[0.18, 1.6, 2.6]} position={[2.78, 1.5, 0]} />
        {/* Bed & desk furniture colliders */}
        <CuboidCollider args={[0.72, 0.35, 1.05]} position={[-1.75, 0.35, -1.1]} />
        <CuboidCollider args={[0.68, 0.42, 0.36]} position={[1.55, 0.42, -1.85]} />
        <CuboidCollider args={[0.38, 0.95, 0.62]} position={[2.22, 0.95, 0.45]} />
      </RigidBody>

      {/* Warm cream ceramic tile floor */}
      <mesh position={[0, 0, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[5.4, 4.8]} />
        <meshStandardMaterial color="#d8cbb8" roughness={0.58} />
      </mesh>

      {/* Ceiling & 4 plastered Javanese kos walls */}
      <mesh position={[0, 3.0, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[5.4, 4.8]} />
        <meshStandardMaterial color="#ede6da" roughness={0.92} />
      </mesh>
      <mesh position={[0, 1.5, -2.4]} receiveShadow>
        <planeGeometry args={[5.4, 3.0]} />
        <meshStandardMaterial color="#dfd5c5" roughness={0.88} />
      </mesh>
      <mesh position={[0, 1.5, 2.4]} rotation={[0, Math.PI, 0]} receiveShadow>
        <planeGeometry args={[5.4, 3.0]} />
        <meshStandardMaterial color="#dfd5c5" roughness={0.88} />
      </mesh>
      <mesh position={[-2.7, 1.5, 0]} rotation={[0, Math.PI / 2, 0]} receiveShadow>
        <planeGeometry args={[4.8, 3.0]} />
        <meshStandardMaterial color="#d7ccb9" roughness={0.88} />
      </mesh>
      <mesh position={[2.7, 1.5, 0]} rotation={[0, -Math.PI / 2, 0]} receiveShadow>
        <planeGeometry args={[4.8, 3.0]} />
        <meshStandardMaterial color="#d7ccb9" roughness={0.88} />
      </mesh>

      {/* Wooden exit door on the south wall */}
      <group position={[0, 0, 2.34]}>
        <mesh position={[0, 1.05, 0]}>
          <boxGeometry args={[0.96, 2.1, 0.08]} />
          <meshStandardMaterial color="#6e472d" roughness={0.72} />
        </mesh>
        <mesh position={[0.36, 1.0, -0.06]}>
          <sphereGeometry args={[0.045, 8, 8]} />
          <meshStandardMaterial color="#d8b96a" metalness={0.7} roughness={0.3} />
        </mesh>
      </group>

      {/* Window with soft Jogja daylight panel on the north wall */}
      <group position={[0.05, 1.68, -2.35]}>
        <mesh>
          <boxGeometry args={[1.3, 1.05, 0.08]} />
          <meshStandardMaterial color="#5c3d28" roughness={0.75} />
        </mesh>
        <mesh position={[0, 0, 0.05]}>
          <planeGeometry args={[1.1, 0.85]} />
          <meshStandardMaterial
            color="#d9eaf5"
            emissive="#c4dff2"
            emissiveIntensity={0.45}
            roughness={0.2}
          />
        </mesh>
      </group>

      {/* Cozy single bed with wood frame, white mattress, terracotta blanket, and pillow */}
      <group position={[-1.75, 0, -1.1]}>
        <mesh position={[0, 0.22, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.32, 0.26, 2.02]} />
          <meshStandardMaterial color="#5e3e27" roughness={0.76} />
        </mesh>
        <mesh position={[0, 0.42, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.24, 0.18, 1.94]} />
          <meshStandardMaterial color="#f2ede4" roughness={0.85} />
        </mesh>
        <mesh position={[0, 0.46, 0.26]} castShadow receiveShadow>
          <boxGeometry args={[1.26, 0.15, 1.32]} />
          <meshStandardMaterial color="#a64b2a" roughness={0.88} />
        </mesh>
        <mesh position={[0, 0.56, -0.68]} castShadow>
          <boxGeometry args={[0.72, 0.14, 0.38]} />
          <meshStandardMaterial color="#f8f5ef" roughness={0.88} />
        </mesh>
      </group>

      {/* Woven floor mat beside the bed */}
      <mesh position={[-0.45, 0.012, -0.6]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[1.1, 1.65]} />
        <meshStandardMaterial color="#8c6a4a" roughness={0.95} />
      </mesh>

      {/* Study desk with laptop & warm desk lamp */}
      <group position={[1.55, 0, -1.85]}>
        <mesh position={[0, 0.74, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.26, 0.06, 0.64]} />
          <meshStandardMaterial color="#6e4a2e" roughness={0.72} />
        </mesh>
        {[-0.56, 0.56].map((lx) =>
          [-0.26, 0.26].map((lz) => (
            <mesh key={`${lx}_${lz}`} position={[lx, 0.37, lz]}>
              <boxGeometry args={[0.06, 0.74, 0.06]} />
              <meshStandardMaterial color="#4f3521" roughness={0.8} />
            </mesh>
          ))
        )}
        {/* Laptop base & open screen */}
        <mesh position={[-0.1, 0.79, 0.04]}>
          <boxGeometry args={[0.36, 0.02, 0.24]} />
          <meshStandardMaterial color="#2b2f36" metalness={0.5} roughness={0.4} />
        </mesh>
        <mesh position={[-0.1, 0.9, -0.07]} rotation={[-0.22, 0, 0]}>
          <boxGeometry args={[0.36, 0.23, 0.015]} />
          <meshStandardMaterial
            color="#2b2f36"
            emissive="#4c7a9c"
            emissiveIntensity={0.45}
            roughness={0.3}
          />
        </mesh>
        {/* Warm desk lamp */}
        <mesh position={[0.42, 0.88, -0.1]}>
          <cylinderGeometry args={[0.08, 0.11, 0.16, 10]} />
          <meshStandardMaterial color="#f5d493" emissive="#ffc46b" emissiveIntensity={1.6} />
        </mesh>
      </group>

      {/* Wooden wardrobe & mirror */}
      <group position={[2.22, 0, 0.45]}>
        <mesh position={[0, 0.95, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.68, 1.9, 1.15]} />
          <meshStandardMaterial color="#5c3c26" roughness={0.74} />
        </mesh>
        <mesh position={[-0.35, 1.15, 0]} rotation={[0, -Math.PI / 2, 0]}>
          <planeGeometry args={[0.46, 0.86]} />
          <meshStandardMaterial color="#c8dce6" metalness={0.85} roughness={0.1} />
        </mesh>
      </group>

      {/* Warm ceiling lamp illuminating the kos room cleanly when inside */}
      <mesh position={[0, 2.94, 0]}>
        <cylinderGeometry args={[0.16, 0.16, 0.06, 12]} />
        <meshStandardMaterial color="#fff3d6" emissive="#ffd894" emissiveIntensity={2.5} />
      </mesh>
      {activeZone === 'kos-interior' && (
        <>
          <pointLight position={[0, 2.65, 0]} color="#ffe6bd" intensity={22} distance={12} decay={1.5} />
          <pointLight position={[1.45, 1.35, -1.6]} color="#ffd496" intensity={6} distance={5} decay={2} />
        </>
      )}
    </group>
  );
}
