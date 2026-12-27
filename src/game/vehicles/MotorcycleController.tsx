import React, { Component, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { CuboidCollider, RapierRigidBody, RigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import { ASSET_PATHS, VEHICLE_CONFIG } from '../core/config';
import { getRxKingPaint, RxKingPaintId } from '../../data/items/items';
import { runtimeSim, useGameStore } from '../core/gameStore';
import { inputManager } from '../engine/InputManager';
import { soundEngine } from '../audio/SoundEngine';
import { interactableRegistry } from '../interaction/interactables';
import { getRouteById, useJobStore } from '../jobs/jobStore';
import { PillionPassenger } from '../jobs/OjolPassengerMesh';
import { useLifeStore } from '../life/lifeStore';
import { PlayerModel } from '../player/PlayerModel';

let motoReported = false;

const RX_KING_SCALE = 0.445;

function normalizeNodeName(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]/g, '');
}

// Normalized node names matching Three.js GLTFLoader sanitized names for RX-King steering & wheels.
const REAR_WHEEL_NODES = new Set(
  ['Rear wheel_3', 'Rear wheel.001_2', 'Rear wheel.002_1', 'BezierCircle.003_102'].map(
    normalizeNodeName
  )
);

const FRONT_WHEEL_NODES = new Set(
  ['Front wheel_32', 'BezierCircle.004_103'].map(normalizeNodeName)
);

// Glossy fuel tank, side covers, and front fender painted at Bengkel Pak Budi.
const PAINTABLE_BODY_NODES = new Set(
  ['BezierCurve.003_87', 'Circle_82', 'Plane.006_9', 'Circle.004_78'].map(normalizeNodeName)
);

const STEERING_ASSEMBLY_NODES = new Set(
  [
    'Handle.001_31',
    'front suspension.002_34',
    'front suspension.003_33',
    'Plane.004_11',
    'Plane.005_10',
    'Cylinder.005_61',
    'Cylinder.006_60',
    'Cylinder.007_59',
    'Cylinder.009_57',
    'Cylinder.010_56',
    'Cylinder.020_46',
    'Cylinder.021_45',
    'Cylinder.022_44',
    'Cube_76',
    'Cube.001_75',
    'Cube.002_74',
    'Cube.003_73',
    'Cube.004_72',
    'Cube.008_68',
    'Cube.009_67',
    'Circle.004_78',
    'pPipe35_6',
    'pCylinder31_13',
    'pCylinder30_14',
    'pCylinder21_15',
    'pCylinder20_16',
    'pCylinder17_17',
    'pCylinder16_18',
    'pCylinder15_19',
    'pCube7_20',
    'pCube6_21',
    'pCube5.001_22',
    'pCube5_23',
    'pCube4.001_24',
    'pCube4_25',
    'pCube3_26',
    'pCube2_27',
    'pCube1_28',
    'BezierCurve.005_99',
    'BezierCurve.009_101',
  ].map(normalizeNodeName)
);

function MotorcyclePlaceholder() {
  return (
    <group>
      <mesh position={[0, 0.55, 0]} castShadow>
        <boxGeometry args={[0.55, 0.55, 1.85]} />
        <meshStandardMaterial color="#1f2428" roughness={0.35} metalness={0.6} />
      </mesh>
      <mesh position={[0, 0.31, 0.64]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.31, 0.31, 0.12, 16]} />
        <meshStandardMaterial color="#18191b" roughness={0.85} />
      </mesh>
      <mesh position={[0, 0.31, -0.63]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.31, 0.31, 0.12, 16]} />
        <meshStandardMaterial color="#18191b" roughness={0.85} />
      </mesh>
    </group>
  );
}

interface RxKingRigProps {
  wheelSpinRef: React.MutableRefObject<number>;
  steerRef: React.MutableRefObject<number>;
  paintId: RxKingPaintId;
  cleanliness: number;
}

const ROAD_DUST_COLOR = new THREE.Color('#5f5549');

