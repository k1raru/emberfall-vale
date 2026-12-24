// Procedural vale: terrain blobs, roads, props, pickups, colliders.
// Deterministic from a seed so screenshots and playthroughs agree.
import { WORLD_W, WORLD_H, LANDMARKS } from './config.js';

export function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const dist = (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1);

export function buildWorld(seed = 7) {
  const rnd = mulberry(seed);
  const world = {
    seed, patches: [], trees: [], rocks: [], houses: [], colliders: [],
    shards: [], herbs: [], berries: [], lamps: [], fences: [],
    lake: { x: 2620, y: 780, rx: 430, ry: 300 },
    river: [], roads: [],
  };

  // Meadow / forest floor patches.
  for (let i = 0; i < 260; i++) {
    world.patches.push({
      x: rnd() * WORLD_W, y: rnd() * WORLD_H,
      r: 60 + rnd() * 190, kind: rnd(),
    });
  }

  // Roads: village to every landmark, as gentle polylines (the "route").
  const village = LANDMARKS[0];
  for (const lm of LANDMARKS.slice(1)) {
    const pts = [];
    const steps = 26;
    const bendAmt = (rnd() > 0.5 ? 1 : -1) * (90 + rnd() * 110);
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const bend = bendAmt;
      const dx = lm.x - village.x, dy = lm.y - village.y;
      const len = Math.hypot(dx, dy) || 1;
      pts.push({
        x: village.x + dx * t + (-dy / len) * bend * Math.sin(t * Math.PI),
        y: village.y + dy * t + (dx / len) * bend * Math.sin(t * Math.PI),
      });
    }
    world.roads.push(pts);
  }
  // River from Silver Falls lake down to the south edge.
  for (let i = 0; i <= 30; i++) {
    const t = i / 30;
    world.river.push({
      x: 2620 + Math.sin(t * 5.2) * 260 - t * 420,
      y: 980 + t * (WORLD_H - 980),
      w: 46 + Math.sin(t * 9) * 10,
    });
  }

  const inWater = (x, y) => {
    const e = ((x - world.lake.x) / world.lake.rx) ** 2 + ((y - world.lake.y) / world.lake.ry) ** 2;
    if (e < 1.05) return true;
    return world.river.some(p => dist(x, y, p.x, p.y) < p.w + 14);
  };
  const nearRoad = (x, y) => world.roads.some(pts =>
    pts.some(p => dist(x, y, p.x, p.y) < 52));
  const nearLandmark = (x, y, r) => LANDMARKS.some(l => dist(x, y, l.x, l.y) < r);

  // Village houses around the square.
  const houseSpots = [
    [-150, -110], [30, -150], [190, -90], [-210, 40], [230, 60],
    [-120, 170], [120, 190], [300, -190], [-320, -60],
  ];
  for (const [ox, oy] of houseSpots) {
    const h = { x: village.x + ox, y: village.y + oy, w: 92, h: 74, hue: rnd() };
    world.houses.push(h);
    world.colliders.push({ x: h.x, y: h.y + 8, r: 46 });
  }
  // Mill, watchtower, shrine, camp structures as big colliders.
  for (const id of ['mill', 'watch', 'shrine', 'camp']) {
    const lm = LANDMARKS.find(l => l.id === id);
    world.colliders.push({ x: lm.x, y: lm.y, r: 58 });
  }

  // Trees: dense in the grove and north, sparse on meadows.
  let guard = 0;
  while (world.trees.length < 520 && guard++ < 9000) {
    const x = 40 + rnd() * (WORLD_W - 80), y = 40 + rnd() * (WORLD_H - 80);
    const groveBias = dist(x, y, 1800, 900) < 560 ? 0.95 : 0.42;
    if (rnd() > groveBias) continue;
    if (inWater(x, y) || nearRoad(x, y) || nearLandmark(x, y, 150)) continue;
    const pine = y < 850 || rnd() < 0.35;
    world.trees.push({ x, y, s: 0.8 + rnd() * 0.7, pine, sway: rnd() * 6.28 });
    world.colliders.push({ x, y: y + 6, r: 13 });
  }
  // Rocks, thick near Cinder Peak.
  guard = 0;
  while (world.rocks.length < 130 && guard++ < 4000) {
    const peak = rnd() < 0.55;
    const x = peak ? 2550 + rnd() * 800 : rnd() * WORLD_W;
    const y = peak ? rnd() * 700 : rnd() * WORLD_H;
    if (inWater(x, y) || nearRoad(x, y) || nearLandmark(x, y, 110)) continue;
    world.rocks.push({ x, y, s: 0.7 + rnd() * 1.3, rot: rnd() * 6.28 });
    world.colliders.push({ x, y, r: 20 });
  }
  // Fences + lamps in the village.
  for (let i = 0; i < 14; i++) {
    world.fences.push({ x: village.x - 300 + i * 46, y: village.y + 300 });
  }
  for (const [ox, oy] of [[-90, -40], [110, -30], [-60, 120], [160, 130], [0, -230]]) {
    world.lamps.push({ x: village.x + ox, y: village.y + oy });
  }

  // Ember shards: scattered, a few rich clusters at peak / falls / shrine.
  const shardSpots = [];
  for (let i = 0; i < 16; i++) shardSpots.push([rnd() * WORLD_W, rnd() * WORLD_H]);
  for (let i = 0; i < 5; i++) shardSpots.push([2850 + rnd() * 420, 140 + rnd() * 420]);
  for (let i = 0; i < 3; i++) shardSpots.push([2750 + (rnd() - 0.5) * 500, 620 + (rnd() - 0.5) * 420]);
  for (const [x, y] of shardSpots) {
    if (inWater(x, y)) continue;
    world.shards.push({ x, y, taken: false, bob: rnd() * 6.28 });
  }
  // Moonpetals by the falls; berry bushes everywhere.
  for (let i = 0; i < 9; i++) {
    world.herbs.push({
      x: 2480 + rnd() * 560, y: 420 + rnd() * 480, taken: false, bob: rnd() * 6.28,
    });
  }
  guard = 0;
  while (world.berries.length < 26 && guard++ < 2000) {
    const x = rnd() * WORLD_W, y = rnd() * WORLD_H;
    if (inWater(x, y) || nearRoad(x, y)) continue;
    world.berries.push({ x, y, taken: false, regrow: 0 });
  }
  world.inWater = inWater;
  return world;
}

export function collide(world, p, radius) {
  p.x = Math.max(30, Math.min(WORLD_W - 30, p.x));
  p.y = Math.max(30, Math.min(WORLD_H - 30, p.y));
  for (const c of world.colliders) {
    const d = dist(p.x, p.y, c.x, c.y);
    const min = c.r + radius;
    if (d > 0.01 && d < min) {
      p.x = c.x + ((p.x - c.x) / d) * min;
      p.y = c.y + ((p.y - c.y) / d) * min;
    }
  }
  // Shallow water slows you; deep water pushes you back to shore.
  const e = ((p.x - world.lake.x) / (world.lake.rx * 0.92)) ** 2
          + ((p.y - world.lake.y) / (world.lake.ry * 0.92)) ** 2;
  if (e < 1) {
    const a = Math.atan2(p.y - world.lake.y, p.x - world.lake.x);
    p.x = world.lake.x + Math.cos(a) * world.lake.rx * 0.94;
    p.y = world.lake.y + Math.sin(a) * world.lake.ry * 0.94;
  }
}
