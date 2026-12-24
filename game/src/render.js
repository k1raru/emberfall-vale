// Canvas rendering: terrain, roads, water, structures, actors, light.
import { VIEW_W, VIEW_H, WORLD_W, WORLD_H, LANDMARKS, COLORS as C } from './config.js';

const TAU = Math.PI * 2;

export function renderWorld(ctx, S) {
  const cam = S.cam;
  const ox = cam.x - VIEW_W / 2, oy = cam.y - VIEW_H / 2;
  ctx.save();
  if (cam.shake > 0) {
    ctx.translate((Math.random() - 0.5) * cam.shake, (Math.random() - 0.5) * cam.shake);
  }
  ctx.translate(-ox, -oy);

  // Ground.
  ctx.fillStyle = C.grass;
  ctx.fillRect(ox - 20, oy - 20, VIEW_W + 40, VIEW_H + 40);
  for (const p of S.world.patches) {
    if (p.x < ox - 260 || p.x > ox + VIEW_W + 260 || p.y < oy - 260 || p.y > oy + VIEW_H + 260) continue;
    ctx.fillStyle = p.kind < 0.4 ? C.grassDark : p.kind < 0.75 ? C.meadow : C.forest;
    ctx.globalAlpha = 0.5;
    ctx.beginPath(); ctx.ellipse(p.x, p.y, p.r, p.r * 0.62, p.kind * 3, 0, TAU); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Sandy shore + lake + river + falls.
  const lake = S.world.lake;
  ctx.fillStyle = C.sand;
  ctx.beginPath(); ctx.ellipse(lake.x, lake.y, lake.rx + 34, lake.ry + 30, 0, 0, TAU); ctx.fill();
  const wg = ctx.createRadialGradient(lake.x, lake.y, 60, lake.x, lake.y, lake.rx);
  wg.addColorStop(0, '#6fb3dd'); wg.addColorStop(1, C.waterDeep);
  ctx.fillStyle = wg;
  ctx.beginPath(); ctx.ellipse(lake.x, lake.y, lake.rx, lake.ry, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 3;
  for (let i = 0; i < 5; i++) {
    const a = S.time * 0.25 + i * 1.7;
    ctx.beginPath();
    ctx.ellipse(lake.x + Math.cos(a) * 120, lake.y + Math.sin(a) * 70, 60 + i * 22, 12, 0, 0.2, 2.4);
    ctx.stroke();
  }
  ctx.strokeStyle = C.water; ctx.lineCap = 'round';
  for (let i = 1; i < S.world.river.length; i++) {
    const a = S.world.river[i - 1], b = S.world.river[i];
    ctx.lineWidth = b.w * 2;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,255,255,.65)'; ctx.lineWidth = 4;
  for (let i = 1; i < S.world.river.length; i += 2) {
    const a = S.world.river[i - 1], b = S.world.river[i];
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
  drawFalls(ctx, S);

  // Roads.
  for (const pts of S.world.roads) {
    ctx.strokeStyle = C.path; ctx.lineWidth = 34; ctx.lineJoin = 'round';
    ctx.beginPath();
    pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
    ctx.stroke();
    ctx.strokeStyle = 'rgba(122,90,56,.35)'; ctx.lineWidth = 3;
    ctx.setLineDash([16, 22]);
    ctx.beginPath();
    pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
    ctx.stroke(); ctx.setLineDash([]);
  }
  // Village square.
  const v = LANDMARKS[0];
  ctx.fillStyle = '#d8c49a';
  ctx.beginPath(); ctx.ellipse(v.x, v.y + 40, 250, 160, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(122,90,56,.4)'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.ellipse(v.x, v.y + 40, 250, 160, 0, 0, TAU); ctx.stroke();

  drawPickups(ctx, S, ox, oy);

  // Y-sorted drawables: houses, trees, rocks, structures, actors.
  const items = [];
  for (const h of S.world.houses) items.push({ y: h.y + 40, fn: () => drawHouse(ctx, h) });
  for (const t of S.world.trees) {
    if (t.x < ox - 90 || t.x > ox + VIEW_W + 90 || t.y < oy - 130 || t.y > oy + VIEW_H + 90) continue;
    items.push({ y: t.y + 10, fn: () => drawTree(ctx, t, S.time) });
  }
  for (const r of S.world.rocks) {
    if (r.x < ox - 90 || r.x > ox + VIEW_W + 90 || r.y < oy - 90 || r.y > oy + VIEW_H + 90) continue;
    items.push({ y: r.y + 14, fn: () => drawRock(ctx, r) });
  }
  items.push({ y: 1500, fn: () => drawMill(ctx, S) });
  items.push({ y: 580, fn: () => drawWatch(ctx, S) });
  items.push({ y: 1960, fn: () => drawShrine(ctx, S) });
  items.push({ y: 2110, fn: () => drawCamp(ctx, S) });
  items.push({ y: 380, fn: () => drawPeak(ctx, S) });
  for (const f of S.world.fences) items.push({ y: f.y, fn: () => drawFence(ctx, f) });
  for (const l of S.world.lamps) items.push({ y: l.y, fn: () => drawLamp(ctx, l, S) });
  for (const n of S.npcs) items.push({ y: n.y, fn: () => drawNpc(ctx, n, S) });
  for (const w of S.wolves) if (w.hp > 0) items.push({ y: w.y, fn: () => drawWolf(ctx, w, S) });
  for (const s of S.slimes) if (s.hp > 0) items.push({ y: s.y, fn: () => drawSlime(ctx, s, S) });
  if (!S.player.mounted) items.push({ y: S.horse.y, fn: () => drawHorse(ctx, S.horse, S, false) });
  items.push({ y: S.player.y, fn: () => drawPlayer(ctx, S) });
  items.sort((a, b) => a.y - b.y);
  for (const it of items) it.fn();

  // Particles + floaters.
  for (const p of S.particles) {
    ctx.globalAlpha = Math.max(0, Math.min(1, p.t * 1.6));
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, TAU); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.font = 'bold 17px Georgia, serif'; ctx.textAlign = 'center';
  for (const f of S.floaters) {
    ctx.globalAlpha = Math.max(0, Math.min(1, f.t));
    ctx.fillStyle = 'rgba(0,0,0,.55)';
    ctx.fillText(f.text, f.x + 1, f.y + 1);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  drawDaylight(ctx, S);
}

function shadow(ctx, x, y, rx) {
  ctx.fillStyle = 'rgba(30,45,25,.32)';
  ctx.beginPath(); ctx.ellipse(x, y, rx, rx * 0.36, 0, 0, TAU); ctx.fill();
}

function drawFalls(ctx, S) {
  const x = 2750, y = 470;
  ctx.fillStyle = '#7d7466';
  ctx.beginPath();
  ctx.moveTo(x - 190, y + 40); ctx.lineTo(x - 120, y - 130); ctx.lineTo(x + 40, y - 165);
  ctx.lineTo(x + 190, y - 60); ctx.lineTo(x + 210, y + 60); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#968b78';
  ctx.beginPath();
  ctx.moveTo(x - 120, y - 130); ctx.lineTo(x + 40, y - 165); ctx.lineTo(x + 90, y - 40);
  ctx.lineTo(x - 60, y - 20); ctx.closePath(); ctx.fill();
  for (let i = 0; i < 4; i++) {
    const fx = x - 45 + i * 34;
    const grad = ctx.createLinearGradient(0, y - 130, 0, y + 130);
    grad.addColorStop(0, 'rgba(220,242,255,.95)'); grad.addColorStop(1, 'rgba(120,190,235,.75)');
    ctx.fillStyle = grad;
    const wob = Math.sin(S.time * 6 + i * 2) * 3;
    ctx.fillRect(fx + wob * 0.3, y - 128, 20, 258);
  }
  ctx.fillStyle = 'rgba(255,255,255,.75)';
  for (let i = 0; i < 7; i++) {
    const a = S.time * 2 + i;
    ctx.beginPath();
    ctx.ellipse(x + Math.sin(a) * 80, y + 138 + Math.cos(a * 1.3) * 8, 34, 10, 0, 0, TAU);
    ctx.fill();
  }
}

function drawPickups(ctx, S, ox, oy) {
  for (const s of S.world.shards) {
    if (s.taken || s.x < ox - 60 || s.x > ox + VIEW_W + 60 || s.y < oy - 60 || s.y > oy + VIEW_H + 60) continue;
    const bob = Math.sin(S.time * 3 + s.bob) * 5;
    const glow = ctx.createRadialGradient(s.x, s.y + bob, 2, s.x, s.y + bob, 42);
    glow.addColorStop(0, 'rgba(255,150,60,.75)'); glow.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(s.x, s.y + bob, 42, 0, TAU); ctx.fill();
    ctx.fillStyle = C.ember;
    ctx.save(); ctx.translate(s.x, s.y + bob); ctx.rotate(0.6);
    ctx.fillRect(-7, -11, 14, 22);
    ctx.fillStyle = '#ffd23a'; ctx.fillRect(-3, -7, 6, 14);
    ctx.restore();
  }
  for (const h of S.world.herbs) {
    if (h.taken) continue;
    const bob = Math.sin(S.time * 2.4 + h.bob) * 3;
    ctx.strokeStyle = '#3f7a4a'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(h.x, h.y + 10); ctx.lineTo(h.x, h.y - 8 + bob); ctx.stroke();
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU + S.time * 0.4;
      ctx.fillStyle = '#dfe9ff';
      ctx.beginPath();
      ctx.ellipse(h.x + Math.cos(a) * 9, h.y - 14 + bob + Math.sin(a) * 5, 7, 4, a, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = '#ffe98a';
    ctx.beginPath(); ctx.arc(h.x, h.y - 14 + bob, 4.5, 0, TAU); ctx.fill();
  }
  for (const b of S.world.berries) {
    if (b.x < ox - 60 || b.x > ox + VIEW_W + 60 || b.y < oy - 60 || b.y > oy + VIEW_H + 60) continue;
    shadow(ctx, b.x, b.y + 14, 26);
    ctx.fillStyle = '#3e6e3a';
    for (const [dx, dy, r] of [[-14, 2, 18], [14, 2, 18], [0, -12, 20]]) {
      ctx.beginPath(); ctx.arc(b.x + dx, b.y + dy, r, 0, TAU); ctx.fill();
    }
    if (!b.taken) {
      ctx.fillStyle = '#c73a5e';
      for (const [dx, dy] of [[-12, -4], [8, -14], [14, 4], [-2, 6], [0, -22]]) {
        ctx.beginPath(); ctx.arc(b.x + dx, b.y + dy, 4, 0, TAU); ctx.fill();
      }
    }
  }
}

function drawHouse(ctx, h) {
  shadow(ctx, h.x, h.y + 44, 58);
  ctx.fillStyle = C.wall;
  ctx.fillRect(h.x - h.w / 2, h.y - 18, h.w, 58);
  ctx.fillStyle = 'rgba(122,90,56,.5)';
  ctx.fillRect(h.x - h.w / 2, h.y + 28, h.w, 12);
  const roof = h.hue < 0.5 ? C.roof : '#8c5a2e';
  ctx.fillStyle = roof;
  ctx.beginPath();
  ctx.moveTo(h.x - h.w / 2 - 14, h.y - 16);
  ctx.lineTo(h.x, h.y - 78);
  ctx.lineTo(h.x + h.w / 2 + 14, h.y - 16);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.16)';
  ctx.beginPath();
  ctx.moveTo(h.x, h.y - 78); ctx.lineTo(h.x + h.w / 2 + 14, h.y - 16); ctx.lineTo(h.x, h.y - 16);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#5a3d22';
  ctx.fillRect(h.x - 11, h.y + 2, 22, 38);
  ctx.fillStyle = '#ffe9a8';
  ctx.fillRect(h.x - 34, h.y - 2, 16, 16);
  ctx.fillRect(h.x + 18, h.y - 2, 16, 16);
  ctx.strokeStyle = '#5a3d22'; ctx.lineWidth = 2;
  ctx.strokeRect(h.x - 34, h.y - 2, 16, 16);
  ctx.strokeRect(h.x + 18, h.y - 2, 16, 16);
  ctx.fillStyle = '#6e6258';
  ctx.fillRect(h.x + 24, h.y - 74, 14, 30);
}

function drawTree(ctx, t, time) {
  shadow(ctx, t.x, t.y + 12, 30 * t.s);
  ctx.fillStyle = '#5a3d22';
  ctx.fillRect(t.x - 5 * t.s, t.y - 16 * t.s, 10 * t.s, 30 * t.s);
  const sway = Math.sin(time * 1.1 + t.sway) * 3;
  if (t.pine) {
    for (let i = 0; i < 3; i++) {
      const w = (52 - i * 13) * t.s, y = t.y - (18 + i * 30) * t.s;
      ctx.fillStyle = ['#2f5d3a', '#386e44', '#42804f'][i];
      ctx.beginPath();
      ctx.moveTo(t.x - w / 2 + sway * i * 0.4, y);
      ctx.lineTo(t.x + sway * (i + 1) * 0.5, y - 44 * t.s);
      ctx.lineTo(t.x + w / 2 + sway * i * 0.4, y);
      ctx.closePath(); ctx.fill();
    }
  } else {
    for (const [dx, dy, r, col] of [
      [-20, -38, 30, '#4e7d43'], [20, -40, 30, '#578a4a'],
      [0, -66, 36, '#639a52'], [-6, -50, 26, '#71aa5e'],
    ]) {
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(t.x + dx * t.s + sway, t.y + dy * t.s, r * t.s, 0, TAU); ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,220,120,.35)';
    ctx.beginPath(); ctx.arc(t.x - 12 * t.s + sway, t.y - 74 * t.s, 13 * t.s, 0, TAU); ctx.fill();
  }
}

function drawRock(ctx, r) {
  shadow(ctx, r.x, r.y + 14 * r.s, 30 * r.s);
  ctx.save(); ctx.translate(r.x, r.y); ctx.rotate(r.rot); ctx.scale(r.s, r.s);
  ctx.fillStyle = C.rock;
  ctx.beginPath();
  ctx.moveTo(-30, 14); ctx.lineTo(-20, -16); ctx.lineTo(4, -28); ctx.lineTo(28, -8); ctx.lineTo(32, 14);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#a39a8a';
  ctx.beginPath();
  ctx.moveTo(-20, -16); ctx.lineTo(4, -28); ctx.lineTo(14, -4); ctx.lineTo(-6, 2);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawMill(ctx, S) {
  const { x, y } = LANDMARKS.find(l => l.id === 'mill');
  shadow(ctx, x, y + 66, 70);
  ctx.fillStyle = '#e2d4b4';
  ctx.beginPath();
  ctx.moveTo(x - 46, y + 62); ctx.lineTo(x - 30, y - 96); ctx.lineTo(x + 30, y - 96); ctx.lineTo(x + 46, y + 62);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = C.roof;
  ctx.beginPath();
  ctx.moveTo(x - 42, y - 92); ctx.lineTo(x, y - 140); ctx.lineTo(x + 42, y - 92);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#5a3d22'; ctx.fillRect(x - 12, y + 22, 24, 40);
  ctx.fillStyle = '#ffe9a8'; ctx.fillRect(x - 8, y - 60, 16, 16);
  ctx.save(); ctx.translate(x, y - 86); ctx.rotate(S.time * 0.55);
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    ctx.fillStyle = '#f3e7c8';
    ctx.fillRect(-7, -118, 26, 104);
    ctx.strokeStyle = '#7a5a38'; ctx.lineWidth = 3; ctx.strokeRect(-7, -118, 26, 104);
  }
  ctx.restore();
  ctx.fillStyle = '#5a3d22';
  ctx.beginPath(); ctx.arc(x, y - 86, 9, 0, TAU); ctx.fill();
}

function drawWatch(ctx) {
  const { x, y } = LANDMARKS.find(l => l.id === 'watch');
  shadow(ctx, x, y + 62, 62);
  ctx.strokeStyle = '#5a3d22'; ctx.lineWidth = 11; ctx.lineCap = 'round';
  for (const [dx1, dy1, dx2, dy2] of [[-42, 62, -24, -70], [42, 62, 24, -70], [-38, 20, 34, -34], [38, 20, -34, -34]]) {
    ctx.beginPath(); ctx.moveTo(x + dx1, y + dy1); ctx.lineTo(x + dx2, y + dy2); ctx.stroke();
  }
  ctx.fillStyle = '#8c6a42'; ctx.fillRect(x - 52, y - 88, 104, 22);
  ctx.fillStyle = '#a34a3a';
  ctx.beginPath();
  ctx.moveTo(x - 62, y - 86); ctx.lineTo(x, y - 148); ctx.lineTo(x + 62, y - 86);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e8b23a';
  ctx.beginPath();
  ctx.moveTo(x, y - 148); ctx.lineTo(x + 40, y - 136); ctx.lineTo(x, y - 124);
  ctx.closePath(); ctx.fill();
}

function drawShrine(ctx, S) {
  const { x, y } = LANDMARKS.find(l => l.id === 'shrine');
  shadow(ctx, x, y + 60, 86);
  ctx.fillStyle = '#cfc4a8';
  ctx.beginPath(); ctx.ellipse(x, y + 46, 110, 40, 0, 0, TAU); ctx.fill();
  for (const dx of [-78, -40, 40, 78]) {
    ctx.fillStyle = '#e8e0ca'; ctx.fillRect(x + dx - 10, y - 96, 20, 142);
    ctx.fillStyle = '#c9bda0'; ctx.fillRect(x + dx - 14, y - 106, 28, 14);
  }
  ctx.fillStyle = '#d8cdb2'; ctx.fillRect(x - 104, y - 128, 208, 24);
  ctx.fillStyle = C.gold;
  ctx.beginPath(); ctx.arc(x, y - 116, 13, 0, TAU); ctx.fill();
  // Brazier.
  const bx = x, by = y + 92;
  ctx.fillStyle = '#4a4038';
  ctx.beginPath(); ctx.ellipse(bx, by, 30, 12, 0, 0, TAU); ctx.fill();
  ctx.fillRect(bx - 5, by, 10, 26);
  if (S.shrineLit) {
    const fl = 1 + Math.sin(S.time * 9) * 0.18;
    const glow = ctx.createRadialGradient(bx, by - 26, 4, bx, by - 26, 130);
    glow.addColorStop(0, 'rgba(255,190,80,.85)'); glow.addColorStop(1, 'rgba(255,140,40,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(bx, by - 26, 130, 0, TAU); ctx.fill();
    ctx.fillStyle = C.ember;
    ctx.beginPath();
    ctx.moveTo(bx - 18, by - 4);
    ctx.quadraticCurveTo(bx - 6, by - 58 * fl, bx, by - 76 * fl);
    ctx.quadraticCurveTo(bx + 8, by - 52 * fl, bx + 18, by - 4);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd23a';
    ctx.beginPath();
    ctx.moveTo(bx - 9, by - 4);
    ctx.quadraticCurveTo(bx, by - 42 * fl, bx + 9, by - 4);
    ctx.closePath(); ctx.fill();
  }
}

function drawCamp(ctx, S) {
  const { x, y } = LANDMARKS.find(l => l.id === 'camp');
  shadow(ctx, x, y + 52, 80);
  for (const [dx, col] of [[-70, '#b06a3a'], [66, '#7a8c5a']]) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(x + dx - 52, y + 48); ctx.lineTo(x + dx, y - 52); ctx.lineTo(x + dx + 52, y + 48);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,.35)';
    ctx.beginPath();
    ctx.moveTo(x + dx - 16, y + 48); ctx.lineTo(x + dx, y - 6); ctx.lineTo(x + dx + 16, y + 48);
    ctx.closePath(); ctx.fill();
  }
  // Campfire.
  ctx.fillStyle = '#5a3d22';
  ctx.save(); ctx.translate(x, y + 58); ctx.rotate(0.5); ctx.fillRect(-24, -4, 48, 8); ctx.restore();
  ctx.save(); ctx.translate(x, y + 58); ctx.rotate(-0.5); ctx.fillRect(-24, -4, 48, 8); ctx.restore();
  const fl = 1 + Math.sin(S.time * 8 + 2) * 0.2;
  ctx.fillStyle = C.ember;
  ctx.beginPath();
  ctx.moveTo(x - 13, y + 58);
  ctx.quadraticCurveTo(x, y + 58 - 44 * fl, x + 13, y + 58);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffd23a';
  ctx.beginPath();
  ctx.moveTo(x - 6, y + 58);
  ctx.quadraticCurveTo(x, y + 58 - 26 * fl, x + 6, y + 58);
  ctx.closePath(); ctx.fill();
}

function drawPeak(ctx, S) {
  const { x, y } = LANDMARKS.find(l => l.id === 'peak');
  ctx.fillStyle = '#6e675c';
  ctx.beginPath();
  ctx.moveTo(x - 330, y + 190); ctx.lineTo(x - 90, y - 210); ctx.lineTo(x + 60, y - 120);
  ctx.lineTo(x + 330, y + 190); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#857d6f';
  ctx.beginPath();
  ctx.moveTo(x - 90, y - 210); ctx.lineTo(x + 60, y - 120); ctx.lineTo(x + 40, y + 190);
  ctx.lineTo(x - 140, y + 190); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f4f7fa';
  ctx.beginPath();
  ctx.moveTo(x - 90, y - 210); ctx.lineTo(x - 38, y - 128); ctx.lineTo(x - 70, y - 108);
  ctx.lineTo(x - 96, y - 132); ctx.lineTo(x - 128, y - 104);
  ctx.closePath(); ctx.fill();
  // Ember vents.
  for (const [dx, dy] of [[-170, 90], [150, 120], [40, 40]]) {
    const glow = ctx.createRadialGradient(x + dx, y + dy, 2, x + dx, y + dy, 54);
    glow.addColorStop(0, 'rgba(255,140,50,.8)'); glow.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(x + dx, y + dy, 54, 0, TAU); ctx.fill();
  }
  void S;
}

function drawFence(ctx, f) {
  ctx.fillStyle = '#7a5a38';
  ctx.fillRect(f.x - 3, f.y - 22, 7, 30);
  ctx.fillRect(f.x - 24, f.y - 16, 48, 6);
  ctx.fillRect(f.x - 24, f.y - 4, 48, 6);
}

function drawLamp(ctx, l, S) {
  ctx.strokeStyle = '#3a2c1c'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(l.x, l.y + 16); ctx.lineTo(l.x, l.y - 44); ctx.stroke();
  const night = S.dayT > 0.72 || S.dayT < 0.2;
  if (night) {
    const glow = ctx.createRadialGradient(l.x, l.y - 50, 2, l.x, l.y - 50, 90);
    glow.addColorStop(0, 'rgba(255,210,110,.8)'); glow.addColorStop(1, 'rgba(255,190,80,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(l.x, l.y - 50, 90, 0, TAU); ctx.fill();
  }
  ctx.fillStyle = night ? '#ffd98a' : '#c9bda0';
  ctx.fillRect(l.x - 7, l.y - 58, 14, 16);
  ctx.strokeStyle = '#3a2c1c'; ctx.lineWidth = 2;
  ctx.strokeRect(l.x - 7, l.y - 58, 14, 16);
}

function person(ctx, x, y, color, face, walkPh, scale = 1) {
  shadow(ctx, x, y + 16 * scale, 17 * scale);
  const bob = Math.abs(Math.sin(walkPh)) * 3 * scale;
  const legSwing = Math.sin(walkPh) * 7 * scale;
  ctx.strokeStyle = '#3a2c3c'; ctx.lineWidth = 6 * scale; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x, y + 2 * scale - bob); ctx.lineTo(x - legSwing, y + 16 * scale); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x, y + 2 * scale - bob); ctx.lineTo(x + legSwing, y + 16 * scale); ctx.stroke();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y - 12 * scale - bob, 13 * scale, 17 * scale, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#e8b98a';
  ctx.beginPath(); ctx.arc(x, y - 36 * scale - bob, 10 * scale, 0, TAU); ctx.fill();
  ctx.fillStyle = '#4a3220';
  ctx.beginPath(); ctx.arc(x, y - 40 * scale - bob, 10 * scale, Math.PI, TAU); ctx.fill();
  ctx.fillStyle = '#241a10';
  ctx.beginPath(); ctx.arc(x + face * 4 * scale, y - 35 * scale - bob, 1.8 * scale, 0, TAU); ctx.fill();
  return bob;
}

function drawNpc(ctx, n, S) {
  const wander = Math.sin(S.time * 0.35 + n.ph) * 26;
  const x = n.home[0] + wander, y = n.home[1] + Math.cos(S.time * 0.27 + n.ph) * 14;
  n.x = x; n.y = y;
  const moving = Math.abs(Math.cos(S.time * 0.35 + n.ph)) > 0.35;
  person(ctx, x, y, n.color, wander > 0 ? 1 : -1, moving ? S.time * 7 + n.ph : 0);
  // Quest marker.
  const q = S.questState;
  const isGiver = S.questIdx < 4 && ['Elder Mira', 'Captain Bram', 'Herbalist Sefa', 'Elder Mira'][S.questIdx] === n.name;
  if (isGiver && (q === 'available' || q === 'ready')) {
    const bob = Math.sin(S.time * 4) * 4;
    ctx.font = 'bold 30px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(0,0,0,.5)';
    ctx.fillText(q === 'ready' ? '?' : '!', x + 1, y - 58 + bob + 1);
    ctx.fillStyle = C.gold;
    ctx.fillText(q === 'ready' ? '?' : '!', x, y - 58 + bob);
  }
  ctx.font = '13px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,250,235,.92)';
  const w = ctx.measureText(n.name).width + 12;
  ctx.beginPath(); ctx.roundRect(x - w / 2, y + 20, w, 19, 6); ctx.fill();
  ctx.fillStyle = C.ink;
  ctx.fillText(n.name, x, y + 34);
}

function drawWolf(ctx, w, S) {
  shadow(ctx, w.x, w.y + 14, 30);
  const run = w.state === 'chase' ? S.time * 14 : S.time * 5;
  const leg = Math.sin(run + w.ph) * 9;
  ctx.strokeStyle = '#3c3f47'; ctx.lineWidth = 6; ctx.lineCap = 'round';
  for (const dx of [-16, 14]) {
    ctx.beginPath(); ctx.moveTo(w.x + dx, w.y + 4); ctx.lineTo(w.x + dx + leg, w.y + 16); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(w.x + dx, w.y + 4); ctx.lineTo(w.x + dx - leg, w.y + 16); ctx.stroke();
  }
  ctx.fillStyle = w.hurtT > 0 ? '#c75a4a' : '#565b66';
  ctx.beginPath(); ctx.ellipse(w.x, w.y - 6, 30, 15, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#454a54';
  ctx.beginPath(); ctx.ellipse(w.x - w.face * 30, w.y - 12, 16, 7, w.face * 0.5, 0, TAU); ctx.fill();
  const hx = w.x + w.face * 32, hy = w.y - 16;
  ctx.fillStyle = w.hurtT > 0 ? '#c75a4a' : '#606672';
  ctx.beginPath(); ctx.arc(hx, hy, 13, 0, TAU); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(hx + w.face * 8, hy - 4); ctx.lineTo(hx + w.face * 24, hy + 2); ctx.lineTo(hx + w.face * 8, hy + 8);
  ctx.closePath(); ctx.fill();
  for (const dx of [-6, 5]) {
    ctx.beginPath();
    ctx.moveTo(hx + dx - 4, hy - 10); ctx.lineTo(hx + dx, hy - 22); ctx.lineTo(hx + dx + 5, hy - 10);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#ffb03a';
  ctx.beginPath(); ctx.arc(hx + w.face * 6, hy - 3, 2.6, 0, TAU); ctx.fill();
  if (w.hp < 3) {
    ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fillRect(w.x - 22, w.y - 44, 44, 6);
    ctx.fillStyle = '#e05252'; ctx.fillRect(w.x - 21, w.y - 43, 42 * (w.hp / 3), 4);
  }
}

function drawSlime(ctx, s, S) {
  const hop = Math.abs(Math.sin(S.time * 4 + s.hop));
  shadow(ctx, s.x, s.y + 12, 22 - hop * 6);
  ctx.fillStyle = s.hurtT > 0 ? '#e08a5a' : 'rgba(96,200,140,.88)';
  ctx.beginPath();
  ctx.ellipse(s.x, s.y - hop * 16, 22 + hop * 3, 17 - hop * 3, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.5)';
  ctx.beginPath(); ctx.ellipse(s.x - 8, s.y - 10 - hop * 16, 7, 4, -0.5, 0, TAU); ctx.fill();
  ctx.fillStyle = '#173d28';
  for (const dx of [-7, 7]) {
    ctx.beginPath(); ctx.arc(s.x + dx, s.y - 4 - hop * 16, 2.6, 0, TAU); ctx.fill();
  }
}

function drawHorse(ctx, h, S, ridden) {
  const x = h.x, y = h.y, face = h.face;
  shadow(ctx, x, y + 26, 44);
  const gallop = ridden ? Math.sin(S.time * 13) : 0;
  ctx.strokeStyle = '#5a3d26'; ctx.lineWidth = 8; ctx.lineCap = 'round';
  for (const [dx, ph] of [[-30, 0], [-22, 3.1], [26, 3.1], [34, 0]]) {
    const sw = ridden ? Math.sin(S.time * 13 + ph) * 16 : 0;
    ctx.beginPath();
    ctx.moveTo(x + dx * face, y + 8);
    ctx.lineTo(x + (dx + sw) * face, y + 28 - Math.abs(gallop) * 4);
    ctx.stroke();
  }
  ctx.fillStyle = '#8a5a34';
  ctx.beginPath(); ctx.ellipse(x, y - 8, 46, 21, 0, 0, TAU); ctx.fill();
  ctx.save();
  ctx.translate(x + face * 40, y - 22); ctx.rotate(face * -0.55);
  ctx.fillStyle = '#96653c';
  ctx.beginPath(); ctx.ellipse(0, 0, 26, 13, 0, 0, TAU); ctx.fill();
  ctx.restore();
  const hx = x + face * 62, hy = y - 38 + (ridden ? gallop * 3 : Math.sin(S.time * 0.8) * 4 + (h.graze > 0 ? 16 : 0));
  ctx.fillStyle = '#96653c';
  ctx.beginPath(); ctx.ellipse(hx, hy, 19, 11, face * 0.35, 0, TAU); ctx.fill();
  ctx.fillStyle = '#4a2f1a';
  ctx.beginPath();
  ctx.moveTo(x + face * 28, y - 34);
  ctx.quadraticCurveTo(x + face * 52, y - 52, hx - face * 6, hy - 10);
  ctx.quadraticCurveTo(x + face * 40, y - 30, x + face * 34, y - 12);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x - face * 44, y - 18);
  ctx.quadraticCurveTo(x - face * 62, y + 6, x - face * 54, y + 26);
  ctx.lineTo(x - face * 42, y + 8);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#241a10';
  ctx.beginPath(); ctx.arc(hx + face * 6, hy - 4, 2.6, 0, TAU); ctx.fill();
  // Saddle.
  ctx.fillStyle = '#a34a3a';
  ctx.beginPath(); ctx.ellipse(x - face * 2, y - 26, 20, 9, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = C.gold;
  ctx.fillRect(x - face * 2 - 20, y - 22, 40, 4);
}

function drawPlayer(ctx, S) {
  const p = S.player;
  if (p.mounted) {
    S.horse.x = p.x; S.horse.y = p.y + 18; S.horse.face = p.face;
    drawHorse(ctx, S.horse, S, true);
    person(ctx, p.x, p.y - 34, '#2e6e8c', p.face, 0);
  } else {
    const moving = Math.hypot(p.vx, p.vy) > 12;
    person(ctx, p.x, p.y, p.hurtT > 0 ? '#c75a4a' : '#2e6e8c', p.face,
      moving ? p.walkPh : 0);
  }
  // Scarf + sword swing arc.
  const baseY = p.mounted ? p.y - 34 : p.y;
  ctx.strokeStyle = C.ember; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(p.x, baseY - 26);
  ctx.quadraticCurveTo(p.x - p.face * 20, baseY - 20 + Math.sin(S.time * 6) * 3,
    p.x - p.face * 30, baseY - 8);
  ctx.stroke();
  if (p.swing > 0) {
    const t = 1 - p.swing / 0.22;
    const a0 = p.angle - 1.5 + t * 2.6;
    ctx.strokeStyle = 'rgba(240,248,255,.9)'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(p.x, baseY - 14, 52, a0, a0 + 0.9); ctx.stroke();
    ctx.strokeStyle = 'rgba(160,200,255,.45)'; ctx.lineWidth = 11;
    ctx.beginPath(); ctx.arc(p.x, baseY - 14, 52, a0 - 0.25, a0 + 0.7); ctx.stroke();
  } else {
    ctx.strokeStyle = '#d8dee6'; ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(p.x + p.face * 14, baseY - 12);
    ctx.lineTo(p.x + p.face * 30, baseY + 8);
    ctx.stroke();
  }
  if (S.questIdx >= 3 && S.questState === 'active') {
    // Carried hearth-flame.
    const fx = p.x - p.face * 18, fy = baseY - 30 + Math.sin(S.time * 7) * 3;
    const glow = ctx.createRadialGradient(fx, fy, 2, fx, fy, 60);
    glow.addColorStop(0, 'rgba(255,190,80,.85)'); glow.addColorStop(1, 'rgba(255,140,40,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(fx, fy, 60, 0, TAU); ctx.fill();
    ctx.fillStyle = C.ember;
    ctx.beginPath();
    ctx.moveTo(fx - 7, fy + 8);
    ctx.quadraticCurveTo(fx, fy - 20, fx + 7, fy + 8);
    ctx.closePath(); ctx.fill();
  }
}

function drawDaylight(ctx, S) {
  const t = S.dayT; // 0 dawn, .5 noon, .78 dusk, 1 night
  let dark = 0, warm = 0;
  if (t > 0.72) dark = Math.min(0.52, (t - 0.72) * 2.4);
  else if (t < 0.14) dark = Math.min(0.52, (0.14 - t) * 3.4);
  if ((t > 0.62 && t < 0.82) || t < 0.1) warm = 0.16;
  if (warm) { ctx.fillStyle = `rgba(255,150,70,${warm})`; ctx.fillRect(0, 0, VIEW_W, VIEW_H); }
  if (dark > 0.01) {
    ctx.fillStyle = `rgba(16,22,52,${dark})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    // Player lantern glow cut-out feel.
    const p = S.player;
    const sx = p.x - (S.cam.x - VIEW_W / 2), sy = p.y - (S.cam.y - VIEW_H / 2);
    const glow = ctx.createRadialGradient(sx, sy - 20, 10, sx, sy - 20, 240);
    glow.addColorStop(0, `rgba(255,205,110,${dark * 0.55})`);
    glow.addColorStop(1, 'rgba(255,205,110,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(sx, sy - 20, 240, 0, TAU); ctx.fill();
  }
  // Soft vignette.
  const vg = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.45, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.95);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(20,14,8,.28)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

export { WORLD_W, WORLD_H };
