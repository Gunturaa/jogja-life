import React, { Component, Suspense, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useAnimations, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { ASSET_PATHS, VEHICLE_CONFIG } from '../core/config';
import { MovementState, runtimeSim, useGameStore } from '../core/gameStore';
import { sanitizeAnimationClips } from '../engine/animationUtils';
import { SIT_RIDE_POSE } from './sitPoseData';

let playerReported = false;

function createHoodieFleeceTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#252931';
    ctx.fillRect(0, 0, size, size);

    // Subtle heather cotton-fleece grain for a natural streetwear hoodie finish.
    for (let i = 0; i < 6000; i++) {
      const rx = Math.sin(i * 12.9898 + 0.5) * 43758.5453;
      const ry = Math.sin(i * 78.233 + 1.9) * 29731.1357;
      const x = Math.floor((rx - Math.floor(rx)) * size);
      const y = Math.floor((ry - Math.floor(ry)) * size);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.08)';
      ctx.fillRect(x, y, 2, 1);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function preparePlayerClips(clips: THREE.AnimationClip[]): THREE.AnimationClip[] {
  const sanitized = sanitizeAnimationClips(clips);
  const hasSit = sanitized.some((c) => c.name.toLowerCase() === 'sit');
  if (!hasSit) {
    const sitTracks: THREE.KeyframeTrack[] = [];
    for (const [bone, q] of Object.entries(SIT_RIDE_POSE)) {
      sitTracks.push(
        new THREE.QuaternionKeyframeTrack(`${bone}.quaternion`, [0, 2.8], [...q, ...q])
      );
    }
    sanitized.push(new THREE.AnimationClip('sit', 2.8, sitTracks));
  }
  return sanitized;
}

interface PlayerVisualProps {
  movementState: MovementState;
  visible: boolean;
  ridingMotorcycle?: boolean;
}

function PlaceholderCharacter({ visible }: { visible: boolean }) {
  return (
    <group visible={visible}>
      <mesh position={[0, 0.9, 0]} castShadow receiveShadow>
        <capsuleGeometry args={[0.26, 0.85, 8, 16]} />
        <meshStandardMaterial color="#252931" roughness={0.85} />
      </mesh>
      <mesh position={[0, 1.58, 0]} castShadow>
        <sphereGeometry args={[0.2, 16, 16]} />
        <meshStandardMaterial color="#d8a984" roughness={0.7} />
      </mesh>
    </group>
  );
}

interface RiderControlBones {
  head?: THREE.Object3D;
  neck?: THREE.Object3D;
  spine02?: THREE.Object3D;
  thighL?: THREE.Object3D;
  calfL?: THREE.Object3D;
  footL?: THREE.Object3D;
}

function baseSitQuat(name: string): THREE.Quaternion {
  const q = SIT_RIDE_POSE[name];
  return q ? new THREE.Quaternion(q[0], q[1], q[2], q[3]).normalize() : new THREE.Quaternion();
}

const BASE_HEAD_Q = baseSitQuat('head');
const BASE_NECK_Q = baseSitQuat('neck_01');
const BASE_SPINE02_Q = baseSitQuat('spine_02');
const BASE_THIGH_L_Q = baseSitQuat('thigh_l');
const BASE_CALF_L_Q = baseSitQuat('calf_l');
const BASE_FOOT_L_Q = baseSitQuat('foot_l');
const tempEuler = new THREE.Euler();
const tempDeltaQ = new THREE.Quaternion();

function buildHoodAccessory(fleeceMat: THREE.MeshStandardMaterial): THREE.Group {
  const hoodGroup = new THREE.Group();
  hoodGroup.name = 'streetwear_hood_accessory';

  // Contoured folded hood flowing seamlessly from the jacket collar top (y=+0.215, z=-0.064) down the upper back slope.
  const collarCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.082, 0.176, 0.045),
    new THREE.Vector3(-0.098, 0.195, -0.025),
    new THREE.Vector3(-0.072, 0.205, -0.076),
    new THREE.Vector3(0, 0.202, -0.092),
    new THREE.Vector3(0.072, 0.205, -0.076),
    new THREE.Vector3(0.098, 0.195, -0.025),
    new THREE.Vector3(0.082, 0.176, 0.045),
  ]);
  const hoodRim = new THREE.Mesh(
    new THREE.TubeGeometry(collarCurve, 24, 0.022, 8, false),
    fleeceMat
  );
  hoodRim.castShadow = true;
  hoodRim.receiveShadow = true;
  hoodGroup.add(hoodRim);

  // Lower draped hood fold hugging flush along the trapezius/upper-back slope (no bulky horizontal pod).
  const drapeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.105, 0.165, -0.042),
    new THREE.Vector3(-0.085, 0.135, -0.108),
    new THREE.Vector3(0, 0.118, -0.134),
    new THREE.Vector3(0.085, 0.135, -0.108),
    new THREE.Vector3(0.105, 0.165, -0.042),
  ]);
  const hoodLowerFold = new THREE.Mesh(
    new THREE.TubeGeometry(drapeCurve, 22, 0.028, 8, false),
    fleeceMat
  );
  hoodLowerFold.scale.set(1, 1.15, 0.72);
  hoodLowerFold.castShadow = true;
  hoodLowerFold.receiveShadow = true;
  hoodGroup.add(hoodLowerFold);

  // Subtle flat bridging cloth connecting the upper rim to the lower fold flush against the back.
  const hoodBridge = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.108, 0.105, 14, 1, false, Math.PI * 0.6, Math.PI * 0.8), fleeceMat);
  hoodBridge.position.set(0, 0.158, -0.052);
  hoodBridge.rotation.x = 0.42;
  hoodBridge.scale.set(1.05, 1, 0.85);
  hoodBridge.castShadow = true;
  hoodBridge.receiveShadow = true;
  hoodGroup.add(hoodBridge);

  // Off-white drawstrings curved precisely along the measured chest surface (zero floating in side view).
  const stringMat = new THREE.MeshStandardMaterial({ color: '#ede7da', roughness: 0.72 });
  const eyeletMat = new THREE.MeshStandardMaterial({
    color: '#1b1d22',
    metalness: 0.65,
    roughness: 0.3,
  });

  for (const side of [-1, 1]) {
    const eyelet = new THREE.Mesh(new THREE.TorusGeometry(0.006, 0.002, 6, 12), eyeletMat);
    eyelet.position.set(side * 0.036, 0.176, 0.095);
    eyelet.rotation.x = -0.35;
    hoodGroup.add(eyelet);

    const cordCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.036, 0.175, 0.096),
      new THREE.Vector3(side * 0.038, 0.138, 0.112),
      new THREE.Vector3(side * 0.04, 0.096, 0.138),
      new THREE.Vector3(side * 0.041, 0.046, 0.151),
    ]);
    const cord = new THREE.Mesh(new THREE.TubeGeometry(cordCurve, 12, 0.0042, 6, false), stringMat);
    cord.castShadow = true;
    hoodGroup.add(cord);

    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.0052, 0.0052, 0.02, 6), eyeletMat);
    tip.position.set(side * 0.041, 0.038, 0.152);
    tip.rotation.x = 0.18;
    hoodGroup.add(tip);
  }

  return hoodGroup;
}

