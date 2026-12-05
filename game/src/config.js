// Starlight Charter: the numbers that tune the game. One place for every constant the
// world, the renderer and the screenshot autopilot share, so a tweak lands everywhere.

export const STEP = 1 / 60;
export const BEST_KEY = 'starlight-charter-best-credits';

// The charted region of space, in world pixels.
export const WORLD = { width: 4200, height: 3000 };

// The ship: how fast it turns, how hard its engine pushes, how fast it can go.
export const SHIP = {
  turnRate: 3.4,
  thrustAccel: 260,
  maxSpeed: 430,
  drag: 0.1,
  brakeDrag: 2.4,
  radius: 14,
};

// Fuel and hull: what thrust costs, what the station gives back, what a rock costs.
export const FUEL = { max: 100, thrustPerSecond: 2.2, brakePerSecond: 1.5, stationPerSecond: 40, podAmount: 30, lowWarn: 25 };
export const HULL = { max: 100, asteroidHit: 8, stationRepairPerSecond: 12, invulnerableSeconds: 1.0 };

// Scanning: how close you must be, and how long a scan takes.
export const SCAN = { rangeExtra: 230, seconds: 2.0 };

// Credits: what each kind of find is worth.
export const CREDITS = { scan: 100, node: 25, relic: 60, completion: 500 };

// The six worlds of the Verge, each with its own look, its own find, and its own place.
export const PLANETS = [
  { key: 'aurelia', name: 'Aurelia', x: 700, y: 700, radius: 92, find: 'ore', findName: 'Aurelian ore', base: '#c98f2e', dark: '#7a5514', light: '#f2c14e', band: '#8a5f1a' },
  { key: 'brine', name: 'Brine', x: 3400, y: 650, radius: 102, find: 'crystal', findName: 'brine crystals', base: '#1f8f8a', dark: '#0d4f4c', light: '#5fd6cf', band: '#14605c' },
  { key: 'cinder', name: 'Cinder', x: 3600, y: 2350, radius: 82, find: 'ore', findName: 'cinder ore', base: '#b03a1e', dark: '#5f1a0a', light: '#ff7a3c', band: '#7c2410' },
  { key: 'verdance', name: 'Verdance', x: 800, y: 2400, radius: 96, find: 'sample', findName: 'Verdant biosamples', base: '#3f9e4d', dark: '#1d5c28', light: '#8fe08a', band: '#2a7a37' },
  { key: 'glaciem', name: 'Glaciem', x: 2100, y: 400, radius: 86, find: 'helium', findName: 'helium-3', base: '#9fc6e8', dark: '#5a7ea6', light: '#e8f4ff', band: '#7ba7cf' },
  { key: 'umbra', name: 'Umbra', x: 2100, y: 2650, radius: 72, find: 'relic', findName: 'Umbral relic', base: '#6a4a9e', dark: '#33204f', light: '#b18cff', band: '#4a2f73' },
];

// The star at the middle of the map, and the home station beside it.
export const STAR = { x: 2100, y: 1500, radius: 150, name: 'Solace' };
export const STATION = { x: 1500, y: 1500, radius: 30, dockRange: 170, name: 'Hearthgate Station' };

// Hazards and pickups scattered by the seeded generator.
export const ASTEROIDS = { beltCount: 26, beltInner: 700, beltOuter: 1020, strayCount: 18, minRadius: 10, maxRadius: 28 };
export const FUEL_PODS = { count: 10, radius: 12 };
export const NODES_PER_PLANET = 3;

// How the mission is scored at the end.
export const WIN = { fuelBonusPerUnit: 5, timeBonusSeconds: 900 };
