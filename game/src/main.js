// Emberfall Vale — game loop, movement, combat, quests, dialogue, shots.
import { VIEW_W, VIEW_H, LANDMARKS, QUESTS } from './config.js';
import { collide } from './world.js';
import { newGame, currentQuest, toast, floater, burst, talkLines } from './state.js';
import { renderWorld } from './render.js';
import { drawHud, drawMap, drawQuestLog, drawTitle, drawEnd } from './hud.js';
import { initInput, endFrame, down, hit, mouse } from './input.js';
import { initAudio, sfx, updatePad } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = parseInt(params.get('seed') || '7', 10) || 7;
let S = newGame(seed);
S.elapsed = 0;
S.shrineLit = false;
S.prompt = null;

initInput(canvas, initAudio);

// ---- staged screenshot scenes (?shot=title|village|grove|map|shrine) ----
function stageShot(name) {
  S.mode = 'play';
  S.questState = 'active';
  if (name === 'title') { S.mode = 'title'; S.cam.x = 760; S.cam.y = 1680; }
  if (name === 'village') {
    S.player.x = 700; S.player.y = 1810; S.inv.shards = 3;
    S.questProgress = 3; S.dayT = 0.34;
  }
  if (name === 'grove') {
    S.questIdx = 1; S.questProgress = 2; S.inv.shards = 6;
    S.player.x = 1760; S.player.y = 940; S.player.mounted = false;
    S.player.hp = 88;
    S.discovered.add('grove');
    S.wolves.forEach((w, i) => {
      if (i < 4) { w.x = 1430 + i * 210; w.y = 720 + (i % 2) * 330; w.state = 'prowl'; }
      else { w.x = 400 + i * 60; w.y = 300; }
    });
    S.dayT = 0.42;
  }
  if (name === 'falls') {
    S.questIdx = 2; S.questProgress = 2; S.inv.herbs = 2; S.inv.shards = 9;
    S.player.x = 2560; S.player.y = 760; S.player.mounted = true;
    S.discovered = new Set(LANDMARKS.map(l => l.id));
    S.dayT = 0.3;
  }
  if (name === 'map') {
    S.questIdx = 1; S.questProgress = 2;
    S.player.x = 1250; S.player.y = 1450;
    S.discovered = new Set(['village', 'mill', 'grove', 'watch', 'falls']);
    S.mode = 'map';
  }
  if (name === 'shrine') {
    S.questIdx = 3; S.shrineLit = true; S.inv.shards = 14;
    S.discovered = new Set(LANDMARKS.map(l => l.id));
    S.player.x = 2880; S.player.y = 2090; S.dayT = 0.68;
  }
  S.cam.x = S.player.x; S.cam.y = S.player.y;
  if (name === 'title') { S.cam.x = 760; S.cam.y = 1680; }
}
const shot = params.get('shot');
if (shot) stageShot(shot);

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

function startPlay() {
  if (S.mode === 'title') {
    S.mode = 'play';
    toast(S, '✦ Emberfall Vale', 'Speak with Elder Mira — follow the !');
    sfx.quest();
  }
}

function reset(full) {
  const keep = full ? null : { questIdx: S.questIdx, inv: S.inv };
  S = newGame(seed);
  S.elapsed = 0; S.shrineLit = false; S.prompt = null;
  S.mode = 'play';
  if (keep) {
    S.questIdx = keep.questIdx; S.inv = keep.inv;
    S.questState = S.questIdx >= QUESTS.length ? 'done' : 'available';
  }
  toast(S, full ? '✦ A new morning in the vale' : 'You wake in the village square',
    full ? 'Speak with Elder Mira' : 'Bramble looks very pleased with himself.');
}

function completeQuest() {
  const q = currentQuest(S);
  sfx.quest();
  burst(S, S.player.x, S.player.y - 30, '#ffd23a', 30, 190);
  if (q.id === 'shards') S.player.speedMul = 1.15;
  if (q.id === 'wolves') S.player.damage = 2;
  if (q.id === 'herbs') { S.player.maxHp += 40; S.player.hp = S.player.maxHp; }
  toast(S, `✓ Quest complete: ${q.title}`, q.reward);
  S.questIdx++;
  S.questProgress = 0;
  S.questState = S.questIdx >= QUESTS.length ? 'done' : 'available';
  if (q.id === 'shrine') {
    S.shrineLit = true;
    S.mode = 'win';
    sfx.win();
  }
}

