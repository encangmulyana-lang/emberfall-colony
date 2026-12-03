// render.js — everything Emberfall Colony draws: the valley floor, its trees
// and rocks, every building in its own shape and colour, the colonists with
// their names over their heads, and the light of the hour — dawn gold, noon
// white, dusk rose, night blue — with snow when winter comes.
import { TILE, MAP_W, MAP_H, SEASON_COLORS } from './config.js';
import { seasonOf } from './sim.js';

const GROUND = {
  Spring: ['#79a75a', '#6f9e50', '#84b364'],
  Summer: ['#5da24a', '#549640', '#68ad55'],
  Autumn: ['#a98a48', '#9c7f3e', '#b5964f'],
  Winter: ['#c3d4dc', '#b8ccd6', '#ccdbe2'],
};

export function drawWorld(ctx, world, view) {
  const season = seasonOf(world.day);
  const w = MAP_W * TILE;
  const h = MAP_H * TILE;
  drawGround(ctx, world, season, w, h);
  drawDecor(ctx, world);
  drawPlots(ctx, world);
  for (const b of world.buildings) drawBuilding(ctx, world, b, season);
  for (const c of world.colonists) drawColonist(ctx, world, c);
  if (world.placement) drawGhost(ctx, world);
  drawLight(ctx, world, w, h);
  if (season === 'Winter') drawSnow(ctx, world, w, h);
  if (view && view.hover) drawHover(ctx, world, view.hover);
}

function drawGround(ctx, world, season, w, h) {
  const shades = GROUND[season];
  for (let y = 0; y < MAP_H; y++) {
    for (let x = 0; x < MAP_W; x++) {
      const v = (x * 7 + y * 13 + world.seed) % 3;
      ctx.fillStyle = shades[v];
      ctx.fillRect(x * TILE, y * TILE, TILE, TILE);
      if ((x + y) % 5 === 0) {
        ctx.fillStyle = 'rgba(0,0,0,0.05)';
        ctx.fillRect(x * TILE + 8, y * TILE + 30, 20, 4);
        ctx.fillRect(x * TILE + 26, y * TILE + 12, 12, 3);
      }
    }
  }
  // A dirt path down the middle of the village.
  ctx.fillStyle = 'rgba(160,128,80,0.55)';
  ctx.fillRect(7 * TILE, 0, TILE, h);
  ctx.fillRect(0, 6 * TILE + 20, w, 8);
}

