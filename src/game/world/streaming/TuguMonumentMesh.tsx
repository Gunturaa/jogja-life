import { useMemo } from 'react';
import * as THREE from 'three';

interface StoneTexSet {
  tuguColor: THREE.Texture;
  tuguNormal: THREE.Texture;
  tuguArm: THREE.Texture;
  malioboroColor: THREE.Texture;
  malioboroNormal: THREE.Texture;
  malioboroArm: THREE.Texture;
}

/**
 * Procedural carved Javanese gold-on-white spiral relief bump/albedo map for Tugu Pal Putih.
 */
function useTuguGoldReliefTexture() {
  return useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#f2ede1';
      ctx.fillRect(0, 0, 512, 512);

      // Subtle weathered lime-plaster grain
      for (let i = 0; i < 6000; i++) {
        const h1 = Math.sin(i * 19.31) * 43758.5453;
        const h2 = Math.sin(i * 73.17) * 29731.1357;
        const x = (h1 - Math.floor(h1)) * 512;
        const y = (h2 - Math.floor(h2)) * 512;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(90,82,70,0.06)' : 'rgba(255,255,255,0.08)';
        ctx.fillRect(x, y, 2, 2);
      }

      // Traditional vertical gold flute ribs and spiral relief garlands (ornamen ulir emas Tugu Jogja)
      ctx.strokeStyle = '#c89b38';
      ctx.lineWidth = 7;
      for (let y = 52; y < 480; y += 92) {
        ctx.beginPath();
        for (let x = 0; x <= 512; x += 16) {
          const wave = Math.sin((x / 512) * Math.PI * 8) * 14;
          if (x === 0) ctx.moveTo(x, y + wave);
          else ctx.lineTo(x, y + wave);
        }
        ctx.stroke();

        ctx.strokeStyle = '#8a641b';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, y - 22);
        ctx.lineTo(512, y - 22);
        ctx.stroke();
        ctx.strokeStyle = '#c89b38';
        ctx.lineWidth = 7;
      }
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, []);
}

function useTuguPlaqueTexture() {
  return useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 384;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#2d2924';
      ctx.fillRect(0, 0, 256, 384);
      ctx.strokeStyle = '#dfb24c';
      ctx.lineWidth = 10;
      ctx.strokeRect(12, 12, 232, 360);
      ctx.strokeStyle = '#9c782a';
      ctx.lineWidth = 3;
      ctx.strokeRect(24, 24, 208, 336);

      ctx.fillStyle = '#e8c15e';
      ctx.font = 'bold 24px serif';
      ctx.textAlign = 'center';
      ctx.fillText('YOGYAKARTA', 128, 86);
      ctx.font = 'bold 18px serif';
      ctx.fillText('TUGU PAL PUTIH', 128, 122);

      // Decorative Javanese inscription lines
      ctx.fillStyle = '#caa042';
      for (let y = 165; y <= 315; y += 26) {
        ctx.fillRect(48, y, 160, 4);
      }
      ctx.beginPath();
      ctx.arc(128, 344, 10, 0, Math.PI * 2);
      ctx.fill();
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, []);
}

