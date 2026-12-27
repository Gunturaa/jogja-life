import { GraphicsQuality } from '../core/gameStore';

export type CullTier = 'prop' | 'medium' | 'building' | 'always';

export interface DrawDistanceBudget {
  cameraFar: number;
  fogNear: number;
  fogFar: number;
  propMaxDist: number;
  mediumMaxDist: number;
  buildingMaxDist: number;
  npcMaxDist: number;
  trafficMaxDist: number;
  shadowHalfExtent: number;
  labelMeters: number;
}

export const DRAW_DISTANCE_BUDGETS: Record<GraphicsQuality, DrawDistanceBudget> = {
  low: {
    cameraFar: 62,
    fogNear: 20,
    fogFar: 56,
    propMaxDist: 26,
    mediumMaxDist: 40,
    buildingMaxDist: 56,
    npcMaxDist: 34,
    trafficMaxDist: 48,
    shadowHalfExtent: 22,
    labelMeters: 56,
  },
  medium: {
    cameraFar: 116,
    fogNear: 36,
    fogFar: 108,
    propMaxDist: 52,
    mediumMaxDist: 78,
    buildingMaxDist: 108,
    npcMaxDist: 66,
    trafficMaxDist: 92,
    shadowHalfExtent: 38,
    labelMeters: 108,
  },
  high: {
    cameraFar: 225,
    fogNear: 56,
    fogFar: 205,
    propMaxDist: 92,
    mediumMaxDist: 138,
    buildingMaxDist: 200,
    npcMaxDist: 118,
    trafficMaxDist: 168,
    shadowHalfExtent: 54,
    labelMeters: 200,
  },
};

export function getCullDistance(quality: GraphicsQuality, tier: CullTier): number {
  const b = DRAW_DISTANCE_BUDGETS[quality];
  if (tier === 'prop') return b.propMaxDist;
  if (tier === 'medium') return b.mediumMaxDist;
  if (tier === 'building') return b.buildingMaxDist;
  return 9999;
}
