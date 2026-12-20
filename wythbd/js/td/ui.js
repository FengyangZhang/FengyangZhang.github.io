/** DOM chrome around the canvas. The fight itself stays on the canvas. */

import { LEVEL_BGM, trackCredit } from './bgm.js';
import { CANDLE_TOTAL } from './progress.js';
import { CAMPAIGN, GROW, campaignEnding } from './levels.js';
import { levelSkills } from './sim.js';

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

function introFace(level) {
  const sprite = level?.heroSprite;
  if (!sprite || sprite === 'toddler') return 'sprites/toddler-portrait.png';
  return 'sprites/td/' + sprite + '.png';
}

function portrait(who, level) {
  if (who === '小女孩') return introFace(level);
  const faces = {
    '玩具': 'sprites/td/cowboy.png',
    '线仔': 'sprites/td/cowboy.png',
    '青青': 'sprites/td/dino.png',
    '圈圈': 'sprites/td/slinky.png',
    '哆啦A梦': 'sprites/td/dora.png',
    '竹蜻蜓': 'sprites/td/copter.png',
    '任意门': 'sprites/td/door.png',
    '时光巾': 'sprites/td/cloth.png',
    '巫师同学': 'sprites/td/pupil.png',
    '猫头鹰': 'sprites/td/owl.png',
    '魔法扫帚': 'sprites/td/broom.png',
    '坩埚': 'sprites/td/pot.png',
    '时间沙漏': 'sprites/td/glass.png',
    '好朋友': 'sprites/td/pal.png',
    '闺蜜': 'sprites/td/bestie.png',
    '妈妈': 'sprites/td/mom.png',
    '爸爸': 'sprites/td/dad.png',
    '老公': 'sprites/td/hubby.png',
    '高考大魔王': 'sprites/td/exam.png',
    '黑袍大巫师': 'sprites/td/arch.png',
    '草莓熊': 'sprites/td/bear.png',
    '老师': 'sprites/td/teach.png',
    '小小烛': 'sprites/toddler-portrait.png',
  };
  return faces[who] || '';
}

function unlocked(level, progress) {
  if (!level.implemented) return false;
  const idx = CAMPAIGN.findIndex((item) => item.id === level.id);
  if (idx <= 0) return true;
  return progress.candles.includes(CAMPAIGN[idx - 1].candle);
}

function nextLevel(level) {
  const idx = CAMPAIGN.findIndex((item) => item.id === level.id);
  const next = CAMPAIGN[idx + 1];
  return next && next.implemented ? next : null;
}

export function createUI(root) {
  let key = '';

  function render(model) {
    const next = JSON.stringify({
      screen: model.screen,
      phase: model.state?.phase,
      line: model.state?.line,
      coins: model.state?.coins,
      wave: model.state?.wave,
      selected: model.selected,
      banner: model.state?.banner?.text || '',
      countdown: model.state?.countdown == null ? null : Math.ceil(model.state.countdown),
      sound: model.sound,
      track: model.trackLabel || '',
      music: model.musicCredit || '',
      progress: model.progress.candles.length,
      picker: model.picker ? 1 : 0,
      boss: model.boss ? Math.round(model.boss.hp) : 0,
      info: model.info ? model.info.kind + model.info.id : '',
      enemyTip: model.state?.enemyTip?.type || '',
      guide: model.state?.guide ? 1 : 0,
      cloak: model.state?.cloakHint?.text || '',
      skill: (model.state?.skill || '') + ':' + Math.ceil((model.state?.skillLeft || 0) * 10),
      rage: (model.state?.rage || '') + ':' + Math.ceil((model.state?.rageLeft || 0) * 10),
      unlock: model.state?.unlock ? model.state.unlock.name + Math.ceil(model.state.unlock.life) : '',
    });
    if (next === key) return;
    key = next;
    root.innerHTML = view(model);
  }

  return { render, invalidate() { key = ''; } };
}

function view(model) {
  const menu = model.picker ? jumpMenu() : '';
  if (model.screen === 'title') return title(model) + menu;
  if (model.screen === 'grow') return growView(model) + menu;
  const state = model.state;
  const level = model.level;
  if (state?.phase === 'won' && campaignEnding(level)) return finale(model) + menu;
  return hud(model) + banner(state) + guide(state, level) + cloakHint(state) + enemyToast(level, state) + bossBar(model) + skillButtons(level, state) + dock(model, state, level) + infoCard(model) + overlay(model, state) + unlockCard(state) + menu;
}

function jumpMenu() {
  const buttons = CAMPAIGN.filter((level) => level.implemented).map((level) => (
    '<button class="btn" data-act="jump" data-id="' + level.id + '">' + level.age + '岁</button>'
  )).join('');
  return '<div class="jump-menu"><h2>选关（测试）</h2>' + buttons +
    '<button class="btn ghost" data-act="close-jump">关闭</button></div>';
}

