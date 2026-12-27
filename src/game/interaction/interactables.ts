import { InteractableItem } from './types';

class InteractableRegistry {
  private items = new Map<string, InteractableItem>();

  register(item: InteractableItem): () => void {
    this.items.set(item.id, item);
    return () => {
      this.items.delete(item.id);
    };
  }

  findNearest(
    px: number,
    py: number,
    pz: number,
    forwardX: number,
    forwardZ: number
  ): InteractableItem | null {
    let best: InteractableItem | null = null;
    let bestScore = Number.POSITIVE_INFINITY;

    this.items.forEach((item) => {
      const dx = item.position[0] - px;
      const dy = item.position[1] - py;
      const dz = item.position[2] - pz;
      const horizDist = Math.hypot(dx, dz);

      if (horizDist > item.radius || Math.abs(dy) > 2.4) return;

      // Slightly favor objects in front of the player when two interactables overlap.
      let facingPenalty = 0;
      if (horizDist > 0.05) {
        const dot = (dx / horizDist) * forwardX + (dz / horizDist) * forwardZ;
        facingPenalty = (1 - dot) * 0.45;
      }

      const score = horizDist + facingPenalty;
      if (score < bestScore) {
        bestScore = score;
        best = item;
      }
    });

    return best;
  }
}

export const interactableRegistry = new InteractableRegistry();
