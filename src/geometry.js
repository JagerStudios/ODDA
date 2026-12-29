// Yerleşim matematiği. Burada three.js ya da DOM kullanılmaz, testler doğrudan çalışır.
import { CATALOG } from './catalog.js';

export const WALLS = ['n', 'e', 's', 'w'];
export const WALL_NAMES = { n: 'Arka duvar', e: 'Sağ duvar', s: 'Ön duvar', w: 'Sol duvar' };
export const LIMITS = { room: [1.5, 12], height: [2, 4.5], size: [0.02, 5] };

const EPS = 0.01;
export const clamp = (v, lo, hi) => (hi < lo ? (lo + hi) / 2 : Math.min(hi, Math.max(lo, v)));
export const round = (v, step = 0.001) => Number((Math.round(v / step) * step).toFixed(4));
export const normDeg = (a) => round(((a % 360) + 360) % 360);
const rad = (deg) => (deg * Math.PI) / 180;

/**
 * Duvarın yerel çerçevesi: içeriden bakınca sol köşe başlangıç noktasıdır,
 * (ux, uz) duvar boyunca sağa, (ix, iz) odanın içine bakar.
 */
export function wallFrame(wall, room) {
  const W = room.width / 2;
  const D = room.depth / 2;
  return {
    n: { ox: -W, oz: -D, ux: 1, uz: 0, ix: 0, iz: 1, length: room.width, rot: 0 },
    e: { ox: W, oz: -D, ux: 0, uz: 1, ix: -1, iz: 0, length: room.depth, rot: 270 },
    s: { ox: W, oz: D, ux: -1, uz: 0, ix: 0, iz: -1, length: room.width, rot: 180 },
    w: { ox: -W, oz: D, ux: 0, uz: -1, ix: 1, iz: 0, length: room.depth, rot: 90 },
  }[wall];
}

/** Döndürülmüş mobilyanın eksenlere paralel yarı ölçüleri. */
export function extents(item) {
  const c = Math.abs(Math.cos(rad(item.rot)));
  const s = Math.abs(Math.sin(rad(item.rot)));
  return { ex: (c * item.w + s * item.d) / 2, ez: (s * item.w + c * item.d) / 2 };
}

export function clampToRoom(item, room) {
  const { ex, ez } = extents(item);
  item.x = round(clamp(item.x, ex - room.width / 2, room.width / 2 - ex));
  item.z = round(clamp(item.z, ez - room.depth / 2, room.depth / 2 - ez));
  return item;
}

/** Duvara yaklaşan mobilyayı duvara yaslar. */
export function snapToWalls(item, room, threshold = 0.1) {
  const { ex, ez } = extents(item);
  const mx = room.width / 2 - ex;
  const mz = room.depth / 2 - ez;
  if (Math.abs(Math.abs(item.x) - mx) < threshold) item.x = round(Math.sign(item.x) * mx);
  if (Math.abs(Math.abs(item.z) - mz) < threshold) item.z = round(Math.sign(item.z) * mz);
  return item;
}

/** Asılı eşyayı verilen duvarda u (sol köşeden merkeze) konumuna yerleştirir. */
export function placeOnWall(item, room, wall, u, y = item.y) {
  const f = wallFrame(wall, room);
  const along = clamp(u, item.w / 2, f.length - item.w / 2);
  item.x = round(f.ox + f.ux * along + (f.ix * item.d) / 2);
  item.z = round(f.oz + f.uz * along + (f.iz * item.d) / 2);
  item.y = CATALOG[item.type]?.ground ? 0 : round(clamp(y, 0, room.height - item.h));
  item.rot = f.rot;
  return item;
}

export const wallOf = (item) => ({ 0: 'n', 270: 'e', 180: 's', 90: 'w' })[normDeg(item.rot)] ?? 'n';

export function wallU(item, room) {
  const f = wallFrame(wallOf(item), room);
  return (item.x - f.ox) * f.ux + (item.z - f.oz) * f.uz;
}

function toLocal(item, x, z) {
  const c = Math.cos(rad(item.rot));
  const s = Math.sin(rad(item.rot));
  const dx = x - item.x;
  const dz = z - item.z;
  return { x: dx * c - dz * s, z: dx * s + dz * c };
}

