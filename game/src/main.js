// Lullock boot and loop: input is read every frame, the world advances in fixed 1/60 s steps,
// and the renderer paints what is there. The session moves through four quiet screens: the
// welcome, the turning puzzle, the breathing close, and the goodnight. There is no score,
// no timer and no way to lose; the only direction is dimmer and quieter.
//
// ?seed=N fixes the rings' starting angles and the star field. ?shot=start|play|end
// (with &seed=N) stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_SETTLED, EVENT_COMPLETE } from './world.js';
import { createInput, ACTION_CONFIRM, ACTION_RESTART, ACTION_SELECT } from './input.js';
import { createRenderer, SCREEN_BREATHE, SCREEN_GOODNIGHT, SCREEN_TURN, SCREEN_WELCOME } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

function announce(message) {
  status.textContent = message;
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  const audio = createAudio();
  let screen = SCREEN_WELCOME;
  let accumulator = 0;
  let last = performance.now();

  function beginTurning() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_TURN;
    audio.start();
    announce('Lullock. Turn each ring until its moon rests at the top. Nothing can go wrong.');
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    const actions = input.takeActions();

    if (screen === SCREEN_WELCOME) {
      if (actions & ACTION_CONFIRM) beginTurning();
      // Behind the welcome the dial already drifts at its own slow pace, so the first
      // thing the player sees is the puzzle turning, not a still picture of it.
      accumulator += dt;
      while (accumulator >= STEP) {
        accumulator -= STEP;
        world.step(STEP, 0, false);
      }
      renderer.draw(world.state, screen);
      return;
    }

    if (screen === SCREEN_GOODNIGHT) {
      if (actions & ACTION_RESTART || actions & ACTION_CONFIRM) beginTurning();
      renderer.draw(world.state, screen);
      return;
    }

    if (actions & ACTION_SELECT) world.selectRing(input.selectedRing());

    accumulator += dt;
    while (accumulator >= STEP) {
      accumulator -= STEP;
      const events = world.step(STEP, input.turn(), screen === SCREEN_BREATHE);
      if (events & EVENT_SETTLED) {
        audio.settle();
        announce('A ring has settled. The room is a little darker.');
      }
      if (events & EVENT_COMPLETE) {
        screen = SCREEN_BREATHE;
        announce('All three rings rest. Breathe with the circle.');
      }
    }
    if (screen === SCREEN_BREATHE && world.state.breath.done) {
      screen = SCREEN_GOODNIGHT;
      audio.rest();
      announce('Goodnight. Press R whenever you would like to turn again.');
    }
    audio.setQuiet(world.state.quiet);
    renderer.draw(world.state, screen);
  }
  requestAnimationFrame(frame);
}

if (shot !== null) runShot(shot);
else runGame();
