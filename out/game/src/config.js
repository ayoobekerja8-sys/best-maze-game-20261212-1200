export const FIELD = { width: 1280, height: 720 };

export const STEP = 1 / 60;

export const MOVE = { normal: 0.082, dash: 0.045, bump: 0.14 };

export const DASH = { cells: 3, startCharges: 2, maxCharges: 3, cost: 4 };

export const ENERGY = { max: 100, step: 0.22, revisit: 0.55, pickup: 45, bump: 2 };

export const SCORE = { explore: 8, key: 150, energy: 120, door: 100, bump: -12, decay: 1.2 };

export const PAR = { base: 9, perCell: 0.58, three: 0.8, two: 1.3, maxEfficiency: 2.6 };

export const BONUS = { base: 900, perSecond: 6, perStep: 1.2 };

export const LEVELS = [
  {
    id: 1, name: 'SECTOR 01', tagline: 'Find the lit exit. Nothing hunts you yet.',
    cols: 13, rows: 9, doors: 0, keys: 0, gates: 0, pads: 0,
    energy: false, energyStep: 0.04, energyRevisit: 0.04, pickups: 0,
  },
  {
    id: 2, name: 'SECTOR 02', tagline: 'A locked door. The key is off the main line.',
    cols: 15, rows: 11, doors: 1, keys: 1, gates: 0, pads: 0,
    energy: false, energyStep: 0.05, energyRevisit: 0.05, pickups: 0,
  },
  {
    id: 3, name: 'SECTOR 03', tagline: 'Energy drains per step. Every wrong turn costs more.',
    cols: 17, rows: 13, doors: 1, keys: 1, gates: 0, pads: 0,
    energy: true, energyStep: 0.20, energyRevisit: 0.45, pickups: 9,
  },
  {
    id: 4, name: 'SECTOR 04', tagline: 'One-way gates and teleport pads bend the route.',
    cols: 19, rows: 13, doors: 1, keys: 1, gates: 2, pads: 2,
    energy: true, energyStep: 0.16, energyRevisit: 0.40, pickups: 11,
  },
  {
    id: 5, name: 'SECTOR 05', tagline: 'Two locks, two pads, tighter energy. The last exit.',
    cols: 21, rows: 15, doors: 2, keys: 2, gates: 2, pads: 4,
    energy: true, energyStep: 0.17, energyRevisit: 0.42, pickups: 16,
  },
];

export const NEON = {
  skyTop: '#120424',
  skyMid: '#2a0a52',
  skyLow: '#4b1178',
  sunTop: '#ffe27a',
  sunMid: '#ff7a4d',
  sunLow: '#ff2e88',
  pink: '#ff2e88',
  pinkSoft: '#ff86bc',
  cyan: '#00e5ff',
  cyanSoft: '#8df6ff',
  lime: '#a6ff3d',
  gold: '#ffd34d',
  magenta: '#d86bff',
  white: '#f7f0ff',
  muted: '#b9a4dd',
  ink: '#0a0418',
  panel: 'rgba(18, 7, 40, 0.88)',
  panelLine: 'rgba(255, 46, 136, 0.45)',
  floorA: 'rgba(45, 15, 88, 0.80)',
  floorB: 'rgba(30, 9, 63, 0.80)',
  wallShadow: 'rgba(8, 2, 22, 0.75)',
};

export const FONTS = {
  display: '"Arial Black", "Helvetica Neue", Arial, sans-serif',
  body: 'system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif',
  mono: '"SFMono-Regular", Consolas, "Liberation Mono", Menlo, monospace',
};

export const BEST_KEY = 'neon-circuit.best';

export const STAR_THRESHOLDS = { three: 0.8, two: 1.3 };
