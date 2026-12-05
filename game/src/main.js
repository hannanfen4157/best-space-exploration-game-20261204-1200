// Starlight Charter: boot and the one loop. Input is read every frame, the world advances
// in fixed 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between five screens: title, play, paused, lost
// and survey complete. A mouse click sets a course the autopilot flies; the keyboard
// always overrides it.
//
// ?seed=N fixes the star map. ?shot=start|play|scan|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.

import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_FUEL_LOW, EVENT_HIT, EVENT_OVER, EVENT_PICKUP, EVENT_SCAN, EVENT_WIN } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createAudio } from './audio.js';
import { steerToward } from './shots.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';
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
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, { thrusting: false });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let navGoal = null;
  let lastScanTick = 0;

  // Screen readers (and anyone watching the page's text) hear the screen changes and each find.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    navGoal = null;
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.unlock();
    announce('Playing. Chart the six worlds of the Verge, then return to Hearthgate.');
  }

  function endGame(won) {
    screen = won ? SCREEN_WIN : SCREEN_OVER;
    if (world.state.credits > best) {
      best = world.state.credits;
      saveBest(best);
    }
    announce(won
      ? `Survey complete. ${world.state.credits} credits. Best ${best}.`
      : `Mission lost. ${world.state.credits} credits. Best ${best}.`);
  }

  function handleEvents(events) {
    if (events & EVENT_SCAN) {
      audio.charted();
      announce(`Charted. ${world.state.credits} credits.`);
    }
    if (events & EVENT_PICKUP) audio.pickup();
    if (events & EVENT_HIT) {
      audio.hit();
      announce(`Asteroid strike. Hull ${Math.max(0, Math.round(world.state.hull))} percent.`);
    }
    if (events & EVENT_FUEL_LOW) {
      audio.lowFuel();
      announce('Warning: fuel low.');
    }
    if (events & EVENT_WIN) {
      audio.win();
      endGame(true);
    } else if (events & EVENT_OVER) {
      endGame(false);
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { rotate: 0, thrust: false, brake: false, scan: false });
      return;
    }
    const manual = {
      rotate: input.direction(),
      thrust: input.thrusting(),
      brake: input.braking(),
      scan: input.scanning(),
    };
    const usingKeys = manual.rotate !== 0 || manual.thrust || manual.brake || manual.scan;
    let control = manual;
    if (!usingKeys && navGoal) {
      control = steerToward(world.state, navGoal.x, navGoal.y, 60);
      const distance = Math.hypot(navGoal.x - world.state.ship.x, navGoal.y - world.state.ship.y);
      if (distance < 60) navGoal = null;
    }
    const events = world.step(STEP, control);
    audio.setThrust(control.thrust && screen === SCREEN_PLAY);
    if (world.state.scanTarget && world.state.scanProgress > lastScanTick + 0.25) {
      lastScanTick = world.state.scanProgress;
      audio.scanTick(world.state.scanProgress);
    }
    if (world.state.fuel <= 25 && !world.state.docked) audio.lowFuel();
    handleEvents(events);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.setMuted(!audio.isMuted());
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_WIN)) {
      startGame();
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      audio.setThrust(false);
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
    if (input.takeClick()) {
      audio.unlock();
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_WIN) startGame();
    }
    const target = input.takeNavTarget();
    if (target && screen === SCREEN_PLAY) {
      navGoal = renderer.toWorld(world.state, target.x, target.y);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    const view = {
      thrusting: screen === SCREEN_PLAY && (input.thrusting() || (navGoal !== null && !input.direction())),
    };
    renderer.draw(world.state, screen, best, view);
  }

  // Leaving the tab pauses a running game rather than letting fuel burn unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      audio.setThrust(false);
      announce('Paused.');
    }
  });

  announce('Starlight Charter. Press Enter or click to launch.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
