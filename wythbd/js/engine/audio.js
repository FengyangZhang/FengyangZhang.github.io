/** Tiny synthesized effects. On until the player hits mute. */

const SOUND_KEY = 'xingzhu-wythbd-sound';

export function createAudio() {
  let enabled = true;
  try {
    const stored = localStorage.getItem(SOUND_KEY);
    if (stored === '0') enabled = false;
    if (stored === '1') enabled = true;
  } catch {
    enabled = true;
  }
  let ctx = null;
  let pad = null;
  let music = true;
  let lastStep = 0;
  let voices = 0;
  const recent = {};

  function context() {
    try {
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        ctx = new AC();
      }
      if (ctx.state === 'suspended') ctx.resume();
      return ctx;
    } catch {
      return null;
    }
  }

  function tone(freq, dur, type, gain, wobble) {
    const ac = context();
    if (!ac || !enabled || voices >= 5) return;
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = type;
    const drift = wobble ? 0.94 + Math.random() * 0.12 : 1;
    o.frequency.value = freq * drift;
    g.gain.setValueAtTime(gain, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
    o.connect(g);
    g.connect(ac.destination);
    voices += 1;
    o.onended = () => {
      voices = Math.max(0, voices - 1);
    };
    o.start();
    o.stop(ac.currentTime + dur);
  }

  function allow(name, gap) {
    const now = performance.now();
    if (now - (recent[name] || 0) < gap) return false;
    recent[name] = now;
    return true;
  }

  function buzz(ms) {
    if (!enabled) return;
    try {
      navigator.vibrate?.(ms);
    } catch {
      /* this browser has no vibration */
    }
  }

  function startPad() {
    const ac = context();
    if (!ac || pad) return;
    const g = ac.createGain();
    g.gain.value = 0.015;
    const a = ac.createOscillator();
    const b = ac.createOscillator();
    a.type = 'sine';
    b.type = 'sine';
    a.frequency.value = 98;
    b.frequency.value = 146.8;
    a.connect(g);
    b.connect(g);
    g.connect(ac.destination);
    a.start();
    b.start();
    pad = { a, b, g };
  }

  function stopPad() {
    if (!pad) return;
    try {
      pad.a.stop();
      pad.b.stop();
    } catch {
      /* already stopped */
    }
    pad = null;
  }

  return {
    get enabled() {
      return enabled;
    },
    setEnabled(next) {
      enabled = !!next;
      try {
        localStorage.setItem(SOUND_KEY, enabled ? '1' : '0');
      } catch {
        /* ignore */
      }
      if (enabled) {
        context();
        if (music) startPad();
      } else {
        stopPad();
      }
      return enabled;
    },
    toggle() {
      return this.setEnabled(!enabled);
    },
    /** Tower defense stays quiet. The older rooms still use the soft pad. */
    noPad() {
      music = false;
      stopPad();
    },
    unlock() {
      if (!enabled) return;
      context();
      if (music) startPad();
    },
    step() {
      if (!enabled) return;
      const now = performance.now();
      if (now - lastStep < 180) return;
      lastStep = now;
      const ac = context();
      if (!ac) return;
      const frames = Math.floor(ac.sampleRate * 0.045);
      const buffer = ac.createBuffer(1, frames, ac.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < frames; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
      const src = ac.createBufferSource();
      const g = ac.createGain();
      const filter = ac.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      src.buffer = buffer;
      g.gain.value = 0.08;
      src.connect(filter);
      filter.connect(g);
      g.connect(ac.destination);
      src.start();
    },
    tick() {
      tone(660, 0.06, 'sine', 0.03);
    },
    success() {
      tone(523, 0.12, 'sine', 0.04);
      setTimeout(() => tone(659, 0.12, 'sine', 0.04), 110);
      setTimeout(() => tone(784, 0.2, 'sine', 0.045), 220);
    },
    fail() {
      tone(196, 0.18, 'triangle', 0.04);
    },
    /** Cheerful little chime for a correct tap. */
    chime() {
      tone(523, 0.09, 'sine', 0.06);
      setTimeout(() => tone(659, 0.09, 'sine', 0.055), 80);
      setTimeout(() => tone(784, 0.16, 'triangle', 0.05), 160);
    },
    /** Soft boop when something slides back. */
    boop() {
      tone(247, 0.1, 'sine', 0.05);
      setTimeout(() => tone(175, 0.14, 'triangle', 0.04), 70);
    },
    /** Tiny tick so an empty tap still answers. */
    pop() {
      tone(520, 0.045, 'sine', 0.025);
    },
    /** Stage-complete arpeggio. */
    cheer() {
      tone(523, 0.1, 'sine', 0.06);
      setTimeout(() => tone(659, 0.1, 'sine', 0.055), 90);
      setTimeout(() => tone(784, 0.1, 'sine', 0.055), 180);
      setTimeout(() => tone(1046, 0.22, 'triangle', 0.05), 270);
    },
    hit() {
      if (!allow('hit', 45)) return;
      tone(620, 0.04, 'square', 0.012, true);
    },
    coin() {
      if (!allow('coin', 40)) return;
      tone(880, 0.05, 'sine', 0.03, true);
      setTimeout(() => tone(1174, 0.06, 'sine', 0.022, true), 40);
    },
    alarm() {
      tone(196, 0.14, 'triangle', 0.04);
    },
    roar() {
      tone(150, 0.12, 'sawtooth', 0.025);
    },
    wave() {
      tone(523, 0.08, 'sine', 0.035);
      setTimeout(() => tone(659, 0.1, 'sine', 0.03), 80);
    },
    place() {
      tone(392, 0.05, 'sine', 0.03, true);
      setTimeout(() => tone(587, 0.07, 'sine', 0.028, true), 50);
    },
    upgrade() {
      tone(494, 0.07, 'sine', 0.032);
      setTimeout(() => tone(740, 0.1, 'triangle', 0.03), 70);
    },
    shot() {
      if (!allow('shot', 70)) return;
      tone(740, 0.03, 'square', 0.01, true);
    },
    defeat() {
      if (!allow('defeat', 60)) return;
      tone(330, 0.06, 'triangle', 0.02, true);
    },
    boss() {
      this.bossSpawn();
    },
    /** Heavy footsteps when a boss walks onto the map. Phone speakers still hear the mid-low punch. */
    bossSpawn() {
      if (!enabled) return;
      if (!allow('bossSpawn', 400)) return;
      const ac = context();
      if (!ac) return;
      const t0 = ac.currentTime;
      const steps = [
        { at: 0, from: 88, to: 32, gain: 0.18 },
        { at: 0.28, from: 74, to: 30, gain: 0.16 },
        { at: 0.56, from: 58, to: 28, gain: 0.15 },
      ];
      for (const step of steps) {
        const when = t0 + step.at;
        const thud = ac.createOscillator();
        const thudGain = ac.createGain();
        thud.type = 'sine';
        thud.frequency.setValueAtTime(step.from, when);
        thud.frequency.exponentialRampToValueAtTime(step.to, when + 0.22);
        thudGain.gain.setValueAtTime(0.0001, when);
        thudGain.gain.exponentialRampToValueAtTime(step.gain, when + 0.012);
        thudGain.gain.exponentialRampToValueAtTime(0.0001, when + 0.28);
        thud.connect(thudGain);
        thudGain.connect(ac.destination);
        thud.start(when);
        thud.stop(when + 0.3);

        const punch = ac.createOscillator();
        const punchGain = ac.createGain();
        punch.type = 'triangle';
        punch.frequency.setValueAtTime(148, when);
        punch.frequency.exponentialRampToValueAtTime(118, when + 0.09);
        punchGain.gain.setValueAtTime(0.0001, when);
        punchGain.gain.exponentialRampToValueAtTime(0.08, when + 0.008);
        punchGain.gain.exponentialRampToValueAtTime(0.0001, when + 0.13);
        punch.connect(punchGain);
        punchGain.connect(ac.destination);
        punch.start(when);
        punch.stop(when + 0.14);

        const frames = Math.floor(ac.sampleRate * 0.16);
        const buffer = ac.createBuffer(1, frames, ac.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < frames; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
        const noise = ac.createBufferSource();
        const filter = ac.createBiquadFilter();
        const noiseGain = ac.createGain();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(220, when);
        filter.frequency.exponentialRampToValueAtTime(90, when + 0.16);
        noise.buffer = buffer;
        noiseGain.gain.setValueAtTime(0.11, when);
        noiseGain.gain.exponentialRampToValueAtTime(0.0001, when + 0.16);
        noise.connect(filter);
        filter.connect(noiseGain);
        noiseGain.connect(ac.destination);
        noise.start(when);
      }
      buzz([36, 50, 42, 50, 48]);
    },
    bossDown() {
      tone(196, 0.1, 'triangle', 0.035);
      setTimeout(() => tone(262, 0.1, 'sine', 0.032), 100);
      setTimeout(() => tone(392, 0.18, 'triangle', 0.03), 200);
      buzz(28);
    },
    clear() {
      tone(523, 0.07, 'sine', 0.03);
      setTimeout(() => tone(659, 0.08, 'sine', 0.028), 70);
      setTimeout(() => tone(784, 0.12, 'sine', 0.026), 140);
    },
    freeze() {
      tone(988, 0.08, 'sine', 0.025);
      setTimeout(() => tone(1318, 0.12, 'triangle', 0.02), 60);
    },
    rage() {
      tone(196, 0.08, 'square', 0.02);
      setTimeout(() => tone(294, 0.1, 'square', 0.018), 70);
      setTimeout(() => tone(392, 0.12, 'triangle', 0.02), 140);
      buzz(12);
    },
    whoosh() {
      if (!allow('whoosh', 90)) return;
      tone(240, 0.07, 'sine', 0.02, true);
    },
    grow() {
      tone(392, 0.1, 'sine', 0.03);
      setTimeout(() => tone(523, 0.1, 'sine', 0.03), 90);
      setTimeout(() => tone(659, 0.12, 'sine', 0.028), 180);
      setTimeout(() => tone(784, 0.18, 'triangle', 0.026), 280);
    },
    fanfare() {
      tone(523, 0.12, 'sine', 0.035);
      setTimeout(() => tone(659, 0.12, 'sine', 0.032), 120);
      setTimeout(() => tone(784, 0.12, 'sine', 0.032), 240);
      setTimeout(() => tone(1046, 0.28, 'triangle', 0.03), 360);
    },
    unlockChime() {
      tone(659, 0.08, 'sine', 0.03);
      setTimeout(() => tone(880, 0.14, 'triangle', 0.028), 90);
    },
    chomp() {
      tone(160, 0.08, 'triangle', 0.04);
      setTimeout(() => tone(110, 0.12, 'sine', 0.03), 50);
      buzz(24);
    },
  };
}
