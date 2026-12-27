import { useEffect, useState } from 'react';
import { DISTRICT_LANDMARKS } from '../../data/jobs/deliveries';
import { runtimeSim, useGameStore } from '../../game/core/gameStore';
import { getRouteById, useJobStore } from '../../game/jobs/jobStore';
import { useLifeStore } from '../../game/life/lifeStore';
import {
  JOGJA_ROAD_CHUNKS,
  resolveJogjaStreetName,
} from '../../game/world/streaming/JogjaRoadNetwork';
import { EnergyIcon, HungerIcon } from '../hud/HudIcons';

const RADAR_W = 192;
const RADAR_H = 114;

export function MiniMapWidget() {
  const controlMode = useGameStore((s) => s.controlMode);
  const activeZone = useGameStore((s) => s.activeZone);
  const activeJob = useJobStore((s) => s.activeJob);
  const activeModal = useLifeStore((s) => s.activeModal);
  const hunger = useLifeStore((s) => s.hunger);
  const energy = useLifeStore((s) => s.energy);
  const openModal = useLifeStore((s) => s.openModal);

  const [, setTick] = useState(0);
  const visible = activeModal === null;

  useEffect(() => {
    if (!visible) return;
    const id = window.setInterval(() => setTick((t) => t + 1), 110);
    return () => window.clearInterval(id);
  }, [visible]);

  if (!visible) return null;

  const px = runtimeSim.playerPosition.x;
  const pz = runtimeSim.playerPosition.z;
  const cx = RADAR_W / 2;
  const cy = RADAR_H / 2;

  // Dynamic GTA-style radar zoom: wider road sight when cruising on RX-King, tighter on foot.
  const radarRange = controlMode === 'vehicle' ? 115 : 58;
  const scale = RADAR_H / (radarRange * 2);

  const relX = (wx: number) => cx + (wx - px) * scale;
  const relY = (wz: number) => cy + (wz - pz) * scale;

  const facingYaw =
    controlMode === 'vehicle' ? runtimeSim.vehicle.yaw : runtimeSim.playerFacingYaw;
  const arrowDeg = 180 - (facingYaw * 180) / Math.PI;

  const route = activeJob ? getRouteById(activeJob.routeId) : undefined;
  const targetPos =
    activeJob && route
      ? activeJob.stage === 'pickup'
        ? route.pickupPosition
        : route.dropoffPosition
      : null;

  const zoneTitle = resolveJogjaStreetName(px, pz, activeZone === 'kos-interior');
  const hungerPct = Math.round(hunger);
  const energyPct = Math.round(energy);

  return (
    <div className="game-radar-unit">
      <div className="game-radar-street-bar">
        <span className="game-radar-street-name">{zoneTitle}</span>
        <span className="game-radar-key-hint" aria-hidden="true">
          M
        </span>
      </div>

      <button
        type="button"
        className="game-radar-frame"
        onClick={() => openModal('map')}
        aria-label={`Buka Peta Penuh (${zoneTitle}) [M]`}
        title="Buka Peta Penuh [M]"
      >
        <svg
          width={RADAR_W}
          height={RADAR_H}
          viewBox={`0 0 ${RADAR_W} ${RADAR_H}`}
          aria-hidden="true"
        >
          <rect width={RADAR_W} height={RADAR_H} fill="#141311" />

          {activeZone === 'kos-interior' ? (
            <g>
              <rect
                x={cx - 34}
                y={cy - 26}
                width="68"
                height="52"
                fill="#26231f"
                stroke="#80786e"
                strokeWidth="1.5"
              />
              <text
                x={cx}
                y={cy + 3}
                textAnchor="middle"
                fill="#c8c0b4"
                fontSize="8.5"
                fontWeight="700"
              >
                INTERIOR KOS
              </text>
            </g>
          ) : (
            <g>
              {/* Condongcatur Core Cross */}
              <rect
                x={relX(-64)}
                y={relY(3.2)}
                width={128 * scale}
                height={8.0 * scale}
                fill="#3b3833"
              />
              <rect
                x={relX(14.5)}
                y={relY(-64)}
                width={8.0 * scale}
                height={128 * scale}
                fill="#3b3833"
              />

              {/* Streamed 1:1 Yogyakarta Road Corridors */}
              {JOGJA_ROAD_CHUNKS.map((c) => {
                const w = c.axis === 'x' ? c.length : c.width;
                const h = c.axis === 'z' ? c.length : c.width;
                return (
                  <rect
                    key={c.id}
                    x={relX(c.centerX - w / 2)}
                    y={relY(c.centerZ - h / 2)}
                    width={Math.max(2, w * scale)}
                    height={Math.max(2, h * scale)}
                    fill="#3b3833"
                  />
                );
              })}

              {/* Bundaran UGM & Simpang Tugu circles */}
              <circle cx={relX(-1460)} cy={relY(1935)} r={22 * scale} fill="#3b3833" />
              <circle cx={relX(-1460)} cy={relY(1935)} r={8.6 * scale} fill="#2d4c2d" />
              <circle cx={relX(-2380)} cy={relY(2680)} r={21 * scale} fill="#3b3833" />
              <circle cx={relX(-2380)} cy={relY(2680)} r={5.5 * scale} fill="#e87d4b" />

              {/* Landmarks */}
              {DISTRICT_LANDMARKS.map((lm) => (
                <rect
                  key={lm.id}
                  x={relX(lm.position[0]) - 2}
                  y={relY(lm.position[2]) - 2}
                  width={4}
                  height={4}
                  fill="#8c8478"
                />
              ))}

              {/* Moving traffic vehicles */}
              {runtimeSim.trafficPositions.map((t, idx) =>
                t ? <circle key={idx} cx={relX(t.x)} cy={relY(t.z)} r={2.2} fill="#c8c0b4" /> : null
              )}

              {/* Parked Yamaha RX-King marker when on foot */}
              {controlMode !== 'vehicle' && (
                <rect
                  x={Math.max(5, Math.min(RADAR_W - 11, relX(runtimeSim.vehicle.x) - 3))}
                  y={Math.max(5, Math.min(RADAR_H - 11, relY(runtimeSim.vehicle.z) - 3))}
                  width={6}
                  height={6}
                  fill="#e87d4b"
                  stroke="#121110"
                  strokeWidth="1"
                />
              )}

              {/* Active Mission / Delivery Blip (clamped to radar edge) */}
              {targetPos && (
                <g
                  transform={`translate(${Math.max(9, Math.min(RADAR_W - 9, relX(targetPos[0])))}, ${Math.max(9, Math.min(RADAR_H - 9, relY(targetPos[2])))})`}
                >
                  <circle r={6.5} fill="none" stroke="#e87d4b" strokeWidth="1.5" />
                  <circle r={3.2} fill="#e87d4b" />
                </g>
              )}

              {/* Directional player chevron */}
              <g transform={`translate(${cx}, ${cy}) rotate(${arrowDeg})`}>
                <polygon
                  points="0,-6 4.6,5 0,2.6 -4.6,5"
                  fill="#f5f0e6"
                  stroke="#121110"
                  strokeWidth="1.2"
                />
              </g>
            </g>
          )}

          {/* North compass indicator */}
          <rect x={RADAR_W - 18} y={5} width={13} height={13} fill="#121110" stroke="#80786e" strokeWidth="1" />
          <text
            x={RADAR_W - 11.5}
            y={14.5}
            textAnchor="middle"
            fill="#f5f0e6"
            fontSize="8.5"
            fontWeight="800"
          >
            U
          </text>
        </svg>
      </button>

      {/* Fused Hunger/Energy vitals bar */}
      <div className="game-radar-vitals">
        <div
          className="game-vital-segment"
          role="meter"
          aria-label={`Lapar ${hungerPct}%`}
          aria-valuenow={hungerPct}
          aria-valuemin={0}
          aria-valuemax={100}
          title={`Lapar ${hungerPct}%`}
        >
          <HungerIcon size={12} />
          <div className="game-vital-track">
            <div
              className={hungerPct < 25 ? 'game-vital-fill game-vital-low' : 'game-vital-fill game-vital-hunger'}
              style={{ width: `${hungerPct}%` }}
            />
          </div>
        </div>

        <div
          className="game-vital-segment"
          role="meter"
          aria-label={`Energi ${energyPct}%`}
          aria-valuenow={energyPct}
          aria-valuemin={0}
          aria-valuemax={100}
          title={`Energi ${energyPct}%`}
        >
          <EnergyIcon size={12} />
          <div className="game-vital-track">
            <div
              className={energyPct < 25 ? 'game-vital-fill game-vital-low' : 'game-vital-fill game-vital-energy'}
              style={{ width: `${energyPct}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