export function TuguMonumentMesh({
  position,
  textures,
  wetness,
  lit,
  enableLights,
}: {
  position: [number, number, number];
  textures: StoneTexSet;
  wetness: number;
  lit: boolean;
  enableLights: boolean;
}) {
  const goldReliefTex = useTuguGoldReliefTexture();
  const plaqueTex = useTuguPlaqueTexture();

  const stoneMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: textures.tuguColor,
        normalMap: textures.tuguNormal,
        normalScale: new THREE.Vector2(0.85, 0.85),
        roughnessMap: textures.tuguArm,
        color: '#f7f3e9',
        roughness: 0.72 - wetness * 0.25,
      }),
    [textures, wetness]
  );

  const darkStoneMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: textures.tuguColor,
        normalMap: textures.tuguNormal,
        roughnessMap: textures.tuguArm,
        color: '#32302d',
        roughness: 0.78 - wetness * 0.25,
      }),
    [textures, wetness]
  );

  const shaftMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: goldReliefTex,
        normalMap: textures.tuguNormal,
        normalScale: new THREE.Vector2(0.45, 0.45),
        roughness: 0.56 - wetness * 0.18,
        metalness: 0.12,
      }),
    [goldReliefTex, textures, wetness]
  );

  const goldMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#dfb24c',
        metalness: 0.84,
        roughness: 0.22,
      }),
    []
  );

  return (
    <group position={position}>
      {/* Wide heritage circular plaza island with CC0 terracotta brick PBR paving */}
      <mesh position={[0, 0.18, 0]} receiveShadow castShadow material={stoneMat}>
        <cylinderGeometry args={[4.4, 4.65, 0.36, 32]} />
      </mesh>
      <mesh position={[0, 0.38, 0]} receiveShadow>
        <cylinderGeometry args={[4.05, 4.05, 0.08, 32]} />
        <meshStandardMaterial
          map={textures.malioboroColor}
          normalMap={textures.malioboroNormal}
          roughnessMap={textures.malioboroArm}
          color="#c88d6e"
          roughness={0.78 - wetness * 0.35}
        />
      </mesh>

      {/* Stepped stone plinth (3 authentic Jogja granite & plaster tiers) */}
      <mesh position={[0, 0.8, 0]} castShadow receiveShadow material={darkStoneMat}>
        <boxGeometry args={[3.8, 0.82, 3.8]} />
      </mesh>
      <mesh position={[0, 1.72, 0]} castShadow receiveShadow material={stoneMat}>
        <boxGeometry args={[3.05, 1.05, 3.05]} />
      </mesh>
      <mesh position={[0, 2.34, 0]} castShadow material={darkStoneMat}>
        <boxGeometry args={[3.3, 0.22, 3.3]} />
      </mesh>

      {/* Main square chamber pedestal with carved golden Javanese inscription plaques */}
      <mesh position={[0, 3.72, 0]} castShadow receiveShadow material={stoneMat}>
        <boxGeometry args={[2.25, 2.55, 2.25]} />
      </mesh>
      {[0, Math.PI / 2, Math.PI, -Math.PI / 2].map((rot) => (
        <group key={rot} rotation={[0, rot, 0]}>
          <mesh position={[0, 3.72, 1.15]} material={darkStoneMat}>
            <boxGeometry args={[1.18, 1.62, 0.06]} />
          </mesh>
          <mesh position={[0, 3.72, 1.19]}>
            <planeGeometry args={[0.98, 1.42]} />
            <meshStandardMaterial
              map={plaqueTex}
              metalness={0.55}
              roughness={0.34}
            />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 5.1, 0]} castShadow material={darkStoneMat}>
        <boxGeometry args={[2.55, 0.22, 2.55]} />
      </mesh>

      {/* Fluted white limestone shaft wrapped in golden spiral Javanese reliefs */}
      <mesh position={[0, 8.65, 0]} castShadow receiveShadow material={shaftMat}>
        <cylinderGeometry args={[0.68, 0.88, 6.9, 16]} />
      </mesh>

      {/* Sculpted golden torus collar moldings */}
      {[5.5, 7.2, 9.0, 10.8, 12.0].map((yPos, i) => (
        <mesh key={yPos} position={[0, yPos, 0]} rotation={[Math.PI / 2, 0, 0]} material={goldMat}>
          <torusGeometry args={[0.88 - i * 0.04, 0.06, 8, 24]} />
        </mesh>
      ))}

      {/* Upper lantern capital & golden mustaka flame pinnacle (15.5m total height) */}
      <mesh position={[0, 12.55, 0]} castShadow material={stoneMat}>
        <cylinderGeometry args={[0.92, 0.64, 1.05, 16]} />
      </mesh>
      <mesh position={[0, 13.65, 0]} castShadow material={goldMat}>
        <coneGeometry args={[0.7, 1.65, 16]} />
      </mesh>
      <mesh position={[0, 14.95, 0]} castShadow material={goldMat}>
        <cylinderGeometry args={[0.045, 0.14, 1.45, 10]} />
      </mesh>
      <mesh position={[0, 15.72, 0]}>
        <sphereGeometry args={[0.18, 12, 12]} />
        <meshStandardMaterial
          color="#f7d372"
          emissive={lit ? '#ffcf6b' : '#000000'}
          emissiveIntensity={lit ? 1.8 : 0}
          metalness={0.88}
          roughness={0.18}
        />
      </mesh>

      {/* Heritage red-and-white safety bollards encircling the Tugu island */}
      {Array.from({ length: 12 }, (_, idx) => {
        const ang = (idx / 12) * Math.PI * 2;
        return (
          <mesh key={idx} position={[Math.cos(ang) * 4.12, 0.72, Math.sin(ang) * 4.12]}>
            <cylinderGeometry args={[0.065, 0.075, 0.72, 8]} />
            <meshStandardMaterial color={idx % 2 === 0 ? '#bd3828' : '#f2ede2'} roughness={0.55} />
          </mesh>
        );
      })}

      {/* Warm architectural uplights illuminating Tugu Pal Putih at dusk/night */}
      {lit && enableLights && (
        <>
          <pointLight position={[0, 4.5, 4.8]} color="#ffdfa8" intensity={26} distance={30} decay={2} />
          <pointLight position={[0, 4.5, -4.8]} color="#ffdfa8" intensity={22} distance={28} decay={2} />
        </>
      )}
    </group>
  );
}
