// Game state: player, NPCs, wolves, quests, day cycle, particles.
import { LANDMARKS, QUESTS, NPC_LINES } from './config.js';
import { buildWorld, mulberry } from './world.js';

export function newGame(seed = 7) {
  const world = buildWorld(seed);
  const rnd = mulberry(seed * 31 + 5);
  const village = LANDMARKS[0];
  const S = {
    world, time: 0, dayT: 0.32, mode: 'title', // title | play | map | log | win | dead
    cam: { x: village.x, y: village.y, shake: 0 },
    player: {
      x: village.x, y: village.y + 60, vx: 0, vy: 0, face: 1, angle: 0,
      hp: 100, maxHp: 100, stamina: 100, speedMul: 1, damage: 1,
      mounted: false, swing: 0, swingCd: 0, hurtT: 0, stepT: 0, walkPh: 0,
    },
    horse: { x: village.x + 90, y: village.y + 250, face: -1, graze: 0 },
    npcs: [
      { id: 'mira', name: 'Elder Mira', x: village.x - 40, y: village.y - 20, color: '#7a4a8c', home: [village.x - 40, village.y - 20], ph: rnd() * 6 },
      { id: 'bram', name: 'Captain Bram', x: village.x + 150, y: village.y + 90, color: '#4a5a7a', home: [village.x + 150, village.y + 90], ph: rnd() * 6 },
      { id: 'sefa', name: 'Herbalist Sefa', x: village.x - 170, y: village.y + 110, color: '#4a7a4f', home: [village.x - 170, village.y + 110], ph: rnd() * 6 },
      { id: 'tinker', name: 'Tinker Rho', x: 2150, y: 1980, color: '#8c6a3a', home: [2150, 1980], ph: rnd() * 6 },
    ],
    wolves: [], slimes: [], particles: [], floaters: [],
    inv: { shards: 0, herbs: 0, berries: 0, coins: 12 },
    questIdx: 0, questProgress: 0, questState: 'available', // available|active|ready|done
    dialogue: null, toast: null, discovered: new Set(['village']),
    kills: 0, gathered: 0, startedAt: 0,
  };
  // Ash-wolves around the grove road and the north woods.
  for (let i = 0; i < 14; i++) {
    const grove = i < 9;
    S.wolves.push({
      x: grove ? 1500 + rnd() * 700 : 400 + rnd() * 900,
      y: grove ? 650 + rnd() * 600 : 250 + rnd() * 500,
      hp: 3, face: 1, state: 'prowl', t: rnd() * 3, hurtT: 0, lungeCd: 0, ph: rnd() * 6,
    });
  }
  for (let i = 0; i < 10; i++) {
    S.slimes.push({
      x: 900 + rnd() * 2000, y: 500 + rnd() * 1700,
      hp: 2, hop: rnd() * 6, hurtT: 0, t: rnd() * 3,
    });
  }
  return S;
}

export const currentQuest = S => QUESTS[S.questIdx] || null;

export function questTarget(S) {
  const q = currentQuest(S);
  if (!q) return null;
  if (S.questState === 'available' || S.questState === 'ready') {
    const giver = S.npcs.find(n => n.name === q.giver);
    if (q.id === 'herbs' && S.questState === 'ready') {
      const mill = LANDMARKS.find(l => l.id === 'mill');
      return { x: mill.x, y: mill.y, label: 'Old Mill' };
    }
    return giver ? { x: giver.x, y: giver.y, label: giver.name } : null;
  }
  if (q.id === 'shards') {
    const s = S.world.shards.find(s => !s.taken);
    return s ? { x: s.x, y: s.y, label: 'Ember shard' } : null;
  }
  if (q.id === 'wolves') {
    const w = S.wolves.filter(w => w.hp > 0)
      .sort((a, b) => Math.hypot(a.x - S.player.x, a.y - S.player.y)
                    - Math.hypot(b.x - S.player.x, b.y - S.player.y))[0];
    return w ? { x: w.x, y: w.y, label: 'Ash-wolf' } : { x: 1800, y: 900, label: 'Whisper Grove' };
  }
  if (q.id === 'herbs') {
    const h = S.world.herbs.find(h => !h.taken);
    return h ? { x: h.x, y: h.y, label: 'Moonpetal' } : { x: 2750, y: 620, label: 'Silver Falls' };
  }
  if (q.id === 'shrine') {
    const s = LANDMARKS.find(l => l.id === 'shrine');
    return { x: s.x, y: s.y + 90, label: 'Sun Shrine brazier' };
  }
  return null;
}

export function toast(S, text, sub = '') {
  S.toast = { text, sub, t: 4.2 };
}

export function floater(S, x, y, text, color = '#fff') {
  S.floaters.push({ x, y, text, color, t: 1.4 });
}

export function burst(S, x, y, color, n = 14, speed = 130) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.283, v = speed * (0.3 + Math.random() * 0.9);
    S.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40,
      t: 0.5 + Math.random() * 0.6, color, r: 2 + Math.random() * 3,
    });
  }
}

export function talkLines(npc) {
  return NPC_LINES[npc.id] || ['Fine day in the vale.'];
}
