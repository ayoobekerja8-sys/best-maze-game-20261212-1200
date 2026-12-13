import { BEST_KEY, LEVELS } from './config.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { createRenderer, SCREEN } from './render.js';
import { createParticles } from './particles.js';
import { DIRS, cellPoint, findRoute } from './maze.js';
import {
  EVENT,
  PHASE,
  beginLevel,
  createRun,
  finishLevel,
  isLastLevel,
  movePlayer,
  pauseLevel,
  requestDash,
  startLevel,
  update,
} from './world.js';
import { attachShotDebug, debugSnapshot, stageShot } from './shots.js';
import { buttonAt, formatScore, LAYOUT, insideRect, buttonsFor } from './ui.js';

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam >>> 0 : (Math.floor(Math.random() * 4294967296) >>> 0);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be disabled; the best score then lasts this visit only.
  }
}

function announce(message) {
  if (status !== null) status.textContent = message;
}

const app = {
  run: null,
  screen: SCREEN.TITLE,
  best: readBest(),
  titleLevel: 0,
  message: '',
  hoverId: null,
  muted: false,
  particles: createParticles(seed ^ 0x5eed),
  time: 0,
  heldTimer: 0,
  heldDir: -1,
  lastMoveAt: 0,
  drag: null,
  frame: 0,
};

function newRun(levelIndex = 0) {
  app.run = createRun(seed, levelIndex);
  app.particles.clear();
  app.message = '';
  app.screen = SCREEN.PLAY;
  startLevel(app.run.state);
  announce(`Sector ${levelIndex + 1}: ${LEVELS[levelIndex].tagline}`);
}

function gotoTitle() {
  app.run = createRun(seed, app.titleLevel);
  app.run.state.phase = PHASE.READY;
  app.particles.clear();
  app.screen = SCREEN.TITLE;
  app.message = '';
  announce('Neon Circuit. Press Enter or click Start.');
}

function currentState() {
  return app.run.state;
}

function applyEvents(events, state) {
  for (const event of events) {
    switch (event.type) {
      case EVENT.BUMP:
        audio.bump();
        app.particles.burst(
          state.px + 0.5,
          state.py + 0.5,
          '#ff5a6e',
          10,
          1.1,
        );
        app.message = event.reason === 'locked' ? 'Locked — find the gold key.' : 'Wall. Turn back.';
        break;
      case EVENT.KEY:
        audio.key();
        app.particles.confetti(state.px + 0.5, state.py + 0.5, ['#ffd34d', '#fff3b0', '#ff2e88'], 26, 0.7);
        app.message = 'Key acquired — reach the gold door.';
        break;
      case EVENT.ENERGY:
        audio.pickup();
        app.particles.burst(state.px + 0.5, state.py + 0.5, '#00e5ff', 22, 2.1);
        app.message = 'Energy cell +30.';
        break;
      case EVENT.DOOR:
        audio.door();
        app.particles.burst(state.px + 0.5, state.py + 0.5, '#ffd34d', 30, 2.4);
        app.message = 'Door unlocked. The exit is open.';
        break;
      case EVENT.DASH:
        audio.dash();
        break;
      case EVENT.PORTAL:
        audio.portal();
        app.particles.burst(state.px + 0.5, state.py + 0.5, '#d86bff', 34, 2.6);
        app.message = 'Teleport pad — rerouted.';
        break;
      case EVENT.COMPLETE:
        onComplete(state);
        break;
      case EVENT.DEAD:
        onDead(state);
        break;
      default:
        break;
    }
  }
}

function onComplete(state) {
  finishLevel(app.run);
  app.screen = SCREEN.COMPLETE;
  audio.complete();
  app.particles.confetti(
    state.px + 0.5,
    state.py + 0.5,
    ['#a6ff3d', '#ff2e88', '#00e5ff', '#ffd34d', '#f7f0ff'],
    110,
    0.8,
  );
  const record = state.levelRecord;
  announce(`Level complete. ${record.steps} steps, ${formatScore(record.score)} points, ${record.stars} stars.`);
}

function onDead(state) {
  app.screen = SCREEN.DEAD;
  audio.dead();
  app.particles.burst(state.px + 0.5, state.py + 0.5, '#ff5a6e', 40, 2.2);
  announce('Energy empty. Retry the sector.');
}

function nextLevel() {
  const run = app.run;
  if (isLastLevel(run)) {
    run.state.phase = PHASE.COMPLETE;
    app.screen = SCREEN.WON;
    audio.win();
    const state = run.state;
    app.particles.confetti(
      state.px + 0.5,
      state.py + 0.5,
      ['#a6ff3d', '#ff2e88', '#00e5ff', '#ffd34d', '#f7f0ff'],
      160,
      0.95,
    );
    if (run.totalScore > app.best) {
      app.best = run.totalScore;
      saveBest(app.best);
    }
    announce(`You win. Total time ${Math.round(run.totalTime)} seconds, score ${formatScore(run.totalScore)}.`);
    return;
  }
  const next = run.levelIndex + 1;
  const carrySeed = run.seed;
  app.run = createRun(carrySeed, next);
  app.run.levels = run.levels.slice();
  app.run.totalTime = run.totalTime;
  app.run.totalSteps = run.totalSteps;
  app.run.totalScore = run.totalScore;
  app.run.totalStars = run.totalStars;
  app.particles.clear();
  app.screen = SCREEN.PLAY;
  startLevel(app.run.state);
  app.message = '';
  announce(`Sector ${next + 1}: ${LEVELS[next].tagline}`);
}

