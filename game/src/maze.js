import { shuffled, createRandom } from './random.js';

export const DIRS = [
  { dx: 0, dy: -1, bit: 1, name: 'north' },
  { dx: 1, dy: 0, bit: 2, name: 'east' },
  { dx: 0, dy: 1, bit: 4, name: 'south' },
  { dx: -1, dy: 0, bit: 8, name: 'west' },
];

export function cellIndex(cols, x, y) {
  return y * cols + x;
}

export function cellPoint(cols, index) {
  return { x: index % cols, y: Math.floor(index / cols) };
}

export function neighborOf(cols, rows, cell, dir) {
  const p = cellPoint(cols, cell);
  const x = p.x + DIRS[dir].dx;
  const y = p.y + DIRS[dir].dy;
  if (x < 0 || y < 0 || x >= cols || y >= rows) return -1;
  return y * cols + x;
}

export function edgeKey(a, b) {
  return a < b ? a * 4096 + b : b * 4096 + a;
}

export function openSides(open, cell) {
  return open[cell];
}

export function isOpen(open, cols, rows, cell, dir) {
  return (open[cell] & (1 << dir)) !== 0 && neighborOf(cols, rows, cell, dir) !== -1;
}

export function degreeOf(open, cell) {
  let d = 0;
  for (let i = 0; i < 4; i += 1) if (open[cell] & (1 << i)) d += 1;
  return d;
}

function carveMaze(cols, rows, random, startCell) {
  const total = cols * rows;
  const open = new Uint8Array(total);
  const seen = new Uint8Array(total);
  const stack = [startCell];
  seen[startCell] = 1;
  while (stack.length > 0) {
    const cell = stack[stack.length - 1];
    const options = [];
    for (let dir = 0; dir < 4; dir += 1) {
      const next = neighborOf(cols, rows, cell, dir);
      if (next !== -1 && seen[next] === 0) options.push(dir);
    }
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const dir = options[Math.floor(random() * options.length)];
    const next = neighborOf(cols, rows, cell, dir);
    open[cell] |= 1 << dir;
    open[next] |= 1 << ((dir + 2) % 4);
    seen[next] = 1;
    stack.push(next);
  }
  return open;
}

function bfsTreePath(cols, rows, open, from, to, blockedEdges) {
  const total = cols * rows;
  const prev = new Int32Array(total).fill(-1);
  const prevDir = new Int8Array(total).fill(-1);
  const seen = new Uint8Array(total);
  const queue = [from];
  seen[from] = 1;
  for (let head = 0; head < queue.length; head += 1) {
    const cell = queue[head];
    if (cell === to) break;
    for (let dir = 0; dir < 4; dir += 1) {
      if ((open[cell] & (1 << dir)) === 0) continue;
      const next = neighborOf(cols, rows, cell, dir);
      if (next === -1 || seen[next] !== 0) continue;
      if (blockedEdges !== undefined && blockedEdges.has(edgeKey(cell, next))) continue;
      seen[next] = 1;
      prev[next] = cell;
      prevDir[next] = dir;
      queue.push(next);
    }
  }
  if (seen[to] === 0) return null;
  const path = [to];
  const dirs = [];
  let cell = to;
  while (cell !== from) {
    const back = prev[cell];
    if (back === -1) return null;
    dirs.push(prevDir[cell]);
    path.push(back);
    cell = back;
  }
  path.reverse();
  dirs.reverse();
  return { path, dirs };
}

function floodRegions(cols, rows, open, blockedEdges, seeds) {
  const total = cols * rows;
  const region = new Int32Array(total).fill(-1);
  let nextRegion = 0;
  const pending = [];
  for (const seed of seeds) {
    if (region[seed] !== -1) continue;
    const id = nextRegion;
    nextRegion += 1;
    region[seed] = id;
    pending.length = 0;
    pending.push(seed);
    for (let head = 0; head < pending.length; head += 1) {
      const cell = pending[head];
      for (let dir = 0; dir < 4; dir += 1) {
        if ((open[cell] & (1 << dir)) === 0) continue;
        const next = neighborOf(cols, rows, cell, dir);
        if (next === -1 || region[next] !== -1) continue;
        if (blockedEdges.has(edgeKey(cell, next))) continue;
        region[next] = id;
        pending.push(next);
      }
    }
  }
  return { region, count: nextRegion };
}

