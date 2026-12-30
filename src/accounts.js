// Bu tarayıcının localStorage alanında duran kullanıcı kayıtları. Supabase adresi
// verilmeden derlenen site bunu, adresli site aynı işlevleri sunan cloud.js'i kullanır.
//   exists(nick) -> bool
//   open(nick, pin) -> { nick, room | null }   (PIN yanlışsa hata, nick yeniyse hesap açar)
//   save(nick, room)
//   resume() / close()
//
// PIN, aynı tarayıcıyı kullananların odalarını ayırır. Dört haneli bir kod tarayıcıdaki
// veriyi gerçek anlamda korumaz, bu yüzden arayüz de bunu söyler.

const PREFIX = 'odda:kullanici:';
const SESSION = 'odda:oturum';

export const cleanNick = (v) => v.trim().toLocaleLowerCase('tr').normalize('NFC');
export const validNick = (v) => /^[\p{L}\p{N}_.-]{2,24}$/u.test(cleanNick(v));
export const validPin = (v) => /^\d{4}$/.test(v);

async function hash(nick, pin) {
  const bytes = new TextEncoder().encode(`odda:${nick}:${pin}`);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function browserAccounts(local, session) {
  const read = (nick) => {
    try {
      return JSON.parse(local.getItem(PREFIX + nick));
    } catch {
      return null;
    }
  };
  const write = (nick, data) => local.setItem(PREFIX + nick, JSON.stringify(data));

  return {
    async exists(nick) {
      return read(cleanNick(nick)) !== null;
    },
    async open(rawNick, pin) {
      const nick = cleanNick(rawNick);
      const key = await hash(nick, pin);
      let user = read(nick);
      if (user && user.pin !== key) throw new Error('PIN yanlış. Bu nickname başka bir PIN ile kayıtlı.');
      if (!user) {
        user = { pin: key, room: null };
        write(nick, user);
      }
      session.setItem(SESSION, nick);
      return { nick, room: user.room };
    },
    async save(nick, room) {
      const user = read(nick);
      if (user) write(nick, { ...user, room });
    },
    async resume() {
      const nick = session.getItem(SESSION);
      const user = nick && read(nick);
      return user ? { nick, room: user.room } : null;
    },
    /** Buluta taşımak için: PIN tutuyorsa kayıtlı oda, yoksa null. */
    async peek(nick, pin) {
      const user = read(nick);
      return user && user.pin === (await hash(nick, pin)) ? user.room : null;
    },
    async close() {
      session.removeItem(SESSION);
    },
  };
}
