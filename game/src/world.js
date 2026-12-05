// Starlight Charter: the world itself. A seeded star map with six worlds to chart, a home
// station, an asteroid belt, drifting fuel pods and resource nodes; the ship's thrust-and-drift
// flight, scanning, collecting, fuel and hull, the mission log, and the win and loss rules.
// Pure logic: no DOM, no canvas, so the same steps run in the browser and in a test.

import { ASTEROIDS, CREDITS, FUEL, FUEL_PODS, HULL, NODES_PER_PLANET, PLANETS, SCAN, SHIP, STAR, STATION, WORLD, WIN } from './config.js';
import { randomInt } from './random.js';

export const EVENT_SCAN = 1;
export const EVENT_PICKUP = 2;
export const EVENT_HIT = 4;
export const EVENT_OVER = 8;
export const EVENT_WIN = 16;
export const EVENT_FUEL_LOW = 32;

const TAU = Math.PI * 2;

function formatClock(seconds) {
  const total = Math.floor(seconds);
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return `T+${String(minutes).padStart(2, '0')}:${String(rest).padStart(2, '0')}`;
}

function addLog(state, text) {
  state.log.push({ text, at: formatClock(state.time) });
  if (state.log.length > 40) state.log.shift();
}

function addParticles(state, x, y, count, color, speed) {
  for (let i = 0; i < count; i += 1) {
    if (state.particles.length > 220) return;
    const angle = state.random() * TAU;
    const velocity = speed * (0.4 + state.random() * 0.8);
    state.particles.push({
      x, y,
      vx: Math.cos(angle) * velocity,
      vy: Math.sin(angle) * velocity,
      life: 0.5 + state.random() * 0.5,
      age: 0,
      color,
      size: 1.5 + state.random() * 2.5,
    });
  }
}

function buildAsteroids(random) {
  const rocks = [];
  for (let i = 0; i < ASTEROIDS.beltCount; i += 1) {
    const orbit = ASTEROIDS.beltInner + random() * (ASTEROIDS.beltOuter - ASTEROIDS.beltInner);
    rocks.push({
      kind: 'belt',
      orbit,
      angle: random() * TAU,
      angularSpeed: (0.008 + random() * 0.014) * (random() < 0.5 ? 1 : -1),
      radius: ASTEROIDS.minRadius + random() * (ASTEROIDS.maxRadius - ASTEROIDS.minRadius),
      spin: (random() - 0.5) * 0.6,
      rotation: random() * TAU,
      x: 0, y: 0,
    });
  }
  for (let i = 0; i < ASTEROIDS.strayCount; i += 1) {
    rocks.push({
      kind: 'stray',
      x: random() * WORLD.width,
      y: random() * WORLD.height,
      vx: (random() - 0.5) * 14,
      vy: (random() - 0.5) * 14,
      radius: ASTEROIDS.minRadius + random() * (ASTEROIDS.maxRadius - ASTEROIDS.minRadius),
      spin: (random() - 0.5) * 0.6,
      rotation: random() * TAU,
    });
  }
  return rocks;
}

function buildPods(random) {
  const pods = [];
  for (let i = 0; i < FUEL_PODS.count; i += 1) {
    pods.push({
      x: 300 + random() * (WORLD.width - 600),
      y: 300 + random() * (WORLD.height - 600),
      taken: false,
      bob: random() * TAU,
    });
  }
  return pods;
}

function buildPlanets(random) {
  return PLANETS.map((def) => ({
    ...def,
    charted: false,
    nodes: [],
    shimmer: random() * TAU,
  }));
}

