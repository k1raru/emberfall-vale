// HUD, minimap, full map with route, quest log, title / win screens.
import { VIEW_W, VIEW_H, WORLD_W, WORLD_H, LANDMARKS, QUESTS, COLORS as C } from './config.js';
import { currentQuest, questTarget } from './state.js';

const TAU = Math.PI * 2;

function panel(ctx, x, y, w, h, alpha = 0.88) {
  ctx.fillStyle = `rgba(36,26,16,${alpha})`;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(232,178,58,.65)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.stroke();
}

function bar(ctx, x, y, w, frac, color, label) {
  ctx.fillStyle = 'rgba(0,0,0,.55)';
  ctx.beginPath(); ctx.roundRect(x, y, w, 16, 7); ctx.fill();
  ctx.fillStyle = color;
  const fw = Math.max(0, Math.min(1, frac)) * (w - 4);
  if (fw > 2) { ctx.beginPath(); ctx.roundRect(x + 2, y + 2, fw, 12, 5); ctx.fill(); }
  ctx.font = 'bold 11px Georgia, serif'; ctx.textAlign = 'left';
  ctx.fillStyle = '#fff6e0';
  ctx.fillText(label, x + 8, y + 12.5);
}

export function drawHud(ctx, S) {
  const p = S.player;
  panel(ctx, 16, 16, 292, 104);
  ctx.font = 'bold 19px Georgia, serif'; ctx.textAlign = 'left';
  ctx.fillStyle = C.parchment;
  ctx.fillText('Wren of Emberfall', 32, 44);
  ctx.font = '13px Georgia, serif'; ctx.fillStyle = '#d8c49a';
  const place = nearestPlace(S);
  ctx.fillText(place, 32, 64);
  bar(ctx, 32, 74, 200, p.hp / p.maxHp, '#d84a4a', `♥ ${Math.ceil(p.hp)} / ${p.maxHp}`);
  bar(ctx, 32, 94, 200, p.stamina / 100, '#58b368', 'stamina');
  ctx.font = '15px Georgia, serif'; ctx.fillStyle = C.parchment; ctx.textAlign = 'left';
  ctx.fillText(`◆ ${S.inv.shards}   ❀ ${S.inv.herbs}   ● ${S.inv.berries}`, 240, 88);
  ctx.fillText(p.mounted ? '🐴 Bramble' : '', 240, 108);

  drawQuestTracker(ctx, S);
  drawMinimap(ctx, S);
  drawCompass(ctx, S);

  if (S.dialogue) drawDialogue(ctx, S);
  if (S.toast) {
    const a = Math.min(1, S.toast.t);
    ctx.globalAlpha = a;
    panel(ctx, VIEW_W / 2 - 300, 86, 600, S.toast.sub ? 84 : 58, 0.92);
    ctx.font = 'bold 24px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillStyle = C.gold;
    ctx.fillText(S.toast.text, VIEW_W / 2, 124);
    if (S.toast.sub) {
      ctx.font = '16px Georgia, serif'; ctx.fillStyle = C.parchment;
      ctx.fillText(S.toast.sub, VIEW_W / 2, 150);
    }
    ctx.globalAlpha = 1;
  }
  // Interact prompt.
  if (S.prompt && !S.dialogue) {
    ctx.font = 'bold 17px Georgia, serif'; ctx.textAlign = 'center';
    const w = ctx.measureText(S.prompt).width + 36;
    panel(ctx, VIEW_W / 2 - w / 2, VIEW_H - 92, w, 40, 0.9);
    ctx.fillStyle = C.parchment;
    ctx.fillText(S.prompt, VIEW_W / 2, VIEW_H - 66);
  }
}

function nearestPlace(S) {
  let best = 'The open vale', bd = 1e9;
  for (const lm of LANDMARKS) {
    const d = Math.hypot(lm.x - S.player.x, lm.y - S.player.y);
    if (d < bd) { bd = d; best = lm.name; }
  }
  return bd < 420 ? best : 'The open vale';
}

