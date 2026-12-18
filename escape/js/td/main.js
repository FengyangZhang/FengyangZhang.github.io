/** Boot, touch, and the frame loop for the tower defense. */

import { createAudio } from '../engine/audio.js';
import { createBgm, createHtmlAudio, createYouTubePlayer, trackCredit } from './bgm.js';
import { CAMPAIGN, GROW, campaignEnding, getLevel } from './levels.js';
import { jumpLitCount, levelFromQuery, noteSecretTap } from './jump.js';

function litAtStart(progress, level) {
  const order = CAMPAIGN.map((item) => item.candle);
  const idx = order.indexOf(level.candle);
  if (idx < 0) return 0;
  return progress.candles.filter((id) => {
    const at = order.indexOf(id);
    return at >= 0 && at < idx;
  }).length;
}
import { pointAlong } from './layout.js';
import { grantCandle, loadProgress, saveProgress } from './progress.js';
import { drawAttackBoard, drawWorld, fitMap, loadArt, playfieldInsets, screenToMap } from './render.js';
import {
  createMatch,
  dismissIntro,
  levelNumber,
  joystickVector,
  moveHero,
  steerHero,
  placeTower,
  sellTower,
  skipBreak,
  retryWave,
  startWave,
  dismissUnlock,
  useRage,
  useSkill,
  step,
  upgradeTower,
} from './sim.js';
import { createUI } from './ui.js';

const stickEl = document.createElement('div');
stickEl.className = 'stick';
stickEl.hidden = true;
stickEl.setAttribute('data-stick', '');
stickEl.innerHTML = '<i class="stick-ring"></i><b class="stick-knob"></b>';
document.body.appendChild(stickEl);
const stickKnob = stickEl.querySelector('.stick-knob');
const stickState = { id: null, x: 0, y: 0 };

function paintStick() {
  const playing = screen === 'play' && state && state.phase !== 'intro' && state.phase !== 'won' && state.phase !== 'lost';
  stickEl.hidden = !playing;
  if (!playing && state?.hero?.steer) steerHero(state, level, 0, 0);
  stickEl.classList.toggle('on', stickState.id != null);
  stickKnob.style.transform = 'translate(' + stickState.x.toFixed(1) + 'px,' + stickState.y.toFixed(1) + 'px)';
}

function applyStick(event) {
  const rect = stickEl.getBoundingClientRect();
  const radius = rect.width * 0.36;
  const vector = joystickVector(event.clientX - (rect.left + rect.width / 2), event.clientY - (rect.top + rect.height / 2), radius, 0.18);
  stickState.x = vector.x * radius;
  stickState.y = vector.y * radius;
  if (state && level) steerHero(state, level, vector.x, vector.y);
  paintStick();
}

function releaseStick() {
  stickState.id = null;
  stickState.x = 0;
  stickState.y = 0;
  if (state && level) steerHero(state, level, 0, 0);
  paintStick();
}

stickEl.addEventListener('pointerdown', (event) => {
  event.preventDefault();
  event.stopPropagation();
  audio.unlock();
  bgm.unlock();
  stickEl.setPointerCapture(event.pointerId);
  stickState.id = event.pointerId;
  applyStick(event);
});
stickEl.addEventListener('pointermove', (event) => {
  if (stickState.id !== event.pointerId) return;
  event.preventDefault();
  event.stopPropagation();
  applyStick(event);
});
stickEl.addEventListener('pointerup', (event) => {
  if (stickState.id !== event.pointerId) return;
  event.preventDefault();
  event.stopPropagation();
  releaseStick();
});
stickEl.addEventListener('pointercancel', (event) => {
  if (stickState.id !== event.pointerId) return;
  releaseStick();
});

const canvas = document.getElementById('view');
const ctx = canvas.getContext('2d', { alpha: false });
const app = document.getElementById('app');
const audio = createAudio();
audio.noPad();
const bgmHooks = {};
const bgm = createBgm({
  storage: localStorage,
  audio: createHtmlAudio(),
  youtube: createYouTubePlayer({
    onError: () => bgmHooks.onError?.(),
    onEnded: () => bgmHooks.onEnded?.(),
  }),
});
bgmHooks.onError = () => bgm.onYouTubeError();
bgmHooks.onEnded = () => bgm.onEnded();
const ui = createUI(app);
const art = loadArt();
void art;

