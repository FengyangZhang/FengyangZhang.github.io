/**
 * One campaign, five birthdays. Later levels are another waypoint list,
 * a background, and one new helper. Only age 2 is built.
 */

import {
  BLOCKED,
  COLS,
  ROWS,
  SLOTS,
  TILE,
  WAYPOINTS,
  cellCenter,
  pathPoints,
  polylineLength,
  tracePath,
} from './layout.js';
import { level2Parts } from './level2.js';

const cells = tracePath(WAYPOINTS);
const points = pathPoints(cells);

const enemies = {
  crab: { name: '发条螃蟹', trait: '跑得飞快', hp: 90, speed: 104, steal: 1, coins: 4, r: 10 },
  clown: { name: '八音盒小丑', trait: '又慢又抗打', hp: 420, speed: 34, steal: 1, coins: 9, r: 13 },
  soldier: { name: '黑兵', trait: '成群结队', hp: 210, speed: 72, steal: 1, coins: 5, r: 10 },
  bear: {
    name: '草莓熊',
    trait: '会给同伴回血，还会叫螃蟹来帮忙',
    hp: 6000,
    speed: 34,
    steal: 1,
    coins: 18,
    r: 16,
    boss: true,
    period: 5.2,
    pause: 0,
    heal: 18,
    aura: 70,
  },
};

export const LEVEL1 = {
  id: 'age2',
  age: 2,
  name: '两岁',
  candle: 'age2',
  mapW: COLS * TILE,
  mapH: ROWS * TILE,
  tile: TILE,
  cells,
  points,
  pathLen: polylineLength(points),
  slots: SLOTS.map((slot) => ({ ...slot, ...cellCenter(slot) })),
  cake: { x: 158, y: 528 },
  heroStart: cellCenter({ x: 16, y: 30 }),
  cakeHp: 5,
  coins: 150,
  breakTime: 9,
  blocked: BLOCKED,
  place: '守蛋糕',
  winLine: '第一支蜡烛点着了。',
  guide: ['点地板让她走过去，她会自己扔积木', '点木头台子放帮手'],
  hero: { speed: 240, range: 82, damage: 8, cooldown: 0.5, shotSpeed: 240 },
  helpers: [
    {
      id: 'cowboy',
      name: '线仔',
      blurb: '套索定住一只玩具',
      upgradeText: '套得更久，打得更疼',
      kind: 'lasso',
      cost: 50,
      upgradeCost: 35,
      range: 112,
      damage: 16,
      cooldown: 0.95,
      stun: 0.7,
      shotSpeed: 200,
      up: { damage: 22, stun: 1.05, range: 116 },
    },
    {
      id: 'dino',
      name: '青青',
      blurb: '大吼一声，震伤一片',
      upgradeText: '吼得更响，伤得更重',
      kind: 'roar',
      cost: 55,
      upgradeCost: 40,
      range: 70,
      damage: 16,
      cooldown: 0.95,
      up: { damage: 22, range: 72 },
    },
    {
      id: 'slinky',
      name: '圈圈',
      blurb: '弹簧缠住，让玩具变慢',
      upgradeText: '缠得更紧，罩得更远',
      kind: 'slow',
      cost: 45,
      upgradeCost: 30,
      range: 82,
      slow: 0.62,
      up: { slow: 0.5, range: 96 },
    },
  ],
  enemies,
  waves: [
    {
      banner: '第1波 · 小螃蟹',
      groups: [
        { type: 'crab', count: 3, gap: 1.4 },
        { type: 'crab', count: 3, gap: 1.15, pause: 2.6 },
      ],
    },
    {
      banner: '第2波 · 小丑',
      groups: [
        { type: 'clown', count: 1, gap: 0.2 },
        { type: 'clown', count: 1, gap: 0.2, pause: 4.2 },
      ],
    },
    {
      banner: '第3波 · 小兵',
      groups: [
        { type: 'soldier', count: 3, gap: 0.55 },
        { type: 'soldier', count: 3, gap: 0.5, pause: 2.6 },
      ],
    },
    {
      banner: '第4波 · 一起来',
      groups: [
        { type: 'soldier', count: 6, gap: 0.36 },
        { type: 'crab', count: 3, gap: 0.36, pause: 1.1 },
        { type: 'clown', count: 1, gap: 0.2, pause: 1.4 },
        { type: 'soldier', count: 4, gap: 0.34, pause: 1.15 },
      ],
    },
    {
      banner: '草莓熊来了',
      boss: true,
      groups: [
        { type: 'crab', count: 6, gap: 0.22 },
        { type: 'soldier', count: 5, gap: 0.32, pause: 1.4 },
        { type: 'crab', count: 4, gap: 0.28, pause: 0.7 },
        { type: 'bear', count: 1, gap: 0.2, pause: 1.4 },
        { type: 'soldier', count: 3, gap: 0.34, pause: 1.0 },
        { type: 'crab', count: 3, gap: 0.3, pause: 0.8 },
      ],
    },
  ],
  intro: [
    { who: '线仔', text: '有坏玩具要来吃蛋糕，帮我守住它！' },
    { who: '线仔', text: '点木头台子，把我们放上去。' },
  ],
  bossLine: '乖哦，蛋糕分熊熊一口吧～',
};

