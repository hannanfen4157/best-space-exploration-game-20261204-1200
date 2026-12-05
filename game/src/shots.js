// Starlight Charter: the screenshot scenes. Each one plays the real rules forward from a
// fresh world for a fixed number of steps, steered by a simple autopilot — fly to the
// nearest uncharted world, hold on its scan ring while the survey runs, gather the nodes
// it reveals, refuel at Hearthgate when the tank runs low, and come home when the survey
// is done — so every frame is what a short game really looks like, and the same seed
// always gives the same frame.

import { SCAN, STATION, STEP } from './config.js';
import { chartedCount, nearestNode, nearestUncharted } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 55;
const SCAN_LIMIT_SECONDS = 150;
const END_LIMIT_SECONDS = 600;
const SAMPLE = STEP;

const TAU = Math.PI * 2;

/** The smallest signed turn from `from` to `to`, in (-π, π]. */
function angleDiff(from, to) {
  let d = to - from;
  while (d > Math.PI) d -= TAU;
  while (d <= -Math.PI) d += TAU;
  return d;
}

/**
 * Steer the ship toward one point in the world: turn toward it, thrust when lined up,
 * brake when close and fast, and turn away from any rock dead ahead. Returns the input
 * for one step. The autopilot and the click-to-fly course both steer through this.
 * `cruise` caps the speed the steering will still thrust to reach: above it the ship
 * coasts, which is how the autopilot saves fuel on long legs.
 */
export function steerToward(state, goalX, goalY, arrive, cruise = Infinity) {
  const ship = state.ship;
  const speed = Math.hypot(ship.vx, ship.vy);
  const input = { rotate: 0, thrust: false, brake: false, scan: false };

  // A rock dead ahead, close: turn away from it instead of toward the goal.
  let threat = null;
  let threatDistance = Infinity;
  for (const rock of state.asteroids) {
    const dx = rock.x - ship.x;
    const dy = rock.y - ship.y;
    const distance = Math.hypot(dx, dy) - rock.radius;
    if (distance > 230) continue;
    const ahead = Math.abs(angleDiff(ship.angle, Math.atan2(dy, dx)));
    if (ahead < 1.2 && distance < threatDistance) {
      threatDistance = distance;
      threat = rock;
    }
  }

  let desiredAngle;
  if (threat) {
    desiredAngle = Math.atan2(ship.y - threat.y, ship.x - threat.x);
    input.thrust = true;
  } else {
    const dx = goalX - ship.x;
    const dy = goalY - ship.y;
    const distance = Math.hypot(dx, dy);
    desiredAngle = Math.atan2(dy, dx);
    if (distance < arrive && speed > 110) {
      input.brake = true;
    } else if (distance > 50) {
      input.thrust = Math.abs(angleDiff(ship.angle, desiredAngle)) < 0.6 && speed < cruise;
    }
  }

  const turn = angleDiff(ship.angle, desiredAngle);
  input.rotate = turn > 0.08 ? 1 : turn < -0.08 ? -1 : 0;
  return input;
}

/**
 * The autopilot's input for one step: where to fly, whether to scan, and how to get
 * there without hitting a rock. It flies to the nearest uncharted world, hovers on its
 * scan ring while the survey runs, gathers the nodes a charted world reveals, tops up
 * at Hearthgate when fuel runs low, and comes home once the survey is complete.
 */
export function autopilot(state) {
  const ship = state.ship;
  const input = { rotate: 0, thrust: false, brake: false, scan: false };

  // Sitting at the station with a low tank: stay put until the tank is nearly full.
  if (state.docked && state.fuel < 95) {
    input.brake = true;
    return input;
  }

  let goal = null;
  if (state.fuel < 55 && !state.docked) {
    goal = { x: STATION.x, y: STATION.y, arrive: 140, scan: false };
  } else {
    // A find drifting close by is worth the detour before the next world.
    const nearbyNode = nearestNode(state);
    const nodeDistance = nearbyNode ? Math.hypot(ship.x - nearbyNode.x, ship.y - nearbyNode.y) : Infinity;
    const target = nearestUncharted(state);
    if (nearbyNode && nodeDistance < 600 && target) {
      goal = { x: nearbyNode.x, y: nearbyNode.y, arrive: 30, scan: false };
    } else if (target) {
      const distance = Math.hypot(ship.x - target.x, ship.y - target.y);
      if (distance < target.radius + SCAN.rangeExtra - 30) {
        const bearing = Math.atan2(ship.y - target.y, ship.x - target.x);
        goal = {
          x: target.x + Math.cos(bearing) * (target.radius + 130),
          y: target.y + Math.sin(bearing) * (target.radius + 130),
          arrive: 40,
          scan: true,
        };
      } else {
        goal = { x: target.x, y: target.y, arrive: target.radius + 150, scan: false };
      }
    } else {
      const node = nearestNode(state);
      if (node) {
        goal = { x: node.x, y: node.y, arrive: 30, scan: false };
      } else {
        goal = { x: STATION.x, y: STATION.y, arrive: 140, scan: false };
      }
    }
  }

  const steered = steerToward(state, goal.x, goal.y, goal.arrive, goal.scan ? Infinity : 300);
  steered.scan = goal.scan;
  return steered;
}

/**
 * Set `world` to the named scene (start, play, scan or end; any other name is start)
 * and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  const state = world.state;
  if (name !== 'play' && name !== 'scan' && name !== 'end') {
    for (let t = 0; t < START_SECONDS; t += SAMPLE) {
      world.step(SAMPLE, { rotate: 0, thrust: false, brake: false, scan: false });
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'scan') {
    for (let t = 0; t < SCAN_LIMIT_SECONDS; t += SAMPLE) {
      world.step(SAMPLE, autopilot(state));
      if (state.scanTarget && state.scanProgress >= 0.45) break;
      if (state.over || state.won) break;
    }
    return { screen: state.won ? SCREEN_WIN : state.over ? SCREEN_OVER : SCREEN_PLAY, best: state.credits };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  for (let t = 0; t < limit; t += SAMPLE) {
    world.step(SAMPLE, autopilot(state));
    if (state.over || state.won) break;
  }
  if (name === 'end' && chartedCount(state) === state.planets.length && !state.won && !state.over) {
    for (let t = 0; t < END_LIMIT_SECONDS; t += SAMPLE) {
      world.step(SAMPLE, autopilot(state));
      if (state.over || state.won) break;
    }
  }
  const screen = state.won ? SCREEN_WIN : state.over ? SCREEN_OVER : SCREEN_PLAY;
  return { screen, best: state.credits };
}