function distanceField(cols, rows, open, seeds, blockedEdges) {
  const total = cols * rows;
  const dist = new Int32Array(total).fill(-1);
  const queue = [];
  for (const seed of seeds) {
    if (dist[seed] !== -1) continue;
    dist[seed] = 0;
    queue.push(seed);
  }
  for (let head = 0; head < queue.length; head += 1) {
    const cell = queue[head];
    for (let dir = 0; dir < 4; dir += 1) {
      if ((open[cell] & (1 << dir)) === 0) continue;
      const next = neighborOf(cols, rows, cell, dir);
      if (next === -1 || dist[next] !== -1) continue;
      if (blockedEdges.has(edgeKey(cell, next))) continue;
      dist[next] = dist[cell] + 1;
      queue.push(next);
    }
  }
  return dist;
}

function braidWalls(cols, rows, open, region, random, chance) {
  const added = [];
  const total = cols * rows;
  for (let cell = 0; cell < total; cell += 1) {
    for (let dir = 0; dir < 4; dir += 1) {
      if (dir === 0 || dir === 3) continue;
      if ((open[cell] & (1 << dir)) !== 0) continue;
      const next = neighborOf(cols, rows, cell, dir);
      if (next === -1) continue;
      if (region[cell] === -1 || region[next] === -1 || region[cell] !== region[next]) continue;
      if (random() > chance) continue;
      open[cell] |= 1 << dir;
      open[next] |= 1 << ((dir + 2) % 4);
      added.push({ a: cell, b: next });
    }
  }
  return added;
}

/**
 * Place a key in a dead end of `pool` that sits close to `near` (the door it unlocks). A key hidden
 * at a dead end off the main line is what makes the hunt a decision; keeping it near its door keeps
 * the run a forward journey instead of a cross-map backtrack that burns the whole energy bar.
 */
function placeKeyNear(cols, rows, open, random, pool, near, blockedEdges) {
  if (pool.length === 0) return -1;
  const dist = distanceField(cols, rows, open, [near], blockedEdges);
  const deadEnds = pool.filter((cell) => degreeOf(open, cell) === 1 && dist[cell] >= 0);
  const source = deadEnds.length > 0 ? deadEnds : pool.filter((cell) => dist[cell] >= 0);
  if (source.length === 0) return -1;
  const scored = source.map((cell) => {
    const quiet = degreeOf(open, cell) === 1 ? 60 : 0;
    const detour = Math.abs(dist[cell] - 9) * 12;
    return { cell, score: quiet - detour + random() * 14 };
  });
  scored.sort((a, b) => b.score - a.score);
  return scored[0].cell;
}

/**
 * Pick the corridor cells that become locked doors, in the order a runner meets them from the
 * start. Each door sits on the tree's solution path; the first is chosen so that roughly a third
 * of the maze lies on the start side of it, and each later door lies further along the path so its
 * key sits in the stretch the previous door opened. That keeps the key hunt a forward run instead
 * of a backtrack, and hides a real share of the map behind every lock.
 */
function chooseDoorEdges(cols, rows, open, path, count) {
  const doorEdges = [];
  const blocked = new Set();
  const total = cols * rows;
  const allCells = Array.from({ length: total }, (_, i) => i);
  const targets = count === 1 ? [0.44] : count === 2 ? [0.34, 0.62] : [];
  let prevAt = 1;
  for (let door = 0; door < count; door += 1) {
    const wanted = targets[door] ?? 0.5;
    let best = null;
    for (let at = prevAt + 2; at <= path.length - 2; at += 1) {
      const a = path[at - 1];
      const b = path[at];
      const key = edgeKey(a, b);
      if (blocked.has(key)) continue;
      blocked.add(key);
      const { region, count: regions } = floodRegions(cols, rows, open, blocked, allCells);
      blocked.delete(key);
      if (regions < 2) continue;
      const startSide = new Int32Array(regions).fill(0);
      for (let cell = 0; cell < total; cell += 1) startSide[region[cell]] += 1;
      const fraction = startSide[region[path[0]]] / total;
      const score = Math.abs(fraction - wanted);
      if (best === null || score < best.score) best = { at, a, b, key, score, fraction };
    }
    if (best === null) break;
    doorEdges.push(best);
    blocked.add(best.key);
    prevAt = best.at;
  }
  return doorEdges;
}

