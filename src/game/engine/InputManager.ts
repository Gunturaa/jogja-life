export interface KeyBindings {
  forward: string[];
  backward: string[];
  left: string[];
  right: string[];
  sprint: string[];
  handbrake: string[];
  interact: string[];
  vehicleToggle: string[];
  toggleCamera: string[];
  toggleHeadlight: string[];
  horn: string[];
  turnLeft: string[];
  turnRight: string[];
  cycleWeather: string[];
  toggleStatus: string[];
  toggleJobs: string[];
  toggleMap: string[];
  toggleInventory: string[];
  lookLeft: string[];
  lookRight: string[];
  lookUp: string[];
  lookDown: string[];
}

export const DEFAULT_KEY_BINDINGS: KeyBindings = {
  forward: ['KeyW'],
  backward: ['KeyS'],
  left: ['KeyA'],
  right: ['KeyD'],
  sprint: ['ShiftLeft', 'ShiftRight'],
  handbrake: ['Space'],
  interact: ['KeyE'],
  vehicleToggle: ['KeyF'],
  toggleCamera: ['KeyC'],
  toggleHeadlight: ['KeyL'],
  horn: ['KeyK'],
  turnLeft: ['KeyZ'],
  turnRight: ['KeyX'],
  cycleWeather: ['KeyG'],
  toggleStatus: ['Tab'],
  toggleJobs: ['KeyJ'],
  toggleMap: ['KeyM'],
  toggleInventory: ['KeyI'],
  lookLeft: ['ArrowLeft'],
  lookRight: ['ArrowRight'],
  lookUp: ['ArrowUp'],
  lookDown: ['ArrowDown'],
};

type ActionCallback = () => void;

class InputManager {
  private pressedCodes = new Set<string>();
  private bindings: KeyBindings = DEFAULT_KEY_BINDINGS;
  private lookDeltaX = 0;
  private lookDeltaY = 0;
  private isMouseDragging = false;
  private interactListeners = new Set<ActionCallback>();
  private vehicleListeners = new Set<ActionCallback>();
  private cameraListeners = new Set<ActionCallback>();
  private headlightListeners = new Set<ActionCallback>();
  private hornListeners = new Set<ActionCallback>();
  private turnLeftListeners = new Set<ActionCallback>();
  private turnRightListeners = new Set<ActionCallback>();
  private weatherListeners = new Set<ActionCallback>();
  private statusListeners = new Set<ActionCallback>();
  private jobsListeners = new Set<ActionCallback>();
  private mapListeners = new Set<ActionCallback>();
  private inventoryListeners = new Set<ActionCallback>();
  private attached = false;

  attach(): () => void {
    if (this.attached) return () => {};
    this.attached = true;

    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    window.addEventListener('mousemove', this.handleMouseMove);
    window.addEventListener('mouseup', this.handleMouseUp);

    return () => {
      this.attached = false;
      window.removeEventListener('keydown', this.handleKeyDown);
      window.removeEventListener('keyup', this.handleKeyUp);
      window.removeEventListener('blur', this.handleBlur);
      window.removeEventListener('mousemove', this.handleMouseMove);
      window.removeEventListener('mouseup', this.handleMouseUp);
      this.pressedCodes.clear();
      this.isMouseDragging = false;
    };
  }

  startCanvasDrag(): void {
    this.isMouseDragging = true;
  }

  onInteract(cb: ActionCallback): () => void {
    this.interactListeners.add(cb);
    return () => this.interactListeners.delete(cb);
  }

  onVehicleToggle(cb: ActionCallback): () => void {
    this.vehicleListeners.add(cb);
    return () => this.vehicleListeners.delete(cb);
  }

  onToggleCamera(cb: ActionCallback): () => void {
    this.cameraListeners.add(cb);
    return () => this.cameraListeners.delete(cb);
  }

  onToggleHeadlight(cb: ActionCallback): () => void {
    this.headlightListeners.add(cb);
    return () => this.headlightListeners.delete(cb);
  }

  onHorn(cb: ActionCallback): () => void {
    this.hornListeners.add(cb);
    return () => this.hornListeners.delete(cb);
  }

