import { soundEngine } from '../../game/audio/SoundEngine';
import { useGameStore } from '../../game/core/gameStore';
import { useLifeStore } from '../../game/life/lifeStore';
import {
  FuelIcon,
  HeadlightIcon,
  HornIcon,
  TurnLeftIcon,
  TurnRightIcon,
} from './HudIcons';

const MAX_SPEED_DISPLAY = 120;
const GAUGE_RADIUS = 54;
const GAUGE_CX = 72;
const GAUGE_CY = 72;
const ARC_START_DEG = 135;
const ARC_SWEEP_DEG = 250;

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = (angleDeg * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeArc(cx: number, cy: number, r: number, startDeg: number, endDeg: number): string {
  const start = polarToCartesian(cx, cy, r, startDeg);
  const end = polarToCartesian(cx, cy, r, endDeg);
  const largeArc = endDeg - startDeg <= 180 ? 0 : 1;
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

const SPEED_TICKS = [0, 20, 40, 60, 80, 100, 120];

export function MotoSpeedometer() {
  const vehicleSpeedKmh = useGameStore((s) => s.vehicleSpeedKmh);
  const vehicleGearLabel = useGameStore((s) => s.vehicleGearLabel);
  const headlightOn = useGameStore((s) => s.headlightOn);
  const turnSignal = useGameStore((s) => s.turnSignal);
  const audioEnabled = useGameStore((s) => s.audioEnabled);
  const toggleHeadlight = useGameStore((s) => s.toggleHeadlight);
  const toggleTurnSignal = useGameStore((s) => s.toggleTurnSignal);

  const vehicleFuel = useLifeStore((s) => s.vehicleFuel);
  const fuelPct = Math.round(vehicleFuel);
  const speedRatio = Math.max(0, Math.min(1, vehicleSpeedKmh / MAX_SPEED_DISPLAY));

  const trackPath = describeArc(
    GAUGE_CX,
    GAUGE_CY,
    GAUGE_RADIUS,
    ARC_START_DEG,
    ARC_START_DEG + ARC_SWEEP_DEG
  );
  const activeSweep = Math.max(2, speedRatio * ARC_SWEEP_DEG);
  const activePath = describeArc(
    GAUGE_CX,
    GAUGE_CY,
    GAUGE_RADIUS,
    ARC_START_DEG,
    ARC_START_DEG + activeSweep
  );

  // Right-side fuel gauge arc (from bottom-right up to top-right).
  const fuelStart = 42;
  const fuelMaxSweep = 66;
  const fuelTrack = describeArc(GAUGE_CX, GAUGE_CY, 64, fuelStart - fuelMaxSweep, fuelStart);
  const fuelFillStart = fuelStart - (fuelPct / 100) * fuelMaxSweep;
  const fuelFill =
    fuelPct > 1 ? describeArc(GAUGE_CX, GAUGE_CY, 64, fuelFillStart, fuelStart) : '';

  return (
    <section className="game-speedo-cluster" aria-label="Instrumen Yamaha RX-King">
      <div className="game-speedo-dial-wrap">
        <svg
          className="game-speedo-svg"
          width="150"
          height="136"
          viewBox="0 0 150 136"
          role="img"
          aria-label={`Kecepatan ${vehicleSpeedKmh} km per jam, Gigi ${vehicleGearLabel}, BBM ${fuelPct} persen`}
        >
          {/* Dark instrument housing */}
          <circle
            cx={GAUGE_CX}
            cy={GAUGE_CY}
            r="60"
            fill="rgba(18, 17, 16, 0.92)"
            stroke="#59534c"
            strokeWidth="1.5"
          />

          {/* Speedometer track & active sweeping arc */}
          <path
            d={trackPath}
            fill="none"
            stroke="#2f2b27"
            strokeWidth="7"
            strokeLinecap="butt"
          />
          {vehicleSpeedKmh > 0 && (
            <path
              d={activePath}
              fill="none"
              stroke="#e87d4b"
              strokeWidth="7"
              strokeLinecap="butt"
            />
          )}

          {/* Tick marks & speed numbers */}
          {SPEED_TICKS.map((val) => {
            const deg = ARC_START_DEG + (val / MAX_SPEED_DISPLAY) * ARC_SWEEP_DEG;
            const outer = polarToCartesian(GAUGE_CX, GAUGE_CY, 48, deg);
            const inner = polarToCartesian(GAUGE_CX, GAUGE_CY, 42, deg);
            const labelPos = polarToCartesian(GAUGE_CX, GAUGE_CY, 34, deg);
            const isRedline = val >= 100;
            return (
              <g key={val}>
                <line
                  x1={inner.x}
                  y1={inner.y}
                  x2={outer.x}
                  y2={outer.y}
                  stroke={isRedline ? '#e87d4b' : '#c8c0b4'}
                  strokeWidth={val % 20 === 0 ? '2' : '1.2'}
                />
                {val % 20 === 0 && (
                  <text
                    x={labelPos.x}
                    y={labelPos.y + 3}
                    textAnchor="middle"
                    fill="#c8c0b4"
                    fontSize="8.5"
                    fontWeight="700"
                  >
                    {val}
                  </text>
                )}
              </g>
            );
          })}

          {/* Outer right-hand fuel arc */}
          <path d={fuelTrack} fill="none" stroke="#2f2b27" strokeWidth="4.5" />
          {fuelFill && (
            <path
              d={fuelFill}
              fill="none"
              stroke={fuelPct < 20 ? '#e87d4b' : '#eab34b'}
              strokeWidth="4.5"
            />
          )}

          {/* Center digital speed readout */}
          <text
            x={GAUGE_CX}
            y={GAUGE_CY + 7}
            textAnchor="middle"
            fill="#f5f0e6"
            fontSize="30"
            fontWeight="800"
            style={{ fontVariantNumeric: 'tabular-nums' }}
          >
            {vehicleSpeedKmh}
          </text>
          <text
            x={GAUGE_CX}
            y={GAUGE_CY + 20}
            textAnchor="middle"
            fill="#c8c0b4"
            fontSize="9"
            fontWeight="700"
            letterSpacing="1"
          >
            KM/H
          </text>

          {/* Gear indicator inset */}
          <rect
            x={GAUGE_CX - 17}
            y={GAUGE_CY + 28}
            width="34"
            height="19"
            rx="2"
            fill="#1d1b18"
            stroke="#e87d4b"
            strokeWidth="1.2"
          />
          <text
            x={GAUGE_CX}
            y={GAUGE_CY + 41}
            textAnchor="middle"
            fill="#e87d4b"
            fontSize="11.5"
            fontWeight="800"
          >
            {vehicleGearLabel}
          </text>
        </svg>

        <div
          className="game-fuel-readout"
          role="meter"
          aria-label={`Bahan Bakar ${fuelPct}%`}
          aria-valuenow={fuelPct}
          aria-valuemin={0}
          aria-valuemax={100}
          title={`BBM RX-King ${fuelPct}%`}
        >
          <FuelIcon size={13} />
          <span className={fuelPct < 20 ? 'text-accent' : ''}>{fuelPct}%</span>
        </div>
      </div>

      {/* Integrated motorcycle handlebar indicator switches */}
      <div className="game-dash-switches">
        <button
          type="button"
          className={
            turnSignal === 'left'
              ? 'game-switch-btn game-switch-btn-amber'
              : 'game-switch-btn'
          }
          onClick={() => toggleTurnSignal('left')}
          aria-pressed={turnSignal === 'left'}
          aria-label="Sein Kiri (Z)"
          title="Sein Kiri [Z]"
        >
          <TurnLeftIcon size={15} />
          <span className="game-key-tiny" aria-hidden="true">
            Z
          </span>
        </button>

        <button
          type="button"
          className={headlightOn ? 'game-switch-btn game-switch-btn-active' : 'game-switch-btn'}
          onClick={toggleHeadlight}
          aria-pressed={headlightOn}
          aria-label={headlightOn ? 'Matikan Lampu Depan (L)' : 'Nyalakan Lampu Depan (L)'}
          title={headlightOn ? 'Lampu Depan Nyala [L]' : 'Lampu Depan Mati [L]'}
        >
          <HeadlightIcon size={15} />
          <span className="game-key-tiny" aria-hidden="true">
            L
          </span>
        </button>

        <button
          type="button"
          className="game-switch-btn"
          onClick={() => soundEngine.playHorn(audioEnabled)}
          aria-label="Klakson Motor (K)"
          title="Klakson [K]"
        >
          <HornIcon size={15} />
          <span className="game-key-tiny" aria-hidden="true">
            K
          </span>
        </button>

        <button
          type="button"
          className={
            turnSignal === 'right'
              ? 'game-switch-btn game-switch-btn-amber'
              : 'game-switch-btn'
          }
          onClick={() => toggleTurnSignal('right')}
          aria-pressed={turnSignal === 'right'}
          aria-label="Sein Kanan (X)"
          title="Sein Kanan [X]"
        >
          <TurnRightIcon size={15} />
          <span className="game-key-tiny" aria-hidden="true">
            X
          </span>
        </button>
      </div>
    </section>
  );
}