function RxKingMesh({ wheelSpinRef, steerRef, paintId, cleanliness }: RxKingRigProps) {
  const { scene } = useGLTF(ASSET_PATHS.motorcycle);

  const rig = useMemo(() => {
    const wrapper = new THREE.Group();
    const copy = scene.clone(true);
    copy.scale.setScalar(RX_KING_SCALE);
    wrapper.add(copy);
    wrapper.updateMatrixWorld(true);

    const paintMat = new THREE.MeshStandardMaterial({
      color: '#14171c',
      roughness: 0.22,
      metalness: 0.34,
    });

    const byNormName = new Map<string, THREE.Object3D>();
    copy.traverse((obj) => {
      if (obj.name) {
        byNormName.set(normalizeNodeName(obj.name), obj);
      }
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });

    // Apply shared repaintable glossy material onto fuel tank, side panels, and front fender.
    PAINTABLE_BODY_NODES.forEach((normName) => {
      const part = byNormName.get(normName);
      if (!part) return;
      part.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          child.material = paintMat;
        }
      });
    });

    // Align tire bottoms cleanly to y = 0 in wrapper space.
    const frontTire =
      byNormName.get(normalizeNodeName('BezierCircle.004_103')) ??
      byNormName.get(normalizeNodeName('Front wheel_32'));
    const rearTire =
      byNormName.get(normalizeNodeName('BezierCircle.003_102')) ??
      byNormName.get(normalizeNodeName('Rear wheel_3'));
    let groundOffsetY = 0.533;
    if (frontTire || rearTire) {
      const tireBox = new THREE.Box3();
      if (frontTire) tireBox.expandByObject(frontTire);
      if (rearTire) tireBox.expandByObject(rearTire);
      if (!tireBox.isEmpty()) {
        groundOffsetY = -tireBox.min.y;
      }
    }
    copy.position.y += groundOffsetY;
    wrapper.updateMatrixWorld(true);

    // Measure exact wheel hub centers in grounded wrapper space.
    const getCenter = (obj: THREE.Object3D | undefined, fallback: THREE.Vector3) => {
      if (!obj) return fallback;
      const box = new THREE.Box3().setFromObject(obj);
      return box.isEmpty() ? fallback : box.getCenter(new THREE.Vector3());
    };

    const rearCenter = getCenter(rearTire, new THREE.Vector3(0, 0.315, -0.63));
    const frontCenter = getCenter(frontTire, new THREE.Vector3(0, 0.315, 0.64));

    const rearWheelPivot = new THREE.Group();
    rearWheelPivot.name = 'rx_rear_wheel_pivot';
    rearWheelPivot.position.copy(rearCenter);
    wrapper.add(rearWheelPivot);

    // Tilted steering head pivot (26 degree RX-King rake angle) so forks & wheel steer around real caster axis.
    const steeringHead = new THREE.Group();
    steeringHead.name = 'rx_steering_head';
    steeringHead.position.set(0, 0.85, 0.34);
    steeringHead.rotation.x = -0.44;
    wrapper.add(steeringHead);

    const steeringTurnGroup = new THREE.Group();
    steeringTurnGroup.name = 'rx_steering_turn';
    steeringHead.add(steeringTurnGroup);

    const frontWheelPivot = new THREE.Group();
    frontWheelPivot.name = 'rx_front_wheel_pivot';
    wrapper.updateMatrixWorld(true);
    const frontCenterInSteer = steeringTurnGroup.worldToLocal(frontCenter.clone());
    frontWheelPivot.position.copy(frontCenterInSteer);
    // Cancel the steering head X-rake on the wheel pivot so wheel rotation.x stays purely horizontal around axle.
    frontWheelPivot.rotation.x = 0.44;
    steeringTurnGroup.add(frontWheelPivot);

    wrapper.updateMatrixWorld(true);

    REAR_WHEEL_NODES.forEach((normName) => {
      const node = byNormName.get(normName);
      if (node) rearWheelPivot.attach(node);
    });

    STEERING_ASSEMBLY_NODES.forEach((normName) => {
      const node = byNormName.get(normName);
      if (node) steeringTurnGroup.attach(node);
    });

    FRONT_WHEEL_NODES.forEach((normName) => {
      const node = byNormName.get(normName);
      if (node) frontWheelPivot.attach(node);
    });

    return {
      wrapper,
      steeringTurnGroup,
      frontWheelPivot,
      rearWheelPivot,
      paintMat,
    };
  }, [scene]);

  useEffect(() => {
    const option = getRxKingPaint(paintId);
    const dirt = Math.max(0, Math.min(1, (100 - cleanliness) / 100));
    const baseColor = new THREE.Color(option.hex);
    baseColor.lerp(ROAD_DUST_COLOR, dirt * 0.28);
    rig.paintMat.color.copy(baseColor);
    rig.paintMat.roughness = 0.16 + dirt * 0.54;
    rig.paintMat.metalness = 0.36 - dirt * 0.24;
    rig.paintMat.needsUpdate = true;
  }, [rig, paintId, cleanliness]);

  useEffect(() => {
    return () => {
      rig.paintMat.dispose();
    };
  }, [rig]);

  useEffect(() => {
    if (!motoReported) {
      motoReported = true;
      useGameStore.getState().registerAssetLoaded();
    }
  }, []);

  useFrame(() => {
    rig.rearWheelPivot.rotation.x = wheelSpinRef.current;
    rig.frontWheelPivot.rotation.x = 0.44 + wheelSpinRef.current;
    rig.steeringTurnGroup.rotation.y = steerRef.current;
  });

  return <primitive object={rig.wrapper} />;
}

