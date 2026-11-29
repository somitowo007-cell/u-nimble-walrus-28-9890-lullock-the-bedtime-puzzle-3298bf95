// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules forward
// from a fresh world for a fixed number of steps, steered by a gentle autopilot that turns
// the selected ring toward the top line and moves on once it settles, so the frame is what
// a real session looks like at that point and the same seed always gives the same frame:
// start is the welcome at dusk, play is mid-session with the scene partly dimmed, and end
// is the closing breath with every ring at rest.
import { STEP } from './config.js';
import { SCREEN_BREATHE, SCREEN_TURN, SCREEN_WELCOME } from './render.js';

const START_SECONDS = 3;
const PLAY_SECONDS = 24;
const END_LIMIT_SECONDS = 240;
const BREATH_SECONDS = 5;

function wrapAngle(angle) {
  let wrapped = angle % (Math.PI * 2);
  if (wrapped > Math.PI) wrapped -= Math.PI * 2;
  if (wrapped < -Math.PI) wrapped += Math.PI * 2;
  return wrapped;
}

/** The autopilot's turn for this step: ease the selected ring toward the top, never hurrying. */
function autopilot(world) {
  const state = world.state;
  if (state.rings[state.selected].settled) {
    const next = state.rings.findIndex((ring) => !ring.settled);
    if (next !== -1) world.selectRing(next);
    return 0;
  }
  const ring = state.rings[state.selected];
  const error = wrapAngle(0 - ring.angle);
  return Math.max(-0.004, Math.min(0.004, error * 0.008));
}

/** Set `world` to the named scene (start, play or end; any other name is start). */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) world.step(STEP, 0, false);
    return { screen: SCREEN_WELCOME };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  for (let index = 0; index < limit / STEP; index += 1) {
    world.step(STEP, autopilot(world), false);
    if (world.state.complete) break;
  }
  if (name === 'end') {
    for (let index = 0; index < BREATH_SECONDS / STEP; index += 1) world.step(STEP, 0, true);
    return { screen: SCREEN_BREATHE };
  }
  return { screen: SCREEN_TURN };
}
