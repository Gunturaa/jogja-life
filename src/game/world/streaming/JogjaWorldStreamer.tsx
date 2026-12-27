import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { CuboidCollider, CylinderCollider, RigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { ASSET_PATHS } from '../../core/config';
import { soundEngine } from '../../audio/SoundEngine';
import { GraphicsQuality, runtimeSim, useGameStore, WeatherMode } from '../../core/gameStore';
import { sanitizeAnimationClips } from '../../engine/animationUtils';
import { interactableRegistry } from '../../interaction/interactables';
import { useJobStore } from '../../jobs/jobStore';
import { useLifeStore } from '../../life/lifeStore';
import { AssetModel } from '../AssetModel';
import { CondongcaturDistrict } from '../districts/CondongcaturDistrict';
import { useWorldMaterials } from '../useWorldMaterials';
import {
  JOGJA_HUBS,
  JOGJA_ROAD_CHUNKS,
  LandmarkHubDef,
  RoadChunkDef,
} from './JogjaRoadNetwork';
import { TuguMonumentMesh } from './TuguMonumentMesh';

function getStreamMountRadius(quality: GraphicsQuality): number {
  if (quality === 'low') return 118;
  if (quality === 'medium') return 205;
  return 330;
}

function createSignCanvasTex(
  bg: string,
  border: string,
  title: string,
  subtitle: string
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = border;
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, 496, 112);

    ctx.fillStyle = '#f5f0e6';
    ctx.font = 'bold 28px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(title, 256, 56);

    ctx.fillStyle = '#e5dccb';
    ctx.font = '18px sans-serif';
    ctx.fillText(subtitle, 256, 94);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function HeritageJogjaLamp({
  position,
  lit,
}: {
  position: [number, number, number];
  lit: boolean;
}) {
  return (
    <group position={position}>
      <mesh position={[0, 0.38, 0]}>
        <cylinderGeometry args={[0.14, 0.2, 0.76, 8]} />
        <meshStandardMaterial color="#1d3b2b" metalness={0.55} roughness={0.45} />
      </mesh>
      <mesh position={[0, 2.25, 0]}>
        <cylinderGeometry args={[0.055, 0.08, 3.6, 8]} />
        <meshStandardMaterial color="#1d3b2b" metalness={0.55} roughness={0.45} />
      </mesh>
      <mesh position={[0, 4.2, 0]}>
        <sphereGeometry args={[0.22, 10, 10]} />
        <meshStandardMaterial
          color={lit ? '#ffebc2' : '#d5d1c8'}
          emissive={lit ? '#ffbe63' : '#000000'}
          emissiveIntensity={lit ? 3.0 : 0}
          roughness={0.25}
        />
      </mesh>
    </group>
  );
}

/**
 * Lightweight streamed pedestrian visitor strolling along iconic Yogyakarta landmark sidewalks.
 * Reuses already-cached worker/shopkeeper GLBs with zero extra memory footprint.
 */
function HubVisitorNpc({
  url,
  origin,
  axis,
  span,
  speed,
  phase,
}: {
  url: string;
  origin: [number, number, number];
  axis: 'x' | 'z';
  span: number;
  speed: number;
  phase: number;
}) {
  const { scene, animations } = useGLTF(url);
  const groupRef = useRef<THREE.Group>(null);
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);

  const cloned = useMemo(() => {
    const copy = cloneSkinned(scene);
    copy.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    return copy;
  }, [scene]);

  const sanitizedClips = useMemo(() => sanitizeAnimationClips(animations), [animations]);

  useEffect(() => {
    const mixer = new THREE.AnimationMixer(cloned);
    mixerRef.current = mixer;
    const walkClip =
      sanitizedClips.find((c) => c.name.toLowerCase().includes('walk')) ?? sanitizedClips[0];
    if (walkClip) {
      const action = mixer.clipAction(walkClip);
      action.play();
    }
    return () => {
      mixer.stopAllAction();
      mixerRef.current = null;
    };
  }, [cloned, sanitizedClips]);

  useFrame(({ clock }, rawDelta) => {
    if (!groupRef.current) return;
    const dt = Math.min(rawDelta, 0.05);
    mixerRef.current?.update(dt);
    const t = clock.getElapsedTime() * speed + phase;
    const offset = Math.sin(t) * span;
    const dir = Math.cos(t) >= 0 ? 1 : -1;
    groupRef.current.position.set(
      origin[0] + (axis === 'x' ? offset : 0),
      origin[1],
      origin[2] + (axis === 'z' ? offset : 0)
    );
    groupRef.current.rotation.y =
      axis === 'x' ? (dir > 0 ? Math.PI / 2 : -Math.PI / 2) : dir > 0 ? 0 : Math.PI;
  });

  return (
    <group ref={groupRef} position={origin}>
      <primitive object={cloned} />
    </group>
  );
}

/**
 * Player-snapped infinite tropical ground plane so the 4.5km x 4.5km 1:1 Jogja horizon
 * never shows an empty void while using only 1 lightweight textured mesh.
 */