function drawQuestTracker(ctx, S) {
  const q = currentQuest(S);
  panel(ctx, 16, 132, 340, q ? 92 : 56);
  ctx.textAlign = 'left';
  ctx.font = 'bold 13px Georgia, serif'; ctx.fillStyle = C.gold;
  ctx.fillText('✦ CURRENT TASK', 32, 156);
  if (!q) {
    ctx.font = '16px Georgia, serif'; ctx.fillStyle = C.parchment;
    ctx.fillText('The vale is at peace. Roam free!', 32, 182);
    return;
  }
  ctx.font = 'bold 18px Georgia, serif'; ctx.fillStyle = C.parchment;
  ctx.fillText(q.title, 32, 180);
  ctx.font = '14.5px Georgia, serif'; ctx.fillStyle = '#e4d5ae';
  let line;
  if (S.questState === 'available') line = `Speak with ${q.giver}  (follow the !)`;
  else if (S.questState === 'ready') line = q.id === 'herbs'
    ? 'Carry the moonpetals to the Old Mill'
    : `Return to ${q.giver}  (follow the ?)`;
  else if (q.kind === 'visit') line = 'Light the Sun Shrine brazier (E)';
  else line = `${q.kind === 'slay' ? 'Wolves driven off' : 'Gathered'}: ${S.questProgress} / ${q.need}`;
  ctx.fillText(line, 32, 204);
  const t = questTarget(S);
  if (t) {
    const d = Math.round(Math.hypot(t.x - S.player.x, t.y - S.player.y) / 10);
    ctx.fillStyle = '#b8e0ff';
    ctx.fillText(`➤ ${t.label} · ${d} paces`, 32, 222 - 6);
  }
}

function drawMinimap(ctx, S) {
  const mx = VIEW_W - 196, my = 16, mw = 180, mh = 134;
  panel(ctx, mx - 6, my - 6, mw + 12, mh + 30);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(mx, my, mw, mh, 8); ctx.clip();
  ctx.fillStyle = '#5d8a4a'; ctx.fillRect(mx, my, mw, mh);
  const sx = mw / WORLD_W, sy = mh / WORLD_H;
  ctx.fillStyle = C.water;
  ctx.beginPath();
  ctx.ellipse(mx + S.world.lake.x * sx, my + S.world.lake.y * sy,
    S.world.lake.rx * sx, S.world.lake.ry * sy, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(233,213,170,.8)'; ctx.lineWidth = 1.6;
  for (const pts of S.world.roads) {
    ctx.beginPath();
    pts.forEach((p, i) => i ? ctx.lineTo(mx + p.x * sx, my + p.y * sy)
                            : ctx.moveTo(mx + p.x * sx, my + p.y * sy));
    ctx.stroke();
  }
  for (const lm of LANDMARKS) {
    ctx.fillStyle = S.discovered.has(lm.id) ? C.gold : 'rgba(255,255,255,.45)';
    ctx.beginPath(); ctx.arc(mx + lm.x * sx, my + lm.y * sy, 3.2, 0, TAU); ctx.fill();
  }
  const t = questTarget(S);
  if (t) {
    const pulse = 4 + Math.sin(S.time * 5) * 1.6;
    ctx.strokeStyle = '#ffd23a'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(mx + t.x * sx, my + t.y * sy, pulse + 3, 0, TAU); ctx.stroke();
    ctx.fillStyle = '#ffd23a';
    ctx.beginPath(); ctx.arc(mx + t.x * sx, my + t.y * sy, 3, 0, TAU); ctx.fill();
  }
  // Player arrow.
  const px = mx + S.player.x * sx, py = my + S.player.y * sy;
  ctx.save(); ctx.translate(px, py); ctx.rotate(Math.atan2(S.player.vy, S.player.vx) || 0);
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.moveTo(7, 0); ctx.lineTo(-5, -4.5); ctx.lineTo(-5, 4.5); ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.restore();
  ctx.font = '12px Georgia, serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#d8c49a';
  ctx.fillText('M — map of the vale', mx + mw / 2, my + mh + 18);
}

function drawCompass(ctx, S) {
  const t = questTarget(S);
  if (!t) return;
  const dx = t.x - S.player.x, dy = t.y - S.player.y;
  const d = Math.hypot(dx, dy);
  if (d < 260) return;
  const a = Math.atan2(dy, dx);
  const cx = VIEW_W / 2 + Math.cos(a) * 330;
  const cy = VIEW_H / 2 + Math.sin(a) * 240;
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(a);
  ctx.fillStyle = 'rgba(255,210,58,.92)';
  ctx.beginPath(); ctx.moveTo(20, 0); ctx.lineTo(-10, -11); ctx.lineTo(-4, 0); ctx.lineTo(-10, 11);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.font = 'bold 13px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(36,26,16,.75)';
  const label = `${t.label} ${Math.round(d / 10)}`;
  const w = ctx.measureText(label).width + 16;
  ctx.beginPath(); ctx.roundRect(cx - w / 2, cy + 16, w, 20, 6); ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText(label, cx, cy + 30);
}

function drawDialogue(ctx, S) {
  const d = S.dialogue;
  panel(ctx, VIEW_W / 2 - 430, VIEW_H - 196, 860, 132, 0.94);
  ctx.textAlign = 'left';
  ctx.font = 'bold 20px Georgia, serif'; ctx.fillStyle = C.gold;
  ctx.fillText(d.name, VIEW_W / 2 - 396, VIEW_H - 158);
  ctx.font = '19px Georgia, serif'; ctx.fillStyle = C.parchment;
  wrapText(ctx, d.text, VIEW_W / 2 - 396, VIEW_H - 126, 792, 26);
  ctx.font = '14px Georgia, serif'; ctx.fillStyle = '#b8a888'; ctx.textAlign = 'right';
  ctx.fillText('E / click — continue', VIEW_W / 2 + 396, VIEW_H - 82);
}

export function wrapText(ctx, text, x, y, maxW, lh) {
  const words = text.split(' ');
  let line = '', yy = y;
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, x, yy); line = word; yy += lh;
    } else line = test;
  }
  if (line) ctx.fillText(line, x, yy);
  return yy;
}