  onTurnLeft(cb: ActionCallback): () => void {
    this.turnLeftListeners.add(cb);
    return () => this.turnLeftListeners.delete(cb);
  }

  onTurnRight(cb: ActionCallback): () => void {
    this.turnRightListeners.add(cb);
    return () => this.turnRightListeners.delete(cb);
  }

  onCycleWeather(cb: ActionCallback): () => void {
    this.weatherListeners.add(cb);
    return () => this.weatherListeners.delete(cb);
  }

  onToggleStatus(cb: ActionCallback): () => void {
    this.statusListeners.add(cb);
    return () => this.statusListeners.delete(cb);
  }

  onToggleJobs(cb: ActionCallback): () => void {
    this.jobsListeners.add(cb);
    return () => this.jobsListeners.delete(cb);
  }

  onToggleMap(cb: ActionCallback): () => void {
    this.mapListeners.add(cb);
    return () => this.mapListeners.delete(cb);
  }

  onToggleInventory(cb: ActionCallback): () => void {
    this.inventoryListeners.add(cb);
    return () => this.inventoryListeners.delete(cb);
  }

  isActionPressed(action: keyof KeyBindings): boolean {
    const codes = this.bindings[action];
    for (let i = 0; i < codes.length; i++) {
      if (this.pressedCodes.has(codes[i])) return true;
    }
    return false;
  }

  consumeLookDelta(): { x: number; y: number } {
    const delta = { x: this.lookDeltaX, y: this.lookDeltaY };
    this.lookDeltaX = 0;
    this.lookDeltaY = 0;
    return delta;
  }

  private matches(action: keyof KeyBindings, code: string): boolean {
    return this.bindings[action].includes(code);
  }

  private isTypingInControl(target: EventTarget | null): boolean {
    if (!(target instanceof HTMLElement)) return false;
    const tag = target.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
  }

  private handleKeyDown = (event: KeyboardEvent): void => {
    if (this.isTypingInControl(event.target)) return;

    this.pressedCodes.add(event.code);

    if (event.repeat) return;

    if (this.matches('toggleStatus', event.code)) {
      event.preventDefault();
      this.statusListeners.forEach((cb) => cb());
    } else if (this.matches('toggleJobs', event.code)) {
      this.jobsListeners.forEach((cb) => cb());
    } else if (this.matches('toggleMap', event.code)) {
      this.mapListeners.forEach((cb) => cb());
    } else if (this.matches('toggleInventory', event.code)) {
      this.inventoryListeners.forEach((cb) => cb());
    } else if (this.matches('interact', event.code)) {
      this.interactListeners.forEach((cb) => cb());
    } else if (this.matches('vehicleToggle', event.code)) {
      this.vehicleListeners.forEach((cb) => cb());
    } else if (this.matches('toggleCamera', event.code)) {
      this.cameraListeners.forEach((cb) => cb());
    } else if (this.matches('toggleHeadlight', event.code)) {
      this.headlightListeners.forEach((cb) => cb());
    } else if (this.matches('horn', event.code)) {
      this.hornListeners.forEach((cb) => cb());
    } else if (this.matches('turnLeft', event.code)) {
      this.turnLeftListeners.forEach((cb) => cb());
    } else if (this.matches('turnRight', event.code)) {
      this.turnRightListeners.forEach((cb) => cb());
    } else if (this.matches('cycleWeather', event.code)) {
      this.weatherListeners.forEach((cb) => cb());
    }
  };

  private handleKeyUp = (event: KeyboardEvent): void => {
    this.pressedCodes.delete(event.code);
  };

  private handleBlur = (): void => {
    this.pressedCodes.clear();
    this.isMouseDragging = false;
  };

  private handleMouseMove = (event: MouseEvent): void => {
    const pointerLocked = document.pointerLockElement !== null;
    if (!pointerLocked && !this.isMouseDragging) return;

    const dx = Math.max(-120, Math.min(120, event.movementX));
    const dy = Math.max(-120, Math.min(120, event.movementY));
    this.lookDeltaX += dx;
    this.lookDeltaY += dy;
  };

  private handleMouseUp = (): void => {
    this.isMouseDragging = false;
  };
}

export const inputManager = new InputManager();
