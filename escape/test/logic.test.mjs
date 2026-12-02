import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { CANDLE_TOTAL, LEVELS, candleCount } from '../js/data/levels.js';
import { ROOMS } from '../js/data/rooms.js';
import { ALPHABET, CANDLE_ALIAS, DIALOGUES, HINTS, INGREDIENTS, SOLUTIONS } from '../js/data/world.js';
import { findPath } from '../js/engine/path.js';
import { buildWalkGrid, footprintTiles, standTiles } from '../js/game/grid.js';
import { LOOKS, PLAYER_LOOK, playerLook, showsFace } from '../js/render/character.js';
import { nearestFloor, pickProp, propAnchor } from '../js/game/pick.js';
import {
  checkBooks,
  checkCandles,
  checkCipherKey,
  checkDial,
  checkPotion,
  colorsDone,
  decryptWithKey,
  glowAfterMisses,
  judgePlace,
  seekCount,
  seekDone,
  shapesDone,
  shouldHintSeek,
  stageProgress,
  encryptWithKey,
  potionReaction,
  shiftChar,
} from '../js/game/logic.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function perms(arr) {
  if (arr.length <= 1) return [arr.slice()];
  const out = [];
  for (let i = 0; i < arr.length; i++) {
    for (const rest of perms(arr.slice(0, i).concat(arr.slice(i + 1)))) out.push([arr[i], ...rest]);
  }
  return out;
}

test('maps are rectangular and exits sit on door tiles', () => {
  for (const room of Object.values(ROOMS)) {
    const cols = room.map[0].length;
    const rows = room.map.length;
    if (room.id === 'nursery') {
      assert.equal(cols, 13, room.id);
      assert.equal(rows, 18, room.id);
    } else {
      assert.equal(cols, 12, room.id);
      assert.equal(rows, 12, room.id);
    }
    for (const row of room.map) assert.equal(row.length, cols, room.id + ' ' + row);
    for (const exit of room.exits) {
      assert.equal(room.map[exit.y][exit.x], '+', room.id + ' exit ' + exit.id);
      assert.ok(ROOMS[exit.to], exit.to);
    }
  }
});

test('props stay inside the room and do not pile onto the same tile', () => {
  for (const room of Object.values(ROOMS)) {
    const used = new Set();
    for (const prop of room.props) {
      for (const tile of footprintTiles(prop)) {
        assert.ok(tile.x >= 0 && tile.y >= 0 && tile.x < room.map[0].length && tile.y < room.map.length, prop.id);
        const ch = room.map[tile.y][tile.x];
        if (prop.exit) assert.equal(ch, '+', prop.id);
        else assert.ok(ch === '.' || ch === ',', prop.id + ' on ' + ch);
        if (prop.block) {
          const key = tile.x + ',' + tile.y;
          assert.equal(used.has(key), false, room.id + ' overlap ' + key);
          used.add(key);
        }
      }
    }
  }
});

test('every prop can be walked up to', () => {
  const open = {
    flags: { candle_solved: true, books_solved: true, cipher_solved: true, inscription: true, ending: true },
    inv: ['copper_key', 'potion', 'star_ash'],
  };
  for (const room of Object.values(ROOMS)) {
    const grid = buildWalkGrid(room, open);
    const sx = room.spawn.x;
    const sy = room.spawn.y;
    assert.equal(grid[sy][sx], 1, room.id + ' spawn blocked');
    for (const prop of room.props) {
      const stands = standTiles(prop, grid);
      const spot = stands.find((tile) => findPath(grid, sx, sy, tile.x, tile.y));
      assert.ok(spot, room.id + ' cannot reach ' + prop.id);
    }
  }
});

test('candle rules have one order', () => {
  const opposite = { 金: '银', 银: '金', 墨: '铜', 铜: '墨' };
  const found = [];
  for (const order of perms(['墨', '银', '金', '铜'])) {
    if (opposite[order[0]] !== order[3]) continue;
    const ink = order.indexOf('墨');
    const copper = order.indexOf('铜');
    if (!(ink < copper && Math.abs(ink - copper) > 1)) continue;
    if (order.indexOf('金') !== order.indexOf('银') + 1) continue;
    if (order[1] === '铜') continue;
    found.push(order.join(''));
  }
  assert.deepEqual(found, [SOLUTIONS.candles.join('')]);
  assert.equal(checkCandles(SOLUTIONS.candles), true);
  assert.equal(checkCandles(['银', '墨', '金', '铜']), false);
});

