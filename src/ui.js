// Paneller, araç çubuğu ve seçili eşya kartı.
import { BACKDROP_SWATCHES, CATALOG, CATEGORIES, FLOOR_SWATCHES, FRAMES, SWATCHES, WALL_SWATCHES } from './catalog.js';
import { LIMITS, WALLS, WALL_NAMES, clampToRoom, collisions, findSpot, moveWithRiders, normDeg, placeOnWall, round, settle, snapToWalls, wallFrame, wallOf, wallU } from './geometry.js';
import { CITIES, WEATHER_NAMES, searchCity } from './sky.js';
import { choice, cmField, colors, group, h, select } from './dom.js';
import { pixelateFile } from './pixel.js';
import { createShare } from './share.js';
import { fit, makeItem, makeOpening } from './store.js';
import logo from './logo.svg';

const STEPS = ['Konum', 'Oda', 'Pencere', 'Mobilya'];
const cm = (m) => Math.round(m * 100);
const icon = (d) => {
  const t = document.createElement('template');
  t.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
  return t.content.firstChild;
};
const ICONS = {
  undo: 'M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3',
  redo: 'm15 14 5-5-5-5M20 9H10a6 6 0 0 0 0 12h3',
  center: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',
  close: 'M6 6l12 12M18 6 6 18',
  menu: 'M4 7h16M4 12h16M4 17h16',
  camera: 'M4 8h3.5L9 5.5h6L16.5 8H20v11H4zM12 16.5a3.25 3.25 0 1 0 0-6.5 3.25 3.25 0 0 0 0 6.5z',
};

