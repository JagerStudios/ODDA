// Supabase'e bağlı kullanıcı kayıtları. accounts.js'teki dört işlevi sunar, üstüne yönetici işlevlerini ekler.
//
// Yetki denetimi burada değil, supabase/migrations içindeki SQL işlevlerindedir.
// Her değişiklik önce tarayıcıya taslak olarak yazılır, sunucu kaydedince silinir.
// Bağlantı koparsa ya da sekme kapanırsa taslak bir sonraki girişte gönderilir.
import { browserAccounts, cleanNick } from './accounts.js';

const TOKEN = 'odda:bulut-oturum';
const DRAFT = 'odda:taslak:';
const OFFLINE = 'Sunucuya ulaşılamıyor. Bağlantını kontrol edip yeniden dene.';

const waitText = (until) => {
  const minutes = Math.max(1, Math.ceil((new Date(until) - Date.now()) / 60_000));
  return `Çok fazla yanlış deneme oldu. ${minutes} dakika sonra yeniden dene.`;
};
const OPEN_ERRORS = {
  wrong: () => 'PIN yanlış. Bu nickname başka bir PIN ile kayıtlı.',
  locked: (r) => waitText(r.until),
  busy: () => 'Bu bağlantıdan çok fazla deneme yapıldı. Bir saat sonra yeniden dene.',
  reserved: () => 'Bu nickname ayrılmış.',
  invalid: () => 'Bu nickname kullanılamıyor.',
};
const SAVE_ERRORS = {
  expired: 'Oturumun sona erdi. Çıkış yapıp yeniden girince değişikliklerin kaydedilir.',
  large: 'Oda kaydedilemeyecek kadar büyük. Birkaç poster ya da eşya kaldır.',
};

export function cloudAccounts({ url, key, local, session, request = fetch, delay = 800, retry = 15_000 }) {
  let live = null; // { token, nick, version, draft, timer, waiting }

  async function call(name, args, keepalive = false) {
    let res;
    try {
      res = await request(`${url}/rest/v1/rpc/odda_${name}`, {
        method: 'POST',
        headers: { apikey: key, 'Content-Type': 'application/json' },
        body: JSON.stringify(args),
        keepalive,
        signal: AbortSignal.timeout(12_000),
      });
    } catch {
      throw new Error(OFFLINE);
    }
    if (!res.ok) throw new Error(OFFLINE);
    return res.status === 204 ? null : res.json();
  }

  const readDraft = (nick) => {
    try {
      return JSON.parse(local.getItem(DRAFT + nick));
    } catch {
      return null;
    }
  };
  const writeDraft = (s) => {
    try {
      if (s.draft) local.setItem(DRAFT + s.nick, JSON.stringify({ room: s.draft, base: s.version }));
      else local.removeItem(DRAFT + s.nick);
    } catch {
      // Tarayıcı alanı dolu ya da kapalı: kayıt yine sunucuya gider.
    }
  };

  function begin(token, r, imported) {
    session.setItem(TOKEN, token);
    live = { token, nick: r.nick, version: r.version, draft: null, timer: null, waiting: null };
    const draft = readDraft(r.nick);
    // Taslak eski bir sürüme aitse başka cihazdaki kayıt daha yenidir.
    const room = draft?.base === r.version ? draft.room : (r.room ?? imported);
    if (room && room !== r.room) save(r.nick, room).catch(() => {});
    else writeDraft(live);
    return { nick: r.nick, room: room ?? null, admin: r.admin };
  }

  async function push(s, keepalive = false) {
    clearTimeout(s.timer);
    s.timer = null;
    const { draft } = s;
    if (!draft) return;
    const r = await call('save', { p_token: s.token, p_room: draft }, keepalive);
    if (r.status !== 'ok') throw Object.assign(new Error(SAVE_ERRORS[r.status] ?? OFFLINE), { final: true });
    s.version = Math.max(s.version, r.version);
    if (s.draft === draft) s.draft = null;
    writeDraft(s);
  }

  // Kayıtlar sırayla gider: aynı anda tek istek, arada gelen değişiklikler tek kayıtta toplanır.
  function schedule(s, wait) {
    s.waiting ??= new Promise((resolve, reject) => {
      s.timer = setTimeout(async () => {
        try {
          await push(s);
          s.waiting = null;
          if (s.draft) schedule(s, delay).catch(() => {});
          resolve();
        } catch (err) {
          s.waiting = null;
          if (!err.final && s === live) schedule(s, retry).catch(() => {});
          reject(err);
        }
      }, wait);
    });
    return s.waiting;
  }

  function save(nick, room) {
    const s = live;
    if (s?.nick !== nick) return Promise.resolve();
    s.draft = structuredClone(room);
    writeDraft(s);
    return schedule(s, delay);
  }

  const admin = async (name, args = {}) => {
    const r = await call(`admin_${name}`, { p_token: live?.token, ...args });
    if (r.status === 'locked') throw new Error(waitText(r.until));
    if (r.status === 'wrong') throw new Error('Parola yanlış.');
    if (r.status !== 'ok') throw Object.assign(new Error('Yönetici oturumu kapalı.'), { denied: true });
    return r;
  };

  return {
    cloud: true,
    exists: (nick) => call('exists', { p_nick: cleanNick(nick) }),
    async open(rawNick, pin) {
      const nick = cleanNick(rawNick);
      const r = await call('open', { p_nick: nick, p_pin: pin });
      if (r.status !== 'ok') throw new Error((OPEN_ERRORS[r.status] ?? (() => OFFLINE))(r));
      // Bulut kaydından önce bu tarayıcıda kurulmuş oda, ilk girişte hesaba taşınır.
      const old = r.room ? null : await browserAccounts(local, session).peek(nick, pin);
      return begin(r.token, r, old);
    },
    save,
    async resume() {
      const token = session.getItem(TOKEN);
      if (!token) return null;
      const r = await call('resume', { p_token: token });
      if (r.status === 'ok') return begin(token, r, null);
      session.removeItem(TOKEN);
      return null;
    },
    /** Sekme kapanırken bekleyen kaydı yollar. Tarayıcı bu yolla en çok 64 KB gönderir. */
    leave() {
      if (live?.draft && JSON.stringify(live.draft).length < 50_000) push(live, true).catch(() => {});
    },
    async close() {
      const s = live;
      live = null;
      session.removeItem(TOKEN);
      if (!s) return;
      await push(s).catch(() => {});
      await call('close', { p_token: s.token }).catch(() => {});
    },
    admin: {
      unlock: (password) => admin('unlock', { p_password: password }),
      users: () => admin('users'),
      room: async (nick) => (await admin('room', { p_nick: nick })).room,
    },
  };
}