test('book rules have one subject row', () => {
  const clasps = [2, 3, 4, 1];
  const colors = ['褐', '绛', '青', '白'];
  const found = [];
  for (const subjects of perms(['史录', '星图', '阶咒', '药剂'])) {
    const pos = (name) => subjects.indexOf(name);
    if (colors[pos('药剂')] !== '白') continue;
    if (colors[pos('星图')] === '褐') continue;
    if (pos('星图') !== pos('史录') + 1) continue;
    if (clasps[pos('史录')] !== clasps[pos('星图')] - 1) continue;
    if (clasps[pos('阶咒')] !== clasps[pos('星图')] + 1) continue;
    found.push(subjects.join('-'));
  }
  assert.deepEqual(found, [SOLUTIONS.books.join('-')]);
  assert.equal(checkBooks(SOLUTIONS.books), true);
});

test('potion rules have one ordered recipe', () => {
  const recipes = [];
  for (const a of INGREDIENTS) {
    for (const b of INGREDIENTS) {
      if (b === a) continue;
      for (const c of INGREDIENTS) {
        if (c === a || c === b) continue;
        const seq = [a, b, c];
        if (seq.some((item) => item.id === 'salt_bloom')) continue;
        if (seq.filter((item) => item.mineral).length > 1) continue;
        if (seq.reduce((sum, item) => sum + item.heat, 0) !== 0) continue;
        if (!seq.some((item) => item.id === 'copper_rust')) continue;
        if (seq[0].heat >= 0) continue;
        if (seq[1].mineral) continue;
        const ids = seq.map((item) => item.id);
        if (ids.includes('feather_ash') && ids.includes('honey_crystal')) continue;
        recipes.push(ids.join('>'));
      }
    }
  }
  assert.deepEqual(recipes, [SOLUTIONS.potion.join('>')]);
  assert.equal(checkPotion(SOLUTIONS.potion), true);
  assert.match(potionReaction(['salt_bloom', 'moon_dew', 'candle_tear']), /盐花/);
});

test('dial clues narrow to one phrase, and the last line is required', () => {
  const glyphs = ['月', '烛', '羽', '钥', '钟'];
  function solve(useMid, useFeather) {
    const out = [];
    for (const row of perms(glyphs)) {
      const at = (name) => row.indexOf(name);
      if (at('月') === 0 || at('月') === 4) continue;
      if (!(at('烛') < at('羽') && at('羽') - at('烛') === 2)) continue;
      if (!(at('钥') > at('钟'))) continue;
      if (useMid && !(row[2] === '烛' || row[2] === '钟')) continue;
      if (useFeather && Math.abs(at('羽') - at('钥')) === 1) continue;
      out.push(row.join(''));
    }
    return out;
  }
  assert.equal(solve(false, false).length, 5);
  assert.equal(solve(true, false).length, 2);
  assert.deepEqual(solve(true, true), [SOLUTIONS.dial.join('')]);
  assert.equal(checkDial(SOLUTIONS.dial), true);
});

test('cipher key is the candle aliases and the worked example holds', () => {
  assert.deepEqual(
    SOLUTIONS.candles.map((metal) => CANDLE_ALIAS[metal]),
    SOLUTIONS.cipherKey,
  );
  assert.equal(shiftChar('端', alphabetDelta('月')), '不');
  const cipher = encryptWithKey(SOLUTIONS.cipherPlain, SOLUTIONS.cipherKey);
  assert.equal(decryptWithKey(cipher, SOLUTIONS.cipherKey), SOLUTIONS.cipherPlain);
  assert.equal(checkCipherKey(SOLUTIONS.cipherKey), true);
  assert.equal(checkCipherKey(['月', '羽', '烛', '钟']), false);
  assert.equal(ALPHABET.length, 12);
});