export function createUI({ store, view, app, admin }) {
  const panel = document.getElementById('panel');
  const top = document.getElementById('ust');
  const card = document.getElementById('secili');
  const toastEl = document.getElementById('bildirim');
  let toastTimer;

  function toast(text) {
    toastEl.textContent = text;
    toastEl.classList.add('acik');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('acik'), 4200);
  }

  // ---- Ortak işler ----
  const changeRoom = (fn) => {
    const problem = store.changeRoom(fn);
    if (problem) toast(problem);
  };
  const editItem = (fn) => {
    const { id } = store.item;
    store.change(({ items, room }) => {
      const it = items.find((i) => i.id === id);
      const def = CATALOG[it.type];
      if (def.wall) {
        const [wall, u] = [wallOf(it), wallU(it, room)];
        fn(it);
        placeOnWall(it, room, wall, u);
      } else {
        // Duvara yaslı eşya ölçüsü değişince de duvara yaslı kalır.
        moveWithRiders(it, items, (i) => {
          const old = { ...i };
          fn(i);
          keepAgainstWall(i, old, room);
        });
      }
      fit(items, room);
    });
  };
  function keepAgainstWall(it, old, room) {
    const touches = snapToWalls({ ...old }, room, 0.03);
    if (Math.abs(touches.z) + (old.rot % 180 ? old.w : old.d) / 2 > room.depth / 2 - 0.03) it.z = Math.sign(old.z) * room.depth;
    if (Math.abs(touches.x) + (old.rot % 180 ? old.d : old.w) / 2 > room.width / 2 - 0.03) it.x = Math.sign(old.x) * room.width;
    clampToRoom(it, room);
  }
  function add(type, props) {
    const { items, room } = store.state;
    const fresh = makeItem(type, props);
    const inner = wallFrame('n', room).length;
    if (!CATALOG[type].wall) fresh.w = Math.min(fresh.w, Math.max(inner, room.depth));
    if (CATALOG[type].flat) [fresh.w, fresh.d] = [Math.min(fresh.w, room.width - 0.1), Math.min(fresh.d, room.depth - 0.1)].map((v) => round(v, 0.01));
    const spot = findSpot(fresh, items, room);
    store.change((s) => {
      s.items.push(spot);
      settle(s.items, s.room);
    });
    store.select(spot.id);
    return spot;
  }
  const remove = () => {
    const target = store.selected;
    store.selected = null;
    store.change((s) => {
      s.items = s.items.filter((i) => i.id !== target);
      settle(s.items, s.room);
    });
  };
  const rotate = (deg) => {
    if (CATALOG[store.item.type].wall) return toast('Asılı eşya duvara göre döner. Başka duvara sürükleyebilirsin.');
    editItem((i) => (i.rot = normDeg(i.rot + deg)));
  };
  const duplicate = () => {
    const { id, ...props } = store.item;
    add(props.type, props);
  };

  // ---- Adımlar ----
  const goto = (step, fromHistory = false) => {
    if (app.adminOpen) app.showAdmin(false);
    if (step === store.state.step) return;
    // Tarayıcının geri düğmesi bir önceki adıma döner.
    if (!fromHistory) history.pushState({ step }, '');
    if (step < 3) store.selected = null;
    store.touch((s) => (s.step = step));
    app.frame();
  };

  addEventListener('popstate', (e) => app.user && Number.isInteger(e.state?.step) && goto(e.state.step, true));

  function stepCity() {
    const card = h('div', { className: 'hava' });
    const results = h('ul', { className: 'sonuclar', hidden: true });
    const note = h('p', { className: 'not', role: 'status' });
    const pickCity = (c) => {
      store.change((s) => (s.city = { name: c.name, lat: c.lat, lon: c.lon, tz: c.tz }));
      results.hidden = true;
      input.value = '';
      note.textContent = '';
      app.refreshWeather();
    };
    let timer;
    let turn = 0;
    const search = async () => {
      const q = input.value.trim();
      const mine = ++turn;
      if (q.length < 2) return void (results.hidden = true);
      try {
        const found = await searchCity(q);
        if (mine !== turn) return;
        results.replaceChildren(
          ...found.map((c) => h('li', {}, h('button', { type: 'button', onclick: () => pickCity(c) }, c.name, h('small', {}, c.detail)))),
        );
        results.hidden = !found.length;
        note.textContent = found.length ? '' : 'Bu adla bir şehir bulunamadı.';
      } catch {
        if (mine === turn) note.textContent = 'Şehir araması şu an yanıt vermiyor. Aşağıdaki şehirlerden birini seçebilirsin.';
      }
    };
    const input = h('input', {
      type: 'search', placeholder: 'Şehir ara', 'aria-label': 'Şehir ara', autocomplete: 'off',
      oninput: () => { clearTimeout(timer); timer = setTimeout(search, 300); },
    });
    const quick = choice('Şehirler', CITIES.map((c) => [c.name, c.name]), () => store.state.city?.name, (n) => pickCity(CITIES.find((c) => c.name === n)));
    const setSky = (k) => (v) => store.change((s) => (s.sky[k] = v));
    const time = select('Saat', [['canli', 'Şehrin saati'], ['sabah', 'Sabah'], ['ogle', 'Öğle'], ['aksam', 'Akşam'], ['gece', 'Gece']], () => store.state.sky.time, setSky('time'));
    const weather = select('Hava', [['canli', 'Şehrin havası'], ...Object.entries(WEATHER_NAMES)], () => store.state.sky.weather, setSky('weather'));
    const auto = choice('Arka plan', [['auto', 'Havaya göre'], ['own', 'Kendi rengim']], () => (store.state.room.backdrop ? 'own' : 'auto'), (v) =>
      store.change((s) => (s.room.backdrop = v === 'auto' ? null : BACKDROP_SWATCHES[0])));
    const back = colors('Arka plan rengi', BACKDROP_SWATCHES, () => store.state.room.backdrop, (c) => store.live((s) => (s.room.backdrop = c)), store.finish);
    const update = () => {
      const { city } = store.state;
      card.hidden = !city;
      if (city) {
        const sky = app.sky();
        // Canlı hava gelmediyse sahne açık havayla çizilir ama öyleymiş gibi yazılmaz.
        const unknown = store.state.sky.weather === 'canli' && !app.weather;
        const temp = sky.temp === null ? '' : `${sky.temp}°`;
        card.replaceChildren(h('b', {}, city.name), h('strong', {}, sky.clock), h('span', {}, [sky.phase, unknown ? null : WEATHER_NAMES[sky.kind], temp].filter(Boolean).join(', ')));
      }
      if (app.weatherFailed && city) note.textContent = 'Canlı hava bilgisi alınamadı. Havayı aşağıdan elle seçebilirsin.';
      back.el.hidden = !store.state.room.backdrop;
    };
    const parts = group(
      h('header', {}, h('h1', {}, 'Odanın şehri'), h('p', {}, 'Pencereden bu şehrin havası görünür.')),
      { el: card, update },
      h('div', { className: 'grup' }, input, results, note, quick.el),
      { el: h('div', { className: 'ikili' }, time.el, weather.el), update: () => (quick.update(), time.update(), weather.update()) },
      { el: h('div', { className: 'grup' }, h('h3', {}, 'Arka plan'), auto.el), update: auto.update },
      back,
      h('p', { className: 'not' }, 'Hava ve şehir verisi: ', h('a', { href: 'https://open-meteo.com/', target: '_blank', rel: 'noopener' }, 'Open-Meteo')),
    );
    parts.update();
    return parts;
  }

  function stepRoom() {
    const r = () => store.state.room;
    const lim = (k) => ({ min: LIMITS[k][0] * 100, max: LIMITS[k][1] * 100 });
    const size = (label, k, range) => cmField(label, () => r()[k], (v) => changeRoom((x) => (x[k] = v)), lim(range));
    const fields = [size('En', 'width', 'room'), size('Boy', 'depth', 'room'), size('Tavan', 'height', 'height')];
    const area = h('p', { className: 'not' });
    const paint = (label, sw, k) => colors(label, sw, () => r()[k], (c) => store.live((s) => (s.room[k] = c)), store.finish);
    const type = choice('Taban türü', [['parke', 'Parke'], ['fayans', 'Fayans'], ['duz', 'Düz']], () => r().floorType, (v) => store.change((s) => (s.room.floorType = v)));
    const parts = group(
      h('header', {}, h('h1', {}, 'Ölçüler ve renkler')),
      { el: h('div', { className: 'grup' }, h('div', { className: 'alanlar' }, fields.map((f) => f.el)), area),
        update: () => {
          fields.forEach((f) => f.update());
          area.textContent = `${(r().width * r().depth).toLocaleString('tr', { maximumFractionDigits: 1 })} m² taban alanı`;
        } },
      { el: h('div', { className: 'grup' }, h('h3', {}, 'Taban'), type.el), update: type.update },
      paint('Taban rengi', FLOOR_SWATCHES, 'floorColor'),
      paint('Duvar rengi', WALL_SWATCHES, 'wallColor'),
    );
    parts.update();
    return parts;
  }

  function addOpening(type) {
    const { room } = store.state;
    const width = type === 'door' ? 0.9 : 1.4;
    const height = Math.min(type === 'door' ? 2.1 : 1.3, room.height - (type === 'door' ? 0.05 : 1));
    for (const wall of type === 'door' ? ['w', 'e', 's', 'n'] : WALLS) {
      const len = wallFrame(wall, room).length;
      const taken = room.openings.filter((o) => o.wall === wall);
      const mid = round((len - width) / 2, 0.01);
      const tries = [type === 'door' ? 0.3 : mid];
      for (let o = 0.1; o <= len - width - 0.05; o += 0.1) tries.push(round(o, 0.01));
      const offset = tries.find((o) => o >= 0 && o + width <= len && taken.every((t) => o + width <= t.offset || o >= t.offset + t.width));
      if (offset === undefined) continue;
      return changeRoom((r) => r.openings.push(makeOpening({ type, wall, offset, width, height, sill: 0.9 })));
    }
    toast('Duvarlarda yer kalmadı.');
  }

  function stepOpenings() {
    const { openings } = store.state.room;
    const rows = openings.map(({ id, type }) => {
      const get = () => store.state.room.openings.find((o) => o.id === id);
      const set = (k) => (v) => changeRoom((r) => (r.openings.find((o) => o.id === id)[k] = v));
      const name = type === 'door' ? 'Kapı' : 'Pencere';
      const wall = select('Duvar', WALLS.map((w) => [w, WALL_NAMES[w]]), () => get().wall, (w) => {
        const problem = store.changeRoom((r) => {
          const o = r.openings.find((x) => x.id === id);
          o.wall = w;
          o.offset = round(Math.max(0, Math.min(o.offset, wallFrame(w, r).length - o.width)));
        });
        if (problem) toast(problem);
        wall.update();
      });
      const f = [
        cmField('Sol köşeye', () => get().offset, set('offset'), { min: 0 }),
        cmField('Genişlik', () => get().width, set('width'), { min: 30, max: 600 }),
        cmField('Yükseklik', () => get().height, set('height'), { min: 30, max: 450 }),
        type === 'window' && cmField('Yerden', () => get().sill, set('sill'), { min: 0, max: 400 }),
      ].filter(Boolean);
      const el = h('div', { className: 'aciklik' },
        h('div', {}, h('h3', {}, name), h('button', { type: 'button', className: 'metin tehlike', 'aria-label': `${name}, sil`, onclick: () => changeRoom((r) => (r.openings = r.openings.filter((o) => o.id !== id))) }, 'Sil')),
        h('div', { className: 'ikili' }, wall.el, f[0].el),
        h('div', { className: 'alanlar' }, f.slice(1).map((x) => x.el)));
      return { el, update: () => (wall.update(), f.forEach((x) => x.update())) };
    });
    return group(
      h('header', {}, h('h1', {}, 'Pencere ve kapı'), h('p', {}, 'Mesafeyi, duvara içeriden bakarken sol köşeden ölç.')),
      h('div', { className: 'ikili' },
        h('button', { type: 'button', className: 'ikinci', onclick: () => addOpening('window') }, 'Pencere ekle'),
        h('button', { type: 'button', className: 'ikinci', onclick: () => addOpening('door') }, 'Kapı ekle')),
      ...rows,
    );
  }

  let category = CATEGORIES[0].id;
  let query = '';
  function stepItems() {
    const grid = h('div', { className: 'katalog' });
    const fill = () => {
      const q = query.toLocaleLowerCase('tr');
      const found = Object.entries(CATALOG).filter(([, d]) => (q ? d.name.toLocaleLowerCase('tr').includes(q) : d.cat === category));
      grid.replaceChildren(
        ...found.map(([type, d]) => {
          const b = h('button', { type: 'button' }, h('img', { src: view.thumbnail(type), alt: '', draggable: 'false' }), d.name, h('small', {}, `${cm(d.w)} × ${cm(d.wall ? d.h : d.d)} cm`));
          catalogButton(b, type);
          return b;
        }),
      );
      if (!found.length) grid.append(h('p', { className: 'not' }, 'Bu adla eşya yok.'));
      cats.update();
    };
    const cats = choice('Kategori', CATEGORIES.map((c) => [c.id, c.name]), () => (query ? null : category), (c) => {
      category = c;
      query = search.value = '';
      fill();
    });
    const search = h('input', { type: 'search', placeholder: 'Eşya ara', 'aria-label': 'Eşya ara', oninput: () => { query = search.value.trim(); fill(); } });
    search.value = query;
    fill();

    const list = h('ul', { className: 'liste' });
    const title = h('summary', {});
    const box = h('details', {}, title, list);
    const update = () => {
      const { items } = store.state;
      box.hidden = !items.length;
      title.textContent = `Odadaki eşyalar (${items.length})`;
      const focused = list.contains(document.activeElement) && document.activeElement.dataset.id;
      list.replaceChildren(
        ...items.map((i) => h('li', {}, h('button', { type: 'button', 'data-id': i.id, 'aria-pressed': String(i.id === store.selected), onclick: () => store.select(i.id) }, h('i', { style: `--c:${i.color}` }), CATALOG[i.type].name))),
      );
      if (focused) list.querySelector(`[data-id="${CSS.escape(focused)}"]`)?.focus();
    };
    update();
    return group(
      h('header', {}, h('h1', {}, 'Mobilya'), h('p', { className: 'fareyle' }, 'Tıkla ya da odaya sürükle.')),
      search, cats.el, grid, { el: box, update },
    );
  }

  /** Tıklayınca ekler, fareyle odaya sürükleyince imlecin altında taşır. */
  function catalogButton(b, type) {
    let dragged = false;
    b.addEventListener('click', () => {
      if (!dragged) add(type);
      dragged = false;
    });
    b.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      e.preventDefault();
      dragged = false;
      const move = (m) => {
        if (document.elementFromPoint(m.clientX, m.clientY)?.id !== 'tuval') return;
        dragged = true;
        stop();
        view.dragNew(add(type).id, m);
      };
      const stop = () => {
        removeEventListener('pointermove', move);
        removeEventListener('pointerup', stop);
      };
      addEventListener('pointermove', move);
      addEventListener('pointerup', stop);
    });
  }

  let current = { key: '' };
  function renderPanel(live) {
    const { step, room } = store.state;
    const key = [app.user, ...(app.adminOpen ? ['admin'] : [step, step === 2 && room.openings.map((o) => o.id)])].join();
    if (key === current.key) {
      if (!live || step !== 3) current.update();
      return;
    }
    const tab = app.adminOpen ? 'admin' : step;
    const body = app.adminOpen ? admin.panel() : [stepCity, stepRoom, stepOpenings, stepItems][step]();
    const sameStep = current.step === tab;
    const scroll = sameStep ? panel.querySelector('.icerik')?.scrollTop ?? 0 : 0;
    current = { key, step: tab, update: body.update };
    const content = h('div', { className: 'icerik' }, body.els);
    panel.replaceChildren(
      h('div', { className: 'marka' }, h('img', { src: logo, alt: 'ODDA' }),
        h('div', { className: 'kisi' }, h('b', {}, app.user), h('button', { type: 'button', className: 'metin', onclick: app.logout }, 'Çıkış'))),
      h('ol', { className: 'adimlar' }, STEPS.map((name, i) =>
        h('li', {}, h('button', { type: 'button', 'aria-current': i === tab ? 'step' : undefined, onclick: () => goto(i) }, name))),
        app.isAdmin && h('li', {}, h('button', { type: 'button', 'aria-current': app.adminOpen ? 'step' : undefined, onclick: () => app.adminOpen || app.showAdmin(true) }, 'Admin'))),
      content,
      !app.adminOpen && step < 3 && h('div', { className: 'alt' },
        step > 0 && h('button', { type: 'button', className: 'ikinci', onclick: () => goto(step - 1) }, 'Geri'),
        h('button', { type: 'button', className: 'ana', onclick: () => goto(step + 1) }, 'Devam')) || '',
    );
    content.scrollTop = scroll;
  }

  /** Poster görseli: dosya burada pikselleşir, odaya yalnızca küçük hâli girer. */
  function posterImage(id) {
    const target = () => store.state.items.find((i) => i.id === id);
    const input = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: async () => {
      const [f] = input.files;
      input.value = '';
      if (!f) return;
      try {
        const image = await pixelateFile(f);
        if (!target()) return;
        store.change(({ items, room }) => {
          const it = target();
          // Poster, alanı aynı kalarak görselin oranını alır.
          const area = it.w * it.h;
          const ratio = Math.min(4, Math.max(0.25, image.w / image.h));
          const [wall, u, mid] = [wallOf(it), wallU(it, room), it.y + it.h / 2];
          const h = Math.min(room.height, Math.sqrt(area / ratio));
          Object.assign(it, { image, h: round(h, 0.01), w: round(Math.min(h * ratio, wallFrame(wall, room).length), 0.01) });
          placeOnWall(it, room, wall, u, mid - it.h / 2);
          // Yeni oran yandaki eşyaya taşarsa boş duvara geçer.
          if (collisions(items).has(it.id)) {
            const spot = findSpot(it, items, room);
            if (!collisions(items.map((i) => (i === it ? spot : i))).has(it.id)) Object.assign(it, spot);
          }
          fit(items, room);
        });
      } catch {
        toast('Bu görsel açılamadı. JPG, PNG ya da WebP dosyası dene.');
      }
    } });
    const pick = h('button', { type: 'button', className: 'ikinci', onclick: () => input.click() });
    const clear = h('button', { type: 'button', className: 'ikinci tehlike', onclick: () => store.change(() => (target().image = null)) }, 'Görseli kaldır');
    return {
      el: h('div', { className: 'grup' }, h('h3', {}, 'Görsel'), h('div', { className: 'isler' }, pick, clear), input,
        h('p', { className: 'not' }, 'Görsel piksel resme çevrilir. Asıl dosya kaydedilmez, odayla birlikte yalnızca piksel hâli saklanır.')),
      update: () => {
        const has = Boolean(target()?.image);
        pick.textContent = has ? 'Değiştir' : 'Görsel seç';
        clear.hidden = !has;
      },
    };
  }

  // ---- Seçili eşya ----
  let shown = { id: null };
  function renderCard() {
    const it = store.item;
    card.hidden = !it;
    if (!it) return void (shown = { id: null });
    if (shown.id === it.id) return shown.update();
    const def = CATALOG[it.type];
    const get = () => store.item;
    const dim = (label, k, max = 500) => cmField(label, () => get()[k], (v) => editItem((i) => (i[k] = v)), { min: 2, max });
    const paint = (label, k) => colors(label, SWATCHES, () => get()[k], (c) => store.live(() => (get()[k] = c)), store.finish);
    const warn = h('p', { className: 'uyari' }, 'Başka bir eşyayla iç içe duruyor.');
    const parts = [
      { el: warn, update: () => (warn.hidden = !collisions(store.state.items).has(it.id)) },
    ];
    const dims = [dim('Genişlik', 'w'), dim('Derinlik', 'd'), dim('Yükseklik', 'h', 450)];
    parts.push({ el: h('div', { className: 'grup' }, h('div', { className: 'alanlar' }, dims.map((d) => d.el)), h('p', { className: 'not' }, 'Turuncu okları çekerek de uzatıp kısaltabilirsin.')), update: () => dims.forEach((d) => d.update()) });
    if (def.upload) parts.push(posterImage(it.id));
    if (def.frame) {
      const f = choice('Çerçeve', FRAMES, () => get().frame, (v) => editItem((i) => (i.frame = v)));
      parts.push({ el: h('div', { className: 'grup' }, h('h3', {}, 'Çerçeve'), f.el), update: f.update });
    }
    if (def.wall && !def.ground) {
      const y = cmField('Yerden yükseklik', () => get().y, (v) => editItem((i) => (i.y = v)), { min: 0, max: 450 });
      parts.push(y);
    } else if (!def.wall) {
      const id = 'aci';
      const out = h('output', { htmlFor: undefined });
      const range = h('input', { type: 'range', id, min: '0', max: '359', step: '1',
        oninput: () => store.live(({ items, room }) => {
          const i = get();
          // Dik açılara yakınken tam oturur.
          const raw = Number(range.value);
          const near = Math.round(raw / 45) * 45;
          moveWithRiders(i, items, (x) => (x.rot = normDeg(Math.abs(raw - near) < 4 ? near : raw)));
          clampToRoom(i, room);
          settle(items, room);
        }),
        onchange: store.finish });
      parts.push({ el: h('div', { className: 'satir' }, h('label', { for: id }, 'Açı'), range, out), update: () => {
        if (document.activeElement !== range) range.value = String(get().rot);
        out.textContent = `${Math.round(get().rot)}°`;
      } });
    }
    if (def.light) {
      const on = choice('Lamba', [[true, 'Açık'], [false, 'Kapalı']], () => get().on, (v) => editItem((i) => (i.on = v)));
      const tone = choice('Işık rengi', [['sicak', 'Sıcak'], ['notr', 'Nötr'], ['soguk', 'Soğuk']], () => get().tone, (v) => editItem((i) => (i.tone = v)));
      const lv = h('input', { type: 'range', id: 'parlak', min: '10', max: '100', oninput: () => store.live(() => (get().level = Number(lv.value) / 100)), onchange: store.finish });
      parts.push({ el: h('div', { className: 'grup' }, h('h3', {}, 'Işık'), on.el, tone.el, h('div', { className: 'satir' }, h('label', { for: 'parlak' }, 'Parlaklık'), lv)),
        update: () => { on.update(); tone.update(); if (document.activeElement !== lv) lv.value = String(get().level * 100); } });
    }
    if (def.covers) {
      const c = choice('Perde', [[false, 'Açık'], [true, 'Kapalı']], () => get().closed, (v) => editItem((i) => (i.closed = v)));
      parts.push({ el: h('div', { className: 'grup' }, h('h3', {}, 'Perde'), c.el), update: c.update });
    }
    const main = paint(def.frame ? 'Çerçeve rengi' : def.parts?.[0] ?? 'Renk', 'color');
    parts.push({ el: main.el, update: () => ((main.el.hidden = get().frame === 'yok'), main.update()) });
    if (def.color2) parts.push(paint(def.parts[1], 'color2'));
    const g = group(...parts);
    card.replaceChildren(
      h('header', {}, h('h2', {}, def.name), h('button', { type: 'button', className: 'kapat', 'aria-label': 'Seçimi kapat', onclick: () => store.select(null) }, icon(ICONS.close))),
      ...g.els,
      h('div', { className: 'isler' },
        !def.wall && h('button', { type: 'button', className: 'ikinci', onclick: () => rotate(90) }, 'Döndür'),
        h('button', { type: 'button', className: 'ikinci', onclick: duplicate }, 'Çoğalt'),
        h('button', { type: 'button', className: 'ikinci tehlike', onclick: remove }, 'Kaldır')),
    );
    card.scrollTop = 0;
    g.update();
    shown = { id: it.id, update: g.update };
  }

  // ---- Araç çubuğu ----
  const mode = choice('Görünüm', [['3d', '3D'], ['plan', 'Plan']], () => view.mode, (m) => (view.setMode(m), mode.update()));
  mode.el.className = 'cubuk';
  const tool = (name, d, onclick) => h('button', { type: 'button', 'aria-label': name, title: name, onclick }, icon(d));
  const undo = tool('Geri al', ICONS.undo, () => store.undo());
  const redo = tool('Yinele', ICONS.redo, () => store.redo());
  const file = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: async () => {
    const [f] = file.files;
    file.value = '';
    if (!f) return;
    try {
      store.replace(JSON.parse(await f.text()));
      app.frame();
      app.refreshWeather();
      toast('Oda yüklendi.');
    } catch (err) {
      toast(err instanceof SyntaxError ? 'Bu dosya bir ODDA odası değil.' : err.message);
    }
  } });
  const save = (name, url) => h('a', { download: name, href: url }).click();
  const menuItem = (name, fn, cls) => h('button', { type: 'button', className: cls, onclick: () => ((menu.open = false), fn()) }, name);
  const menu = h('details', { className: 'menu' }, h('summary', { 'aria-label': 'Menü', title: 'Menü' }, icon(ICONS.menu)), h('div', {},
    menuItem('Oda dosyasını indir', () => {
      const url = URL.createObjectURL(new Blob([JSON.stringify(store.state, null, 2)], { type: 'application/json' }));
      save('odda-oda.json', url);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }),
    menuItem('Oda dosyası yükle', () => file.click()),
    menuItem('Baştan başla', () => ask.showModal(), 'tehlike')));
  addEventListener('pointerdown', (e) => menu.contains(e.target) || (menu.open = false));
  const ask = h('dialog', { 'aria-labelledby': 'sor' }, h('form', { method: 'dialog' },
    h('h2', { id: 'sor' }, 'Baştan başlansın mı?'),
    h('p', {}, 'Oda boşalır ve ilk adıma dönülür. Geri al düğmesiyle bu odaya dönebilirsin.'),
    h('div', {}, h('button', { className: 'ikinci', value: 'hayir' }, 'Vazgeç'), h('button', { className: 'ana', value: 'evet' }, 'Baştan başla'))));
  ask.addEventListener('close', () => {
    if (ask.returnValue === 'evet') app.restart();
    ask.returnValue = '';
  });
  document.body.append(ask);
  const share = createShare({ view, store, icon });
  const shoot = tool('Fotoğraf çek ve paylaş', ICONS.camera, share.open);
  top.append(mode.el, h('div', { className: 'sag' }, h('div', { className: 'cubuk' }, shoot), h('div', { className: 'cubuk' }, undo, redo, tool('Odayı ortala', ICONS.center, app.frame), menu), file));

  function update(live = false) {
    if (!app.user) return;
    undo.disabled = !store.canUndo;
    redo.disabled = !store.canRedo;
    menu.hidden = store.locked;
    renderPanel(live);
    renderCard();
  }
  store.subscribe(update);

  addEventListener('keydown', (e) => {
    if (!app.user || ask.open || share.isOpen) return;
    const typing = e.target.closest?.('input:not([type="range"]), select');
    const mod = e.ctrlKey || e.metaKey;
    const key = e.key.toLowerCase();
    if (mod && key === 'z' && !typing) {
      e.preventDefault();
      return e.shiftKey ? store.redo() : store.undo();
    }
    if (mod && key === 'y' && !typing) {
      e.preventDefault();
      return store.redo();
    }
    if (key === 'escape') return store.select(null);
    if (!store.item || typing) return;
    if (mod && key === 'd') {
      e.preventDefault();
      return duplicate();
    }
    if (mod) return;
    if (key === 'delete' || key === 'backspace') return remove();
    if (key === 'r') return rotate(e.shiftKey ? 15 : 90);
    const dir = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[key];
    if (!dir || e.target.type === 'range') return;
    e.preventDefault();
    const by = e.shiftKey ? 0.01 : 0.05;
    store.change(({ items, room }) => {
      const it = store.item;
      if (CATALOG[it.type].wall) placeOnWall(it, room, wallOf(it), wallU(it, room) + dir[0] * by, it.y - dir[1] * by);
      else moveWithRiders(it, items, (i) => { i.x += dir[0] * by; i.z += dir[1] * by; clampToRoom(i, room); });
      settle(items, room);
    });
  });

  return {
    toast,
    show(on) {
      panel.hidden = top.hidden = !on;
      if (!on) card.hidden = true;
      current = { key: '' };
      shown = { id: null };
      update();
    },
    refresh: update,
  };
}
