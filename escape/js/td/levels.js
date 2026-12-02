/**
 * One campaign, five birthdays. Later levels are another waypoint list,
 * a background, and one new helper. Only age 2 is built.
 */

import {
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

const cells = tracePath(WAYPOINTS);
const points = pathPoints(cells);

const enemies = {
  crab: { name: '发条螃蟹', hp: 24, speed: 46, steal: 1, coins: 7, r: 10 },
  clown: { name: '八音盒小丑', hp: 110, speed: 16, steal: 1, coins: 16, r: 13 },
  soldier: { name: '黑兵', hp: 36, speed: 32, steal: 1, coins: 8, r: 10 },
  bear: {
    name: '草莓熊',
    hp: 520,
    speed: 13,
    steal: 1,
    coins: 30,
    r: 16,
    boss: true,
    period: 4.4,
    pause: 0.95,
    heal: 16,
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
  cake: { x: 159, y: 500 },
  heroStart: cellCenter({ x: 16, y: 30 }),
  cakeHp: 5,
  coins: 160,
  hero: { speed: 140, range: 78, damage: 10, cooldown: 0.4, shotSpeed: 220 },
  helpers: [
    {
      id: 'cowboy',
      name: '线仔',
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
      kind: 'slow',
      cost: 45,
      upgradeCost: 30,
      range: 82,
      slow: 0.5,
      up: { slow: 0.34, range: 96 },
    },
  ],
  enemies,
  waves: [
    { banner: '第1波', groups: [{ type: 'crab', count: 4, gap: 1.05 }] },
    { banner: '第2波', groups: [{ type: 'soldier', count: 4, gap: 0.7 }, { type: 'crab', count: 2, gap: 0.85 }] },
    { banner: '第3波', groups: [{ type: 'clown', count: 2, gap: 1.8 }, { type: 'crab', count: 2, gap: 0.9 }] },
    { banner: '第4波', groups: [{ type: 'soldier', count: 4, gap: 0.7 }, { type: 'clown', count: 1, gap: 1.6 }] },
    {
      banner: '草莓熊来了',
      boss: true,
      groups: [{ type: 'bear', count: 1, gap: 0.2 }, { type: 'soldier', count: 2, gap: 0.8 }, { type: 'crab', count: 2, gap: 0.7 }],
    },
  ],
  intro: [
    { who: '线仔', text: '有坏玩具要来偷蛋糕上的蜡烛，帮我守住它！' },
    { who: '线仔', text: '点木头台子，把我们放上去。' },
  ],
  bossLine: '乖哦，把蜡烛给熊熊吧～',
};

export const CAMPAIGN = [
  { id: 'age2', age: 2, name: '两岁', candle: 'age2', implemented: true },
  { id: 'age4', age: 4, name: '四岁', candle: 'age4', implemented: false, newHelper: '新帮手' },
  { id: 'age8', age: 8, name: '八岁', candle: 'age8', implemented: false, newHelper: '新帮手' },
  { id: 'age16', age: 16, name: '十六岁', candle: 'age16', implemented: false, newHelper: '新帮手' },
  { id: 'age32', age: 32, name: '三十二岁', candle: 'age32', implemented: false, newHelper: '新帮手' },
];

export function getLevel(id) {
  return id === 'age2' ? LEVEL1 : null;
}
