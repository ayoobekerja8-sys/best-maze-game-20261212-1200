import { DASH, ENERGY, LEVELS, MOVE, SCORE } from './config.js';
import { createRandom } from './random.js';
import { DIRS, cellPoint, generateLevel, travel } from './maze.js';

export const EVENT = {
  BUMP: 'bump',
  KEY: 'key',
  ENERGY: 'energy',
  DOOR: 'door',
  DASH: 'dash',
  PORTAL: 'portal',
  COMPLETE: 'complete',
  DEAD: 'dead',
  STEP: 'step',
};

export const PHASE = {
  READY: 'ready',
  RUNNING: 'running',
  PAUSED: 'paused',
  COMPLETE: 'complete',
  DEAD: 'dead',
};

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function easeOut(t) {
  return 1 - (1 - t) * (1 - t);
}

function pointOf(maze, cell) {
  return cellPoint(maze.cols, cell);
}

function emit(list, type, payload) {
  list.push({ type, ...payload });
}

export function levelSeed(run, index) {
  return (run.seed + index * 7919 + 101) >>> 0;
}

export function createRun(seed, levelIndex = 0) {
  const run = {
    seed: seed >>> 0,
    levelIndex,
    levels: [],
    totalTime: 0,
    totalSteps: 0,
    totalScore: 0,
    totalStars: 0,
  };
  beginLevel(run, levelIndex);
  return run;
}

export function beginLevel(run, index) {
  run.levelIndex = index;
  const def = { ...LEVELS[index], seed: levelSeed(run, index) };
  const maze = generateLevel(def, createRandom(def.seed));
  const startPoint = pointOf(maze, maze.start);
  const state = {
    maze,
    def,
    phase: PHASE.READY,
    cell: maze.start,
    px: startPoint.x,
    py: startPoint.y,
    fromCell: maze.start,
    toCell: maze.start,
    moving: false,
    tween: 0,
    tweenDur: MOVE.normal,
    facing: 1,
    lastMoveDir: 1,
    dashRemaining: 0,
    dashCharges: DASH.startCharges,
    dashCooldown: 0,
    bumpCooldown: 0,
    lastBumpDir: -1,
    keysHeld: 0,
    energy: ENERGY.max,
    score: 0,
    decay: 0,
    steps: 0,
    elapsed: 0,
    visited: new Uint8Array(maze.total),
    trail: [],
    trailTimer: 0,
    pickups: maze.pickups.map((p) => ({ ...p })),
    keys: maze.keys.map((k) => ({ ...k })),
    doors: maze.doorList.map((d) => ({ ...d })),
    flash: 0,
    portalFlash: 0,
    portalCell: -1,
    levelRecord: null,
    lastBump: null,
    doorFlash: 0,
  };
  state.visited[maze.start] = 1;
  state.trail.push({ x: startPoint.x, y: startPoint.y, life: 1 });
  run.state = state;
  return state;
}

export function startLevel(state) {
  if (state.phase === PHASE.READY) state.phase = PHASE.RUNNING;
}

export function pauseLevel(state) {
  if (state.phase === PHASE.RUNNING) {
    state.phase = PHASE.PAUSED;
    return true;
  }
  if (state.phase === PHASE.PAUSED) {
    state.phase = PHASE.RUNNING;
    return true;
  }
  return false;
}

function levelRecord(state, stars) {
  const maze = state.maze;
  const efficiency = state.steps / Math.max(1, maze.path.length - 1);
  return {
    level: state.def.id,
    name: state.def.name,
    time: state.elapsed,
    steps: state.steps,
    score: Math.max(0, Math.round(state.score)),
    stars,
    par: maze.parSeconds,
    efficiency,
  };
}

