export type CorridorStyle = 'ringroad' | 'arterial' | 'malioboro' | 'anggajaya';

export interface RoadChunkDef {
  id: string;
  streetName: string;
  axis: 'x' | 'z';
  style: CorridorStyle;
  centerX: number;
  centerZ: number;
  length: number;
  width: number;
  seed: number;
  hasJpo?: boolean;
  skipSide?: 'pos' | 'neg' | 'both';
}

export interface LandmarkHubDef {
  id:
    | 'terminal-cc'
    | 'pakuwon-mall'
    | 'kentungan'
    | 'balairung-ugm'
    | 'bundaran-ugm'
    | 'colombo-gejayan'
    | 'tugu-jogja'
    | 'malioboro-heart';
  name: string;
  shortName: string;
  areaTag: string;
  x: number;
  z: number;
  spawnPos: [number, number, number];
  spawnYaw: number;
}

/**
 * Exact 1:1 meter-scale Yogyakarta landmarks calibrated from OpenStreetMap GPS coordinates
 * with Simpang Empat Condongcatur anchored at (x = 18.5, z = 7.2).
 * Axis convention: -Z = North (Merapi / Terminal CC), +Z = South (UGM / Tugu / Malioboro),
 * +X = East (Pakuwon / Maguwoharjo), -X = West (Kentungan / Jakal / Tugu).
 */
export const JOGJA_HUBS: LandmarkHubDef[] = [
  {
    id: 'terminal-cc',
    name: 'Terminal Condongcatur (Jl. Anggajaya I)',
    shortName: 'Terminal CC',
    areaTag: 'Utara · 250m',
    x: 18.5,
    z: -245,
    spawnPos: [16.8, 0.22, -222],
    spawnYaw: Math.PI,
  },
  {
    id: 'pakuwon-mall',
    name: 'Pakuwon Mall Yogyakarta',
    shortName: 'Pakuwon Mall',
    areaTag: 'Ringroad Tmr · 340m',
    x: 340,
    z: 7.2,
    spawnPos: [316, 0.22, 12.2],
    spawnYaw: 0.72,
  },
  {
    id: 'kentungan',
    name: 'Simpang Kentungan (Ringroad × Jakal)',
    shortName: 'Kentungan',
    areaTag: 'Ringroad Brt · 1.5km',
    x: -1460,
    z: 7.2,
    spawnPos: [-1432, 0.22, 11.2],
    spawnYaw: -Math.PI / 2,
  },
  {
    id: 'balairung-ugm',
    name: 'Balairung & Gedung Pusat UGM',
    shortName: 'Kampus UGM',
    areaTag: 'Jakal · 2.4km',
    x: -1460,
    z: 1270,
    spawnPos: [-1462.2, 0.22, 1252],
    spawnYaw: -0.62,
  },
  {
    id: 'bundaran-ugm',
    name: 'Bundaran UGM',
    shortName: 'Bundaran UGM',
    areaTag: 'UGM · 2.9km',
    x: -1460,
    z: 1935,
    spawnPos: [-1462.2, 0.22, 1902],
    spawnYaw: 0,
  },
  {
    id: 'colombo-gejayan',
    name: 'Simpang Gejayan × Jl. Colombo',
    shortName: 'Gejayan',
    areaTag: 'Affandi · 1.9km',
    x: 18.5,
    z: 1935,
    spawnPos: [16.2, 0.22, 1910],
    spawnYaw: 0,
  },
  {
    id: 'tugu-jogja',
    name: 'Monumen Tugu Yogyakarta (Pal Putih)',
    shortName: 'Tugu Jogja',
    areaTag: 'Pusat Kota · 4.1km',
    x: -2380,
    z: 2680,
    spawnPos: [-2380, 0.22, 2652],
    spawnYaw: 0,
  },
  {
    id: 'malioboro-heart',
    name: 'Koridor Jl. Malioboro Yogyakarta',
    shortName: 'Malioboro',
    areaTag: 'Pusat Kota · 5.0km',
    x: -2380,
    z: 3560,
    spawnPos: [-2380, 0.22, 3510],
    spawnYaw: 0,
  },
];

