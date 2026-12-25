import test from 'node:test';
import assert from 'node:assert/strict';
import { CATALOG } from '../src/catalog.js';
import { browserAccounts, validNick, validPin } from '../src/accounts.js';
import { DEMO_ROOM, EMPTY_ROOM } from '../src/room-data.js';
import { describeSky, sunAt, weatherKind } from '../src/sky.js';
import {
  clampToRoom, collisions, extents, findSpot, footprintsOverlap, moveWithRiders, placeOnWall,
  roomProblem, settle, snapToWalls, wallOf, wallU, WALLS,
} from '../src/geometry.js';
import { createStore, makeItem, normalize } from '../src/store.js';

const room = { width: 4, depth: 3, height: 2.7, openings: [] };
const memory = () => {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
};

test('örnek oda ve boş oda geçerli, örnek odada çakışma yok', () => {
  const s = normalize(DEMO_ROOM);
  assert.deepEqual([...collisions(s.items)], []);
  assert.equal(s.items.find((i) => i.type === 'monitor').y, CATALOG.desk.h);
  assert.equal(normalize(EMPTY_ROOM).items.length, 0);
});

test('katalogdaki her eşya boş odaya sığar', () => {
  for (const type of Object.keys(CATALOG)) {
    const spot = findSpot(makeItem(type), [], room);
    const { ex, ez } = extents(spot);
    assert.ok(Math.abs(spot.x) + ex <= 2.001 && Math.abs(spot.z) + ez <= 1.501, type);
  }
});

test('90 derece dönünce genişlik ve derinlik yer değiştirir', () => {
  const { ex, ez } = extents({ w: 2, d: 1, rot: 90 });
  assert.ok(Math.abs(ex - 0.5) < 1e-9 && Math.abs(ez - 1) < 1e-9);
});

test('mobilya oda dışına çıkamaz ve duvara yaslanır', () => {
  const it = clampToRoom(makeItem('desk', { x: 9, z: 0 }), room);
  assert.equal(it.x, 2 - it.w / 2);
  const near = snapToWalls(makeItem('desk', { x: 0, z: -(1.5 - 0.325) + 0.06 }), room);
  assert.equal(near.z, -(1.5 - 0.325));
});

test('açılı tabanlar için kesişme testi', () => {
  const a = { x: 0, z: 0, w: 2, d: 0.2, rot: 45 };
  // Sınır kutuları kesişir ama çubuğun kendisi köşeye değmez.
  assert.equal(footprintsOverlap(a, { x: 0.6, z: 0.6, w: 0.3, d: 0.3, rot: 0 }), false);
  // rot 45: yerel +x ekseni dünyada (+x, -z) yönüne bakar.
  assert.equal(footprintsOverlap(a, { x: 0.6, z: -0.6, w: 0.3, d: 0.3, rot: 0 }), true);
});

test('sandalye masanın altına girer, dolap girmez, halı sayılmaz', () => {
  const desk = makeItem('desk');
  assert.equal(collisions([desk, makeItem('chair')]).size, 0);
  assert.equal(collisions([desk, makeItem('rug')]).size, 0);
  assert.equal(collisions([desk, makeItem('wardrobe')]).size, 2);
});

test('masa taşınıp dönünce üstündeki lamba da gelir', () => {
  const desk = makeItem('desk');
  const lamp = makeItem('tableLamp', { x: 0.5 });
  const items = settle([desk, lamp], room);
  moveWithRiders(desk, items, (i) => Object.assign(i, { x: 1, rot: 90 }));
  settle(items, room);
  assert.deepEqual([lamp.x, lamp.z, lamp.rot, lamp.y], [1, -0.5, 90, desk.h]);
});

test('asılı eşya her duvarda doğru yere oturur', () => {
  for (const w of WALLS) {
    const p = placeOnWall(makeItem('picture'), room, w, 1);
    assert.equal(wallOf(p), w);
    assert.ok(Math.abs(wallU(p, room) - 1) < 1e-6);
    const { ex, ez } = extents(p);
    assert.ok(Math.abs(p.x) + ex <= 2.0001 && Math.abs(p.z) + ez <= 1.5001);
  }
});

test('yeni mobilya boş yere konur', () => {
  const items = [makeItem('bed')];
  const spot = findSpot(makeItem('nightstand'), items, room);
  assert.equal(collisions([...items, spot]).size, 0);
});

test('yeni eşya duvara yaslanır, kapıyı ve pencereyi kapatmaz, sandalye masaya gelir', () => {
  const r = { ...room, openings: [
    { type: 'door', wall: 'w', offset: 0.3, width: 0.9, height: 2.1, sill: 0 },
    { type: 'window', wall: 'n', offset: 1.3, width: 1.4, height: 1.3, sill: 0.9 },
  ] };
  const tall = findSpot(makeItem('wardrobe'), [], r);
  assert.notEqual(wallOf(tall), 'n');
  const { ex, ez } = extents(tall);
  assert.ok(Math.abs(Math.abs(tall.x) + ex - 2) < 1e-3 || Math.abs(Math.abs(tall.z) + ez - 1.5) < 1e-3);
  const desk = findSpot(makeItem('desk'), [], r);
  const chair = findSpot(makeItem('officeChair'), [desk], r);
  assert.equal(chair.rot, (desk.rot + 180) % 360);
  assert.ok(Math.hypot(chair.x - desk.x, chair.z - desk.z) < 0.7);
});

