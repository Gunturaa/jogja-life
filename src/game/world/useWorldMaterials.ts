import { useEffect, useMemo } from 'react';
import { useTexture } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { TEXTURE_PATHS } from '../core/config';
import { WeatherMode } from '../core/gameStore';

function configureRepeat(
  tex: THREE.Texture,
  rx: number,
  ry: number,
  anisotropy: number,
  isColor: boolean
) {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  tex.anisotropy = anisotropy;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
}

function createAsphaltMaps(anisotropy: number) {
  const size = 1024;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d');

  if (cCtx && rCtx) {
    // Base weathered dark tropical asphalt
    cCtx.fillStyle = '#333538';
    cCtx.fillRect(0, 0, size, size);

    // Roughness base: lighter = rougher, darker = wetter/slicker
    rCtx.fillStyle = '#b0b0b0';
    rCtx.fillRect(0, 0, size, size);

    // Subtle tire wear ruts along both lanes
    const laneRuts = [0.22, 0.36, 0.64, 0.78];
    for (const yNorm of laneRuts) {
      const gradC = cCtx.createLinearGradient(0, (yNorm - 0.06) * size, 0, (yNorm + 0.06) * size);
      gradC.addColorStop(0, 'rgba(20,22,24,0)');
      gradC.addColorStop(0.5, 'rgba(20,22,24,0.28)');
      gradC.addColorStop(1, 'rgba(20,22,24,0)');
      cCtx.fillStyle = gradC;
      cCtx.fillRect(0, (yNorm - 0.06) * size, size, size * 0.12);

      // Tire ruts hold thin water film so they reflect slightly more
      const gradR = rCtx.createLinearGradient(0, (yNorm - 0.06) * size, 0, (yNorm + 0.06) * size);
      gradR.addColorStop(0, 'rgba(40,40,40,0)');
      gradR.addColorStop(0.5, 'rgba(35,35,35,0.55)');
      gradR.addColorStop(1, 'rgba(40,40,40,0)');
      rCtx.fillStyle = gradR;
      rCtx.fillRect(0, (yNorm - 0.06) * size, size, size * 0.12);
    }

    // Organic damp blotches in roughness map for realistic non-uniform wetness
    for (let i = 0; i < 65; i++) {
      const h1 = Math.sin(i * 127.1 + 3.1) * 43758.5453;
      const h2 = Math.sin(i * 269.5 + 1.7) * 29731.1357;
      const h3 = Math.sin(i * 419.2 + 5.3) * 19283.471;
      const cx = (h1 - Math.floor(h1)) * size;
      const cy = (h2 - Math.floor(h2)) * size;
      const radius = 38 + (h3 - Math.floor(h3)) * 110;
      const blotch = rCtx.createRadialGradient(cx, cy, 4, cx, cy, radius);
      blotch.addColorStop(0, 'rgba(22, 22, 22, 0.72)');
      blotch.addColorStop(0.6, 'rgba(55, 55, 55, 0.35)');
      blotch.addColorStop(1, 'rgba(176, 176, 176, 0)');
      rCtx.fillStyle = blotch;
      rCtx.beginPath();
      rCtx.arc(cx, cy, radius, 0, Math.PI * 2);
      rCtx.fill();
    }

    // Mineral aggregate speckles
    for (let i = 0; i < 24000; i++) {
      const rx = Math.sin(i * 12.9898 + 0.4) * 43758.5453;
      const ry = Math.sin(i * 78.233 + 2.7) * 29731.1357;
      const x = Math.floor((rx - Math.floor(rx)) * size);
      const y = Math.floor((ry - Math.floor(ry)) * size);
      const light = i % 3 === 0;
      cCtx.fillStyle = light ? 'rgba(180,178,170,0.08)' : 'rgba(12,13,15,0.16)';
      cCtx.fillRect(x, y, 2, 2);
    }

    // Road shoulder markings (slightly weathered Jogja white paint)
    cCtx.fillStyle = 'rgba(224, 218, 206, 0.85)';
    cCtx.fillRect(0, 34, size, 14);
    cCtx.fillRect(0, size - 48, size, 14);

    // Dashed yellow center line
    cCtx.fillStyle = 'rgba(222, 172, 62, 0.88)';
    for (let x = 28; x < size; x += 256) {
      cCtx.fillRect(x, size / 2 - 9, 132, 18);
    }
  }

  const colorMap = new THREE.CanvasTexture(colorCanvas);
  configureRepeat(colorMap, 12, 1, anisotropy, true);

  const roughMap = new THREE.CanvasTexture(roughCanvas);
  configureRepeat(roughMap, 12, 1, anisotropy, false);

  return { colorMap, roughMap };
}