function buildAxisChunks(opts: {
  prefix: string;
  streetName: string;
  axis: 'x' | 'z';
  style: CorridorStyle;
  fixedCoord: number;
  start: number;
  end: number;
  chunkLen: number;
  width: number;
  seedOffset: number;
  jpoIndices?: number[];
  skipNearCoords?: number[];
}): RoadChunkDef[] {
  const dir = opts.end >= opts.start ? 1 : -1;
  const totalLen = Math.abs(opts.end - opts.start);
  const count = Math.max(1, Math.ceil(totalLen / opts.chunkLen));
  const step = totalLen / count;
  const out: RoadChunkDef[] = [];

  for (let i = 0; i < count; i++) {
    const mid = opts.start + dir * (i + 0.5) * step;
    const isNearLandmark = (opts.skipNearCoords ?? []).some((c) => Math.abs(mid - c) < 75);
    out.push({
      id: `${opts.prefix}-${i}`,
      streetName: opts.streetName,
      axis: opts.axis,
      style: opts.style,
      centerX: opts.axis === 'x' ? mid : opts.fixedCoord,
      centerZ: opts.axis === 'z' ? mid : opts.fixedCoord,
      length: step + 0.6,
      width: opts.width,
      seed: opts.seedOffset + i * 37,
      hasJpo: (opts.jpoIndices ?? []).includes(i),
      skipSide: isNearLandmark ? 'both' : undefined,
    });
  }
  return out;
}

export const JOGJA_ROAD_CHUNKS: RoadChunkDef[] = [
  // 1. Jl. Anggajaya I: North from Condongcatur edge (z=-60) to Terminal Condongcatur (z=-240)
  ...buildAxisChunks({
    prefix: 'anggajaya',
    streetName: 'JL. ANGGAJAYA I · TERMINAL CC',
    axis: 'z',
    style: 'anggajaya',
    fixedCoord: 18.5,
    start: -60,
    end: -240,
    chunkLen: 180,
    width: 10.0,
    seedOffset: 101,
  }),

  // 2. Jl. Padjajaran (Ringroad Utara Timur): East from Condongcatur edge (x=+60) past Pakuwon Mall to x=+440
  ...buildAxisChunks({
    prefix: 'rr-east',
    streetName: 'JL. PADJAJARAN (RINGROAD TIMUR)',
    axis: 'x',
    style: 'ringroad',
    fixedCoord: 7.2,
    start: 60,
    end: 440,
    chunkLen: 190,
    width: 18.4,
    seedOffset: 201,
    jpoIndices: [0],
    skipNearCoords: [340],
  }),

  // 3. Jl. Padjajaran (Ringroad Utara Barat): 1.4 km West from Condongcatur edge (x=-60) to Simpang Kentungan (x=-1460)
  ...buildAxisChunks({
    prefix: 'rr-west',
    streetName: 'JL. PADJAJARAN (RINGROAD UTARA)',
    axis: 'x',
    style: 'ringroad',
    fixedCoord: 7.2,
    start: -60,
    end: -1460,
    chunkLen: 175,
    width: 18.4,
    seedOffset: 301,
    jpoIndices: [3],
  }),

  // 4. Jl. Kaliurang (Jakal): 1.93 km South from Simpang Kentungan (z=16) to Bundaran UGM (z=1920)
  ...buildAxisChunks({
    prefix: 'jakal',
    streetName: 'JL. KALIURANG (JAKAL)',
    axis: 'z',
    style: 'arterial',
    fixedCoord: -1460,
    start: 16,
    end: 1916,
    chunkLen: 190,
    width: 11.0,
    seedOffset: 401,
    skipNearCoords: [1270],
  }),

  // 5. Jl. Affandi (Gejayan): 1.87 km South from Condongcatur edge (z=60) to Simpang Colombo (z=1935)
  ...buildAxisChunks({
    prefix: 'gejayan',
    streetName: 'JL. AFFANDI (GEJAYAN)',
    axis: 'z',
    style: 'arterial',
    fixedCoord: 18.5,
    start: 60,
    end: 1935,
    chunkLen: 188,
    width: 10.6,
    seedOffset: 501,
  }),

  // 6. Jl. Colombo: 1.48 km West from Simpang Gejayan (x=18.5) to Bundaran UGM (x=-1440)
  ...buildAxisChunks({
    prefix: 'colombo',
    streetName: 'JL. COLOMBO · KAMPUS',
    axis: 'x',
    style: 'arterial',
    fixedCoord: 1935,
    start: 14,
    end: -1438,
    chunkLen: 182,
    width: 10.6,
    seedOffset: 601,
  }),

  // 7. Jl. Cik Di Tiro: 745 m South from Bundaran UGM (z=1955) to Jl. Jend. Sudirman (z=2680)
  ...buildAxisChunks({
    prefix: 'cikditiro',
    streetName: 'JL. CIK DI TIRO',
    axis: 'z',
    style: 'arterial',
    fixedCoord: -1460,
    start: 1955,
    end: 2680,
    chunkLen: 182,
    width: 10.6,
    seedOffset: 701,
  }),

  // 8. Jl. Jenderal Sudirman: 920 m West from Cik Di Tiro (x=-1460) to Tugu Jogja (x=-2362)
  ...buildAxisChunks({
    prefix: 'sudirman',
    streetName: 'JL. JEND. SUDIRMAN',
    axis: 'x',
    style: 'arterial',
    fixedCoord: 2680,
    start: -1460,
    end: -2362,
    chunkLen: 180,
    width: 11.4,
    seedOffset: 801,
  }),

  // 9. Jl. P. Mangkubumi -> Koridor Malioboro: 1.1 km South from Tugu Jogja (z=2698) to Malioboro (z=3780)
  ...buildAxisChunks({
    prefix: 'malioboro',
    streetName: 'JL. P. MANGKUBUMI · MALIOBORO',
    axis: 'z',
    style: 'malioboro',
    fixedCoord: -2380,
    start: 2698,
    end: 3780,
    chunkLen: 180,
    width: 10.0,
    seedOffset: 901,
  }),

  // 10. Jl. A.M. Sangaji (North arm of 4-way Simpang Tugu Jogja)
  ...buildAxisChunks({
    prefix: 'sangaji',
    streetName: 'JL. A.M. SANGAJI · TUGU',
    axis: 'z',
    style: 'arterial',
    fixedCoord: -2380,
    start: 2662,
    end: 2510,
    chunkLen: 152,
    width: 11.0,
    seedOffset: 951,
  }),

  // 11. Jl. Pangeran Diponegoro (West arm of 4-way Simpang Tugu Jogja)
  ...buildAxisChunks({
    prefix: 'diponegoro',
    streetName: 'JL. P. DIPONEGORO · TUGU',
    axis: 'x',
    style: 'arterial',
    fixedCoord: 2680,
    start: -2398,
    end: -2550,
    chunkLen: 152,
    width: 11.4,
    seedOffset: 981,
  }),
];