export function containsPoint(item, x, z) {
  const p = toLocal(item, x, z);
  return Math.abs(p.x) <= item.w / 2 && Math.abs(p.z) <= item.d / 2;
}

/** Taban dikdörtgenleri kesişiyor mu? (ayırıcı eksen testi) */
export function footprintsOverlap(a, b) {
  const axes = [a.rot, a.rot + 90, b.rot, b.rot + 90].map((r) => [Math.cos(rad(r)), -Math.sin(rad(r))]);
  const reach = (it, [x, z]) => {
    const c = Math.cos(rad(it.rot));
    const s = Math.sin(rad(it.rot));
    return (Math.abs(c * x - s * z) * it.w + Math.abs(s * x + c * z) * it.d) / 2;
  };
  return axes.every((ax) => {
    const dist = Math.abs((b.x - a.x) * ax[0] + (b.z - a.z) * ax[1]);
    return dist < reach(a, ax) + reach(b, ax) - EPS;
  });
}

/** Eşyanın bu mobilyada oturacağı yükseklik. Oturamıyorsa null. */
function seatOn(it, s) {
  const def = CATALOG[it.type];
  const on = CATALOG[s.type];
  if (def.onTop && on.surface) return round(s.y + s.h);
  if (def.climbs && on.rest) return round(s.y + on.rest(s.h));
  return null;
}
const sitsOn = (it, s) => {
  const y = seatOn(it, s);
  return y !== null && Math.abs(it.y - y) < EPS && containsPoint(s, it.x, it.z);
};

export function collide(a, b) {
  const A = CATALOG[a.type];
  const B = CATALOG[b.type];
  if (A.flat || B.flat || A.passes || B.passes) return false;
  if ((A.tucks && B.open) || (B.tucks && A.open)) return false;
  if (sitsOn(a, b) || sitsOn(b, a)) return false;
  if (a.y + a.h <= b.y + EPS || b.y + b.h <= a.y + EPS) return false;
  return footprintsOverlap(a, b);
}

export function collisions(items) {
  const hit = new Set();
  for (let i = 0; i < items.length; i++)
    for (let j = i + 1; j < items.length; j++)
      if (collide(items[i], items[j])) hit.add(items[i].id).add(items[j].id);
  return hit;
}

/** Tavan lambalarını tavana, monitör gibi eşyaları altlarındaki en yüksek yüzeye oturtur. */
export function settle(items, room) {
  for (const it of items) {
    const def = CATALOG[it.type];
    if (def.wall) continue;
    it.y = def.ceiling ? round(room.height - it.h) : 0;
    if (!def.onTop && !def.climbs) continue;
    for (const s of items) if (s !== it && containsPoint(s, it.x, it.z)) it.y = Math.max(it.y, seatOn(it, s) ?? 0);
  }
  return items;
}

/** Bir mobilyanın üstünde duran eşyalar, onunla birlikte taşınır. */
export function ridersOf(item, items) {
  return items.filter((it) => it !== item && sitsOn(it, item));
}

/** Mobilyayı değiştirir, üstündekileri aynı hareketle taşır. */
export function moveWithRiders(item, items, change) {
  const riders = ridersOf(item, items).map((r) => ({ r, p: toLocal(item, r.x, r.z), dr: r.rot - item.rot }));
  change(item);
  const c = Math.cos(rad(item.rot));
  const s = Math.sin(rad(item.rot));
  for (const { r, p, dr } of riders) {
    r.x = round(item.x + p.x * c + p.z * s);
    r.z = round(item.z - p.x * s + p.z * c);
    r.rot = normDeg(item.rot + dr);
  }
}

/** Kapının önünde boş kalması gereken alan. */
function doorZones(room, items) {
  const zone = (wall, u, w) => placeOnWall({ w, d: Math.min(w, 0.9), h: 0, y: 0 }, room, wall, u);
  const hung = items.filter((i) => CATALOG[i.type].door === 'swing').map((i) => zone(wallOf(i), wallU(i, room), i.w));
  return room.openings
    .filter((o) => o.type === 'door')
    .map((o) => zone(o.wall, o.offset + o.width / 2, o.width))
    .concat(hung);
}

