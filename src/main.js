import '@fontsource-variable/familjen-grotesk';
import './style.css';
import { browserAccounts } from './accounts.js';
import { createLogin } from './login.js';
import { DEMO_ROOM, EMPTY_ROOM } from './room-data.js';
import { createView } from './scene.js';
import { describeSky, fetchWeather } from './sky.js';
import { createStore } from './store.js';
import { createUI } from './ui.js';

const accounts = browserAccounts(localStorage, sessionStorage);
const store = createStore(DEMO_ROOM);
const view = createView(document.getElementById('tuval'), document.getElementById('olculer'), store);

const app = {
  /** Kamerayı başa alır. Girişte form solda, mobilyada kart sağda yer kaplar. */
  frame: () => view.frameRoom(app.user ? (store.state.step === 3 ? -0.1 : 0) : 0.16),
  user: null,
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
  logout() {
    accounts.close();
    app.user = null;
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

function enter({ nick, room }) {
  app.user = nick;
  let warned = false;
  const save = (state) =>
    accounts.save(nick, state).catch(() => {
      if (!warned) ui.toast('Tarayıcı kaydı yapılamadı. Menüden oda dosyasını indirerek yedek alabilirsin.');
      warned = true;
    });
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

const ui = createUI({ store, view, app });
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
const session = await accounts.resume();
if (session) enter(session);
else {
  login.show(true);
  app.frame();
}
