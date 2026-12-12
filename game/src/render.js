import { DASH, ENERGY, FONTS, LEVELS, NEON, PAR, STAR_THRESHOLDS } from './config.js';
import { cellPoint, degreeOf, edgeKey } from './maze.js';
import { LAYOUT, buttonsFor, formatScore, formatTime } from './ui.js';

export const SCREEN = {
  TITLE: 'title',
  PLAY: 'play',
  PAUSED: 'paused',
  COMPLETE: 'complete',
  DEAD: 'dead',
  WON: 'won',
};

const STARS = [];
{
  let s = 0x51f15e;
  const rand = () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let i = 0; i < 110; i += 1) {
    STARS.push({
      x: rand() * 1280,
      y: rand() * 600,
      r: 0.5 + rand() * 1.5,
      a: 0.25 + rand() * 0.6,
      tw: rand() * Math.PI * 2,
    });
  }
}

function roundRect(context, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  context.beginPath();
  context.moveTo(x + radius, y);
  context.arcTo(x + w, y, x + w, y + h, radius);
  context.arcTo(x + w, y + h, x, y + h, radius);
  context.arcTo(x, y + h, x, y, radius);
  context.arcTo(x, y, x + w, y, radius);
  context.closePath();
}

function starPath(context, cx, cy, outer, inner, points = 5) {
  context.beginPath();
  for (let i = 0; i < points * 2; i += 1) {
    const radius = i % 2 === 0 ? outer : inner;
    const angle = (Math.PI / points) * i - Math.PI / 2;
    const x = cx + Math.cos(angle) * radius;
    const y = cy + Math.sin(angle) * radius;
    if (i === 0) context.moveTo(x, y);
    else context.lineTo(x, y);
  }
  context.closePath();
}

