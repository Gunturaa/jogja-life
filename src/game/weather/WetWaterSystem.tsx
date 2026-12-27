import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { MeshReflectorMaterial } from '@react-three/drei';
import * as THREE from 'three';
import { GraphicsQuality, runtimeSim, WeatherMode } from '../core/gameStore';

// Single composite alpha mask covering all roadside puddles so only one planar reflection pass is needed.
function createDistrictPuddleMask(): THREE.CanvasTexture {
  const width = 1024;
  const height = 512;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, width, height);

    // Puddle coordinates normalized across the 72m x 36m reflector plane centered at (4, 0, 7.2).
    const puddles = [
      { x: 0.42, y: 0.43, rx: 68, ry: 34, rot: 0.1 },
      { x: 0.45, y: 0.47, rx: 46, ry: 24, rot: -0.2 },
      { x: 0.54, y: 0.41, rx: 58, ry: 28, rot: -0.12 },
      { x: 0.67, y: 0.46, rx: 72, ry: 40, rot: 0.22 },
      { x: 0.72, y: 0.55, rx: 56, ry: 30, rot: -0.08 },
      { x: 0.22, y: 0.52, rx: 78, ry: 36, rot: 0.05 },
      { x: 0.31, y: 0.57, rx: 52, ry: 26, rot: -0.15 },
      { x: 0.84, y: 0.48, rx: 64, ry: 32, rot: 0.14 },
      { x: 0.69, y: 0.20, rx: 38, ry: 52, rot: 0.08 },
      { x: 0.68, y: 0.80, rx: 40, ry: 54, rot: -0.06 },
      { x: 0.41, y: 0.28, rx: 38, ry: 22, rot: -0.18 },
    ];

    for (const p of puddles) {
      const px = p.x * width;
      const py = p.y * height;
      const subLobes = [
        { dx: 0, dy: 0, sx: 1, sy: 1 },
        { dx: -p.rx * 0.45, dy: -p.ry * 0.15, sx: 0.62, sy: 0.68 },
        { dx: p.rx * 0.48, dy: p.ry * 0.18, sx: 0.58, sy: 0.64 },
      ];

      for (const lobe of subLobes) {
        ctx.save();
        ctx.translate(px + lobe.dx, py + lobe.dy);
        ctx.rotate(p.rot);
        ctx.scale(lobe.sx, (p.ry / p.rx) * lobe.sy);
        const grad = ctx.createRadialGradient(0, 0, p.rx * 0.2, 0, 0, p.rx);
        grad.addColorStop(0, 'rgba(255,255,255,1)');
        grad.addColorStop(0.62, 'rgba(255,255,255,0.92)');
        grad.addColorStop(0.84, 'rgba(170,170,170,0.42)');
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, p.rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

const RIPPLE_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const RIPPLE_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uIntensity;
  uniform sampler2D uMask;
  varying vec2 vUv;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float rippleLayer(vec2 uv, vec2 scale, float speed) {
    vec2 scaled = uv * scale;
    vec2 gv = fract(scaled) - 0.5;
    vec2 id = floor(scaled);
    float acc = 0.0;

    for (int y = -1; y <= 1; y++) {
      for (int x = -1; x <= 1; x++) {
        vec2 offs = vec2(float(x), float(y));
        vec2 cell = id + offs;
        float rnd = hash21(cell);
        vec2 center = offs + (vec2(rnd, fract(rnd * 17.3)) - 0.5) * 0.62;
        float d = length(gv - center);
        float t = fract(uTime * speed + rnd);
        float radius = t * 0.56;
        float ring = smoothstep(0.048, 0.0, abs(d - radius));
        float echo = smoothstep(0.036, 0.0, abs(d - max(0.0, radius - 0.095))) * 0.48;
        float fade = (1.0 - t) * (1.0 - t);
        acc += (ring + echo) * fade;
      }
    }
    return acc;
  }

  void main() {
    float mask = texture2D(uMask, vUv).r;
    if (mask < 0.06) discard;

    float r1 = rippleLayer(vUv, vec2(44.0, 22.0), 0.9);
    float r2 = rippleLayer(vUv + 0.37, vec2(68.0, 34.0), 1.2);
    float breeze = sin(vUv.x * 160.0 + uTime * 2.1) * cos(vUv.y * 90.0 - uTime * 1.5) * 0.06;

    float shimmer = clamp((r1 + r2 * 0.72) * uIntensity + max(0.0, breeze) * 0.32, 0.0, 1.0);
    vec3 highlight = mix(vec3(0.58, 0.67, 0.75), vec3(0.95, 0.98, 1.0), shimmer);
    float alpha = mask * (0.07 + shimmer * 0.55);

    gl_FragColor = vec4(highlight, alpha);
  }
`;

const DRAIN_WATER_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;

  void main() {
    float flow = uTime * 0.35;
    float w1 = sin((vUv.x * 48.0 - flow * 8.5) + sin(vUv.y * 10.0) * 1.4);
    float w2 = cos((vUv.x * 26.0 - flow * 5.2) - vUv.y * 14.0);
    float spec = smoothstep(0.52, 1.0, (w1 + w2) * 0.5);

    vec3 deepWater = vec3(0.10, 0.16, 0.19);
    vec3 skyTint = vec3(0.50, 0.62, 0.70);
    vec3 color = mix(deepWater, skyTint, 0.25 + spec * 0.58);
    gl_FragColor = vec4(color, 0.9);
  }
`;

const MAX_RAIN_COUNT = 850;
const RAIN_AREA = 36;
const RAIN_HEIGHT = 18;

function RainParticles({ active, quality }: { active: boolean; quality: GraphicsQuality }) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const activeCount = quality === 'high' ? 850 : quality === 'medium' ? 450 : 200;

  const drops = useMemo(() => {
    const arr = new Float32Array(MAX_RAIN_COUNT * 4);
    for (let i = 0; i < MAX_RAIN_COUNT; i++) {
      arr[i * 4 + 0] = (Math.random() - 0.5) * RAIN_AREA;
      arr[i * 4 + 1] = Math.random() * RAIN_HEIGHT;
      arr[i * 4 + 2] = (Math.random() - 0.5) * RAIN_AREA;
      arr[i * 4 + 3] = 15 + Math.random() * 8;
    }
    return arr;
  }, []);

  useFrame((_, rawDelta) => {
    const mesh = meshRef.current;
    if (!mesh || !active) return;

    mesh.count = activeCount;
    const dt = Math.min(rawDelta, 0.05);
    const centerX = runtimeSim.playerPosition.x;
    const centerZ = runtimeSim.playerPosition.z;

    for (let i = 0; i < activeCount; i++) {
      const idx = i * 4;
      let y = drops[idx + 1] - drops[idx + 3] * dt;
      if (y < 0.05) {
        y = RAIN_HEIGHT - Math.random() * 2;
      }
      drops[idx + 1] = y;

      dummy.position.set(centerX + drops[idx], y, centerZ + drops[idx + 2]);
      dummy.rotation.set(0.08, 0, -0.06);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }

    mesh.instanceMatrix.needsUpdate = true;
  });

  if (!active) return null;

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, MAX_RAIN_COUNT]} frustumCulled={false}>
      <cylinderGeometry args={[0.0045, 0.0045, 0.56, 4]} />
      <meshBasicMaterial color="#d7e4ef" transparent opacity={0.38} depthWrite={false} />
    </instancedMesh>
  );
}

