import { cleanNick, validNick, validPin } from './accounts.js';
import { h } from './dom.js';
import logo from './logo.svg';

/** Giriş ekranı. Başarılı girişte onEnter({ nick, room }) çağrılır. */
export function createLogin(accounts, onEnter) {
  const root = document.getElementById('giris');
  const nick = h('input', { type: 'text', name: 'nick', autocomplete: 'username', autocapitalize: 'none', spellcheck: 'false', maxlength: '24', required: true });
  const pin = h('input', { type: 'password', name: 'pin', inputmode: 'numeric', autocomplete: 'current-password', maxlength: '4', required: true });
  const button = h('button', { className: 'ana' }, 'Odama gir');
  const error = h('p', { className: 'uyari', role: 'alert', hidden: true });
  const fail = (text, field) => {
    error.textContent = text;
    error.hidden = false;
    field.focus();
  };

  // Yazım hatasıyla yanlışlıkla yeni oda açılmasın diye düğme ne olacağını söyler.
  let timer;
  nick.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(async () => {
      const value = nick.value;
      const known = !validNick(value) || (await accounts.exists(value).catch(() => true));
      if (value === nick.value) button.textContent = known ? 'Odama gir' : 'Yeni oda aç';
    }, accounts.cloud ? 300 : 0);
  });
  pin.addEventListener('input', () => (pin.value = pin.value.replace(/\D/g, '')));

  root.append(
    h('form', { noValidate: true, onsubmit: async (e) => {
      e.preventDefault();
      error.hidden = true;
      if (!validNick(nick.value)) return fail('Nickname 2 ile 24 karakter arasında olmalı. Harf, rakam, nokta, tire ve alt çizgi kullanabilirsin.', nick);
      if (!validPin(pin.value)) return fail('PIN dört rakam olmalı.', pin);
      button.disabled = true;
      try {
        const user = await accounts.open(cleanNick(nick.value), pin.value);
        pin.value = '';
        onEnter(user);
      } catch (err) {
        button.disabled = false;
        fail(err.name === 'QuotaExceededError' || err.name === 'SecurityError' ? 'Tarayıcı kayda izin vermiyor. Gizli pencereden çıkıp yeniden dene.' : err.message, pin);
      }
      button.disabled = false;
    } },
      h('img', { src: logo, alt: 'ODDA' }),
      h('h1', {}, 'Odanı sıfırdan tasarla'),
      h('label', { className: 'alan' }, 'Nickname', nick),
      h('label', { className: 'alan' }, 'Dört haneli PIN', pin),
      error,
      button,
      h('p', { className: 'not' }, accounts.cloud
        ? 'Odan ve seçtiğin şehir sunucuda saklanır, site yöneticisi görebilir. Başka yerde kullandığın bir PIN yazma.'
        : 'Odan yalnızca bu tarayıcıda saklanır. Başka yerde kullandığın bir PIN yazma.'),
    ),
  );

  return {
    show(on, problem = '') {
      root.hidden = !on;
      if (on) button.textContent = 'Odama gir';
      error.textContent = problem;
      error.hidden = !problem;
    },
  };
}
