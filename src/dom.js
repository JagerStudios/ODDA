// Küçük arayüz yardımcıları.
export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'style') el.style.cssText = v;
    else if (k in el && k !== 'list' && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k === 'className' ? 'class' : k, v === true ? '' : v);
  }
  el.append(...children.flat().filter((c) => c !== null && c !== undefined && c !== false));
  return el;
}

/** Güncellenebilen parçalar: { el, update }. Yazı yazılan kutuya dokunulmaz. */
export function group(...parts) {
  const ups = parts.filter((p) => p?.update);
  return { els: parts.filter(Boolean).map((p) => p.el ?? p), update: () => ups.forEach((p) => p.update()) };
}

let ids = 0;

/** Değeri metre olarak tutulan, cm olarak yazılan kutu. */
export function cmField(label, get, set, { min = 1, max = 1200 } = {}) {
  const input = h('input', { type: 'number', inputmode: 'numeric', min: String(min), max: String(max), step: '1' });
  const show = () => (input.value = String(Math.round(get() * 100)));
  input.addEventListener('change', () => {
    const v = Number(input.value);
    if (input.value !== '' && Number.isFinite(v)) set(Math.min(max, Math.max(min, v)) / 100);
    show();
  });
  input.addEventListener('focus', () => input.select());
  show();
  return {
    el: h('label', { className: 'alan' }, label, h('span', { className: 'kutu' }, input, h('span', {}, 'cm'))),
    update: () => document.activeElement !== input && show(),
  };
}

/** Seçeneklerden biri. options: [değer, ad] */
export function choice(label, options, get, set) {
  const buttons = options.map(([v, name]) => h('button', { type: 'button', onclick: () => set(v) }, name));
  const update = () => buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(options[i][0] === get())));
  update();
  return { el: h('div', { className: 'secim', style: `--sutun:${options.length % 3 ? 2 : 3}`, role: 'group', 'aria-label': label }, buttons), update };
}

export function select(label, options, get, set) {
  const el = h('select', { onchange: () => set(el.value) }, options.map(([v, name]) => h('option', { value: v }, name)));
  const update = () => (el.value = get());
  update();
  return { el: h('label', { className: 'alan' }, label, el), update };
}

/** Hazır renkler ve serbest renk seçici. live sürerken, done bitince çağrılır. */
export function colors(label, swatches, get, live, done) {
  const id = `r${ids++}`;
  const dots = swatches.map((c) =>
    h('button', { type: 'button', className: 'renk', style: `--c:${c}`, 'aria-label': `${label}: ${c}`, onclick: () => (live(c), done()) }),
  );
  const input = h('input', { type: 'color', 'aria-label': `${label}: başka renk`, oninput: () => live(input.value), onchange: () => done() });
  const own = h('span', { className: 'renk ozel', title: 'Başka renk seç' }, input);
  const update = () => {
    const v = get();
    dots.forEach((d, i) => d.setAttribute('aria-pressed', String(swatches[i] === v)));
    if (document.activeElement !== input) input.value = v ?? '#ffffff';
    own.setAttribute('aria-pressed', String(Boolean(v) && !swatches.includes(v)));
  };
  update();
  return { el: h('div', { className: 'grup', role: 'group', 'aria-labelledby': id }, h('h3', { id }, label), h('div', { className: 'renkler' }, dots, own)), update };
}
