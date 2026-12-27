import React, { Component, Suspense, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { ASSET_PATHS } from '../core/config';
import { GraphicsQuality, runtimeSim, useGameStore } from '../core/gameStore';
import { sanitizeAnimationClips } from '../engine/animationUtils';
import { DRAW_DISTANCE_BUDGETS } from '../engine/renderDistance';
import { interactableRegistry } from '../interaction/interactables';
import { useLifeStore } from '../life/lifeStore';

interface NpcRouteDef {
  id: string;
  name: string;
  model: 'shopkeeper' | 'worker';
  greeting: string;
  waypoints: [number, number][];
  speed: number;
  nightActive: boolean;
}

const NPC_DEFINITIONS: NpcRouteDef[] = [
  {
    id: 'npc-sari',
    name: 'Bu Sari',
    model: 'shopkeeper',
    greeting: 'Monggo mampir, nasi kucing sama teh hangatnya masih baru matang.',
    waypoints: [
      [-6.8, 1.8],
      [-1.2, 1.8],
      [-4.2, -0.6],
    ],
    speed: 1.15,
    nightActive: true,
  },
  {
    id: 'npc-rina',
    name: 'Mbak Rina',
    model: 'worker',
    greeting: 'Condongcatur kalau sore sering gerimis ya, enak naik motor pelan-pelan.',
    waypoints: [
      [11.5, 2.0],
      [-16.0, 2.0],
    ],
    speed: 1.38,
    nightActive: true,
  },
  {
    id: 'npc-wati',
    name: 'Ibu Wati',
    model: 'shopkeeper',
    greeting: 'Kalau bensin tinggal dikit, SPBU Baranaga di barat sana buka terus kok.',
    waypoints: [
      [-14.5, 12.1],
      [9.5, 12.1],
    ],
    speed: 1.1,
    nightActive: false,
  },
  {
    id: 'npc-dewi',
    name: 'Mbak Dewi',
    model: 'worker',
    greeting: 'Mau ke Minimarket dulu beli air mineral, habis jalan jauh.',
    waypoints: [
      [25.5, 2.0],
      [48.0, 2.0],
    ],
    speed: 1.32,
    nightActive: true,
  },
  {
    id: 'npc-endang',
    name: 'Ibu Endang',
    model: 'shopkeeper',
    greeting: 'Rame banget ya perempatan Condongcatur jam segini.',
    waypoints: [
      [26.0, 12.2],
      [46.0, 12.2],
    ],
    speed: 1.12,
    nightActive: false,
  },
  {
    id: 'npc-nisa',
    name: 'Mbak Nisa',
    model: 'worker',
    greeting: 'Motor RX-King-mu suaranya khas banget, Mas!',
    waypoints: [
      [13.4, -4.0],
      [13.4, -26.0],
    ],
    speed: 1.35,
    nightActive: false,
  },
  {
    id: 'npc-retno',
    name: 'Bu Retno',
    model: 'shopkeeper',
    greeting: 'Habis dari Mushola Al-Ikhlas, adem suasananya.',
    waypoints: [
      [-22.0, 12.2],
      [-6.0, 12.2],
    ],
    speed: 1.08,
    nightActive: false,
  },
  {
    id: 'npc-tari',
    name: 'Mbak Tari',
    model: 'worker',
    greeting: 'Kalau butuh tambahan uang, coba ambil orderan kurir lewat tombol J.',
    waypoints: [
      [23.5, 15.0],
      [23.5, 34.0],
    ],
    speed: 1.3,
    nightActive: false,
  },
];

function dampAngle(current: number, target: number, lambda: number, dt: number): number {
  let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * (1 - Math.exp(-lambda * dt));
}

function PedestrianNpc({ def, active }: { def: NpcRouteDef; active: boolean }) {
  const url = def.model === 'shopkeeper' ? ASSET_PATHS.npcShopkeeper : ASSET_PATHS.npcWorker;
  const { scene, animations } = useGLTF(url);

  const groupRef = useRef<THREE.Group>(null);
  const posRef = useRef(new THREE.Vector3(def.waypoints[0][0], 0.09, def.waypoints[0][1]));
  const yawRef = useRef(0);
  const wpIndexRef = useRef(1 % def.waypoints.length);
  const pauseTimerRef = useRef(0);
  const frameCounterRef = useRef(0);
  const isWalkingRef = useRef(true);

  const cloned = useMemo(() => {
    const copy = cloneSkinned(scene);
    copy.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        obj.frustumCulled = true;
      }
    });
    return copy;
  }, [scene]);

  const sanitizedClips = useMemo(() => sanitizeAnimationClips(animations), [animations]);

  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const walkActionRef = useRef<THREE.AnimationAction | null>(null);
  const idleActionRef = useRef<THREE.AnimationAction | null>(null);

  useEffect(() => {
    const mixer = new THREE.AnimationMixer(cloned);
    mixerRef.current = mixer;

    const findClip = (name: string) =>
      sanitizedClips.find((c) => c.name.toLowerCase().includes(name)) ?? sanitizedClips[0];

    const walkClip = findClip('walk');
    const idleClip = findClip('idle');

    if (walkClip) {
      walkActionRef.current = mixer.clipAction(walkClip);
      walkActionRef.current.play();
    }
    if (idleClip) {
      idleActionRef.current = mixer.clipAction(idleClip);
    }

    return () => {
      mixer.stopAllAction();
      mixer.uncacheRoot(cloned);
    };
  }, [cloned, sanitizedClips]);

  // Register live greeting interactable that tracks the NPC's current sidewalk position.
  const interactPosRef = useRef<[number, number, number]>([
    def.waypoints[0][0],
    1.0,
    def.waypoints[0][1],
  ]);

  useEffect(() => {
    if (!active) return;
    return interactableRegistry.register({
      id: def.id,
      title: def.name,
      getVerb: () => 'Ajak Ngobrol',
      position: interactPosRef.current,
      radius: 2.6,
      onInteract: () => {
        useLifeStore.getState().openNpcDialogue(def.id);
      },
    });
  }, [active, def]);

  const setAnimWalking = (walking: boolean) => {
    if (isWalkingRef.current === walking) return;
    isWalkingRef.current = walking;
    const walkA = walkActionRef.current;
    const idleA = idleActionRef.current;
    if (!walkA || !idleA) return;
    if (walking) {
      walkA.reset().crossFadeFrom(idleA, 0.25, false).play();
    } else {
      idleA.reset().crossFadeFrom(walkA, 0.25, false).play();
    }
  };

  useFrame((_, rawDelta) => {
    if (!active || !groupRef.current) return;
    const dt = Math.min(rawDelta, 0.05);

    const px = runtimeSim.playerPosition.x;
    const pz = runtimeSim.playerPosition.z;
    const distToPlayer = Math.hypot(posRef.current.x - px, posRef.current.z - pz);

    const maxVisibleDist = DRAW_DISTANCE_BUDGETS[useGameStore.getState().graphicsQuality].npcMaxDist;
    const shouldRender = distToPlayer <= maxVisibleDist;
    if (groupRef.current.visible !== shouldRender) {
      groupRef.current.visible = shouldRender;
    }

    // Distant NPCs update animation & movement at 1/3 frequency (and skip mixer when culled).
    frameCounterRef.current += 1;
    const isFar = distToPlayer > 26;
    if (isFar && frameCounterRef.current % 3 !== 0) return;
    const stepDt = isFar ? dt * 3 : dt;

    if (shouldRender) {
      mixerRef.current?.update(stepDt);
    }

    // Pause politely if player or motorcycle is standing right in front of the NPC.
    const distToBike = Math.hypot(
      posRef.current.x - runtimeSim.vehicle.x,
      posRef.current.z - runtimeSim.vehicle.z
    );
    const blocked = distToPlayer < 1.65 || distToBike < 2.2;

    if (blocked) {
      setAnimWalking(false);
      const lookYaw = Math.atan2(px - posRef.current.x, pz - posRef.current.z);
      yawRef.current = dampAngle(yawRef.current, lookYaw, 5, stepDt);
    } else if (pauseTimerRef.current > 0) {
      pauseTimerRef.current -= stepDt;
      setAnimWalking(false);
    } else {
      const target = def.waypoints[wpIndexRef.current];
      const dx = target[0] - posRef.current.x;
      const dz = target[1] - posRef.current.z;
      const dist = Math.hypot(dx, dz);

      if (dist < 0.45) {
        wpIndexRef.current = (wpIndexRef.current + 1) % def.waypoints.length;
        pauseTimerRef.current = 1.8 + (wpIndexRef.current % 3) * 0.9;
        setAnimWalking(false);
      } else {
        setAnimWalking(true);
        const dirX = dx / dist;
        const dirZ = dz / dist;
        posRef.current.x += dirX * def.speed * stepDt;
        posRef.current.z += dirZ * def.speed * stepDt;
        yawRef.current = dampAngle(yawRef.current, Math.atan2(dirX, dirZ), 6.5, stepDt);
      }
    }

    groupRef.current.position.copy(posRef.current);
    groupRef.current.rotation.y = yawRef.current;
    interactPosRef.current[0] = posRef.current.x;
    interactPosRef.current[2] = posRef.current.z;
  });

  if (!active) return null;

  return (
    <group ref={groupRef} position={[def.waypoints[0][0], 0.09, def.waypoints[0][1]]}>
      <primitive object={cloned} />
    </group>
  );
}

class NpcBoundary extends Component<{ children: React.ReactNode }, { hasError: boolean }> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    return this.state.hasError ? null : this.props.children;
  }
}

export function NpcManager({ quality }: { quality: GraphicsQuality }) {
  const isLateNight = useLifeStore((s) => {
    const h = s.timeMinutes / 60;
    return h >= 21.5 || h < 5.5;
  });

  const maxCount = quality === 'high' ? 8 : quality === 'medium' ? 6 : 4;

  return (
    <NpcBoundary>
      <Suspense fallback={null}>
        <group>
          {NPC_DEFINITIONS.slice(0, maxCount).map((def) => (
            <PedestrianNpc key={def.id} def={def} active={!isLateNight || def.nightActive} />
          ))}
        </group>
      </Suspense>
    </NpcBoundary>
  );
}