function cheerLayer(level) {
  const finale = level?.id === 'age32';
  const count = finale ? 36 : 18;
  const colors = ['#ffe14a', '#ff8a5b', '#7ec8ff', '#f48fb1', '#fff6e4', '#8fd48a'];
  let bits = '';
  for (let i = 0; i < count; i++) {
    const kind = finale && i % 3 === 0 ? 'heart' : (i % 2 ? 'star' : 'speck');
    const left = (i * 37) % 100;
    const delay = ((i * 0.11) % 0.9).toFixed(2);
    bits += '<i class="bit ' + kind + '" style="left:' + left + '%;animation-delay:' + delay + 's;color:' + colors[i % colors.length] + '"></i>';
  }
  const wish = finale ? '<em class="cheer-wish">生日快乐</em>' : '';
  return '<div class="cheer' + (finale ? ' cheer-big' : '') + '" aria-hidden="true"><b class="cheer-banner">通关！</b>' + wish + bits + '</div>';
}

function finale(model) {
  const ending = campaignEnding(model.level);
  return (
    '<div class="finale-screen">' +
      '<div class="finale-sound">' + soundButton(model, 'icon-btn') + trackPill(model) + '</div>' +
      '<div class="finale-card">' +
        '<p class="eyebrow">通关</p>' +
        '<img class="finale-cake" src="sprites/td/cake-0.png" alt="">' +
        candles(ending.candles, ending.candles) +
        '<h2>' + esc(ending.title) + '</h2>' +
        '<p>' + esc(ending.wish) + '</p>' +
        '<p>' + esc(ending.note) + '</p>' +
        '<button class="btn" data-act="title">收下</button>' +
      '</div>' + cheerLayer(model.level) + '</div>'
  );
}

function heroFace(level) {
  const faces = {
    girl4: 'sprites/td/girl4.png',
    girl8: 'sprites/td/girl8.png',
    girl16: 'sprites/td/girl16.png',
    girl32: 'sprites/td/girl32.png',
  };
  return faces[level.heroSprite] || 'sprites/td/toddler-idle.png';
}

function skillButtons(level, state) {
  if (!state || state.phase === 'intro' || state.phase === 'won' || state.phase === 'lost') return '';
  const skills = levelSkills(level);
  const face = heroFace(level);
  const buttons = [];
  if (skills.freeze) buttons.push(activeButton(state, face, 'skill', '定身', state.skill, state.skillLeft, 3));
  if (skills.berserk) buttons.push(activeButton(state, face, 'rage', '狂暴', state.rage, state.rageLeft, 5, true));
  if (!buttons.length) return '';
  return '<div class="skills">' + buttons.join('') + '</div>';
}

/** HUD face heights follow the on-map order: 30, 36, 40, 44, 48. */
const HERO_HUD_H = {
  'sprites/td/toddler-idle.png': 21,
  'sprites/td/girl4.png': 26,
  'sprites/td/girl8.png': 28,
  'sprites/td/girl16.png': 31,
  'sprites/td/girl32.png': 34,
};

function activeButton(state, face, act, label, mode, left, total, countdown) {
  const busy = mode === 'busy';
  const spent = mode === 'spent';
  const ready = mode === 'ready' && state.phase === 'wave';
  const cls = busy ? 'busy' : spent ? 'spent' : ready ? 'ready' : 'wait';
  const portion = busy ? Math.max(0, left / total) : 0;
  const text = busy && countdown ? String(Math.max(1, Math.ceil(left))) : (spent ? '用过' : label);
  const hudH = HERO_HUD_H[face] || 28;
  return '<button class="skill ' + (act === 'rage' ? 'rage ' : '') + cls + '" data-act="' + act + '"' + (ready ? '' : ' disabled') + ' aria-label="' + label + '">' +
    (busy ? '<i class="ring" style="--p:' + portion.toFixed(3) + '"></i>' : '') +
    '<img src="' + face + '" alt="" style="height:' + hudH + 'px">' +
    '<span>' + text + '</span></button>';
}

function unlockCard(state) {
  const card = state?.unlock;
  if (!card) return '';
  return '<button class="unlock" data-act="dismiss-unlock">' +
    '<b>获得新技能</b><strong>' + esc(card.name) + '</strong><p>' + esc(card.text) + '</p><span>点一下收起</span></button>';
}

function guide(state, level) {
  if (!state.guide || state.enemyTip || state.cloakHint) return '';
  const lines = level.guide || ['左下角轮盘移动，她会自己扔积木', '点木头台子放帮手'];
  return '<div class="toast guide">' + lines.map(esc).join('<br>') + '</div>';
}

function cloakHint(state) {
  if (!state?.cloakHint) return '';
  return '<div class="toast cloak">' + esc(state.cloakHint.text) + '</div>';
}