function talkTo(npc) {
  const q = currentQuest(S);
  const lines = [];
  if (q && q.giver === npc.name && S.questState === 'available') {
    lines.push(`${q.title}: ${q.text}`, 'The gold route on your map (M) will guide you. Go well, Wren.');
    S.dialogue = { name: npc.name, lines, i: 0, text: lines[0], onDone: () => {
      S.questState = 'active';
      toast(S, `✦ New task: ${q.title}`, q.text);
      sfx.quest();
    } };
  } else if (q && q.giver === npc.name && S.questState === 'ready' && q.id !== 'herbs') {
    lines.push('You did it! The vale breathes easier already.', q.reward);
    S.dialogue = { name: npc.name, lines, i: 0, text: lines[0], onDone: completeQuest };
  } else {
    const pool = talkLines(npc);
    lines.push(pool[(Math.random() * pool.length) | 0]);
    if (q && S.questState === 'active') lines.push(`Your task: ${q.title} — ${S.questProgress}/${q.need}.`);
    S.dialogue = { name: npc.name, lines, i: 0, text: lines[0], onDone: null };
  }
  sfx.talk();
}

function advanceDialogue() {
  const d = S.dialogue;
  if (!d) return;
  d.i++;
  if (d.i >= d.lines.length) {
    S.dialogue = null;
    if (d.onDone) d.onDone();
  } else {
    d.text = d.lines[d.i];
    sfx.talk();
  }
}

function nearestInteract() {
  const p = S.player;
  let best = null, bd = 86;
  for (const n of S.npcs) {
    const d = dist(p, n);
    if (d < bd) { bd = d; best = { kind: 'npc', obj: n, label: `E — Talk to ${n.name}` }; }
  }
  for (const s of S.world.shards) {
    if (s.taken) continue;
    const d = dist(p, s);
    if (d < 62 && d < bd + 30) best = { kind: 'shard', obj: s, label: 'E — Gather ember shard ◆' };
  }
  for (const h of S.world.herbs) {
    if (h.taken) continue;
    const d = dist(p, h);
    if (d < 62) best = { kind: 'herb', obj: h, label: 'E — Pick moonpetal ❀' };
  }
  for (const b of S.world.berries) {
    if (b.taken) continue;
    const d = dist(p, b);
    if (d < 70) best = { kind: 'berry', obj: b, label: 'E — Eat berries (+25 ♥)' };
  }
  const shrine = LANDMARKS.find(l => l.id === 'shrine');
  const q = currentQuest(S);
  if (q && q.id === 'shrine' && S.questState === 'active'
      && Math.hypot(p.x - shrine.x, p.y - (shrine.y + 92)) < 110) {
    best = { kind: 'brazier', obj: shrine, label: 'E — Light the Sun Shrine ☀' };
  }
  const mill = LANDMARKS.find(l => l.id === 'mill');
  if (q && q.id === 'herbs' && S.questState === 'ready' && dist(p, mill) < 150) {
    best = { kind: 'mill', obj: mill, label: 'E — Deliver moonpetals to the mill' };
  }
  return best;
}

