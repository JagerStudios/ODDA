import '@fontsource-variable/familjen-grotesk';
import './style.css';
import { browserAccounts } from './accounts.js';
import { createAdmin } from './admin.js';
import { cloudAccounts } from './cloud.js';
import { createLogin } from './login.js';
import { DEMO_ROOM, EMPTY_ROOM } from './room-data.js';
import { createView } from './scene.js';
import { describeSky, fetchWeather } from './sky.js';
import { createStore } from './store.js';
import { createUI } from './ui.js';

// Yalnızca tarayıcıya açık (publishable) anahtar. Adres verilmezse kayıtlar tarayıcıda kalır.
const { VITE_SUPABASE_URL: url, VITE_SUPABASE_KEY: key } = import.meta.env;
const accounts = url && key ? cloudAccounts({ url, key, local: localStorage, session: sessionStorage }) : browserAccounts(localStorage, sessionStorage);
const store = createStore(DEMO_ROOM);
const view = createView(document.getElementById('tuval'), document.getElementById('olculer'), store);

const app = {
  /** Kamerayı başa alır. Girişte form solda, mobilyada kart sağda yer kaplar. */
  frame: () => view.frameRoom(app.user ? (store.state.step === 3 ? -0.1 : 0) : 0.16),
  user: null,
  isAdmin: false,
  adminOpen: false,
  viewing: null,
  weather: null,
  weatherFailed: false,
  sky: () => describeSky({ ...store.state, weather: app.weather }),
  async refreshWeather() {
    const { city } = store.state;
    app.weather = null;
    app.weatherFailed = false;
    if (city) {
      const same = () => store.state.city?.lat === city.lat && store.state.city?.lon === city.lon;
      try {
        const weather = await fetchWeather(city);
        if (!same()) return;
        app.weather = weather;
      } catch {
        if (!same()) return;
        app.weatherFailed = true;
      }
    }
    view.setSky(app.sky());
    ui.refresh();
  },
  /** Yönetici sekmesini açar ya da kapatır. Kapanınca kendi odasına döner. */
  showAdmin(on) {
    app.adminOpen = on;
    if (!on && app.viewing) app.viewRoom(null);
    else ui.refresh();
  },
  /** Bir kullanıcının odasını salt okunur açar. null kendi odasına döndürür. */
  async viewRoom(nick) {
    const turn = ++viewTurn;
    if (nick) {
      const room = await accounts.admin.room(nick);
      // Yanıt beklenirken başka oda seçildiyse ya da sekme kapandıysa bırakılır.
      if (turn !== viewTurn || !app.adminOpen) return;
      if (!app.viewing) {
        store.finish();
        mine = structuredClone(store.state);
      }
      try {
        app.viewing = nick;
        store.load(room, () => {}, true);
      } catch {
        app.viewing = null;
        store.load(mine, saveMine);
        ui.toast('Bu oda okunamadı.');
      }
    } else if (app.viewing) {
      app.viewing = null;
      store.load(mine, saveMine);
    }
    app.frame();
    app.refreshWeather();
  },
  logout() {
    accounts.close();
    viewTurn++;
    app.user = app.viewing = null;
    app.isAdmin = app.adminOpen = false;
    admin.reset();
    app.weather = null;
    view.setMode('3d');
    store.load(DEMO_ROOM, () => {});
    ui.show(false);
    login.show(true);
    app.frame();
  },
  restart() {
    store.replace(EMPTY_ROOM);
    store.touch((s) => (s.step = 0));
    app.refreshWeather();
    app.frame();
  },
};

let mine = null; // başkasının odasına bakarken kendi odası
let saveMine = () => {};
let viewTurn = 0;

function enter({ nick, room, admin: isAdmin = false }) {
  app.user = nick;
  app.isAdmin = isAdmin;
  let warned = '';
  const save = (state) =>
    accounts.save(nick, state).then(() => (warned = ''), (err) => {
      const text = accounts.cloud
        ? (err.final ? err.message : 'Oda sunucuya kaydedilemedi. Bağlantı gelince yeniden denenecek.')
        : 'Tarayıcı kaydı yapılamadı. Menüden oda dosyasını indirerek yedek alabilirsin.';
      if (warned !== text) ui.toast(text);
      warned = text;
    });
  saveMine = save;
  try {
    store.load(room ?? EMPTY_ROOM, save);
  } catch {
    store.load(EMPTY_ROOM, save);
    ui.toast('Kayıtlı oda okunamadı, boş oda açıldı.');
  }
  history.replaceState({ step: store.state.step }, '');
  login.show(false);
  ui.show(true);
  app.frame();
  app.refreshWeather();
}

const admin = createAdmin({ accounts, app });
const ui = createUI({ store, view, app, admin });
const login = createLogin(accounts, enter);

// Gökyüzü yalnızca onu etkileyen bir şey değişince yeniden hesaplanır.
let skyKey = '';
const updateSky = () => {
  const key = JSON.stringify([store.state.city, store.state.sky]);
  if (key === skyKey) return;
  skyKey = key;
  view.setSky(app.sky());
};
store.subscribe(updateSky);
updateSky();
setInterval(() => {
  view.setSky(app.sky());
  ui.refresh();
}, 60_000);
setInterval(() => app.user && app.refreshWeather(), 15 * 60_000);

ui.show(false);
if (accounts.leave) {
  addEventListener('pagehide', accounts.leave);
  document.addEventListener('visibilitychange', () => document.hidden && accounts.leave());
}
let problem = '';
const session = await accounts.resume().catch((err) => void (problem = err.message));
if (session) enter(session);
else {
  login.show(true, problem);
  app.frame();
}
