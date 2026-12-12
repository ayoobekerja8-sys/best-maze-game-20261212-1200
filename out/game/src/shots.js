import { LEVELS } from './config.js';
import { createParticles } from './particles.js';
import { cellPoint, findRoute, nearestWhere, travel } from './maze.js';
import { PHASE, beginLevel, createRun, finishLevel, movePlayer, startLevel, update } from './world.js';
import { SCREEN, levelPalette } from './render.js';

const FRAME = 1 / 60;

function createSim(run) {
  const sim = {
    run,
    events: [],
    tick(dt = FRAME) {
      update(sim.run.state, dt, { dir: -1, dash: false });
    },
    settle(frames = 2) {
      for (let i = 0; i < frames; i += 1) sim.tick();
    },
    state() {
      return sim.run.state;
    },
    walkDir(dir) {
      const state = sim.run.state;
      if (state.phase !== PHASE.RUNNING || state.moving) return false;
      return movePlayer(state, dir, sim.events, false);
    },
    walkTo(target, maxTicks = 12000, settleFrames = 2) {
      const state = sim.run.state;
      let ticks = 0;
      while (state.phase === PHASE.RUNNING && state.cell !== target && ticks < maxTicks) {
        ticks += 1;
        if (state.moving) {
          sim.tick();
          continue;
        }
        const route = findRoute(state.maze, state.cell, target, state.keysHeld);
        if (route === null || route.length === 0) return false;
        movePlayer(state, route[0], sim.events, false);
        sim.tick();
        sim.settle(settleFrames);
      }
      return state.cell === target;
    },
    wanderToNearestUnvisited(maxTicks = 20000) {
      const state = sim.run.state;
      let ticks = 0;
      while (state.phase === PHASE.RUNNING && ticks < maxTicks) {
        ticks += 1;
        if (state.moving) {
          sim.tick();
          continue;
        }
        const found = nearestWhere(
          state.maze,
          state.cell,
          state.keysHeld,
          (cell) =>
            state.visited[cell] === 0 &&
            cell !== state.maze.exit &&
            state.maze.region[cell] === state.maze.startRegion,
        );
        if (found === null || found.dirs.length === 0) return false;
        movePlayer(state, found.dirs[0], sim.events, false);
        sim.tick();
        sim.settle(2);
        if (state.phase !== PHASE.RUNNING) return false;
        if (state.visited[found.cell] === 1) return true;
      }
      return false;
    },
    nearestPickup() {
      const state = sim.run.state;
      return nearestWhere(state.maze, state.cell, state.keysHeld, (cell) =>
        state.pickups.some((item) => !item.taken && item.cell === cell),
      );
    },
  };
  return sim;
}

function visitedShare(state) {
  let count = 0;
  for (let i = 0; i < state.visited.length; i += 1) if (state.visited[i] === 1) count += 1;
  return count / state.maze.total;
}

/**
 * The cells the player can reach without stepping onto the exit: a breadth-first order from the
 * start, walking only through open corridors (a locked door and a one-way gate stop the tour, as
 * they stop a player who has not found the key). The staged map fills along this order.
 */
function exploreOrder(maze) {
  const total = maze.cols * maze.rows;
  const seen = new Uint8Array(total);
  const dist = new Int32Array(total).fill(-1);
  const queue = [maze.start];
  seen[maze.start] = 1;
  dist[maze.start] = 0;
  for (let head = 0; head < queue.length; head += 1) {
    const cell = queue[head];
    for (let dir = 0; dir < 4; dir += 1) {
      const step = travel(maze, cell, dir, 0);
      if (!step.ok) continue;
      const next = step.next;
      if (next === maze.exit || seen[next] !== 0) continue;
      seen[next] = 1;
      dist[next] = dist[cell] + 1;
      queue.push(next);
    }
  }
  const order = [];
  for (let cell = 0; cell < total; cell += 1) if (dist[cell] >= 0) order.push(cell);
  order.sort((a, b) => dist[a] - dist[b] || a - b);
  return { order, reachable: queue.length, dist };
}

function exploreTo(sim, targetShare) {
  const state = sim.state();
  const { order } = exploreOrder(state.maze);
  let index = 0;
  while (index < order.length) {
    if (visitedShare(state) >= targetShare) break;
    if (state.phase !== PHASE.RUNNING) break;
    const cell = order[index];
    index += 1;
    if (state.visited[cell] === 1) continue;
    if (state.energy < 46) {
      ensureEnergy(sim, 74);
      if (state.energy < 40) break;
    }
    if (!sim.walkTo(cell, 4000, 3)) break;
  }
  return visitedShare(state);
}

function ensureEnergy(sim, floor) {
  const state = sim.state();
  let guard = 0;
  while (state.energy < floor && guard < 6) {
    guard += 1;
    const found = sim.nearestPickup();
    if (found === null) break;
    if (!sim.walkTo(found.cell)) break;
  }
}

function clearLevel(sim) {
  const state = sim.state();
  let guard = 0;
  while (state.phase === PHASE.RUNNING && guard < 40) {
    guard += 1;
    if (state.energy < 45) ensureEnergy(sim, 70);
    const key = state.keys.find((item) => !item.taken);
    if (key !== undefined && sim.walkTo(key.cell)) continue;
    const door = state.doors.find((item) => !item.open);
    if (door !== undefined && state.keysHeld > 0 && sim.walkTo(door.b)) continue;
    break;
  }
  if (state.phase !== PHASE.RUNNING) return state.phase === PHASE.COMPLETE;
  if (state.energy < 35) ensureEnergy(sim, 65);
  sim.walkTo(state.maze.exit);
  return state.phase === PHASE.COMPLETE;
}

