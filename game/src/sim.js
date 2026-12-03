// sim.js — one tick of Emberfall Colony. Colonists walk to work, work with a
// visible swing, carry the yield home and drop it in the stores; the colony
// eats every day, buildings go up plank by plank, and every couple of days
// something happens — a trader, a storm, a harvest, a scare.
import { TILE, DAY_SECONDS, DAYS_PER_SEASON, SEASONS, BUILDINGS, JOB_DEFS, COLONIST_NAMES, RECRUIT_COST, FOOD_PER_COLONIST_PER_DAY, HUNGER_DAYS_TO_LEAVE, WIN_POPULATION } from './config.js';
import { addBuilding, addColonist, assignJobs, buildingAt, jobDefFor, recalcCap, logEvent } from './world.js';

const WORK_NODE = {
  lumber: { dx: 0.5, dy: -0.4, label: 'forest edge' },
  farm: { dx: 0.5, dy: 0.5, label: 'field' },
  quarry: { dx: 0.5, dy: -0.4, label: 'rock face' },
  market: { dx: 0.5, dy: 0.5, label: 'stall' },
};

export function seasonOf(day) {
  return SEASONS[Math.floor((day - 1) / DAYS_PER_SEASON) % 4];
}

export function canAfford(world, cost) {
  return Object.entries(cost).every(([res, n]) => (world.resources[res] || 0) >= n);
}

export function payCost(world, cost) {
  for (const [res, n] of Object.entries(cost)) world.resources[res] -= n;
}

export function tryPlaceBuilding(world, type, gx, gy) {
  if (gx < 0 || gy < 0 || gx >= 20 || gy >= 14) return 'Outside the valley.';
  if (buildingAt(world, gx, gy)) return 'That plot is taken.';
  if (world.decor.some((d) => d.x === gx && d.y === gy)) return 'Clear the trees first — pick an open plot.';
  const cost = BUILDINGS[type].cost;
  if (!canAfford(world, cost)) return 'Not enough stores for that.';
  payCost(world, cost);
  const site = addBuilding(world, type, gx, gy, false);
  const builder = world.colonists.find((c) => c.job === 'builder');
  if (builder) {
    builder.workId = site.id;
    builder.state = 'toSite';
  }
  logEvent(world, `Broke ground on a new ${BUILDINGS[type].name}.`);
  return null;
}

export function step(world, dt) {
  if (world.paused || world.won || world.lost) return;
  world.timeOfDay += dt / DAY_SECONDS;
  if (world.timeOfDay >= 1) {
    world.timeOfDay -= 1;
    endDay(world);
  }
  for (const c of world.colonists) stepColonist(world, c, dt);
  for (const b of world.buildings) {
    if (!b.built && b.progress < 1) {
      const crew = world.colonists.filter((c) => c.workId === b.id && c.state === 'building');
      if (crew.length > 0) {
        b.progress = Math.min(1, b.progress + dt * 0.045 * crew.length);
        if (b.progress >= 1) {
          b.built = true;
          world.stats.built++;
          recalcCap(world);
          assignJobs(world);
          logEvent(world, `The new ${b.name} is finished.`);
        }
      }
    }
  }
  world.morale = Math.max(20, Math.min(100, world.morale + (world.hungerDays > 0 ? -dt * 0.4 : dt * 0.05)));
}

function stepColonist(world, c, dt) {
  c.swing = Math.max(0, c.swing - dt * 3);
  const work = jobDefFor(c.job);
  const home = world.buildings.find((b) => b.id === c.homeId);
  const site = world.buildings.find((b) => b.id === c.workId);

  if (c.job === 'builder') {
    const target = world.buildings.find((b) => !b.built);
    if (target) {
      c.workId = target.id;
      c.state = 'toSite';
      if (moveToward(c, target.gx, target.gy, dt)) {
        c.state = 'building';
        c.swing = 1;
      }
      return;
    }
    wander(world, c, dt);
    return;
  }

  if (!work || !site) {
    wander(world, c, dt);
    return;
  }

  if (c.state === 'toWork' || c.state === 'walk') {
    const node = WORK_NODE[site.type] || { dx: 0.5, dy: 0.5 };
    const tx = (site.gx + node.dx) * TILE;
    const ty = (site.gy + node.dy) * TILE;
    if (moveTowardPoint(c, tx, ty, dt)) {
      c.state = 'working';
      c.workTimer = 2.2;
    }
    return;
  }

  if (c.state === 'working') {
    c.workTimer -= dt;
    c.swing = 0.6 + 0.4 * Math.sin(c.workTimer * 9);
    if (c.workTimer <= 0) {
      c.carry = JOB_DEFS[c.job].rate;
      c.state = 'toHome';
    }
    return;
  }

  if (c.state === 'toHome') {
    if (!home) { c.state = 'toWork'; return; }
    if (moveToward(c, home.gx, home.gy, dt)) {
      deposit(world, c);
      c.state = 'toWork';
    }
    return;
  }
}