/**
 * BFS that respects travel rules: doors (need keys), gates (one-way), pads (teleport on arrival).
 * Returns a Uint8Array of reachable cells given `keysHeld` and a set of open doors.
 */
function bfsReachable(maze, keysHeld, openDoors) {
  const total = maze.cols * maze.rows;
  const seen = new Uint8Array(total);
  const queue = [maze.start];
  seen[maze.start] = 1;
  for (let head = 0; head < queue.length; head += 1) {
    const cell = queue[head];
    for (let dir = 0; dir < 4; dir += 1) {
      const step = travel(maze, cell, dir, keysHeld);
      if (!step.ok) continue;
      const next = step.next;
      const landing = maze.pads.has(next) ? maze.pads.get(next) : next;
      if (seen[landing] !== 0) continue;
      // Check if the edge crossed is a door that must be open
      const key = edgeKey(cell, step.next);
      const door = maze.doors.get(key);
      if (door !== undefined && !door.open && !openDoors.has(key)) continue;
      if (seen[landing] !== 0) continue;
      seen[landing] = 1;
      queue.push(landing);
    }
  }
  return seen;
}

/**
 * Validates the maze is completable: stage-by-stage reachability using the actual
 * travel rules (gates, pads, doors, keys). Returns true if the maze is valid.
 */
function validateMaze(maze) {
  const keyCells = maze.keys.map((k) => k.cell);
  const doorList = maze.doorList;
  
  // Stage 0: with 0 keys, must reach key0
  let openDoors = new Set();
  let seen = bfsReachable(maze, 0, openDoors);
  if (keyCells.length > 0 && !seen[keyCells[0]]) return false;
  
  // For each door i, with keys 0..i-1 collected, must reach door i's approach (door.a)
  // and key i+1 (if exists). Then unlock door i.
  let keysHeld = 0;
  for (let i = 0; i < maze.doorList.length; i += 1) {
    const door = maze.doorList[i];
    const seen = bfsReachable(maze, keysHeld, new Set()); // no doors open yet
    if (!seen[door.a]) return false; // must reach door's approach side
    
    if (i + 1 < maze.keys.length) {
      // Must be able to reach the next key with current keys
      if (!seen[keyCells[i + 1]]) return false;
    }
    
    // Unlock this door (consume a key)
    keysHeld += 1;
  }
  
  // With all keys, must reach exit
  const allDoorsOpen = new Set(maze.doorList.map(d => d.key));
  const finalSeen = bfsReachable(maze, keysHeld, allDoorsOpen);
  if (!finalSeen[maze.exit]) return false;
  
  // All pickups should be reachable with all doors open (player can explore everything)
  for (const pickup of maze.pickups) {
    if (!finalSeen[pickup.cell]) return false;
  }
  
  return true;
}