function HorizonGround({
  textures,
  wetness,
}: {
  textures: ReturnType<typeof useWorldMaterials>['textures'];
  wetness: number;
}) {
  const meshRef = useRef<THREE.Mesh>(null);
  const grassTint = wetness > 0.1 ? '#829578' : '#b2c09f';

  useFrame(() => {
    if (!meshRef.current) return;
    const snapX = Math.round(runtimeSim.playerPosition.x / 64) * 64;
    const snapZ = Math.round(runtimeSim.playerPosition.z / 64) * 64;
    meshRef.current.position.set(snapX, -0.008, snapZ);
  });

  return (
    <mesh ref={meshRef} position={[0, -0.008, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <planeGeometry args={[520, 520]} />
      <meshStandardMaterial
        map={textures.grassColor}
        normalMap={textures.grassNormal}
        roughnessMap={textures.grassArm}
        color={grassTint}
        roughness={0.96 - wetness * 0.22}
      />
    </mesh>
  );
}

function RoadCorridorChunk({
  chunk,
  materials,
  quality,
  lampsLit,
}: {
  chunk: RoadChunkDef;
  materials: ReturnType<typeof useWorldMaterials>;
  quality: GraphicsQuality;
  lampsLit: boolean;
}) {
  const { wetness, textures, asphaltMaps } = materials;
  const isWet = wetness > 0.1;
  const asphaltTint = isWet ? '#9da4ab' : '#e6e4de';
  const asphaltRoughness = 0.88 - wetness * 0.66;
  const pavementTint = isWet ? '#a8a59e' : '#eae6dc';
  const pavementRoughness = 0.9 - wetness * 0.56;

  const isX = chunk.axis === 'x';
  const isRingroad = chunk.style === 'ringroad';
  const isMalioboro = chunk.style === 'malioboro';

  // Deterministic varied roadside buildings & trees spaced realistically along each 180m block.
  const roadsideSlots = useMemo(() => {
    const step = quality === 'low' ? 46 : 32;
    const halfLen = chunk.length / 2 - 18;
    const slots: Array<{
      offset: number;
      side: 1 | -1;
      kind: 'shophouse' | 'kampung' | 'fore' | 'tuku' | 'pecel' | 'warung' | 'minimarket' | 'tree';
      treeType: 'rain' | 'mango' | 'palm';
    }> = [];

    const buildingPool = isMalioboro
      ? (['shophouse', 'shophouse', 'pecel', 'shophouse', 'warung'] as const)
      : isRingroad
        ? (['shophouse', 'minimarket', 'fore', 'shophouse', 'pecel', 'tuku', 'kampung'] as const)
        : (['shophouse', 'warung', 'tuku', 'pecel', 'fore', 'kampung', 'minimarket'] as const);

    let idx = 0;
    for (let pos = -halfLen; pos <= halfLen; pos += step) {
      for (const side of [-1, 1] as const) {
        if (chunk.skipSide === 'both') continue;
        if (chunk.skipSide === 'pos' && side === 1) continue;
        if (chunk.skipSide === 'neg' && side === -1) continue;

        const h = Math.abs(Math.sin((chunk.seed + idx * 17) * 12.9898) * 43758.5453);
        const pick = Math.floor((h - Math.floor(h)) * (buildingPool.length + 2));
        const kind = pick >= buildingPool.length ? 'tree' : buildingPool[pick];
        const treeType = idx % 3 === 0 ? 'rain' : idx % 3 === 1 ? 'palm' : 'mango';
        slots.push({ offset: pos, side, kind, treeType });
        idx += 1;
      }
    }
    return slots;
  }, [chunk, quality, isMalioboro, isRingroad]);

  const halfRoad = chunk.width / 2;
  const sidewalkWidth = isMalioboro ? 5.8 : 2.2;
  const sidewalkCenter = halfRoad + sidewalkWidth / 2;
  const buildingOffset = halfRoad + sidewalkWidth + 7.2;

  return (
    <group position={[chunk.centerX, 0, chunk.centerZ]}>
      {/* Main road asphalt plane with realistic PBR wear & wetness */}
      <mesh
        position={[0, 0.02, 0]}
        rotation={[-Math.PI / 2, 0, isX ? 0 : Math.PI / 2]}
        receiveShadow
      >
        <planeGeometry args={[chunk.length, chunk.width]} />
        <meshPhysicalMaterial
          map={asphaltMaps.colorMap}
          normalMap={textures.wornNormal}
          normalScale={new THREE.Vector2(0.65, 0.65)}
          roughnessMap={isWet ? asphaltMaps.roughMap : undefined}
          color={asphaltTint}
          roughness={asphaltRoughness}
          metalness={wetness * 0.08}
          clearcoat={wetness * 0.9}
          clearcoatRoughness={0.1 + (1 - wetness) * 0.35}
        />
      </mesh>

      {/* Authentic Yogyakarta Ringroad Utara central kanstin median with tropical hedges & double PJU lamps */}
      {isRingroad && (
        <group>
          <mesh position={[0, 0.1, 0]} receiveShadow>
            <boxGeometry
              args={[isX ? chunk.length - 6 : 1.4, 0.18, isX ? 1.4 : chunk.length - 6]}
            />
            <meshStandardMaterial
              map={textures.tuguColor}
              normalMap={textures.tuguNormal}
              color="#dedad0"
              roughness={0.82}
            />
          </mesh>
          <mesh position={[0, 0.28, 0]}>
            <boxGeometry
              args={[isX ? chunk.length - 8 : 0.9, 0.24, isX ? 0.9 : chunk.length - 8]}
            />
            <meshStandardMaterial color="#2f5631" roughness={0.92} />
          </mesh>
          {[-54, 0, 54].map((o) => (
            <group key={o} position={[isX ? o : 0, 0, isX ? 0 : o]}>
              <mesh position={[0, 3.1, 0]}>
                <cylinderGeometry args={[0.075, 0.11, 6.2, 8]} />
                <meshStandardMaterial color="#464a50" metalness={0.55} roughness={0.45} />
              </mesh>
              <mesh position={[0, 6.1, 0]}>
                <boxGeometry args={[isX ? 0.1 : 2.8, 0.1, isX ? 2.8 : 0.1]} />
                <meshStandardMaterial color="#464a50" metalness={0.55} roughness={0.45} />
              </mesh>
              {[-1.3, 1.3].map((arm) => (
                <mesh key={arm} position={[isX ? 0 : arm, 6.0, isX ? arm : 0]}>
                  <boxGeometry args={[0.26, 0.09, 0.36]} />
                  <meshStandardMaterial
                    color={lampsLit ? '#ffe1a3' : '#7b7a78'}
                    emissive={lampsLit ? '#ffbd59' : '#000000'}
                    emissiveIntensity={lampsLit ? 3.0 : 0}
                  />
                </mesh>
              ))}
            </group>
          ))}
        </group>
      )}

      {/* Real Indonesian JPO Pedestrian Bridge spanning Ringroad Utara */}
      {chunk.hasJpo && (
        <AssetModel
          label="JPO Ringroad Utara"
          url={ASSET_PATHS.pedestrianBridge}
          position={[0, 0, 0]}
          rotation={[0, isX ? Math.PI / 2 : 0, 0]}
          scale={0.82}
          cullTier="building"
          fallback={null}
        />
      )}

      {/* Raised sidewalks flanking both sides (Malioboro uses real CC0 terracotta brick PBR!) */}
      {([-1, 1] as const).map((side) => (
        <mesh
          key={side}
          position={[isX ? 0 : side * sidewalkCenter, 0.05, isX ? side * sidewalkCenter : 0]}
          receiveShadow
        >
          <boxGeometry
            args={[
              isX ? chunk.length : sidewalkWidth,
              0.1,
              isX ? sidewalkWidth : chunk.length,
            ]}
          />
          {isMalioboro ? (
            <meshPhysicalMaterial
              map={textures.malioboroColor}
              normalMap={textures.malioboroNormal}
              roughnessMap={textures.malioboroArm}
              color={isWet ? '#a87d68' : '#d6a488'}
              roughness={pavementRoughness}
              clearcoat={wetness * 0.6}
            />
          ) : (
            <meshPhysicalMaterial
              map={textures.wornColor}
              normalMap={textures.wornNormal}
              roughnessMap={textures.wornArm}
              color={pavementTint}
              roughness={pavementRoughness}
              clearcoat={wetness * 0.5}
            />
          )}
        </mesh>
      ))}

      {/* Heritage colonial green lamps along Malioboro & Mangkubumi */}
      {isMalioboro &&
        [-60, -20, 20, 60].map((o) => (
          <group key={o}>
            <HeritageJogjaLamp position={[-halfRoad - 1.2, 0, o]} lit={lampsLit} />
            <HeritageJogjaLamp position={[halfRoad + 1.2, 0, o]} lit={lampsLit} />
          </group>
        ))}

      {/* Realistic GLB roadside buildings, cafes, pecel lele tents, and tropical trees */}
      {roadsideSlots.map((slot, i) => {
        const px = isX ? slot.offset : slot.side * buildingOffset;
        const pz = isX ? slot.side * buildingOffset : slot.offset;
        const facingRot = isX
          ? slot.side === -1
            ? 0
            : Math.PI
          : slot.side === -1
            ? Math.PI / 2
            : -Math.PI / 2;

        if (slot.kind === 'tree') {
          const url =
            slot.treeType === 'rain'
              ? ASSET_PATHS.rainTree
              : slot.treeType === 'palm'
                ? ASSET_PATHS.coconutPalm
                : ASSET_PATHS.mangoTree;
          return (
            <AssetModel
              key={i}
              label="Pohon Tepi Jalan"
              url={url}
              position={[px, 0, pz]}
              rotation={[0, (i * 1.1) % 6.28, 0]}
              cullTier="medium"
              fallback={null}
            />
          );
        }

        const assetMap = {
          shophouse: { url: ASSET_PATHS.shophouse, tier: 'building' as const },
          kampung: { url: ASSET_PATHS.kampungHouse, tier: 'building' as const },
          fore: { url: ASSET_PATHS.foreCoffee, tier: 'medium' as const },
          tuku: { url: ASSET_PATHS.kopiTuku, tier: 'medium' as const },
          pecel: { url: ASSET_PATHS.pecelLeleTent, tier: 'medium' as const },
          warung: { url: ASSET_PATHS.warung, tier: 'medium' as const },
          minimarket: { url: ASSET_PATHS.minimarket, tier: 'building' as const },
        }[slot.kind];

        return (
          <AssetModel
            key={i}
            label="Bangunan Kota"
            url={assetMap.url}
            position={[px, 0, pz]}
            rotation={[0, facingRot, 0]}
            cullTier={assetMap.tier}
            fallback={null}
          />
        );
      })}
    </group>
  );
}

function LandmarkHubChunk({
  hub,
  materials,
  quality,
  lampsLit,
}: {
  hub: LandmarkHubDef;
  materials: ReturnType<typeof useWorldMaterials>;
  quality: GraphicsQuality;
  lampsLit: boolean;
}) {
  const { wetness, textures, intersectionMap } = materials;
  const isWet = wetness > 0.1;
  const asphaltTint = isWet ? '#9da4ab' : '#e6e4de';
  const asphaltRoughness = 0.88 - wetness * 0.66;
  const pavementTint = isWet ? '#a8a59e' : '#eae6dc';
  const pavementRoughness = 0.9 - wetness * 0.56;

  const signTex = useMemo(() => {
    if (hub.id === 'terminal-cc') {
      return createSignCanvasTex(
        '#1b4a33',
        '#e87d4b',
        'TERMINAL CONDONGCATUR',
        'JL. ANGGAJAYA I · TRANS JOGJA & ANGKOT'
      );
    }
    if (hub.id === 'kentungan') {
      return createSignCanvasTex(
        '#145a3a',
        '#f5f0e6',
        'SIMPANG KENTUNGAN · JL. KALIURANG',
        '▼ SELATAN: KAMPUS UGM & TUGU  |  TIMUR: CONDONGCATUR ▶'
      );
    }
    if (hub.id === 'balairung-ugm') {
      return createSignCanvasTex(
        '#183754',
        '#e0b34c',
        'UNIVERSITAS GADJAH MADA',
        'BALAIRUNG · GEDUNG PUSAT · BOULEVARD UGM'
      );
    }
    if (hub.id === 'malioboro-heart') {
      return createSignCanvasTex(
        '#185437',
        '#f5f0e6',
        'JL. MALIOBORO · YOGYAKARTA',
        'ANDONG · PASAR BATIK · ANGKRINGAN KOPI JOSS'
      );
    }
    return null;
  }, [hub.id]);

  // Register hub-specific interactive locations while mounted
  useEffect(() => {
    const cleanups: Array<() => void> = [];
    if (hub.id === 'terminal-cc') {
      cleanups.push(
        interactableRegistry.register({
          id: 'hub-terminal-cc',
          title: 'Terminal Condongcatur (TransJogja)',
          getVerb: () => 'Info Terminal',
          position: [hub.x, 1.0, hub.z + 10],
          radius: 5.0,
          onInteract: () =>
            useGameStore
              .getState()
              .showFeedback(
                'Terminal Condongcatur',
                'Terminal utama utara Sleman di Jl. Anggajaya I (250m utara Simpang Empat Condongcatur).'
              ),
        })
      );
    } else if (hub.id === 'pakuwon-mall') {
      cleanups.push(
        interactableRegistry.register({
          id: 'hub-pakuwon-mall',
          title: 'Lobi Pakuwon Mall Yogyakarta',
          getVerb: () => 'Belanja / ATM',
          position: [hub.x, 1.0, hub.z + 20],
          radius: 6.0,
          onInteract: () => useLifeStore.getState().openModal('minimarket'),
        })
      );
    } else if (hub.id === 'kentungan') {
      cleanups.push(
        interactableRegistry.register({
          id: 'hub-spbu-kentungan',
          title: 'SPBU Kentungan (Jl. Kaliurang)',
          getVerb: () => 'Isi Bensin',
          position: [hub.x + 26, 1.0, hub.z - 12],
          radius: 5.0,
          onInteract: () => useLifeStore.getState().openModal('spbu'),
        })
      );
    } else if (hub.id === 'balairung-ugm') {
      cleanups.push(
        interactableRegistry.register({
          id: 'hub-balairung-ugm',
          title: 'Balairung & Boulevard Kampus UGM',
          getVerb: () => 'Info Kampus',
          position: [hub.x - 26, 1.0, hub.z],
          radius: 6.0,
          onInteract: () =>
            useGameStore
              .getState()
              .showFeedback(
                'Universitas Gadjah Mada (Balairung)',
                'Kawasan kampus utama UGM di sisi barat Jl. Kaliurang. 660 m ke selatan dari sini langsung sampai Bundaran UGM.'
              ),
        })
      );
    } else if (hub.id === 'bundaran-ugm') {
      cleanups.push(
        interactableRegistry.register({
          id: 'hub-kopi-ugm',
          title: 'Fore Coffee Bundaran UGM',
          getVerb: () => 'Pesan Kopi',
          position: [hub.x + 28, 1.0, hub.z - 14],
          radius: 4.5,
          onInteract: () => useLifeStore.getState().openModal('coffee'),
        })
      );
    } else if (hub.id === 'tugu-jogja') {
      cleanups.push(
        interactableRegistry.register({
          id: 'hub-tugu-jogja',
          title: 'Monumen Tugu Pal Putih Yogyakarta',
          getVerb: () => 'Nikmati Suasana',
          position: [hub.x, 1.0, hub.z + 9],
          radius: 7.0,
          onInteract: () => {
            useLifeStore.setState((s) => ({ mood: Math.min(100, s.mood + 12) }));
            useGameStore
              .getState()
              .showFeedback(
                'Tugu Pal Putih Yogyakarta (+12 Mood)',
                'Jantung poros filosofis Yogyakarta. Selatan masuk Jl. P. Mangkubumi & Malioboro, Timur ke Jl. Jend. Sudirman, Utara ke UGM & Merapi.'
              );
          },
        })
      );
    } else if (hub.id === 'malioboro-heart') {
      cleanups.push(
        interactableRegistry.register({
          id: 'hub-malioboro-angkringan',
          title: 'Lesehan & Kopi Joss Malioboro',
          getVerb: () => 'Makan & Ngopi',
          position: [hub.x + 12, 1.0, hub.z],
          radius: 4.5,
          onInteract: () => useLifeStore.getState().openModal('warung'),
        })
      );
    }
    return () => cleanups.forEach((fn) => fn());
  }, [hub]);

  if (hub.id === 'terminal-cc') {
    return (
      <group position={[hub.x, 0, hub.z]}>
        <mesh position={[0, 0.015, -6]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[62, 46]} />
          <meshPhysicalMaterial
            map={textures.paveColor}
            normalMap={textures.paveNormal}
            color={pavementTint}
            roughness={pavementRoughness}
            clearcoat={wetness * 0.55}
          />
        </mesh>
        <RigidBody type="fixed" colliders={false}>
          <CuboidCollider args={[5.8, 3.6, 5.8]} position={[0, 3.6, -16]} />
          <CuboidCollider args={[1.6, 1.7, 6.2]} position={[-12, 1.7, -4]} />
          <CuboidCollider args={[1.6, 1.7, 6.2]} position={[12, 1.7, -4]} />
        </RigidBody>
        <AssetModel label="Kanopi Terminal CC" url={ASSET_PATHS.joglo} position={[0, 0, -16]} cullTier="building" fallback={null} />
        <AssetModel label="Bus TransJogja 1" url={ASSET_PATHS.cityBus} position={[-12, 0, -4]} rotation={[0, Math.PI, 0]} cullTier="medium" fallback={null} />
        <AssetModel label="Bus TransJogja 2" url={ASSET_PATHS.cityBus} position={[12, 0, -4]} rotation={[0, Math.PI, 0]} cullTier="medium" fallback={null} />
        <AssetModel label="Angkot Terminal" url={ASSET_PATHS.angkot} position={[-20, 0, 6]} rotation={[0, Math.PI / 2, 0]} cullTier="medium" fallback={null} />
        <AssetModel label="Kopi Tuku Terminal" url={ASSET_PATHS.kopiTuku} position={[22, 0, 12]} rotation={[0, -Math.PI / 2, 0]} cullTier="medium" fallback={null} />
        <AssetModel label="Pecel Lele Terminal" url={ASSET_PATHS.pecelLeleTent} position={[-20, 0, 16]} rotation={[0, Math.PI / 2, 0]} cullTier="medium" fallback={null} />
        {signTex && (
          <mesh position={[0, 5.2, -9.2]}>
            <planeGeometry args={[10.5, 2.5]} />
            <meshStandardMaterial map={signTex} roughness={0.5} />
          </mesh>
        )}
      </group>
    );
  }

  if (hub.id === 'pakuwon-mall') {
    return (
      <group position={[hub.x, 0, hub.z]}>
        {/* Paved drop-off plaza on the South side of Ringroad Utara (exact OSM side!) */}
        <mesh position={[0, 0.015, 64]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[112, 118]} />
          <meshPhysicalMaterial
            map={textures.paveColor}
            normalMap={textures.paveNormal}
            color={pavementTint}
            roughness={pavementRoughness}
            clearcoat={wetness * 0.55}
          />
        </mesh>
        <RigidBody type="fixed" colliders={false}>
          <CuboidCollider args={[36, 10, 42]} position={[0, 10, 74]} />
        </RigidBody>
        {/* Real detailed Indonesian shopping mall GLB replacing primitive boxes! */}
        <AssetModel
          label="Pakuwon Mall Yogyakarta"
          url={ASSET_PATHS.pakuwonMall}
          position={[0, 0, 74]}
          rotation={[0, Math.PI, 0]}
          scale={0.16}
          cullTier="building"
          cullPadding={58}
          fallback={null}
        />
        <AssetModel
          label="Bus Halte Pakuwon"
          url={ASSET_PATHS.cityBus}
          position={[-24, 0, 22]}
          rotation={[0, Math.PI / 2, 0]}
          cullTier="medium"
          fallback={null}
        />
        <AssetModel
          label="Fore Coffee Pakuwon"
          url={ASSET_PATHS.foreCoffee}
          position={[44, 0, 26]}
          rotation={[0, Math.PI, 0]}
          cullTier="medium"
          fallback={null}
        />
        <Suspense fallback={null}>
          <HubVisitorNpc
            url={ASSET_PATHS.npcShopkeeper}
            origin={[-6, 0.05, 22]}
            axis="x"
            span={9}
            speed={0.24}
            phase={0.5}
          />
        </Suspense>
      </group>
    );
  }

  if (hub.id === 'kentungan') {
    return (
      <group position={[hub.x, 0, hub.z]}>
        <mesh position={[0, 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[20, 20]} />
          <meshPhysicalMaterial
            map={intersectionMap}
            color={asphaltTint}
            roughness={asphaltRoughness}
            clearcoat={wetness * 0.9}
          />
        </mesh>
        {signTex && (
          <group position={[14, 0, 0]}>
            <mesh position={[0, 3.2, -9.6]}>
              <cylinderGeometry args={[0.14, 0.16, 6.4, 8]} />
              <meshStandardMaterial color="#585d63" metalness={0.6} roughness={0.4} />
            </mesh>
            <mesh position={[0, 3.2, 9.6]}>
              <cylinderGeometry args={[0.14, 0.16, 6.4, 8]} />
              <meshStandardMaterial color="#585d63" metalness={0.6} roughness={0.4} />
            </mesh>
            <mesh position={[0, 6.2, 0]}>
              <boxGeometry args={[0.25, 0.25, 19.6]} />
              <meshStandardMaterial color="#585d63" metalness={0.6} roughness={0.4} />
            </mesh>
            <mesh position={[0.18, 5.7, 0]} rotation={[0, Math.PI / 2, 0]}>
              <planeGeometry args={[7.8, 1.9]} />
              <meshStandardMaterial map={signTex} roughness={0.45} />
            </mesh>
          </group>
        )}
        <AssetModel label="Lampu Lalu Lintas Kentungan 1" url={ASSET_PATHS.trafficLight} position={[-11, 0, -11]} rotation={[0, Math.PI, 0]} cullTier="medium" fallback={null} />
        <AssetModel label="Lampu Lalu Lintas Kentungan 2" url={ASSET_PATHS.trafficLight} position={[11, 0, 11]} cullTier="medium" fallback={null} />
        <AssetModel label="SPBU Kentungan" url={ASSET_PATHS.fuelStation} position={[28, 0, -22]} cullTier="building" fallback={null} />
        <AssetModel label="Fore Coffee Kentungan" url={ASSET_PATHS.foreCoffee} position={[-24, 0, 22]} rotation={[0, Math.PI / 2, 0]} cullTier="medium" fallback={null} />
      </group>
    );
  }

  if (hub.id === 'balairung-ugm') {
    return (
      <group position={[hub.x, 0, hub.z]}>
        {/* Wide stone-paved Boulevard UGM courtyard */}
        <mesh position={[-44, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[92, 74]} />
          <meshPhysicalMaterial
            map={textures.paveColor}
            normalMap={textures.paveNormal}
            color={pavementTint}
            roughness={pavementRoughness}
            clearcoat={wetness * 0.5}
          />
        </mesh>
        <RigidBody type="fixed" colliders={false}>
          <CuboidCollider args={[28, 9, 32]} position={[-62, 9, 0]} />
        </RigidBody>
        {/* Real Colonial-Javanese heritage architecture GLB for Balairung / Gedung Pusat UGM */}
        <AssetModel
          label="Balairung Kampus UGM"
          url={ASSET_PATHS.balairungUgm}
          position={[-62, 0, 0]}
          rotation={[0, Math.PI / 2, 0]}
          scale={0.72}
          cullTier="building"
          cullPadding={52}
          fallback={null}
        />
        {signTex && (
          <group position={[-20, 0, 0]}>
            <mesh position={[0, 1.5, 0]} castShadow>
              <boxGeometry args={[0.6, 3.0, 9.6]} />
              <meshStandardMaterial
                map={textures.tuguColor}
                normalMap={textures.tuguNormal}
                color="#e8e2d7"
                roughness={0.75}
              />
            </mesh>
            <mesh position={[0.34, 1.7, 0]} rotation={[0, Math.PI / 2, 0]}>
              <planeGeometry args={[8.8, 2.1]} />
              <meshStandardMaterial map={signTex} roughness={0.45} />
            </mesh>
          </group>
        )}
        {[-24, 24].map((zOff) => (
          <AssetModel
            key={zOff}
            label="Pohon Trembesi UGM"
            url={ASSET_PATHS.rainTree}
            position={[-24, 0, zOff]}
            cullTier="medium"
            fallback={null}
          />
        ))}
        <AssetModel label="Kopi Tuku UGM" url={ASSET_PATHS.kopiTuku} position={[18, 0, -14]} rotation={[0, -Math.PI / 2, 0]} cullTier="medium" fallback={null} />
        <Suspense fallback={null}>
          <HubVisitorNpc
            url={ASSET_PATHS.npcWorker}
            origin={[-14, 0.05, -8]}
            axis="z"
            span={10}
            speed={0.22}
            phase={1.1}
          />
          {quality !== 'low' && (
            <HubVisitorNpc
              url={ASSET_PATHS.npcShopkeeper}
              origin={[-24, 0.05, 8]}
              axis="z"
              span={8}
              speed={0.26}
              phase={2.8}
            />
          )}
        </Suspense>
      </group>
    );
  }

  if (hub.id === 'bundaran-ugm') {
    return (
      <group position={[hub.x, 0, hub.z]}>
        {/* Outer paved stone apron around Bundaran UGM */}
        <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <circleGeometry args={[24.5, 42]} />
          <meshPhysicalMaterial
            map={textures.paveColor}
            normalMap={textures.paveNormal}
            color={pavementTint}
            roughness={pavementRoughness}
            clearcoat={wetness * 0.5}
          />
        </mesh>
        {/* Wide 1:1 textured circular asphalt roundabout (r = 22m) */}
        <mesh position={[0, 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <circleGeometry args={[22, 42]} />
          <meshPhysicalMaterial
            map={textures.wornColor}
            normalMap={textures.wornNormal}
            color={isWet ? '#3d4146' : '#525558'}
            roughness={asphaltRoughness}
            clearcoat={wetness * 0.88}
          />
        </mesh>
        <RigidBody type="fixed" colliders={false}>
          <CylinderCollider args={[1.2, 8.6]} position={[0, 1.2, 0]} />
        </RigidBody>
        {/* Central stone-textured PBR Bundaran UGM garden & monument */}
        <mesh position={[0, 0.25, 0]} receiveShadow castShadow>
          <cylinderGeometry args={[8.6, 9.0, 0.5, 32]} />
          <meshStandardMaterial
            map={textures.tuguColor}
            normalMap={textures.tuguNormal}
            color="#e5dfd5"
            roughness={0.75}
          />
        </mesh>
        <mesh position={[0, 0.52, 0]}>
          <cylinderGeometry args={[8.0, 8.0, 0.08, 32]} />
          <meshStandardMaterial color="#366635" roughness={0.9} />
        </mesh>
        <mesh position={[0, 1.15, 0]} castShadow>
          <cylinderGeometry args={[3.4, 3.8, 1.2, 24]} />
          <meshStandardMaterial
            map={textures.tuguColor}
            normalMap={textures.tuguNormal}
            color="#d8d1c5"
            roughness={0.72}
          />
        </mesh>
        <mesh position={[0, 1.72, 0]}>
          <cylinderGeometry args={[3.0, 3.0, 0.14, 24]} />
          <meshStandardMaterial color="#468bb0" roughness={0.14} metalness={0.3} />
        </mesh>
        <AssetModel label="Fore Coffee UGM" url={ASSET_PATHS.foreCoffee} position={[28, 0, -16]} rotation={[0, -Math.PI / 2, 0]} cullTier="medium" fallback={null} />
        <AssetModel label="Pecel Lele UGM" url={ASSET_PATHS.pecelLeleTent} position={[-26, 0, 18]} rotation={[0, Math.PI / 2, 0]} cullTier="medium" fallback={null} />
        <AssetModel label="Trembesi Bundaran UGM" url={ASSET_PATHS.rainTree} position={[-26, 0, -20]} cullTier="medium" fallback={null} />
      </group>
    );
  }

  if (hub.id === 'colombo-gejayan') {
    return (
      <group position={[hub.x, 0, hub.z]}>
        <mesh position={[0, 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[16, 16]} />
          <meshPhysicalMaterial
            map={intersectionMap}
            color={asphaltTint}
            roughness={asphaltRoughness}
            clearcoat={wetness * 0.9}
          />
        </mesh>
        <AssetModel label="Pecel Lele Gejayan" url={ASSET_PATHS.pecelLeleTent} position={[-15, 0, -14]} rotation={[0, Math.PI / 2, 0]} cullTier="medium" fallback={null} />
        <AssetModel label="Minimarket Gejayan" url={ASSET_PATHS.minimarket} position={[18, 0, -16]} rotation={[0, -Math.PI / 2, 0]} cullTier="building" fallback={null} />
        <AssetModel label="Kopi Tuku Gejayan" url={ASSET_PATHS.kopiTuku} position={[-16, 0, 16]} rotation={[0, Math.PI / 2, 0]} cullTier="medium" fallback={null} />
      </group>
    );
  }

  if (hub.id === 'tugu-jogja') {
    return (
      <group position={[hub.x, 0, hub.z]}>
        {/* Outer heritage stone pedestrian apron surrounding Simpang Empat Tugu */}
        <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <circleGeometry args={[24.5, 44]} />
          <meshPhysicalMaterial
            map={textures.malioboroColor}
            normalMap={textures.malioboroNormal}
            color={isWet ? '#9b7b6a' : '#cfa890'}
            roughness={pavementRoughness}
            clearcoat={wetness * 0.5}
          />
        </mesh>
        {/* Wide 1:1 Simpang Tugu Pal Putih textured asphalt plaza */}
        <mesh position={[0, 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <circleGeometry args={[21, 44]} />
          <meshPhysicalMaterial
            map={textures.wornColor}
            normalMap={textures.wornNormal}
            color={isWet ? '#3d4146' : '#525558'}
            roughness={asphaltRoughness}
            clearcoat={wetness * 0.88}
          />
        </mesh>
        <RigidBody type="fixed" colliders={false}>
          <CylinderCollider args={[3.5, 4.6]} position={[0, 3.5, 0]} />
        </RigidBody>
        {/* High-detail CC0 PBR Monumen Tugu Yogyakarta */}
        <TuguMonumentMesh
          position={[0, 0, 0]}
          textures={textures}
          wetness={wetness}
          lit={lampsLit}
          enableLights={quality !== 'low'}
        />
        {/* 4 Heritage colonial Jogja street lamps at Tugu corners */}
        {[
          [-16, 0, -16],
          [16, 0, -16],
          [-16, 0, 16],
          [16, 0, 16],
        ].map((pos, i) => (
          <HeritageJogjaLamp key={i} position={pos as [number, number, number]} lit={lampsLit} />
        ))}
        <AssetModel label="Angkringan Tugu" url={ASSET_PATHS.pecelLeleTent} position={[22, 0, 18]} rotation={[0, -Math.PI / 2, 0]} cullTier="medium" fallback={null} />
        <AssetModel label="Becak Tugu" url={ASSET_PATHS.becak} position={[-18, 0, 14]} rotation={[0, Math.PI / 2, 0]} cullTier="prop" fallback={null} />
        <AssetModel label="Andong Tugu" url={ASSET_PATHS.delman} position={[18, 0, -14]} rotation={[0, -Math.PI / 2, 0]} cullTier="medium" fallback={null} />
        <AssetModel label="Ruko Heritage Tugu 1" url={ASSET_PATHS.shophouse} position={[-26, 0, -24]} rotation={[0, Math.PI / 4, 0]} cullTier="building" fallback={null} />
        <AssetModel label="Ruko Heritage Tugu 2" url={ASSET_PATHS.shophouse} position={[26, 0, -24]} rotation={[0, -Math.PI / 4, 0]} cullTier="building" fallback={null} />
        <AssetModel label="Ruko Heritage Tugu 3" url={ASSET_PATHS.shophouse} position={[-26, 0, 24]} rotation={[0, (3 * Math.PI) / 4, 0]} cullTier="building" fallback={null} />
        <AssetModel label="Ruko Heritage Tugu 4" url={ASSET_PATHS.shophouse} position={[26, 0, 24]} rotation={[0, (-3 * Math.PI) / 4, 0]} cullTier="building" fallback={null} />
        <Suspense fallback={null}>
          <HubVisitorNpc
            url={ASSET_PATHS.npcShopkeeper}
            origin={[-16, 0.05, -6]}
            axis="z"
            span={7}
            speed={0.2}
            phase={0.2}
          />
        </Suspense>
      </group>
    );
  }

  // Malioboro heart landmark hub
  return (
    <group position={[hub.x, 0, hub.z]}>
      {signTex && (
        <group position={[0, 0, -28]}>
          {[-6.2, 6.2].map((px) => (
            <mesh key={px} position={[px, 2.6, 0]} castShadow>
              <boxGeometry args={[0.55, 5.2, 0.55]} />
              <meshStandardMaterial color="#185437" roughness={0.6} />
            </mesh>
          ))}
          <mesh position={[0, 5.1, 0]} castShadow>
            <boxGeometry args={[13.2, 1.2, 0.45]} />
            <meshStandardMaterial color="#185437" roughness={0.6} />
          </mesh>
          <mesh position={[0, 5.1, -0.25]} rotation={[0, Math.PI, 0]}>
            <planeGeometry args={[9.6, 1.0]} />
            <meshStandardMaterial map={signTex} roughness={0.45} />
          </mesh>
          <mesh position={[0, 5.1, 0.25]}>
            <planeGeometry args={[9.6, 1.0]} />
            <meshStandardMaterial map={signTex} roughness={0.45} />
          </mesh>
        </group>
      )}
      {/* Authentic Malioboro Andong (Delman), Becak, & Lesehan Kopi Joss */}
      <AssetModel label="Andong Malioboro 1" url={ASSET_PATHS.delman} position={[7.4, 0, -10]} rotation={[0, Math.PI, 0]} cullTier="medium" fallback={null} />
      <AssetModel label="Andong Malioboro 2" url={ASSET_PATHS.delman} position={[-7.4, 0, 14]} cullTier="medium" fallback={null} />
      <AssetModel label="Becak Malioboro" url={ASSET_PATHS.becak} position={[7.6, 0, 18]} rotation={[0, Math.PI, 0]} cullTier="prop" fallback={null} />
      <AssetModel label="Lesehan Kopi Joss" url={ASSET_PATHS.pecelLeleTent} position={[13.5, 0, 0]} rotation={[0, -Math.PI / 2, 0]} cullTier="medium" fallback={null} />
      <AssetModel label="Warung Batik Malioboro" url={ASSET_PATHS.warung} position={[-13.5, 0, -6]} rotation={[0, Math.PI / 2, 0]} cullTier="medium" fallback={null} />
      <Suspense fallback={null}>
        <HubVisitorNpc
          url={ASSET_PATHS.npcShopkeeper}
          origin={[8.2, 0.1, 2]}
          axis="z"
          span={14}
          speed={0.2}
          phase={0.4}
        />
        {quality !== 'low' && (
          <HubVisitorNpc
            url={ASSET_PATHS.npcWorker}
            origin={[-8.2, 0.1, -4]}
            axis="z"
            span={14}
            speed={0.24}
            phase={2.2}
          />
        )}
      </Suspense>
    </group>
  );
}

export function JogjaWorldStreamer({
  weather,
  quality,
}: {
  weather: WeatherMode;
  quality: GraphicsQuality;
}) {
  const materials = useWorldMaterials(weather);
  const isEveningOrNight = useLifeStore((s) => {
    const h = s.timeMinutes / 60;
    return h >= 17.5 || h < 6.0;
  });
  const lampsLit = weather !== 'clear' || isEveningOrNight;

  const [streamState, setStreamState] = useState<{
    showHome: boolean;
    roadIds: string[];
    hubIds: string[];
  }>({
    showHome: true,
    roadIds: ['anggajaya-0', 'rr-east-0', 'rr-west-0', 'gejayan-0'],
    hubIds: [],
  });

  // Spatial chunk streaming loop (4 Hz): truly mounts ONLY nearby chunks & unmounts far districts to save RAM/GPU!
  useEffect(() => {
    const computeActive = () => {
      const px = runtimeSim.playerPosition.x;
      const pz = runtimeSim.playerPosition.z;
      const radius = getStreamMountRadius(quality);

      const dxHome = Math.max(0, Math.abs(px - 0) - 64);
      const dzHome = Math.max(0, Math.abs(pz - 0) - 64);
      const showHome = dxHome * dxHome + dzHome * dzHome <= (radius + 20) * (radius + 20);

      const roadIds: string[] = [];
      for (let i = 0; i < JOGJA_ROAD_CHUNKS.length; i++) {
        const c = JOGJA_ROAD_CHUNKS[i];
        const hx = c.axis === 'x' ? c.length / 2 : c.width / 2 + 24;
        const hz = c.axis === 'z' ? c.length / 2 : c.width / 2 + 24;
        const dx = Math.max(0, Math.abs(px - c.centerX) - hx);
        const dz = Math.max(0, Math.abs(pz - c.centerZ) - hz);
        if (dx * dx + dz * dz <= radius * radius) {
          roadIds.push(c.id);
        }
      }

      const hubIds: string[] = [];
      const hubRadius = radius + 65;
      const jobs = useJobStore.getState();
      for (let i = 0; i < JOGJA_HUBS.length; i++) {
        const h = JOGJA_HUBS[i];
        const dx = px - h.x;
        const dz = pz - h.z;
        const distSq = dx * dx + dz * dz;
        if (distSq <= hubRadius * hubRadius) {
          hubIds.push(h.id);
        }
        // Landmark discovery triggers for Bab 3 & Bab 4 when player reaches the landmark (<= 85m)
        if (distSq <= 85 * 85) {
          if ((h.id === 'balairung-ugm' || h.id === 'bundaran-ugm') && !jobs.chapter3.visitedUgm) {
            jobs.markChapter3Flag('visitedUgm');
            soundEngine.playSuccessChime(useGameStore.getState().audioEnabled);
            useGameStore.getState().showFeedback('Lokasi Ditemukan: Kampus UGM', 'Target Bab 3 tercapai: Kunjungi Kampus & Bundaran UGM.');
          } else if (h.id === 'tugu-jogja' && !jobs.chapter3.visitedTugu) {
            jobs.markChapter3Flag('visitedTugu');
            soundEngine.playSuccessChime(useGameStore.getState().audioEnabled);
            useGameStore.getState().showFeedback('Lokasi Ditemukan: Tugu Yogyakarta', 'Target Bab 3 tercapai: Kunjungi Monumen Tugu Pal Putih.');
          } else if (h.id === 'malioboro-heart' && !jobs.chapter4.visitedMalioboro) {
            jobs.markChapter4Flag('visitedMalioboro');
            soundEngine.playSuccessChime(useGameStore.getState().audioEnabled);
            useGameStore.getState().showFeedback('Lokasi Ditemukan: Jl. Malioboro', 'Target Bab 4 tercapai: Jelajahi Koridor Malioboro.');
          } else if (h.id === 'pakuwon-mall' && !jobs.chapter4.visitedPakuwon) {
            jobs.markChapter4Flag('visitedPakuwon');
            soundEngine.playSuccessChime(useGameStore.getState().audioEnabled);
            useGameStore.getState().showFeedback('Lokasi Ditemukan: Pakuwon Mall', 'Target Bab 4 tercapai: Kunjungi Pakuwon Mall Ringroad Timur.');
          }
        }
      }

      setStreamState((prev) => {
        if (
          prev.showHome === showHome &&
          prev.roadIds.length === roadIds.length &&
          prev.hubIds.length === hubIds.length &&
          prev.roadIds.every((id, k) => id === roadIds[k]) &&
          prev.hubIds.every((id, k) => id === hubIds[k])
        ) {
          return prev;
        }
        return { showHome, roadIds, hubIds };
      });
    };

    computeActive();
    const id = window.setInterval(computeActive, 250);
    return () => window.clearInterval(id);
  }, [quality]);

  const activeRoadChunks = useMemo(
    () => JOGJA_ROAD_CHUNKS.filter((c) => streamState.roadIds.includes(c.id)),
    [streamState.roadIds]
  );

  const activeHubs = useMemo(
    () => JOGJA_HUBS.filter((h) => streamState.hubIds.includes(h.id)),
    [streamState.hubIds]
  );

  return (
    <group>
      <HorizonGround textures={materials.textures} wetness={materials.wetness} />

      {/* Majestic Gunung Merapi silhouette on the far northern horizon (-Z) on Medium/High */}
      {quality !== 'low' && (
        <Suspense fallback={null}>
          <AssetModel
            label="Gunung Merapi"
            url={ASSET_PATHS.merapiVolcano}
            position={[-650, -4, -1850]}
            scale={[0.42, 0.36, 0.42]}
            castShadow={false}
            receiveShadow={false}
            cullTier="always"
            fallback={null}
          />
        </Suspense>
      )}

      {/* Home Condongcatur Block (unmounts completely when player rides far into UGM / Tugu / Malioboro) */}
      {streamState.showHome && (
        <Suspense fallback={null}>
          <CondongcaturDistrict weather={weather} quality={quality} />
        </Suspense>
      )}

      {/* Streamed 1:1 Yogyakarta Road Corridor Chunks */}
      {activeRoadChunks.map((chunk) => (
        <RoadCorridorChunk
          key={chunk.id}
          chunk={chunk}
          materials={materials}
          quality={quality}
          lampsLit={lampsLit}
        />
      ))}

      {/* Streamed 1:1 Yogyakarta Iconic Landmarks (Terminal CC, Pakuwon Mall, Kentungan, Balairung UGM, Bundaran UGM, Tugu, Malioboro) */}
      {activeHubs.map((hub) => (
        <LandmarkHubChunk
          key={hub.id}
          hub={hub}
          materials={materials}
          quality={quality}
          lampsLit={lampsLit}
        />
      ))}
    </group>
  );
}
