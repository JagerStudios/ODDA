import assert from 'node:assert/strict';
import test from 'node:test';
import { browserAccounts } from '../src/accounts.js';
import { cloudAccounts } from '../src/cloud.js';

const memory = () => {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) };
};
const room = (n) => ({ room: {}, items: Array(n).fill({ type: 'masa' }) });

/** Tek kullanıcılı küçük sunucu. */
function setup(server = {}) {
  Object.assign(server, { room: null, version: 0, saves: 0, down: false, ...server });
  const request = async (url, { body }) => {
    if (server.down) throw new TypeError('fetch failed');
    const args = JSON.parse(body);
    const reply = {
      open: () => ({ status: 'ok', token: 'anahtar', nick: args.p_nick, room: server.room, version: server.version, admin: false }),
      resume: () => ({ status: 'ok', nick: 'ayse', room: server.room, version: server.version, admin: false }),
      save: () => {
        if (server.reject) return { status: server.reject };
        server.room = args.p_room;
        server.saves++;
        return { status: 'ok', version: ++server.version };
      },
      close: () => null,
    }[url.split('odda_')[1]]();
    return { ok: true, status: 200, json: async () => reply };
  };
  const local = memory();
  const session = memory();
  const make = () => cloudAccounts({ url: '', key: 'k', local, session, request, delay: 1, retry: 60_000 });
  return { server, local, session, make };
}

test('arka arkaya değişiklikler tek kayıtta toplanır, son hâli gider', async () => {
  const { server, local, make } = setup();
  const a = make();
  await a.open('ayse', '1111');
  a.save('ayse', room(1));
  a.save('ayse', room(2));
  await a.save('ayse', room(3));
  assert.equal(server.saves, 1);
  assert.equal(server.room.items.length, 3);
  assert.equal(local.getItem('odda:taslak:ayse'), null);
});

test('bağlantı yokken yapılan değişiklik sonraki açılışta gönderilir', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { server, make } = setup();
  const a = make();
  await a.open('ayse', '1111');
  server.down = true;
  const saving = a.save('ayse', room(2));
  t.mock.timers.tick(1);
  await assert.rejects(saving, /ulaşılamıyor/);
  t.mock.timers.reset();
  server.down = false;
  const b = make();
  const user = await b.resume();
  assert.equal(user.room.items.length, 2);
  await b.close();
  assert.equal(server.room.items.length, 2);
});

test('başka cihazda daha yeni kayıt varsa eski taslak kullanılmaz', async () => {
  const { local, make } = setup({ room: room(5), version: 4 });
  local.setItem('odda:taslak:ayse', JSON.stringify({ room: room(1), base: 3 }));
  assert.equal((await make().open('ayse', '1111')).room.items.length, 5);
  assert.equal(local.getItem('odda:taslak:ayse'), null);
});

test('tarayıcıdaki eski oda yalnızca aynı PIN ile hesaba taşınır', async () => {
  const { server, local, session, make } = setup();
  const old = browserAccounts(local, session);
  await old.open('ayse', '1111');
  await old.save('ayse', room(2));
  assert.equal((await make().open('ayse', '2222')).room, null);
  const a = make();
  assert.equal((await a.open('ayse', '1111')).room.items.length, 2);
  await a.close();
  assert.equal(server.room.items.length, 2);
});

test('sunucunun reddettiği kayıt nedenini söyler ve taslak durur', async () => {
  const { server, local, make } = setup();
  const a = make();
  await a.open('ayse', '1111');
  server.reject = 'large';
  await assert.rejects(a.save('ayse', room(1)), /büyük/);
  assert.ok(local.getItem('odda:taslak:ayse'));
});