function buildLevel(def, random) {
  const cols = def.cols;
  const rows = def.rows;
  const total = cols * rows;
  const start = cellIndex(cols, 0, rows - 1);
  const exit = cellIndex(cols, cols - 1, 0);
  const open = carveMaze(cols, rows, random, start);
  const treePath = bfsTreePath(cols, rows, open, start, exit, undefined);
  const path = treePath.path;

  const wantedDoors = Math.min(def.doors ?? 0, Math.max(0, Math.floor((path.length - 5) / 4)));
  const doorEdges = chooseDoorEdges(cols, rows, open, path, wantedDoors);
  const doors = new Map();
  const doorList = [];
  for (const edge of doorEdges) {
    if (doors.has(edge.key)) continue;
    const door = { a: edge.a, b: edge.b, key: edge.key, open: false, id: doorList.length };
    doors.set(edge.key, door);
    doorList.push(door);
  }

  const doorEdgeKeys = new Set(doors.keys());
  const seeds = [start, ...doorList.map((door) => door.b), exit];
  const { region } = floodRegions(cols, rows, open, doorEdgeKeys, [start, ...doorList.map(d => d.b), exit]);
  const startRegion = region[start];
  const startSide = [];
  for (let cell = 0; cell < total; cell += 1) if (region[cell] === startRegion) startSide.push(cell);

  const routeCells = [start];
  for (let i = 1; i < path.length; i += 1) {
    routeCells.push(path[i]);
    if (doorEdgeKeys.has(edgeKey(path[i - 1], path[i]))) break;
  }

  const addedEdges = braidWalls(cols, rows, open, region, random, def.gates > 0 ? 0.09 : 0.055);

  const occupied = new Set([start, exit]);
  const keysWanted = Math.min(def.keys ?? 0, doorList.length);
  const keyCells = [];
  for (let index = 0; index < keysWanted; index += 1) {
    const door = doorList[index];
    const anchor = door !== undefined ? door.a : start;
    // The stage a key may hide in: whatever the start can reach with the doors already passed for
    // this key (doors 0..index-1 open, later doors still shut). Placing it there guarantees the
    // runner can pick it up before it needs to unlock door index.
    const stageBlocked = new Set();
    for (let later = index; later < doorList.length; later += 1) stageBlocked.add(doorList[later].key);
    const reach = distanceField(cols, rows, open, [start], stageBlocked);
    const candidates = [];
    for (let cell = 0; cell < total; cell += 1) {
      if (reach[cell] < 0) continue;
      if (occupied.has(cell)) continue;
      if (cell === door?.a || cell === door?.b) continue;
      candidates.push(cell);
    }
    const chosen = placeKeyNear(cols, rows, open, random, candidates, anchor, doorEdgeKeys);
    if (chosen !== -1) {
      keyCells.push(chosen);
      occupied.add(chosen);
    }
  }
  const keys = keyCells.map((cell) => ({ cell, taken: false }));
  for (const cell of keyCells) occupied.add(cell);

  const gates = new Map();
  const gateEdges = shuffled(random, addedEdges).slice(0, Math.max(0, def.gates ?? 0));
  for (const edge of gateEdges) {
    if (gates.has(edgeKey(edge.a, edge.b))) continue;
    const from = random() < 0.5 ? edge.a : edge.b;
    gates.set(edgeKey(edge.a, edge.b), { a: edge.a, b: edge.b, from });
  }

  const pads = new Map();
  const padPairs = Math.floor((def.pads ?? 0) / 2);
  if (padPairs > 0) {
    const pool = shuffled(
      random,
      startSide.filter((cell) => !occupied.has(cell)),
    );
    for (let pair = 0; pair < padPairs && pool.length >= 2; pair += 1) {
      const a = pool.pop();
      const b = pool.pop();
      if (a === undefined || b === undefined) break;
      pads.set(a, b);
      pads.set(b, a);
      occupied.add(a);
      occupied.add(b);
    }
  }

  const pickups = [];
  const pickupPool = shuffled(random, Array.from({ length: total }, (_, i) => i)).filter(
    (cell) => !occupied.has(cell),
  );
  const pickupCount = Math.min(def.pickups ?? 0, pickupPool.length);
  for (let i = 0; i < pickupCount; i += 1) pickups.push({ cell: pickupPool[i], taken: false });

  const parSeconds = 14 + path.length * 0.9 + doorList.length * 10 + Math.floor((def.pads ?? 0) / 2) * 2;

  return {
    cols,
    rows,
    total,
    seed: def.seed ?? 0,
    open,
    start,
    exit,
    path,
    routeCells,
    doors,
    doorList,
    gates,
    pads,
    keys,
    pickups,
    region,
    startRegion,
    parSeconds,
    def,
  };
}