interface WetWaterSystemProps {
  weather: WeatherMode;
  quality: GraphicsQuality;
}

export function WetWaterSystem({ weather, quality }: WetWaterSystemProps) {
  const puddleMask = useMemo(() => createDistrictPuddleMask(), []);

  const rippleMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uIntensity: { value: weather === 'rain' ? 1.0 : 0.16 },
          uMask: { value: puddleMask },
        },
        vertexShader: RIPPLE_VERTEX_SHADER,
        fragmentShader: RIPPLE_FRAGMENT_SHADER,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      }),
    [puddleMask]
  );

  const drainWaterMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
        },
        vertexShader: RIPPLE_VERTEX_SHADER,
        fragmentShader: DRAIN_WATER_FRAGMENT_SHADER,
        transparent: true,
      }),
    []
  );

  useEffect(() => {
    rippleMaterial.uniforms.uIntensity.value = weather === 'rain' ? 1.0 : 0.16;
  }, [weather, rippleMaterial]);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    rippleMaterial.uniforms.uTime.value += dt;
    drainWaterMaterial.uniforms.uTime.value += dt;
  });

  const isWet = weather !== 'clear';
  const usePlanarReflector = quality !== 'low';
  const reflectorResolution = quality === 'high' ? 512 : 256;

  return (
    <group>
      {/* Single planar reflection pass masked to organic puddles across Jalan Raya & Perempatan */}
      {isWet && (
        <group position={[4, 0.032, 7.2]} rotation={[-Math.PI / 2, 0, 0]}>
          <mesh>
            <planeGeometry args={[72, 36]} />
            {usePlanarReflector ? (
              <MeshReflectorMaterial
                mirror={0.85}
                blur={[220, 70]}
                resolution={reflectorResolution}
                mixBlur={0.68}
                mixStrength={weather === 'rain' ? 2.1 : 1.7}
                roughness={0.07}
                metalness={0.16}
                color="#262f38"
                alphaMap={puddleMask}
                transparent
                opacity={weather === 'rain' ? 0.94 : 0.8}
                depthWrite={false}
              />
            ) : (
              <meshPhysicalMaterial
                color="#222b35"
                roughness={0.05}
                metalness={0.22}
                clearcoat={1}
                clearcoatRoughness={0.04}
                alphaMap={puddleMask}
                transparent
                opacity={0.86}
                depthWrite={false}
              />
            )}
          </mesh>

          <mesh position={[0, 0, 0.005]} material={rippleMaterial}>
            <planeGeometry args={[72, 36]} />
          </mesh>
        </group>
      )}

      {/* Roadside drainage channel (selokan) with flowing animated water along southern curb */}
      <group position={[-12, 0.02, 13.75]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} material={drainWaterMaterial}>
          <planeGeometry args={[50, 0.96]} />
        </mesh>
        <mesh position={[0, 0.045, -0.54]} receiveShadow>
          <boxGeometry args={[50, 0.11, 0.14]} />
          <meshStandardMaterial color="#67645e" roughness={0.85} />
        </mesh>
        <mesh position={[0, 0.045, 0.54]} receiveShadow>
          <boxGeometry args={[50, 0.11, 0.14]} />
          <meshStandardMaterial color="#67645e" roughness={0.85} />
        </mesh>
      </group>

      <RainParticles active={weather === 'rain'} quality={quality} />
    </group>
  );
}