/** Yeni mobilya için çakışmayan uygun yer: duvar dibi, masanın önü ya da odanın ortası. */
export function findSpot(item, items, room) {
  const def = CATALOG[item.type];
  const others = items.filter((i) => i.id !== item.id);
  const free = (c) => !others.some((o) => collide(c, o));

  if (def.covers) {
    const bare = room.openings.find(
      (o) => o.type === 'window' && !others.some((i) => CATALOG[i.type].covers && wallOf(i) === o.wall && Math.abs(wallU(i, room) - o.offset - o.width / 2) < 0.3),
    );
    if (bare) return coverWindow({ ...item }, bare, room);
  }

  if (def.wall) {
    for (const wall of ['n', 'w', 'e', 's']) {
      const f = wallFrame(wall, room);
      if (item.w > f.length) continue;
      for (let u = item.w / 2; u <= f.length - item.w / 2 + EPS; u += 0.1) {
        const c = placeOnWall({ ...item }, room, wall, u);
        if (free(c) && !hitsOpening(c, wall, u, room, def)) return c;
      }
    }
    return placeOnWall({ ...item }, room, 'n', room.width / 2);
  }

  if (def.onTop && !def.climbs) {
    for (const s of others.filter((o) => CATALOG[o.type].surface))
      for (const k of def.front ? [0, 0.22, -0.22, 0.36, -0.36] : [0, -0.3, 0.3]) {
        const c = Math.cos(rad(s.rot));
        const n = Math.sin(rad(s.rot));
        const f = def.front ? Math.max(0, s.d / 2 - item.d / 2 - 0.07) : 0;
        const spot = { ...item, x: round(s.x + k * s.w * c + f * n), z: round(s.z - k * s.w * n + f * c), y: round(s.y + s.h), rot: s.rot };
        if (item.w <= s.w && item.d <= s.d + 0.05 && free(spot)) return spot;
      }
  }

  const base = def.ceiling ? round(room.height - item.h) : 0;
  const doors = def.flat || def.ceiling ? [] : doorZones(room, others);
  const clear = (c) => free(c) && !doors.some((z) => footprintsOverlap(c, z));

  if (def.tucks && def.cat === 'oturma')
    for (const t of others.filter((o) => CATALOG[o.type].open && o.h > 0.6)) {
      const a = rad(t.rot);
      const out = t.d / 2 + item.d * 0.3;
      const spot = { ...item, x: round(t.x + Math.sin(a) * out), z: round(t.z + Math.cos(a) * out), y: 0, rot: normDeg(t.rot + 180) };
      const inside = clampToRoom({ ...spot }, room);
      if (inside.x === spot.x && inside.z === spot.z && clear(spot) && !others.some((o) => CATALOG[o.type].tucks && footprintsOverlap(o, spot))) return spot;
    }

  if (!def.free && !def.flat && !def.ceiling)
    for (const wall of ['n', 'w', 'e', 's']) {
      const f = wallFrame(wall, room);
      for (let u = item.w / 2; u <= f.length - item.w / 2 + EPS; u += 0.05) {
        const c = { ...placeOnWall({ ...item, y: 0 }, room, wall, u), y: 0 };
        if (clear(c) && !hitsOpening(c, wall, u, room, def)) return c;
      }
    }

  let best = null;
  const { ex, ez } = extents(item);
  const mx = Math.max(0, room.width / 2 - ex);
  const mz = Math.max(0, room.depth / 2 - ez);
  for (let x = -mx; x <= mx + EPS; x += 0.1)
    for (let z = -mz; z <= mz + EPS; z += 0.1) {
      const dist = Math.hypot(x, z);
      if (best && dist >= best.dist) continue;
      const spot = { ...item, x: round(x), z: round(z), y: base };
      if (clear(spot)) best = { dist, spot };
    }
  return best?.spot ?? clampToRoom({ ...item, x: 0, z: 0, y: base }, room);
}

/** Tutamaçların yönü: hangi ölçüyü değiştirir, hangi yöne büyür. */
export const SIDES = {
  right: ['w', 1], left: ['w', -1], front: ['d', 1], back: ['d', -1], top: ['h', 1], bottom: ['h', -1],
};

