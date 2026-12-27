import { useEffect, useMemo } from 'react';
import { CuboidCollider, RigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import { ASSET_PATHS, WORLD_CONFIG } from '../../core/config';
import { GraphicsQuality, useGameStore, WeatherMode } from '../../core/gameStore';
import { interactableRegistry } from '../../interaction/interactables';
import { useLifeStore } from '../../life/lifeStore';
import { AssetModel } from '../AssetModel';
import { useWorldMaterials } from '../useWorldMaterials';

function useNoticeSignTexture() {
  return useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#f2eadc';
      ctx.fillRect(0, 0, 512, 256);

      ctx.fillStyle = '#234733';
      ctx.fillRect(0, 0, 512, 68);

      ctx.fillStyle = '#f5f0e6';
      ctx.font = 'bold 26px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('DISTRIK CONDONGCATUR', 256, 44);

      ctx.fillStyle = '#1b1917';
      ctx.font = 'bold 21px sans-serif';
      ctx.fillText('Sleman, D.I. Yogyakarta', 256, 108);

      ctx.fillStyle = '#423d37';
      ctx.font = '17px sans-serif';
      ctx.fillText('Barat: Pakuwon & SPBU Ringroad  |  Timur: Maguwoharjo', 256, 150);
      ctx.fillText('Utara: Jl. Anggajaya & Terminal CC  |  Selatan: Jl. Affandi', 256, 182);

      ctx.fillStyle = '#a64b2a';
      ctx.font = 'bold 17px sans-serif';
      ctx.fillText('Tekan F di dekat motor untuk berkendara', 256, 224);
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }, []);
}

function useRingroadGantryTexture() {
  return useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 192;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#145a3a';
      ctx.fillRect(0, 0, 512, 192);
      ctx.strokeStyle = '#f5f0e6';
      ctx.lineWidth = 6;
      ctx.strokeRect(8, 8, 496, 176);

      ctx.fillStyle = '#f5f0e6';
      ctx.font = 'bold 21px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('SIMPANG EMPAT CONDONGCATUR', 256, 44);

      ctx.fillStyle = '#e5f2ea';
      ctx.font = 'bold 19px sans-serif';
      ctx.fillText('▲ UTARA: JL. ANGGAJAYA · TERMINAL CC', 256, 86);
      ctx.fillText('TIMUR: MAGUWOHARJO · BANDARA ▶', 256, 122);
      ctx.fillText('◀ BARAT: PAKUWON · JOMBOR   |   ▼ GEJAYAN', 256, 158);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, []);
}

function RingroadGantrySign() {
  const tex = useRingroadGantryTexture();
  return (
    <group position={[11.2, 0, 7.2]}>
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[0.26, 3.0, 0.26]} position={[0, 3.0, -5.3]} />
        <CuboidCollider args={[0.26, 3.0, 0.26]} position={[0, 3.0, 5.3]} />
      </RigidBody>
      {[-5.3, 5.3].map((zOff) => (
        <mesh key={zOff} position={[0, 3.0, zOff]} castShadow>
          <cylinderGeometry args={[0.14, 0.16, 6.0, 8]} />
          <meshStandardMaterial color="#585d63" metalness={0.6} roughness={0.4} />
        </mesh>
      ))}
      {/* Overhead truss beam spanning Jl. Padjajaran (Ringroad Utara) */}
      <mesh position={[0, 5.75, 0]} castShadow>
        <boxGeometry args={[0.24, 0.24, 10.9]} />
        <meshStandardMaterial color="#585d63" metalness={0.6} roughness={0.4} />
      </mesh>
      {/* Green Indonesian highway direction board facing both East & West traffic */}
      <mesh position={[0, 5.45, 0]} castShadow>
        <boxGeometry args={[0.16, 1.55, 5.4]} />
        <meshStandardMaterial color="#145a3a" roughness={0.5} />
      </mesh>
      <mesh position={[-0.09, 5.45, 0]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[5.15, 1.4]} />
        <meshStandardMaterial map={tex} roughness={0.45} />
      </mesh>
      <mesh position={[0.09, 5.45, 0]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[5.15, 1.4]} />
        <meshStandardMaterial map={tex} roughness={0.45} />
      </mesh>
    </group>
  );
}

