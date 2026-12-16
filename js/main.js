import { playBite, playBurp, playFinish, playPass, playPop, playStart, playTick, setSound, unlock } from './audio.js';
import { DEFAULT_LOOK, randomLook, sanitizeLook, sanitizeName } from './catalog.js';
import { drawBenchScene, drawPortrait, drawPodium, drawTitleCast, drawWorkshop } from './draw-scene.js';
import { mount, mountKey, sync } from './screens.js';
import { createLocalTable } from './session.js';
import { RULES } from './sim.js';

const ELF_KEY = 'clove-crumb-elf';
const SOUND_KEY = 'clove-crumb-sound';
const BEST_KEY = 'clove-crumb-best';

const params = new URLSearchParams(location.search);
const DEV = params.has('dev');

function pageRules() {
  const rules = { ...RULES };
  if (!DEV) return rules;
  const round = Number(params.get('round'));
  if (round >= 3 && round <= 90) rules.roundMs = Math.round(round * 1000);
  return rules;
}

const rules = pageRules();
const screen = document.getElementById('screen');
const stage = document.getElementById('stage');
const pops = [];
let anchors = [];
let latest = null;
let mounted = '';
let revealed = 0;
let announced = null;
let prevMode = '';
let celebrated = false;

const state = {
  mode: 'title',
  session: null,
  name: '',
  look: { ...DEFAULT_LOOK },
  sound: true,
  best: 0,
  saved: false,
};

loadStorage();
setSound(state.sound);

const handlers = {
  onMake: () => {
    state.session = null;
    state.mode = 'creator';
  },
  onSit: () => startTable(),
  onBack: () => {
    state.session = null;
    state.mode = 'title';
  },
  onName: (value) => {
    state.name = value;
  },
  onLook: (key, id) => {
    state.look = { ...state.look, [key]: id };
  },
  onRandom: () => {
    state.look = randomLook();
    return state.look;
  },
  onDone: (name) => {
    state.name = sanitizeName(name);
    state.look = sanitizeLook(state.look);
    saveElf();
    startTable();
  },
  onSkip: () => state.session?.skipLobby(),
  onResculpt: () => {
    state.session = null;
    state.mode = 'creator';
  },
  onAgain: () => startTable(),
  onEat: () => doEat(),
  onPass: () => doPass(),
  onEnd: () => state.session?.endEarly(),
  onSound: () => {
    state.sound = !state.sound;
    localStorage.setItem(SOUND_KEY, state.sound ? 'on' : 'off');
    setSound(state.sound);
    unlock();
  },
};

function startTable() {
  state.name = sanitizeName(state.name);
  state.look = sanitizeLook(state.look);
  saveElf();
  state.session = createLocalTable({ name: state.name, look: state.look }, rules);
  celebrated = false;
  revealed = 0;
}

function saveElf() {
  state.saved = true;
  localStorage.setItem(ELF_KEY, JSON.stringify({ name: state.name, look: state.look }));
}

function loadStorage() {
  try {
    const raw = JSON.parse(localStorage.getItem(ELF_KEY) || 'null');
    if (raw && typeof raw === 'object') {
      state.name = sanitizeName(raw.name);
      state.look = sanitizeLook(raw.look);
      state.saved = true;
    }
  } catch {
    /* keep the default sculpt */
  }
  state.sound = localStorage.getItem(SOUND_KEY) !== 'off';
  const best = Number(localStorage.getItem(BEST_KEY));
  state.best = Number.isFinite(best) ? best : 0;
}

function currentView(now) {
  const view = state.session
    ? state.session.tick(now)
    : { mode: state.mode, seats: null };
  view.look = state.look;
  view.name = state.name;
  view.best = state.best;
  view.sound = state.sound;
  view.hasSaved = state.saved;
  view.dev = DEV;
  view.roundMs = rules.roundMs;
  view.newBest = false;
  return view;
}

function noteResults(view) {
  if (view.mode === 'results') {
    if (!celebrated) {
      celebrated = true;
      const you = view.ranked.find((row) => row.index === view.youSeat);
      if (you && you.score > state.best) {
        state.best = you.score;
        view.best = you.score;
        view.newBest = true;
        localStorage.setItem(BEST_KEY, String(state.best));
      }
      playFinish();
      if (you) {
        const place = view.ranked.findIndex((row) => row.index === view.youSeat) + 1;
        announce(`Finished ${place} with ${you.score} points.`);
      }
    }
  } else {
    celebrated = false;
  }
}

function frame(now) {
  const view = currentView(now);
  latest = view;
  noteResults(view);
  if (view.mode === 'match' && prevMode !== 'match') playStart();
  if (view.seats && view.revealed > revealed) {
    for (let i = Math.max(revealed, 1); i < view.revealed; i += 1) {
      const seat = view.seats[i];
      if (!seat) continue;
      playPop();
      announce(`${seat.name} sits down.`);
    }
    revealed = view.revealed;
  }
  if (!view.seats) revealed = 0;

  const second = Math.ceil((view.msLeft || 0) / 1000);
  if (view.mode !== prevMode) announced = null;
  if (view.mode === 'match' && second !== announced) {
    announced = second;
    if (second <= 5 && second >= 1) playTick();
    if (second === 30 || second === 20 || second === 10 || second <= 5) {
      const you = view.seats[view.youSeat];
      announce(`${second} seconds. Score ${you.score}. Stomach ${Math.round(you.fullness)} percent.`);
    }
  }
  if (view.mode === 'lobby' && (second === 60 || second === 30 || second === 10) && second !== announced) {
    announced = second;
    announce(`Lobby. ${second} seconds until rivals sit.`);
  }
  prevMode = view.mode;

  const key = mountKey(view.mode);
  if (key !== mounted) {
    mounted = key;
    mount(screen, view, handlers);
  }
  sync(view);
  paint(now, view);
  requestAnimationFrame(frame);
}

