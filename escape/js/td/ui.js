/** DOM chrome around the canvas. The fight itself stays on the canvas. */

import { CANDLE_TOTAL } from './progress.js';
import { CAMPAIGN } from './levels.js';

function esc(text) {
  return String(text).replace(/[&<>"']/g, (ch) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]
  ));
}

function candles(lit, total) {
  const n = Math.max(0, Math.min(total, lit));
  let icons = '';
  for (let i = 0; i < total; i++) icons += '<i class="pixel-candle' + (i < n ? ' lit' : '') + '"></i>';
  return '<div class="candle-row" aria-label="蜡烛 ' + n + '/' + total + '">' + icons +
    '<span>' + n + '/' + total + '</span></div>';
}

function bites(left, total) {
  const n = Math.max(0, Math.min(total, left));
  let icons = '';
  for (let i = 0; i < total; i++) icons += '<i class="bite' + (i < n ? ' on' : '') + '"></i>';
  return '<span class="bites" aria-label="蛋糕 ' + n + '/' + total + '">' + icons + '</span>';
}

function portrait(who) {
  if (who === '线仔') return 'sprites/td/cowboy.png';
  if (who === '青青') return 'sprites/td/dino.png';
  if (who === '圈圈') return 'sprites/td/slinky.png';
  if (who === '草莓熊') return 'sprites/td/bear.png';
  if (who === '小小烛') return 'sprites/toddler-portrait.png';
  return '';
}

export function createUI(root) {
  let key = '';

  function render(model) {
    const next = JSON.stringify({
      screen: model.screen,
      phase: model.state?.phase,
      line: model.state?.line,
      coins: model.state?.coins,
      bites: model.state?.bites,
      wave: model.state?.wave,
      selected: model.selected,
      banner: model.state?.banner?.text || '',
      countdown: model.state?.countdown == null ? null : Math.ceil(model.state.countdown),
      sound: model.sound,
      progress: model.progress.candles.length,
      boss: model.boss ? Math.round(model.boss.hp) : 0,
    });
    if (next === key) return;
    key = next;
    root.innerHTML = view(model);
  }

  return { render, invalidate() { key = ''; } };
}

function view(model) {
  if (model.screen === 'title') return title(model);
  const state = model.state;
  const level = model.level;
  return hud(model) + banner(state) + bossBar(model) + dock(model, state, level) + overlay(model, state);
}

function hud(model) {
  const state = model.state;
  const waveNo = Math.min(state.wave + 1, model.level.waves.length);
  return (
    '<header class="hud">' +
      '<div class="room"><b>两岁</b><span>守蛋糕</span></div>' +
      candles(model.progress.candles.length, CANDLE_TOTAL) +
      '<button class="icon-btn" data-act="mute">' + (model.sound ? '静音' : '开声音') + '</button>' +
    '</header>' +
    '<div class="status">' + bites(state.bites, model.level.cakeHp) +
      '<span>币 ' + state.coins + ' · 第' + waveNo + '/' + model.level.waves.length + '波</span></div>'
  );
}

function banner(state) {
  if (!state.banner || state.phase === 'won' || state.phase === 'lost') return '';
  return '<div class="banner">' + esc(state.banner.text) + '</div>';
}

function bossBar(model) {
  if (!model.boss) return '';
  const pct = Math.max(0, Math.round(100 * model.boss.hp / model.boss.max));
  return '<div class="bossbar"><b>草莓熊</b><i><em style="width:' + pct + '%"></em></i></div>';
}