const room2 = level2Parts();

export const LEVEL2 = {
  id: 'age4',
  age: 4,
  name: '四岁',
  candle: 'age4',
  mapKey: 'map2',
  heroSprite: 'girl4',
  heroSingle: true,
  mapW: room2.mapW,
  mapH: room2.mapH,
  tile: room2.tile,
  cells: room2.cells,
  points: room2.points,
  pathLen: room2.pathLen,
  slots: room2.slots,
  blocked: room2.blocked,
  cake: room2.cake,
  heroStart: room2.heroStart,
  cakeHp: 5,
  coins: 150,
  breakTime: 9,
  place: '幼儿园',
  winLine: '第二支蜡烛点着了。',
  guide: ['点地板，她会跑过去，积木扔得更远', '点木头台子放帮手'],
  pathColors: ['#f0d7a8', '#e7d3a4', '#f6e4c0', '#dcc896', '#efe0bf', '#e4cda0'],
  hero: { speed: 250, range: 118, damage: 9, cooldown: 0.48, shotSpeed: 300, coinMult: 2 },
  helpers: [
    ...LEVEL1.helpers,
    {
      id: 'blocks',
      name: '木木',
      blurb: '积木一下打中两个',
      upgradeText: '砸得更疼，能打中三个',
      kind: 'pierce',
      cost: 50,
      upgradeCost: 36,
      range: 100,
      damage: 14,
      cooldown: 1.05,
      shotSpeed: 220,
      pierce: 2,
      up: { damage: 20, pierce: 3, range: 108 },
    },
  ],
  enemies: {
    drone: { name: '小无人机', trait: '飞得快，弹簧不太缠得住', hp: 100, speed: 120, steal: 1, coins: 4, r: 9, air: true },
    tank: { name: '失控的遥控坦克', trait: '又慢又硬，打它不太疼', hp: 560, speed: 28, steal: 1, coins: 9, r: 13, armor: 0.75 },
    robot: { name: '电子机器人', trait: '成群结队走过来', hp: 250, speed: 64, steal: 1, coins: 5, r: 11 },
    dong: {
      name: '咚咚',
      trait: '会给同伴加油，还会叫无人机来',
      hp: 7600,
      speed: 30,
      steal: 1,
      coins: 18,
      r: 18,
      boss: true,
      period: 5.4,
      pause: 0,
      heal: 20,
      aura: 72,
      summon: 'drone',
    },
  },
  waves: [
    {
      banner: '第1波 · 无人机',
      groups: [
        { type: 'drone', count: 3, gap: 1.3 },
        { type: 'drone', count: 3, gap: 1.1, pause: 2.4 },
      ],
    },
    {
      banner: '第2波 · 坦克',
      groups: [
        { type: 'tank', count: 1, gap: 0.2 },
        { type: 'tank', count: 1, gap: 0.2, pause: 4.2 },
      ],
    },
    {
      banner: '第3波 · 机器人',
      groups: [
        { type: 'robot', count: 3, gap: 0.55 },
        { type: 'robot', count: 3, gap: 0.5, pause: 2.5 },
      ],
    },
    {
      banner: '第4波 · 一起来',
      groups: [
        { type: 'robot', count: 6, gap: 0.36 },
        { type: 'drone', count: 3, gap: 0.34, pause: 1.0 },
        { type: 'tank', count: 1, gap: 0.2, pause: 1.3 },
        { type: 'robot', count: 4, gap: 0.34, pause: 1.1 },
      ],
    },
    {
      banner: '咚咚来啦',
      boss: true,
      groups: [
        { type: 'drone', count: 5, gap: 0.24 },
        { type: 'robot', count: 4, gap: 0.32, pause: 1.2 },
        { type: 'drone', count: 3, gap: 0.28, pause: 0.7 },
        { type: 'dong', count: 1, gap: 0.2, pause: 1.3 },
        { type: 'robot', count: 3, gap: 0.34, pause: 0.9 },
        { type: 'drone', count: 2, gap: 0.3, pause: 0.7 },
      ],
    },
  ],
  intro: [
    { who: '木木', text: '四岁啦。幼儿园里也有坏玩具要吃蛋糕。' },
    { who: '木木', text: '我是木木。积木一下能砸中两个。' },
    { who: '线仔', text: '点木头台子，把我们放上去。' },
  ],
  bossLine: '蛋糕亮晶晶的，分我一口嘛。',
};

export const CAMPAIGN = [
  { id: 'age2', age: 2, name: '两岁', candle: 'age2', implemented: true },
  { id: 'age4', age: 4, name: '四岁', candle: 'age4', implemented: true, newHelper: '木木' },
  { id: 'age8', age: 8, name: '八岁', candle: 'age8', implemented: false, newHelper: '新帮手' },
  { id: 'age16', age: 16, name: '十六岁', candle: 'age16', implemented: false, newHelper: '新帮手' },
  { id: 'age32', age: 32, name: '三十二岁', candle: 'age32', implemented: false, newHelper: '新帮手' },
];

export function getLevel(id) {
  if (id === 'age2') return LEVEL1;
  if (id === 'age4') return LEVEL2;
  return null;
}