function doInteract(it) {
  const p = S.player;
  if (!it) return;
  if (it.kind === 'npc') talkTo(it.obj);
  if (it.kind === 'shard') {
    it.obj.taken = true;
    S.inv.shards++; S.gathered++;
    floater(S, p.x, p.y - 56, '+1 ◆ ember shard', '#ffb03a');
    burst(S, it.obj.x, it.obj.y, '#ff7a2f', 16, 120);
    sfx.pickup();
    const q = currentQuest(S);
    if (q && q.id === 'shards' && S.questState === 'active') {
      S.questProgress = Math.min(q.need, S.inv.shards);
      if (S.questProgress >= q.need) {
        S.questState = 'ready';
        toast(S, '◆ Shards gathered!', 'Return to Elder Mira in the village.');
      }
    }
  }
  if (it.kind === 'herb') {
    it.obj.taken = true;
    S.inv.herbs++; S.gathered++;
    floater(S, p.x, p.y - 56, '+1 ❀ moonpetal', '#dfe9ff');
    burst(S, it.obj.x, it.obj.y, '#bcd4ff', 14, 100);
    sfx.herb();
    const q = currentQuest(S);
    if (q && q.id === 'herbs' && S.questState === 'active') {
      S.questProgress = Math.min(q.need, S.questProgress + 1);
      if (S.questProgress >= q.need) {
        S.questState = 'ready';
        toast(S, '❀ Moonpetals picked!', 'Carry them west to the Old Mill.');
      }
    }
  }
  if (it.kind === 'berry') {
    it.obj.taken = true; it.obj.regrow = 45;
    p.hp = Math.min(p.maxHp, p.hp + 25);
    floater(S, p.x, p.y - 56, '+25 ♥', '#ff8fab');
    sfx.herb();
  }
  if (it.kind === 'brazier') {
    S.shrineLit = true;
    burst(S, it.obj.x, it.obj.y + 60, '#ffd23a', 60, 260);
    S.cam.shake = 6;
    completeQuest();
  }
  if (it.kind === 'mill') {
    toast(S, 'The miller grinds the petals to silver dust…', '');
    setTimeout(() => { if (S.questState === 'ready') completeQuest(); }, 600);
    S.questState = 'delivering';
  }
}

function swing() {
  const p = S.player;
  if (p.swingCd > 0 || S.dialogue) return;
  p.swing = 0.22; p.swingCd = 0.38;
  sfx.swing();
  const reach = 86;
  const hitTest = e => {
    const d = dist(p, e);
    if (d > reach) return false;
    const a = Math.atan2(e.y - p.y, e.x - p.x);
    let da = Math.abs(a - p.angle);
    if (da > Math.PI) da = Math.PI * 2 - da;
    return da < 1.25 || d < 44;
  };
  for (const w of S.wolves) {
    if (w.hp > 0 && hitTest(w)) damageEnemy(w, 'wolf');
  }
  for (const s of S.slimes) {
    if (s.hp > 0 && hitTest(s)) damageEnemy(s, 'slime');
  }
}

function damageEnemy(e, kind) {
  e.hp -= S.player.damage;
  e.hurtT = 0.25;
  const a = Math.atan2(e.y - S.player.y, e.x - S.player.x);
  e.x += Math.cos(a) * 34; e.y += Math.sin(a) * 34;
  burst(S, e.x, e.y - 10, kind === 'wolf' ? '#9aa2b0' : '#7fe0a8', 12, 130);
  sfx.hit();
  if (e.hp <= 0) {
    burst(S, e.x, e.y - 10, '#ffd23a', 26, 180);
    if (kind === 'wolf') {
      S.kills++;
      floater(S, e.x, e.y - 50, 'Wolf driven off!', '#ffe9a8');
      const q = currentQuest(S);
      if (q && q.id === 'wolves' && S.questState === 'active') {
        S.questProgress = Math.min(q.need, S.questProgress + 1);
        if (S.questProgress >= q.need) {
          S.questState = 'ready';
          toast(S, '🐺 The grove road is safe!', 'Report back to Captain Bram.');
        }
      }
    } else {
      floater(S, e.x, e.y - 50, '+6 coins', '#ffd23a');
      S.inv.coins += 6;
    }
  }
}

function hurtPlayer(dmg, from) {
  const p = S.player;
  if (p.hurtT > 0) return;
  p.hp -= dmg; p.hurtT = 0.7; S.cam.shake = 7;
  const a = Math.atan2(p.y - from.y, p.x - from.x);
  p.x += Math.cos(a) * 40; p.y += Math.sin(a) * 40;
  burst(S, p.x, p.y - 20, '#e05252', 14, 140);
  floater(S, p.x, p.y - 64, `-${dmg} ♥`, '#ff8a8a');
  sfx.hurt();
  if (p.hp <= 0) { p.hp = 0; S.mode = 'dead'; }
}