/**
 * Determine the real Yogyakarta street/district name for the player's current 1:1 (x, z) position.
 */
export function resolveJogjaStreetName(x: number, z: number, insideKos: boolean): string {
  if (insideKos) return 'KAMAR KOS CONDONGCATUR';

  if (Math.hypot(x - 18.5, z - 7.2) < 16) return 'SIMPANG EMPAT CONDONGCATUR';
  if (Math.hypot(x - 18.5, z + 245) < 55) return 'TERMINAL CONDONGCATUR';
  if (Math.hypot(x - 340, z - 20) < 95) return 'PAKUWON MALL · RINGROAD TIMUR';
  if (Math.hypot(x + 1460, z - 7.2) < 42) return 'SIMPANG KENTUNGAN (JAKAL)';
  if (Math.hypot(x + 1460, z - 1270) < 110) return 'BALAIRUNG & KAMPUS UGM';
  if (Math.hypot(x + 1460, z - 1935) < 70) return 'BUNDARAN UGM';
  if (Math.hypot(x - 18.5, z - 1935) < 45) return 'SIMPANG GEJAYAN · COLOMBO';
  if (Math.hypot(x + 2380, z - 2680) < 55) return 'TUGU PAL PUTIH YOGYAKARTA';
  if (Math.abs(x + 2380) < 42 && z < 2665 && z > 2480) return 'JL. A.M. SANGAJI';
  if (Math.abs(z - 2680) < 42 && x < -2395 && x > -2580) return 'JL. P. DIPONEGORO';
  if (Math.abs(x + 2380) < 55 && z > 3220) return 'KORIDOR JL. MALIOBORO';
  if (Math.abs(x + 2380) < 55 && z > 2690) return 'JL. P. MANGKUBUMI';
  if (Math.abs(z - 2680) < 45 && x < -1420) return 'JL. JEND. SUDIRMAN';
  if (Math.abs(x + 1460) < 45 && z > 1950) return 'JL. CIK DI TIRO';
  if (Math.abs(z - 1935) < 45 && x > -1450 && x < 45) return 'JL. COLOMBO';
  if (Math.abs(x + 1460) < 55 && z > 20 && z < 1920) return 'JL. KALIURANG (JAKAL)';
  if (Math.abs(x - 18.5) < 45 && z > 20 && z < 1920) return 'JL. AFFANDI (GEJAYAN)';
  if (Math.abs(x - 18.5) < 45 && z < -20) return 'JL. ANGGAJAYA I';
  if (Math.abs(z - 7.2) < 48) return 'JL. PADJAJARAN (RINGROAD UTARA)';

  return 'SLEMAN · YOGYAKARTA';
}