function retryLevel() {
  const level = app.run.levelIndex;
  const seedValue = app.run.seed;
  app.run = createRun(seedValue, level);
  app.particles.clear();
  app.screen = SCREEN.PLAY;
  startLevel(app.run.state);
  app.message = '';
  announce('Sector restarted.');
}

function restartRun() {
  app.run = createRun(app.run.seed, 0);
  app.particles.clear();
  app.screen = SCREEN.PLAY;
  startLevel(app.run.state);
  app.message = '';
  announce('Circuit restarted from sector one.');
}

function togglePause() {
  if (app.screen === SCREEN.PLAY) {
    const paused = pauseLevel(currentState());
    if (paused) {
      app.screen = SCREEN.PAUSED;
      announce('Paused.');
    }
  } else if (app.screen === SCREEN.PAUSED) {
    pauseLevel(currentState());
    app.screen = SCREEN.PLAY;
    announce('Playing.');
  }
}

function toggleMute() {
  app.muted = audio.toggleMute();
  audio.setMuted(app.muted);
  announce(app.muted ? 'Muted.' : 'Sound on.');
}

function clickCell(state, gridX, gridY) {
  if (app.screen !== SCREEN.PLAY) return;
  if (state.moving) return;
  const geometry = renderer.geometryOf(state.maze);
  const localX = (gridX - geometry.ox) / geometry.cell;
  const localY = (gridY - geometry.oy) / geometry.cell;
  const col = Math.floor(localX);
  const row = Math.floor(localY);
  if (col < 0 || row < 0 || col >= state.maze.cols || row >= state.maze.rows) return;
  const here = cellPoint(state.maze.cols, state.cell);
  const dx = col - here.x;
  const dy = row - here.y;
  if (Math.abs(dx) + Math.abs(dy) !== 1) return;
  const dir = DIRS.findIndex((d) => d.dx === dx && d.dy === dy);
  if (dir < 0) return;
  movePlayer(state, dir, []);
  app.heldTimer = 0;
}

function pointerInMaze(rect, x, y) {
  return insideRect(LAYOUT.maze, x, y) && !insideRect(LAYOUT.hud, x, y);
}

function handlePointerDown(x, y, state) {
  const button = buttonAt(app.screen, x, y);
  if (button !== null) {
    audio.click();
    handleButton(button.id);
    return;
  }
  if (app.screen === SCREEN.PLAY) {
    const inMaze = insideRect(LAYOUT.maze, x, y);
    if (inMaze) {
      clickCell(state, x, y);
      app.drag = { x, y, moved: false };
    }
  }
}

function handlePointerMove(x, y, state) {
  const button = buttonAt(app.screen, x, y);
  app.hoverId = button === null ? null : button.id;
  if (app.drag === null || app.screen !== SCREEN.PLAY) return;
  const dx = x - app.drag.x;
  const dy = y - app.drag.y;
  if (Math.hypot(dx, dy) < 26) return;
  app.drag = null;
  const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : dy > 0 ? 2 : 0;
  if (!state.moving) {
    movePlayer(state, dir, []);
  }
}

function handleButton(id) {
  switch (id) {
    case 'start':
      newRun(app.titleLevel);
      break;
    case 'title-mute':
    case 'mute':
    case 'pause-mute':
      toggleMute();
      break;
    case 'pause':
      togglePause();
      break;
    case 'resume':
      togglePause();
      break;
    case 'restart':
      restartRun();
      break;
    case 'next':
      nextLevel();
      break;
    case 'replay':
      retryLevel();
      break;
    case 'retry':
      retryLevel();
      break;
    case 'again':
      app.run = createRun(app.run.seed, 0);
      app.particles.clear();
      app.screen = SCREEN.PLAY;
      startLevel(app.run.state);
      announce('New circuit. Sector one.');
      break;
    case 'dead-title':
    case 'win-title':
      gotoTitle();
      break;
    default:
      if (id.startsWith('level-')) {
        const index = Number(id.slice(6)) - 1;
        if (index >= 0 && index < LEVELS.length) {
          app.titleLevel = index;
          gotoTitle();
          app.message = `Sector ${index + 1} selected.`;
        }
      }
      break;
  }
}

