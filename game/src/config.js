// config.js — every tunable number of Emberfall Colony in one place.
// Buildings, their costs and what they produce; the colonists' names; the
// calendar; the pace of a day. The simulation reads only this file for tuning.
export const TILE = 48;
export const MAP_W = 20;
export const MAP_H = 14;
export const DAY_SECONDS = 60;
export const DAYS_PER_SEASON = 10;
export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
export const SEASON_COLORS = {
  Spring: '#7fae5a',
  Summer: '#5da24a',
  Autumn: '#b98a3e',
  Winter: '#cfe0e8',
};

export const BUILDINGS = {
  house: {
    name: 'House',
    key: '1',
    cost: { wood: 10, stone: 5 },
    desc: '+4 population room. Colonists need a roof to stay.',
    color: '#b07a45',
    roof: '#8a4f2c',
  },
  farm: {
    name: 'Farm',
    key: '2',
    cost: { wood: 8, stone: 0 },
    desc: 'Grows food. A farmer works the rows.',
    color: '#c9a227',
    roof: '#8a6d1f',
  },
  lumber: {
    name: 'Lumber Camp',
    key: '3',
    cost: { wood: 6, stone: 0 },
    desc: 'Cuts wood from the forest edge.',
    color: '#8a5a2b',
    roof: '#5d3a1a',
  },
  quarry: {
    name: 'Quarry',
    key: '4',
    cost: { wood: 10, stone: 5 },
    desc: 'Breaks stone from the rock face.',
    color: '#8d8d94',
    roof: '#5f5f66',
  },
  market: {
    name: 'Market',
    key: '5',
    cost: { wood: 15, stone: 10 },
    desc: 'Sells food for gold. A trader minds the stall.',
    color: '#a34d6b',
    roof: '#7c2f4d',
  },
  well: {
    name: 'Well',
    key: '6',
    cost: { wood: 5, stone: 5 },
    desc: 'Fresh water. Raises morale, lifts all work a little.',
    color: '#4d7ea3',
    roof: '#2f5a7c',
  },
};

export const BUILD_ORDER = ['house', 'farm', 'lumber', 'quarry', 'market', 'well'];

export const JOB_DEFS = {
  lumberjack: { label: 'Lumberjack', building: 'lumber', resource: 'wood', rate: 1 },
  farmer: { label: 'Farmer', building: 'farm', resource: 'food', rate: 2 },
  miner: { label: 'Miner', building: 'quarry', resource: 'stone', rate: 1 },
  trader: { label: 'Trader', building: 'market', resource: 'gold', rate: 1 },
  builder: { label: 'Builder', building: null, resource: null, rate: 0 },
  idle: { label: 'Idle', building: null, resource: null, rate: 0 },
};

export const COLONIST_NAMES = [
  'Mira', 'Bram', 'Sari', 'Dimas', 'Lila', 'Kian',
  'Nara', 'Eko', 'Wulan', 'Bayu', 'Ratna', 'Agus',
  'Tari', 'Joko', 'Ayu', 'Raka',
];

export const TUNIC_COLORS = [
  '#c94f4f', '#4f7ec9', '#4fc94f', '#c9a24f',
  '#9a4fc9', '#4fc9c2', '#c94f9a', '#7ec94f',
];

export const WIN_POPULATION = 12;
export const RECRUIT_COST = { gold: 10, food: 5 };
export const FOOD_PER_COLONIST_PER_DAY = 1;
export const HUNGER_DAYS_TO_LEAVE = 3;
