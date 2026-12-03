// main.js — Emberfall Colony boots here. It wires the canvas loop to the
// page's HUD: the top bar with the day, the season and the stores; the build
// menu beside the map; the colonist card and the event log below it.
import { TILE, MAP_W, MAP_H, DAY_SECONDS, BUILDINGS, BUILD_ORDER, JOB_DEFS, WIN_POPULATION } from './config.js';
import { createWorld, recalcCap } from './world.js';
import { step, seasonOf, canAfford } from './sim.js';
import { drawWorld } from './render.js';
import { installInput } from './input.js';
import { applyShot } from './shots.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7);
const world = createWorld(seed, null);

const canvas = document.getElementById('map');
const ctx = canvas.getContext('2d');
canvas.width = MAP_W * TILE;
canvas.height = MAP_H * TILE;

const hud = buildHud(world);
const view = installInput(canvas, world, hud);

if (params.get('shot')) {
  applyShot(world, params.get('shot'));
  drawWorld(ctx, world, view);
  hud.refresh();
} else {
  hud.refresh();
  let last = performance.now();
  const loop = (now) => {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (!world.paused) step(world, dt * world.speed);
    drawWorld(ctx, world, view);
    hud.tick(dt);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

function buildHud(world) {
  const $ = (id) => document.getElementById(id);
  const state = { flashTimer: 0, hudTimer: 0, lastDay: 0 };
  const api = {
    onBuildSelect: null,
    onRecruit: null,
    onSpeed: null,
    onPause: null,
    refresh() {
      renderTop(world);
      renderMenu(world);
      renderBottom(world);
    },
    tick(dt) {
      state.hudTimer += dt;
      if (state.hudTimer > 0.25) {
        state.hudTimer = 0;
        renderTop(world);
        renderBottom(world);
        if (world.day !== state.lastDay) {
          state.lastDay = world.day;
          renderMenu(world);
        }
      }
      if (state.flashTimer > 0) {
        state.flashTimer -= dt;
        if (state.flashTimer <= 0) $('flash').textContent = '';
      }
    },
    flash(msg) {
      $('flash').textContent = msg;
      state.flashTimer = 3;
    },
    showColonist(c) {
      renderColonist(world, c);
    },
    showBuilding(b) {
      renderBuildingCard(world, b);
    },
    showBuildChoice(type) {
      renderBuildChoice(world, type);
    },
  };

  const menu = $('build-menu');
  for (const type of BUILD_ORDER) {
    const def = BUILDINGS[type];
    const btn = document.createElement('button');
    btn.className = 'build-btn';
    btn.dataset.type = type;
    btn.innerHTML = `<span class="build-key">${def.key}</span><span class="build-name">${def.name}</span><span class="build-cost">${costText(def.cost)}</span><span class="build-desc">${def.desc}</span>`;
    btn.addEventListener('click', () => api.onBuildSelect && api.onBuildSelect(type));
    menu.appendChild(btn);
  }
  $('recruit-btn').addEventListener('click', () => api.onRecruit && api.onRecruit());
  $('pause-btn').addEventListener('click', () => api.onPause && api.onPause());
  for (const btn of document.querySelectorAll('[data-speed]')) {
    btn.addEventListener('click', () => api.onSpeed && api.onSpeed(Number(btn.dataset.speed)));
  }
  return api;

  function renderTop(w) {
    $('day-label').textContent = `Day ${w.day} — ${seasonOf(w.day)}`;
    const hour = Math.floor(w.timeOfDay * 24);
    const minute = Math.floor((w.timeOfDay * 24 - hour) * 60);
    $('time-label').textContent = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
    $('res-wood').textContent = w.resources.wood;
    $('res-stone').textContent = w.resources.stone;
    $('res-food').textContent = w.resources.food;
    $('res-gold').textContent = w.resources.gold;
    $('res-pop').textContent = `${w.colonists.length}/${w.populationCap}`;
    $('morale-label').textContent = `Morale ${Math.round(w.morale)}`;
    $('pause-btn').textContent = w.paused ? '▶ Resume' : '❚❚ Pause';
    for (const btn of document.querySelectorAll('[data-speed]')) {
      btn.classList.toggle('active', !w.paused && w.speed === Number(btn.dataset.speed));
    }
    $('objective').textContent = w.won
      ? 'Emberfall thrives! The colony is won — keep growing if you like.'
      : w.lost
        ? 'Emberfall stands empty. Refresh to try again.'
        : w.objective;
  }

  function renderMenu(w) {
    for (const btn of menu.querySelectorAll('.build-btn')) {
      const type = btn.dataset.type;
      const afford = canAfford(w, BUILDINGS[type].cost);
      btn.classList.toggle('cannot', !afford);
      btn.classList.toggle('chosen', w.selectedBuilding === type);
    }
  }

  function renderBottom(w) {
    const log = $('event-log');
    log.innerHTML = w.log.map((e) => `<div><b>Day ${e.day}</b> — ${e.text}</div>`).join('')
      || '<div>The valley is quiet. Build something.</div>';
    if (!w.selected) renderColonist(w, null);
  }

  function renderColonist(w, c) {
    const card = $('info-card');
    if (!c) {
      card.innerHTML = '<h3>Emberfall Colony</h3><p>Click a colonist to see who they are. Click a building in the menu, then a plot, to raise it.</p>';
      return;
    }
    const def = JOB_DEFS[c.job] || JOB_DEFS.idle;
    card.innerHTML = `<h3>${c.name}</h3><p>${def.label} · ${c.mood === 'content' ? 'Content' : c.mood}<br>Carrying: ${c.carry ? c.carry + ' ' + (def.resource || 'goods') : 'nothing'}<br>State: ${c.state}</p>`;
  }

  function renderBuildingCard(w, b) {
    const card = $('info-card');
    card.innerHTML = `<h3>${b.name}</h3><p>${b.built ? 'Finished and working.' : `Under construction — ${Math.round(b.progress * 100)}% done.`}<br>Plot ${b.gx + 1}, ${b.gy + 1}</p>`;
  }

  function renderBuildChoice(w, type) {
    const def = BUILDINGS[type];
    const card = $('info-card');
    card.innerHTML = `<h3>${def.name}</h3><p>${def.desc}<br>Cost: ${costText(def.cost)}<br>Click an open plot to build. Right-click or Esc to cancel.</p>`;
  }

  function costText(cost) {
    return Object.entries(cost)
      .filter(([, n]) => n > 0)
      .map(([res, n]) => `${n} ${res}`)
      .join(' + ') || 'Free';
  }
}
