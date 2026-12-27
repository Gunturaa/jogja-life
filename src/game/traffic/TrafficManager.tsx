import React, { Component, Suspense, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { ASSET_PATHS } from '../core/config';
import { GraphicsQuality, runtimeSim, useGameStore, WeatherMode } from '../core/gameStore';
import { DRAW_DISTANCE_BUDGETS } from '../engine/renderDistance';
import { useLifeStore } from '../life/lifeStore';
import { TrafficDriver } from './TrafficDriver';
import { trafficLightState } from './trafficLightState';

interface TrafficLaneDef {
  id: string;
  url: string;
  axis: 'x' | 'z';
  direction: 1 | -1;
  laneCoord: number;
  startCoord: number;
  minCoord: number;
  maxCoord: number;
  cruiseSpeed: number;
  halfLength: number;
  headlightZ: number;
  headlightY: number;
  headlightHalfX: number;
  tailZ: number;
  driver: {
    position: [number, number, number];
    scale: number;
    wearHelmet: boolean;
    jacketColor: string;
    isCabinDriver: boolean;
  };
}

// Indonesian left-hand driving lanes along Jalan Raya Condongcatur (z=5.2 & z=9.2) and Jalan Perumahan (x=16.5 & x=20.5).
const TRAFFIC_VEHICLES: TrafficLaneDef[] = [
  {
    id: 'angkot-east',
    url: ASSET_PATHS.angkot,
    axis: 'x',
    direction: 1,
    laneCoord: 5.2,
    startCoord: -38,
    minCoord: -1440,
    maxCoord: 420,
    cruiseSpeed: 9.2,
    halfLength: 2.0,
    headlightZ: 1.92,
    headlightY: 0.72,
    headlightHalfX: 0.48,
    tailZ: -1.92,
    driver: {
      position: [-0.36, -0.04, 0.74],
      scale: 0.94,
      wearHelmet: false,
      jacketColor: '#34587c',
      isCabinDriver: true,
    },
  },
  {
    id: 'scooter-north',
    url: ASSET_PATHS.maxiScooter,
    axis: 'z',
    direction: -1,
    laneCoord: 16.5,
    startCoord: 30,
    minCoord: -230,
    maxCoord: 1900,
    cruiseSpeed: 10.5,
    halfLength: 1.0,
    headlightZ: 0.82,
    headlightY: 0.84,
    headlightHalfX: 0,
    tailZ: -0.96,
    driver: {
      position: [0, 0.0, -0.09],
      scale: 0.97,
      wearHelmet: true,
      jacketColor: '#1f834c',
      isCabinDriver: false,
    },
  },
  {
    id: 'pickup-west',
    url: ASSET_PATHS.pickupTruck,
    axis: 'x',
    direction: -1,
    laneCoord: 9.2,
    startCoord: 42,
    minCoord: -1440,
    maxCoord: 420,
    cruiseSpeed: 10.2,
    halfLength: 2.1,
    headlightZ: 1.94,
    headlightY: 0.78,
    headlightHalfX: 0.5,
    tailZ: -2.18,
    driver: {
      position: [-0.36, 0.0, 0.6],
      scale: 0.93,
      wearHelmet: false,
      jacketColor: '#5c6b47',
      isCabinDriver: true,
    },
  },
  {
    id: 'transjogja-ringroad',
    url: ASSET_PATHS.cityBus,
    axis: 'x',
    direction: -1,
    laneCoord: 12.2,
    startCoord: 260,
    minCoord: -1440,
    maxCoord: 420,
    cruiseSpeed: 11.0,
    halfLength: 6.1,
    headlightZ: 5.95,
    headlightY: 1.0,
    headlightHalfX: 0.95,
    tailZ: -5.95,
    driver: {
      position: [-0.62, 0.45, 4.95],
      scale: 0.95,
      wearHelmet: false,
      jacketColor: '#235943',
      isCabinDriver: true,
    },
  },
  {
    id: 'jakal-scooter',
    url: ASSET_PATHS.maxiScooter,
    axis: 'z',
    direction: 1,
    laneCoord: -1457.5,
    startCoord: 1220,
    minCoord: 30,
    maxCoord: 1900,
    cruiseSpeed: 9.8,
    halfLength: 1.0,
    headlightZ: 0.82,
    headlightY: 0.84,
    headlightHalfX: 0,
    tailZ: -0.96,
    driver: {
      position: [0, 0.0, -0.09],
      scale: 0.97,
      wearHelmet: true,
      jacketColor: '#246c9e',
      isCabinDriver: false,
    },
  },
  {
    id: 'malioboro-angkot',
    url: ASSET_PATHS.angkot,
    axis: 'z',
    direction: 1,
    laneCoord: -2377.5,
    startCoord: 3480,
    minCoord: 2715,
    maxCoord: 3760,
    cruiseSpeed: 6.2,
    halfLength: 2.0,
    headlightZ: 1.92,
    headlightY: 0.72,
    headlightHalfX: 0.48,
    tailZ: -1.92,
    driver: {
      position: [-0.36, -0.04, 0.74],
      scale: 0.94,
      wearHelmet: false,
      jacketColor: '#4e5d3a',
      isCabinDriver: true,
    },
  },
  {
    id: 'sudirman-transjogja',
    url: ASSET_PATHS.cityBus,
    axis: 'x',
    direction: -1,
    laneCoord: 2677.6,
    startCoord: -2290,
    minCoord: -2345,
    maxCoord: -1490,
    cruiseSpeed: 9.2,
    halfLength: 6.1,
    headlightZ: 5.95,
    headlightY: 1.0,
    headlightHalfX: 0.95,
    tailZ: -5.95,
    driver: {
      position: [-0.62, 0.45, 4.95],
      scale: 0.95,
      wearHelmet: false,
      jacketColor: '#235943',
      isCabinDriver: true,
    },
  },
  {
    id: 'gejayan-pickup',
    url: ASSET_PATHS.pickupTruck,
    axis: 'z',
    direction: 1,
    laneCoord: 21.0,
    startCoord: 1850,
    minCoord: 65,
    maxCoord: 1915,
    cruiseSpeed: 9.6,
    halfLength: 2.1,
    headlightZ: 1.94,
    headlightY: 0.78,
    headlightHalfX: 0.5,
    tailZ: -2.18,
    driver: {
      position: [-0.36, 0.0, 0.6],
      scale: 0.93,
      wearHelmet: false,
      jacketColor: '#6d5846',
      isCabinDriver: true,
    },
  },
];

function TrafficVehicle({
  def,
  index,
  weather,
  lightsOn,
}: {
  def: TrafficLaneDef;
  index: number;
  weather: WeatherMode;
  lightsOn: boolean;
}) {
  const { scene } = useGLTF(def.url);
  const groupRef = useRef<THREE.Group>(null);
  const coordRef = useRef(def.startCoord);
  const speedRef = useRef(def.cruiseSpeed);
  const wheelSpinRef = useRef(0);

  const { cloned, wheels } = useMemo(() => {
    const copy = scene.clone(true);
    const foundWheels: THREE.Object3D[] = [];
    copy.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;

        // Clearer windshield tint so seated drivers inside Angkot and Pickup cabins remain clearly visible.
        const tweakGlass = (mat: THREE.Material) => {
          const name = mat.name.toLowerCase();
          if (
            (name.includes('bus_glass') || name === 'glass') &&
            mat instanceof THREE.MeshStandardMaterial
          ) {
            const glassCopy = mat.clone();
            glassCopy.transparent = true;
            glassCopy.opacity = 0.28;
            glassCopy.depthWrite = false;
            glassCopy.roughness = 0.14;
            glassCopy.metalness = 0.12;
            return glassCopy;
          }
          return mat;
        };

        if (Array.isArray(obj.material)) {
          obj.material = obj.material.map(tweakGlass);
        } else if (obj.material) {
          obj.material = tweakGlass(obj.material);
        }
      }
      if (obj.name.toLowerCase().includes('wheel') && !obj.name.toLowerCase().includes('guard')) {
        foundWheels.push(obj);
      }
    });
    return { cloned: copy, wheels: foundWheels };
  }, [scene]);

  const yaw =
    def.axis === 'x'
      ? def.direction === 1
        ? Math.PI / 2
        : -Math.PI / 2
      : def.direction === 1
        ? 0
        : Math.PI;

  useFrame((_, rawDelta) => {
    if (!groupRef.current) return;
    const dt = Math.min(rawDelta, 0.05);

    const curX = def.axis === 'x' ? coordRef.current : def.laneCoord;
    const curZ = def.axis === 'z' ? coordRef.current : def.laneCoord;

    const fwdX = def.axis === 'x' ? def.direction : 0;
    const fwdZ = def.axis === 'z' ? def.direction : 0;

    // Obstacle check: yield smoothly for player, RX-King, or cross-traffic at the Condongcatur intersection.
    let shouldStop = false;

    const checkObstacle = (ox: number, oz: number, safeAhead: number, laneHalfWidth: number) => {
      const dx = ox - curX;
      const dz = oz - curZ;
      const along = dx * fwdX + dz * fwdZ;
      const lateral = Math.abs(dx * -fwdZ + dz * fwdX);
      if (along > 0.2 && along < safeAhead && lateral < laneHalfWidth) {
        shouldStop = true;
      }
    };

    checkObstacle(runtimeSim.playerPosition.x, runtimeSim.playerPosition.z, def.halfLength + 6.5, 2.2);
    checkObstacle(runtimeSim.vehicle.x, runtimeSim.vehicle.z, def.halfLength + 7.2, 2.3);

    // Obey live traffic signals before entering Perempatan Condongcatur (18.5, 7.2).
    const distToCross =
      def.axis === 'x'
        ? (18.5 - curX) * def.direction
        : (7.2 - curZ) * def.direction;
    const mySignal = def.axis === 'x' ? trafficLightState.ewSignal : trafficLightState.nsSignal;
    const stopZoneNear = def.halfLength + 4.4;
    const stopZoneFar = def.halfLength + 10.5;
    if (mySignal !== 'green' && distToCross > stopZoneNear && distToCross < stopZoneFar) {
      shouldStop = true;
    }

    // Yield to earlier traffic vehicles already inside the crossroads (18.5, 7.2).
    if (distToCross > 3.5 && distToCross < 11.5) {
      for (let i = 0; i < runtimeSim.trafficPositions.length; i++) {
        if (i === index) continue;
        const other = runtimeSim.trafficPositions[i];
        if (!other) continue;
        const otherDistToCross = Math.hypot(other.x - 18.5, other.z - 7.2);
        if (otherDistToCross < 6.5 && i < index) {
          shouldStop = true;
        }
      }
    }

    const rainFactor = weather === 'rain' ? 0.8 : 1.0;
    const targetSpeed = shouldStop ? 0 : def.cruiseSpeed * rainFactor;
    const accelRate = shouldStop ? 9.5 : 3.2;
    speedRef.current += (targetSpeed - speedRef.current) * (1 - Math.exp(-accelRate * dt));

    coordRef.current += speedRef.current * def.direction * dt;
    if (def.direction === 1 && coordRef.current > def.maxCoord) {
      coordRef.current = def.minCoord;
    } else if (def.direction === -1 && coordRef.current < def.minCoord) {
      coordRef.current = def.maxCoord;
    }

    // Keep corridor traffic lively near the player across the 4.2km 1:1 Yogyakarta map:
    // if player is on this road corridor but this vehicle is > 280m away, stage it 88m upstream.
    const playerAlong = def.axis === 'x' ? runtimeSim.playerPosition.x : runtimeSim.playerPosition.z;
    const playerLat = def.axis === 'x' ? runtimeSim.playerPosition.z : runtimeSim.playerPosition.x;
    if (
      Math.abs(playerLat - def.laneCoord) < 55 &&
      playerAlong >= def.minCoord + 20 &&
      playerAlong <= def.maxCoord - 20 &&
      Math.abs(coordRef.current - playerAlong) > 280
    ) {
      const staged = THREE.MathUtils.clamp(
        playerAlong - def.direction * 88,
        def.minCoord + 8,
        def.maxCoord - 8
      );
      if (Math.abs(staged - playerAlong) > 28) {
        coordRef.current = staged;
      }
    }

    const nextX = def.axis === 'x' ? coordRef.current : def.laneCoord;
    const nextZ = def.axis === 'z' ? coordRef.current : def.laneCoord;

    groupRef.current.position.set(nextX, 0.02, nextZ);
    groupRef.current.rotation.y = yaw;

    const maxVisDist = DRAW_DISTANCE_BUDGETS[useGameStore.getState().graphicsQuality].trafficMaxDist;
    const dxPlayer = nextX - runtimeSim.playerPosition.x;
    const dzPlayer = nextZ - runtimeSim.playerPosition.z;
    const isVisible = dxPlayer * dxPlayer + dzPlayer * dzPlayer <= maxVisDist * maxVisDist;
    if (groupRef.current.visible !== isVisible) {
      groupRef.current.visible = isVisible;
    }

    if (isVisible) {
      wheelSpinRef.current += (speedRef.current * dt) / 0.34;
      for (let i = 0; i < wheels.length; i++) {
        wheels[i].rotation.x = wheelSpinRef.current;
      }
    }

    runtimeSim.trafficPositions[index] = { x: nextX, z: nextZ };
  });

  const initX = def.axis === 'x' ? def.startCoord : def.laneCoord;
  const initZ = def.axis === 'z' ? def.startCoord : def.laneCoord;

  return (
    <group ref={groupRef} position={[initX, 0.02, initZ]} rotation={[0, yaw, 0]}>
      <primitive object={cloned} />
      <TrafficDriver
        position={def.driver.position}
        scale={def.driver.scale}
        wearHelmet={def.driver.wearHelmet}
        jacketColor={def.driver.jacketColor}
        isCabinDriver={def.driver.isCabinDriver}
        speedRef={speedRef}
        phaseOffset={index * 1.7}
      />
      {lightsOn &&
        (def.headlightHalfX > 0 ? (
          <>
            <mesh position={[-def.headlightHalfX, def.headlightY, def.headlightZ]}>
              <sphereGeometry args={[0.07, 8, 8]} />
              <meshBasicMaterial color="#fff3cc" />
            </mesh>
            <mesh position={[def.headlightHalfX, def.headlightY, def.headlightZ]}>
              <sphereGeometry args={[0.07, 8, 8]} />
              <meshBasicMaterial color="#fff3cc" />
            </mesh>
            <mesh position={[-def.headlightHalfX, def.headlightY, def.tailZ]}>
              <sphereGeometry args={[0.06, 8, 8]} />
              <meshBasicMaterial color="#ff3b2f" />
            </mesh>
            <mesh position={[def.headlightHalfX, def.headlightY, def.tailZ]}>
              <sphereGeometry args={[0.06, 8, 8]} />
              <meshBasicMaterial color="#ff3b2f" />
            </mesh>
          </>
        ) : (
          <>
            <mesh position={[0, def.headlightY, def.headlightZ]}>
              <sphereGeometry args={[0.065, 8, 8]} />
              <meshBasicMaterial color="#fff3cc" />
            </mesh>
            <mesh position={[0, def.headlightY - 0.08, def.tailZ]}>
              <sphereGeometry args={[0.055, 8, 8]} />
              <meshBasicMaterial color="#ff3b2f" />
            </mesh>
          </>
        ))}
    </group>
  );
}

class TrafficBoundary extends Component<{ children: React.ReactNode }, { hasError: boolean }> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    return this.state.hasError ? null : this.props.children;
  }
}

export function TrafficManager({
  weather,
  quality,
}: {
  weather: WeatherMode;
  quality: GraphicsQuality;
}) {
  const isEveningOrNight = useLifeStore((s) => {
    const h = s.timeMinutes / 60;
    return h >= 17.5 || h < 6.0;
  });

  const activeCount = quality === 'low' ? 4 : TRAFFIC_VEHICLES.length;
  const lightsOn = weather !== 'clear' || isEveningOrNight;

  return (
    <TrafficBoundary>
      <Suspense fallback={null}>
        <group>
          {TRAFFIC_VEHICLES.slice(0, activeCount).map((def, idx) => (
            <TrafficVehicle
              key={def.id}
              def={def}
              index={idx}
              weather={weather}
              lightsOn={lightsOn}
            />
          ))}
        </group>
      </Suspense>
    </TrafficBoundary>
  );
}
