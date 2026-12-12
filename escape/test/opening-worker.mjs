import { parentPort, workerData } from 'node:worker_threads';

import { pointAlong } from '../js/td/layout.js';
import { getLevel } from '../js/td/levels.js';
import { createMatch, moveHero, placeTower, startWave, step, upgradeTower } from '../js/td/sim.js';

function openingResult(level, assign, mode) {
  const state = createMatch(level, { intro: false, quiet: true });
  for (const [slot, id] of assign) {
    if (!placeTower(state, level, slot, id)) return { phase: 'invalid', wave: 0, label: '' };
  }
  const camp = pointAlong(level.points, level.pathLen * 0.78);
  let guard = 0;
  while (state.phase !== 'won' && state.phase !== 'lost' && guard < 12000) {
    if (state.phase === 'build') startWave(state, level);
    for (const tower of state.towers) upgradeTower(state, level, tower.slotId);
    if (mode === 'chase') {
      let lead = null;
      for (const enemy of state.enemies) if (!lead || enemy.dist > lead.dist) lead = enemy;
      if (lead) {
        const at = pointAlong(level.points, Math.max(0, lead.dist - 16));
        moveHero(state, level, at.x, at.y + 6);
      }
    } else {
      moveHero(state, level, camp.x, camp.y + 8);
    }
    step(state, level, 0.05);
    guard += 1;
  }
  return {
    phase: state.phase,
    wave: state.wave + (state.phase === 'won' ? 0 : 1),
    label: assign.map(([slot, id]) => slot + id[0]).join(' '),
  };
}

const level = getLevel(workerData.levelId || 'age2');
const best = { wave: 0, phase: 'lost', label: '' };
let wins = 0;
for (const job of workerData.jobs) {
  const assign = job.slots.map((slot, index) => [slot, job.load[index]]);
  for (const mode of ['chase', 'camp']) {
    const result = openingResult(level, assign, mode);
    if (result.phase === 'won') wins += 1;
    if (result.phase === 'won' || result.wave > best.wave) {
      best.wave = result.wave;
      best.phase = result.phase;
      best.label = result.label + ' ' + mode;
    }
  }
}

parentPort.postMessage({ wins, best });
