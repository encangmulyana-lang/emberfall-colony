// world.js — the colony's state: the map, its buildings, its people and its
// stores. createWorld builds a fresh settlement from a seed; everything the
// simulation and the renderer read lives on the object it returns.
import { MAP_W, MAP_H, BUILDINGS, COLONIST_NAMES, TUNIC_COLORS } from './config.js';
import { makeRng } from './random.js';

let buildingId = 0;
let colonistId = 0;

export function createWorld(seed, scenario) {
  const rng = makeRng(seed);
  const world = {
    seed,
    rng,
    day: 1,
    timeOfDay: 0.3,
    speed: 1,
    paused: false,
    resources: { wood: 24, stone: 12, food: 30, gold: 5 },
    populationCap: 8,
    morale: 72,
    hungerDays: 0,
    buildings: [],
    colonists: [],
    decor: [],
    events: [],
    selected: null,
    selectedBuilding: null,
    placement: null,
    objective: 'Reach 12 colonists to make Emberfall thrive.',
    won: false,
    lost: false,
    stats: { built: 0, harvested: 0, daysSurvived: 0 },
    log: [],
  };

  // Scattered trees and rocks: decoration only, never on a building plot.
  const plots = new Set();
  for (let i = 0; i < 46; i++) {
    const x = rng.int(0, MAP_W - 1);
    const y = rng.int(0, MAP_H - 1);
    const key = `${x},${y}`;
    if (plots.has(key)) continue;
    plots.add(key);
    world.decor.push({
      x, y,
      kind: rng.chance(0.65) ? 'tree' : 'rock',
      variant: rng.int(0, 2),
    });
  }

  const place = (type, gx, gy) => addBuilding(world, type, gx, gy, true);
  // The starting settlement: a small village that already reads as a colony.
  place('house', 6, 5);
  place('house', 9, 5);
  place('farm', 5, 8);
  place('farm', 9, 8);
  place('lumber', 12, 7);
  place('quarry', 14, 4);
  place('well', 8, 6);
  place('market', 11, 9);

  const jobs = ['lumberjack', 'farmer', 'farmer', 'miner', 'trader', 'builder'];
  for (let i = 0; i < 6; i++) {
    addColonist(world, COLONIST_NAMES[i], jobs[i]);
  }
  recalcCap(world);
  assignJobs(world);
  if (scenario) scenario(world);
  return world;
}

export function addBuilding(world, type, gx, gy, instant) {
  const def = BUILDINGS[type];
  const building = {
    id: ++buildingId,
    type,
    name: def.name,
    gx, gy,
    built: !!instant,
    progress: instant ? 1 : 0,
    workers: [],
  };
  world.buildings.push(building);
  if (instant) world.stats.built++;
  return building;
}

export function addColonist(world, name, job) {
  const home = world.buildings.find((b) => b.type === 'house' && b.built)
    || world.buildings[0];
  const colonist = {
    id: ++colonistId,
    name,
    job: job || 'idle',
    tunic: TUNIC_COLORS[(colonistId - 1) % TUNIC_COLORS.length],
    x: (home.gx + 0.5) * 48 + (world.rng.next() - 0.5) * 30,
    y: (home.gy + 0.5) * 48 + (world.rng.next() - 0.5) * 30,
    tx: 0, ty: 0,
    state: 'walk',
    carry: 0,
    workTimer: 0,
    swing: 0,
    homeId: home.id,
    workId: null,
    speed: 34 + world.rng.next() * 10,
    mood: 'content',
  };
  world.colonists.push(colonist);
  return colonist;
}

// Give every colonist a workplace that matches their job, one per building
// slot where possible; builders and idle colonists stay free to roam.
export function assignJobs(world) {
  const slots = {};
  for (const b of world.buildings) {
    if (!b.built) continue;
    slots[b.id] = 0;
  }
  for (const c of world.colonists) {
    c.workId = null;
    const def = jobDefFor(c.job);
    if (!def || !def.building) continue;
    const site = world.buildings.find(
      (b) => b.type === def.building && b.built && (slots[b.id] || 0) < 2,
    );
    if (site) {
      slots[site.id] = (slots[site.id] || 0) + 1;
      c.workId = site.id;
    }
  }
}

export function jobDefFor(job) {
  const defs = {
    lumberjack: { building: 'lumber', resource: 'wood' },
    farmer: { building: 'farm', resource: 'food' },
    miner: { building: 'quarry', resource: 'stone' },
    trader: { building: 'market', resource: 'gold' },
  };
  return defs[job] || null;
}

export function buildingAt(world, gx, gy) {
  return world.buildings.find((b) => b.gx === gx && b.gy === gy);
}

export function recalcCap(world) {
  const houses = world.buildings.filter((b) => b.type === 'house' && b.built).length;
  world.populationCap = 4 + houses * 4;
}

export function logEvent(world, text) {
  world.log.unshift({ day: world.day, text });
  if (world.log.length > 6) world.log.pop();
}