/** Yerdeki eşyanın yerel ekseninin dünyadaki yönü. */
export const axisOf = (item, key) => {
  const [c, s] = [Math.cos(rad(item.rot)), Math.sin(rad(item.rot))];
  return key === 'w' ? { x: c, z: -s } : { x: s, z: c };
};

/** Eşyayı bir kenarından uzatır ya da kısaltır. Karşı kenar yerinde kalır, sonuç odadan taşmaz. */
export function resizeSide(item, side, size, room) {
  const def = CATALOG[item.type];
  const [key, sign] = SIDES[side];
  const old = { ...item };
  const least = Math.min(old[key], Math.max(LIMITS.size[0], Math.min(0.1, def[key] * 0.5)));
  const top = key === 'h' ? 4.5 : LIMITS.size[1];
  const to = (max) => round(clamp(size, least, Math.max(least, Math.min(top, max))));

  if (key === 'h') {
    if (def.ceiling) {
      item.h = to(room.height);
      item.y = round(room.height - item.h);
    } else if (sign > 0) item.h = to(room.height - old.y);
    else {
      item.h = to(old.y + old.h);
      item.y = round(old.y + old.h - item.h);
    }
    return item;
  }
  if (def.wall) {
    const wall = wallOf(old);
    const u = wallU(old, room);
    item.w = to(sign > 0 ? wallFrame(wall, room).length - u + old.w / 2 : u + old.w / 2);
    return placeOnWall(item, room, wall, u + (sign * (item.w - old.w)) / 2);
  }
  const dir = axisOf(old, key);
  const place = (v) => {
    item[key] = v;
    item.x = round(old.x + (dir.x * sign * (v - old[key])) / 2);
    item.z = round(old.z + (dir.z * sign * (v - old[key])) / 2);
    const { ex, ez } = extents(item);
    return Math.abs(item.x) + ex <= room.width / 2 + 0.0015 && Math.abs(item.z) + ez <= room.depth / 2 + 0.0015;
  };
  const want = to(Infinity);
  if (!place(want)) {
    // Duvara değdiği yere kadar uzar.
    let [ok, bad] = [Math.min(old[key], want), want];
    for (let i = 0; i < 16; i++) {
      const mid = (ok + bad) / 2;
      if (place(mid)) ok = mid;
      else bad = mid;
    }
    place(round(ok));
  }
  return clampToRoom(item, room);
}

/** Perdeyi pencerenin ölçüsüne getirip önüne asar. */
function coverWindow(item, o, room) {
  const top = Math.min(room.height - 0.02, o.sill + o.height + 0.12);
  const long = item.type === 'curtain';
  const u = o.offset + o.width / 2;
  // Perde pencereye ortalı kalsın diye fazlalık yakın köşeyle sınırlanır.
  const widest = Math.min(u, wallFrame(o.wall, room).length - u) * 2;
  item.w = round(Math.min(o.width + (long ? 0.5 : 0.1), widest), 0.01);
  const bottom = long ? 0.04 : Math.max(0, o.sill - 0.05);
  item.h = round(top - bottom, 0.01);
  return placeOnWall(item, room, o.wall, u, bottom);
}

function hitsOpening(item, wall, u, room, def) {
  if (def.passes) return false;
  return room.openings.some(
    (o) =>
      o.wall === wall &&
      u + item.w / 2 > o.offset &&
      u - item.w / 2 < o.offset + o.width &&
      item.y + item.h > o.sill &&
      item.y < o.sill + o.height,
  );
}

/** Oda ölçüleri ya da açıklıklar tutarsızsa Türkçe açıklama döndürür. */
export function roomProblem(room) {
  for (const o of room.openings) {
    const name = o.type === 'door' ? 'Kapı' : 'Pencere';
    if (o.offset < 0 || o.offset + o.width > wallFrame(o.wall, room).length + 1e-6)
      return `${name} duvara sığmıyor. Genişliğini ya da köşeye mesafesini azalt.`;
    if (o.sill + o.height > room.height + 1e-6) return `${name} tavandan yüksek kalıyor. Yüksekliğini azalt.`;
    for (const p of room.openings)
      if (p !== o && p.wall === o.wall && o.offset < p.offset + p.width && p.offset < o.offset + o.width)
        return 'Aynı duvardaki kapı ve pencereler üst üste geliyor. Köşeye mesafeyi değiştir.';
  }
  return null;
}