function runShot(name) {
  const scene = stageShot(name, seed, { geometryOf: renderer.geometryOf, levelPalette: undefined });
  app.run = scene.run;
  app.screen = scene.screen;
  app.message = scene.message;
  app.particles = scene.particles;
  app.run.state.phase = scene.screen === SCREEN.WON ? PHASE.COMPLETE : scene.run.state.phase;
  const state = app.run.state;
  const offline = {
    run: app.run,
    screen: app.screen,
    best: app.best,
    muted: app.muted,
    hoverId: null,
    titleLevel: 0,
    message: app.message,
    particles: app.particles,
    totalStars: app.run.levelIndex === 4 ? 13 : app.run.totalStars,
    isLast: isLastLevel(app.run),
  };
  let painted = 0;
  function paint() {
    renderer.draw(offline.run, offline.screen, 0.5, offline);
    painted += 1;
    if (painted < 3) requestAnimationFrame(paint);
    else {
      window.__shotReady = true;
      window.__neonShot = debugSnapshot(offline.run, offline.screen);
    }
  }
  requestAnimationFrame(paint);
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(MAX_FRAME, Math.max(0, (now - (app.lastNow ?? now)) / 1000));
  app.lastNow = now;
  app.time += dt;

  const input = app.input;
  const actions = input.takeActions();
  if (actions.mute) toggleMute();
  if (actions.pause) togglePause();

  const state = currentState();
  if (app.screen === SCREEN.PLAY) {
    if (actions.restart) retryLevel();
    if (actions.dash) {
      audio.resume();
      const events = [];
      requestDash(state, events);
      applyEvents(events, state);
    }
    const eventBucket = [];
    const intent = { dir: -1, dash: false };
    const queued = input.takeDirection();
    if (queued >= 0) {
      intent.dir = queued;
      app.heldTimer = 0;
    } else {
      const heldDir = input.heldDirection();
      app.heldDir = heldDir;
      if (heldDir >= 0) {
        app.heldTimer += dt;
        if (app.heldTimer > 0.09 || state.steps === 0) {
          intent.dir = heldDir;
          app.heldTimer = 0;
        }
      } else {
        app.heldTimer = 0;
      }
    }
    const events = update(state, dt, intent);
    for (const event of events) eventBucket.push(event);
    applyEvents(eventBucket, state);
    if (state.phase === PHASE.COMPLETE && app.screen === SCREEN.PLAY) onComplete(state);
    else if (state.phase === PHASE.DEAD && app.screen === SCREEN.PLAY) onDead(state);
  } else if (app.screen === SCREEN.PAUSED) {
    if (actions.restart) retryLevel();
  } else if (app.screen === SCREEN.TITLE) {
    if (actions.confirm) newRun(app.titleLevel);
  } else if (app.screen === SCREEN.COMPLETE) {
    if (actions.confirm) nextLevel();
    if (actions.restart) retryLevel();
  } else if (app.screen === SCREEN.DEAD) {
    if (actions.confirm) retryLevel();
  } else if (app.screen === SCREEN.WON) {
    if (actions.confirm) {
      app.run = createRun(app.run.seed, 0);
      app.particles.clear();
      app.screen = SCREEN.PLAY;
      startLevel(app.run.state);
    }
  }

  app.particles.update(dt, app.time, (particle) => {
    if (particle.y > 40) particle.life = Math.min(particle.life, 0.2);
  });

  app.frame += 1;
  renderer.draw(app.run, app.screen, app.time, {
    best: app.best,
    muted: app.muted,
    hoverId: app.hoverId,
    titleLevel: app.titleLevel,
    message: app.message,
    particles: app.particles,
    totalStars: app.run.totalStars,
    isLast: isLastLevel(app.run),
  });
}

const MAX_FRAME = 0.06;

function boot() {
  app.input = createInput(canvas);
  canvas.addEventListener('pointerdown', (event) => {
    audio.resume();
    const view = renderer.view;
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) * (canvas.width / rect.width) - view.x) / view.scale;
    const y = ((event.clientY - rect.top) * (canvas.height / rect.height) - view.y) / view.scale;
    handlePointerDown(x, y, currentState());
  });
  canvas.addEventListener('pointermove', (event) => {
    const view = renderer.view;
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) * (canvas.width / rect.width) - view.x) / view.scale;
    const y = ((event.clientY - rect.top) * (canvas.height / rect.height) - view.y) / view.scale;
    handlePointerMove(x, y, currentState());
  });
  canvas.addEventListener('pointerup', () => {
    app.drag = null;
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && app.screen === SCREEN.PLAY) togglePause();
  });

  const debugApi = {
    state: () => debugSnapshot(app.run, app.screen),
    click: (x, y) => handlePointerDown(x, y, currentState()),
    button: (id) => handleButton(id),
    screen: () => app.screen,
    seed,
    route: (to) => findRoute(currentState().maze, currentState().cell, to, currentState().keysHeld),
    step: (dir) => movePlayer(currentState(), dir, []),
    cell: () => currentState().cell,
    keys: () => currentState().keys.filter((item) => !item.taken).map((item) => item.cell),
    doors: () => currentState().doors.map((door) => ({ a: door.a, b: door.b, open: door.open })),
    exit: () => currentState().maze.exit,
    resume: () => audio.resume(),
  };
  if (shotName !== null) {
    runShot(shotName);
    attachShotDebug(debugApi);
    return;
  }

  gotoTitle();
  app.input.clearQueue();
  attachShotDebug(debugApi);
  requestAnimationFrame(frame);
}

boot();
