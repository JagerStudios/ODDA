// Oda durumu ve geri alma geçmişi.
import { CATALOG, FRAMES } from './catalog.js';
import { cleanPixels } from './pixel.js';
import { EMPTY_ROOM } from './room-data.js';
import { LIMITS, WALLS, clamp, clampToRoom, normDeg, placeOnWall, roomProblem, round, settle, wallOf, wallU } from './geometry.js';

const clone = (v) => JSON.parse(JSON.stringify(v));
const num = (v, lo, hi, fallback) => (Number.isFinite(v) ? round(clamp(v, lo, hi)) : fallback);
const color = (v, fallback) => (/^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : fallback);
const oneOf = (v, list) => (list.includes(v) ? v : list[0]);

export const FLOOR_TYPES = ['parke', 'fayans', 'duz'];
export const TIMES = ['canli', 'sabah', 'ogle', 'aksam', 'gece'];
export const WEATHERS = ['canli', 'acik', 'bulutlu', 'kapali', 'sis', 'yagmur', 'kar', 'firtina'];
export const TONES = ['sicak', 'notr', 'soguk'];

let counter = 0;
export const newId = () => `${Date.now().toString(36)}-${(counter++).toString(36)}`;

export function makeItem(type, props = {}) {
  const def = CATALOG[type];
  const item = {
    id: String(props.id ?? newId()),
    type,
    x: num(props.x, -20, 20, 0),
    z: num(props.z, -20, 20, 0),
    y: num(props.y, 0, 5, def.y ?? 0),
    rot: normDeg(Number.isFinite(props.rot) ? props.rot : 0),
    w: num(props.w, ...LIMITS.size, def.w),
    d: num(props.d, ...LIMITS.size, def.d),
    h: num(props.h, 0.01, 4.5, def.h),
    color: color(props.color, def.color),
  };
  if (def.color2) item.color2 = color(props.color2, def.color2);
  if (def.light) {
    item.on = props.on !== false;
    item.level = num(props.level, 0.1, 1, 0.7);
    item.tone = oneOf(props.tone, TONES);
  }
  if (def.frame) item.frame = oneOf(props.frame, [def.frame, ...FRAMES.map(([id]) => id)]);
  if (def.upload) item.image = cleanPixels(props.image);
  if (def.covers) item.closed = props.closed === true;
  return item;
}

export const makeOpening = (o) => ({
  id: String(o.id ?? newId()),
  type: o.type,
  wall: o.wall,
  offset: num(o.offset, 0, 12, 0.3),
  width: num(o.width, 0.3, 6, 0.9),
  height: num(o.height, 0.3, 4.5, o.type === 'door' ? 2.1 : 1.3),
  sill: o.type === 'door' ? 0 : num(o.sill, 0, 4, 0.9),
});

function cleanCity(c) {
  if (!c || typeof c.name !== 'string' || !Number.isFinite(c.lat) || !Number.isFinite(c.lon)) return null;
  let tz = 'UTC';
  try {
    tz = new Intl.DateTimeFormat('tr', { timeZone: c.tz }).resolvedOptions().timeZone;
  } catch {
    // Bilinmeyen saat dilimi: UTC kalır.
  }
  return { name: c.name.slice(0, 60), lat: clamp(c.lat, -90, 90), lon: clamp(c.lon, -180, 180), tz };
}

