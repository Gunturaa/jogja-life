import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { ASSET_PATHS } from '../core/config';
import { SIT_RIDE_POSE } from '../player/sitPoseData';

export interface TrafficDriverProps {
  position: [number, number, number];
  scale: number;
  wearHelmet: boolean;
  jacketColor: string;
  trimColor?: string;
  isCabinDriver?: boolean;
  speedRef: React.MutableRefObject<number>;
  phaseOffset?: number;
}

const PELVIS_REST_Y = 0.82825;

function baseSitQuat(name: string): THREE.Quaternion {
  const q = SIT_RIDE_POSE[name];
  return q ? new THREE.Quaternion(q[0], q[1], q[2], q[3]).normalize() : new THREE.Quaternion();
}

const BASE_HEAD_Q = baseSitQuat('head');
const BASE_SPINE02_Q = baseSitQuat('spine_02');
const BASE_THIGH_L_Q = baseSitQuat('thigh_l');
const BASE_CALF_L_Q = baseSitQuat('calf_l');
const BASE_FOOT_L_Q = baseSitQuat('foot_l');

const tempEuler = new THREE.Euler();
const tempDeltaQ = new THREE.Quaternion();

interface DriverBones {
  head?: THREE.Object3D;
  spine02?: THREE.Object3D;
  thighL?: THREE.Object3D;
  calfL?: THREE.Object3D;
  footL?: THREE.Object3D;
}