test('taşan ve üst üste gelen açıklıklar bildirilir', () => {
  const o = { type: 'window', wall: 'n', offset: 0.5, width: 1, height: 1, sill: 1 };
  assert.equal(roomProblem({ ...room, openings: [o] }), null);
  assert.match(roomProblem({ ...room, openings: [{ ...o, offset: 3.5 }] }), /sığmıyor/);
  assert.match(roomProblem({ ...room, openings: [o, { ...o, offset: 1 }] }), /üst üste/);
  assert.match(roomProblem({ ...room, openings: [{ ...o, sill: 2 }] }), /tavandan/);
});

test('bozuk dosya reddedilir, bilinmeyen mobilya atlanır', () => {
  assert.throws(() => normalize({ foo: 1 }), /ODDA odası değil/);
  const s = normalize({ room, items: [{ type: 'constructor' }, { type: 'chair', w: 'x', color: 'url(a)' }] });
  assert.equal(s.items.length, 1);
  assert.equal(s.items[0].w, CATALOG.chair.w);
  assert.equal(s.items[0].color, CATALOG.chair.color);
});

test('tavan lambası tavanda durur ve oda alçalınca iner', () => {
  const s = createStore({ ...EMPTY_ROOM, items: [{ type: 'pendant' }] });
  const [p] = s.state.items;
  assert.equal(p.y, round3(2.7 - p.h));
  s.changeRoom((r) => (r.height = 2.4));
  assert.equal(s.state.items[0].y, round3(2.4 - p.h));
});
const round3 = (v) => Number(v.toFixed(4));

test('perde pencerenin önüne ve ölçüsüne göre asılır', () => {
  const r = { ...room, openings: [{ type: 'window', wall: 'w', offset: 0.8, width: 1.2, height: 1.3, sill: 0.9 }] };
  const c = findSpot(makeItem('curtain'), [], r);
  assert.equal(wallOf(c), 'w');
  assert.equal(c.w, 1.7);
  assert.ok(Math.abs(wallU(c, r) - 1.4) < 1e-6);
});

test('geri al ve yinele, bulunulan adımı değiştirmez', () => {
  const saves = [];
  const s = createStore(EMPTY_ROOM, (st) => saves.push(st.items.length));
  s.change((st) => st.items.push(makeItem('chair')));
  s.touch((st) => (st.step = 3));
  s.undo();
  assert.deepEqual([s.state.items.length, s.state.step], [0, 3]);
  s.redo();
  assert.equal(s.state.items.length, 1);
  assert.equal(saves.at(-1), 1);
});

test('geçersiz oda değişikliği uygulanmaz', () => {
  const s = createStore(DEMO_ROOM);
  assert.match(s.changeRoom((r) => (r.width = 2)), /sığmıyor/);
  assert.equal(s.state.room.width, 4);
});

test('nickname ve PIN: kayıt, yanlış PIN, oturum', async () => {
  const [local, session] = [memory(), memory()];
  session.removeItem = () => session.setItem('odda:oturum', null);
  const a = browserAccounts(local, session);
  assert.equal(await a.exists('deneme'), false);
  assert.equal((await a.open('Deneme', '1234')).room, null);
  await a.save('deneme', { items: [1] });
  await assert.rejects(a.open('deneme', '9999'), /PIN yanlış/);
  assert.deepEqual((await a.open('deneme', '1234')).room, { items: [1] });
  assert.equal((await a.resume()).nick, 'deneme');
  await a.close();
  assert.equal(await a.resume(), null);
  assert.ok(validNick('çağrı_01') && !validNick('a') && !validNick('a b'));
  assert.ok(validPin('0000') && !validPin('000') && !validPin('12a4'));
});

test('güneş konumu ve gökyüzü', () => {
  // İstanbul, 21 Haziran: öğlen yükseklik 90 - 41 + 23,4
  const noon = sunAt(new Date('2026-06-21T10:06:00Z'), 41, 28.95);
  assert.ok(Math.abs(noon.altitude - 72.4) < 0.5 && Math.abs(noon.hour) < 2);
  const city = { lat: 41.01, lon: 28.95, tz: 'Europe/Istanbul' };
  const sky = { time: 'canli', weather: 'canli' };
  const at = (iso, weather) => describeSky({ city, sky, weather, now: new Date(iso) });
  const night = at('2026-12-25T20:00:00Z', { kind: 'yagmur', temp: 6 });
  assert.deepEqual([night.phase, night.day, night.kind, night.season, night.clock], ['Gece', 0, 'yagmur', 'kis', '23:00']);
  assert.equal(at('2026-07-01T09:00:00Z').phase, 'Gündüz');
  assert.deepEqual([0, 2, 3, 45, 61, 73, 81, 86, 95].map(weatherKind), ['acik', 'bulutlu', 'kapali', 'sis', 'yagmur', 'kar', 'yagmur', 'kar', 'firtina']);
});
