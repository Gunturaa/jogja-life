export type SignalColor = 'green' | 'yellow' | 'red';

// Shared live signal state for Perempatan Condongcatur (mutated per frame without React re-renders).
export const trafficLightState = {
  cycleTime: 0,
  ewSignal: 'green' as SignalColor,
  nsSignal: 'red' as SignalColor,
};

// Cycle breakdown (28s total):
// 0.0 - 11.5s : E-W Green,  N-S Red
// 11.5 - 13.5s: E-W Yellow, N-S Red
// 13.5 - 14.5s: All Red
// 14.5 - 26.0s: E-W Red,    N-S Green
// 26.0 - 28.0s: E-W Red,    N-S Yellow
const CYCLE_DURATION = 28.0;

export function stepTrafficLightState(dt: number): void {
  trafficLightState.cycleTime = (trafficLightState.cycleTime + dt) % CYCLE_DURATION;
  const t = trafficLightState.cycleTime;

  if (t < 11.5) {
    trafficLightState.ewSignal = 'green';
    trafficLightState.nsSignal = 'red';
  } else if (t < 13.5) {
    trafficLightState.ewSignal = 'yellow';
    trafficLightState.nsSignal = 'red';
  } else if (t < 14.5) {
    trafficLightState.ewSignal = 'red';
    trafficLightState.nsSignal = 'red';
  } else if (t < 26.0) {
    trafficLightState.ewSignal = 'red';
    trafficLightState.nsSignal = 'green';
  } else {
    trafficLightState.ewSignal = 'red';
    trafficLightState.nsSignal = 'yellow';
  }
}