function enemyToast(level, state) {
  const tip = state.enemyTip;
  if (!tip) return '';
  const enemy = level.enemies[tip.type];
  if (!enemy) return '';
  return '<div class="toast enemy"><img src="sprites/td/' + (enemy.look || tip.type) + '.png" alt=""><div><b>' +
    esc(enemy.name) + '</b><p>' + esc(enemy.trait) + '</p></div></div>';
}

function hud(model) {
  const state = model.state;
  const waveNo = Math.min(state.wave + 1, model.level.waves.length);
  return (
    '<header class="hud">' +
      '<button class="room" type="button" data-secret><b>' + esc(model.level.name) + '</b><span>' + esc(model.level.place || '守蛋糕') + '</span></button>' +
      candles(model.shownCandles != null ? model.shownCandles : model.progress.candles.length, CANDLE_TOTAL) +
      soundButton(model, 'icon-btn') +
      trackPill(model) +
    '</header>' +
    '<div class="status"><span id="coin-count">币 ' + state.coins + ' · 第' + waveNo + '/' + model.level.waves.length + '波</span></div>'
  );
}

function banner(state) {
  if (!state.banner || state.phase === 'won' || state.phase === 'lost') return '';
  return '<div class="banner">' + esc(state.banner.text) + '</div>';
}

function bossBar(model) {
  if (!model.boss) return '';
  const pct = Math.max(0, Math.round(100 * model.boss.hp / model.boss.max));
  const name = model.level.enemies[model.boss.type]?.name || '老板';
  return '<div class="bossbar"><b>' + esc(name) + '</b><i><em style="width:' + pct + '%"></em></i></div>';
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
  } else if (slot) {
    body = '<div class="helpers">' + level.helpers.map((help) => (
      '<div class="helper' + (model.armed === help.id ? ' armed' : '') + '"' + (state.coins < help.cost ? ' data-poor="1"' : '') + '>' +
        '<button class="helper-main" data-act="place" data-id="' + help.id + '"' + (state.coins < help.cost ? ' disabled' : '') + '>' +
          '<img src="sprites/td/' + help.id + '.png" alt="">' +
          '<b>' + esc(help.name) + '</b><span>' + help.cost + '</span>' +
          '<em>' + esc(help.blurb) + '</em></button>' +
        '<button class="helper-info" data-act="info" data-kind="helper" data-id="' + help.id + '" aria-label="' + esc(help.name) + '的本事">?</button>' +
      '</div>'
    )).join('') + '</div>';
  } else {
    body = '<p class="hint">点木头台子</p>';
  }
  let go;
  if (state.phase === 'build' && state.countdown != null) {
    go = '<button class="btn go" data-act="wave">现在开始</button>';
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
  const seen = [];
  const buttons = [];
  for (const type of icons) {
    if (seen.includes(type)) continue;
    seen.push(type);
    const enemy = level.enemies[type];
    buttons.push('<button class="preview-enemy" data-act="info" data-kind="enemy" data-id="' + type + '" aria-label="' + esc(enemy.name) + '">' +
      '<img src="sprites/td/' + (enemy.look || type) + '.png" alt=""></button>');
  }
  return '<div class="preview"><b>' + label + '</b>' + buttons.join('') + '</div>';
}

function infoCard(model) {
  const info = model.info;
  if (!info || !model.level) return '';
  if (info.kind === 'helper') {
    const help = model.level.helpers.find((item) => item.id === info.id);
    if (!help) return '';
    return '<div class="popover"><b>' + esc(help.name) + '</b><p>' + esc(help.blurb) + '</p>' +
      '<p>能罩住旁边这一圈</p>' +
      '<p>变强后：' + esc(help.upgradeText) + '</p>' +
      '<button class="btn ghost" data-act="close-info">知道了</button></div>';
  }
  const enemy = model.level.enemies[info.id];
  if (!enemy) return '';
  return '<div class="popover"><img src="sprites/td/' + (enemy.look || info.id) + '.png" alt=""><b>' + esc(enemy.name) + '</b>' +
    '<p>' + esc(enemy.trait) + '</p>' +
    '<button class="btn ghost" data-act="close-info">知道了</button></div>';
}