function createIntersectionMaps(anisotropy: number) {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#333538';
    ctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 9000; i++) {
      const rx = Math.sin(i * 17.13 + 0.2) * 43758.5453;
      const ry = Math.sin(i * 63.71 + 1.9) * 29731.1357;
      const x = Math.floor((rx - Math.floor(rx)) * size);
      const y = Math.floor((ry - Math.floor(ry)) * size);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(180,176,168,0.07)' : 'rgba(10,12,14,0.14)';
      ctx.fillRect(x, y, 2, 2);
    }

    // Zebra crosswalk stripes on all 4 approaches
    ctx.fillStyle = 'rgba(224, 219, 208, 0.84)';
    const stripeCount = 7;
    const stripeSpacing = 54;
    const start = (size - (stripeCount - 1) * stripeSpacing) / 2 - 12;
    for (let i = 0; i < stripeCount; i++) {
      const pos = start + i * stripeSpacing;
      ctx.fillRect(pos, 18, 24, 72);
      ctx.fillRect(pos, size - 90, 24, 72);
      ctx.fillRect(18, pos, 72, 24);
      ctx.fillRect(size - 90, pos, 72, 24);
    }
  }

  const map = new THREE.CanvasTexture(canvas);
  map.anisotropy = anisotropy;
  map.colorSpace = THREE.SRGBColorSpace;
  map.needsUpdate = true;
  return map;
}

export function useWorldMaterials(weather: WeatherMode) {
  const { gl } = useThree();
  const anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy());

  const textures = useTexture({
    paveColor: TEXTURE_PATHS.concretePavement.color,
    paveNormal: TEXTURE_PATHS.concretePavement.normal,
    paveArm: TEXTURE_PATHS.concretePavement.arm,
    wornColor: TEXTURE_PATHS.concreteWorn.color,
    wornNormal: TEXTURE_PATHS.concreteWorn.normal,
    wornArm: TEXTURE_PATHS.concreteWorn.arm,
    grassColor: TEXTURE_PATHS.grass.color,
    grassNormal: TEXTURE_PATHS.grass.normal,
    grassArm: TEXTURE_PATHS.grass.arm,
    wallColor: TEXTURE_PATHS.plasterWall.color,
    wallNormal: TEXTURE_PATHS.plasterWall.normal,
    wallArm: TEXTURE_PATHS.plasterWall.arm,
    roofColor: TEXTURE_PATHS.roofTiles.color,
    roofNormal: TEXTURE_PATHS.roofTiles.normal,
    roofArm: TEXTURE_PATHS.roofTiles.arm,
    malioboroColor: TEXTURE_PATHS.malioboroPaver.color,
    malioboroNormal: TEXTURE_PATHS.malioboroPaver.normal,
    malioboroArm: TEXTURE_PATHS.malioboroPaver.arm,
    tuguColor: TEXTURE_PATHS.tuguStone.color,
    tuguNormal: TEXTURE_PATHS.tuguStone.normal,
    tuguArm: TEXTURE_PATHS.tuguStone.arm,
  });

  const asphaltMaps = useMemo(() => createAsphaltMaps(anisotropy), [anisotropy]);
  const intersectionMap = useMemo(() => createIntersectionMaps(anisotropy), [anisotropy]);

  useEffect(() => {
    configureRepeat(textures.paveColor, 26, 26, anisotropy, true);
    configureRepeat(textures.paveNormal, 26, 26, anisotropy, false);
    configureRepeat(textures.paveArm, 26, 26, anisotropy, false);

    configureRepeat(textures.wornColor, 12, 2, anisotropy, true);
    configureRepeat(textures.wornNormal, 12, 2, anisotropy, false);
    configureRepeat(textures.wornArm, 12, 2, anisotropy, false);

    configureRepeat(textures.grassColor, 22, 22, anisotropy, true);
    configureRepeat(textures.grassNormal, 22, 22, anisotropy, false);
    configureRepeat(textures.grassArm, 22, 22, anisotropy, false);

    configureRepeat(textures.wallColor, 16, 1.5, anisotropy, true);
    configureRepeat(textures.wallNormal, 16, 1.5, anisotropy, false);
    configureRepeat(textures.wallArm, 16, 1.5, anisotropy, false);

    configureRepeat(textures.roofColor, 18, 1, anisotropy, true);
    configureRepeat(textures.roofNormal, 18, 1, anisotropy, false);
    configureRepeat(textures.roofArm, 18, 1, anisotropy, false);

    configureRepeat(textures.malioboroColor, 4, 24, anisotropy, true);
    configureRepeat(textures.malioboroNormal, 4, 24, anisotropy, false);
    configureRepeat(textures.malioboroArm, 4, 24, anisotropy, false);

    configureRepeat(textures.tuguColor, 2, 2, anisotropy, true);
    configureRepeat(textures.tuguNormal, 2, 2, anisotropy, false);
    configureRepeat(textures.tuguArm, 2, 2, anisotropy, false);
  }, [textures, anisotropy]);

  const wetness = weather === 'rain' ? 1.0 : weather === 'wet' ? 0.85 : 0.0;

  return {
    wetness,
    textures,
    asphaltMaps,
    intersectionMap,
  };
}