export function TrafficDriver({
  position,
  scale,
  wearHelmet,
  jacketColor,
  trimColor = '#1c2026',
  isCabinDriver = false,
  speedRef,
  phaseOffset = 0,
}: TrafficDriverProps) {
  const { scene: bodyScene } = useGLTF(ASSET_PATHS.playerBody);
  const { scene: jacketScene } = useGLTF(ASSET_PATHS.playerJacket);
  const { scene: hairScene } = useGLTF(ASSET_PATHS.playerHair);

  const bonesRef = useRef<DriverBones>({});
  const footDownBlendRef = useRef(0);
  const clockRef = useRef(phaseOffset);

  const { driverRoot, disposables } = useMemo(() => {
    const copy = cloneSkinned(bodyScene);
    const createdMats: THREE.Material[] = [];

    // Strip any player-specific streetwear attachments copied from the shared player scene.
    const toRemove: THREE.Object3D[] = [];
    copy.traverse((obj) => {
      if (
        obj.name === 'streetwear_hoodie_mesh' ||
        obj.name === 'streetwear_hood_accessory' ||
        obj.name === 'streetwear_hair_mount'
      ) {
        toRemove.push(obj);
      }
    });
    for (const node of toRemove) {
      node.parent?.remove(node);
    }

    const boneByName = new Map<string, THREE.Bone>();
    let armatureParent: THREE.Object3D = copy;

    copy.traverse((obj) => {
      if (obj instanceof THREE.Bone) {
        boneByName.set(obj.name, obj);
      }
      if (obj.name === 'Armature' && obj.parent) {
        armatureParent = obj.parent;
      }

      if (obj instanceof THREE.Mesh) {
        obj.castShadow = !isCabinDriver;
        obj.receiveShadow = true;
        obj.frustumCulled = false;

        const lower = obj.name.toLowerCase();
        const matName =
          !Array.isArray(obj.material) && obj.material?.name
            ? obj.material.name.toLowerCase()
            : '';

        if (lower.includes('helmet') || lower.includes('visor')) {
          obj.visible = wearHelmet;
        } else if (matName === 'strands') {
          obj.visible = false;
        } else {
          obj.visible = true;
        }

        // Subtle ambient lift on cabin drivers so faces stay readable behind tinted glass at night.
        if (
          isCabinDriver &&
          !Array.isArray(obj.material) &&
          obj.material instanceof THREE.MeshStandardMaterial
        ) {
          const matCopy = obj.material.clone();
          matCopy.emissive.set('#28221c');
          matCopy.emissiveIntensity = 0.22;
          obj.material = matCopy;
          createdMats.push(matCopy);
        }
      }
    });

    // Apply clean seated driving/riding pose across all bones and reset pelvis translation.
    const pelvis = boneByName.get('pelvis');
    if (pelvis) {
      pelvis.position.set(0, PELVIS_REST_Y, 0);
    }
    for (const [boneName, q] of Object.entries(SIT_RIDE_POSE)) {
      const bone = boneByName.get(boneName);
      if (bone) {
        bone.quaternion.set(q[0], q[1], q[2], q[3]).normalize();
      }
    }

    // Bind windbreaker/jacket SkinnedMesh onto the driver's own cloned skeleton.
    const jacketMat = new THREE.MeshStandardMaterial({
      color: jacketColor,
      roughness: 0.78,
      metalness: 0.04,
      emissive: isCabinDriver ? new THREE.Color(jacketColor) : new THREE.Color('#000000'),
      emissiveIntensity: isCabinDriver ? 0.12 : 0,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: trimColor,
      roughness: 0.82,
      metalness: 0.06,
    });
    createdMats.push(jacketMat, trimMat);

    jacketScene.traverse((obj) => {
      if (!(obj instanceof THREE.SkinnedMesh)) return;
      const lower = obj.name.toLowerCase();
      if (lower.includes('zipper')) return;

      const mat: THREE.Material | THREE.Material[] = Array.isArray(obj.material)
        ? obj.material.map((m) => (m.name.toLowerCase().includes('lining') ? trimMat : jacketMat))
        : jacketMat;

      const jacketClone = new THREE.SkinnedMesh(obj.geometry, mat);
      jacketClone.name = 'traffic_driver_jacket';
      jacketClone.castShadow = !isCabinDriver;
      jacketClone.receiveShadow = true;
      jacketClone.frustumCulled = false;

      const matchedBones = obj.skeleton.bones.map((b) => boneByName.get(b.name) ?? b);
      const skeleton = new THREE.Skeleton(matchedBones, obj.skeleton.boneInverses);
      jacketClone.bind(skeleton, obj.bindMatrix);
      armatureParent.add(jacketClone);
    });

    // Mount hair for unhelmeted car drivers.
    if (!wearHelmet) {
      const headBone = boneByName.get('head');
      if (headBone) {
        const hairClone = hairScene.clone(true);
        hairClone.name = 'traffic_driver_hair';
        hairClone.traverse((hObj) => {
          if (hObj instanceof THREE.Mesh) {
            hObj.castShadow = false;
            hObj.receiveShadow = true;
            if (!Array.isArray(hObj.material) && hObj.material instanceof THREE.MeshStandardMaterial) {
              const hairMat = hObj.material.clone();
              hairMat.color.set('#1a1715');
              hairMat.roughness = 0.65;
              hObj.material = hairMat;
              createdMats.push(hairMat);
            }
          }
        });
        headBone.add(hairClone);
      }
    }

    bonesRef.current = {
      head: boneByName.get('head'),
      spine02: boneByName.get('spine_02'),
      thighL: boneByName.get('thigh_l'),
      calfL: boneByName.get('calf_l'),
      footL: boneByName.get('foot_l'),
    };

    return { driverRoot: copy, disposables: createdMats };
  }, [bodyScene, jacketScene, hairScene, wearHelmet, jacketColor, trimColor, isCabinDriver]);

  useEffect(() => {
    return () => {
      disposables.forEach((m) => m.dispose());
    };
  }, [disposables]);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    clockRef.current += dt;
    const t = clockRef.current;
    const speed = speedRef.current;
    const bones = bonesRef.current;

    // Gentle alert head scanning while driving or waiting at the intersection.
    if (bones.head) {
      const scanYaw = Math.sin(t * 0.75) * 0.14;
      const roadPitch = speed < 0.5 ? 0.04 : 0;
      tempEuler.set(roadPitch, scanYaw, 0, 'YXZ');
      tempDeltaQ.setFromEuler(tempEuler);
      bones.head.quaternion.copy(BASE_HEAD_Q).multiply(tempDeltaQ);
    }

    if (bones.spine02) {
      const roadBob = Math.sin(t * (speed > 0.5 ? 9.5 : 2.1)) * (speed > 0.5 ? 0.015 : 0.008);
      tempEuler.set(roadBob, 0, 0, 'YXZ');
      tempDeltaQ.setFromEuler(tempEuler);
      bones.spine02.quaternion.copy(BASE_SPINE02_Q).multiply(tempDeltaQ);
    }

    // Scooter riders lower their left foot to the asphalt when stopped for traffic or the player.
    if (!isCabinDriver) {
      const targetFootDown = speed < 0.45 ? 1 : 0;
      footDownBlendRef.current +=
        (targetFootDown - footDownBlendRef.current) * (1 - Math.exp(-8 * dt));
      const f = footDownBlendRef.current;

      if (bones.thighL) {
        tempEuler.set(0.56 * f, 0, -0.22 * f, 'XYZ');
        tempDeltaQ.setFromEuler(tempEuler);
        bones.thighL.quaternion.copy(BASE_THIGH_L_Q).multiply(tempDeltaQ);
      }
      if (bones.calfL) {
        tempEuler.set(-0.54 * f, 0, 0, 'XYZ');
        tempDeltaQ.setFromEuler(tempEuler);
        bones.calfL.quaternion.copy(BASE_CALF_L_Q).multiply(tempDeltaQ);
      }
      if (bones.footL) {
        tempEuler.set(0.14 * f, 0, 0, 'XYZ');
        tempDeltaQ.setFromEuler(tempEuler);
        bones.footL.quaternion.copy(BASE_FOOT_L_Q).multiply(tempDeltaQ);
      }
    }
  });

  return (
    <group position={position} scale={scale}>
      <primitive object={driverRoot} />
    </group>
  );
}