function dock(model, state, level) {
  if (state.phase === 'intro' || state.phase === 'won' || state.phase === 'lost') return '';
  const slot = level.slots.find((item) => item.id === model.selected);
  const tower = state.towers.find((item) => item.slotId === model.selected);
  let body = '';
  if (tower) {
    const help = level.helpers.find((item) => item.id === tower.helperId);
    const upgraded = tower.rank >= 1;
    body =
      '<div class="pick"><b>' + esc(help.name) + (upgraded ? ' · 变强了' : '') + '</b>' +
      '<button class="btn" data-act="upgrade"' + (upgraded || state.coins < help.upgradeCost ? ' disabled' : '') + '>变强 ' + help.upgradeCost + '</button>' +
      '<button class="btn ghost" data-act="sell">卖掉</button></div>';
  } else {
    body = '<div class="helpers">' + level.helpers.map((help) => (
      '<button class="helper" data-act="place" data-id="' + help.id + '"' + (state.coins < help.cost ? ' disabled' : '') + '>' +
        '<img src="sprites/td/' + help.id + '.png" alt="">' +
        '<b>' + esc(help.name) + '</b><span>' + help.cost + '</span></button>'
    )).join('') + '</div>';
    if (!slot) body = '<p class="hint">点木头台子</p>' + body;
  }
  let go;
  if (state.phase === 'build' && state.countdown != null) {
    go = '<button class="btn go" data-act="wave">现在就开始 +' + level.skipBonus + '</button>';
  } else if (state.phase === 'build') {
    go = '<button class="btn go" data-act="wave">开始这一波</button>';
  } else {
    go = '<button class="btn go" disabled>' + (state.phase === 'wave' ? '守着' : '……') + '</button>';
  }
  return '<footer class="dock">' + body + wavePreview(level, state) + go + '</footer>';
}

function wavePreview(level, state) {
  if (state.phase !== 'build') return '';
  const wave = level.waves[state.wave];
  if (!wave) return '';
  const icons = [];
  for (const group of wave.groups) {
    for (let i = 0; i < group.count && icons.length < 8; i++) icons.push(group.type);
  }
  const label = state.countdown == null ? '下一波' : '下一波 ' + Math.ceil(state.countdown) + ' 秒';
  return '<div class="preview"><b>' + label + '</b>' +
    icons.map((type) => '<img src="sprites/td/' + type + '.png" alt="">').join('') + '</div>';
}

function overlay(model, state) {
  if (state.phase === 'intro') {
    const line = model.level.intro[state.line];
    return (
      '<div class="sheet">' +
        '<img src="' + portrait(line.who) + '" alt="">' +
        '<div><b>' + esc(line.who) + '</b><p>' + esc(line.text) + '</p>' +
        '<button class="btn" data-act="talk">' + (state.line < model.level.intro.length - 1 ? '接着' : '好') + '</button></div>' +
      '</div>'
    );
  }
  if (state.phase === 'lost') {
    return (
      '<div class="sheet end">' +
        '<h2>蛋糕被吃光啦</h2>' +
        '<p>再守一次就好。</p>' +
        '<button class="btn" data-act="retry">再守一次</button>' +
      '</div>'
    );
  }
  if (state.phase === 'won') {
    return (
      '<div class="sheet end win">' +
        '<div class="big-candle"></div>' +
        '<h2>守住啦！</h2>' +
        '<p>第一支蜡烛点着了。</p>' +
        '<button class="btn" data-act="title">收下</button>' +
      '</div>'
    );
  }
  return '';
}

function title(model) {
  const have = model.progress.candles.length;
  const rows = CAMPAIGN.map((level) => {
    const owned = model.progress.candles.includes(level.candle);
    const note = !level.implemented ? '还没到' : owned ? '蜡烛亮着' : '可以守';
    return '<li><b>' + level.age + ' 岁</b> ' + note + '</li>';
  }).join('');
  return (
    '<div class="title">' +
      '<div class="card">' +
        '<p class="eyebrow">五支生日蜡烛</p>' +
        '<h1>守住蛋糕</h1>' +
        '<p>坏玩具要来吃蛋糕。守住它，蜡烛才会亮。</p>' +
        candles(model.progress.candles.length, CANDLE_TOTAL) +
        '<button class="btn" data-act="play">' + (have ? '再守两岁' : '从两岁开始') + '</button>' +
        '<button class="btn ghost" data-act="mute">' + (model.sound ? '静音' : '开声音') + '</button>' +
        '<ul>' + rows + '</ul>' +
      '</div>' +
    '</div>'
  );
}
