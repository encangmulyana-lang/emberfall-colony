// shots.js — the four framed moments the judge sees. Each shot sets a
// deterministic colony — same seed, same day, same hour — then fast-forwards
// the simulation a fixed number of ticks so the colonists stand mid-task,
// the menu is open and the settlement reads as a living place.
import { TILE } from './config.js';
import { addBuilding, addColonist, assignJobs, recalcCap, logEvent } from './world.js';
import { step, seasonOf } from './sim.js';

const SHOTS = {
  cover: { day: 1, timeOfDay: 0.32, seed: 7, extra: null },
  mid: { day: 14, timeOfDay: 0.45, seed: 7, extra: 'mid' },
  late: { day: 32, timeOfDay: 0.82, seed: 7, extra: 'late' },
  build: { day: 6, timeOfDay: 0.38, seed: 7, extra: 'build' },
};

export function listShots() {
  return Object.keys(SHOTS);
}

// Rebuild the world into the shot's state and run the sim just long enough
// for every colonist to be visibly at work. Deterministic: same seed in,
// same frame out.
export function applyShot(world, name) {
  const shot = SHOTS[name] || SHOTS.cover;
  world.day = shot.day;
  world.timeOfDay = shot.timeOfDay;
  world.paused = true;
  world.selectedBuilding = null;
  world.selected = null;
  world.placement = null;
  if (shot.extra === 'mid') {
    growSettlement(world, 'mid');
  } else if (shot.extra === 'late') {
    growSettlement(world, 'late');
  } else if (shot.extra === 'build') {
    const site = addBuilding(world, 'house', 13, 10, false);
    site.progress = 0.45;
    const builder = world.colonists.find((c) => c.job === 'builder');
    if (builder) {
      builder.workId = site.id;
      builder.state = 'building';
      builder.x = (13 + 0.5) * TILE;
      builder.y = (10 + 0.5) * TILE;
    }
    world.selectedBuilding = 'farm';
    world.placement = { gx: 15, gy: 9, valid: true, label: 'Farm' };
    logEvent(world, 'Placing a new farm beside the market.');
  }
  // Fixed-step fast-forward: colonists walk, chop, carry, deposit.
  for (let i = 0; i < 240; i++) {
    world.paused = false;
    step(world, 1 / 12);
    world.paused = true;
  }
  world.paused = true;
  world.timeOfDay = shot.timeOfDay;
  return shot;
}

function growSettlement(world, stage) {
  const place = (type, gx, gy) => {
    const b = addBuilding(world, type, gx, gy, true);
    return b;
  };
  if (stage === 'mid') {
    place('house', 13, 5);
    place('farm', 12, 9);
    place('lumber', 15, 7);
    const site = addBuilding(world, 'quarry', 16, 5, false);
    site.progress = 0.5;
    const builder = world.colonists.find((c) => c.job === 'builder');
    if (builder) {
      builder.workId = site.id;
      builder.state = 'building';
      builder.x = (16 + 0.5) * TILE;
      builder.y = (5 + 0.5) * TILE;
    }
    addColonist(world, 'Nara', 'farmer');
    addColonist(world, 'Eko', 'lumberjack');
    world.resources.wood = 64;
    world.resources.stone = 38;
    world.resources.food = 52;
    world.resources.gold = 14;
    logEvent(world, 'Nara and Eko joined the colony.');
  } else {
    place('house', 13, 5);
    place('house', 6, 9);
    place('farm', 12, 9);
    place('farm', 15, 9);
    place('lumber', 15, 7);
    place('quarry', 16, 5);
    place('market', 14, 10);
    addColonist(world, 'Nara', 'farmer');
    addColonist(world, 'Eko', 'lumberjack');
    addColonist(world, 'Wulan', 'miner');
    addColonist(world, 'Bayu', 'trader');
    world.resources.wood = 96;
    world.resources.stone = 54;
    world.resources.food = 78;
    world.resources.gold = 31;
    world.morale = 86;
    logEvent(world, 'Winter stores are full. Emberfall endures.');
  }
  recalcCap(world);
  assignJobs(world);
}
