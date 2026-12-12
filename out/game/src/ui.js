import { FIELD } from './config.js';

export const LAYOUT = {
  hud: { x: 928, y: 16, w: 336, h: 688 },
  maze: { x: 16, y: 100, w: 896, h: 528 },
  header: { x: 0, y: 0, w: 928, h: 96 },
  floor: { x: 0, y: 636, w: 928, h: 84 },
  minimap: { x: 946, y: 330, w: 300, h: 214 },
  energyBar: { x: 946, y: 276, w: 300, h: 18 },
};

export const HUD_ROWS = {
  wordmark: 60,
  subtitle: 86,
  level: 132,
  sector: 158,
  tagline: 182,
  timeLabel: 214,
  timeValue: 254,
  statRow: 300,
  energy: 276,
  minimapLabel: 316,
  tools: 572,
  message: 626,
  footButtons: 656,
};

const TITLE_CHIPS = [1, 2, 3, 4, 5].map((level, index) => ({
  id: `level-${level}`,
  label: String(level),
  x: 356 + index * 74,
  y: 432,
  w: 60,
  h: 46,
}));

const TITLE_BUTTONS = [
  ...TITLE_CHIPS,
  { id: 'start', label: 'START', x: 356, y: 494, w: 240, h: 52 },
  { id: 'title-mute', label: 'SOUND', x: 606, y: 494, w: 110, h: 52 },
];

const PLAY_BUTTONS = [
  { id: 'pause', label: 'II', x: 852, y: 112, w: 44, h: 40 },
  { id: 'mute', label: 'M', x: 852, y: 160, w: 44, h: 40 },
];

const PAUSE_BUTTONS = [
  { id: 'resume', label: 'RESUME', x: 472, y: 402, w: 200, h: 52 },
  { id: 'restart', label: 'RESTART LEVEL', x: 472, y: 464, w: 200, h: 46 },
  { id: 'pause-mute', label: 'SOUND', x: 472, y: 520, w: 200, h: 42 },
];

const COMPLETE_BUTTONS = [
  { id: 'next', label: 'NEXT LEVEL', x: 452, y: 500, w: 216, h: 54 },
  { id: 'replay', label: 'REPLAY', x: 452, y: 562, w: 216, h: 44 },
];

const DEAD_BUTTONS = [
  { id: 'retry', label: 'RETRY LEVEL', x: 452, y: 470, w: 216, h: 54 },
  { id: 'dead-title', label: 'TITLE', x: 452, y: 532, w: 216, h: 44 },
];

const WIN_BUTTONS = [
  { id: 'again', label: 'PLAY AGAIN', x: 452, y: 520, w: 216, h: 54 },
  { id: 'win-title', label: 'TITLE', x: 452, y: 582, w: 216, h: 44 },
];

export const BUTTONS = {
  title: TITLE_BUTTONS,
  play: PLAY_BUTTONS,
  paused: PAUSE_BUTTONS,
  complete: COMPLETE_BUTTONS,
  dead: DEAD_BUTTONS,
  won: WIN_BUTTONS,
};

export function buttonsFor(screen) {
  return BUTTONS[screen] ?? [];
}

export function buttonAt(screen, x, y) {
  const list = buttonsFor(screen);
  for (const button of list) {
    if (x >= button.x && x <= button.x + button.w && y >= button.y && y <= button.y + button.h) return button;
  }
  return null;
}

export function insideRect(rect, x, y) {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}

export function formatTime(seconds) {
  const safe = Math.max(0, seconds);
  const minutes = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const tenths = Math.floor((safe * 10) % 10);
  return `${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}

export function formatScore(value) {
  return Math.max(0, Math.round(value)).toLocaleString('en-US');
}

export function hudButtonLayout() {
  return { pause: PLAY_BUTTONS[0], mute: PLAY_BUTTONS[1] };
}

export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function mazeRect() {
  return LAYOUT.maze;
}

export function screenPoint(canvasX, canvasY, view) {
  return { x: (canvasX - view.x) / view.scale, y: (canvasY - view.y) / view.scale };
}

export const VIEW_WIDTH = FIELD.width;
export const VIEW_HEIGHT = FIELD.height;