function paint(now, view) {
  const fitted = fit(stage);
  fitted.ctx.clearRect(0, 0, fitted.w, fitted.h);
  drawWorkshop(fitted.ctx, fitted.w, fitted.h, now, fitted.dpr);
  const insets = measure(view.mode);
  if (view.mode === 'title') {
    drawTitleCast(fitted.ctx, fitted.w, fitted.h, now, insets);
  } else if (view.mode === 'creator') {
    const portrait = document.getElementById('portrait');
    if (portrait) paintPortrait(portrait, state.look, now);
  } else if (view.mode === 'results' && view.ranked) {
    drawPodium(fitted.ctx, fitted.w, fitted.h, now, view.ranked, insets);
  } else if (view.seats) {
    const drawn = drawBenchScene(fitted.ctx, fitted.w, fitted.h, view, now, insets, pops);
    anchors = drawn.anchors;
  }
  const stamp = performance.now();
  for (let i = pops.length - 1; i >= 0; i -= 1) {
    if (stamp - pops[i].born > 820) pops.splice(i, 1);
  }
}

function paintPortrait(canvas, look, now) {
  const rect = canvas.getBoundingClientRect();
  if (rect.width < 2 || rect.height < 2) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const bw = Math.round(rect.width * dpr);
  const bh = Math.round(rect.height * dpr);
  if (canvas.width !== bw || canvas.height !== bh) {
    canvas.width = bw;
    canvas.height = bh;
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawPortrait(ctx, rect.width, rect.height, look, now);
}

function fit(canvas) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = document.documentElement.clientWidth;
  const h = document.documentElement.clientHeight;
  const bw = Math.max(1, Math.round(w * dpr));
  const bh = Math.max(1, Math.round(h * dpr));
  if (canvas.width !== bw || canvas.height !== bh) {
    canvas.width = bw;
    canvas.height = bh;
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  return { ctx, w, h, dpr };
}

function measure(mode) {
  const block = document.querySelector('.title-block');
  const hud = document.querySelector('.hud');
  const controls = document.querySelector('.controls');
  const card = document.querySelector('.ranking-card');
  let top = 18;
  let bottom = 16;
  if ((mode === 'title' || mode === 'lobby' || mode === 'seating') && block) {
    top = Math.max(top, block.getBoundingClientRect().bottom + 10);
  }
  if ((mode === 'match' || mode === 'intro') && hud) top = hud.getBoundingClientRect().bottom + 8;
  if ((mode === 'match' || mode === 'intro') && controls) {
    bottom = window.innerHeight - controls.getBoundingClientRect().top + 10;
  }
  if (mode === 'results' && card) {
    top = 58;
    bottom = window.innerHeight - card.getBoundingClientRect().top + 8;
  }
  return { top, bottom };
}

function doEat() {
  if (!state.session || latest?.mode !== 'match') return;
  const result = state.session.eat();
  if (!result?.accepted) return;
  unlock();
  if (result.burped) {
    playBurp();
    return;
  }
  if (result.points > 0) {
    playBite();
    const spot = anchors[latest.youSeat] || { x: window.innerWidth / 2, y: window.innerHeight * 0.45, labelX: window.innerWidth / 2, labelY: window.innerHeight * 0.4 };
    pops.push({
      text: `+${result.points}`,
      x: spot.labelX ?? spot.x,
      y: (spot.labelY ?? spot.y) - 16,
      born: performance.now(),
    });
  }
}

function doPass() {
  if (!state.session || latest?.mode !== 'match') return;
  const result = state.session.pass();
  if (!result?.accepted) return;
  unlock();
  playPass();
}

function announce(text) {
  const live = document.getElementById('live');
  if (!live || live.textContent === text) return;
  live.textContent = text;
}

window.addEventListener('keydown', (event) => {
  if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
  if ((event.key === 's' || event.key === 'S') && (latest?.mode === 'lobby' || latest?.mode === 'seating')) {
    event.preventDefault();
    state.session?.skipLobby();
  }
  if (latest?.mode === 'match' && event.code === 'Space') {
    event.preventDefault();
    doEat();
  } else if (latest?.mode === 'match' && (event.key === 'p' || event.key === 'P')) {
    event.preventDefault();
    doPass();
  }
});

stage.addEventListener('pointerdown', (event) => {
  if (latest?.mode !== 'match') return;
  if (event.button === 2) doPass();
  else if (event.button === 0) doEat();
});

stage.addEventListener('contextmenu', (event) => {
  if (latest?.mode === 'match') event.preventDefault();
});

window.addEventListener('pointerdown', () => unlock(), { once: false });

await Promise.race([
  document.fonts.ready,
  new Promise((resolve) => setTimeout(resolve, 2500)),
]);
document.body.classList.add('ready');
requestAnimationFrame(frame);