function overlay(model, state) {
  if (state.phase === 'intro') {
    const line = model.level.intro[state.line];
    return (
      '<div class="sheet">' +
        '<img src="' + portrait(line.who, model.level) + '" alt="">' +
        '<div><b>' + esc(line.who) + '</b><p>' + esc(line.text) + '</p>' +
        '<button class="btn" data-act="talk">' + (state.line < model.level.intro.length - 1 ? '接着' : '好') + '</button></div>' +
      '</div>'
    );
  }
  if (state.phase === 'lost') {
    return (
      '<div class="sheet end">' +
        '<h2>蛋糕被吃光啦</h2>' +
        '<p>帮手还在，再守这一波。</p>' +
        '<button class="btn" data-act="retry">重来这一波</button>' +
      '</div>'
    );
  }
  if (state.phase === 'won') {
    const ending = campaignEnding(model.level);
    if (ending) {
      return (
        '<div class="sheet end finale">' +
          '<img class="finale-cake" src="sprites/td/cake-0.png" alt="">' +
          candles(ending.candles, ending.candles) +
          '<h2>' + esc(ending.title) + '</h2>' +
          '<p>' + esc(ending.wish) + '</p>' +
          '<p>' + esc(ending.note) + '</p>' +
          '<button class="btn ghost" data-act="title">收下</button>' +
        '</div>'
      );
    }
    const next = nextLevel(model.level);
    const onward = next
      ? '<button class="btn" data-act="next" data-id="' + next.id + '">接着守' + esc(next.name) + '</button>'
      : '';
    return (
      '<div class="sheet end win">' +
        '<div class="big-candle"></div>' +
        '<h2>守住啦！</h2>' +
        '<p>' + esc(model.level.winLine || '蜡烛点着了。') + '</p>' +
        onward +
        '<button class="btn ghost" data-act="title">收下</button>' +
      '</div>' + cheerLayer(model.level)
    );
  }
  return '';
}

/** Display heights for the ×2 card. Same order as the map: 30, 36, 40, 44, 48. */
const GROW_H = {
  'sprites/td/toddler-idle.png': 120,
  'sprites/td/girl4.png': 144,
  'sprites/td/girl8.png': 160,
  'sprites/td/girl16.png': 176,
  'sprites/td/girl32.png': 192,
};

function growView(model) {
  const spec = model.grow || GROW.age4;
  const fromH = GROW_H[spec.from] || 144;
  const toH = GROW_H[spec.to] || 160;
  return (
    '<button class="grow" data-act="skip-grow">' +
      '<b class="grow-x">×2</b>' +
      '<div class="grow-stage">' +
        '<img class="grow-from" style="--h:' + fromH + 'px" src="' + spec.from + '" alt="">' +
        '<img class="grow-to" style="--h:' + toH + 'px" src="' + spec.to + '" alt="">' +
      '</div>' +
      '<p>' + esc(spec.fromAge) + ' → ' + esc(spec.toAge) + '</p>' +
      '<span>点一下跳过</span>' +
    '</button>'
  );
}

function title(model) {
  const have = model.progress.candles.length;
  const focus = CAMPAIGN.find((level) => unlocked(level, model.progress) && !model.progress.candles.includes(level.candle))
    || [...CAMPAIGN].reverse().find((level) => unlocked(level, model.progress));
  const playLabel = have === 0 ? '从两岁开始' : (model.progress.candles.includes(focus.candle) ? '再守' + focus.name : '去守' + focus.name);
  const rows = CAMPAIGN.map((level) => {
    const owned = model.progress.candles.includes(level.candle);
    const open = unlocked(level, model.progress);
    const note = !level.implemented ? '还没到' : owned ? '蜡烛亮着' : '可以守';
    if (!open) return '<li><b>' + level.age + ' 岁</b> ' + note + '</li>';
    return '<li><button class="level-pick" data-act="play" data-id="' + level.id + '"><b>' + level.age + ' 岁</b> ' + note + '</button></li>';
  }).join('');
  return (
    '<div class="title">' +
      '<button class="secret-spot" type="button" data-secret aria-label="测试"></button>' +
      '<div class="card">' +
        '<p class="eyebrow">五支生日蜡烛</p>' +
        '<h1>守住蛋糕</h1>' +
        '<p>坏玩具要来吃蛋糕。守住它，蜡烛才会亮。</p>' +
        candles(model.progress.candles.length, CANDLE_TOTAL) +
        '<button class="btn" data-act="play" data-id="' + focus.id + '">' + playLabel + '</button>' +
        soundButton(model, 'btn ghost') +
        '<ul>' + rows + '</ul>' +
        '<p class="credit">两岁配乐 ' + esc(trackCredit(LEVEL_BGM[1])) + '</p>' +
      '</div>' +
    '</div>'
  );
}

function trackPill(model) {
  if (!model.sound || !model.trackLabel) return '';
  return '<span class="track-name">' + esc(model.trackLabel) + '</span>';
}

function soundButton(model, className) {
  const on = !!model.sound;
  const credit = model.musicCredit ? ' title="' + esc(model.musicCredit) + '"' : '';
  const label = on ? '静音' : '已静音';
  return '<button class="' + className + '" type="button" data-act="mute" aria-label="' +
    (on ? '关闭音效和音乐' : '打开音效和音乐') + '"' + credit + '>' + label + '</button>';
}