test('taps hit the prop body and near-misses still find a floor', () => {
  const cam = { scale: 1, ox: 40, oy: 60 };
  const candle = { id: 'candle', type: 'candle', x: 4, y: 5, hit: 0.8 };
  const book = { id: 'book', type: 'book', x: 4, y: 5, hit: 0.7, pick: 3 };
  const at = propAnchor(candle, cam);
  assert.equal(pickProp([candle], cam, at.x + 8, at.y - 6).id, 'candle');
  assert.equal(pickProp([candle], cam, at.x + 180, at.y), null);
  assert.equal(pickProp([candle, book], cam, at.x, at.y).id, 'book');
  const grid = [
    [0, 0, 0],
    [0, 1, 1],
    [0, 1, 0],
  ];
  assert.deepEqual(nearestFloor(grid, 1.2, 1.4), { x: 1, y: 1 });
  assert.deepEqual(nearestFloor(grid, 0.6, 1.2), { x: 1, y: 1 });
  assert.equal(nearestFloor(grid, 0.1, 0.1, 0.4), null);
});

test('player look can be swapped for another age and hair', () => {
  assert.equal(PLAYER_LOOK, LOOKS.xiaozhu);
  assert.equal(LOOKS.xiaozhu.age, 'child');
  assert.equal(LOOKS.xiaozhu.hair.style, 'braid');
  assert.ok(LOOKS.xiaozhu.outfit.outer);
  const adult = {
    ...LOOKS.xiaozhu,
    age: 'adult',
    hair: { style: 'tied', color: '#2a1814' },
    ribbon: null,
    outfit: { ...LOOKS.xiaozhu.outfit, kind: 'coat' },
  };
  assert.equal(adult.age, 'adult');
  assert.equal(adult.hair.style, 'tied');
  assert.equal(showsFace('se'), true);
  assert.equal(showsFace('sw'), true);
  assert.equal(showsFace('ne'), false);
  assert.equal(showsFace('nw'), false);
  assert.equal(playerLook('nursery'), LOOKS.toddler);
  assert.equal(playerLook('atrium'), LOOKS.xiaozhu);
  assert.equal(LOOKS.toddler.frameH < LOOKS.xiaozhu.frameH * 0.65, true);
});

function alphabetDelta(ch) {
  return ALPHABET.indexOf(ch);
}

test('level 1 puzzles are observation only and check cleanly', () => {
  const none = {};
  assert.equal(seekCount(none), 0);
  assert.equal(seekDone(none), false);
  const some = { seek_blanket: true, seek_chest: true };
  assert.equal(seekCount(some), 2);
  const all = {};
  for (const id of ['blanket', 'chest', 'curtain', 'crib', 'shelf']) all['seek_' + id] = true;
  assert.equal(seekDone(all), true);
  assert.equal(colorsDone({ red: 'red', blue: 'blue', yellow: 'yellow', green: 'green' }), true);
  assert.equal(colorsDone({ red: 'blue', blue: 'red', yellow: 'yellow', green: 'green' }), false);
  assert.equal(colorsDone({}), false);
  assert.equal(shapesDone({ circle: 'circle', square: 'square', triangle: 'triangle', star: 'star' }), true);
  assert.equal(shapesDone({ circle: 'star', square: 'square', triangle: 'triangle', star: 'circle' }), false);
  assert.equal(colorsDone({ red: 'red', blue: 'blue', yellow: 'yellow' }), false);
  assert.equal(shapesDone({ circle: 'circle' }), false);
  assert.equal(seekCount({ seek_blanket: true, read_tapestry: true }), 1);
});

test('five birthdays share one candle counter and only age 2 is built', () => {
  assert.equal(LEVELS.length, 5);
  assert.deepEqual(LEVELS.map((level) => level.age), [2, 4, 8, 16, 32]);
  assert.equal(CANDLE_TOTAL, 5);
  assert.deepEqual(LEVELS.filter((level) => level.implemented).map((level) => level.id), ['age2']);
  assert.equal(LEVELS[0].room, 'nursery');
  assert.equal(candleCount([]), 0);
  assert.equal(candleCount(['candle_2']), 1);
  const seeks = ROOMS.nursery.props.filter((prop) => prop.action === 'seek').map((prop) => prop.seek).sort();
  assert.deepEqual(seeks, ['blanket', 'chest', 'crib', 'curtain', 'shelf']);
});

