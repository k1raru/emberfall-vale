// Procedural WebAudio: soft wind pad, footsteps, swings, chimes. No assets.
let ctx = null, master = null, padTimer = 0;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
  } catch { ctx = null; }
}

function tone(freq, dur, type = 'sine', vol = 0.18, slide = 0) {
  if (!ctx) return;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.value = freq;
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), ctx.currentTime + dur);
  g.gain.setValueAtTime(vol, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
  o.connect(g); g.connect(master); o.start(); o.stop(ctx.currentTime + dur);
}

function noise(dur, vol, freq) {
  if (!ctx) return;
  const len = Math.max(1, (ctx.sampleRate * dur) | 0);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq;
  const g = ctx.createGain(); g.gain.value = vol;
  src.connect(f); f.connect(g); g.connect(master); src.start();
}

export const sfx = {
  step() { noise(0.07, 0.05, 420); },
  hoof() { noise(0.06, 0.09, 240); tone(90, 0.08, 'triangle', 0.05); },
  swing() { noise(0.14, 0.14, 1500); },
  hit() { tone(160, 0.12, 'square', 0.1, -70); noise(0.1, 0.12, 700); },
  hurt() { tone(220, 0.2, 'sawtooth', 0.12, -120); },
  pickup() { tone(880, 0.14, 'sine', 0.16); setTimeout(() => tone(1318, 0.2, 'sine', 0.14), 70); },
  herb() { tone(659, 0.16, 'triangle', 0.15); setTimeout(() => tone(988, 0.22, 'triangle', 0.13), 80); },
  quest() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'triangle', 0.16), i * 110)); },
  talk() { tone(440 + Math.random() * 80, 0.09, 'triangle', 0.08); },
  neigh() { tone(620, 0.35, 'sawtooth', 0.06, -260); },
  win() { [392, 523, 659, 784, 1046, 1318].forEach((f, i) => setTimeout(() => tone(f, 0.5, 'triangle', 0.17), i * 150)); },
};

// Gentle two-chord pad that breathes under exploration.
export function updatePad(dt, night) {
  if (!ctx) return;
  padTimer -= dt;
  if (padTimer > 0) return;
  padTimer = 4.2;
  const base = night ? [196, 247, 294] : [262, 330, 392];
  for (const f of base) tone(f, 4.4, 'triangle', 0.028);
  noise(2.5, 0.012, 500);
}