export function computeStars(state) {
  const maze = state.maze;
  const route = Math.max(1, maze.path.length - 1);
  const efficiency = state.steps / route;
  const timeRatio = state.elapsed / maze.parSeconds;
  const stepRatio = state.steps / (route * 1.9);
  const energyLeft = state.energy / 100;
  const combined = 0.5 * Math.max(timeRatio, stepRatio) * 0.6 + 0.4 * (1 - energyLeft) + 0.35;
  if (combined <= 1.0) return 3;
  if (combined <= 1.55) return 2;
  return 1;
}

function afterArrival(state, events) {
  const maze = state.maze;
  if (state.phase !== PHASE.RUNNING) return;

  const pickup = state.pickups.find((item) => !item.taken && item.cell === state.cell);
  if (pickup !== undefined) {
    pickup.taken = true;
    state.energy = Math.min(ENERGY.max, state.energy + ENERGY.pickup);
    state.score += SCORE.energy;
    emit(events, EVENT.ENERGY, { cell: state.cell });
  }

  const key = state.keys.find((item) => !item.taken && item.cell === state.cell);
  if (key !== undefined) {
    key.taken = true;
    state.keysHeld += 1;
    state.score += SCORE.key;
    emit(events, EVENT.KEY, { cell: state.cell });
  }

  if (maze.pads.has(state.cell)) {
    const destination = maze.pads.get(state.cell);
    state.cell = destination;
    state.fromCell = destination;
    state.toCell = destination;
    const p = pointOf(maze, destination);
    state.px = p.x;
    state.py = p.y;
    state.portalFlash = 1;
    state.portalCell = destination;
    if (state.visited[destination] === 0) {
      state.visited[destination] = 1;
      state.score += SCORE.explore;
    }
    state.trail.push({ x: p.x, y: p.y, life: 1 });
    emit(events, EVENT.PORTAL, { cell: destination });
    state.dashRemaining = 0;
  }

  if (state.energy <= 0) {
    state.phase = PHASE.DEAD;
    state.levelRecord = levelRecord(state, 0);
    emit(events, EVENT.DEAD, { cell: state.cell });
    return;
  }
  if (state.cell === maze.exit) {
    state.visited.fill(1);
    state.phase = PHASE.COMPLETE;
    state.levelRecord = levelRecord(state, computeStars(state));
    emit(events, EVENT.COMPLETE, { cell: state.cell, stars: state.levelRecord.stars });
  }
}

export function movePlayer(state, dir, events, dash = false) {
  if (state.moving || state.phase !== PHASE.RUNNING) return false;
  const maze = state.maze;
  const step = travel(maze, state.cell, dir, state.keysHeld);
  if (!step.ok) {
    if (state.bumpCooldown <= 0) {
      state.bumpCooldown = 0.22;
      state.lastBumpDir = dir;
      state.lastBump = { cell: state.cell, dir, reason: step.reason };
      state.flash = 1;
      state.energy = Math.max(0, state.energy - (step.reason === 'locked' ? 4 : ENERGY.bump));
      state.score = Math.max(0, state.score + SCORE.bump);
      state.dashRemaining = 0;
      emit(events, EVENT.BUMP, { cell: state.cell, dir, reason: step.reason });
    }
    return false;
  }
  if (step.door !== null) {
    step.door.open = true;
    const door = state.doors.find((d) => d.key === step.door.key);
    if (door !== undefined) door.open = true;
    state.keysHeld = Math.max(0, state.keysHeld - 1);
    state.score += SCORE.door;
    state.doorFlash = 1;
    emit(events, EVENT.DOOR, { cell: step.next });
  }
  state.fromCell = state.cell;
  state.toCell = step.next;
  state.moving = true;
  state.tween = 0;
  state.tweenDur = dash ? MOVE.dash : MOVE.normal;
  state.lastMoveDir = dir;
  if (DIRS[dir].dx !== 0) state.facing = DIRS[dir].dx;
  return true;
}

