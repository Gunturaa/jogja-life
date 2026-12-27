import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useRapier } from '@react-three/rapier';
import * as THREE from 'three';
import { CAMERA_CONFIG, PLAYER_CONFIG, VEHICLE_CONFIG } from '../core/config';
import { runtimeSim, useGameStore } from '../core/gameStore';
import { DRAW_DISTANCE_BUDGETS } from '../engine/renderDistance';
import { inputManager } from '../engine/InputManager';
import { useLifeStore } from '../life/lifeStore';

function dampAngle(current: number, target: number, lambda: number, dt: number): number {
  let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * (1 - Math.exp(-lambda * dt));
}

function damp(current: number, target: number, lambda: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

export function CameraRig() {
  const { camera } = useThree();
  const { world, rapier } = useRapier();

  const currentPosRef = useRef(new THREE.Vector3(-2.4, 2.5, 8.2));
  const smoothedPivotRef = useRef(new THREE.Vector3(-2.4, 1.45, 4.4));
  const smoothedLookAtRef = useRef(new THREE.Vector3(-2.4, 1.45, 4.4));
  const desiredPivotRef = useRef(new THREE.Vector3());
  const desiredLookAtRef = useRef(new THREE.Vector3());
  const desiredPosRef = useRef(new THREE.Vector3());
  const smoothedDistRef = useRef<number>(CAMERA_CONFIG.thirdPersonDistance);
  const smoothedCockpitRollRef = useRef(0);
  const initializedRef = useRef(false);
  const manualOrbitCooldownRef = useRef(0);
  const prevRidingRef = useRef(false);
  const mountAlignTimerRef = useRef(0);

  useEffect(() => {
    return inputManager.onToggleCamera(() => {
      useGameStore.getState().toggleCameraMode();
    });
  }, []);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const store = useGameStore.getState();
    const isFirstPerson = store.cameraMode === 'first-person';
    const isRiding = store.controlMode === 'vehicle';

    // Trigger a gentle alignment glide behind the motorcycle when first mounting.
    if (isRiding && !prevRidingRef.current) {
      manualOrbitCooldownRef.current = 0;
      mountAlignTimerRef.current = 1.4;
    }
    prevRidingRef.current = isRiding;

    if (mountAlignTimerRef.current > 0) {
      mountAlignTimerRef.current = Math.max(0, mountAlignTimerRef.current - dt);
    }

    const lookDelta = inputManager.consumeLookDelta();
    const modalOpen = useLifeStore.getState().activeModal !== null;
    const keyYawDir = modalOpen
      ? 0
      : (inputManager.isActionPressed('lookLeft') ? 1 : 0) -
        (inputManager.isActionPressed('lookRight') ? 1 : 0);
    const keyPitchDir = modalOpen
      ? 0
      : (inputManager.isActionPressed('lookDown') ? 1 : 0) -
        (inputManager.isActionPressed('lookUp') ? 1 : 0);

    if (
      !modalOpen &&
      (Math.abs(lookDelta.x) > 0.5 ||
        Math.abs(lookDelta.y) > 0.5 ||
        keyYawDir !== 0 ||
        keyPitchDir !== 0)
    ) {
      manualOrbitCooldownRef.current = 1.9;
      mountAlignTimerRef.current = 0;
    } else if (manualOrbitCooldownRef.current > 0) {
      manualOrbitCooldownRef.current = Math.max(0, manualOrbitCooldownRef.current - dt);
    }

    if (!modalOpen) {
      runtimeSim.cameraYaw -= lookDelta.x * CAMERA_CONFIG.mouseSensitivity;
      runtimeSim.cameraYaw += keyYawDir * CAMERA_CONFIG.keyboardLookSpeed * dt;
      runtimeSim.cameraPitch += lookDelta.y * CAMERA_CONFIG.mouseSensitivity;
      runtimeSim.cameraPitch += keyPitchDir * (CAMERA_CONFIG.keyboardLookSpeed * 0.65) * dt;
    }

    const vehicleSpeed = runtimeSim.vehicle.speed;
    const absVehicleSpeed = Math.abs(vehicleSpeed);
    const speedRatio = Math.min(1, absVehicleSpeed / VEHICLE_CONFIG.maxForwardSpeed);
    const steerNorm = runtimeSim.vehicle.steerNormalized;

    // Velocity-coupled organic chase alignment: lags slightly in corners for cinematic lean visibility, then centers smoothly.
    if (isRiding && manualOrbitCooldownRef.current <= 0) {
      const movingForward = vehicleSpeed > 0.25;
      const aligningOnMount = mountAlignTimerRef.current > 0;

      if (movingForward || aligningOnMount) {
        const behindBikeYaw = runtimeSim.vehicle.yaw + Math.PI;
        // Slight corner-opening offset when turning at speed so the rider sees into the apex.
        const apexOffset = movingForward && !isFirstPerson ? -steerNorm * 0.14 * speedRatio : 0;
        const targetYaw = behindBikeYaw + apexOffset;

        const followRate = isFirstPerson
          ? 7.5
          : aligningOnMount && !movingForward
            ? 3.2
            : 1.85 + speedRatio * 3.1;

        runtimeSim.cameraYaw = dampAngle(runtimeSim.cameraYaw, targetYaw, followRate, dt);

        const targetPitch = isFirstPerson
          ? 0.04
          : 0.16 + speedRatio * 0.045 - (runtimeSim.vehicle.braking ? 0.025 : 0);
        runtimeSim.cameraPitch = damp(runtimeSim.cameraPitch, targetPitch, 2.6, dt);
      }
    }

    const minPitch = isFirstPerson
      ? CAMERA_CONFIG.firstPersonPitchMin
      : CAMERA_CONFIG.thirdPersonPitchMin;
    const maxPitch = isFirstPerson
      ? CAMERA_CONFIG.firstPersonPitchMax
      : CAMERA_CONFIG.thirdPersonPitchMax;
    runtimeSim.cameraPitch = Math.max(minPitch, Math.min(maxPitch, runtimeSim.cameraPitch));

    const yaw = runtimeSim.cameraYaw;
    const pitch = runtimeSim.cameraPitch;
    const { x: px, y: py, z: pz } = runtimeSim.playerPosition;

    if (camera instanceof THREE.PerspectiveCamera) {
      const targetFar = DRAW_DISTANCE_BUDGETS[store.graphicsQuality].cameraFar;
      const targetFov = isFirstPerson
        ? CAMERA_CONFIG.firstPersonFov + (isRiding ? speedRatio * 4.5 : 0)
        : isRiding
          ? 55 + speedRatio * 10 + (runtimeSim.vehicle.throttle > 0 ? 1.2 : 0)
          : CAMERA_CONFIG.thirdPersonFov;
      const fovLambda = isRiding ? 3.8 : CAMERA_CONFIG.fovSmoothSpeed;
      const nextFov = damp(camera.fov, targetFov, fovLambda, dt);
      let projDirty = false;
      if (Math.abs(camera.fov - nextFov) > 0.02) {
        camera.fov = nextFov;
        projDirty = true;
      }
      if (Math.abs(camera.far - targetFar) > 0.5) {
        camera.far = targetFar;
        projDirty = true;
      }
      if (projDirty) {
        camera.updateProjectionMatrix();
      }
    }

    if (isFirstPerson) {
      if (isRiding) {
        const bikeYaw = runtimeSim.vehicle.yaw;
        const fwdX = Math.sin(bikeYaw);
        const fwdZ = Math.cos(bikeYaw);
        desiredPosRef.current.set(
          runtimeSim.vehicle.x + fwdX * VEHICLE_CONFIG.cockpitForwardOffset,
          runtimeSim.vehicle.y + VEHICLE_CONFIG.cockpitEyeHeight,
          runtimeSim.vehicle.z + fwdZ * VEHICLE_CONFIG.cockpitForwardOffset
        );
      } else {
        const eyeHeight = store.seatedTarget
          ? PLAYER_CONFIG.eyeHeightSeated
          : PLAYER_CONFIG.eyeHeightStanding;
        desiredPosRef.current.set(px, py + eyeHeight, pz);
      }

      const lookYaw = yaw + (isRiding ? steerNorm * 0.12 * speedRatio : 0);
      const cosPitch = Math.cos(pitch);
      const forwardX = -Math.sin(lookYaw) * cosPitch;
      const forwardY = -Math.sin(pitch);
      const forwardZ = -Math.cos(lookYaw) * cosPitch;

      desiredLookAtRef.current.set(
        desiredPosRef.current.x + forwardX,
        desiredPosRef.current.y + forwardY,
        desiredPosRef.current.z + forwardZ
      );

      if (!initializedRef.current || runtimeSim.cameraSnapRequested || currentPosRef.current.distanceToSquared(desiredPosRef.current) > 400) {
        currentPosRef.current.copy(desiredPosRef.current);
        initializedRef.current = true;
        runtimeSim.cameraSnapRequested = false;
      } else {
        const posAlpha = 1 - Math.exp(-(isRiding ? 22 : 30) * dt);
        currentPosRef.current.lerp(desiredPosRef.current, posAlpha);
      }

      // Subtle, comfortable cockpit horizon lean when carving corners on the RX-King.
      const targetRoll = isRiding
        ? THREE.MathUtils.clamp(-runtimeSim.vehicle.lean * 0.22, -0.08, 0.08)
        : 0;
      smoothedCockpitRollRef.current = damp(smoothedCockpitRollRef.current, targetRoll, 7, dt);
      camera.up.set(Math.sin(smoothedCockpitRollRef.current), Math.cos(smoothedCockpitRollRef.current), 0);

      camera.position.copy(currentPosRef.current);
      camera.lookAt(desiredLookAtRef.current);
      return;
    }

    // Keep third-person horizon level so the motorcycle's lean stands out dramatically without dizziness.
    if (Math.abs(smoothedCockpitRollRef.current) > 0.0005) {
      smoothedCockpitRollRef.current = damp(smoothedCockpitRollRef.current, 0, 12, dt);
      camera.up.set(Math.sin(smoothedCockpitRollRef.current), Math.cos(smoothedCockpitRollRef.current), 0);
    } else {
      camera.up.set(0, 1, 0);
    }

    const pivotHeight = isRiding
      ? VEHICLE_CONFIG.chasePivotHeight
      : CAMERA_CONFIG.thirdPersonPivotHeight;

    desiredPivotRef.current.set(px, py + pivotHeight, pz);

    if (isRiding) {
      const bikeYaw = runtimeSim.vehicle.yaw;
      const bikeFwdX = Math.sin(bikeYaw);
      const bikeFwdZ = Math.cos(bikeYaw);
      const bikeLeftX = Math.cos(bikeYaw);
      const bikeLeftZ = -Math.sin(bikeYaw);

      // Look ahead of the motorcycle and slightly into the inside of the turn for natural road visibility.
      const lookAhead = 0.65 + speedRatio * 1.45;
      const apexShift = steerNorm * 0.48 * Math.min(1, speedRatio * 1.3);

      desiredLookAtRef.current.set(
        px + bikeFwdX * lookAhead + bikeLeftX * apexShift,
        py + pivotHeight + 0.05,
        pz + bikeFwdZ * lookAhead + bikeLeftZ * apexShift
      );
    } else {
      desiredLookAtRef.current.copy(desiredPivotRef.current);
    }

    const snapNow =
      !initializedRef.current ||
      runtimeSim.cameraSnapRequested ||
      smoothedPivotRef.current.distanceToSquared(desiredPivotRef.current) > 400;

    if (snapNow) {
      smoothedPivotRef.current.copy(desiredPivotRef.current);
      smoothedLookAtRef.current.copy(desiredLookAtRef.current);
    } else {
      const pivotLambda = isRiding ? 12 : 20;
      const lookLambda = isRiding ? 8.5 : 18;
      smoothedPivotRef.current.lerp(desiredPivotRef.current, 1 - Math.exp(-pivotLambda * dt));
      smoothedLookAtRef.current.lerp(desiredLookAtRef.current, 1 - Math.exp(-lookLambda * dt));
    }

    // Dynamic speed pull-back on throttle & gentle pull-in when braking.
    const desiredDist = isRiding
      ? 4.45 + speedRatio * 1.05 + (runtimeSim.vehicle.throttle > 0 ? 0.18 : 0) - (runtimeSim.vehicle.braking ? 0.24 : 0)
      : CAMERA_CONFIG.thirdPersonDistance;

    const cosPitch = Math.cos(pitch);
    const offsetDirX = Math.sin(yaw) * cosPitch;
    const offsetDirY = Math.sin(pitch);
    const offsetDirZ = Math.cos(yaw) * cosPitch;

    let hitDist = desiredDist;

    const ray = new rapier.Ray(
      {
        x: smoothedPivotRef.current.x,
        y: smoothedPivotRef.current.y,
        z: smoothedPivotRef.current.z,
      },
      {
        x: offsetDirX,
        y: offsetDirY,
        z: offsetDirZ,
      }
    );

    const excludedCollider = isRiding
      ? runtimeSim.vehicle.colliderHandle !== null
        ? world.getCollider(runtimeSim.vehicle.colliderHandle)
        : undefined
      : runtimeSim.playerColliderHandle !== null
        ? world.getCollider(runtimeSim.playerColliderHandle)
        : undefined;

    const hit = world.castRay(ray, desiredDist, true, undefined, undefined, excludedCollider);
    if (hit !== null) {
      hitDist = Math.max(
        CAMERA_CONFIG.thirdPersonMinDistance,
        hit.timeOfImpact - CAMERA_CONFIG.wallClearance
      );
    }

    // Pull in rapidly when approaching walls to prevent clipping, but ease back out smoothly afterward.
    if (snapNow) {
      smoothedDistRef.current = hitDist;
    } else {
      const distLambda = hitDist < smoothedDistRef.current ? 22 : 4.2;
      smoothedDistRef.current = damp(smoothedDistRef.current, hitDist, distLambda, dt);
    }

    desiredPosRef.current.set(
      smoothedPivotRef.current.x + offsetDirX * smoothedDistRef.current,
      Math.max(
        py + CAMERA_CONFIG.groundClearance,
        smoothedPivotRef.current.y + offsetDirY * smoothedDistRef.current
      ),
      smoothedPivotRef.current.z + offsetDirZ * smoothedDistRef.current
    );

    if (snapNow) {
      currentPosRef.current.copy(desiredPosRef.current);
      initializedRef.current = true;
      runtimeSim.cameraSnapRequested = false;
    } else {
      const posLambda = isRiding ? 10.5 : CAMERA_CONFIG.positionSmoothSpeed;
      currentPosRef.current.lerp(desiredPosRef.current, 1 - Math.exp(-posLambda * dt));
    }

    camera.position.copy(currentPosRef.current);
    camera.lookAt(smoothedLookAtRef.current);
  });

  return null;
}