const view = { w: 1, h: 1, dpr: 1, scale: 1, ox: 0, oy: 0 };
let screen = 'title';
let pendingLevel = null;
let growTimer = null;
let growSpec = null;
let progress = loadProgress(localStorage);
let level = null;
let state = null;
let selected = null;
let armed = null;
let info = null;
let pointer = null;
let suppressPlace = false;
let mapView = { scale: 1, ox: 0, oy: 0 };
let jumpTaps = [];
let picker = false;
let sessionLit = null;

function resize() {
  view.w = window.innerWidth;
  view.h = window.innerHeight;
  // iPhone retina is 3. Capping at 2 threw away the painted sprite detail.
  view.dpr = Math.min(3, window.devicePixelRatio || 1);
  canvas.width = Math.floor(view.w * view.dpr);
  canvas.height = Math.floor(view.h * view.dpr);
  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
}

resize();
window.addEventListener('resize', resize);

function soundOn() {
  return audio.enabled;
}

/** One switch for effects and music. The effects key is the saved choice. */
function setSound(on) {
  audio.setEnabled(on);
  bgm.setMuted(!on);
}

setSound(audio.enabled);

function boss() {
  return state?.enemies.find((enemy) => enemy.boss) || null;
}

function refresh() {
  ui.render({
    screen,
    grow: growSpec,
    state,
    level,
    progress,
    shownCandles: sessionLit != null ? sessionLit : progress.candles.length,
    picker,
    selected,
    armed,
    info,
    sound: soundOn(),
    trackLabel: soundOn() ? (bgm.track?.short || '') : '',
    musicCredit: trackCredit(bgm.track),
    boss: boss(),
  });
  paintStick();
}

function shouldGrow(id) {
  if (!GROW[id]) return false;
  const idx = CAMPAIGN.findIndex((item) => item.id === id);
  if (idx <= 0) return false;
  const here = CAMPAIGN[idx];
  const prev = CAMPAIGN[idx - 1];
  return progress.candles.includes(prev.candle) && !progress.candles.includes(here.candle);
}

function startGrow(id) {
  pendingLevel = id;
  growSpec = GROW[id];
  screen = 'grow';
  audio.grow();
  clearTimeout(growTimer);
  growTimer = setTimeout(finishGrow, 3200);
  refresh();
}

function finishGrow() {
  if (!pendingLevel) return;
  clearTimeout(growTimer);
  growTimer = null;
  const id = pendingLevel;
  pendingLevel = null;
  growSpec = null;
  beginLevel(id);
}

function beginLevel(id, opts) {
  level = getLevel(id || 'age2');
  if (!level) return;
  if (previewingRage()) level = { ...level, id: 'age16' };
  const jumped = opts && opts.lit != null;
  sessionLit = jumped ? opts.lit : null;
  state = createMatch(level, { lit: jumped ? opts.lit : litAtStart(progress, level) });
  if (state.unlock) audio.unlockChime();
  selected = null;
  armed = null;
  info = null;
  picker = false;
  screen = 'play';
  bgm.setLevel(levelNumber(level));
  refresh();
}

function jumpTo(id) {
  const item = CAMPAIGN.find((entry) => entry.id === id && entry.implemented);
  if (!item) return;
  picker = false;
  pendingLevel = null;
  growSpec = null;
  clearTimeout(growTimer);
  beginLevel(item.id, { lit: jumpLitCount(item.id) });
}

function rewardIfWon() {
  if (!state || state.phase !== 'won' || state.rewarded) return;
  state.rewarded = true;
  grantCandle(progress, level.candle);
  saveProgress(localStorage, progress);
  if (campaignEnding(level)) bgm.playVictory();
}

let coinFlies = 0;
function flyCoin(x, y) {
  if (coinFlies >= 6) return;
  const el = document.createElement('i');
  el.className = 'coin-fly';
  const sx = mapView.ox + x * mapView.scale;
  const sy = mapView.oy + y * mapView.scale;
  el.style.left = sx + 'px';
  el.style.top = sy + 'px';
  document.body.appendChild(el);
  coinFlies += 1;
  const target = document.getElementById('coin-count');
  const box = target ? target.getBoundingClientRect() : { left: 24, top: 72, width: 12, height: 12 };
  const dx = box.left + 8 - sx;
  const dy = box.top + 6 - sy;
  requestAnimationFrame(() => {
    el.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
  });
  setTimeout(() => {
    el.remove();
    coinFlies = Math.max(0, coinFlies - 1);
  }, 420);
}