// Soft wispy radial smoke texture so 2-stroke exhaust looks airy instead of solid spheres.
function createSmokeTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 60);
    grad.addColorStop(0, 'rgba(208, 220, 232, 0.55)');
    grad.addColorStop(0.42, 'rgba(186, 200, 214, 0.25)');
    grad.addColorStop(1, 'rgba(170, 185, 200, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const SMOKE_COUNT = 14;

function TwoStrokeSmoke({ active }: { active: boolean }) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const smokeTex = useMemo(() => createSmokeTexture(), []);
  const puffs = useMemo(() => {
    return Array.from({ length: SMOKE_COUNT }, (_, i) => ({
      age: (i / SMOKE_COUNT) * 0.9,
      maxAge: 0.65 + (i % 4) * 0.14,
      x: 0,
      y: -20,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
    }));
  }, []);

  useFrame(({ camera }, rawDelta) => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const dt = Math.min(rawDelta, 0.05);

    const vxBike = runtimeSim.vehicle.x;
    const vyBike = runtimeSim.vehicle.y;
    const vzBike = runtimeSim.vehicle.z;
    const yaw = runtimeSim.vehicle.yaw;
    const fwdX = Math.sin(yaw);
    const fwdZ = Math.cos(yaw);
    const rightX = -Math.cos(yaw);
    const rightZ = Math.sin(yaw);

    const exhaustX = vxBike + rightX * 0.24 - fwdX * 0.94;
    const exhaustY = vyBike + 0.36;
    const exhaustZ = vzBike + rightZ * 0.24 - fwdZ * 0.94;

    const throttleBoost = runtimeSim.vehicle.throttle > 0 ? 1.5 : 0.75;

    for (let i = 0; i < SMOKE_COUNT; i++) {
      const p = puffs[i];
      p.age += dt;
      if (p.age >= p.maxAge) {
        p.age = 0;
        if (active) {
          p.x = exhaustX;
          p.y = exhaustY;
          p.z = exhaustZ;
          const jitter = ((i * 37) % 10 - 5) * 0.04;
          p.vx = -fwdX * (1.1 + throttleBoost * 0.85) + jitter;
          p.vy = 0.35 + throttleBoost * 0.25;
          p.vz = -fwdZ * (1.1 + throttleBoost * 0.85) + jitter;
        } else {
          p.y = -20;
        }
      }

      if (p.y > -10) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        p.vx *= 1 - 2.0 * dt;
        p.vz *= 1 - 2.0 * dt;
        const life = p.age / p.maxAge;
        const scale = (0.14 + life * 0.45) * (1 - life * 0.45) * (active ? 1 : 0);
        dummy.position.set(p.x, p.y, p.z);
        dummy.quaternion.copy(camera.quaternion);
        dummy.scale.setScalar(Math.max(0.001, scale));
      } else {
        dummy.position.set(0, -20, 0);
        dummy.scale.setScalar(0.001);
      }
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }

    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, SMOKE_COUNT]} frustumCulled={false}>
      <planeGeometry args={[1, 1]} />
      <meshBasicMaterial
        map={smokeTex}
        transparent
        opacity={0.42}
        depthWrite={false}
      />
    </instancedMesh>
  );
}

class MotoErrorBoundary extends Component<{ children: React.ReactNode }, { hasError: boolean }> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch() {
    useGameStore.getState().registerAssetFailed('Yamaha RX-King');
  }
  render() {
    return this.state.hasError ? <MotorcyclePlaceholder /> : this.props.children;
  }
}

