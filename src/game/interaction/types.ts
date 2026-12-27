export interface InteractableItem {
  id: string;
  title: string;
  getVerb: () => string;
  position: [number, number, number];
  radius: number;
  onInteract: () => void;
}