function drawDecor(ctx, world) {
  for (const d of world.decor) {
    const cx = d.x * TILE + TILE / 2;
    const cy = d.y * TILE + TILE / 2;
    if (d.kind === 'tree') {
      ctx.fillStyle = '#5a3d22';
      ctx.fillRect(cx - 3, cy + 2, 6, 14);
      ctx.fillStyle = d.variant === 0 ? '#2f6b2f' : d.variant === 1 ? '#3a7d33' : '#276127';
      ctx.beginPath();
      ctx.arc(cx, cy - 4, 15, 0, Math.PI * 2);
      ctx.arc(cx - 10, cy + 4, 10, 0, Math.PI * 2);
      ctx.arc(cx + 10, cy + 4, 10, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#8a8a90';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 6, 13, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#a9a9b0';
      ctx.beginPath();
      ctx.ellipse(cx - 3, cy + 2, 7, 5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawPlots(ctx, world) {
  ctx.strokeStyle = 'rgba(255,255,255,0.10)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= MAP_W; x++) {
    ctx.beginPath();
    ctx.moveTo(x * TILE, 0);
    ctx.lineTo(x * TILE, MAP_H * TILE);
    ctx.stroke();
  }
  for (let y = 0; y <= MAP_H; y++) {
    ctx.beginPath();
    ctx.moveTo(0, y * TILE);
    ctx.lineTo(MAP_W * TILE, y * TILE);
    ctx.stroke();
  }
}

function drawBuilding(ctx, world, b, season) {
  const x = b.gx * TILE;
  const y = b.gy * TILE;
  const def = buildingDef(b.type);
  if (!b.built) {
    // A construction site: scaffold poles and a progress bar.
    ctx.fillStyle = '#c9b18a';
    ctx.fillRect(x + 6, y + 6, TILE - 12, TILE - 12);
    ctx.strokeStyle = '#7a5c33';
    ctx.lineWidth = 3;
    ctx.strokeRect(x + 6, y + 6, TILE - 12, TILE - 12);
    ctx.beginPath();
    ctx.moveTo(x + 6, y + 6);
    ctx.lineTo(x + TILE - 6, y + TILE - 6);
    ctx.moveTo(x + TILE - 6, y + 6);
    ctx.lineTo(x + 6, y + TILE - 6);
    ctx.stroke();
    ctx.fillStyle = '#2f2a22';
    ctx.fillRect(x + 6, y + TILE - 12, TILE - 12, 6);
    ctx.fillStyle = '#f2c14e';
    ctx.fillRect(x + 6, y + TILE - 12, (TILE - 12) * b.progress, 6);
    return;
  }
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.ellipse(x + TILE / 2, y + TILE - 4, 20, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = def.color;
  ctx.fillRect(x + 5, y + 14, TILE - 10, TILE - 18);
  ctx.fillStyle = def.roof;
  ctx.beginPath();
  ctx.moveTo(x + 2, y + 16);
  ctx.lineTo(x + TILE / 2, y + 2);
  ctx.lineTo(x + TILE - 2, y + 16);
  ctx.closePath();
  ctx.fill();
  if (b.type === 'farm') {
    ctx.fillStyle = '#7a5c1e';
    for (let i = 0; i < 3; i++) {
      ctx.fillRect(x + 8 + i * 11, y + 26, 5, 14);
    }
    ctx.fillStyle = '#e8c832';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(x + 10 + i * 11, y + 24, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (b.type === 'lumber') {
    ctx.fillStyle = '#6b4423';
    ctx.fillRect(x + 8, y + 34, 32, 6);
    ctx.fillRect(x + 12, y + 28, 24, 6);
  } else if (b.type === 'quarry') {
    ctx.fillStyle = '#c9c9cf';
    ctx.beginPath();
    ctx.arc(x + 16, y + 34, 8, 0, Math.PI * 2);
    ctx.arc(x + 32, y + 36, 6, 0, Math.PI * 2);
    ctx.fill();
  } else if (b.type === 'market') {
    ctx.fillStyle = '#f2e6c9';
    ctx.fillRect(x + 6, y + 22, TILE - 12, 8);
    ctx.fillStyle = '#a34d6b';
    for (let i = 0; i < 4; i++) ctx.fillRect(x + 6 + i * 9, y + 22, 5, 8);
  } else if (b.type === 'well') {
    ctx.fillStyle = '#3a3a40';
    ctx.beginPath();
    ctx.arc(x + TILE / 2, y + 30, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4d7ea3';
    ctx.beginPath();
    ctx.arc(x + TILE / 2, y + 30, 6, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#f2c14e';
    ctx.fillRect(x + TILE / 2 - 4, y + 26, 8, 12);
    ctx.fillStyle = '#5d3a1a';
    ctx.fillRect(x + 8, y + 26, 5, 5);
    ctx.fillRect(x + TILE - 13, y + 26, 5, 5);
  }
  if (b.type === 'house' && season === 'Winter') {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.moveTo(x + 2, y + 16);
    ctx.lineTo(x + TILE / 2, y + 2);
    ctx.lineTo(x + TILE - 2, y + 16);
    ctx.lineTo(x + TILE - 8, y + 16);
    ctx.lineTo(x + TILE / 2, y + 8);
    ctx.lineTo(x + 8, y + 16);
    ctx.closePath();
    ctx.fill();
  }
}

function buildingDef(type) {
  const defs = {
    house: { color: '#b07a45', roof: '#8a4f2c' },
    farm: { color: '#a8842a', roof: '#8a6d1f' },
    lumber: { color: '#8a5a2b', roof: '#5d3a1a' },
    quarry: { color: '#8d8d94', roof: '#5f5f66' },
    market: { color: '#a34d6b', roof: '#7c2f4d' },
    well: { color: '#4d7ea3', roof: '#2f5a7c' },
  };
  return defs[type] || defs.house;
}

function drawColonist(ctx, world, c) {
  const bob = c.state === 'working' ? Math.sin(c.swing * 6) * 2 : Math.sin((c.x + c.y) * 0.08) * 1.5;
  const x = c.x;
  const y = c.y + bob * 0.4;
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(x, c.y + 12, 8, 3, 0, 0, Math.PI * 2);
  ctx.fill();
  // Body: tunic, head, hair.
  ctx.fillStyle = c.tunic;
  ctx.fillRect(x - 5, y - 2, 10, 12);
  ctx.fillStyle = '#e8b98a';
  ctx.beginPath();
  ctx.arc(x, y - 7, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3a2a1a';
  ctx.beginPath();
  ctx.arc(x, y - 9, 6, Math.PI, Math.PI * 2);
  ctx.fill();
  // The tool of the trade, swinging while they work.
  if (c.state === 'working') {
    ctx.strokeStyle = '#5d3a1a';
    ctx.lineWidth = 2;
    const a = -0.6 + c.swing * 0.9;
    ctx.beginPath();
    ctx.moveTo(x + 5, y + 2);
    ctx.lineTo(x + 5 + Math.cos(a) * 12, y + 2 + Math.sin(a) * 12);
    ctx.stroke();
  }
  if (c.carry > 0) {
    ctx.fillStyle = '#f2c14e';
    ctx.fillRect(x - 9, y - 6, 5, 5);
  }
  // Name and job, always legible above the head.
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(20,16,10,0.85)';
  ctx.strokeText(c.name, x, y - 16);
  ctx.fillStyle = '#fff7e0';
  ctx.fillText(c.name, x, y - 16);
  ctx.font = '9px system-ui, sans-serif';
  const job = jobLabel(c.job);
  ctx.strokeText(job, x, y - 26);
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText(job, x, y - 26);
  if (world.selected && world.selected.id === c.id) {
    ctx.strokeStyle = '#ffd94e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y - 2, 16, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function jobLabel(job) {
  return {
    lumberjack: 'Lumberjack', farmer: 'Farmer', miner: 'Miner',
    trader: 'Trader', builder: 'Builder', idle: 'Idle',
  }[job] || job;
}

function drawGhost(ctx, world) {
  const p = world.placement;
  const x = p.gx * TILE;
  const y = p.gy * TILE;
  ctx.fillStyle = p.valid ? 'rgba(120,220,120,0.45)' : 'rgba(220,80,80,0.45)';
  ctx.fillRect(x + 2, y + 2, TILE - 4, TILE - 4);
  ctx.strokeStyle = p.valid ? '#7ddc7d' : '#dc5050';
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 2, y + 2, TILE - 4, TILE - 4);
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(20,16,10,0.85)';
  ctx.strokeText(p.label, x + TILE / 2, y - 6);
  ctx.fillStyle = '#fff';
  ctx.fillText(p.label, x + TILE / 2, y - 6);
}

function drawHover(ctx, world, hover) {
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 1;
  ctx.strokeRect(hover.gx * TILE + 1, hover.gy * TILE + 1, TILE - 2, TILE - 2);
}

function drawLight(ctx, world, w, h) {
  const t = world.timeOfDay;
  let color = null;
  if (t < 0.08 || t > 0.92) color = 'rgba(20,30,80,0.30)';
  else if (t < 0.18) color = 'rgba(240,180,90,0.12)';
  else if (t > 0.78) color = 'rgba(220,110,80,0.16)';
  if (color) {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, w, h);
  }
  // The sun and the moon ride across the top of the map.
  const sx = 40 + t * (w - 80);
  const sy = 34 + Math.sin(t * Math.PI) * -14;
  ctx.fillStyle = t > 0.5 ? '#e8e4d2' : '#ffd94e';
  ctx.beginPath();
  ctx.arc(sx, sy, t > 0.5 ? 11 : 14, 0, Math.PI * 2);
  ctx.fill();
}

function drawSnow(ctx, world, w, h) {
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  const rng = world.rng;
  for (let i = 0; i < 40; i++) {
    const x = ((i * 137 + world.day * 31) % w);
    const y = ((i * 211 + world.day * 17) % h);
    ctx.fillRect(x, y, 2, 2);
  }
  void rng;
}