test('a miss stays a miss and the right slot glows only after a few tries', () => {
  const placed = { red: 'red' };
  const wrong = judgePlace(placed, 'blue', 'green');
  assert.equal(wrong.ok, false);
  assert.equal(wrong.reason, 'wrong');
  assert.equal(wrong.placed, placed);
  assert.deepEqual(placed, { red: 'red' });
  const empty = judgePlace(placed, null, 'blue');
  assert.equal(empty.reason, 'empty');
  assert.equal(empty.placed, placed);
  const right = judgePlace(placed, 'blue', 'blue');
  assert.equal(right.ok, true);
  assert.notEqual(right.placed, placed);
  assert.equal(right.placed.blue, 'blue');
  assert.equal(right.placed.red, 'red');
  assert.equal(placed.blue, undefined);
  const again = judgePlace(right.placed, 'blue', 'blue');
  assert.equal(again.already, true);
  assert.equal(again.placed, right.placed);
  assert.equal(glowAfterMisses(1, 'blue'), null);
  assert.equal(glowAfterMisses(2, 'blue'), 'blue');
  assert.equal(glowAfterMisses(3, 'yellow'), 'yellow');
  assert.equal(shouldHintSeek(2), false);
  assert.equal(shouldHintSeek(3), true);
  assert.deepEqual(stageProgress('seek', { seek_blanket: true, seek_shelf: true }, {}), { have: 2, total: 5 });
  assert.deepEqual(stageProgress('colors', {}, { colors: { red: 'red', blue: 'blue' } }), { have: 2, total: 4 });
  assert.deepEqual(stageProgress('shapes', {}, { shapes: { star: 'star' } }), { have: 1, total: 4 });
});

const NURSERY_TALKS = [
  'nurseryIntro', 'found_blanket', 'found_chest', 'found_curtain', 'found_crib', 'found_shelf',
  'toysReady', 'colorsClear', 'candleGet', 'momSeek', 'momColors', 'momShapes',
  'rangerTalk', 'potatoTalk', 'slinkyTalk', 'alienTalk', 'armyTalk',
  'pigTalk', 'dinoTalk', 'cowgirlTalk', 'cowboyTalk', 'horseTalk',
];

test('nursery lines stay short and spoken', () => {
  const banned = ['任务', '谜题', '交互', 'interact', 'puzzle'];
  for (const id of NURSERY_TALKS) {
    const lines = DIALOGUES[id];
    assert.ok(lines?.length, id);
    for (const line of lines) {
      assert.ok(line.text.length <= 16, id + ' ' + line.text);
      assert.ok(/[。！？…]$/.test(line.text), line.text);
      if (line.who === '小小烛') assert.ok(line.text.length <= 8, line.text);
      for (const word of banned) assert.equal(line.text.includes(word), false, line.text);
    }
  }
  for (const puzzle of ['seek', 'colors', 'shapes']) {
    assert.equal(HINTS[puzzle].length, 3);
    for (const line of HINTS[puzzle]) {
      assert.ok(line.length <= 20, line);
      for (const word of banned) assert.equal(line.includes(word), false, line);
    }
  }
});

test('service worker lists every file the page needs', () => {
  const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  const needed = [
    'index.html',
    'manifest.webmanifest',
    'css/game.css',
    'js/game/main.js',
    'js/game/pick.js',
    'js/render/character.js',
    'sprites/wife.png',
    'sprites/portrait.png',
    'sprites/silhouette.png',
    'fonts/fusion-pixel-12px-zh_hans.woff2',
    'js/data/world.js',
    'js/data/rooms.js',
    'icons/apple-touch-icon.png',
    'icons/icon-192.png',
    'icons/icon-512.png',
  ];
  assert.match(sw, /xingzhu-escape-v15/);
  for (const file of needed) {
    assert.equal(fs.existsSync(path.join(root, file)), true, file);
    assert.match(sw, new RegExp(file.replace('.', '\\.')));
  }
});