function RiggedPlayerModel({ movementState, visible, ridingMotorcycle = false }: PlayerVisualProps) {
  const groupRef = useRef<THREE.Group>(null);
  const { scene: bodyScene, animations } = useGLTF(ASSET_PATHS.playerBody);
  const { scene: jacketScene } = useGLTF(ASSET_PATHS.playerJacket);
  const { scene: hairScene } = useGLTF(ASSET_PATHS.playerHair);

  const bonesRef = useRef<RiderControlBones>({});
  const footDownBlendRef = useRef(1);

  const sanitizedClips = useMemo(() => preparePlayerClips(animations), [animations]);
  const hoodieTex = useMemo(() => createHoodieFleeceTexture(), []);

  useEffect(() => {
    const boneByName = new Map<string, THREE.Bone>();
    const map: RiderControlBones = {};
    let armatureParent: THREE.Object3D = bodyScene;

    bodyScene.traverse((obj) => {
      if (obj instanceof THREE.Bone) {
        boneByName.set(obj.name, obj);
      }
      if (obj.name === 'Armature' && obj.parent) {
        armatureParent = obj.parent;
      }
      if (obj.name === 'head') map.head = obj;
      if (obj.name === 'neck_01') map.neck = obj;
      if (obj.name === 'spine_02') map.spine02 = obj;
      if (obj.name === 'thigh_l') map.thighL = obj;
      if (obj.name === 'calf_l') map.calfL = obj;
      if (obj.name === 'foot_l') map.footL = obj;

      if (obj instanceof THREE.Mesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        obj.frustumCulled = false;

        const lower = obj.name.toLowerCase();
        const matName =
          !Array.isArray(obj.material) && obj.material?.name
            ? obj.material.name.toLowerCase()
            : '';

        // Hide the ojol helmet, visor, and old hair strands so the modern hairstyle shows cleanly.
        if (lower.includes('helmet') || lower.includes('visor') || matName === 'strands') {
          obj.visible = false;
        }
      }
    });
    bonesRef.current = map;

    // Bind the windbreaker SkinnedMesh onto the body's live skeleton and restyle it as a charcoal streetwear hoodie.
    const fleeceMat = new THREE.MeshStandardMaterial({
      map: hoodieTex,
      color: '#ffffff',
      roughness: 0.9,
      metalness: 0.02,
    });
    const darkTrimMat = new THREE.MeshStandardMaterial({
      color: '#181a1f',
      roughness: 0.85,
      metalness: 0.05,
    });

    const attachedCleanups: Array<() => void> = [];

    if (!bodyScene.getObjectByName('streetwear_hoodie_mesh')) {
      jacketScene.traverse((obj) => {
        if (!(obj instanceof THREE.SkinnedMesh)) return;
        const lower = obj.name.toLowerCase();
        if (lower.includes('zipper')) return;

        const jacketMat: THREE.Material | THREE.Material[] = Array.isArray(obj.material)
          ? obj.material.map((m) =>
              m.name.toLowerCase().includes('lining') ? darkTrimMat : fleeceMat
            )
          : fleeceMat;

        const jacketClone = new THREE.SkinnedMesh(obj.geometry, jacketMat);
        jacketClone.name = 'streetwear_hoodie_mesh';
        jacketClone.castShadow = true;
        jacketClone.receiveShadow = true;
        jacketClone.frustumCulled = false;

        const matchedBones = obj.skeleton.bones.map(
          (b) => boneByName.get(b.name) ?? b
        );
        const sharedSkeleton = new THREE.Skeleton(matchedBones, obj.skeleton.boneInverses);
        jacketClone.bind(sharedSkeleton, obj.bindMatrix);
        armatureParent.add(jacketClone);
        attachedCleanups.push(() => {
          jacketClone.parent?.remove(jacketClone);
        });
      });
    }

    // Attach folded hood & drawstrings to spine_03 so it moves naturally with shoulders.
    const spine03 = boneByName.get('spine_03');
    if (spine03 && !spine03.getObjectByName('streetwear_hood_accessory')) {
      const hood = buildHoodAccessory(fleeceMat);
      spine03.add(hood);
      attachedCleanups.push(() => {
        hood.parent?.remove(hood);
      });
    }

    // Attach trendy textured fringe hair directly to the head bone at zero offset.
    const headBone = boneByName.get('head');
    if (headBone && !headBone.getObjectByName('streetwear_hair_mount')) {
      const hairClone = hairScene.clone(true);
      hairClone.name = 'streetwear_hair_mount';
      hairClone.position.set(0, 0, 0);
      hairClone.traverse((hObj) => {
        if (hObj instanceof THREE.Mesh) {
          hObj.castShadow = true;
          hObj.receiveShadow = true;
          hObj.frustumCulled = false;
          if (!Array.isArray(hObj.material) && hObj.material instanceof THREE.MeshStandardMaterial) {
            const matCopy = hObj.material.clone();
            matCopy.color.set('#1a1715');
            matCopy.roughness = 0.62;
            hObj.material = matCopy;
          }
        }
      });
      headBone.add(hairClone);
      attachedCleanups.push(() => {
        hairClone.parent?.remove(hairClone);
      });
    }

    if (!playerReported) {
      playerReported = true;
      useGameStore.getState().registerAssetLoaded();
    }

    return () => {
      attachedCleanups.forEach((fn) => fn());
    };
  }, [bodyScene, jacketScene, hairScene, hoodieTex]);

  const { actions } = useAnimations(sanitizedClips, groupRef);
  const activeActionRef = useRef<THREE.AnimationAction | null>(null);

  useEffect(() => {
    const names = Object.keys(actions);
    if (names.length === 0) return;

    const findClip = (wanted: string) => {
      const lower = wanted.toLowerCase();
      const exact = names.find((n) => n.toLowerCase() === lower);
      if (exact) return actions[exact] ?? null;
      const partial = names.find((n) => n.toLowerCase().includes(lower));
      return partial ? actions[partial] ?? null : null;
    };

    const nextAction =
      findClip(movementState) ?? findClip('idle') ?? actions[names[0]] ?? null;

    if (!nextAction) return;

    if (nextAction === activeActionRef.current && nextAction.isRunning()) {
      return;
    }

    const prevAction = activeActionRef.current;

    nextAction.enabled = true;
    nextAction.reset();
    nextAction.setLoop(THREE.LoopRepeat, Infinity);
    nextAction.setEffectiveTimeScale(movementState === 'run' ? 1.05 : 1.0);
    nextAction.setEffectiveWeight(1);

    if (prevAction && prevAction !== nextAction) {
      nextAction.crossFadeFrom(prevAction, 0.2, false).play();
    } else {
      nextAction.play();
    }

    activeActionRef.current = nextAction;
  }, [actions, movementState]);

  useEffect(() => {
    return () => {
      Object.values(actions).forEach((action) => action?.stop());
      activeActionRef.current = null;
    };
  }, [actions]);

  // Apply non-accumulating absolute rotations from SIT_RIDE_POSE for head/shoulders turning & left-foot-down when stopped.
  useFrame(({ clock }, rawDelta) => {
    if (!ridingMotorcycle || movementState !== 'sit') return;

    const dt = Math.min(rawDelta, 0.05);
    const bones = bonesRef.current;
    const steer = runtimeSim.vehicle.steerNormalized;
    const absSpeed = Math.abs(runtimeSim.vehicle.speed);
    const speedRatio = Math.min(1, absSpeed / VEHICLE_CONFIG.maxForwardSpeed);
    const breathe = Math.sin(clock.elapsedTime * 2.4) * 0.014;

    const targetFootDown = absSpeed < 0.45 ? 1 : 0;
    footDownBlendRef.current +=
      (targetFootDown - footDownBlendRef.current) * (1 - Math.exp(-8 * dt));
    const footDown = footDownBlendRef.current;

    if (bones.spine02) {
      tempEuler.set(0.06 + speedRatio * 0.14 + breathe, steer * 0.14, -steer * 0.08, 'YXZ');
      tempDeltaQ.setFromEuler(tempEuler);
      bones.spine02.quaternion.copy(BASE_SPINE02_Q).multiply(tempDeltaQ);
    }

    if (bones.neck) {
      tempEuler.set(-speedRatio * 0.05, steer * 0.15, 0, 'YXZ');
      tempDeltaQ.setFromEuler(tempEuler);
      bones.neck.quaternion.copy(BASE_NECK_Q).multiply(tempDeltaQ);
    }

    if (bones.head) {
      tempEuler.set(-speedRatio * 0.06, steer * 0.26, -steer * 0.05, 'YXZ');
      tempDeltaQ.setFromEuler(tempEuler);
      bones.head.quaternion.copy(BASE_HEAD_Q).multiply(tempDeltaQ);
    }

    if (bones.thighL) {
      tempEuler.set(0.56 * footDown, 0, -0.22 * footDown, 'XYZ');
      tempDeltaQ.setFromEuler(tempEuler);
      bones.thighL.quaternion.copy(BASE_THIGH_L_Q).multiply(tempDeltaQ);
    }

    if (bones.calfL) {
      tempEuler.set(-0.54 * footDown, 0, 0, 'XYZ');
      tempDeltaQ.setFromEuler(tempEuler);
      bones.calfL.quaternion.copy(BASE_CALF_L_Q).multiply(tempDeltaQ);
    }

    if (bones.footL) {
      tempEuler.set(0.14 * footDown, 0, 0, 'XYZ');
      tempDeltaQ.setFromEuler(tempEuler);
      bones.footL.quaternion.copy(BASE_FOOT_L_Q).multiply(tempDeltaQ);
    }
  });

  return (
    <group ref={groupRef} visible={visible}>
      <primitive object={bodyScene} />
    </group>
  );
}

interface BoundaryProps {
  visible: boolean;
  children: React.ReactNode;
}

class PlayerModelBoundary extends Component<BoundaryProps, { hasError: boolean }> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch() {
    useGameStore.getState().registerAssetFailed('Karakter Pemain');
  }

  render() {
    if (this.state.hasError) {
      return <PlaceholderCharacter visible={this.props.visible} />;
    }
    return this.props.children;
  }
}

export function PlayerModel({ movementState, visible, ridingMotorcycle }: PlayerVisualProps) {
  return (
    <PlayerModelBoundary visible={visible}>
      <Suspense fallback={<PlaceholderCharacter visible={visible} />}>
        <RiggedPlayerModel
          movementState={movementState}
          visible={visible}
          ridingMotorcycle={ridingMotorcycle}
        />
      </Suspense>
    </PlayerModelBoundary>
  );
}
