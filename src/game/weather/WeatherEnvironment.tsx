import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Environment, Lightformer, Sky } from '@react-three/drei';
import * as THREE from 'three';
import { GraphicsQuality, runtimeSim, WeatherMode } from '../core/gameStore';
import { DRAW_DISTANCE_BUDGETS } from '../engine/renderDistance';
import { useLifeStore } from '../life/lifeStore';

interface WeatherEnvironmentProps {
  weather: WeatherMode;
  quality: GraphicsQuality;
}

function lerpColorHex(a: string, b: string, t: number): string {
  const cA = new THREE.Color(a);
  const cB = new THREE.Color(b);
  return `#${cA.lerp(cB, Math.max(0, Math.min(1, t))).getHexString()}`;
}

function computeSkyLighting(hour: number, weather: WeatherMode, quality: GraphicsQuality) {
  const sunAngle = ((hour - 6) / 12) * Math.PI;
  const sunElev = Math.sin(sunAngle);
  const daylight = THREE.MathUtils.clamp((sunElev + 0.18) / 0.55, 0, 1);

  const dawnGlow = Math.exp(-Math.pow((hour - 6.0) / 1.15, 2));
  const duskGlow = Math.exp(-Math.pow((hour - 17.6) / 1.25, 2));
  const golden = Math.min(1, dawnGlow + duskGlow);

  const isRain = weather === 'rain';
  const isWet = weather === 'wet';

  const nightSky = isRain ? '#111722' : '#0f1726';
  const daySky = isRain ? '#7d8e9c' : isWet ? '#9db6c9' : '#b4d4ec';
  const sunsetSky = isRain ? '#5b5b66' : '#c98863';

  const baseSky = lerpColorHex(nightSky, daySky, daylight);
  const bg = lerpColorHex(baseSky, sunsetSky, golden * (isRain ? 0.35 : 0.72));

  const budget = DRAW_DISTANCE_BUDGETS[quality];
  const fogColor = lerpColorHex(bg, isRain ? '#6c7c89' : '#9aaab8', daylight * 0.25);
  const fogNear = isRain ? Math.min(budget.fogNear, 16) : budget.fogNear;
  const fogFar = isRain ? Math.min(budget.fogFar, budget.fogFar * 0.88) : budget.fogFar;

  const sunX = Math.cos(sunAngle) * 44;
  const sunY = Math.max(8, Math.sin(sunAngle) * 48);
  const sunZ = 20;

  const sunColor =
    daylight < 0.18
      ? '#7c96bd'
      : lerpColorHex(isRain ? '#d6e2ed' : '#fff2dc', '#ffb770', golden * 0.85);

  const sunIntensity =
    daylight < 0.18
      ? 0.36
      : (isRain ? 1.35 : 2.25) * (0.25 + 0.75 * daylight);

  const hemiSky = lerpColorHex('#263854', isRain ? '#a8bdce' : '#d2e7fa', daylight);
  const hemiGround = lerpColorHex('#17181c', isRain ? '#4a4742' : '#7a6c5a', daylight);
  const hemiIntensity = 0.42 + daylight * 0.55;

  const envSky = lerpColorHex('#22324a', isRain ? '#8fa4b8' : '#a8d1f5', daylight);
  const envHorizon = lerpColorHex(
    '#2d394b',
    golden > 0.3 ? '#f0b889' : '#d6e0e8',
    Math.max(daylight, golden)
  );

  return {
    daylight,
    golden,
    bg,
    fogColor,
    fogNear,
    fogFar,
    sunOffset: [sunX, sunY, sunZ] as [number, number, number],
    sunColor,
    sunIntensity,
    hemiSky,
    hemiGround,
    hemiIntensity,
    envSky,
    envHorizon,
  };
}

export function WeatherEnvironment({ weather, quality }: WeatherEnvironmentProps) {
  const timeBucket = useLifeStore((s) => Math.floor(s.timeMinutes / 4) * 4);
  const hour = timeBucket / 60;

  const lighting = useMemo(() => computeSkyLighting(hour, weather, quality), [hour, weather, quality]);
  const budget = DRAW_DISTANCE_BUDGETS[quality];
  const shadowSize = quality === 'high' ? 2048 : quality === 'medium' ? 1024 : 512;
  const showSkyDome = weather !== 'rain' && lighting.daylight > 0.2;

  const dirLightRef = useRef<THREE.DirectionalLight>(null);
  const targetObj = useMemo(() => new THREE.Object3D(), []);
  const frameRef = useRef(0);

  // Follow the player with a tight shadow frustum so shadows stay crisp across both districts while saving GPU fillrate.
  useFrame(() => {
    frameRef.current = (frameRef.current + 1) % 6;
    if (frameRef.current !== 0 || !dirLightRef.current) return;
    const px = Math.round(runtimeSim.playerPosition.x / 2) * 2;
    const pz = Math.round(runtimeSim.playerPosition.z / 2) * 2;
    targetObj.position.set(px, 0, pz);
    targetObj.updateMatrixWorld();
    dirLightRef.current.position.set(
      px + lighting.sunOffset[0],
      lighting.sunOffset[1],
      pz + lighting.sunOffset[2]
    );
    dirLightRef.current.target = targetObj;
  });

  const sHalf = budget.shadowHalfExtent;

  return (
    <>
      <color attach="background" args={[lighting.bg]} />
      <fog attach="fog" args={[lighting.fogColor, lighting.fogNear, lighting.fogFar]} />

      {showSkyDome && (
        <Sky
          sunPosition={lighting.sunOffset}
          turbidity={weather === 'wet' || lighting.golden > 0.35 ? 8.5 : 4.5}
          rayleigh={lighting.golden > 0.35 ? 2.6 : 1.3}
          mieCoefficient={0.008}
          mieDirectionalG={0.82}
        />
      )}

      <Environment resolution={quality === 'low' ? 128 : 256} frames={1}>
        <Lightformer
          form="rect"
          intensity={0.55 + lighting.daylight * 1.45}
          color={lighting.envSky}
          scale={[60, 60, 1]}
          position={[0, 24, 0]}
          rotation={[Math.PI / 2, 0, 0]}
        />
        <Lightformer
          form="ring"
          intensity={lighting.golden > 0.25 ? 2.8 : 0.9 + lighting.daylight * 0.9}
          color={lighting.golden > 0.25 ? '#ffbe78' : '#ffe4be'}
          scale={18}
          position={lighting.sunOffset}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={0.45 + lighting.daylight * 0.55}
          color={lighting.envHorizon}
          scale={[80, 12, 1]}
          position={[0, 4, -30]}
        />
        <Lightformer
          form="rect"
          intensity={0.4 + lighting.daylight * 0.45}
          color={lighting.envHorizon}
          scale={[80, 12, 1]}
          position={[0, 4, 30]}
          rotation={[0, Math.PI, 0]}
        />
      </Environment>

      <hemisphereLight args={[lighting.hemiSky, lighting.hemiGround, lighting.hemiIntensity]} />

      <primitive object={targetObj} />
      <directionalLight
        ref={dirLightRef}
        position={lighting.sunOffset}
        color={lighting.sunColor}
        intensity={lighting.sunIntensity}
        castShadow
        shadow-mapSize={[shadowSize, shadowSize]}
        shadow-camera-left={-sHalf}
        shadow-camera-right={sHalf}
        shadow-camera-top={sHalf}
        shadow-camera-bottom={-sHalf}
        shadow-camera-near={1}
        shadow-camera-far={125}
        shadow-bias={-0.0001}
        shadow-normalBias={0.05}
      />
    </>
  );
}