function stageStart(seed) {
  const run = createRun(seed, 0);
  const sim = createSim(run);
  const state = run.state;
  startLevel(state);
  const route = findRoute(state.maze, state.cell, state.maze.exit, 0) ?? [];
  const steps = Math.min(5, Math.max(1, route.length - 1));
  for (let i = 0; i < steps; i += 1) {
    if (state.moving) {
      sim.tick();
      i -= 1;
      continue;
    }
    movePlayer(state, route[i], sim.events, false);
    sim.settle(9);
  }
  sim.settle(40);
  state.elapsed = 3.2;
  return { run, screen: SCREEN.PLAY, message: 'Follow the lime exit. The map fills as you go.' };
}

function advance(sim, targetSeconds) {
  const state = sim.state();
  let frames = 0;
  while (state.elapsed < targetSeconds && frames < 60 * 600 && state.phase === PHASE.RUNNING) {
    sim.tick();
    frames += 1;
  }
}

function stagePlay(seed) {
  const run = createRun(seed, 2);
  const sim = createSim(run);
  const state = run.state;
  startLevel(state);

  const grown = exploreTo(sim, 0.5);

  const key = state.keys.find((item) => !item.taken);
  if (key !== undefined && state.phase === PHASE.RUNNING) sim.walkTo(key.cell, 6000, 6);

  if (state.phase === PHASE.RUNNING) {
    const route = findRoute(state.maze, state.cell, state.maze.exit, state.keysHeld) ?? [];
    const doorAt = doorEdgeIndex(state, route);
    const stop = Math.max(0, Math.min(route.length - 9, doorAt >= 0 ? doorAt - 1 : route.length - 9));
    for (let i = 0; i < stop && state.phase === PHASE.RUNNING; i += 1) {
      if (state.moving) {
        sim.tick();
        i -= 1;
        continue;
      }
      const next = findRoute(state.maze, state.cell, state.maze.exit, state.keysHeld);
      if (next === null || next.length === 0) break;
      movePlayer(state, next[0], sim.events, false);
      sim.settle(6);
    }
  }

  advance(sim, 46.4);
  return { run, screen: SCREEN.PLAY, message: 'Key in hand — the gold door is still locked.', grown };
}

function doorEdgeIndex(state, route) {
  const dirsOf = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  let cell = state.cell;
  for (let i = 0; i < route.length; i += 1) {
    const [dx, dy] = dirsOf[route[i]];
    const col = cell % state.maze.cols;
    const row = Math.floor(cell / state.maze.cols);
    const next = (row + dy) * state.maze.cols + (col + dx);
    if (state.doors.some((door) => !door.open && ((door.a === cell && door.b === next) || (door.b === cell && door.a === next)))) {
      return i;
    }
    cell = next;
  }
  return -1;
}

function stageEnd(seed) {
  const run = createRun(seed, 0);
  for (let levelIndex = 0; levelIndex < LEVELS.length; levelIndex += 1) {
    if (levelIndex > 0) {
      beginLevel(run, levelIndex);
      startLevel(run.state);
    }
    const sim = createSim(run);
    if (!clearLevel(sim)) {
      beginLevel(run, levelIndex);
      startLevel(run.state);
      clearLevel(createSim(run));
    }
    finishLevel(run);
  }
  return { run, screen: SCREEN.WON, message: 'Every sector cleared. The circuit is yours.' };
}

export function stageShot(name, seed, parts) {
  const scene = name === 'play' ? stagePlay(seed) : name === 'end' ? stageEnd(seed) : stageStart(seed);
  const particles = createParticles((seed ^ 0xabc) >>> 0);
  const state = scene.run.state;
  if (scene.screen === SCREEN.WON) {
    const geometry = parts.geometryOf(state.maze);
    const exitPoint = cellPoint(state.maze.cols, state.maze.exit);
    const cx = geometry.ox + (exitPoint.x + 0.5) * geometry.cell;
    const cy = geometry.oy + (exitPoint.y + 0.5) * geometry.cell;
    const palette = levelPalette(4);
    particles.confetti(cx, cy, [palette.wall, palette.accent, '#a6ff3d', '#ffd34d', '#f7f0ff'], 190, 0.9);
    particles.burst(cx, cy, '#a6ff3d', 80, 4.8);
    state.portalFlash = 1;
    state.portalCell = state.maze.exit;
    for (let i = 0; i < 50; i += 1) particles.update(FRAME, i * FRAME);
  }
  return { ...scene, particles };
}

export function debugSnapshot(run, screen) {
  const state = run.state;
  let visited = 0;
  for (let i = 0; i < state.visited.length; i += 1) if (state.visited[i] === 1) visited += 1;
  return {
    screen,
    level: state.def.id,
    cols: state.maze.cols,
    rows: state.maze.rows,
    seed: run.seed,
    phase: state.phase,
    cell: state.cell,
    exit: state.maze.exit,
    steps: state.steps,
    elapsed: Number(state.elapsed.toFixed(2)),
    score: Math.round(state.score),
    energy: Math.round(state.energy),
    keysHeld: state.keysHeld,
    keysTaken: state.keys.filter((k) => k.taken).length,
    doorsOpen: state.doors.filter((d) => d.open).length,
    visited,
    visitedShare: Number((visited / state.maze.total).toFixed(3)),
    totalTime: Number(run.totalTime.toFixed(2)),
    totalSteps: run.totalSteps,
    totalScore: run.totalScore,
    totalStars: run.totalStars,
    stars: state.levelRecord === null ? 0 : state.levelRecord.stars,
    pathLength: state.maze.path.length,
  };
}

export function attachShotDebug(api) {
  window.__neonCircuit = api;
}