export function levelPalette(levelIndex) {
  const odd = levelIndex % 2 === 0;
  return {
    wall: odd ? NEON.pink : NEON.cyan,
    wallSoft: odd ? NEON.pinkSoft : NEON.cyanSoft,
    accent: odd ? NEON.cyan : NEON.pink,
    accentSoft: odd ? NEON.cyanSoft : NEON.pinkSoft,
    core: odd ? '#ffd9ea' : '#d8fdff',
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const fontCache = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / 1280, height / 720);
    view.x = (width - 1280 * view.scale) / 2;
    view.y = (height - 720 * view.scale) / 2;
  }

  function font(size, family = FONTS.body, weight = '600') {
    const key = `${weight}|${size}|${family}`;
    let value = fontCache.get(key);
    if (value === undefined) {
      value = `${weight} ${size}px ${family}`;
      fontCache.set(key, value);
    }
    return value;
  }

  function text(value, x, y, size, color, align = 'left', family = FONTS.body, weight = '600') {
    context.font = font(size, family, weight);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function drawBackground(time) {
    const g = context.createLinearGradient(0, 0, 0, 720);
    g.addColorStop(0, NEON.skyTop);
    g.addColorStop(0.55, NEON.skyMid);
    g.addColorStop(1, NEON.skyLow);
    context.fillStyle = g;
    context.fillRect(0, 0, 1280, 720);

    for (const s of STARS) {
      const twinkle = 0.55 + 0.45 * Math.sin(time * 1.6 + s.tw);
      context.globalAlpha = s.a * twinkle;
      context.fillStyle = s.tw > 3.6 ? NEON.cyanSoft : NEON.white;
      context.fillRect(s.x, s.y, s.r, s.r);
    }
    context.globalAlpha = 1;

    drawSun(time);
    drawGrid(time);
  }

  function drawSun(time) {
    const cx = 214;
    const cy = 152;
    const radius = 148;
    const glow = context.createRadialGradient(cx, cy, radius * 0.4, cx, cy, radius * 2.1);
    glow.addColorStop(0, 'rgba(255, 110, 170, 0.30)');
    glow.addColorStop(0.55, 'rgba(255, 46, 136, 0.10)');
    glow.addColorStop(1, 'rgba(255, 46, 136, 0)');
    context.fillStyle = glow;
    context.beginPath();
    context.arc(cx, cy, radius * 2.1, 0, Math.PI * 2);
    context.fill();

    const body = context.createLinearGradient(cx, cy - radius, cx, cy + radius);
    body.addColorStop(0, NEON.sunTop);
    body.addColorStop(0.45, NEON.sunMid);
    body.addColorStop(1, NEON.sunLow);
    context.save();
    context.beginPath();
    context.arc(cx, cy, radius, 0, Math.PI * 2);
    context.clip();
    context.fillStyle = body;
    context.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
    let y = cy + radius * 0.06;
    let gap = 3;
    while (y < cy + radius) {
      context.fillStyle = 'rgba(24, 6, 46, 0.92)';
      context.fillRect(cx - radius, y, radius * 2, gap);
      y += gap + Math.max(3, (y - cy) * 0.30);
      gap += 0.9;
    }
    context.restore();

    context.strokeStyle = 'rgba(255, 214, 120, 0.55)';
    context.lineWidth = 2;
    context.beginPath();
    context.arc(cx, cy, radius, Math.PI, Math.PI * 2);
    context.stroke();

    const pulse = (Math.sin(time * 1.3) + 1) / 2;
    context.globalAlpha = 0.22 + pulse * 0.18;
    context.fillStyle = NEON.pinkSoft;
    context.beginPath();
    context.arc(cx, cy, radius + 6 + pulse * 6, 0, Math.PI * 2);
    context.strokeStyle = NEON.pinkSoft;
    context.lineWidth = 2;
    context.stroke();
    context.globalAlpha = 1;
  }

  function drawGrid(time) {
    const horizon = 640;
    const bottom = 720;
    context.save();
    context.beginPath();
    context.rect(0, horizon, 1280, bottom - horizon);
    context.clip();
    const vanishX = 464;
    context.strokeStyle = 'rgba(255, 46, 136, 0.30)';
    context.lineWidth = 1;
    for (let i = -12; i <= 12; i += 1) {
      const x = vanishX + i * 96;
      context.beginPath();
      context.moveTo(vanishX + i * 10, horizon);
      context.lineTo(x * 1.4 - vanishX * 0.4, bottom + 20);
      context.stroke();
    }
    for (let i = 0; i < 8; i += 1) {
      const t = i / 8;
      const y = horizon + Math.pow(t, 2.1) * (bottom - horizon) + 2;
      context.strokeStyle = `rgba(0, 229, 255, ${0.05 + t * 0.16})`;
      context.beginPath();
      context.moveTo(0, y);
      context.lineTo(1280, y);
      context.stroke();
    }
    const sweep = ((time * 60) % 320) / 320;
    context.fillStyle = 'rgba(255, 46, 136, 0.05)';
    context.fillRect(0, horizon + 4 + sweep * 70, 1280, 1.5);
    context.restore();
    context.strokeStyle = 'rgba(0, 229, 255, 0.42)';
    context.lineWidth = 1.5;
    context.beginPath();
    context.moveTo(0, horizon);
    context.lineTo(1280, horizon);
    context.stroke();
  }

  function drawMazeFrame(state) {
    const { x, y, w, h } = LAYOUT.maze;
    const palette = levelPalette(state.def.id - 1);
    context.save();
    roundRect(context, x - 6, y - 6, w + 12, h + 12, 14);
    context.fillStyle = 'rgba(10, 3, 24, 0.72)';
    context.fill();
    context.strokeStyle = palette.wall;
    context.globalAlpha = 0.35;
    context.lineWidth = 2;
    context.stroke();
    context.globalAlpha = 1;
    context.restore();
  }

  function geometryOf(maze) {
    const { x, y, w, h } = LAYOUT.maze;
    const cell = Math.min(w / maze.cols, h / maze.rows);
    const gridW = cell * maze.cols;
    const gridH = cell * maze.rows;
    return {
      cell,
      ox: x + (w - gridW) / 2,
      oy: y + (h - gridH) / 2,
      gridW,
      gridH,
    };
  }

  function drawMaze(state, geometry, time) {
    const maze = state.maze;
    const palette = levelPalette(state.def.id - 1);
    const { cell, ox, oy } = geometry;

    for (let row = 0; row < maze.rows; row += 1) {
      for (let col = 0; col < maze.cols; col += 1) {
        const index = row * maze.cols + col;
        const visited = state.visited[index] === 1;
        context.fillStyle = (row + col) % 2 === 0 ? NEON.floorA : NEON.floorB;
        context.fillRect(ox + col * cell, oy + row * cell, cell + 0.5, cell + 0.5);
        if (visited) {
          context.fillStyle = `rgba(0, 229, 255, ${0.055 + (col % 2) * 0.01})`;
          context.fillRect(ox + col * cell, oy + row * cell, cell + 0.5, cell + 0.5);
        }
      }
    }

    const wallPath = new Path2D();
    const skip = new Set();
    for (const door of state.doors) skip.add(door.key);
    for (const key of maze.gates.keys()) skip.add(key);

    for (let row = 0; row < maze.rows; row += 1) {
      for (let col = 0; col < maze.cols; col += 1) {
        const index = row * maze.cols + col;
        const open = maze.open[index];
        const x0 = ox + col * cell;
        const y0 = oy + row * cell;
        const right = col === maze.cols - 1;
        const bottom = row === maze.rows - 1;
        const northSkip = (row > 0 && skip.has(edgeKey(index, index - maze.cols))) || (row === 0 && false);
        const westSkip = (col > 0 && skip.has(edgeKey(index, index - 1))) || (col === 0 && false);
        const eastSkip = right ? skip.has(edgeKey(index, index + 1)) : false;
        const southSkip = bottom ? skip.has(edgeKey(index, index + maze.cols)) : false;
        if ((open & 1) === 0 && !northSkip) {
          wallPath.moveTo(x0 + 0.5, y0);
          wallPath.lineTo(x0 + cell + 0.5, y0);
        }
        if ((open & 8) === 0 && !westSkip) {
          wallPath.moveTo(x0, y0 + 0.5);
          wallPath.lineTo(x0, y0 + cell + 0.5);
        }
        if (right && (open & 2) === 0 && !eastSkip) {
          wallPath.moveTo(x0 + cell, y0);
          wallPath.lineTo(x0 + cell, y0 + cell);
        }
        if (bottom && (open & 4) === 0 && !southSkip) {
          wallPath.moveTo(x0, y0 + cell);
          wallPath.lineTo(x0 + cell, y0 + cell);
        }
      }
    }

    context.save();
    context.lineCap = 'round';
    context.lineJoin = 'round';
    const layers = [
      { width: Math.max(9, cell * 0.30), color: palette.wall, alpha: 0.10 },
      { width: Math.max(6.5, cell * 0.21), color: palette.wall, alpha: 0.20 },
      { width: Math.max(4, cell * 0.13), color: palette.wall, alpha: 0.50 },
      { width: Math.max(2, cell * 0.062), color: palette.wallSoft, alpha: 0.95 },
      { width: Math.max(1, cell * 0.026), color: palette.core, alpha: 0.9 },
    ];
    for (const layer of layers) {
      context.globalAlpha = layer.alpha;
      context.strokeStyle = layer.color;
      context.lineWidth = layer.width;
      context.stroke(wallPath);
    }
    context.globalAlpha = 1;
    context.restore();

    drawDoors(state, geometry, time, palette);
    drawGates(state, geometry, time, palette);
    drawPads(state, geometry, time);
    drawPickups(state, geometry, time);
    drawKeys(state, geometry, time);
    drawExit(state, geometry, time);
  }

  function edgeGeometry(geometry, a, b) {
    const maze = { cols: 0 };
    void maze;
    return { a, b };
  }

  function edgePoints(state, geometry, a, b) {
    const { cell, ox, oy } = geometry;
    const pa = cellPoint(state.maze.cols, a);
    const pb = cellPoint(state.maze.cols, b);
    const ax = ox + (pa.x + 0.5) * cell;
    const ay = oy + (pa.y + 0.5) * cell;
    const bx = ox + (pb.x + 0.5) * cell;
    const by = oy + (pb.y + 0.5) * cell;
    return { ax, ay, bx, by, mx: (ax + bx) / 2, my: (ay + by) / 2 };
  }

  function drawDoors(state, geometry, time, palette) {
    const { cell } = geometry;
    for (const door of state.doors) {
      const pts = edgePoints(state, geometry, door.a, door.b);
      const horizontal = Math.abs(pts.ax - pts.bx) < 0.01;
      const half = cell * 0.42;
      context.save();
      context.lineCap = 'round';
      if (door.open) {
        context.globalAlpha = 0.4;
        context.strokeStyle = NEON.gold;
        context.lineWidth = Math.max(2, cell * 0.06);
        if (horizontal) {
          context.beginPath();
          context.moveTo(pts.mx - half, pts.my);
          context.lineTo(pts.mx - half * 0.45, pts.my);
          context.moveTo(pts.mx + half * 0.45, pts.my);
          context.lineTo(pts.mx + half, pts.my);
          context.stroke();
        } else {
          context.beginPath();
          context.moveTo(pts.mx, pts.my - half);
          context.lineTo(pts.mx, pts.my - half * 0.45);
          context.moveTo(pts.mx, pts.my + half * 0.45);
          context.lineTo(pts.mx, pts.my + half);
          context.stroke();
        }
        context.globalAlpha = 1;
      } else {
        context.globalAlpha = 0.18;
        context.strokeStyle = NEON.gold;
        context.lineWidth = Math.max(10, cell * 0.34);
        context.beginPath();
        if (horizontal) {
          context.moveTo(pts.mx - half, pts.my);
          context.lineTo(pts.mx + half, pts.my);
        } else {
          context.moveTo(pts.mx, pts.my - half);
          context.lineTo(pts.mx, pts.my + half);
        }
        context.stroke();
        context.globalAlpha = 1;
        context.strokeStyle = NEON.gold;
        context.lineWidth = Math.max(2.4, cell * 0.08);
        context.beginPath();
        if (horizontal) {
          context.moveTo(pts.mx - half, pts.my);
          context.lineTo(pts.mx + half, pts.my);
        } else {
          context.moveTo(pts.mx, pts.my - half);
          context.lineTo(pts.mx, pts.my + half);
        }
        context.stroke();
        const r = cell * 0.13;
        context.fillStyle = NEON.ink;
        context.beginPath();
        context.arc(pts.mx, pts.my, r, 0, Math.PI * 2);
        context.fill();
        context.strokeStyle = NEON.gold;
        context.lineWidth = Math.max(1.4, cell * 0.035);
        context.beginPath();
        context.arc(pts.mx, pts.my, r * 0.52, 0, Math.PI * 2);
        context.stroke();
      }
      context.restore();
    }
  }

  function drawGates(state, geometry, time) {
    const { cell } = geometry;
    const pulse = 0.55 + 0.45 * Math.sin(time * 4);
    for (const gate of state.maze.gates.values()) {
      const pts = edgePoints(state, geometry, gate.a, gate.b);
      const horizontal = Math.abs(pts.ax - pts.bx) < 0.01;
      const dir = gate.from === gate.a ? 1 : -1;
      context.save();
      context.globalAlpha = 0.35 + pulse * 0.4;
      context.strokeStyle = NEON.magenta;
      context.lineWidth = Math.max(2, cell * 0.06);
      const count = 3;
      for (let i = 0; i < count; i += 1) {
        const offset = (i - 1) * cell * 0.18;
        context.beginPath();
        if (horizontal) {
          const x = pts.mx + offset;
          context.moveTo(x - cell * 0.07 * dir, pts.my - cell * 0.12);
          context.lineTo(x + cell * 0.07 * dir, pts.my);
          context.lineTo(x - cell * 0.07 * dir, pts.my + cell * 0.12);
        } else {
          const y = pts.my + offset;
          context.moveTo(pts.mx - cell * 0.12, y - cell * 0.07 * dir);
          context.lineTo(pts.mx, y + cell * 0.07 * dir);
          context.lineTo(pts.mx + cell * 0.12, y - cell * 0.07 * dir);
        }
        context.stroke();
      }
      context.restore();
    }
  }

  function drawPads(state, geometry, time) {
    const { cell, ox, oy } = geometry;
    const seen = new Set();
    for (const [from, to] of state.maze.pads) {
      if (seen.has(from)) continue;
      seen.add(from);
      seen.add(to);
      const a = cellPoint(state.maze.cols, from);
      const b = cellPoint(state.maze.cols, to);
      for (const p of [a, b]) {
        const cx = ox + (p.x + 0.5) * cell;
        const cy = oy + (p.y + 0.5) * cell;
        const spin = time * 1.8;
        context.save();
        context.strokeStyle = NEON.magenta;
        context.globalAlpha = 0.85;
        context.lineWidth = Math.max(1.6, cell * 0.05);
        for (let i = 0; i < 2; i += 1) {
          context.beginPath();
          const r = cell * (0.18 + i * 0.1);
          context.arc(cx, cy, r, spin + i * Math.PI, spin + i * Math.PI + Math.PI * 1.2);
          context.stroke();
        }
        context.globalAlpha = 0.5;
        context.beginPath();
        context.arc(cx, cy, cell * 0.05, 0, Math.PI * 2);
        context.fillStyle = NEON.white;
        context.fill();
        context.restore();
      }
    }
  }

  function drawPickups(state, geometry, time) {
    const { cell, ox, oy } = geometry;
    for (const item of state.pickups) {
      if (item.taken) continue;
      const p = cellPoint(state.maze.cols, item.cell);
      const cx = ox + (p.x + 0.5) * cell;
      const cy = oy + (p.y + 0.5) * cell + Math.sin(time * 2.4 + p.x) * cell * 0.05;
      const size = cell * 0.22;
      context.save();
      context.translate(cx, cy);
      context.rotate(Math.PI / 4);
      context.fillStyle = 'rgba(0, 229, 255, 0.18)';
      context.fillRect(-size, -size, size * 2, size * 2);
      context.strokeStyle = NEON.cyanSoft;
      context.lineWidth = Math.max(1.4, cell * 0.035);
      context.strokeRect(-size * 0.62, -size * 0.62, size * 1.24, size * 1.24);
      context.restore();
    }
  }

  function drawKeys(state, geometry, time) {
    const { cell, ox, oy } = geometry;
    for (const key of state.keys) {
      if (key.taken) continue;
      const p = cellPoint(state.maze.cols, key.cell);
      const cx = ox + (p.x + 0.5) * cell;
      const cy = oy + (p.y + 0.5) * cell + Math.sin(time * 2.1 + p.y) * cell * 0.06;
      const r = cell * 0.15;
      context.save();
      context.fillStyle = 'rgba(255, 211, 77, 0.16)';
      context.beginPath();
      context.arc(cx, cy, r * 2.3, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = NEON.gold;
      context.lineWidth = Math.max(1.8, cell * 0.045);
      context.beginPath();
      context.arc(cx - r * 0.35, cy, r * 0.62, 0, Math.PI * 2);
      context.stroke();
      context.beginPath();
      context.moveTo(cx + r * 0.15, cy);
      context.lineTo(cx + r * 1.25, cy);
      context.moveTo(cx + r * 0.85, cy);
      context.lineTo(cx + r * 0.85, cy + r * 0.55);
      context.moveTo(cx + r * 1.25, cy);
      context.lineTo(cx + r * 1.25, cy + r * 0.4);
      context.stroke();
      context.restore();
    }
  }

  function drawExit(state, geometry, time) {
    const maze = state.maze;
    const { cell, ox, oy } = geometry;
    const p = cellPoint(maze.cols, maze.exit);
    const cx = ox + (p.x + 0.5) * cell;
    const cy = oy + (p.y + 0.5) * cell;
    const pulse = (Math.sin(time * 3.2) + 1) / 2;
    const base = cell * 0.34;

    context.save();
    const glow = context.createRadialGradient(cx, cy, cell * 0.1, cx, cy, cell * 1.35);
    glow.addColorStop(0, 'rgba(166, 255, 61, 0.55)');
    glow.addColorStop(0.45, 'rgba(166, 255, 61, 0.18)');
    glow.addColorStop(1, 'rgba(166, 255, 61, 0)');
    context.fillStyle = glow;
    context.beginPath();
    context.arc(cx, cy, cell * 1.35, 0, Math.PI * 2);
    context.fill();

    context.strokeStyle = NEON.lime;
    context.lineWidth = Math.max(2, cell * 0.055);
    for (let i = 0; i < 3; i += 1) {
      const phase = ((time * 0.55 + i / 3) % 1);
      context.globalAlpha = (1 - phase) * 0.75;
      context.beginPath();
      context.arc(cx, cy, base + phase * cell * 0.62, 0, Math.PI * 2);
      context.stroke();
    }
    context.globalAlpha = 1;
    context.fillStyle = 'rgba(166, 255, 61, 0.9)';
    context.beginPath();
    context.arc(cx, cy, base * (0.55 + pulse * 0.08), 0, Math.PI * 2);
    context.fill();
    context.fillStyle = NEON.ink;
    context.beginPath();
    context.arc(cx, cy, base * 0.3, 0, Math.PI * 2);
    context.fill();
    starPath(context, cx, cy, base * 0.22, base * 0.09, 4);
    context.fillStyle = NEON.white;
    context.fill();
    context.restore();

    const labelY = cy - cell * 0.52;
    context.font = font(Math.max(9, Math.round(cell * 0.24)), FONTS.body, '800');
    const width = context.measureText('EXIT').width + 12;
    roundRect(context, cx - width / 2, labelY - cell * 0.2, width, Math.max(14, cell * 0.3), 4);
    context.fillStyle = 'rgba(8, 3, 20, 0.78)';
    context.fill();
    context.strokeStyle = 'rgba(166, 255, 61, 0.7)';
    context.lineWidth = 1;
    context.stroke();
    text('EXIT', cx, labelY + Math.max(3, cell * 0.03), Math.max(9, Math.round(cell * 0.24)), NEON.lime, 'center', FONTS.body, '800');
  }

  function drawTrail(state, geometry) {
    const { cell, ox, oy } = geometry;
    context.save();
    for (const dot of state.trail) {
      const alpha = Math.max(0, Math.min(1, dot.life));
      const r = cell * 0.16 * (0.4 + alpha * 0.6);
      context.globalAlpha = alpha * 0.35;
      context.fillStyle = NEON.cyan;
      context.beginPath();
      context.arc(ox + dot.x * cell + cell / 2, oy + dot.y * cell + cell / 2, r * 2.1, 0, Math.PI * 2);
      context.fill();
    }
    context.restore();
  }

  function drawPlayer(state, geometry, time) {
    const { cell, ox, oy } = geometry;
    const maze = state.maze;
    const cx = ox + state.px * cell + cell / 2;
    const cy = oy + state.py * cell + cell / 2;
    const degree = degreeOf(maze.open, state.cell);
    const dim = degree <= 1 ? 0.72 : 1;
    const bob = Math.sin(time * 5) * cell * 0.02;
    const r = cell * 0.22;

    context.save();
    const glow = context.createRadialGradient(cx, cy, r * 0.2, cx, cy, r * 4.2);
    glow.addColorStop(0, `rgba(141, 246, 255, ${0.55 * dim})`);
    glow.addColorStop(0.35, `rgba(0, 229, 255, ${0.22 * dim})`);
    glow.addColorStop(1, 'rgba(0, 229, 255, 0)');
    context.fillStyle = glow;
    context.beginPath();
    context.arc(cx, cy, r * 4.2, 0, Math.PI * 2);
    context.fill();

    context.strokeStyle = `rgba(0, 229, 255, ${0.7 * dim})`;
    context.lineWidth = Math.max(1.4, cell * 0.035);
    context.beginPath();
    context.arc(cx, cy, r * 1.45 + Math.sin(time * 4) * 1.5, 0, Math.PI * 2);
    context.stroke();

    const orb = context.createRadialGradient(cx - r * 0.25, cy - r * 0.3 + bob, r * 0.1, cx, cy + bob, r);
    orb.addColorStop(0, '#ffffff');
    orb.addColorStop(0.4, NEON.cyanSoft);
    orb.addColorStop(1, NEON.cyan);
    context.fillStyle = orb;
    context.beginPath();
    context.arc(cx, cy + bob, r, 0, Math.PI * 2);
    context.fill();

    context.globalAlpha = 0.9;
    context.fillStyle = NEON.white;
    context.beginPath();
    context.arc(cx - r * 0.3, cy - r * 0.35 + bob, r * 0.22, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function drawBumpFlash(state, geometry) {
    if (state.flash <= 0) return;
    const { cell, ox, oy } = geometry;
    const p = cellPoint(state.maze.cols, state.cell);
    const cx = ox + (p.x + 0.5) * cell;
    const cy = oy + (p.y + 0.5) * cell;
    context.save();
    context.globalAlpha = state.flash * 0.34;
    context.strokeStyle = '#ff5a5a';
    context.lineWidth = 3;
    context.beginPath();
    context.arc(cx, cy, cell * (0.5 - state.flash * 0.18), 0, Math.PI * 2);
    context.stroke();
    context.restore();
  }

  function drawPortalFlash(state, geometry) {
    if (state.portalFlash <= 0) return;
    const { cell, ox, oy } = geometry;
    const p = cellPoint(state.maze.cols, state.portalCell === -1 ? state.cell : state.portalCell);
    const cx = ox + (p.x + 0.5) * cell;
    const cy = oy + (p.y + 0.5) * cell;
    context.save();
    context.globalAlpha = state.portalFlash * 0.5;
    context.strokeStyle = NEON.magenta;
    context.lineWidth = 3;
    context.beginPath();
    context.arc(cx, cy, cell * (1.2 - state.portalFlash * 0.7), 0, Math.PI * 2);
    context.stroke();
    context.restore();
  }

  function drawHud(state, run, screen, time, options) {
    const { x, y, w, h } = LAYOUT.hud;
    const palette = levelPalette(state.def.id - 1);
    context.save();
    roundRect(context, x, y, w, h, 18);
    context.fillStyle = NEON.panel;
    context.fill();
    context.strokeStyle = 'rgba(255, 46, 136, 0.35)';
    context.lineWidth = 1.5;
    context.stroke();
    roundRect(context, x + 8, y + 8, w - 16, h - 16, 12);
    context.strokeStyle = 'rgba(0, 229, 255, 0.10)';
    context.lineWidth = 1;
    context.stroke();
    context.restore();

    const left = x + 24;
    const right = x + w - 24;
    const center = x + w / 2;

    const grad = context.createLinearGradient(left, 0, left + 240, 0);
    grad.addColorStop(0, NEON.pink);
    grad.addColorStop(0.5, NEON.magenta);
    grad.addColorStop(1, NEON.cyan);
    context.save();
    context.font = font(35, FONTS.display, '900');
    context.textAlign = 'left';
    context.fillStyle = grad;
    context.fillText('NEON', left, y + 66);
    context.fillText('CIRCUIT', left, y + 100);
    context.globalAlpha = 0.5;
    context.fillStyle = NEON.pink;
    context.fillText('CIRCUIT', left + 1.5, y + 100);
    context.restore();
    text('SYNTHWAVE MAZE RUNNER', left, y + 120, 9.5, NEON.muted, 'left', FONTS.body, '700');

    context.strokeStyle = 'rgba(255, 46, 136, 0.28)';
    context.lineWidth = 1;
    context.beginPath();
    context.moveTo(left, y + 136);
    context.lineTo(right, y + 136);
    context.stroke();

    const def = state.def;
    roundRect(context, left, y + 150, 96, 24, 5);
    context.fillStyle = 'rgba(255, 46, 136, 0.18)';
    context.fill();
    text(`SECTOR ${String(def.id).padStart(2, '0')}`, left + 10, y + 167, 11.5, NEON.pinkSoft, 'left', FONTS.mono, '700');
    text(`${def.cols} x ${def.rows}`, right, y + 167, 11, NEON.muted, 'right', FONTS.mono, '600');
    const lines = wrapText(def.tagline, 38, 2);
    lines.forEach((line, index) => {
      text(line, left, y + 194 + index * 15, 11, NEON.muted, 'left', FONTS.body, '500');
    });

    text('TIME', left, y + 234, 10, NEON.cyan, 'left', FONTS.body, '800');
    text(formatTime(state.elapsed), left, y + 278, 40, NEON.white, 'left', FONTS.mono, '700');

    const scoreX = center + 26;
    text('STEPS', left, y + 308, 10, NEON.pinkSoft, 'left', FONTS.body, '800');
    text(String(state.steps).padStart(4, '0'), left, y + 336, 23, NEON.white, 'left', FONTS.mono, '700');
    text('SCORE', scoreX, y + 308, 10, NEON.gold, 'left', FONTS.body, '800');
    text(formatScore(state.score), scoreX, y + 336, 23, NEON.white, 'left', FONTS.mono, '700');

    const energyRatio = Math.max(0, Math.min(1, state.energy / ENERGY.max));
    const barX = left;
    const barW = w - 48;
    const barY = y + 356;
    text('ENERGY', left, barY - 6, 9.5, NEON.cyan, 'left', FONTS.body, '800');
    text(`${Math.round(state.energy)}%`, right, barY - 6, 10, energyRatio < 0.3 ? '#ff8a8a' : NEON.muted, 'right', FONTS.mono, '600');
    roundRect(context, barX, barY, barW, 12, 6);
    context.fillStyle = 'rgba(255, 255, 255, 0.10)';
    context.fill();
    const energyGrad = context.createLinearGradient(barX, 0, barX + barW, 0);
    energyGrad.addColorStop(0, energyRatio < 0.3 ? '#ff4d6d' : NEON.cyan);
    energyGrad.addColorStop(0.6, energyRatio < 0.3 ? '#ff7a5c' : NEON.lime);
    energyGrad.addColorStop(1, energyRatio < 0.3 ? '#ffb199' : '#e8ff9a');
    if (energyRatio > 0) {
      roundRect(context, barX, barY, Math.max(6, barW * energyRatio), 12, 6);
      context.fillStyle = energyGrad;
      context.fill();
    }
    context.globalAlpha = 0.35;
    context.strokeStyle = energyRatio < 0.3 ? '#ff4d6d' : NEON.cyanSoft;
    context.lineWidth = 1;
    roundRect(context, barX, barY, barW, 12, 6);
    context.stroke();
    context.globalAlpha = 1;

    text('MAP', left, y + 400, 10, NEON.cyan, 'left', FONTS.body, '800');
    const visitedCount = countVisited(state);
    text(`${Math.round((visitedCount / state.maze.total) * 100)}%`, right, y + 400, 10, NEON.muted, 'right', FONTS.mono, '600');
    drawMinimap(state, { x: left, y: y + 412, w: barW, h: 196 }, palette, time);

    text('TOOLS', left, y + 632, 9.5, NEON.muted, 'left', FONTS.body, '800');
    drawTools(state, left, y + 644, barW, palette);

    const message = options.message ?? '';
    if (message !== '') {
      text(message, center, y + 686, 10.5, NEON.muted, 'center', FONTS.body, '600');
    }

    if (screen === SCREEN.PLAY || screen === SCREEN.PAUSED) {
      drawHudButton('pause', options);
      drawHudButton('mute', options);
    }
  }

  function drawHudButton(id, options) {
    for (const button of buttonsFor(options.screen)) {
      if (button.id !== id) continue;
      const active = id === 'mute' ? options.muted : false;
      context.save();
      roundRect(context, button.x, button.y, button.w, button.h, 8);
      context.fillStyle = active ? 'rgba(0, 229, 255, 0.22)' : 'rgba(12, 4, 26, 0.72)';
      context.fill();
      context.strokeStyle = active ? NEON.cyan : 'rgba(255, 46, 136, 0.5)';
      context.lineWidth = 1;
      context.stroke();
      if (id === 'pause') {
        context.fillStyle = NEON.pinkSoft;
        context.fillRect(button.x + 14, button.y + 11, 5, 18);
        context.fillRect(button.x + 25, button.y + 11, 5, 18);
      } else {
        text(active ? 'ON' : 'OFF', button.x + button.w / 2, button.y + 25, 11, active ? NEON.cyan : NEON.muted, 'center', FONTS.mono, '700');
        context.strokeStyle = active ? NEON.cyan : NEON.pinkSoft;
        context.lineWidth = 2;
        context.beginPath();
        context.moveTo(button.x + 10, button.y + 28);
        context.lineTo(button.x + 10, button.y + 20);
        context.moveTo(button.x + 14, button.y + 30);
        context.lineTo(button.x + 14, button.y + 18);
        context.stroke();
      }
      context.restore();
    }
  }

  function countVisited(state) {
    let count = 0;
    for (let i = 0; i < state.visited.length; i += 1) if (state.visited[i] === 1) count += 1;
    return count;
  }

  function wrapText(value, maxChars, maxLines) {
    const words = value.split(' ');
    const lines = [];
    let current = '';
    for (const word of words) {
      if ((current + ' ' + word).trim().length > maxChars) {
        if (current !== '') lines.push(current);
        current = word;
      } else {
        current = (current + ' ' + word).trim();
      }
      if (lines.length === maxLines) break;
    }
    if (current !== '' && lines.length < maxLines) lines.push(current);
    return lines;
  }

  function drawMinimap(state, rect, palette, time) {
    const maze = state.maze;
    const cell = Math.min(rect.w / maze.cols, rect.h / maze.rows);
    const ox = rect.x + (rect.w - cell * maze.cols) / 2;
    const oy = rect.y + (rect.h - cell * maze.rows) / 2;
    context.save();
    context.fillStyle = 'rgba(6, 2, 16, 0.85)';
    roundRect(context, rect.x, rect.y, rect.w, rect.h, 6);
    context.fill();
    context.strokeStyle = 'rgba(0, 229, 255, 0.18)';
    context.lineWidth = 1;
    roundRect(context, rect.x, rect.y, rect.w, rect.h, 6);
    context.stroke();

    for (let row = 0; row < maze.rows; row += 1) {
      for (let col = 0; col < maze.cols; col += 1) {
        const index = row * maze.cols + col;
        const visited = state.visited[index] === 1;
        const x = ox + col * cell;
        const y = oy + row * cell;
        if (visited) {
          context.fillStyle = 'rgba(0, 229, 255, 0.30)';
          context.fillRect(x + 0.5, y + 0.5, cell - 1, cell - 1);
        } else {
          context.strokeStyle = 'rgba(185, 164, 221, 0.10)';
          context.lineWidth = 0.5;
          context.strokeRect(x + 0.5, y + 0.5, cell - 1, cell - 1);
        }
      }
    }

    context.strokeStyle = 'rgba(255, 46, 136, 0.22)';
    context.lineWidth = 0.8;
    for (let row = 0; row < maze.rows; row += 1) {
      for (let col = 0; col < maze.cols; col += 1) {
        const index = row * maze.cols + col;
        const x = ox + col * cell;
        const y = oy + row * cell;
        if (state.visited[index] === 0) continue;
        if ((maze.open[index] & 1) === 0) {
          context.beginPath();
          context.moveTo(x, y);
          context.lineTo(x + cell, y);
          context.stroke();
        }
        if ((maze.open[index] & 8) === 0) {
          context.beginPath();
          context.moveTo(x, y);
          context.lineTo(x, y + cell);
          context.stroke();
        }
      }
    }
    context.strokeStyle = 'rgba(255, 46, 136, 0.30)';
    context.beginPath();
    context.moveTo(ox, oy);
    context.lineTo(ox + cell * maze.cols, oy);
    context.moveTo(ox, oy);
    context.lineTo(ox, oy + cell * maze.rows);
    context.stroke();

    for (const key of state.keys) {
      if (key.taken) continue;
      const p = cellPoint(maze.cols, key.cell);
      context.fillStyle = NEON.gold;
      context.fillRect(ox + p.x * cell + cell * 0.28, oy + p.y * cell + cell * 0.28, cell * 0.44, cell * 0.44);
    }
    for (const door of state.doors) {
      if (door.open) continue;
      const p = cellPoint(maze.cols, door.b);
      context.strokeStyle = NEON.gold;
      context.lineWidth = 1;
      context.strokeRect(ox + p.x * cell + cell * 0.18, oy + p.y * cell + cell * 0.18, cell * 0.64, cell * 0.64);
    }
    for (const item of state.pickups) {
      if (item.taken) continue;
      const p = cellPoint(maze.cols, item.cell);
      context.fillStyle = 'rgba(0, 229, 255, 0.8)';
      context.beginPath();
      context.arc(ox + (p.x + 0.5) * cell, oy + (p.y + 0.5) * cell, Math.max(1, cell * 0.18), 0, Math.PI * 2);
      context.fill();
    }

    const exitPoint = cellPoint(maze.cols, maze.exit);
    const pulse = (Math.sin(time * 3) + 1) / 2;
    context.fillStyle = NEON.lime;
    context.beginPath();
    context.arc(ox + (exitPoint.x + 0.5) * cell, oy + (exitPoint.y + 0.5) * cell, Math.max(1.6, cell * 0.26 + pulse), 0, Math.PI * 2);
    context.fill();

    const playerPoint = { x: state.px, y: state.py };
    context.fillStyle = NEON.cyanSoft;
    context.beginPath();
    context.arc(ox + (playerPoint.x + 0.5) * cell, oy + (playerPoint.y + 0.5) * cell, Math.max(1.8, cell * 0.3), 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = NEON.white;
    context.lineWidth = 1;
    context.stroke();
    context.restore();
  }

  function drawTools(state, x, y, width, palette) {
    context.save();
    text('DASH', x, y + 12, 8.5, NEON.muted, 'left', FONTS.body, '700');
    for (let i = 0; i < DASH.maxCharges; i += 1) {
      const cx = x + 40 + i * 20;
      const filled = i < state.dashCharges;
      context.strokeStyle = filled ? palette.accent : 'rgba(185, 164, 221, 0.28)';
      context.fillStyle = filled ? palette.accent : 'transparent';
      context.lineWidth = 1.5;
      context.beginPath();
      context.moveTo(cx - 5, y + 3);
      context.lineTo(cx + 3, y + 8);
      context.lineTo(cx - 5, y + 13);
      context.stroke();
      if (filled) {
        context.globalAlpha = 0.25;
        context.beginPath();
        context.moveTo(cx - 5, y + 3);
        context.lineTo(cx + 3, y + 8);
        context.lineTo(cx - 5, y + 13);
        context.closePath();
        context.fill();
        context.globalAlpha = 1;
      }
    }
    const keyX = x + width - 128;
    text('KEYS', keyX, y + 12, 8.5, NEON.muted, 'left', FONTS.body, '700');
    const totalKeys = state.maze.keys.length;
    for (let i = 0; i < Math.max(2, totalKeys); i += 1) {
      const cx = keyX + 38 + i * 18;
      const held = i < state.keysHeld;
      context.strokeStyle = held ? NEON.gold : 'rgba(185, 164, 221, 0.25)';
      context.lineWidth = 1.6;
      context.beginPath();
      context.arc(cx, y + 8, 3.4, 0, Math.PI * 2);
      context.moveTo(cx + 3.4, y + 8);
      context.lineTo(cx + 8.5, y + 8);
      context.moveTo(cx + 7, y + 8);
      context.lineTo(cx + 7, y + 11.5);
      context.stroke();
    }
    context.restore();
  }

  function drawBottomStrip(options) {
    context.save();
    context.globalAlpha = 0.9;
    text('WASD / ARROWS  MOVE', 24, 690, 11, NEON.muted, 'left', FONTS.mono, '600');
    text('SHIFT / SPACE  DASH', 232, 690, 11, NEON.muted, 'left', FONTS.mono, '600');
    text('P  PAUSE', 406, 690, 11, NEON.muted, 'left', FONTS.mono, '600');
    text('R  RESTART', 504, 690, 11, NEON.muted, 'left', FONTS.mono, '600');
    text('M  MUTE', 616, 690, 11, NEON.muted, 'left', FONTS.mono, '600');
    text('CLICK A CELL TO MOVE', 720, 690, 11, NEON.muted, 'left', FONTS.mono, '600');
    context.globalAlpha = 0.55;
    text('BEST', 24, 708, 9, NEON.muted, 'left', FONTS.body, '700');
    text(formatScore(options.best ?? 0), 60, 708, 9, NEON.cyanSoft, 'left', FONTS.mono, '600');
    const progress = options.totalStars ?? 0;
    text(`STARS ${progress} / 15`, 880, 708, 9, NEON.gold, 'right', FONTS.mono, '600');
    context.restore();
  }

  function drawHeader(state, screen) {
    context.save();
    const palette = levelPalette(state.def.id - 1);
    context.globalAlpha = 0.92;
    text('NEON', 24, 48, 13, NEON.pinkSoft, 'left', FONTS.display, '900');
    text('CIRCUIT', 24, 66, 13, NEON.cyanSoft, 'left', FONTS.display, '900');
    context.globalAlpha = 1;
    text(state.def.name, 118, 60, 15, NEON.white, 'left', FONTS.mono, '700');
    text('EXIT IS LIT LIME  ·  MAP FILLS AS YOU GO', 118, 82, 9.5, NEON.muted, 'left', FONTS.body, '600');
    const levelIndex = state.def.id - 1;
    for (let i = 0; i < LEVELS.length; i += 1) {
      const cx = 812 + i * 18;
      const reached = i <= levelIndex;
      context.strokeStyle = reached ? palette.wall : 'rgba(185, 164, 221, 0.28)';
      context.fillStyle = reached ? palette.wall : 'transparent';
      context.lineWidth = 1.4;
      context.beginPath();
      context.arc(cx, 44, 4, 0, Math.PI * 2);
      if (reached) context.fill();
      else context.stroke();
    }
    if (screen === SCREEN.TITLE) {
      context.globalAlpha = 0.55;
      text('PRESS ENTER', 900, 72, 9, NEON.muted, 'right', FONTS.mono, '600');
    }
    context.restore();
  }

  function drawCard(x, y, w, h, accent) {
    context.save();
    roundRect(context, x, y, w, h, 16);
    context.fillStyle = 'rgba(12, 4, 30, 0.94)';
    context.fill();
    context.strokeStyle = accent;
    context.lineWidth = 2;
    context.globalAlpha = 0.8;
    context.stroke();
    context.globalAlpha = 0.25;
    roundRect(context, x + 6, y + 6, w - 12, h - 12, 12);
    context.lineWidth = 1;
    context.stroke();
    context.restore();
  }

  function drawButton(button, options, accent) {
    const primary = button.id === 'start' || button.id === 'next' || button.id === 'again' || button.id === 'retry' || button.id === 'resume';
    const hovered = options.hoverId === button.id;
    context.save();
    roundRect(context, button.x, button.y, button.w, button.h, 9);
    if (primary) {
      const grad = context.createLinearGradient(button.x, button.y, button.x + button.w, button.y + button.h);
      grad.addColorStop(0, '#ff2e88');
      grad.addColorStop(1, '#b44dff');
      context.fillStyle = grad;
      context.fill();
      context.globalAlpha = hovered ? 0.55 : 0.3;
      context.strokeStyle = NEON.white;
      context.lineWidth = 1.5;
      context.stroke();
      context.globalAlpha = 1;
      text(button.label, button.x + button.w / 2, button.y + button.h / 2 + 5, 15, NEON.white, 'center', FONTS.display, '900');
    } else {
      context.fillStyle = hovered ? 'rgba(0, 229, 255, 0.16)' : 'rgba(255, 255, 255, 0.05)';
      context.fill();
      context.strokeStyle = accent;
      context.globalAlpha = hovered ? 0.9 : 0.5;
      context.lineWidth = 1.2;
      context.stroke();
      context.globalAlpha = 1;
      const isChip = button.id.startsWith('level-');
      text(button.label, button.x + button.w / 2, button.y + button.h / 2 + (isChip ? 7 : 5), isChip ? 18 : 12, hovered ? NEON.white : NEON.cyanSoft, 'center', isChip ? FONTS.display : FONTS.body, isChip ? '900' : '700');
    }
    context.restore();
  }

  function drawTitleCard(state, options) {
    const palette = levelPalette(0);
    const x = 268;
    const y = 132;
    const w = 640;
    const h = 444;
    drawCard(x, y, w, h, NEON.pink);
    context.save();
    const grad = context.createLinearGradient(x + 60, 0, x + w - 60, 0);
    grad.addColorStop(0, NEON.pink);
    grad.addColorStop(0.55, NEON.magenta);
    grad.addColorStop(1, NEON.cyan);
    context.font = font(58, FONTS.display, '900');
    context.textAlign = 'center';
    context.fillStyle = grad;
    context.fillText('NEON CIRCUIT', x + w / 2, y + 84);
    context.globalAlpha = 0.45;
    context.fillText('NEON CIRCUIT', x + w / 2 + 2, y + 86);
    context.restore();
    text('A synthwave maze runner · five sectors · one lit exit', x + w / 2, y + 112, 12, NEON.muted, 'center', FONTS.body, '600');

    text('ENTER  or  click START', x + w / 2, y + 158, 15, NEON.lime, 'center', FONTS.mono, '700');
    text('Pick a sector, then run the maze before the clock and your energy do.', x + w / 2, y + 182, 10.5, NEON.muted, 'center', FONTS.body, '500');

    text('SECTOR SELECT', x + 88, y + 220, 9.5, NEON.muted, 'left', FONTS.body, '800');
    text('WASD / ARROWS  move   ·   SHIFT  dash   ·   P  pause   ·   R  restart   ·   M  mute', x + w / 2, y + 244, 9.5, NEON.muted, 'center', FONTS.body, '600');
    text('The whole maze is visible. Walls glow, the exit is lime, the map fills as you visit.', x + w / 2, y + 264, 9.5, NEON.muted, 'center', FONTS.body, '600');

    for (const button of buttonsFor(SCREEN.TITLE)) {
      if (button.id.startsWith('level-')) {
        const index = Number(button.id.slice(6)) - 1;
        const chosen = index === options.titleLevel;
        if (chosen) {
          context.save();
          roundRect(context, button.x - 3, button.y - 3, button.w + 6, button.h + 6, 11);
          context.strokeStyle = NEON.lime;
          context.lineWidth = 1.5;
          context.globalAlpha = 0.9;
          context.stroke();
          context.restore();
        }
        drawButton(button, { ...options, hoverId: chosen ? button.id : options.hoverId }, palette.wall);
        text(`S${index + 1}`, button.x + button.w / 2, button.y + button.h + 12, 7.5, chosen ? NEON.lime : NEON.muted, 'center', FONTS.mono, '600');
      } else {
        drawButton(button, options, palette.accent);
      }
    }
    context.save();
    context.globalAlpha = 0.6;
    text(`BEST SCORE  ${formatScore(options.best ?? 0)}`, x + w / 2, y + h - 22, 10, NEON.gold, 'center', FONTS.mono, '700');
    context.restore();
  }

  function drawStarsEarned(cx, cy, count, radius) {
    for (let i = 0; i < 3; i += 1) {
      const x = cx + (i - 1) * radius * 2.5;
      if (i < count) {
        starPath(context, x, cy, radius, radius * 0.45, 5);
        context.fillStyle = NEON.gold;
        context.fill();
        context.strokeStyle = '#fff3b0';
        context.lineWidth = 1;
        context.stroke();
      } else {
        starPath(context, x, cy, radius, radius * 0.45, 5);
        context.fillStyle = 'rgba(255, 255, 255, 0.06)';
        context.fill();
        context.strokeStyle = 'rgba(255, 211, 77, 0.35)';
        context.lineWidth = 1;
        context.stroke();
      }
    }
  }

  function drawCompleteCard(state, options) {
    const record = state.levelRecord;
    if (record === null) return;
    const x = 300;
    const y = 150;
    const w = 576;
    const h = 430;
    drawCard(x, y, w, h, NEON.lime);
    text('LEVEL COMPLETE', x + w / 2, y + 62, 36, NEON.lime, 'center', FONTS.display, '900');
    text(`${record.name}  ·  ${LEVELS[record.level - 1]?.tagline ?? ''}`, x + w / 2, y + 86, 10, NEON.muted, 'center', FONTS.body, '500');
    const stats = [
      { label: 'TIME', value: formatTime(record.time) },
      { label: 'STEPS', value: String(record.steps) },
      { label: 'SCORE', value: formatScore(record.score) },
    ];
    stats.forEach((stat, index) => {
      const sx = x + 104 + index * 184;
      text(stat.label, sx, y + 128, 9.5, NEON.cyan, 'center', FONTS.body, '800');
      text(stat.value, sx, y + 166, 26, NEON.white, 'center', FONTS.mono, '700');
    });
    drawStarsEarned(x + w / 2, y + 220, record.stars, 16);
    text(`par ${formatTime(record.par)}  ·  efficiency ${record.efficiency.toFixed(2)}x`, x + w / 2, y + 264, 10, NEON.muted, 'center', FONTS.mono, '600');
    const bonus = Math.round(record.score + Math.max(0, record.par - record.time) * 6 + Math.max(0, 2 - record.efficiency) * 120);
    text(`TIME + EFFICIENCY BONUS  ${formatScore(bonus)}`, x + w / 2, y + 292, 10.5, NEON.gold, 'center', FONTS.mono, '700');
    for (const button of buttonsFor(SCREEN.COMPLETE)) drawButton(button, options, NEON.lime);
    const last = options.isLast;
    if (last) {
      text('FINAL SECTOR CLEARED — THE WIN SCREEN IS NEXT', x + w / 2, y + h - 18, 9, NEON.lime, 'center', FONTS.body, '700');
    }
  }

  function drawPauseCard(options) {
    const x = 400;
    const y = 200;
    const w = 376;
    const h = 332;
    drawCard(x, y, w, h, NEON.cyan);
    text('PAUSED', x + w / 2, y + 64, 34, NEON.cyan, 'center', FONTS.display, '900');
    text('The circuit holds its breath.', x + w / 2, y + 92, 11, NEON.muted, 'center', FONTS.body, '500');
    text('P or ESC to resume', x + w / 2, y + 124, 10.5, NEON.muted, 'center', FONTS.mono, '600');
    for (const button of buttonsFor(SCREEN.PAUSED)) drawButton(button, options, NEON.cyan);
  }

  function drawDeadCard(state, options) {
    const x = 356;
    const y = 190;
    const w = 464;
    const h = 320;
    drawCard(x, y, w, h, '#ff5a6e');
    text('ENERGY EMPTY', x + w / 2, y + 66, 32, '#ff7a8c', 'center', FONTS.display, '900');
    text('The circuit cut you off. Every step costs; pickups give it back.', x + w / 2, y + 96, 10, NEON.muted, 'center', FONTS.body, '500');
    text(`SECTOR ${String(state.def.id).padStart(2, '0')}  ·  ${state.steps} steps`, x + w / 2, y + 138, 13, NEON.white, 'center', FONTS.mono, '600');
    text('Retry restarts this sector with the same maze.', x + w / 2, y + 166, 10, NEON.muted, 'center', FONTS.body, '500');
    for (const button of buttonsFor(SCREEN.DEAD)) drawButton(button, options, '#ff8a9a');
  }

  function drawWinCard(run, options) {
    const x = 292;
    const y = 152;
    const w = 584;
    const h = 440;
    drawCard(x, y, w, h, NEON.gold);
    context.save();
    const grad = context.createLinearGradient(x + 60, 0, x + w - 60, 0);
    grad.addColorStop(0, NEON.gold);
    grad.addColorStop(0.5, NEON.pinkSoft);
    grad.addColorStop(1, NEON.cyan);
    context.font = font(44, FONTS.display, '900');
    context.textAlign = 'center';
    context.fillStyle = grad;
    context.fillText('YOU WIN', x + w / 2, y + 70);
    context.restore();
    text('ALL FIVE SECTORS CLEARED', x + w / 2, y + 96, 11, NEON.muted, 'center', FONTS.mono, '700');
    const stats = [
      { label: 'TOTAL TIME', value: formatTime(run.totalTime) },
      { label: 'TOTAL STEPS', value: String(run.totalSteps) },
      { label: 'TOTAL SCORE', value: formatScore(run.totalScore) },
    ];
    stats.forEach((stat, index) => {
      const sx = x + 104 + index * 188;
      text(stat.label, sx, y + 142, 9, NEON.cyan, 'center', FONTS.body, '800');
      text(stat.value, sx, y + 180, 24, NEON.white, 'center', FONTS.mono, '700');
    });
    drawStarsEarned(x + w / 2, y + 232, Math.round((run.totalStars / 15) * 3), 16);
    text(`stars collected  ${run.totalStars} / 15`, x + w / 2, y + 274, 11, NEON.gold, 'center', FONTS.mono, '700');
    text('Play again reruns the circuit from sector one.', x + w / 2, y + 300, 10, NEON.muted, 'center', FONTS.body, '500');
    for (const button of buttonsFor(SCREEN.WON)) drawButton(button, options, NEON.gold);
  }

  function drawOverlay(state, run, screen, options) {
    if (screen === SCREEN.PLAY) return;
    context.save();
    context.fillStyle = 'rgba(6, 2, 16, 0.55)';
    context.fillRect(0, 0, 1280, 720);
    context.restore();
    if (screen === SCREEN.TITLE) drawTitleCard(state, options);
    else if (screen === SCREEN.PAUSED) drawPauseCard(options);
    else if (screen === SCREEN.COMPLETE) drawCompleteCard(state, options);
    else if (screen === SCREEN.DEAD) drawDeadCard(state, options);
    else if (screen === SCREEN.WON) drawWinCard(run, options);
  }

  function draw(run, screen, time, options = {}) {
    const state = run.state;
    const geometry = geometryOf(state.maze);
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = '#07020f';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);

    // Subtle screen shake on bump
    let shakeX = 0, shakeY = 0;
    if (state.flash > 0) {
      const intensity = state.flash * 3;
      shakeX = (Math.random() - 0.5) * intensity;
      shakeY = (Math.random() - 0.5) * intensity;
      context.translate(shakeX, shakeY);
    }

    drawBackground(time);
    drawHeader(state, screen);
    drawMazeFrame(state);
    drawMaze(state, geometry, time);
    drawTrail(state, geometry);
    drawPortalFlash(state, geometry);
    drawPlayer(state, geometry, time);
    drawBumpFlash(state, geometry);
    if (options.particles !== undefined) options.particles.draw(context, geometry.cell, geometry.ox, geometry.oy);
    drawHud(state, run, screen, time, { ...options, screen });
    drawBottomStrip(options);
    drawOverlay(state, run, screen, { ...options, screen });

    if (shakeX !== 0 || shakeY !== 0) context.translate(-shakeX, -shakeY);

    context.save();
    const vignette = context.createRadialGradient(640, 360, 380, 640, 360, 820);
    vignette.addColorStop(0, 'rgba(0,0,0,0)');
    vignette.addColorStop(1, 'rgba(0,0,0,0.45)');
    context.fillStyle = vignette;
    context.fillRect(0, 0, 1280, 720);
    context.restore();
  }

  resize();
  window.addEventListener('resize', resize);

  return { draw, resize, geometryOf, view };
}
