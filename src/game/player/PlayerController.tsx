import { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { CapsuleCollider, RapierRigidBody, RigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import { PLAYER_CONFIG, VEHICLE_CONFIG } from '../core/config';
import { MovementState, runtimeSim, useGameStore } from '../core/gameStore';
import { inputManager } from '../engine/InputManager';
import { interactableRegistry } from '../interaction/interactables';
import { InteractableItem } from '../interaction/types';
import { useLifeStore } from '../life/lifeStore';
import { PlayerModel } from './PlayerModel';

function dampAngle(current: number, target: number, lambda: number, dt: number): number {
  let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * (1 - Math.exp(-lambda * dt));
}

export function PlayerController() {
  const bodyRef = useRef<RapierRigidBody>(null);
  const visualRef = useRef<THREE.Group>(null);
  const nearestRef = useRef<InteractableItem | null>(null);
  const velocityRef = useRef({ x: 0, z: 0 });
  const facingYawRef = useRef(runtimeSim.playerFacingYaw);

  const cameraMode = useGameStore((s) => s.cameraMode);
  const controlMode = useGameStore((s) => s.controlMode);
  const movementState = useGameStore((s) => s.movementState);
  const isOnFoot = controlMode === 'foot';

  useEffect(() => {
    const body = bodyRef.current;
    if (!body) return;

    if (isOnFoot) {
      body.setEnabled(true);
      if (runtimeSim.playerTeleportTarget) {
        const [tx, ty, tz] = runtimeSim.playerTeleportTarget;
        body.setTranslation({ x: tx, y: ty, z: tz }, true);
        body.setLinvel({ x: 0, y: 0, z: 0 }, true);
        velocityRef.current.x = 0;
        velocityRef.current.z = 0;
        facingYawRef.current = runtimeSim.playerFacingYaw;
        runtimeSim.playerPosition.x = tx;
        runtimeSim.playerPosition.y = ty;
        runtimeSim.playerPosition.z = tz;
        runtimeSim.playerTeleportTarget = null;
      }
    } else {
      body.setLinvel({ x: 0, y: 0, z: 0 }, true);
      body.setEnabled(false);
    }
  }, [isOnFoot]);

  useEffect(() => {
    const unsubInteract = inputManager.onInteract(() => {
      const state = useGameStore.getState();
      if (state.controlMode !== 'foot' || useLifeStore.getState().activeModal !== null) return;

      if (state.seatedTarget) {
        const standPos = state.seatedTarget.standPosition;
        if (bodyRef.current) {
          bodyRef.current.setTranslation(
            { x: standPos[0], y: standPos[1], z: standPos[2] },
            true
          );
          bodyRef.current.setLinvel({ x: 0, y: 0, z: 0 }, true);
        }
        state.setSeatedTarget(null);
        state.showFeedback('Berdiri', 'Kamu berdiri dari kursi.');
        return;
      }

      if (nearestRef.current) {
        nearestRef.current.onInteract();
      }
    });

    return unsubInteract;
  }, []);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const body = bodyRef.current;
    const store = useGameStore.getState();

    if (!body || store.controlMode !== 'foot') return;

    if (runtimeSim.playerTeleportTarget) {
      const [tx, ty, tz] = runtimeSim.playerTeleportTarget;
      body.setTranslation({ x: tx, y: ty, z: tz }, true);
      body.setLinvel({ x: 0, y: 0, z: 0 }, true);
      velocityRef.current.x = 0;
      velocityRef.current.z = 0;
      facingYawRef.current = runtimeSim.playerFacingYaw;
      runtimeSim.playerPosition.x = tx;
      runtimeSim.playerPosition.y = ty;
      runtimeSim.playerPosition.z = tz;
      runtimeSim.playerTeleportTarget = null;
    }

    if (runtimeSim.playerColliderHandle === null && body.numColliders() > 0) {
      runtimeSim.playerColliderHandle = body.collider(0).handle;
    }

    const life = useLifeStore.getState();
    if (life.activeModal !== null) {
      const curVel = body.linvel();
      body.setLinvel({ x: 0, y: curVel.y, z: 0 }, true);
      store.setMovementState('idle');
      return;
    }

    const moveForward =
      (inputManager.isActionPressed('forward') ? 1 : 0) -
      (inputManager.isActionPressed('backward') ? 1 : 0);
    const moveRight =
      (inputManager.isActionPressed('right') ? 1 : 0) -
      (inputManager.isActionPressed('left') ? 1 : 0);
    const hasMoveInput = moveForward !== 0 || moveRight !== 0;

    if (store.seatedTarget) {
      if (hasMoveInput) {
        const standPos = store.seatedTarget.standPosition;
        body.setTranslation({ x: standPos[0], y: standPos[1], z: standPos[2] }, true);
        body.setLinvel({ x: 0, y: 0, z: 0 }, true);
        store.setSeatedTarget(null);
      } else {
        const [sx, sy, sz] = store.seatedTarget.seatPosition;
        body.setTranslation({ x: sx, y: sy, z: sz }, true);
        body.setLinvel({ x: 0, y: 0, z: 0 }, true);
        velocityRef.current.x = 0;
        velocityRef.current.z = 0;
        facingYawRef.current = store.seatedTarget.facingYaw;
        if (visualRef.current) {
          visualRef.current.rotation.y = facingYawRef.current;
        }
        runtimeSim.playerPosition.x = sx;
        runtimeSim.playerPosition.y = sy;
        runtimeSim.playerPosition.z = sz;
        runtimeSim.playerFacingYaw = facingYawRef.current;
        store.setMovementState('sit');
        store.setActiveInteractable({
          id: store.seatedTarget.id,
          title: 'Kursi Plastik Warung',
          verb: 'Berdiri',
          keyHint: 'E',
        });
        return;
      }
    }

    const yaw = runtimeSim.cameraYaw;
    const forwardX = -Math.sin(yaw);
    const forwardZ = -Math.cos(yaw);
    const rightX = Math.cos(yaw);
    const rightZ = -Math.sin(yaw);

    let targetVelX = 0;
    let targetVelZ = 0;
    let nextState: MovementState = 'idle';

    if (hasMoveInput) {
      let dirX = forwardX * moveForward + rightX * moveRight;
      let dirZ = forwardZ * moveForward + rightZ * moveRight;
      const len = Math.hypot(dirX, dirZ) || 1;
      dirX /= len;
      dirZ /= len;

      const sprinting = inputManager.isActionPressed('sprint');
      // Low energy gently caps sprint speed instead of punishing the player harshly.
      const sprintSpeed =
        life.energy < 18 ? PLAYER_CONFIG.walkSpeed * 1.35 : PLAYER_CONFIG.runSpeed;
      const speed = sprinting ? sprintSpeed : PLAYER_CONFIG.walkSpeed;
      targetVelX = dirX * speed;
      targetVelZ = dirZ * speed;
      nextState = sprinting ? 'run' : 'walk';

      const targetYaw = Math.atan2(dirX, dirZ);
      facingYawRef.current = dampAngle(
        facingYawRef.current,
        targetYaw,
        PLAYER_CONFIG.turnSmoothSpeed,
        dt
      );
    } else if (store.cameraMode === 'first-person') {
      facingYawRef.current = Math.atan2(forwardX, forwardZ);
    }

    const blend = 1 - Math.exp(-PLAYER_CONFIG.accelerationSmooth * dt);
    velocityRef.current.x += (targetVelX - velocityRef.current.x) * blend;
    velocityRef.current.z += (targetVelZ - velocityRef.current.z) * blend;

    const currentLinvel = body.linvel();
    body.setLinvel(
      {
        x: velocityRef.current.x,
        y: currentLinvel.y,
        z: velocityRef.current.z,
      },
      true
    );

    const pos = body.translation();
    if (pos.y < -0.5) {
      body.setTranslation({ x: pos.x, y: 0.15, z: pos.z }, true);
      body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    }
    runtimeSim.playerPosition.x = pos.x;
    runtimeSim.playerPosition.y = Math.max(0, pos.y);
    runtimeSim.playerPosition.z = pos.z;
    runtimeSim.playerFacingYaw = facingYawRef.current;

    if (visualRef.current) {
      visualRef.current.rotation.y = facingYawRef.current;
    }

    store.setMovementState(nextState);

    // Check motorcycle proximity first so mounting with [F] is always discoverable.
    const distToBike = Math.hypot(
      pos.x - runtimeSim.vehicle.x,
      pos.z - runtimeSim.vehicle.z
    );

    const nearest = interactableRegistry.findNearest(
      pos.x,
      pos.y,
      pos.z,
      forwardX,
      forwardZ
    );
    nearestRef.current = nearest;

    if (distToBike <= VEHICLE_CONFIG.interactRadius && (!nearest || distToBike < 2.2)) {
      store.setActiveInteractable({
        id: 'motorcycle-mount',
        title: 'Yamaha RX-King 2-Tak',
        verb: 'Kendarai',
        keyHint: 'F',
      });
    } else if (nearest) {
      store.setActiveInteractable({
        id: nearest.id,
        title: nearest.title,
        verb: nearest.getVerb(),
        keyHint: 'E',
      });
    } else {
      store.setActiveInteractable(null);
    }
  });

  const colliderCenterY = PLAYER_CONFIG.capsuleHalfHeight + PLAYER_CONFIG.capsuleRadius;

  return (
    <RigidBody
      ref={bodyRef}
      type="dynamic"
      colliders={false}
      enabledRotations={[false, false, false]}
      mass={1}
      linearDamping={0.4}
      position={PLAYER_CONFIG.spawnPosition}
    >
      <CapsuleCollider
        args={[PLAYER_CONFIG.capsuleHalfHeight, PLAYER_CONFIG.capsuleRadius]}
        position={[0, colliderCenterY, 0]}
        friction={0}
      />
      <group ref={visualRef}>
        {isOnFoot && (
          <PlayerModel movementState={movementState} visible={cameraMode !== 'first-person'} />
        )}
      </group>
    </RigidBody>
  );
}