export function generateLevel(def, seedRandom) {
  const MAX_ATTEMPTS = 20;
  
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
    // Derive a new random seed for each attempt
    const attemptRandom = createRandom((seedRandom() + attempt * 0x9e3779b9) >>> 0);
    const maze = buildLevel(def, attemptRandom);
    
    if (validateMaze(maze)) {
      return maze;
    }
  }
  
  // Fallback: build without gates and pads (always valid)
  const fallbackRandom = createRandom((seedRandom() + MAX_ATTEMPTS * 0x9e3779b9) >>> 0);
  const fallbackDef = { ...def, gates: 0, pads: 0 };
  return buildLevel(fallbackDef, fallbackRandom);
}

export function travel(maze, from, dir, keysHeld) {
  const cell = from;
  const next = neighborOf(maze.cols, maze.rows, cell, dir);
  if (next === -1) return { ok: false, reason: 'wall' };
  if ((maze.open[cell] & (1 << dir)) === 0) return { ok: false, reason: 'wall' };
  const key = edgeKey(cell, next);
  const gate = maze.gates.get(key);
  if (gate !== undefined && gate.from !== cell) return { ok: false, reason: 'gate', gate };
  const door = maze.doors.get(key);
  if (door !== undefined && !door.open && keysHeld <= 0) return { ok: false, reason: 'locked', door };
  return { ok: true, next, door: door !== undefined && !door.open ? door : null, gate };
}

export function findRoute(maze, from, to, keysHeld) {
  if (from === to) return [];
  const total = maze.cols * maze.rows;
  const prev = new Int32Array(total).fill(-1);
  const prevDir = new Int8Array(total).fill(-1);
  const seen = new Uint8Array(total);
  const queue = [from];
  seen[from] = 1;
  let found = false;
  for (let head = 0; head < queue.length && !found; head += 1) {
    const cell = queue[head];
    for (let dir = 0; dir < 4; dir += 1) {
      const step = travel(maze, cell, dir, keysHeld);
      if (!step.ok) continue;
      const next = step.next;
      if (seen[next] !== 0) continue;
      // A teleport pad carries the walker on arrival: the route's next cell is its twin.
      const landing = maze.pads.has(next) ? maze.pads.get(next) : next;
      if (seen[landing] !== 0) {
        seen[next] = 1;
        continue;
      }
      seen[next] = 1;
      prev[landing] = cell;
      prevDir[landing] = dir;
      seen[landing] = 1;
      if (landing === to) {
        found = true;
        break;
      }
      queue.push(landing);
    }
  }
  if (!found) return null;
  const dirs = [];
  let cell = to;
  while (cell !== from) {
    const dir = prevDir[cell];
    if (dir < 0) return null;
    dirs.push(dir);
    cell = prev[cell];
  }
  dirs.reverse();
  return dirs;
}

export function nearestWhere(maze, from, keysHeld, predicate) {
  const total = maze.cols * maze.rows;
  const prev = new Int32Array(total).fill(-1);
  const prevDir = new Int8Array(total).fill(-1);
  const seen = new Uint8Array(total);
  const queue = [from];
  seen[from] = 1;
  for (let head = 0; head < queue.length; head += 1) {
    const cell = queue[head];
    if (cell !== from && predicate(cell)) {
      const dirs = [];
      let at = cell;
      while (at !== from) {
        const dir = prevDir[at];
        if (dir < 0) return null;
        dirs.push(dir);
        at = prev[at];
      }
      dirs.reverse();
      return { cell, dirs };
    }
    for (let dir = 0; dir < 4; dir += 1) {
      const step = travel(maze, cell, dir, keysHeld);
      if (!step.ok) continue;
      const next = step.next;
      const landing = maze.pads.has(next) ? maze.pads.get(next) : next;
      if (seen[landing] !== 0) continue;
      seen[next] = 1;
      prev[landing] = cell;
      prevDir[landing] = dir;
      seen[landing] = 1;
      queue.push(landing);
    }
  }
  return null;
}