export function drawMap(ctx, S) {
  ctx.fillStyle = 'rgba(20,16,10,.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const mx = 150, my = 44, mw = VIEW_W - 300, mh = VIEW_H - 158;
  ctx.fillStyle = '#e9dcb8';
  ctx.beginPath(); ctx.roundRect(mx - 14, my - 14, mw + 28, mh + 58, 16); ctx.fill();
  ctx.strokeStyle = '#7a5a38'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.roundRect(mx - 14, my - 14, mw + 28, mh + 58, 16); ctx.stroke();
  ctx.save();
  ctx.beginPath(); ctx.roundRect(mx, my, mw, mh, 10); ctx.clip();
  ctx.fillStyle = '#8fbc67'; ctx.fillRect(mx, my, mw, mh);
  const sx = mw / WORLD_W, sy = mh / WORLD_H;
  // Forest + peak shading.
  ctx.fillStyle = 'rgba(62,110,58,.55)';
  ctx.beginPath(); ctx.ellipse(mx + 1800 * sx, my + 900 * sy, 560 * sx, 460 * sy, 0, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.ellipse(mx + 700 * sx, my + 450 * sy, 620 * sx, 420 * sy, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#9a9184';
  ctx.beginPath();
  ctx.moveTo(mx + 2670 * sx, my + 490 * sy);
  ctx.lineTo(mx + 2910 * sx, my + 90 * sy);
  ctx.lineTo(mx + 3330 * sx, my + 490 * sy);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = C.water;
  ctx.beginPath();
  ctx.ellipse(mx + S.world.lake.x * sx, my + S.world.lake.y * sy,
    S.world.lake.rx * sx, S.world.lake.ry * sy, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = C.water; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath();
  S.world.river.forEach((p, i) => i ? ctx.lineTo(mx + p.x * sx, my + p.y * sy)
                                     : ctx.moveTo(mx + p.x * sx, my + p.y * sy));
  ctx.stroke();
  // Roads (the routes).
  ctx.strokeStyle = '#c9a86a'; ctx.lineWidth = 5; ctx.lineJoin = 'round';
  for (const pts of S.world.roads) {
    ctx.beginPath();
    pts.forEach((p, i) => i ? ctx.lineTo(mx + p.x * sx, my + p.y * sy)
                            : ctx.moveTo(mx + p.x * sx, my + p.y * sy));
    ctx.stroke();
  }
  // Gold route to the current target: dashed line from player.
  const t = questTarget(S);
  if (t) {
    ctx.strokeStyle = '#e8a81c'; ctx.lineWidth = 4; ctx.setLineDash([12, 9]);
    ctx.lineDashOffset = -S.time * 40;
    ctx.beginPath();
    ctx.moveTo(mx + S.player.x * sx, my + S.player.y * sy);
    const midx = (S.player.x + t.x) / 2, midy = Math.min(S.player.y, t.y) - 260;
    ctx.quadraticCurveTo(mx + midx * sx, my + midy * sy, mx + t.x * sx, my + t.y * sy);
    ctx.stroke(); ctx.setLineDash([]);
    const pulse = 12 + Math.sin(S.time * 5) * 3;
    ctx.strokeStyle = '#e8a81c'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.arc(mx + t.x * sx, my + t.y * sy, pulse, 0, TAU); ctx.stroke();
    ctx.font = 'bold 26px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillStyle = '#b87a10';
    ctx.fillText('✦', mx + t.x * sx, my + t.y * sy + 9);
  }
  // Landmarks.
  ctx.textAlign = 'center';
  for (const lm of LANDMARKS) {
    const x = mx + lm.x * sx, y = my + lm.y * sy;
    const known = S.discovered.has(lm.id);
    ctx.font = '22px Georgia, serif';
    ctx.fillStyle = known ? '#5a3d22' : 'rgba(90,61,34,.4)';
    ctx.fillText(known ? lm.icon : '?', x, y + 7);
    ctx.font = 'bold 14.5px Georgia, serif';
    ctx.fillStyle = known ? '#3a2a16' : 'rgba(58,42,22,.45)';
    ctx.fillText(known ? lm.name : 'unexplored', x, y + 28);
  }
  // Player + horse.
  const px = mx + S.player.x * sx, py = my + S.player.y * sy;
  ctx.fillStyle = '#2e6e8c';
  ctx.beginPath(); ctx.arc(px, py, 9, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(px, py, 9, 0, TAU); ctx.stroke();
  ctx.font = 'bold 14px Georgia, serif'; ctx.fillStyle = '#2e6e8c';
  ctx.fillText('YOU', px, py - 16);
  ctx.restore();
  ctx.font = 'bold 27px Georgia, serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#3a2a16';
  ctx.fillText('🗺  Map of Emberfall Vale', VIEW_W / 2, my + mh + 30);
  ctx.font = '14px Georgia, serif'; ctx.fillStyle = '#6e5638';
  ctx.fillText('Gold dashes: your route · M / Esc — close', VIEW_W / 2, my + mh + 50);
}

export function drawQuestLog(ctx, S) {
  ctx.fillStyle = 'rgba(20,16,10,.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, VIEW_W / 2 - 420, 70, 840, 560, 0.96);
  ctx.textAlign = 'center';
  ctx.font = 'bold 30px Georgia, serif'; ctx.fillStyle = C.gold;
  ctx.fillText('📜 Quest Log', VIEW_W / 2, 122);
  let y = 168;
  QUESTS.forEach((q, i) => {
    const done = i < S.questIdx || (i === S.questIdx && S.questState === 'done');
    const active = i === S.questIdx && !done;
    ctx.textAlign = 'left';
    ctx.font = 'bold 20px Georgia, serif';
    ctx.fillStyle = done ? '#8fbc67' : active ? C.parchment : '#9a8a6e';
    ctx.fillText(`${done ? '✓' : active ? '➤' : '·'} ${q.title}`, VIEW_W / 2 - 380, y);
    ctx.font = '15px Georgia, serif'; ctx.fillStyle = '#c9bda0'; ctx.textAlign = 'right';
    ctx.fillText(q.giver, VIEW_W / 2 + 380, y);
    ctx.textAlign = 'left';
    ctx.font = '16px Georgia, serif'; ctx.fillStyle = done || active ? '#e4d5ae' : '#8a7a5e';
    y = wrapText(ctx, q.text, VIEW_W / 2 - 380, y + 26, 760, 22) + 18;
    ctx.font = 'italic 14.5px Georgia, serif'; ctx.fillStyle = '#b8a888';
    ctx.fillText(`Reward: ${q.reward}`, VIEW_W / 2 - 380, y);
    y += 42;
  });
  ctx.textAlign = 'center';
  ctx.font = '15px Georgia, serif'; ctx.fillStyle = '#b8a888';
  ctx.fillText(`Shards ◆ ${S.inv.shards} · Moonpetals ❀ ${S.inv.herbs} · Berries ● ${S.inv.berries} · Wolves driven off ${S.kills} · Q / Esc — close`,
    VIEW_W / 2, 606);
}

export function drawTitle(ctx, S) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, 'rgba(24,34,52,.25)');
  g.addColorStop(0.55, 'rgba(24,26,20,.08)');
  g.addColorStop(1, 'rgba(20,14,8,.62)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.font = 'bold 84px Georgia, serif';
  ctx.fillStyle = 'rgba(0,0,0,.45)';
  ctx.fillText('Emberfall Vale', VIEW_W / 2 + 3, 153);
  const tg = ctx.createLinearGradient(0, 80, 0, 160);
  tg.addColorStop(0, '#ffe9a8'); tg.addColorStop(1, '#e8a81c');
  ctx.fillStyle = tg;
  ctx.fillText('Emberfall Vale', VIEW_W / 2, 150);
  ctx.font = 'italic 23px Georgia, serif'; ctx.fillStyle = '#fff3d8';
  ctx.fillText('An open-world errand across one wide, wild vale', VIEW_W / 2, 192);
  panel(ctx, VIEW_W / 2 - 400, 228, 800, 196, 0.82);
  ctx.font = '18.5px Georgia, serif'; ctx.fillStyle = C.parchment;
  const lines = [
    'The hearth-fire of Emberfall scattered its ember shards to the winds.',
    'Ride Bramble the horse, help the villagers, brave ash-wolves in the',
    'Whisper Grove, pick moonpetals at Silver Falls — then carry the',
    'flame east and light the Sun Shrine.',
    '',
    'WASD move · Shift sprint · E talk / gather · Click swing',
    'F mount horse · M map & route · Q quest log',
  ];
  lines.forEach((l, i) => ctx.fillText(l, VIEW_W / 2, 268 + i * 27));
  const pulse = 0.72 + Math.sin(S.time * 3.4) * 0.28;
  ctx.globalAlpha = pulse;
  ctx.font = 'bold 30px Georgia, serif'; ctx.fillStyle = '#ffd23a';
  ctx.fillText('▶  Click or press Enter to begin', VIEW_W / 2, 512);
  ctx.globalAlpha = 1;
  ctx.font = '15px Georgia, serif'; ctx.fillStyle = '#e4d5ae';
  ctx.fillText('4 quests · 8 landmarks · 24 ember shards · one good horse', VIEW_W / 2, 556);
}

export function drawEnd(ctx, S, won) {
  ctx.fillStyle = won ? 'rgba(40,26,8,.55)' : 'rgba(30,8,8,.62)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.font = 'bold 66px Georgia, serif';
  ctx.fillStyle = won ? '#ffd23a' : '#e05252';
  ctx.fillText(won ? '☀ The Shrine Burns Bright' : 'The Vale Claims Another', VIEW_W / 2, 210);
  ctx.font = '21px Georgia, serif'; ctx.fillStyle = C.parchment;
  const mins = Math.floor(S.elapsed / 60), secs = Math.floor(S.elapsed % 60);
  const lines = won ? [
    'Emberfall\'s hearth-fire roars again, and every road home is lit.',
    `Time ${mins}:${String(secs).padStart(2, '0')} · Shards ◆ ${S.inv.shards} · Wolves driven off ${S.kills}`,
    `Landmarks discovered ${S.discovered.size} / ${LANDMARKS.length}`,
  ] : [
    'Bramble drags you back to the village square, mostly in one piece.',
    `Quests finished ${S.questIdx} / ${QUESTS.length} · Shards ◆ ${S.inv.shards}`,
  ];
  lines.forEach((l, i) => ctx.fillText(l, VIEW_W / 2, 272 + i * 34));
  const pulse = 0.72 + Math.sin(S.time * 3.4) * 0.28;
  ctx.globalAlpha = pulse;
  ctx.font = 'bold 27px Georgia, serif'; ctx.fillStyle = '#ffd23a';
  ctx.fillText(won ? 'Enter — roam the vale again' : 'Enter — wake up in the village', VIEW_W / 2, 430);
  ctx.globalAlpha = 1;
}
