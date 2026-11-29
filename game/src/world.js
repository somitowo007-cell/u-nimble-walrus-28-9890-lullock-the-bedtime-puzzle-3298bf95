// Lullock's rules and state, with no drawing and no browser in it: three slowly drifting
// rings, the player's gentle turning, settling, and the dimming curve that carries the
// session from dusk to near dark. step() advances one fixed step and returns what happened
// as bit flags, so the caller can react without the world knowing about screens or sound.
// Nothing here allocates after createWorld returns, and nothing can be lost: a ring that
// drifts away from the top line simply waits to be turned back.
import { BREATH, DIM, RINGS, SETTLE, STAR_COUNT, TURN } from './config.js';

export const EVENT_SETTLED = 1;
export const EVENT_COMPLETE = 2;

const TAU = Math.PI * 2;
/** The top line: where every mark comes to rest. Angles are measured from it, clockwise. */
const TOP = 0;

function wrapAngle(angle) {
  let wrapped = angle % TAU;
  if (wrapped > Math.PI) wrapped -= TAU;
  if (wrapped < -Math.PI) wrapped += TAU;
  return wrapped;
}

export function createWorld(random) {
  const rings = RINGS.map((spec) => ({
    radius: spec.radius,
    width: spec.width,
    drift: spec.drift,
    glyph: spec.glyph,
    angle: 0,
    target: 0,
    settled: false,
    hold: 0,
    glow: 0,
  }));
  const stars = [];
  for (let index = 0; index < STAR_COUNT; index += 1) {
    stars.push({ x: random(), y: random(), size: 0.6 + random() * 1.7, twinkle: random() * TAU });
  }
  const breath = { phase: 'in', t: 0, cycle: 0, scale: 0, done: false };
  const state = {
    rings,
    stars,
    breath,
    selected: 0,
    elapsed: 0,
    dim: DIM.start,
    quiet: 0,
    settledCount: 0,
    complete: false,
  };

  function reset() {
    for (const ring of rings) {
      // Start each mark a calm quarter-turn or so away from the top, never on it.
      ring.angle = (0.9 + random() * 1.6) * (random() < 0.5 ? -1 : 1);
      ring.target = ring.angle;
      ring.settled = false;
      ring.hold = 0;
      ring.glow = 0;
    }
    state.selected = 0;
    state.elapsed = 0;
    state.dim = DIM.start;
    state.quiet = 0;
    state.settledCount = 0;
    state.complete = false;
    breath.phase = 'in';
    breath.t = 0;
    breath.cycle = 0;
    breath.scale = 0;
    breath.done = false;
  }

  function selectRing(index) {
    if (index >= 0 && index < rings.length) state.selected = index;
  }

  /** How settled the dial is overall, 0 to 1: settled rings count whole, near rings a little. */
  function settledness() {
    let total = 0;
    for (const ring of rings) {
      if (ring.settled) total += 1;
      else total += Math.max(0, 1 - Math.abs(wrapAngle(ring.angle - TOP)) / Math.PI) * 0.35;
    }
    return total / rings.length;
  }

  function stepBreath(dt) {
    breath.t += dt;
    const span = breath.phase === 'in' ? BREATH.inSeconds : breath.phase === 'hold' ? BREATH.holdSeconds : BREATH.outSeconds;
    const p = Math.min(1, breath.t / span);
    if (breath.phase === 'in') breath.scale = p;
    else if (breath.phase === 'hold') breath.scale = 1;
    else breath.scale = 1 - p;
    if (breath.t < span) return;
    breath.t = 0;
    if (breath.phase === 'in') breath.phase = 'hold';
    else if (breath.phase === 'hold') breath.phase = 'out';
    else {
      breath.cycle += 1;
      if (breath.cycle >= BREATH.cycles) breath.done = true;
      else breath.phase = 'in';
    }
  }

  /**
   * One fixed step. `turn` is the player's turning of the selected ring this step, in radians
   * (keys and drags already folded together by the input). With `breathing` set the dial is
   * at rest and only the closing breath advances.
   */
  function step(dt, turn, breathing) {
    let events = 0;
    state.elapsed += dt;

    if (breathing) {
      stepBreath(dt);
      state.dim = DIM.end;
      state.quiet = 1;
      return events;
    }

    for (let index = 0; index < rings.length; index += 1) {
      const ring = rings[index];
      if (ring.settled) {
        ring.glow = Math.min(1, ring.glow + dt * 0.8);
        continue;
      }
      ring.target += ring.drift * dt;
      if (index === state.selected) ring.target += turn;
      // The ring eases toward its target so every motion stays slow and smooth.
      ring.angle += wrapAngle(ring.target - ring.angle) * Math.min(1, TURN.ease * dt);
      const nearTop = Math.abs(wrapAngle(ring.angle - TOP)) <= SETTLE.tolerance;
      ring.hold = nearTop ? ring.hold + dt : 0;
      if (ring.hold >= SETTLE.holdSeconds) {
        ring.settled = true;
        ring.angle = TOP;
        ring.target = TOP;
        state.settledCount += 1;
        events |= EVENT_SETTLED;
      }
    }

    // Dimming follows how settled the dial is, with a slow floor from elapsed time so the
    // room darkens a little even while the player just watches the rings drift.
    const bySettling = settledness();
    const byTime = Math.min(1, state.elapsed / DIM.easeSeconds) * 0.35;
    const progress = Math.max(bySettling, byTime);
    state.dim = DIM.start + (DIM.end - DIM.start) * progress;
    state.quiet = progress;

    if (!state.complete && state.settledCount === rings.length) {
      state.complete = true;
      events |= EVENT_COMPLETE;
    }
    return events;
  }

  reset();
  return { state, reset, selectRing, step };
}
