// 시드로 방을 만든다. 방장과 손님이 같은 시드로 같은 방을 얻는다.
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
import { BIOMES, ROOMS_PER_BIOME } from './data.js';
export const TILE = 4;

const BREAK = { // 부술 수 있는 물건
  0: ['barrel_large', 'barrel_small', 'box_small', 'trunk_medium_B'], 1: ['barrel_large', 'barrel_large_decorated', 'box_large', 'crates_stacked', 'keg', 'box_small_decorated', 'barrel_small_stack'],
  2: ['pumpkin_orange', 'pumpkin_orange_jackolantern', 'pumpkin_yellow_jackolantern', 'skull_candle', 'pumpkin_orange_small'],
};
const SOLID = { 0: ['pillar', 'pillar_decorated', 'coffin'], 1: ['pillar', 'pillar_decorated', 'box_stacked'], 2: ['pillar', 'grave_A', 'grave_B', 'coffin_decorated', 'shrine_candles'] };
export const RAD = { pillar: .95, pillar_decorated: .95, coffin: 1.2, coffin_decorated: 1.2, box_stacked: 1.7, grave_A: .95, grave_B: .95, shrine_candles: .7, barrel_large: .9, barrel_large_decorated: .9, barrel_small: .55, box_small: .55, box_large: .95, trunk_medium_B: .5, crates_stacked: 1.1, keg: .95, box_small_decorated: .6, barrel_small_stack: .8, pumpkin_orange: .5, pumpkin_orange_jackolantern: .75, pumpkin_yellow_jackolantern: .75, skull_candle: .5, pumpkin_orange_small: .35 };