/** Kayıttan ya da dosyadan gelen odayı denetler, eksiklerini tamamlar. Geçersizse hata verir. */
export function normalize(data) {
  const r = data?.room;
  if (!r || !Array.isArray(data.items)) throw new Error('Bu dosya bir ODDA odası değil.');
  const base = EMPTY_ROOM.room;
  const room = {
    width: num(r.width, ...LIMITS.room, base.width),
    depth: num(r.depth, ...LIMITS.room, base.depth),
    height: num(r.height, ...LIMITS.height, base.height),
    wallColor: color(r.wallColor, base.wallColor),
    floorColor: color(r.floorColor, base.floorColor),
    floorType: oneOf(r.floorType, FLOOR_TYPES),
    backdrop: color(r.backdrop, null),
    openings: (Array.isArray(r.openings) ? r.openings : [])
      .filter((o) => WALLS.includes(o?.wall) && ['door', 'window'].includes(o.type))
      .map(makeOpening),
  };
  const problem = roomProblem(room);
  if (problem) throw new Error(problem);
  const seen = new Set();
  const items = data.items
    .filter((i) => i && Object.hasOwn(CATALOG, i.type))
    .map((i) => {
      const it = makeItem(i.type, i);
      if (seen.has(it.id)) it.id = newId();
      seen.add(it.id);
      return it;
    });
  return {
    step: num(data.step, 0, 3, 0),
    city: cleanCity(data.city),
    sky: { time: oneOf(data.sky?.time, TIMES), weather: oneOf(data.sky?.weather, WEATHERS) },
    room,
    items: fit(items, room),
  };
}

/** Oda ya da eşya ölçüsü değişince her şeyi yeniden içeri alır. */
export function fit(items, room) {
  for (const it of items) {
    if (CATALOG[it.type].wall) placeOnWall(it, room, wallOf(it), wallU(it, room));
    else clampToRoom(it, room);
  }
  return settle(items, room);
}

export function createStore(initial, onSave = () => {}) {
  const listeners = new Set();
  let past = [];
  let future = [];
  let before = null;

  const store = {
    state: normalize(initial),
    selected: null,
    /** Başkasının odasına bakılırken açık: hiçbir değişiklik işlenmez. */
    locked: false,
    get item() {
      return store.state.items.find((i) => i.id === store.selected) ?? null;
    },
    get canUndo() {
      return past.length > 0;
    },
    get canRedo() {
      return future.length > 0;
    },
    subscribe: (fn) => listeners.add(fn),
    emit(live = false) {
      for (const fn of listeners) fn(live);
    },
    select(id) {
      if (store.locked || store.selected === id) return;
      store.selected = id;
      store.emit();
    },
    /** Sürükleme ya da renk seçme gibi süren bir değişiklik. finish() ile tek adıma dönüşür. */
    live(fn) {
      if (store.locked) return;
      before ??= clone(store.state);
      fn(store.state);
      store.emit(true);
    },
    finish() {
      if (!before) return;
      if (JSON.stringify(before) !== JSON.stringify(store.state)) {
        past = [...past.slice(-99), before];
        future = [];
        onSave(store.state);
      }
      before = null;
      store.emit();
    },
    change(fn) {
      if (store.locked) return;
      store.finish();
      before = clone(store.state);
      fn(store.state);
      store.finish();
    },
    /** Odanın ölçü ve açıklıklarını değiştirir. Olmuyorsa dokunmaz ve nedenini döndürür. */
    changeRoom(fn) {
      const draft = clone(store.state.room);
      fn(draft);
      const problem = roomProblem(draft);
      if (!problem)
        store.change((s) => {
          s.room = draft;
          fit(s.items, draft);
        });
      return problem;
    },
    /** Geri alma geçmişine girmeyen değişiklik (hangi adımda olunduğu gibi). */
    touch(fn) {
      if (store.locked) return;
      fn(store.state);
      onSave(store.state);
      store.emit();
    },
    undo: () => travel(past, future),
    redo: () => travel(future, past),
    replace(data) {
      const next = normalize(data);
      store.selected = null;
      store.change(() => (store.state = next));
    },
    /** Başka bir kullanıcının odasını açar, geçmişi sıfırlar. */
    load(data, save, locked = false) {
      store.state = normalize(data);
      store.locked = locked;
      store.selected = null;
      past = [];
      future = [];
      before = null;
      onSave = save;
      store.emit();
    },
  };

  function travel(from, to) {
    store.finish();
    if (!from.length) return;
    to.push(clone(store.state));
    store.state = { ...from.pop(), step: store.state.step };
    onSave(store.state);
    if (!store.item) store.selected = null;
    store.emit();
  }

  return store;
}