function playEvents() {
  if (!state) return;
  for (const event of state.events) {
    const fn = audio[event.type];
    if (typeof fn === 'function') fn.call(audio);
    if (event.type === 'coin' && event.x != null) flyCoin(event.x, event.y);
  }
  state.events.length = 0;
}

window.addEventListener('pointerdown', () => {
  audio.unlock();
  bgm.unlock();
});
document.addEventListener('visibilitychange', () => {
  bgm.setHidden(document.hidden);
});

app.addEventListener('pointerdown', (event) => {
  if (!event.target.closest('[data-secret]')) return;
  event.preventDefault();
  const noted = noteSecretTap(jumpTaps, performance.now());
  jumpTaps = noted.taps;
  if (!noted.open) return;
  picker = true;
  refresh();
}, true);

app.addEventListener('click', (event) => {
  const el = event.target.closest('[data-act]');
  if (!el) return;
  audio.unlock();
  bgm.unlock();
  const act = el.dataset.act;
  if (act === 'mute') {
    setSound(!audio.enabled);
    ui.invalidate();
    refresh();
    return;
  }
  if (act === 'skip-grow') {
    finishGrow();
    return;
  }
  if (act === 'play' || act === 'next') {
    const id = el.dataset.id || 'age2';
    if (shouldGrow(id)) startGrow(id);
    else beginLevel(id);
    return;
  }
  if (act === 'close-jump') {
    picker = false;
    refresh();
    return;
  }
  if (act === 'jump') {
    jumpTo(el.dataset.id);
    return;
  }
  if (!state) return;
  if (act === 'talk') {
    if (state.line < level.intro.length - 1) state.line += 1;
    else dismissIntro(state);
  } else if (act === 'dismiss-unlock') {
    dismissUnlock(state);
  } else if (act === 'skill') {
    useSkill(state);
  } else if (act === 'rage') {
    useRage(state);
  } else if (act === 'wave') {
    armed = null;
    if (state.countdown != null) skipBreak(state, level);
    else startWave(state, level);
  } else if (act === 'place') {
    armed = el.dataset.id;
    if (suppressPlace) {
      suppressPlace = false;
    } else if (!selected || selected === 'hero') {
      state.banner = { text: '先点一个台子', life: 1.1 };
    } else {
      placeTower(state, level, selected, el.dataset.id);
      info = null;
    }
  } else if (act === 'info') {
    info = { kind: el.dataset.kind, id: el.dataset.id };
    if (el.dataset.kind === 'helper') armed = el.dataset.id;
  } else if (act === 'close-info') {
    info = null;
  } else if (act === 'upgrade') {
    upgradeTower(state, level, selected);
  } else if (act === 'sell') {
    sellTower(state, level, selected);
    selected = null;
  } else if (act === 'retry') {
    retryWave(state);
    selected = null;
    armed = null;
    info = null;
  } else if (act === 'title') {
    screen = 'title';
    state = null;
    level = null;
    bgm.setLevel(0);
  }
  refresh();
});

function pickEnemy(map) {
  let best = null;
  let bestD = 22;
  for (const enemy of state.enemies) {
    const at = pointAlong(level.points, enemy.dist);
    const dist = Math.hypot(at.x - map.x, at.y - map.y);
    if (dist < bestD) {
      best = enemy;
      bestD = dist;
    }
  }
  return best;
}

function pickSlot(map) {
  let best = null;
  let bestD = 14;
  for (const slot of level.slots) {
    const dist = Math.hypot(slot.x - map.x, slot.y - map.y);
    if (dist < bestD) {
      best = slot;
      bestD = dist;
    }
  }
  return best;
}

function closePanel() {
  if (!selected) return;
  selected = null;
  armed = null;
}

canvas.addEventListener('pointerdown', (event) => {
  if (screen !== 'play' || !state || state.phase === 'intro' || state.phase === 'won' || state.phase === 'lost') return;
  audio.unlock();
  const rect = canvas.getBoundingClientRect();
  const map = screenToMap(event.clientX - rect.left, event.clientY - rect.top, mapView);
  const slot = pickSlot(map);
  const foe = pickEnemy(map);
  const onHero = Math.hypot(map.x - state.hero.x, map.y - state.hero.y) < 16;
  pointer = { id: event.pointerId, x: event.clientX, y: event.clientY, slot: !!slot, hero: onHero, map, inspect: !!(foe && !slot) };
  if (foe && !slot) {
    info = { kind: 'enemy', id: foe.type };
    closePanel();
    refresh();
    return;
  }
  if (!slot) {
    selected = onHero ? 'hero' : null;
    armed = null;
    refresh();
  }
});