function NoticeBoard() {
  const signTex = useNoticeSignTexture();
  return (
    <group position={[-2.2, 0, 1.3]} rotation={[0, 0.2, 0]}>
      <mesh position={[-0.55, 0.72, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.09, 1.44, 0.09]} />
        <meshStandardMaterial color="#5c422c" roughness={0.85} />
      </mesh>
      <mesh position={[0.55, 0.72, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.09, 1.44, 0.09]} />
        <meshStandardMaterial color="#5c422c" roughness={0.85} />
      </mesh>
      <mesh position={[0, 1.25, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.42, 0.8, 0.08]} />
        <meshStandardMaterial color="#234733" roughness={0.65} />
      </mesh>
      <mesh position={[0, 1.25, 0.045]}>
        <planeGeometry args={[1.26, 0.64]} />
        <meshStandardMaterial map={signTex} roughness={0.8} />
      </mesh>
      <mesh position={[0, 1.73, 0]} rotation={[0.14, 0, 0]} castShadow>
        <boxGeometry args={[1.58, 0.08, 0.42]} />
        <meshStandardMaterial color="#a64b2a" roughness={0.8} />
      </mesh>
    </group>
  );
}

function StreetLamp({
  position,
  lit,
  enablePointLight,
}: {
  position: [number, number, number];
  lit: boolean;
  enablePointLight: boolean;
}) {
  return (
    <group position={position}>
      <mesh position={[0, 2.7, 0]} castShadow>
        <cylinderGeometry args={[0.06, 0.09, 5.4, 8]} />
        <meshStandardMaterial color="#404347" metalness={0.55} roughness={0.45} />
      </mesh>
      <mesh position={[0, 5.3, 0.55]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.035, 0.04, 1.15, 6]} />
        <meshStandardMaterial color="#404347" metalness={0.55} roughness={0.45} />
      </mesh>
      <mesh position={[0, 5.2, 1.12]}>
        <boxGeometry args={[0.24, 0.09, 0.34]} />
        <meshStandardMaterial
          color={lit ? '#ffdf9e' : '#7a7a78'}
          emissive={lit ? '#ffbd59' : '#000000'}
          emissiveIntensity={lit ? 3.2 : 0}
          roughness={0.3}
        />
      </mesh>
      {lit && enablePointLight && (
        <pointLight
          position={[0, 4.9, 1.12]}
          color="#ffc56e"
          intensity={14}
          distance={16}
          decay={2}
        />
      )}
    </group>
  );
}

interface CondongcaturDistrictProps {
  weather: WeatherMode;
  quality: GraphicsQuality;
}