// n: 함께하는 인원. 셋부터 방이 넓어진다. 방장과 손님이 같은 값을 써야 같은 방이 된다
export function makeLevel(seed, biome, type, n = 1, one = false) { // one: 보스 바로 앞 방. 문이 하나뿐이다
  const R = rng(seed * 7919 + biome * 131 + 17), pick = a => a[(R() * a.length) | 0];
  const boss = type === 'boss', calm = type === 'shop' || type === 'spring';
  const g = Math.max(0, Math.min(4, n) - 1), bs = BIOMES[biome].base; // 두 명 +1칸, 세 명 +3칸, 네 명 +4칸
  const gw = [0, 1, 3, 4][g], gh = [0, 0, 1, 2][g];
  const W = boss ? 9 + [0, 0, 2, 4][g] : calm ? 5 + (g > 1 ? 2 : 0) : 7 + (R() * 3 | 0) + gw, H = boss ? 7 + [0, 0, 1, 2][g] : calm ? 4 + (g > 1 ? 1 : 0) : 5 + (R() * 3 | 0) + gh, big = boss || calm ? 1 : W * H / (W - gw) / (H - gh);
  const cell = Array.from({ length: H }, () => Array(W).fill(1));
  if (!boss && !calm) { // 모서리를 잘라 방 모양을 바꾼다. 북쪽 가운데(문)와 남쪽 가운데(입구)는 남긴다
    for (const [cx, cz] of [[0, 0], [1, 0], [0, 1], [1, 1]]) if (R() < .5) {
      const w = 1 + (R() * 2 | 0), h = 1 + (R() * (H > 5 ? 2 : 1) | 0);
      for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) cell[cz ? H - 1 - j : j][cx ? W - 1 - i : i] = 0;
    }
  }
  const ox = -(W - 1) * TILE / 2, oz = -(H - 1) * TILE / 2;
  const L = { boss: BIOMES[biome].bosses[0], seed, biome, type, n, W, H, cell, ox, oz, solids: [], breaks: [], decor: [], doors: [], torches: [] };
  L.isFloor = (x, z) => { const i = Math.round((x - ox) / TILE), j = Math.round((z - oz) / TILE); return j >= 0 && j < H && i >= 0 && i < W && !!cell[j][i]; };
  const mid = (W - 1) / 2;
  L.spawn = { x: ox + mid * TILE, z: oz + (H - 1) * TILE };
  // 북쪽 문 두 개 자리
  const dw = W % 2 ? W > 8 ? 2 : 1 : 1.5, dcols = boss || one ? [mid] : [mid - dw, mid + dw]; // 두 문은 적어도 8칸 넘게 떨어진다
  const north = i => { for (let j = 0; j < H; j++) if (cell[j][i]) return j; return 0; };
  for (const c of dcols) { const i = Math.round(c); L.doors.push({ x: ox + i * TILE, z: oz + north(i) * TILE - TILE / 2, i }); }
  const near = (x, z, d) => L.solids.some(s => Math.hypot(s.x - x, s.z - z) < d + s.r) || L.breaks.some(s => Math.hypot(s.x - x, s.z - z) < d + s.r)
    || Math.hypot(L.spawn.x - x, L.spawn.z - z) < d + 3.2 || L.doors.some(s => Math.hypot(s.x - x, s.z - z) < d + 3);
  const inside = (x, z, m) => L.isFloor(x - m, z - m) && L.isFloor(x + m, z - m) && L.isFloor(x - m, z + m) && L.isFloor(x + m, z + m);
  const rnd = () => [ox + (R() * W - .5) * TILE, oz + (R() * H - .5) * TILE];
  if (boss) { for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) L.solids.push({ n: bs === 2 ? 'pillar' : 'pillar_decorated', x: sx * (W * 2 - 8.5), z: sz * (H * 2 - 8), r: .95, a: 0 }); }
  else if (!calm) {
    const c = Math.round((2 + (R() * 3 | 0)) * big);
    for (let k = 0, t = 0; k < c && t < 80; t++) { const [x, z] = rnd(), nm = pick(SOLID[bs]), r = RAD[nm]; if (!inside(x, z, r + 1.6) || near(x, z, r + 2.2)) continue; L.solids.push({ n: nm, x, z, r, a: nm.startsWith('pillar') ? 0 : (R() * 4 | 0) * Math.PI / 2 }); k++; }
  }
  const nb = calm ? 3 : boss ? 6 + g : Math.round((9 + (R() * 7 | 0)) * (big + 1) / 2);
  for (let k = 0, t = 0; k < nb && t < 200; t++) { // 벽 근처에 무리지어 놓는다
    const [x, z] = rnd(), nm = pick(BREAK[bs]), r = RAD[nm];
    if (!inside(x, z, r + .35) || inside(x, z, r + 2.3) || near(x, z, r + .15)) continue;
    L.breaks.push({ n: nm, x, z, r, a: R() * 6.28 }); k++;
  }
  // 충돌 없는 장식. 금화나 물약처럼 주울 수 있어 보이는 것은 놓지 않는다
  const deco = bs === 2 ? ['bone_A', 'bone_B', 'bone_C', 'path_A', 'path_B', 'path_C', 'path_D', 'candle_melted', 'gravemarker_A', 'bone_A'] : bs === 1 ? ['bone_A', 'bone_B', 'bone_C', 'candle_triple', 'bone_B', 'stool'] : ['bone_A', 'bone_B', 'bone_C', 'candle_lit', 'candle_triple', 'bone_A', 'ribcage'];
  for (let k = 0, t = 0; k < 14 * big && t < 200; t++) { const [x, z] = rnd(); if (!inside(x, z, .7) || near(x, z, .3)) continue; L.decor.push({ n: pick(deco), x, z, a: R() * 6.28 }); k++; }
  L.key = seed + ':' + biome + ':' + type + ':' + n + (one ? ':1' : '');
  L.gate = one;
  return L;
}

// 문 앞에 섰는가. 문 하나의 폭 안에 들어와야 한다
export const atDoor = (D, p) => Math.abs(p.x - D.x) < 1.4 && p.z - D.z < 2.1;
export const DWELL = .35; // 모두 문을 고른 뒤 넘어가기까지(초)
// 들어설 때 서는 자리
export const seat = (L, i, n) => n < 2 ? { x: L.spawn.x, z: L.spawn.z + .6 } : { x: L.spawn.x + (i % 2 ? 1.3 : -1.3), z: L.spawn.z + (i > 1 ? -1.7 : .6) };