export function MotorcycleController() {
  const bodyRef = useRef<RapierRigidBody>(null);
  const chassisRef = useRef<THREE.Group>(null);
  const riderGroupRef = useRef<THREE.Group>(null);
  const headlightTargetRef = useRef<THREE.Object3D>(null);
  const headlightRef = useRef<THREE.SpotLight>(null);

  const yawRef = useRef<number>(VEHICLE_CONFIG.spawnYaw);
  const speedRef = useRef<number>(0);
  const steerRef = useRef<number>(0);
  const steerNormRef = useRef<number>(0);
  const leanRef = useRef<number>(0);
  const pitchRef = useRef<number>(0);
  const suspBounceRef = useRef<number>(0);
  const wheelSpinRef = useRef<number>(0);
  const mountProgressRef = useRef<number>(1);
  const vibeTimeRef = useRef<number>(0);
  const fuelAccumRef = useRef<number>(0);
  const condWearAccumRef = useRef<number>(0);
  const dirtAccumRef = useRef<number>(0);
  const lowFuelNotifiedRef = useRef<boolean>(false);
  const blinkTimerRef = useRef<number>(0);
  const blinkOnRef = useRef<boolean>(false);
  const [blinkVisible, setBlinkVisible] = useState(false);

  const controlMode = useGameStore((s) => s.controlMode);
  const cameraMode = useGameStore((s) => s.cameraMode);
  const headlightOn = useGameStore((s) => s.headlightOn);
  const turnSignal = useGameStore((s) => s.turnSignal);
  const weather = useGameStore((s) => s.weather);
  const vehiclePaintId = useLifeStore((s) => s.vehiclePaintId);
  const vehicleCleanliness = useLifeStore((s) => s.vehicleCleanliness);
  const activeJob = useJobStore((s) => s.activeJob);
  const activeRoute = activeJob ? getRouteById(activeJob.routeId) : undefined;
  const hasPillionPassenger =
    activeJob?.stage === 'dropoff' && activeRoute?.jobType === 'ojol';
  const isRiding = controlMode === 'vehicle';
  const [riderAnimState, setRiderAnimState] = useState<'walk' | 'sit'>('sit');

  useEffect(() => {
    if (isRiding) {
      mountProgressRef.current = 0;
      setRiderAnimState('walk');
      const timer = window.setTimeout(() => {
        setRiderAnimState('sit');
      }, 150);
      return () => window.clearTimeout(timer);
    }
  }, [isRiding]);

  useEffect(() => {
    if (headlightRef.current && headlightTargetRef.current) {
      headlightRef.current.target = headlightTargetRef.current;
    }
  }, [headlightOn, isRiding]);

  useEffect(() => {
    const unsubHeadlight = inputManager.onToggleHeadlight(() => {
      if (useGameStore.getState().controlMode === 'vehicle') {
        useGameStore.getState().toggleHeadlight();
      }
    });

    const unsubHorn = inputManager.onHorn(() => {
      if (useLifeStore.getState().activeModal !== null) return;
      const store = useGameStore.getState();
      if (store.controlMode === 'vehicle') {
        soundEngine.playHorn(store.audioEnabled);
      }
    });

    const unsubTurnLeft = inputManager.onTurnLeft(() => {
      if (useLifeStore.getState().activeModal !== null) return;
      const store = useGameStore.getState();
      if (store.controlMode === 'vehicle') {
        store.toggleTurnSignal('left');
      }
    });

    const unsubTurnRight = inputManager.onTurnRight(() => {
      if (useLifeStore.getState().activeModal !== null) return;
      const store = useGameStore.getState();
      if (store.controlMode === 'vehicle') {
        store.toggleTurnSignal('right');
      }
    });

    const unsubInteractRide = inputManager.onInteract(() => {
      if (useLifeStore.getState().activeModal !== null) return;
      if (useGameStore.getState().controlMode !== 'vehicle') return;
      const nearest = interactableRegistry.findNearest(
        runtimeSim.vehicle.x,
        runtimeSim.vehicle.y,
        runtimeSim.vehicle.z,
        Math.sin(yawRef.current),
        Math.cos(yawRef.current)
      );
      if (nearest && nearest.id === 'active-delivery-point') {
        nearest.onInteract();
      }
    });

    const unsubVehicle = inputManager.onVehicleToggle(() => {
      if (useLifeStore.getState().activeModal !== null) return;
      const store = useGameStore.getState();

      if (store.controlMode === 'vehicle') {
        const vx = runtimeSim.vehicle.x;
        const vy = runtimeSim.vehicle.y;
        const vz = runtimeSim.vehicle.z;
        const yaw = yawRef.current;

        const leftX = Math.cos(yaw);
        const leftZ = -Math.sin(yaw);
        runtimeSim.playerTeleportTarget = [
          vx + leftX * VEHICLE_CONFIG.dismountSideOffset,
          Math.max(0.1, vy + 0.08),
          vz + leftZ * VEHICLE_CONFIG.dismountSideOffset,
        ];
        runtimeSim.playerFacingYaw = yaw;
        speedRef.current *= 0.25;
        store.clearTurnSignal();
        store.setControlMode('foot');
        store.setVehicleTelemetry(0, 'N');
        store.showFeedback('Turun dari RX-King', 'Motor diparkir dengan aman.');
        return;
      }

      const dx = runtimeSim.playerPosition.x - runtimeSim.vehicle.x;
      const dz = runtimeSim.playerPosition.z - runtimeSim.vehicle.z;
      const dist = Math.hypot(dx, dz);

      if (dist <= VEHICLE_CONFIG.interactRadius) {
        soundEngine.unlock();
        store.setSeatedTarget(null);
        store.setControlMode('vehicle');
        store.setActiveInteractable(null);
        useJobStore.getState().markStoryFlag('rodeMotorcycle');
        store.showFeedback(
          'Mengendarai Yamaha RX-King 2-Tak',
          'W/S gas & rem, A/D belok, Z/X sein, K klakson, L lampu, C kamera kokpit, F turun.'
        );
      }
    });

    return () => {
      unsubHeadlight();
      unsubHorn();
      unsubTurnLeft();
      unsubTurnRight();
      unsubInteractRide();
      unsubVehicle();
    };
  }, []);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const body = bodyRef.current;
    if (!body) return;

    vibeTimeRef.current += dt;

    if (runtimeSim.vehicle.colliderHandle === null && body.numColliders() > 0) {
      runtimeSim.vehicle.colliderHandle = body.collider(0).handle;
    }

    if (runtimeSim.vehicleTeleportTarget) {
      const { position, yaw } = runtimeSim.vehicleTeleportTarget;
      body.setTranslation({ x: position[0], y: position[1], z: position[2] }, true);
      body.setLinvel({ x: 0, y: 0, z: 0 }, true);
      yawRef.current = yaw;
      speedRef.current = 0;
      runtimeSim.vehicle.x = position[0];
      runtimeSim.vehicle.y = position[1];
      runtimeSim.vehicle.z = position[2];
      runtimeSim.vehicle.yaw = yaw;
      runtimeSim.vehicleTeleportTarget = null;
    }

    const store = useGameStore.getState();
    const life = useLifeStore.getState();
    const riding = store.controlMode === 'vehicle' && life.activeModal === null;
    const hasFuel = life.vehicleFuel > 0.1;

    if (hasFuel) {
      lowFuelNotifiedRef.current = false;
    }

    let throttle = 0;
    let steerInput = 0;
    let braking = false;

    if (riding) {
      throttle =
        (inputManager.isActionPressed('forward') ? 1 : 0) -
        (inputManager.isActionPressed('backward') ? 1 : 0);
      steerInput =
        (inputManager.isActionPressed('left') ? 1 : 0) -
        (inputManager.isActionPressed('right') ? 1 : 0);
      const handbrake = inputManager.isActionPressed('handbrake');

      const upgrades = life.vehicleUpgrades;
      const brakeMult = upgrades.rainTires ? 1.22 : 1.0;
      const speedMult = upgrades.exhaust ? 1.14 : 1.0;
      const accelMult = upgrades.exhaust ? 1.18 : 1.0;

      if (handbrake) {
        braking = true;
        const drop = VEHICLE_CONFIG.brakeDeceleration * brakeMult * 1.25 * dt;
        speedRef.current =
          Math.abs(speedRef.current) <= drop
            ? 0
            : speedRef.current - Math.sign(speedRef.current) * drop;
      } else if (throttle > 0) {
        if (!hasFuel) {
          if (!lowFuelNotifiedRef.current) {
            lowFuelNotifiedRef.current = true;
            store.showFeedback(
              'Bensin RX-King Habis',
              'Motor melaju pelan. Silakan dorong ke SPBU Baranaga untuk mengisi bensin (Rp10.000).'
            );
          }
          speedRef.current = Math.min(2.2, speedRef.current + 2.5 * dt);
        } else if (speedRef.current < 0) {
          braking = true;
          speedRef.current = Math.min(
            0,
            speedRef.current + VEHICLE_CONFIG.brakeDeceleration * brakeMult * dt
          );
        } else {
          const condFactor =
            life.vehicleCondition < 40 ? 0.88 + (life.vehicleCondition / 40) * 0.12 : 1.0;
          const maxSpeedNow = VEHICLE_CONFIG.maxForwardSpeed * speedMult * condFactor;
          const speedRatio = speedRef.current / maxSpeedNow;
          const accelCurve = 1.05 - 0.42 * speedRatio * speedRatio;
          speedRef.current = Math.min(
            maxSpeedNow,
            speedRef.current + VEHICLE_CONFIG.acceleration * accelMult * accelCurve * dt
          );
        }
      } else if (throttle < 0) {
        if (speedRef.current > 0.25) {
          braking = true;
          speedRef.current = Math.max(
            0,
            speedRef.current - VEHICLE_CONFIG.brakeDeceleration * brakeMult * dt
          );
        } else {
          speedRef.current = Math.max(
            -VEHICLE_CONFIG.maxReverseSpeed,
            speedRef.current - VEHICLE_CONFIG.acceleration * 0.42 * dt
          );
        }
      } else {
        const drop = VEHICLE_CONFIG.coastDeceleration * dt;
        speedRef.current =
          Math.abs(speedRef.current) <= drop
            ? 0
            : speedRef.current - Math.sign(speedRef.current) * drop;
      }
    } else {
      const drop = VEHICLE_CONFIG.brakeDeceleration * 0.7 * dt;
      speedRef.current =
        Math.abs(speedRef.current) <= drop
          ? 0
          : speedRef.current - Math.sign(speedRef.current) * drop;
    }

    const speed = speedRef.current;
    const absSpeed = Math.abs(speed);
    const speedRatio = Math.min(1, absSpeed / VEHICLE_CONFIG.maxForwardSpeed);

    // Batch fuel, engine wear, and rain-splash dirt so the store updates smoothly without 60Hz re-renders.
    if (riding && hasFuel && absSpeed > 0.4) {
      const ecoMult = life.vehicleUpgrades.carbEco ? 0.65 : 1.0;
      const distanceMeters = absSpeed * dt;
      const throttleFactor = throttle > 0 ? 1.35 : 0.45;
      fuelAccumRef.current += (distanceMeters / 100) * 1.9 * throttleFactor * ecoMult;
      condWearAccumRef.current += (distanceMeters / 100) * 0.35 * ecoMult;
      dirtAccumRef.current +=
        (distanceMeters / 100) * (store.weather === 'rain' ? 1.4 : store.weather === 'wet' ? 0.9 : 0.35);

      if (fuelAccumRef.current >= 0.4) {
        life.consumeFuel(fuelAccumRef.current);
        fuelAccumRef.current = 0;
      }
      if (condWearAccumRef.current >= 0.5 || dirtAccumRef.current >= 1.0) {
        life.applyVehicleWear(condWearAccumRef.current, dirtAccumRef.current);
        condWearAccumRef.current = 0;
        dirtAccumRef.current = 0;
      }
    }

    // Handlebar turns wide at low speed and tightens gracefully at cruising speed.
    const maxAngleAtSpeed = VEHICLE_CONFIG.maxHandlebarAngle * (1 - 0.55 * speedRatio);
    const targetHandlebar = riding ? steerInput * maxAngleAtSpeed : 0.22;
    steerRef.current += (targetHandlebar - steerRef.current) * (1 - Math.exp(-11 * dt));
    steerNormRef.current += ((riding ? steerInput : 0) - steerNormRef.current) * (1 - Math.exp(-9 * dt));

    if (absSpeed > 0.12 && steerInput !== 0) {
      const tireGripMult = life.vehicleUpgrades.rainTires ? 1.12 : 1.0;
      const lowSpeedBoost = Math.min(1, absSpeed / 2.0);
      const highSpeedDamp = 1 - Math.min(0.45, speedRatio * 0.52);
      const reverseSign = speed >= 0 ? 1 : -1;
      yawRef.current +=
        steerInput *
        VEHICLE_CONFIG.maxSteerRate *
        tireGripMult *
        lowSpeedBoost *
        highSpeedDamp *
        reverseSign *
        dt;
    }

    const forwardX = Math.sin(yawRef.current);
    const forwardZ = Math.cos(yawRef.current);

    const currentLinvel = body.linvel();
    body.setLinvel(
      {
        x: forwardX * speed,
        y: currentLinvel.y,
        z: forwardZ * speed,
      },
      true
    );

    const pos = body.translation();
    if (pos.y < -0.5) {
      body.setTranslation({ x: pos.x, y: 0.16, z: pos.z }, true);
      body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    }
    runtimeSim.vehicle.x = pos.x;
    runtimeSim.vehicle.y = Math.max(0, pos.y);
    runtimeSim.vehicle.z = pos.z;
    runtimeSim.vehicle.yaw = yawRef.current;
    runtimeSim.vehicle.speed = speed;
    runtimeSim.vehicle.steer = steerRef.current;
    runtimeSim.vehicle.steerNormalized = steerNormRef.current;
    runtimeSim.vehicle.throttle = riding ? throttle : 0;
    runtimeSim.vehicle.braking = braking;

    if (riding) {
      runtimeSim.playerPosition.x = pos.x;
      runtimeSim.playerPosition.y = Math.max(0, pos.y);
      runtimeSim.playerPosition.z = pos.z;
      runtimeSim.playerFacingYaw = yawRef.current;

      const kmh = Math.round(absSpeed * 3.6);
      const gear =
        speed < -0.15
          ? 'R'
          : kmh === 0
            ? 'N'
            : kmh < 24
              ? '1'
              : kmh < 46
                ? '2'
                : kmh < 70
                  ? '3'
                  : kmh < 92
                    ? '4'
                    : '5';
      store.setVehicleTelemetry(kmh, gear);
    }

    // Dynamic corner banking, kickstand tilt when parked, left-foot balance tilt when stopped, and suspension dive.
    const parkedTilt = riding ? 0 : -0.1;
    const cornerLean =
      riding && absSpeed > 0.35
        ? -steerNormRef.current * Math.min(1, absSpeed / 8.5) * 0.34
        : riding && absSpeed <= 0.35
          ? -0.07
          : 0;
    const targetLean = parkedTilt + cornerLean;

    const targetPitch =
      braking && absSpeed > 0.8
        ? 0.065
        : throttle > 0 && speed >= 0
          ? -0.045 * (1 - 0.4 * speedRatio)
          : 0;

    leanRef.current += (targetLean - leanRef.current) * (1 - Math.exp(-8.5 * dt));
    pitchRef.current += (targetPitch - pitchRef.current) * (1 - Math.exp(-9.5 * dt));

    const targetSuspY = braking && absSpeed > 1 ? -0.02 : 0;
    suspBounceRef.current += (targetSuspY - suspBounceRef.current) * (1 - Math.exp(-12 * dt));

    const idleVibe = riding ? Math.sin(vibeTimeRef.current * (48 + speedRatio * 42)) * 0.0018 : 0;

    wheelSpinRef.current += (speed * dt) / VEHICLE_CONFIG.wheelRadius;
    runtimeSim.vehicle.lean = leanRef.current;

    if (chassisRef.current) {
      chassisRef.current.position.y = suspBounceRef.current + idleVibe;
      chassisRef.current.rotation.set(pitchRef.current, yawRef.current, leanRef.current, 'YXZ');
    }

    // Aim headlight beam smoothly with the RX-King front fork steering angle.
    if (headlightTargetRef.current) {
      headlightTargetRef.current.position.set(Math.sin(steerRef.current) * 12, 0.1, Math.cos(steerRef.current) * 12);
    }

    // Smooth mount arc from left side of RX-King onto the saddle, keeping hands aligned to the handlebars.
    if (riding && riderGroupRef.current) {
      if (mountProgressRef.current < 1) {
        mountProgressRef.current = Math.min(1, mountProgressRef.current + dt / 0.42);
      }
      const t = mountProgressRef.current;
      const eased = 1 - Math.pow(1 - t, 3);
      const hopArc = Math.sin(t * Math.PI) * 0.22;

      const x = THREE.MathUtils.lerp(0.72, 0, eased);
      const y = THREE.MathUtils.lerp(0.0, 0.01, eased) + hopArc;
      const z = THREE.MathUtils.lerp(-0.26, -0.22, eased);
      const rotY = THREE.MathUtils.lerp(-0.9, 0, eased);
      const riderLeanZ = -steerNormRef.current * 0.06 * eased;

      riderGroupRef.current.position.set(x, y, z);
      riderGroupRef.current.rotation.set(0, rotY, riderLeanZ);
    }

    soundEngine.update({
      enabled: store.audioEnabled,
      raining: store.weather === 'rain',
      riding,
      speedRatio,
    });

    // Drive-up Ojol / Courier pickup & dropoff prompt while seated on RX-King.
    if (riding && life.activeModal === null) {
      const nearest = interactableRegistry.findNearest(
        pos.x,
        pos.y,
        pos.z,
        forwardX,
        forwardZ
      );
      if (nearest && nearest.id === 'active-delivery-point') {
        store.setActiveInteractable({
          id: nearest.id,
          title: nearest.title,
          verb: nearest.getVerb(),
          keyHint: 'E',
        });
      } else if (store.activeInteractable?.id === 'active-delivery-point') {
        store.setActiveInteractable(null);
      }
    }

    // Turn signal blinker (~2 Hz) with subtle relay click.
    if (riding && store.turnSignal !== 'off') {
      blinkTimerRef.current += dt;
      if (blinkTimerRef.current >= 0.42) {
        blinkTimerRef.current = 0;
        blinkOnRef.current = !blinkOnRef.current;
        setBlinkVisible(blinkOnRef.current);
        soundEngine.playBlinkTick(store.audioEnabled, blinkOnRef.current);
      }
    } else if (blinkOnRef.current) {
      blinkOnRef.current = false;
      blinkTimerRef.current = 0;
      setBlinkVisible(false);
    }
  });

  const showLightBeam = headlightOn && (isRiding || weather !== 'clear');

  return (
    <>
      <RigidBody
        ref={bodyRef}
        type="dynamic"
        colliders={false}
        enabledRotations={[false, false, false]}
        mass={2.5}
        linearDamping={0.2}
        position={VEHICLE_CONFIG.spawnPosition}
      >
        <CuboidCollider args={[0.42, 0.54, 0.96]} position={[0, 0.56, 0]} friction={0} />

        <group ref={chassisRef}>
          <MotoErrorBoundary>
            <Suspense fallback={<MotorcyclePlaceholder />}>
              <RxKingMesh
                wheelSpinRef={wheelSpinRef}
                steerRef={steerRef}
                paintId={vehiclePaintId}
                cleanliness={vehicleCleanliness}
              />
            </Suspense>
          </MotoErrorBoundary>

          {isRiding && (
            <group ref={riderGroupRef} position={[0, 0.01, -0.22]}>
              <PlayerModel
                movementState={riderAnimState}
                visible={cameraMode !== 'first-person'}
                ridingMotorcycle
              />
            </group>
          )}

          {hasPillionPassenger && (
            <PillionPassenger model={activeRoute?.passengerModel ?? 'worker'} />
          )}

          {/* Blinking front & rear amber turn signals (Sein Kiri Z / Sein Kanan X) */}
          {blinkVisible && turnSignal === 'left' && (
            <>
              <mesh position={[0.21, 0.86, 0.48]}>
                <sphereGeometry args={[0.045, 8, 8]} />
                <meshBasicMaterial color="#ffb72b" />
              </mesh>
              <mesh position={[0.17, 0.68, -0.78]}>
                <sphereGeometry args={[0.042, 8, 8]} />
                <meshBasicMaterial color="#ffb72b" />
              </mesh>
            </>
          )}
          {blinkVisible && turnSignal === 'right' && (
            <>
              <mesh position={[-0.21, 0.86, 0.48]}>
                <sphereGeometry args={[0.045, 8, 8]} />
                <meshBasicMaterial color="#ffb72b" />
              </mesh>
              <mesh position={[-0.17, 0.68, -0.78]}>
                <sphereGeometry args={[0.042, 8, 8]} />
                <meshBasicMaterial color="#ffb72b" />
              </mesh>
            </>
          )}

          <object3D ref={headlightTargetRef} position={[0, 0.1, 12]} />
          {showLightBeam && (
            <spotLight
              ref={headlightRef}
              position={[0, 0.9, 0.52]}
              angle={0.6}
              penumbra={0.65}
              intensity={24}
              distance={28}
              decay={2}
              color="#fff0c8"
            />
          )}
        </group>
      </RigidBody>

      <TwoStrokeSmoke active={isRiding} />
    </>
  );
}