export function CondongcaturDistrict({ weather, quality }: CondongcaturDistrictProps) {
  const { wetness, textures, asphaltMaps, intersectionMap } = useWorldMaterials(weather);
  const isWet = wetness > 0.1;

  // Wet porous surfaces darken physically and develop a thin reflective clearcoat water film.
  const asphaltTint = isWet ? '#9da4ab' : '#e6e4de';
  const asphaltRoughness = 0.88 - wetness * 0.66;
  const pavementTint = isWet ? '#a8a59e' : '#eae6dc';
  const pavementRoughness = 0.9 - wetness * 0.56;
  const grassTint = isWet ? '#88997e' : '#b7c4a5';

  const isEveningOrNight = useLifeStore((s) => {
    const h = s.timeMinutes / 60;
    return h >= 17.5 || h < 6.0;
  });
  const lampsLit = weather !== 'clear' || isEveningOrNight;
  const usePointLights = quality !== 'low';

  useEffect(() => {
    const openShop = (id: 'warung' | 'coffee' | 'bakso' | 'minimarket' | 'spbu' | 'bengkel' | 'kos') => {
      useLifeStore.getState().openModal(id);
    };

    const cleanups = [
      interactableRegistry.register({
        id: 'notice-board',
        title: 'Papan Distrik Condongcatur',
        getVerb: () => 'Baca',
        position: [-2.2, 1.0, 1.3],
        radius: 2.7,
        onInteract: () => {
          useGameStore
            .getState()
            .showFeedback(
              'Distrik Condongcatur (Milestone 1 sampai 4)',
              'Kamu bisa makan di Warung/Kopi/Bakso, isi bensin RX-King di SPBU, tarik tunai di Minimarket, sewa & tidur di Kos, serta simpan progres (Tab).'
            );
        },
      }),
      interactableRegistry.register({
        id: 'warung-counter',
        title: 'Warung Bu Sari',
        getVerb: () => 'Beli Makan',
        position: [-4.5, 1.0, -2.0],
        radius: 2.9,
        onInteract: () => openShop('warung'),
      }),
      interactableRegistry.register({
        id: 'warung-chair',
        title: 'Kursi Plastik Warung',
        getVerb: () => (useGameStore.getState().seatedTarget?.id === 'warung-chair' ? 'Berdiri' : 'Duduk'),
        position: [0.3, 0.5, -1.45],
        radius: 2.3,
        onInteract: () => {
          const store = useGameStore.getState();
          store.setSeatedTarget({
            id: 'warung-chair',
            seatPosition: [0.3, 0.02, -1.42],
            facingYaw: Math.PI,
            standPosition: [0.3, 0.05, -0.65],
          });
          store.showFeedback(
            'Duduk di Kursi Warung',
            'Tekan E atau gerakkan WASD kapan saja untuk berdiri kembali.'
          );
        },
      }),
      interactableRegistry.register({
        id: 'iced-tea',
        title: 'Es Teh Manis',
        getVerb: () => 'Pesan di Warung',
        position: [0.65, 0.85, -2.55],
        radius: 2.3,
        onInteract: () => openShop('warung'),
      }),
      interactableRegistry.register({
        id: 'kos-door',
        title: 'Kos Condongcatur',
        getVerb: () => 'Masuk Kos',
        position: [6.8, 1.0, -1.2],
        radius: 2.9,
        onInteract: () => openShop('kos'),
      }),
      interactableRegistry.register({
        id: 'minimarket-door',
        title: 'Minimarket & ATM',
        getVerb: () => 'Belanja / ATM',
        position: [32.5, 1.0, -0.8],
        radius: 3.4,
        onInteract: () => openShop('minimarket'),
      }),
      interactableRegistry.register({
        id: 'spbu-pump',
        title: 'SPBU Baranaga',
        getVerb: () => 'Isi Bensin',
        position: [-23.5, 1.0, -1.0],
        radius: 4.5,
        onInteract: () => openShop('spbu'),
      }),
      interactableRegistry.register({
        id: 'bengkel-door',
        title: 'Bengkel Motor Pak Budi',
        getVerb: () => 'Cuci / Servis',
        position: [-42.0, 1.0, -2.2],
        radius: 3.4,
        onInteract: () => openShop('bengkel'),
      }),
      interactableRegistry.register({
        id: 'coffee-kiosk',
        title: 'Kedai Kopi Larung',
        getVerb: () => 'Pesan Kopi',
        position: [-10.2, 1.0, -1.8],
        radius: 2.9,
        onInteract: () => openShop('coffee'),
      }),
      interactableRegistry.register({
        id: 'bakso-cart',
        title: 'Gerobak Bakso Mas Eko',
        getVerb: () => 'Beli Bakso',
        position: [41.0, 1.0, 15.8],
        radius: 2.9,
        onInteract: () => openShop('bakso'),
      }),
    ];

    return () => cleanups.forEach((fn) => fn());
  }, []);

  return (
    <group>
      {/* Base tropical soil & grass ground with CC0 Poly Haven PBR maps */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[WORLD_CONFIG.groundSize, WORLD_CONFIG.groundSize]} />
        <meshStandardMaterial
          map={textures.grassColor}
          normalMap={textures.grassNormal}
          normalScale={new THREE.Vector2(0.8, 0.8)}
          roughnessMap={textures.grassArm}
          color={grassTint}
          roughness={0.96 - wetness * 0.22}
        />
      </mesh>

      {/* Paved urban courtyards under commercial & residential zones */}
      <mesh position={[-4, 0.01, -6.5]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[92, 17]} />
        <meshPhysicalMaterial
          map={textures.paveColor}
          normalMap={textures.paveNormal}
          normalScale={new THREE.Vector2(0.75, 0.75)}
          roughnessMap={textures.paveArm}
          color={pavementTint}
          roughness={pavementRoughness}
          clearcoat={wetness * 0.65}
          clearcoatRoughness={0.14}
        />
      </mesh>
      <mesh position={[39, 0.01, -6.5]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[34, 17]} />
        <meshPhysicalMaterial
          map={textures.paveColor}
          normalMap={textures.paveNormal}
          normalScale={new THREE.Vector2(0.75, 0.75)}
          roughnessMap={textures.paveArm}
          color={pavementTint}
          roughness={pavementRoughness}
          clearcoat={wetness * 0.65}
          clearcoatRoughness={0.14}
        />
      </mesh>
      <mesh position={[0, 0.01, 22]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[108, 19]} />
        <meshPhysicalMaterial
          map={textures.paveColor}
          normalMap={textures.paveNormal}
          normalScale={new THREE.Vector2(0.75, 0.75)}
          roughnessMap={textures.paveArm}
          color={pavementTint}
          roughness={pavementRoughness}
          clearcoat={wetness * 0.65}
          clearcoatRoughness={0.14}
        />
      </mesh>

      {/* Jalan Raya Condongcatur (East-West main asphalt road) */}
      <mesh position={[-22.75, 0.02, 7.2]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[74.5, 8.0]} />
        <meshPhysicalMaterial
          map={asphaltMaps.colorMap}
          normalMap={textures.wornNormal}
          normalScale={new THREE.Vector2(0.65, 0.65)}
          roughnessMap={isWet ? asphaltMaps.roughMap : undefined}
          color={asphaltTint}
          roughness={asphaltRoughness}
          metalness={wetness * 0.08}
          clearcoat={wetness * 0.92}
          clearcoatRoughness={0.08 + (1 - wetness) * 0.35}
          envMapIntensity={1.0 + wetness * 1.15}
        />
      </mesh>
      <mesh position={[41.25, 0.02, 7.2]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[37.5, 8.0]} />
        <meshPhysicalMaterial
          map={asphaltMaps.colorMap}
          normalMap={textures.wornNormal}
          normalScale={new THREE.Vector2(0.65, 0.65)}
          roughnessMap={isWet ? asphaltMaps.roughMap : undefined}
          color={asphaltTint}
          roughness={asphaltRoughness}
          metalness={wetness * 0.08}
          clearcoat={wetness * 0.92}
          clearcoatRoughness={0.08 + (1 - wetness) * 0.35}
          envMapIntensity={1.0 + wetness * 1.15}
        />
      </mesh>

      {/* Jalan Perumahan Condongcatur (North-South connecting road) */}
      <mesh position={[18.5, 0.02, -26.8]} rotation={[-Math.PI / 2, 0, Math.PI / 2]} receiveShadow>
        <planeGeometry args={[60.0, 8.0]} />
        <meshPhysicalMaterial
          map={asphaltMaps.colorMap}
          normalMap={textures.wornNormal}
          normalScale={new THREE.Vector2(0.65, 0.65)}
          roughnessMap={isWet ? asphaltMaps.roughMap : undefined}
          color={asphaltTint}
          roughness={asphaltRoughness}
          metalness={wetness * 0.08}
          clearcoat={wetness * 0.92}
          clearcoatRoughness={0.08 + (1 - wetness) * 0.35}
          envMapIntensity={1.0 + wetness * 1.15}
        />
      </mesh>
      {/* Jalan Affandi / Gejayan (South of Simpang Condongcatur, x=18.5, extending to z=64) */}
      <mesh position={[18.5, 0.02, 37.6]} rotation={[-Math.PI / 2, 0, Math.PI / 2]} receiveShadow>
        <planeGeometry args={[52.8, 8.0]} />
        <meshPhysicalMaterial
          map={asphaltMaps.colorMap}
          normalMap={textures.wornNormal}
          normalScale={new THREE.Vector2(0.65, 0.65)}
          roughnessMap={isWet ? asphaltMaps.roughMap : undefined}
          color={asphaltTint}
          roughness={asphaltRoughness}
          metalness={wetness * 0.08}
          clearcoat={wetness * 0.92}
          clearcoatRoughness={0.08 + (1 - wetness) * 0.35}
          envMapIntensity={1.0 + wetness * 1.15}
        />
      </mesh>

      {/* Crossroads intersection with zebra crosswalks: Simpang Empat Condongcatur (18.5, 7.2) */}
      <mesh position={[18.5, 0.024, 7.2]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[8.4, 8.4]} />
        <meshPhysicalMaterial
          map={intersectionMap}
          normalMap={textures.wornNormal}
          normalScale={new THREE.Vector2(0.55, 0.55)}
          color={asphaltTint}
          roughness={asphaltRoughness}
          metalness={wetness * 0.08}
          clearcoat={wetness * 0.92}
          clearcoatRoughness={0.08 + (1 - wetness) * 0.35}
          envMapIntensity={1.0 + wetness * 1.15}
        />
      </mesh>

      {/* Iconic Ringroad Utara kanstin median divider strips (West & East stretches, leaving crossings open) */}
      {[
        { cx: -32, len: 30 },
        { cx: 42, len: 24 },
      ].map((seg) => (
        <group key={seg.cx} position={[seg.cx, 0, 7.2]}>
          <mesh position={[0, 0.08, 0]} receiveShadow>
            <boxGeometry args={[seg.len, 0.14, 0.52]} />
            <meshStandardMaterial color="#d8d4cb" roughness={0.85} />
          </mesh>
          <mesh position={[0, 0.24, 0]}>
            <boxGeometry args={[seg.len - 1.2, 0.22, 0.34]} />
            <meshStandardMaterial color="#345935" roughness={0.92} />
          </mesh>
        </group>
      ))}

      {/* Raised concrete sidewalks along Jalan Padjajaran (Ringroad Utara) */}
      <mesh position={[-22.75, 0.045, 2.2]} receiveShadow>
        <boxGeometry args={[74.5, 0.09, 2.0]} />
        <meshPhysicalMaterial
          map={textures.wornColor}
          normalMap={textures.wornNormal}
          roughnessMap={textures.wornArm}
          color={pavementTint}
          roughness={pavementRoughness}
          clearcoat={wetness * 0.55}
          clearcoatRoughness={0.18}
        />
      </mesh>
      <mesh position={[41.25, 0.045, 2.2]} receiveShadow>
        <boxGeometry args={[37.5, 0.09, 2.0]} />
        <meshPhysicalMaterial
          map={textures.wornColor}
          normalMap={textures.wornNormal}
          roughnessMap={textures.wornArm}
          color={pavementTint}
          roughness={pavementRoughness}
          clearcoat={wetness * 0.55}
          clearcoatRoughness={0.18}
        />
      </mesh>
      <mesh position={[-22.75, 0.045, 12.2]} receiveShadow>
        <boxGeometry args={[74.5, 0.09, 2.0]} />
        <meshPhysicalMaterial
          map={textures.wornColor}
          normalMap={textures.wornNormal}
          roughnessMap={textures.wornArm}
          color={pavementTint}
          roughness={pavementRoughness}
          clearcoat={wetness * 0.55}
          clearcoatRoughness={0.18}
        />
      </mesh>
      <mesh position={[41.25, 0.045, 12.2]} receiveShadow>
        <boxGeometry args={[37.5, 0.09, 2.0]} />
        <meshPhysicalMaterial
          map={textures.wornColor}
          normalMap={textures.wornNormal}
          roughnessMap={textures.wornArm}
          color={pavementTint}
          roughness={pavementRoughness}
          clearcoat={wetness * 0.55}
          clearcoatRoughness={0.18}
        />
      </mesh>

      {/* Open world transition curbs (all 4 road axes open freely into 1:1 Yogyakarta!) */}
      {/* East Ringroad Utara, West Ringroad Utara, North Jl. Anggajaya, and South Jl. Affandi (Gejayan) have zero blocking walls. */}

      {/* Street lamps glowing onto wet asphalt & puddles */}
      <StreetLamp position={[-26, 0, 2.4]} lit={lampsLit} enablePointLight={false} />
      <StreetLamp position={[-6, 0, 2.4]} lit={lampsLit} enablePointLight={usePointLights} />
      <StreetLamp position={[11.5, 0, 2.4]} lit={lampsLit} enablePointLight={usePointLights} />
      <StreetLamp position={[25.5, 0, 2.4]} lit={lampsLit} enablePointLight={usePointLights} />
      <StreetLamp position={[44, 0, 2.4]} lit={lampsLit} enablePointLight={false} />

      {/* Warm practical glows for Warung, SPBU canopy, and Minimarket during rain or evening/night */}
      {lampsLit && usePointLights && (
        <>
          <pointLight position={[-4.5, 2.35, -2.8]} color="#ffbe6b" intensity={12} distance={13} decay={2} />
          <pointLight position={[-23.5, 4.6, -5.8]} color="#fff1d8" intensity={18} distance={18} decay={2} />
          <pointLight position={[32.5, 3.2, -1.4]} color="#e8f3ff" intensity={12} distance={14} decay={2} />
        </>
      )}

      {/* Notice Board & Real Ringroad Utara Overhead Direction Gantry */}
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[0.75, 0.9, 0.25]} position={[-2.2, 0.9, 1.3]} />
      </RigidBody>
      <NoticeBoard />
      <RingroadGantrySign />

      {/* ================= NW QUADRANT ================= */}

      {/* 1. Warung Bu Sari */}
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[2.18, 1.5, 2.1]} position={[-4.5, 1.5, -4.5]} />
      </RigidBody>
      <AssetModel
        label="Warung Bu Sari"
        url={ASSET_PATHS.warung}
        position={[-4.5, 0, -4.5]}
        cullTier="medium"
        fallback={
          <mesh position={[-4.5, 1.5, -4.5]} castShadow>
            <boxGeometry args={[4.3, 3.0, 4.15]} />
            <meshStandardMaterial color="#9c7a54" />
          </mesh>
        }
      />

      {/* Warung outdoor dining area */}
      <AssetModel
        label="Payung Pasar"
        url={ASSET_PATHS.marketUmbrella}
        position={[0.4, 0, -2.6]}
        cullTier="prop"
        fallback={null}
      />
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[0.72, 0.38, 0.42]} position={[0.4, 0.38, -2.6]} />
      </RigidBody>
      <AssetModel
        label="Meja Kayu"
        url={ASSET_PATHS.woodenTable}
        position={[0.4, 0, -2.6]}
        cullTier="prop"
        fallback={null}
      />
      <AssetModel
        label="Es Teh Manis"
        url={ASSET_PATHS.icedTeaGlass}
        position={[0.65, 0.75, -2.55]}
        cullTier="prop"
        fallback={null}
      />
      <AssetModel
        label="Kursi Plastik"
        url={ASSET_PATHS.plasticChair}
        position={[0.3, 0, -1.45]}
        rotation={[0, Math.PI, 0]}
        cullTier="prop"
        fallback={null}
      />
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[0.2, 0.24, 0.2]} position={[-0.62, 0.24, -2.6]} />
        <CuboidCollider args={[0.2, 0.24, 0.2]} position={[1.42, 0.24, -2.6]} />
      </RigidBody>
      <AssetModel label="Bangku Plastik" url={ASSET_PATHS.plasticStool} position={[-0.62, 0, -2.6]} cullTier="prop" fallback={null} />
      <AssetModel label="Bangku Plastik" url={ASSET_PATHS.plasticStool} position={[1.42, 0, -2.6]} cullTier="prop" fallback={null} />

      {/* 2. Kos Condongcatur */}
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[4.8, 2.8, 5.1]} position={[6.8, 2.8, -6.8]} />
      </RigidBody>
      <AssetModel
        label="Kos Condongcatur"
        url={ASSET_PATHS.kampungHouse}
        position={[6.8, 0, -6.8]}
        fallback={null}
      />

      {/* 3. Kedai Kopi Larung */}
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[2.05, 1.8, 1.85]} position={[-10.2, 1.8, -4.4]} />
      </RigidBody>
      <AssetModel
        label="Kedai Kopi"
        url={ASSET_PATHS.coffeeKiosk}
        position={[-10.2, 0, -4.4]}
        fallback={null}
      />

      {/* 4. SPBU Condongcatur */}
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[10.8, 2.9, 3.2]} position={[-23.5, 2.9, -12.6]} />
        <CuboidCollider args={[1.0, 2.2, 1.2]} position={[-27.5, 2.2, -5.8]} />
        <CuboidCollider args={[1.0, 2.2, 1.2]} position={[-19.5, 2.2, -5.8]} />
      </RigidBody>
      <AssetModel
        label="SPBU Condongcatur"
        url={ASSET_PATHS.fuelStation}
        position={[-23.5, 0, -9.0]}
        fallback={null}
      />

      {/* 5. Bengkel Motor Pak Budi */}
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[2.65, 1.4, 1.8]} position={[-42.0, 1.4, -4.8]} />
      </RigidBody>
      <AssetModel
        label="Bengkel Motor"
        url={ASSET_PATHS.closedKiosk}
        position={[-42.0, 0, -4.8]}
        fallback={null}
      />

      {/* 6. Rumah Warga Utara */}
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[5.1, 2.8, 4.8]} position={[4.5, 2.8, -26.0]} />
      </RigidBody>
      <AssetModel
        label="Rumah Warga"
        url={ASSET_PATHS.kampungHouse}
        position={[4.5, 0, -26.0]}
        rotation={[0, Math.PI / 2, 0]}
        fallback={null}
      />

      {/* ================= NE QUADRANT ================= */}

      {/* 7. Minimarket 24 Jam */}
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[6.4, 2.75, 5.1]} position={[32.5, 2.75, -6.5]} />
      </RigidBody>
      <AssetModel
        label="Minimarket"
        url={ASSET_PATHS.minimarket}
        position={[32.5, 0, -6.5]}
        fallback={null}
      />

      {/* 8-10. Deret Ruko Condongcatur (3 tiled shophouses) */}
      {[45.5, 50.0, 54.5].map((xPos, idx) => (
        <group key={xPos}>
          <RigidBody type="fixed" colliders={false}>
            <CuboidCollider args={[2.25, 6.5, 6.3]} position={[xPos, 6.5, -8.2]} />
          </RigidBody>
          <AssetModel
            label={`Ruko Utara ${idx + 1}`}
            url={ASSET_PATHS.shophouse}
            position={[xPos, 0, -8.2]}
            fallback={null}
          />
        </group>
      ))}

      {/* 11. Pos Kamling RT 04 */}
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[1.8, 1.9, 1.9]} position={[27.5, 1.9, -22.5]} />
      </RigidBody>
      <AssetModel
        label="Pos Kamling"
        url={ASSET_PATHS.guardPost}
        position={[27.5, 0, -22.5]}
        rotation={[0, -Math.PI / 2, 0]}
        fallback={null}
      />

      {/* ================= SW QUADRANT ================= */}

      {/* 12. Mushola Al-Ikhlas */}
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[5.8, 4.2, 5.6]} position={[-4.0, 4.2, 22.0]} />
      </RigidBody>
      <AssetModel
        label="Mushola Al-Ikhlas"
        url={ASSET_PATHS.smallMosque}
        position={[-4.0, 0, 22.0]}
        rotation={[0, Math.PI, 0]}
        fallback={null}
      />

      {/* 13. Pendopo Joglo Condongcatur */}
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[5.7, 3.6, 6.1]} position={[-23.5, 3.6, 23.0]} />
      </RigidBody>
      <AssetModel
        label="Pendopo Joglo"
        url={ASSET_PATHS.joglo}
        position={[-23.5, 0, 23.0]}
        rotation={[0, Math.PI, 0]}
        fallback={null}
      />

      {/* 14. Rumah Kampung Selatan */}
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[5.1, 2.8, 4.8]} position={[6.2, 2.8, 30.0]} />
      </RigidBody>
      <AssetModel
        label="Rumah Selatan"
        url={ASSET_PATHS.kampungHouse}
        position={[6.2, 0, 30.0]}
        rotation={[0, Math.PI / 2, 0]}
        fallback={null}
      />

      {/* ================= SE QUADRANT ================= */}

      {/* 15-16. Deret Ruko Selatan */}
      {[32.0, 36.5].map((xPos, idx) => (
        <group key={xPos}>
          <RigidBody type="fixed" colliders={false}>
            <CuboidCollider args={[2.25, 6.5, 6.3]} position={[xPos, 6.5, 22.5]} />
          </RigidBody>
          <AssetModel
            label={`Ruko Selatan ${idx + 1}`}
            url={ASSET_PATHS.shophouse}
            position={[xPos, 0, 22.5]}
            rotation={[0, Math.PI, 0]}
            fallback={null}
          />
        </group>
      ))}

      {/* 17. Warung Selatan + Gerobak Bakso */}
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[2.18, 1.5, 2.1]} position={[45.5, 1.5, 19.5]} />
        <CuboidCollider args={[1.05, 1.0, 0.52]} position={[41.0, 1.0, 15.8]} />
      </RigidBody>
      <AssetModel
        label="Warung Selatan"
        url={ASSET_PATHS.warung}
        position={[45.5, 0, 19.5]}
        rotation={[0, Math.PI, 0]}
        fallback={null}
      />
      <AssetModel
        label="Gerobak Bakso"
        url={ASSET_PATHS.baksoCart}
        position={[41.0, 0, 15.8]}
        rotation={[0, Math.PI, 0]}
        fallback={null}
      />

      {/* ================= STREET PROPS & PARKED VEHICLES ================= */}

      {/* Utility poles tiled every 30m along the north sidewalk */}
      {[-34, -4, 26].map((xPos) => (
        <group key={xPos}>
          <RigidBody type="fixed" colliders={false}>
            <CuboidCollider args={[0.22, 3.5, 0.22]} position={[xPos, 3.5, 1.8]} />
          </RigidBody>
          <AssetModel label="Tiang Listrik" url={ASSET_PATHS.utilityPole} position={[xPos, 0, 1.8]} cullTier="prop" fallback={null} />
        </group>
      ))}

      {/* Parked Becak & Angkot */}
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[0.7, 0.85, 1.25]} position={[26.2, 0.85, 2.0]} />
        <CuboidCollider args={[2.0, 0.95, 0.95]} position={[-13.5, 0.95, 10.2]} />
      </RigidBody>
      <AssetModel label="Becak" url={ASSET_PATHS.becak} position={[26.2, 0, 2.0]} rotation={[0, -Math.PI / 2, 0]} cullTier="prop" fallback={null} />
      <AssetModel label="Angkot" url={ASSET_PATHS.angkot} position={[-13.5, 0, 10.2]} rotation={[0, Math.PI / 2, 0]} cullTier="medium" fallback={null} />

      {/* ================= TROPICAL VEGETATION ================= */}
      {[
        { url: ASSET_PATHS.rainTree, label: 'Pohon Trembesi', pos: [-34, 0, 17] as [number, number, number], rot: 0.4 },
        { url: ASSET_PATHS.rainTree, label: 'Pohon Trembesi', pos: [27, 0, -34] as [number, number, number], rot: 1.8 },
        { url: ASSET_PATHS.mangoTree, label: 'Pohon Mangga', pos: [-14, 0, -14] as [number, number, number], rot: 0.9 },
        { url: ASSET_PATHS.mangoTree, label: 'Pohon Mangga', pos: [10, 0, 18] as [number, number, number], rot: 2.5 },
        { url: ASSET_PATHS.mangoTree, label: 'Pohon Mangga', pos: [46, 0, 32] as [number, number, number], rot: 1.2 },
        { url: ASSET_PATHS.coconutPalm, label: 'Pohon Kelapa', pos: [-16, 0, -11] as [number, number, number], rot: 0.5 },
        { url: ASSET_PATHS.coconutPalm, label: 'Pohon Kelapa', pos: [11, 0, -15] as [number, number, number], rot: 2.1 },
        { url: ASSET_PATHS.coconutPalm, label: 'Pohon Kelapa', pos: [-33, 0, 24] as [number, number, number], rot: 3.7 },
        { url: ASSET_PATHS.coconutPalm, label: 'Pohon Kelapa', pos: [27, 0, 34] as [number, number, number], rot: 1.1 },
      ].map((tree, idx) => (
        <group key={idx}>
          <RigidBody type="fixed" colliders={false}>
            <CuboidCollider args={[0.35, 2.2, 0.35]} position={[tree.pos[0], 2.2, tree.pos[2]]} />
          </RigidBody>
          <AssetModel label={tree.label} url={tree.url} position={tree.pos} rotation={[0, tree.rot, 0]} cullTier="medium" fallback={null} />
        </group>
      ))}

      {[
        [-8.6, 0, -6.4],
        [12.4, 0, -12.0],
        [-12.5, 0, 17.5],
        [30.5, 0, 33.5],
        [-47.0, 0, -9.5],
      ].map((pos, idx) => (
        <AssetModel
          key={idx}
          label="Pohon Pisang"
          url={ASSET_PATHS.bananaPlant}
          position={pos as [number, number, number]}
          rotation={[0, idx * 1.1, 0]}
          cullTier="prop"
          fallback={null}
        />
      ))}
    </group>
  );
}