function update(dt) {
  S.time += dt;
  if (S.toast) { S.toast.t -= dt; if (S.toast.t <= 0) S.toast = null; }
  for (const pt of S.particles) {
    pt.t -= dt; pt.x += pt.vx * dt; pt.y += pt.vy * dt;
    pt.vy += 260 * dt; pt.vx *= 0.96;
  }
  S.particles = S.particles.filter(p => p.t > 0);
  for (const f of S.floaters) { f.t -= dt; f.y -= 34 * dt; }
  S.floaters = S.floaters.filter(f => f.t > 0);

  if (S.mode === 'title') {
    S.cam.x = 760 + Math.sin(S.time * 0.07) * 260;
    S.cam.y = 1680 + Math.cos(S.time * 0.05) * 120;
    if (hit('Enter', 'Space') || mouse.clicked) startPlay();
    return;
  }
  if (S.mode === 'win' || S.mode === 'dead') {
    if (hit('Enter', 'Space') || mouse.clicked) reset(S.mode === 'win');
    return;
  }
  if (hit('KeyM')) S.mode = S.mode === 'map' ? 'play' : 'map';
  if (hit('KeyQ')) S.mode = S.mode === 'log' ? 'play' : 'log';
  if (hit('Escape')) S.mode = 'play';
  if (S.mode !== 'play') return;

  S.elapsed += dt;
  S.dayT = (S.dayT + dt / 420) % 1; // a full day in 7 minutes
  updatePad(dt, S.dayT > 0.72 || S.dayT < 0.2);
  const p = S.player;

  if (S.dialogue) {
    if (hit('KeyE', 'Enter', 'Space') || mouse.clicked) advanceDialogue();
    p.vx = 0; p.vy = 0;
    updateCamera(dt);
    return;
  }

  // Movement.
  let mx = (down('KeyD', 'ArrowRight') ? 1 : 0) - (down('KeyA', 'ArrowLeft') ? 1 : 0);
  let my = (down('KeyS', 'ArrowDown') ? 1 : 0) - (down('KeyW', 'ArrowUp') ? 1 : 0);
  const len = Math.hypot(mx, my);
  if (len > 0) { mx /= len; my /= len; }
  const sprinting = down('ShiftLeft', 'ShiftRight') && len > 0 && p.stamina > 1 && !p.mounted;
  if (sprinting) p.stamina = Math.max(0, p.stamina - 26 * dt);
  else p.stamina = Math.min(100, p.stamina + (len > 0 ? 9 : 20) * dt);
  const base = p.mounted ? 430 : 235 * p.speedMul;
  const speed = base * (sprinting ? 1.55 : 1);
  p.vx = mx * speed; p.vy = my * speed;
  p.x += p.vx * dt; p.y += p.vy * dt;
  collide(S.world, p, p.mounted ? 26 : 16);
  if (mx !== 0) p.face = mx > 0 ? 1 : -1;
  if (len > 0) {
    p.angle = Math.atan2(my, mx);
    p.walkPh += dt * (p.mounted ? 13 : sprinting ? 13 : 9.5);
    p.stepT -= dt;
    if (p.stepT <= 0) { p.stepT = p.mounted ? 0.24 : 0.34; p.mounted ? sfx.hoof() : sfx.step(); }
  }
  // Aim with the mouse for swings.
  const wx = mouse.x + S.cam.x - VIEW_W / 2;
  const wy = mouse.y + S.cam.y - VIEW_H / 2;
  if (mouse.down || mouse.clicked) p.angle = Math.atan2(wy - p.y, wx - p.x);
  if (mouse.clicked || hit('Space')) swing();
  p.swing = Math.max(0, p.swing - dt);
  p.swingCd = Math.max(0, p.swingCd - dt);
  p.hurtT = Math.max(0, p.hurtT - dt);

  // Mount / dismount.
  if (hit('KeyF')) {
    if (p.mounted) {
      p.mounted = false;
      S.horse.x = p.x + 40; S.horse.y = p.y + 24;
      toast(S, 'You leave Bramble to graze.', 'Press F near him to ride again.');
    } else if (dist(p, S.horse) < 110) {
      p.mounted = true;
      sfx.neigh();
      toast(S, '🐴 Riding Bramble', 'Much faster across the vale. F to dismount.');
    } else {
      toast(S, 'Bramble is too far away.', 'Follow the village fence, or whistle… he ignores whistles.');
    }
  }
  if (!p.mounted) {
    S.horse.graze = Math.max(0, S.horse.graze - dt);
    if (Math.random() < dt * 0.08) S.horse.graze = 2.5;
  }

  // Interact.
  const it = nearestInteract();
  S.prompt = it ? it.label : null;
  if (hit('KeyE') && it) doInteract(it);

  // Landmark discovery.
  for (const lm of LANDMARKS) {
    if (!S.discovered.has(lm.id) && dist(p, lm) < 300) {
      S.discovered.add(lm.id);
      toast(S, `🗺 Discovered: ${lm.name}`, `${S.discovered.size} / ${LANDMARKS.length} landmarks found`);
      sfx.pickup();
    }
  }
  // Berry regrowth.
  for (const b of S.world.berries) {
    if (b.taken) { b.regrow -= dt; if (b.regrow <= 0) b.taken = false; }
  }

  updateEnemies(dt);
  updateCamera(dt);
}