// 원을 방 안쪽, 장애물 바깥으로 밀어낸다. broken: 부서진 물건 집합
export function collide(L, p, r, broken) {
  for (let k = 0; k < 2; k++) {
    for (const s of L.solids) push(p, s, r);
    for (let i = 0; i < L.breaks.length; i++) if (!broken || !broken.has(i)) push(p, L.breaks[i], r);
    const ci = Math.round((p.x - L.ox) / TILE), cj = Math.round((p.z - L.oz) / TILE);
    const F = (i, j) => j >= 0 && j < L.H && i >= 0 && i < L.W && L.cell[j][i];
    if (!F(ci, cj)) { // 완전히 벗어났으면 가장 가까운 칸으로
      let b = 1e9, bx = 0, bz = 0;
      for (let j = 0; j < L.H; j++) for (let i = 0; i < L.W; i++) if (L.cell[j][i]) { const cx = L.ox + i * TILE, cz = L.oz + j * TILE, m = TILE / 2 - r, nx = Math.max(cx - m, Math.min(cx + m, p.x)), nz = Math.max(cz - m, Math.min(cz + m, p.z)), d = (nx - p.x) ** 2 + (nz - p.z) ** 2; if (d < b) { b = d; bx = nx; bz = nz; } }
      p.x = bx; p.z = bz; continue;
    }
    const cx = L.ox + ci * TILE, cz = L.oz + cj * TILE, h = TILE / 2, dx = p.x - cx, dz = p.z - cz, m = h - r - .45;
    if (dx > m && !F(ci + 1, cj)) p.x = cx + m; if (dx < -m && !F(ci - 1, cj)) p.x = cx - m;
    if (dz > m && !F(ci, cj + 1)) p.z = cz + m; if (dz < -m && !F(ci, cj - 1)) p.z = cz - m;
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) if (!F(ci + sx, cj + sz) && F(ci + sx, cj) && F(ci, cj + sz)) { // 바깥 모서리
      const kx = cx + sx * (h - .45), kz = cz + sz * (h - .45), ax = p.x - kx, az = p.z - kz;
      if (ax * sx > -r && az * sz > -r) { const px = -r - ax * sx, pz = -r - az * sz; if (px > pz) p.x += px * sx; else p.z += pz * sz; }
    }
  }
  return p;
}
function push(p, s, r) { const dx = p.x - s.x, dz = p.z - s.z, d = Math.hypot(dx, dz), m = s.r + r; if (d < m) { if (d < 1e-4) { p.x += m; return; } p.x = s.x + dx / d * m; p.z = s.z + dz / d * m; } }

// 길찾기: 1칸(1유닛) 격자에서 목표까지의 거리장
export function flowField(L, tx, tz, broken) {
  const G = L.grid || (L.grid = makeGrid(L)); const { w, h } = G; const dist = new Int16Array(w * h).fill(-1);
  const at = (x, z) => [Math.max(0, Math.min(w - 1, Math.round(x - G.x))), Math.max(0, Math.min(h - 1, Math.round(z - G.z)))];
  const [a, b] = at(tx, tz), q = [b * w + a]; dist[q[0]] = 0;
  for (let k = 0; k < q.length; k++) { const c = q[k], x = c % w, z = c / w | 0, d = dist[c] + 1;
    if (x > 0 && dist[c - 1] < 0 && ok(c - 1)) { dist[c - 1] = d; q.push(c - 1); } if (x < w - 1 && dist[c + 1] < 0 && ok(c + 1)) { dist[c + 1] = d; q.push(c + 1); }
    if (z > 0 && dist[c - w] < 0 && ok(c - w)) { dist[c - w] = d; q.push(c - w); } if (z < h - 1 && dist[c + w] < 0 && ok(c + w)) { dist[c + w] = d; q.push(c + w); } }
  function ok(c) { return G.free[c] === 1 || (G.free[c] > 1 && broken && broken.has(G.free[c] - 2)); }
  return (x, z) => { const [i, j] = at(x, z); let best = dist[j * w + i], vx = 0, vz = 0; if (best < 0) best = 9999;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { const u = i + dx, v = j + dz; if (u < 0 || v < 0 || u >= w || v >= h) continue; const d = dist[v * w + u]; if (d >= 0 && d < best) { const n = Math.hypot(dx, dz) || 1; vx += dx / n * (best - d); vz += dz / n * (best - d); } }
    const n = Math.hypot(vx, vz); return n ? [vx / n, vz / n] : null; };
}
function makeGrid(L) {
  const x = L.ox - 2, z = L.oz - 2, w = L.W * TILE + 1, h = L.H * TILE + 1, free = new Uint8Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const X = x + i, Z = z + j; let v = 0;
    if (L.isFloor(X, Z)) { v = 1; for (const s of L.solids) if (Math.hypot(s.x - X, s.z - Z) < s.r + .55) v = 0; if (v) L.breaks.forEach((s, k) => { if (Math.hypot(s.x - X, s.z - Z) < s.r + .4) v = k + 2; }); }
    free[j * w + i] = v; }
  return { x, z, w, h, free };
}
export const beforeBoss = room => room % ROOMS_PER_BIOME === ROOMS_PER_BIOME - 2;