canvas.addEventListener('pointerup', (event) => {
  if (!pointer || pointer.id !== event.pointerId) return;
  const dx = event.clientX - pointer.x;
  const dy = event.clientY - pointer.y;
  const dragged = dx * dx + dy * dy > 36;
  if (pointer.slot && !dragged) {
    selected = pickSlot(pointer.map)?.id || null;
    const tower = state.towers.find((item) => item.slotId === selected);
    if (tower) info = { kind: 'helper', id: tower.helperId };
    refresh();
  }
  pointer = null;
});

let hold = null;
app.addEventListener('pointerdown', (event) => {
  if (screen === 'play' && state && !event.target.closest('.dock')) closePanel();
  const card = event.target.closest('.helper');
  if (!card) return;
  const id = card.querySelector('[data-id]')?.dataset.id;
  if (!id) return;
  armed = id;
  refresh();
  hold = {
    id,
    x: event.clientX,
    y: event.clientY,
    timer: setTimeout(() => {
      info = { kind: 'helper', id };
      suppressPlace = true;
      refresh();
    }, 480),
  };
});
function endHold() {
  if (!hold) return;
  clearTimeout(hold.timer);
  hold = null;
}
app.addEventListener('pointerup', endHold);
app.addEventListener('pointercancel', endHold);
app.addEventListener('pointermove', (event) => {
  if (!hold) return;
  if (Math.hypot(event.clientX - hold.x, event.clientY - hold.y) > 14) endHold();
});

let last = performance.now();
let dockReserve = 180;
function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  if (state?.unlock) {
    state.unlock.life -= dt;
    if (state.unlock.life <= 0) state.unlock = null;
  }
  if (state) {
    state.reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (state.phase !== 'intro') step(state, level, dt);
  }
  rewardIfWon();
  playEvents();
  const hud = document.querySelector('.hud');
  const status = document.querySelector('.status');
  const dock = document.querySelector('.dock');
  const top = hud ? hud.offsetHeight : 0;
  if (dock && dock.offsetHeight) dockReserve = dock.offsetHeight;
  const bottom = dock ? dock.offsetHeight : dockReserve;
  const hudBottom = status ? status.offsetTop + status.offsetHeight : top;
  document.documentElement.style.setProperty('--hud-bottom', hudBottom + 'px');
  document.documentElement.style.setProperty('--dock-reserve', dockReserve + 'px');
  const celebrating = state?.phase === 'won' && level?.id === 'age32';
  const insets = playfieldInsets(level?.id, top, bottom, celebrating);
  if (level) mapView = fitMap(view.w, view.h, level, insets.top, insets.bottom);
  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  ctx.imageSmoothingEnabled = false;
  if (params.get('preview') === 'poses') {
    drawAttackBoard(ctx, { w: view.w, h: view.h, dpr: view.dpr });
  } else if (screen === 'play' && level && state) {
    drawWorld(ctx, { ...mapView, w: view.w, h: view.h, dpr: view.dpr }, level, state, selected, armed);
  }
  else {
    ctx.fillStyle = '#1a120c';
    ctx.fillRect(0, 0, view.w, view.h);
  }
  refresh();
  requestAnimationFrame(frame);
}

refresh();
requestAnimationFrame(frame);

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {});
  });
}

function previewingRage() {
  const params = new URLSearchParams(location.search);
  return params.has('dev') && params.get('preview') === 'rage';
}

const params = new URLSearchParams(location.search);
const linked = levelFromQuery(params.get('level'));
if (linked) jumpTo(linked.id);
if (params.has('dev')) {
  window.__game = {
    get state() { return state; },
    get level() { return level; },
    get view() { return mapView; },
    progress,
    audio,
    beginLevel,
    refresh,
    step(dt) { if (state) step(state, level, dt); },
    place(slotId, helperId) { return placeTower(state, level, slotId, helperId); },
    start() { return startWave(state, level); },
    move(x, y) { moveHero(state, level, x, y); },
    pointAlong,
    select(id) { selected = id; refresh(); },
    setScreen(next) { screen = next; refresh(); },
    CAMPAIGN,
  };
}