function updateEnemies(dt) {
  const p = S.player;
  for (const w of S.wolves) {
    if (w.hp <= 0) continue;
    w.hurtT = Math.max(0, w.hurtT - dt);
    w.lungeCd = Math.max(0, w.lungeCd - dt);
    const d = dist(p, w);
    if (d < 330 && !p.mounted) w.state = 'chase';
    else if (d > 520) w.state = 'prowl';
    let vx = 0, vy = 0;
    if (w.state === 'chase') {
      const a = Math.atan2(p.y - w.y, p.x - w.x);
      const sp = d < 90 && w.lungeCd <= 0 ? 330 : 168;
      if (d < 90 && w.lungeCd <= 0) w.lungeCd = 1.6;
      vx = Math.cos(a) * sp; vy = Math.sin(a) * sp;
      if (d < 46) hurtPlayer(9, w);
    } else {
      w.t -= dt;
      if (w.t <= 0) { w.t = 2 + Math.random() * 3; w.dir = Math.random() * Math.PI * 2; }
      vx = Math.cos(w.dir || 0) * 42; vy = Math.sin(w.dir || 0) * 42;
    }
    w.x += vx * dt; w.y += vy * dt;
    if (vx !== 0) w.face = vx > 0 ? 1 : -1;
    collide(S.world, w, 18);
  }
  for (const s of S.slimes) {
    if (s.hp <= 0) continue;
    s.hurtT = Math.max(0, s.hurtT - dt);
    const d = dist(p, s);
    if (d < 240) {
      const a = Math.atan2(p.y - s.y, p.x - s.x);
      s.x += Math.cos(a) * 62 * dt; s.y += Math.sin(a) * 62 * dt;
      if (d < 40) hurtPlayer(6, s);
    } else {
      s.t -= dt;
      if (s.t <= 0) { s.t = 2 + Math.random() * 3; s.dir = Math.random() * Math.PI * 2; }
      s.x += Math.cos(s.dir || 0) * 26 * dt;
      s.y += Math.sin(s.dir || 0) * 26 * dt;
    }
    collide(S.world, s, 16);
  }
}

function updateCamera(dt) {
  const p = S.player;
  const k = 1 - Math.exp(-dt * 5.2);
  S.cam.x += (p.x - S.cam.x) * k;
  S.cam.y += (p.y - S.cam.y) * k;
  S.cam.x = Math.max(VIEW_W / 2 - 120, Math.min(3400 - VIEW_W / 2 + 120, S.cam.x));
  S.cam.y = Math.max(VIEW_H / 2 - 120, Math.min(2500 - VIEW_H / 2 + 120, S.cam.y));
  S.cam.shake = Math.max(0, S.cam.shake - dt * 26);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  renderWorld(ctx, S);
  if (S.mode === 'title') drawTitle(ctx, S);
  else {
    drawHud(ctx, S);
    if (S.mode === 'map') drawMap(ctx, S);
    if (S.mode === 'log') drawQuestLog(ctx, S);
    if (S.mode === 'win') drawEnd(ctx, S, true);
    if (S.mode === 'dead') drawEnd(ctx, S, false);
  }
  endFrame();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Test hooks for the smoke test (harmless in play).
window.__vale = { get S() { return S; }, stageShot, swing, doInteract, nearestInteract, talkTo };