function deposit(world, c) {
  const work = jobDefFor(c.job);
  if (!work || c.carry <= 0) return;
  let amount = c.carry;
  if (world.buildings.some((b) => b.type === 'well' && b.built)) amount = Math.round(amount * 1.15) || 1;
  world.resources[work.resource] = (world.resources[work.resource] || 0) + amount;
  world.stats.harvested += amount;
  c.carry = 0;
}

function moveToward(c, gx, gy, dt) {
  return moveTowardPoint(c, (gx + 0.5) * TILE, (gy + 0.5) * TILE, dt);
}

function moveTowardPoint(c, tx, ty, dt) {
  const dx = tx - c.x;
  const dy = ty - c.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 4) return true;
  const stepLen = c.speed * dt;
  c.x += (dx / dist) * Math.min(stepLen, dist);
  c.y += (dy / dist) * Math.min(stepLen, dist);
  return false;
}

function wander(world, c, dt) {
  if (c.state !== 'wander' || Math.hypot(c.tx - c.x, c.ty - c.y) < 6) {
    c.tx = 60 + world.rng.next() * 840;
    c.ty = 60 + world.rng.next() * 560;
    c.state = 'wander';
  }
  moveTowardPoint(c, c.tx, c.ty, dt * 0.7);
}

function endDay(world) {
  world.day++;
  world.stats.daysSurvived++;
  const need = world.colonists.length * FOOD_PER_COLONIST_PER_DAY;
  if (world.resources.food >= need) {
    world.resources.food -= need;
    world.hungerDays = 0;
  } else {
    world.resources.food = 0;
    world.hungerDays++;
    logEvent(world, `Food ran out — the colony goes hungry (day ${world.hungerDays}).`);
  }
  if (world.hungerDays >= HUNGER_DAYS_TO_LEAVE && world.colonists.length > 0) {
    const leaving = world.colonists.pop();
    logEvent(world, `${leaving.name} left Emberfall, hungry and unheard.`);
    world.hungerDays = 0;
    if (world.colonists.length === 0) {
      world.lost = true;
      logEvent(world, 'The last colonist left. Emberfall stands empty.');
    }
  }
  // A traveller joins when there is room, food to spare and morale holds.
  if (!world.lost && world.colonists.length < world.populationCap
    && world.resources.food >= 12 && world.morale > 55
    && world.day % 3 === 0) {
    const name = COLONIST_NAMES.find((n) => !world.colonists.some((c) => c.name === n));
    if (name) {
      const jobs = ['lumberjack', 'farmer', 'miner'];
      addColonist(world, name, jobs[world.day % jobs.length]);
      assignJobs(world);
      logEvent(world, `${name} the traveller joined the colony.`);
    }
  }
  if (world.colonists.length >= WIN_POPULATION && !world.won) {
    world.won = true;
    logEvent(world, 'Emberfall thrives — 12 colonists call it home!');
  }
  maybeEvent(world);
}

function maybeEvent(world) {
  if (world.day < 3 || world.rng.next() > 0.4) return;
  const roll = world.rng.next();
  if (roll < 0.3) {
    world.resources.gold += 6;
    logEvent(world, 'A travelling trader paid 6 gold for our surplus.');
  } else if (roll < 0.55) {
    world.resources.food += 10;
    logEvent(world, 'A bountiful harvest — +10 food in the stores.');
  } else if (roll < 0.8) {
    const farm = world.buildings.find((b) => b.type === 'farm' && b.built);
    if (farm) {
      farm.built = false;
      farm.progress = 0.6;
      logEvent(world, 'A storm tore the farm roof off — it needs rebuilding.');
    }
  } else {
    world.morale = Math.max(20, world.morale - 8);
    logEvent(world, 'Wolves howled at the treeline all night. Nerves are frayed.');
  }
}

export function recruitColonist(world) {
  if (world.colonists.length >= world.populationCap) return 'No roof for another colonist — build a house.';
  if (!canAfford(world, RECRUIT_COST)) return 'Recruiting costs 10 gold and 5 food.';
  const name = COLONIST_NAMES.find((n) => !world.colonists.some((c) => c.name === n));
  if (!name) return 'No more travellers on the road.';
  payCost(world, RECRUIT_COST);
  const c = addColonist(world, name, 'idle');
  c.job = 'farmer';
  assignJobs(world);
  logEvent(world, `${name} was hired on as a farmer.`);
  return null;
}
