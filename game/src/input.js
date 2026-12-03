// input.js — the player's hands on Emberfall Colony. Click a building in the
// menu, then click a plot to raise it; click a colonist to hear who they are;
// Space pauses, 1–6 pick a building, + and − run time faster or slower.
import { TILE, BUILD_ORDER, BUILDINGS } from './config.js';
import { tryPlaceBuilding, recruitColonist } from './sim.js';
import { buildingAt, logEvent } from './world.js';

export function installInput(canvas, world, hud) {
  const view = { hover: null };
  const toTile = (e) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const px = (e.clientX - rect.left) * scaleX;
    const py = (e.clientY - rect.top) * scaleY;
    return { gx: Math.floor(px / TILE), gy: Math.floor(py / TILE), px, py };
  };

  canvas.addEventListener('pointermove', (e) => {
    const t = toTile(e);
    view.hover = t;
    if (world.selectedBuilding) {
      const ok = placementValid(world, t.gx, t.gy);
      world.placement = {
        gx: t.gx, gy: t.gy, valid: ok,
        label: BUILDINGS[world.selectedBuilding].name,
      };
    } else {
      world.placement = null;
    }
  });

  canvas.addEventListener('pointerleave', () => {
    view.hover = null;
    world.placement = null;
  });

  canvas.addEventListener('pointerdown', (e) => {
    if (e.button === 2) {
      cancelPlacement(world);
      return;
    }
    const t = toTile(e);
    const picked = pickColonist(world, t.px, t.py);
    if (picked) {
      world.selected = picked;
      hud.showColonist(picked);
      cancelPlacement(world);
      return;
    }
    if (world.selectedBuilding) {
      const err = tryPlaceBuilding(world, world.selectedBuilding, t.gx, t.gy);
      if (err) {
        hud.flash(err);
      } else {
        hud.refresh();
        if (!e.shiftKey) cancelPlacement(world);
      }
      return;
    }
    const b = buildingAt(world, t.gx, t.gy);
    if (b) {
      hud.showBuilding(b);
      world.selected = null;
    }
  });

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  window.addEventListener('keydown', (e) => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    if (e.code === 'Space') {
      world.paused = !world.paused;
      hud.refresh();
      e.preventDefault();
    } else if (e.key === 'Escape') {
      cancelPlacement(world);
      world.selected = null;
      hud.showColonist(null);
    } else if (e.key === '+' || e.key === '=') {
      world.speed = Math.min(3, world.speed + 1);
      hud.refresh();
    } else if (e.key === '-') {
      world.speed = Math.max(1, world.speed - 1);
      hud.refresh();
    } else if (BUILD_ORDER.includes(BUILDINGS[byKey(e.key)] ? byKey(e.key) : '')) {
      selectBuilding(world, byKey(e.key), hud);
    }
  });

  hud.onBuildSelect = (type) => selectBuilding(world, type, hud);
  hud.onRecruit = () => {
    const err = recruitColonist(world);
    if (err) hud.flash(err);
    else hud.refresh();
  };
  hud.onSpeed = (speed) => {
    world.speed = speed;
    world.paused = false;
    hud.refresh();
  };
  hud.onPause = () => {
    world.paused = !world.paused;
    hud.refresh();
  };
  return view;
}

function byKey(key) {
  return BUILD_ORDER.find((type) => BUILDINGS[type].key === key) || null;
}

function selectBuilding(world, type, hud) {
  if (!type) return;
  world.selectedBuilding = type;
  world.selected = null;
  hud.showBuildChoice(type);
}

function cancelPlacement(world) {
  world.selectedBuilding = null;
  world.placement = null;
}

export function placementValid(world, gx, gy) {
  if (gx < 0 || gy < 0 || gx >= 20 || gy >= 14) return false;
  if (buildingAt(world, gx, gy)) return false;
  return !world.decor.some((d) => d.x === gx && d.y === gy);
}

function pickColonist(world, px, py) {
  let best = null;
  let bestDist = 22;
  for (const c of world.colonists) {
    const d = Math.hypot(c.x - px, c.y - py);
    if (d < bestDist) {
      bestDist = d;
      best = c;
    }
  }
  return best;
}