export function requestDash(state, events) {
  if (state.phase !== PHASE.RUNNING || state.moving || state.dashCharges <= 0 || state.dashCooldown > 0) return false;
  state.dashCharges -= 1;
  state.dashCooldown = 0.35;
  state.dashRemaining = DASH.cells;
  if (state.def.energy) state.energy = Math.max(0, state.energy - DASH.cost);
  emit(events, EVENT.DASH, { cell: state.cell });
  return true;
}

export function update(state, dt, intent) {
  const events = [];
  if (state.phase !== PHASE.RUNNING) return events;
  state.elapsed += dt;
  state.decay += dt * SCORE.decay;
  if (state.decay >= 1) {
    const whole = Math.floor(state.decay);
    state.decay -= whole;
    state.score = Math.max(0, state.score - whole);
  }
  if (state.bumpCooldown > 0) state.bumpCooldown = Math.max(0, state.bumpCooldown - dt);
  if (state.dashCooldown > 0) state.dashCooldown = Math.max(0, state.dashCooldown - dt);
  if (state.flash > 0) state.flash = Math.max(0, state.flash - dt * 2.4);
  if (state.portalFlash > 0) state.portalFlash = Math.max(0, state.portalFlash - dt * 1.6);
  if (state.doorFlash > 0) state.doorFlash = Math.max(0, state.doorFlash - dt * 2);

  state.trailTimer += dt;
  if (state.trailTimer > 0.045) {
    state.trailTimer = 0;
    for (const dot of state.trail) dot.life -= 0.09;
    while (state.trail.length > 0 && state.trail[0].life <= 0) state.trail.shift();
    const head = state.trail[state.trail.length - 1];
    if (head === undefined || Math.hypot(head.x - state.px, head.y - state.py) > 0.12) {
      state.trail.push({ x: state.px, y: state.py, life: 1 });
      if (state.trail.length > 60) state.trail.shift();
    }
  }

  if (state.moving) {
    state.tween += dt / state.tweenDur;
    if (state.tween >= 1) {
      const arrived = state.toCell;
      const from = state.fromCell;
      state.moving = false;
      state.tween = 0;
      state.cell = arrived;
      const p = pointOf(state.maze, arrived);
      state.px = p.x;
      state.py = p.y;
      if (arrived !== from) {
        state.steps += 1;
        const revisit = state.visited[arrived] === 1;
        const stepCost = state.def.energyStep ?? ENERGY.step;
        const revisitCost = state.def.energyRevisit ?? ENERGY.revisit;
        const drain = revisit ? revisitCost : stepCost;
        state.energy = Math.max(0, state.energy - drain);
        if (!revisit) {
          state.visited[arrived] = 1;
          state.score += SCORE.explore;
        }
        emit(events, EVENT.STEP, { cell: arrived });
      }
      afterArrival(state, events);
      if (state.phase === PHASE.RUNNING && state.dashRemaining > 0) {
        state.dashRemaining -= 1;
        if (!movePlayer(state, state.lastMoveDir, events, true)) state.dashRemaining = 0;
      }
      return events;
    }
    const a = pointOf(state.maze, state.fromCell);
    const b = pointOf(state.maze, state.toCell);
    const t = easeOut(state.tween);
    state.px = lerp(a.x, b.x, t);
    state.py = lerp(a.y, b.y, t);
    return events;
  }

  if (intent.dash) requestDash(state, events);
  if (state.phase !== PHASE.RUNNING) return events;
  if (intent.dir >= 0) movePlayer(state, intent.dir, events, false);
  return events;
}

export function finishLevel(run) {
  const state = run.state;
  if (state.phase !== PHASE.COMPLETE) return null;
  const record = state.levelRecord;
  run.levels[state.def.id - 1] = record;
  run.totalTime += record.time;
  run.totalSteps += record.steps;
  run.totalScore += record.score;
  run.totalStars += record.stars;
  return record;
}

export function isLastLevel(run) {
  return run.levelIndex >= LEVELS.length - 1;
}
