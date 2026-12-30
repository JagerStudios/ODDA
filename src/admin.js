// Yönetici sekmesi: kullanıcı listesi ve odalarına bakma. Yalnızca yönetici hesabında görünür.
import { h } from './dom.js';

const when = new Intl.DateTimeFormat('tr', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const SHOWN = 100;

export function createAdmin({ accounts, app }) {
  let users = null; // null: kilitli ya da henüz yüklenmedi
  let total = 0;
  let query = '';

  function panel() {
    const body = h('div', { className: 'grup' });
    const error = h('p', { className: 'uyari', role: 'alert', hidden: true });
    const fail = (err) => {
      error.textContent = err.message;
      error.hidden = false;
    };

    function lock() {
      users = null;
      const pass = h('input', { type: 'password', name: 'yonetici-parola', autocomplete: 'current-password', required: true });
      const button = h('button', { className: 'ana' }, 'Kilidi aç');
      body.replaceChildren(h('form', { className: 'grup', onsubmit: async (e) => {
        e.preventDefault();
        error.hidden = true;
        button.disabled = true;
        try {
          await accounts.admin.unlock(pass.value);
          await load();
        } catch (err) {
          fail(err);
        }
        button.disabled = false;
      } }, h('label', { className: 'alan' }, 'Yönetici parolası', pass), button));
    }

    async function load() {
      error.hidden = true;
      try {
        ({ users, total } = await accounts.admin.users());
        list();
      } catch (err) {
        if (err.denied) lock();
        else fail(err);
      }
    }

    async function look(nick) {
      error.hidden = true;
      try {
        await app.viewRoom(nick);
      } catch (err) {
        if (err.denied) lock();
        else fail(err);
      }
    }

    function list() {
      const rows = h('ul', { className: 'kisiler' });
      const note = h('p', { className: 'not', role: 'status' });
      const fill = () => {
        const q = query.toLocaleLowerCase('tr');
        const found = users.filter((u) => u.nick.includes(q));
        rows.replaceChildren(...found.slice(0, SHOWN).map((u) =>
          h('li', {}, h('button', { type: 'button', 'data-nick': u.nick, disabled: !u.hasRoom, 'aria-pressed': String(u.nick === app.viewing), onclick: () => look(u.nick) },
            h('b', {}, u.nick),
            h('small', {}, [u.hasRoom ? `${u.items} eşya` : 'Oda kurmadı', u.city].filter(Boolean).join(', ')),
            h('time', { dateTime: u.seen }, when.format(new Date(u.seen)))))));
        note.textContent = !found.length ? 'Bu adla kullanıcı yok.' : found.length > SHOWN ? `İlk ${SHOWN} kişi gösteriliyor, aramayı daralt.` : '';
      };
      const search = h('input', { type: 'search', placeholder: 'Kullanıcı ara', 'aria-label': 'Kullanıcı ara', oninput: () => { query = search.value.trim(); fill(); } });
      search.value = query;
      body.replaceChildren(
        h('div', { className: 'baslik' }, h('h3', {}, `${total} kullanıcı`), h('button', { type: 'button', className: 'metin', onclick: load }, 'Yenile')),
        search, rows, note);
      fill();
    }

    const back = h('div', { className: 'bakilan' }, h('p', {}, ''), h('button', { type: 'button', className: 'ikinci', onclick: () => app.viewRoom(null) }, 'Kendi odama dön'));
    const update = () => {
      back.hidden = !app.viewing;
      back.firstChild.textContent = `${app.viewing} kullanıcısının odası. Değişiklik yapılamaz.`;
      for (const b of body.querySelectorAll('[data-nick]')) b.setAttribute('aria-pressed', String(b.dataset.nick === app.viewing));
    };
    if (users) list();
    load();
    update();
    return { els: [h('header', {}, h('h1', {}, 'Kullanıcılar')), back, error, body], update };
  }

  return {
    panel,
    reset() {
      users = null;
      query = '';
    },
  };
}