export function createWorld(random) {
  const world = {
    random,
    state: null,
    reset() {
      const state = {
        random,
        time: 0,
        ship: { x: STATION.x, y: STATION.y + 150, vx: 0, vy: 0, angle: -Math.PI / 2 },
        fuel: FUEL.max,
        hull: HULL.max,
        credits: 0,
        cargo: { helium: 0, ore: 0, crystal: 0, sample: 0, relic: 0 },
        planets: buildPlanets(random),
        asteroids: buildAsteroids(random),
        pods: buildPods(random),
        particles: [],
        log: [],
        scanTarget: null,
        scanProgress: 0,
        invulnerable: 0,
        docked: false,
        over: false,
        overReason: null,
        won: false,
        winBonus: 0,
        fuelWasLow: false,
      };
      world.state = state;
      addLog(state, 'Charter accepted: survey the six worlds of the Verge.');
      addLog(state, `Departed ${STATION.name}. Fuel full, hull sound.`);
      return state;
    },
    step(dt, input) {
      const state = world.state;
      if (state.over || state.won) return 0;
      let events = 0;
      state.time += dt;
      const ship = state.ship;

      // Steering and thrust: the ship turns, pushes, and keeps drifting after.
      ship.angle += (input.rotate || 0) * SHIP.turnRate * dt;
      if (input.thrust && state.fuel > 0) {
        ship.vx += Math.cos(ship.angle) * SHIP.thrustAccel * dt;
        ship.vy += Math.sin(ship.angle) * SHIP.thrustAccel * dt;
        state.fuel = Math.max(0, state.fuel - FUEL.thrustPerSecond * dt);
        const backX = ship.x - Math.cos(ship.angle) * 18;
        const backY = ship.y - Math.sin(ship.angle) * 18;
        addParticles(state, backX, backY, 2, '#ffb347', 60);
      }
      if (input.brake) {
        const slow = Math.exp(-SHIP.brakeDrag * dt);
        ship.vx *= slow;
        ship.vy *= slow;
        state.fuel = Math.max(0, state.fuel - FUEL.brakePerSecond * dt);
      }
      const drag = Math.exp(-SHIP.drag * dt);
      ship.vx *= drag;
      ship.vy *= drag;
      const speed = Math.hypot(ship.vx, ship.vy);
      if (speed > SHIP.maxSpeed) {
        ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
        ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
      }
      ship.x += ship.vx * dt;
      ship.y += ship.vy * dt;
      ship.x = Math.max(40, Math.min(WORLD.width - 40, ship.x));
      ship.y = Math.max(40, Math.min(WORLD.height - 40, ship.y));
      if (ship.x <= 40 || ship.x >= WORLD.width - 40) ship.vx *= -0.4;
      if (ship.y <= 40 || ship.y >= WORLD.height - 40) ship.vy *= -0.4;

      // Solid bodies: the ship cannot fly through a world or the star — it is pushed
      // back out to the surface and its inward speed is damped, not destroyed.
      const solids = [{ x: STAR.x, y: STAR.y, radius: STAR.radius + 10 }];
      for (const planet of state.planets) solids.push(planet);
      for (const solid of solids) {
        const dx = ship.x - solid.x;
        const dy = ship.y - solid.y;
        const distance = Math.hypot(dx, dy);
        const minDistance = solid.radius + SHIP.radius;
        if (distance < minDistance && distance > 0.01) {
          const nx = dx / distance;
          const ny = dy / distance;
          ship.x = solid.x + nx * minDistance;
          ship.y = solid.y + ny * minDistance;
          const inward = ship.vx * nx + ship.vy * ny;
          if (inward < 0) {
            ship.vx -= inward * nx * 1.4;
            ship.vy -= inward * ny * 1.4;
          }
        }
      }

      // The belt turns around the star; strays drift and wrap around the map.
      for (const rock of state.asteroids) {
        rock.rotation += rock.spin * dt;
        if (rock.kind === 'belt') {
          rock.angle += rock.angularSpeed * dt;
          rock.x = STAR.x + Math.cos(rock.angle) * rock.orbit;
          rock.y = STAR.y + Math.sin(rock.angle) * rock.orbit * 0.82;
        } else {
          rock.x += rock.vx * dt;
          rock.y += rock.vy * dt;
          if (rock.x < 0) rock.x += WORLD.width;
          if (rock.x > WORLD.width) rock.x -= WORLD.width;
          if (rock.y < 0) rock.y += WORLD.height;
          if (rock.y > WORLD.height) rock.y -= WORLD.height;
        }
      }

      // Docking at Hearthgate refuels and repairs, and is where a finished survey ends.
      const stationDistance = Math.hypot(ship.x - STATION.x, ship.y - STATION.y);
      state.docked = stationDistance < STATION.dockRange;
      if (state.docked) {
        state.fuel = Math.min(FUEL.max, state.fuel + FUEL.stationPerSecond * dt);
        state.hull = Math.min(HULL.max, state.hull + HULL.stationRepairPerSecond * dt);
      }

      // A low-fuel warning, once per dip below the line.
      const fuelLow = state.fuel <= FUEL.lowWarn;
      if (fuelLow && !state.fuelWasLow) {
        events |= EVENT_FUEL_LOW;
        addLog(state, 'Warning: fuel low. Return to Hearthgate or find a pod.');
      }
      state.fuelWasLow = fuelLow;

      // Scanning: hold E inside a world's scan ring and the survey completes.
      let nearest = null;
      let nearestDistance = Infinity;
      for (const planet of state.planets) {
        if (planet.charted) continue;
        const d = Math.hypot(ship.x - planet.x, ship.y - planet.y) - planet.radius;
        if (d < nearestDistance) {
          nearestDistance = d;
          nearest = planet;
        }
      }
      if (nearest && nearestDistance < SCAN.rangeExtra) {
        state.scanTarget = nearest;
        if (input.scan) {
          state.scanProgress += dt / SCAN.seconds;
          if (state.scanProgress >= 1) {
            state.scanProgress = 0;
            nearest.charted = true;
            state.scanTarget = null;
            state.credits += CREDITS.scan;
            addParticles(state, nearest.x, nearest.y, 26, nearest.light, 160);
            addLog(state, `Charted ${nearest.name} — ${nearest.findName} detected in orbit. (+${CREDITS.scan} cr)`);
            for (let i = 0; i < NODES_PER_PLANET; i += 1) {
              const angle = random() * TAU;
              const orbit = nearest.radius + 70 + random() * 90;
              nearest.nodes.push({
                x: nearest.x + Math.cos(angle) * orbit,
                y: nearest.y + Math.sin(angle) * orbit,
                kind: nearest.find,
                taken: false,
              });
            }
            events |= EVENT_SCAN;
          }
        } else {
          state.scanProgress = Math.max(0, state.scanProgress - dt * 0.5);
        }
      } else {
        state.scanTarget = null;
        state.scanProgress = Math.max(0, state.scanProgress - dt * 0.5);
      }

      // Collecting: fly through a resource node or a fuel pod to take it.
      for (const planet of state.planets) {
        for (const node of planet.nodes) {
          if (node.taken) continue;
          if (Math.hypot(ship.x - node.x, ship.y - node.y) < 36) {
            node.taken = true;
            state.cargo[node.kind] += 1;
            const value = node.kind === 'relic' ? CREDITS.relic : CREDITS.node;
            state.credits += value;
            addParticles(state, node.x, node.y, 14, '#ffe27a', 120);
            addLog(state, `Recovered ${planet.findName}. (+${value} cr)`);
            events |= EVENT_PICKUP;
          }
        }
      }
      for (const pod of state.pods) {
        if (pod.taken) continue;
        if (Math.hypot(ship.x - pod.x, ship.y - pod.y) < 32) {
          pod.taken = true;
          state.fuel = Math.min(FUEL.max, state.fuel + FUEL.podAmount);
          addParticles(state, pod.x, pod.y, 14, '#7ae0ff', 120);
          addLog(state, `Fuel pod recovered. (+${FUEL.podAmount} fuel)`);
          events |= EVENT_PICKUP;
        }
      }

      // Asteroid strikes: a hit costs hull and knocks the ship aside.
      if (state.invulnerable > 0) state.invulnerable -= dt;
      for (const rock of state.asteroids) {
        if (state.invulnerable > 0) break;
        const d = Math.hypot(ship.x - rock.x, ship.y - rock.y);
        if (d < SHIP.radius + rock.radius) {
          state.hull -= HULL.asteroidHit;
          state.invulnerable = HULL.invulnerableSeconds;
          const away = Math.atan2(ship.y - rock.y, ship.x - rock.x);
          ship.vx += Math.cos(away) * 160;
          ship.vy += Math.sin(away) * 160;
          addParticles(state, ship.x, ship.y, 18, '#ff6a4a', 180);
          addLog(state, `Asteroid strike — hull ${Math.max(0, Math.round(state.hull))}%.`);
          events |= EVENT_HIT;
          break;
        }
      }

      // Particles age and fade.
      for (let i = state.particles.length - 1; i >= 0; i -= 1) {
        const p = state.particles[i];
        p.age += dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.age >= p.life) state.particles.splice(i, 1);
      }

      // The survey is done when every world is charted and the ship is home.
      const charted = state.planets.filter((p) => p.charted).length;
      if (charted === state.planets.length && state.docked) {
        state.won = true;
        const fuelBonus = Math.round(state.fuel) * WIN.fuelBonusPerUnit;
        const timeBonus = Math.max(0, WIN.timeBonusSeconds - Math.floor(state.time));
        state.winBonus = CREDITS.completion + fuelBonus + timeBonus;
        state.credits += state.winBonus;
        addLog(state, `Survey complete. All six worlds charted. Bonus +${state.winBonus} cr.`);
        events |= EVENT_WIN;
        return events;
      }

      // Lost: hull gone, or out of fuel and barely moving, far from help.
      if (state.hull <= 0) {
        state.over = true;
        state.overReason = 'hull';
        addLog(state, 'Hull failure. The Kestrel is lost.');
        events |= EVENT_OVER;
      } else if (state.fuel <= 0 && Math.hypot(ship.vx, ship.vy) < 8 && !state.docked) {
        state.over = true;
        state.overReason = 'adrift';
        addLog(state, 'Out of fuel, adrift in the dark.');
        events |= EVENT_OVER;
      }
      return events;
    },
  };
  world.reset();
  return world;
}

/** How many worlds are charted so far. */
export function chartedCount(state) {
  return state.planets.filter((p) => p.charted).length;
}

/** The nearest world not yet charted, or null when the survey is done. */
export function nearestUncharted(state) {
  let best = null;
  let bestDistance = Infinity;
  for (const planet of state.planets) {
    if (planet.charted) continue;
    const d = Math.hypot(state.ship.x - planet.x, state.ship.y - planet.y);
    if (d < bestDistance) {
      bestDistance = d;
      best = planet;
    }
  }
  return best;
}

/** The nearest uncollected resource node, or null when none is out. */
export function nearestNode(state) {
  let best = null;
  let bestDistance = Infinity;
  for (const planet of state.planets) {
    for (const node of planet.nodes) {
      if (node.taken) continue;
      const d = Math.hypot(state.ship.x - node.x, state.ship.y - node.y);
      if (d < bestDistance) {
        bestDistance = d;
        best = node;
      }
    }
  }
  return best;
}

export { randomInt };
