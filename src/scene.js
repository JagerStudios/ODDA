// 3D görünüm: oda, mobilyalar, ışık ve fareyle/dokunarak yerleştirme.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { CATALOG } from './catalog.js';
import { alongAxis, createHandles } from './handles.js';
import {
  SIDES, WALLS, clampToRoom, collisions, extents, moveWithRiders, placeOnWall, resizeSide, round, settle, snapToWalls, wallFrame, wallOf, wallU,
} from './geometry.js';
import { TONE_COLORS, buildModel, disposeModel, mat } from './models.js';
import { makeItem } from './store.js';
import { createWindowView, skyColors } from './window-view.js';

const T = 0.12; // duvar kalınlığı
const INK = '#12372a';
const ALERT = '#ff5a36';
const RAD = Math.PI / 180;
const cm = (m) => `${Math.round(m * 100)} cm`;

function floorTexture(type) {
  const c = document.createElement('canvas');
  c.width = c.height = 1024; // 2 x 2 metre
  const x = c.getContext('2d');
  let seed = 5;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const grey = (v) => `rgb(${v},${v},${v})`;
  x.fillStyle = '#fff';
  x.fillRect(0, 0, 1024, 1024);
  if (type === 'parke') {
    const rows = 16;
    const rh = 1024 / rows;
    for (let r = 0; r < rows; r++) {
      const off = (r % 4) * 128 + (r % 2) * 64;
      for (let p = -1; p < 3; p++) {
        const px = p * 512 + off;
        const tone = 208 + ((r * 7 + ((p + 2) % 2) * 13) % 9) * 5;
        x.fillStyle = grey(tone);
        x.fillRect(px, r * rh, 512, rh);
        x.strokeStyle = grey(tone - 16);
        x.lineWidth = 1;
        for (let k = 0; k < 6; k++) {
          const y = r * rh + rnd() * rh;
          x.beginPath();
          x.moveTo(px, y);
          x.bezierCurveTo(px + 160, y + rnd() * 8 - 4, px + 340, y + rnd() * 8 - 4, px + 512, y);
          x.stroke();
        }
        x.fillStyle = grey(140);
        x.fillRect(px, r * rh, 2, rh);
      }
      x.fillStyle = grey(140);
      x.fillRect(0, r * rh, 1024, 2);
    }
  } else if (type === 'fayans') {
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 4; j++) {
        x.fillStyle = grey(238 + Math.floor(rnd() * 14));
        x.fillRect(i * 256 + 3, j * 256 + 3, 250, 250);
      }
    x.fillStyle = grey(165);
    for (let i = 0; i < 4; i++) {
      x.fillRect(i * 256, 0, 4, 1024);
      x.fillRect(0, i * 256, 1024, 4);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(0.5, 0.5);
  t.anisotropy = 8;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createView(canvas, overlay, store) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#dfe7e1');
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  const sun = new THREE.DirectionalLight('#ffffff', 3);
  sun.shadow.mapSize.set(2048, 2048);
  const fill = new THREE.DirectionalLight('#ffffff', 0.8);
  fill.shadow.mapSize.set(1024, 1024);
  fill.shadow.radius = 6;
  for (const l of [sun, fill]) {
    l.castShadow = true;
    l.shadow.bias = -0.0004;
    l.shadow.normalBias = 0.02;
    scene.add(l, l.target);
  }

  const cam3d = new THREE.PerspectiveCamera(36, 1, 0.1, 80);
  const camPlan = new THREE.OrthographicCamera(-3, 3, 3, -3, 0.1, 40);
  const orbit = new OrbitControls(cam3d, canvas);
  orbit.enableDamping = true;
  orbit.maxPolarAngle = Math.PI / 2 - 0.04;
  orbit.minDistance = 1.2;
  orbit.maxDistance = 28;
  const pan = new OrbitControls(camPlan, canvas);
  pan.enableRotate = false;
  pan.mouseButtons.LEFT = THREE.MOUSE.PAN;
  pan.touches.ONE = THREE.TOUCH.PAN;
  pan.enabled = false;

  let mode = '3d';
  let sky = null;
  let dirty = false;
  let drag = null;
  const camera = () => (mode === '3d' ? cam3d : camPlan);
  const controls = () => (mode === '3d' ? orbit : pan);

  const windowView = createWindowView();
  const roomGroup = new THREE.Group();
  const itemGroup = new THREE.Group();
  const guides = new THREE.Group();
  scene.add(roomGroup, itemGroup, guides);
  const handles = createHandles();
  const touch = matchMedia('(pointer: coarse)');

  // ---- Oda ----
  const floorTextures = {};
  let walls = [];
  let roomKey = '';

  function buildRoom(room) {
    const key = JSON.stringify({ ...room, wallColor: 0, floorColor: 0, backdrop: 0 });
    if (key !== roomKey) {
      roomKey = key;
      roomGroup.traverse((o) => {
        o.geometry?.dispose();
        if (o.material?.userData.own) o.material.dispose();
      });
      roomGroup.clear();
      walls = [];

      const map = room.floorType === 'duz' ? null : (floorTextures[room.floorType] ??= floorTexture(room.floorType));
      const floorMat = new THREE.MeshStandardMaterial({ map, roughness: room.floorType === 'fayans' ? 0.35 : 0.7 });
      floorMat.userData.own = true;
      const geo = new THREE.PlaneGeometry(room.width, room.depth);
      const uv = geo.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * room.width, uv.getY(i) * room.depth);
      const floor = new THREE.Mesh(geo, floorMat);
      floor.rotation.x = -Math.PI / 2;
      floor.receiveShadow = true;
      floor.name = 'floor';
      roomGroup.add(floor);
      const slab = new THREE.Mesh(new THREE.BoxGeometry(room.width + T * 2, 0.1, room.depth + T * 2), mat('#f1f1ec'));
      slab.position.y = -0.055;
      roomGroup.add(slab);

      // Görünmeyen tavan: güneş odaya yalnızca pencereden girer, dolgu ışığı etkilenmez.
      const roof = new THREE.Mesh(
        new THREE.BoxGeometry(room.width + T * 2, 0.05, room.depth + T * 2),
        new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }),
      );
      roof.material.userData.own = true;
      roof.position.y = room.height + 0.025;
      roof.castShadow = true;
      roof.onBeforeShadow = (r, o, c, shadowCamera, geometry) =>
        geometry.setDrawRange(0, shadowCamera === sun.shadow.camera ? Infinity : 0);
      roof.onBeforeRender = (r, s, c, geometry) => geometry.setDrawRange(0, 0);
      roomGroup.add(roof);

      for (const id of WALLS) walls.push(buildWall(id, room));
    }
    roomGroup.getObjectByName('floor').material.color.set(room.floorColor);
    for (const w of walls) w.paint.color.set(room.wallColor);
  }

  function buildWall(id, room) {
    const f = wallFrame(id, room);
    const group = new THREE.Group();
    group.position.set(f.ox, 0, f.oz);
    group.rotation.y = f.rot * RAD;
    group.updateMatrixWorld(true);
    roomGroup.add(group);
    const paint = new THREE.MeshStandardMaterial({ roughness: 0.95 });
    paint.userData.own = true;
    const extras = new THREE.Group();
    group.add(extras);
    const H = room.height;
    // Duvar tek parçadır: kapılar dış çizgiye oyulur, pencereler delik olur.
    // Açıklıklar 1 mm içeride kalır ki kenarlar çakışıp yüzeyi bozmasın.
    const mm = 0.001;
    const end = f.length + T; // her duvar sağındaki köşeyi kapatır
    const outline = new THREE.Shape().moveTo(0, 0);
    const skirting = (u0, u1) => {
      if (u1 - u0 < 0.01) return;
      const m = new THREE.Mesh(new THREE.BoxGeometry(u1 - u0, 0.07, 0.012), mat('#fbfbf8'));
      m.position.set((u0 + u1) / 2, 0.035, 0.006);
      group.add(m);
    };
    const inverse = group.matrixWorld.clone().invert();
    let doorEnd = 0;
    for (const o of room.openings.filter((x) => x.wall === id).sort((a, b) => a.offset - b.offset)) {
      const [u0, u1] = [o.offset + mm, o.offset + o.width - mm];
      const top = Math.min(o.sill + o.height, H - mm);
      if (o.sill < 0.005) outline.lineTo(u0, 0).lineTo(u0, top).lineTo(u1, top).lineTo(u1, 0);
      else outline.holes.push(new THREE.Path().moveTo(u0, o.sill).lineTo(u0, top).lineTo(u1, top).lineTo(u1, o.sill).closePath());
      if (o.type === 'door') {
        skirting(doorEnd, o.offset);
        doorEnd = o.offset + o.width;
        door(extras, o);
      } else windowPane(extras, o, inverse);
    }
    outline.lineTo(end, 0).lineTo(end, H).lineTo(0, H).closePath();
    const wall = new THREE.Mesh(new THREE.ExtrudeGeometry(outline, { depth: T, bevelEnabled: false }), paint);
    wall.position.z = -T;
    wall.castShadow = wall.receiveShadow = true;
    group.add(wall);
    skirting(doorEnd, f.length);
    return { id, group, paint, extras, frame: f };
  }

  const bar = (g, w, h, d, m, x, y, z) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    b.position.set(x, y, z);
    b.receiveShadow = true;
    g.add(b);
    return b;
  };

  function frameAround(g, o, m, depth, z) {
    const t = 0.05;
    const cx = o.offset + o.width / 2;
    for (const s of [0, 1]) bar(g, t, o.height, depth, m, o.offset + (s ? o.width - t / 2 : t / 2), o.sill + o.height / 2, z);
    bar(g, o.width, t, depth, m, cx, o.sill + o.height - t / 2, z);
  }

  function windowPane(g, o, inverse) {
    const m = mat('#fbfbf8', 0.5);
    const cx = o.offset + o.width / 2;
    const cy = o.sill + o.height / 2;
    const material = windowView.material(inverse);
    material.userData.own = true;
    const view = new THREE.Mesh(new THREE.PlaneGeometry(o.width, o.height), material);
    view.position.set(cx, cy, -T + 0.01);
    g.add(view);
    frameAround(g, o, m, 0.06, -0.06);
    bar(g, o.width, 0.05, 0.06, m, cx, o.sill + 0.025, -0.06);
    const n = Math.max(1, Math.round(o.width / 0.8));
    for (let i = 1; i < n; i++) bar(g, 0.045, o.height, 0.05, m, o.offset + (o.width / n) * i, cy, -0.06);
    bar(g, o.width + 0.08, 0.025, 0.1, m, cx, o.sill - 0.012, 0.02);
  }

  function door(g, o) {
    const m = mat('#fbfbf8', 0.5);
    frameAround(g, o, m, T + 0.03, -T / 2 + 0.005);
    const panel = mat('#e6dccb', 0.6);
    const cx = o.offset + o.width / 2;
    bar(g, o.width - 0.1, o.height - 0.055, 0.04, panel, cx, (o.height - 0.055) / 2, -0.05);
    for (const [y, h] of [[0.28, 0.36], [0.7, 0.34]])
      bar(g, o.width - 0.36, o.height * h, 0.012, mat('#dccfb9', 0.6), cx, o.height * y, -0.027);
    bar(g, 0.11, 0.02, 0.03, mat('#5b6164', 0.3, 0.8), o.offset + o.width - 0.17, 1.02, 0);
  }

  // ---- Mobilyalar ----
  const nodes = new Map();
  const shapeKey = (i) => [i.type, i.w, i.d, i.h, i.color, i.color2, i.on, i.level, i.tone, i.closed, i.frame, i.image?.pal, i.image?.px].join();

  function syncItems(items) {
    const alive = new Set(items.map((i) => i.id));
    for (const [id, n] of nodes)
      if (!alive.has(id)) {
        disposeModel(n.group);
        itemGroup.remove(n.group);
        nodes.delete(id);
      }
    for (const it of items) {
      let n = nodes.get(it.id);
      const key = shapeKey(it);
      if (!n || n.key !== key) {
        if (n) {
          disposeModel(n.group);
          itemGroup.remove(n.group);
        }
        const group = buildModel(it);
        group.userData.id = it.id;
        const def = CATALOG[it.type];
        if (def.light && it.on) {
          const light = new THREE.PointLight(TONE_COLORS[it.tone], 0, 0, 2);
          light.userData.power = def.light.power * it.level;
          light.position.set(0, it.h * def.light.at, def.wall ? it.d / 2 + 0.12 : 0);
          group.add(light);
        }
        n = { group, key };
        nodes.set(it.id, n);
        itemGroup.add(group);
      }
      n.group.position.set(it.x, it.y, it.z);
      n.group.rotation.y = it.rot * RAD;
    }
  }

  // ---- Işık ----
  function applyLight() {
    if (!sky) return;
    const { room, items } = store.state;
    const openSky = 1 - sky.cloud;
    const reach = Math.max(room.width, room.depth, room.height);
    // Güneş arka duvarın ardında doğudan batıya geçer, pencereden içeri düşer.
    const az = Math.max(-75, Math.min(75, sky.hour)) * RAD;
    const el = Math.max(14, sky.altitude) * RAD;
    sun.position.set(-Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).multiplyScalar(reach * 2.5);
    sun.intensity = 5 * sky.day * (0.06 + 0.94 * openSky);
    sun.color.set('#fff4e2').lerp(new THREE.Color('#ff9a52'), sky.golden);
    fill.position.set(reach * 0.5, reach * 2, reach * 0.9);
    fill.intensity = 0.16 + 1.3 * sky.day * (0.75 + 0.25 * openSky);
    fill.color.set('#7d9bd0').lerp(new THREE.Color('#ffffff'), sky.day);
    const windows = room.openings.filter((o) => o.type === 'window');
    const shut = items.filter((i) => CATALOG[i.type].covers && i.closed).length;
    const dim = windows.length ? 1 - 0.3 * Math.min(1, shut / windows.length) : 1;
    scene.environmentIntensity = (0.13 + 0.45 * sky.day * (0.7 + 0.3 * openSky)) * dim;
    fill.intensity *= dim;
    // Lambalar gündüz fark edilir, gece odayı aydınlatır.
    const lampGain = 9 * (1 - 0.6 * sky.day);
    itemGroup.traverse((o) => {
      if (o.isPointLight) o.intensity = o.userData.power * lampGain;
    });
    const span = Math.hypot(room.width, room.depth, room.height) * 0.62;
    for (const l of [sun, fill]) {
      const c = l.shadow.camera;
      Object.assign(c, { left: -span, right: span, top: span, bottom: -span, near: 0.1, far: reach * 5 });
      c.updateProjectionMatrix();
      l.target.position.set(0, room.height * 0.35, 0);
    }
    const { top, low } = skyColors(sky);
    const auto = new THREE.Color(low).lerp(new THREE.Color(top), Math.min(1, sky.golden * 1.1));
    auto.lerp(new THREE.Color(sky.day > 0.5 ? '#ffffff' : '#0d1420'), 0.25);
    scene.background.set(room.backdrop ?? `#${auto.getHexString()}`);
    const { r, g, b } = scene.background;
    lineMat.color.set(0.21 * r + 0.72 * g + 0.07 * b < 0.16 ? '#ffffff' : INK);
  }

  // ---- Ölçü çizgileri ve seçim ----
  const lineMat = new THREE.LineBasicMaterial({ color: INK, depthTest: false, transparent: true });
  const alertMat = new THREE.LineBasicMaterial({ color: ALERT, depthTest: false, transparent: true });
  let labels = [];

  function addLine(points, material) {
    const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(points.map((p) => new THREE.Vector3(...p))), material);
    l.renderOrder = 10;
    guides.add(l);
  }
  function addLabel(text, pos, kind = '') {
    const el = document.createElement('span');
    el.className = `olcu ${kind}`;
    el.textContent = text;
    overlay.append(el);
    labels.push({ el, pos: new THREE.Vector3(...pos), kind });
  }
  function outline(it, material) {
    const c = Math.cos(it.rot * RAD);
    const s = Math.sin(it.rot * RAD);
    const pts = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => {
      const px = (a * it.w) / 2 + a * 0.015;
      const pz = (b * it.d) / 2 + b * 0.015;
      return [it.x + px * c + pz * s, it.z - px * s + pz * c];
    });
    for (const y of it.h > 0.06 ? [it.y + 0.012, it.y + it.h + 0.01] : [it.y + it.h + 0.01])
      addLine([...pts, pts[0]].map(([x, z]) => [x, y, z]), material);
    if (it.h > 0.06) for (const [x, z] of pts) addLine([[x, it.y + 0.012, z], [x, it.y + it.h + 0.01, z]], material);
  }

  function drawGuides() {
    guides.traverse((o) => o.geometry?.dispose());
    guides.clear();
    overlay.replaceChildren();
    labels = [];
    const { room, items, step } = store.state;
    const X = room.width / 2;
    const Z = room.depth / 2;
    const swing = (wall, offset, width) => {
      const f = wallFrame(wall, room);
      const at = (u, v) => [f.ox + f.ux * u + f.ix * v, 0.03, f.oz + f.uz * u + f.iz * v];
      const arc = [at(offset, 0)];
      for (let a = 90; a >= 0; a -= 6) arc.push(at(offset + Math.cos(a * RAD) * width, Math.sin(a * RAD) * Math.abs(width)));
      addLine(arc, alertMat);
    };
    handles.place(step === 3 && (!drag || drag.side) ? store.item : null, room, mode === 'plan');

    if (mode === 'plan' || step === 1) {
      const o = 0.34;
      addLine([[-X, 0, Z + o], [X, 0, Z + o]], lineMat);
      addLine([[X + o, 0, -Z], [X + o, 0, Z]], lineMat);
      for (const x of [-X, X]) addLine([[x, 0, Z + o - 0.07], [x, 0, Z + o + 0.07]], lineMat);
      for (const z of [-Z, Z]) addLine([[X + o - 0.07, 0, z], [X + o + 0.07, 0, z]], lineMat);
      addLabel(cm(room.width), [0, 0, Z + o]);
      addLabel(cm(room.depth), [X + o, 0, 0]);
    }
    if (mode === 'plan')
      for (const op of room.openings.filter((p) => p.type === 'door')) {
        // Kapının açılırken taradığı alan
        swing(op.wall, op.offset, op.width);
      }
    if (mode === 'plan')
      for (const i of items) {
        const { door, leaves } = CATALOG[i.type];
        const from = wallU(i, room) - i.w / 2;
        if (door === 'swing') swing(wallOf(i), from, i.w / (leaves ?? 1));
        if (door === 'swing' && leaves > 1) swing(wallOf(i), from + i.w, -i.w / leaves);
      }

    const hits = collisions(items);
    for (const it of items) if (hits.has(it.id) && it.id !== store.selected) outline(it, alertMat);
    const it = store.item;
    if (!it) return;
    outline(it, hits.has(it.id) ? alertMat : lineMat);
    const def = CATALOG[it.type];
    if (drag?.side) {
      const size = cm(it[SIDES[drag.side][0]]);
      return addLabel(size, [it.x, it.y + it.h / 2, it.z], 'boyut');
    }
    if (def.wall) {
      const f = wallFrame(wallOf(it), room);
      const u = wallU(it, room);
      const v = it.y + it.h / 2;
      const at = (a, b) => [f.ox + f.ux * a + f.ix * 0.02, b, f.oz + f.uz * a + f.iz * 0.02];
      const gaps = [[at(0, v), at(u - it.w / 2, v), u - it.w / 2], [at(f.length, v), at(u + it.w / 2, v), f.length - u - it.w / 2], [at(u, 0), at(u, it.y), it.y]];
      for (const [a, b, len] of gaps) measure(a, b, len);
    } else {
      const { ex, ez } = extents(it);
      const y = def.ceiling || it.y > 0 ? it.y : 0.02;
      measure([-X, y, it.z], [it.x - ex, y, it.z], it.x - ex + X);
      measure([X, y, it.z], [it.x + ex, y, it.z], X - it.x - ex);
      measure([it.x, y, -Z], [it.x, y, it.z - ez], it.z - ez + Z);
      measure([it.x, y, Z], [it.x, y, it.z + ez], Z - it.z - ez);
    }
  }
  /** a duvarda, b eşyada. Yazı duvara yakın durur ki okun üstüne binmesin. */
  function measure(a, b, len) {
    if (len < 0.03) return;
    addLine([a, b], lineMat);
    if (len >= 0.12) addLabel(cm(len), a.map((v, i) => v + (b[i] - v) * 0.3));
  }

  // ---- Çizim ----
  const v = new THREE.Vector3();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  function updateWalls(cam = camera(), selected = store.selected) {
    const p = cam.position;
    for (const w of walls) {
      const inside = (p.x - w.frame.ox) * w.frame.ix + (p.z - w.frame.oz) * w.frame.iz > 0;
      w.shown = cam === camPlan || inside;
      // Gizlenen duvar gölge vermeyi sürdürür, ışık kamera dönünce değişmez.
      w.paint.colorWrite = w.paint.depthWrite = w.shown;
      w.extras.visible = w.shown;
    }
    for (const it of store.state.items) {
      const n = nodes.get(it.id);
      if (!n) continue;
      const def = CATALOG[it.type];
      const hidden = def.wall && !walls.find((w) => w.id === wallOf(it)).shown && it.id !== selected;
      const overhead = cam === camPlan && def.ceiling && it.id !== selected;
      for (const c of n.group.children) if (!c.isLight) c.visible = !hidden && !overhead;
    }
  }

  function render() {
    updateWalls();
    renderer.render(scene, camera());
    const { clientWidth: w, clientHeight: h } = canvas;
    if (handles.active) {
      handles.layout(camera(), h, touch.matches ? 58 : 46);
      renderer.autoClear = false;
      renderer.clearDepth();
      renderer.render(handles.scene, camera());
      renderer.autoClear = true;
    }
    const at = (p) => [((p.x + 1) / 2) * w, ((1 - p.y) / 2) * h];
    const busy = handles.active ? handles.middles.map((p) => at(p.project(camera()))) : [];
    for (const l of labels) {
      const [x, y] = at(v.copy(l.pos).project(camera()));
      // Dar ekranda ölçü yazısı oku örtmesin.
      l.el.hidden = !l.kind && busy.some(([a, b]) => Math.abs(a - x) < 44 && Math.abs(b - y) < 30);
      l.el.style.transform = `translate(-50%, -50%) translate(${x}px, ${y}px)`;
    }
  }
  let last = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    if (canvas.clientWidth === 0) return;
    const moved = controls().update();
    const falls = windowView.moving && !reduced.matches && walls.some((w) => w.shown && w.extras.children.length);
    if (falls && now - last > 32) {
      windowView.tick((now / 1000) % 1000);
      dirty = true;
    }
    if (!moved && !dirty) return;
    dirty = false;
    last = now;
    render();
  }
  const invalidate = () => (dirty = true);

  function resize() {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(w, h, false);
    cam3d.aspect = w / h;
    cam3d.updateProjectionMatrix();
    applyShift();
    fitPlan();
    invalidate();
  }
  function fitPlan() {
    const { width, depth } = store.state.room;
    const aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight);
    const half = Math.max((depth + 1.8) / 2, (width + 1.8) / 2 / aspect);
    Object.assign(camPlan, { left: -half * aspect, right: half * aspect, top: half, bottom: -half });
    camPlan.updateProjectionMatrix();
  }
  /** Pencerelerin ve asılı eşyaların en çok göründüğü köşeden, odayı tam kavrayan kamera. */
  function niceCamera(aspect) {
    const { room, items } = store.state;
    const worth = { n: 0, e: 0, s: 0, w: 0 };
    for (const o of room.openings) worth[o.wall] += o.type === 'window' ? 3 : 1;
    for (const i of items) if (CATALOG[i.type].wall) worth[wallOf(i)] += 1;
    const score = ([x, z]) => worth[x > 0 ? 'w' : 'e'] + worth[z > 0 ? 'n' : 's'];
    const [sx, sz] = [[1, 1], [-1, 1], [1, -1], [-1, -1]].reduce((a, b) => (score(b) > score(a) ? b : a));
    const cam = new THREE.PerspectiveCamera(24, aspect, 0.1, 120);
    const dir = new THREE.Vector3(sx * 0.62, 0.55, sz * 0.8).normalize();
    const mid = new THREE.Vector3(0, room.height * 0.45, 0);
    const corners = [-1, 1].flatMap((x) => [-1, 1].flatMap((z) => [-0.1, room.height].map((y) => new THREE.Vector3(x * (room.width / 2 + T), y, z * (room.depth / 2 + T)))));
    let dist = 4;
    const fits = () => {
      cam.position.copy(dir).multiplyScalar(dist).add(mid);
      cam.lookAt(mid);
      cam.updateMatrixWorld(true);
      return corners.every((c) => {
        const p = c.clone().project(cam);
        return p.z < 1 && Math.abs(p.x) < 0.9 && Math.abs(p.y) < 0.9;
      });
    };
    while (!fits() && dist < 100) dist *= 1.03;
    return cam;
  }

  let shift = 0;
  /** Oda, üstünü örten kartlardan uzak dursun diye görüntü yatayda kaydırılır. */
  function applyShift() {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (shift && w > 900) cam3d.setViewOffset(w, h, -shift * w, 0, w, h);
    else cam3d.clearViewOffset();
  }
  function frameRoom(dx = 0) {
    shift = dx;
    applyShift();
    const { width, depth, height } = store.state.room;
    const aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight);
    const size = Math.hypot(width, depth) * 0.5 + height * 0.42;
    const dist = (size / Math.tan((cam3d.fov * RAD) / 2)) * Math.max(0.92, 0.98 / aspect);
    orbit.target.set(0, height * 0.36, 0);
    cam3d.position.set(0.42, 0.5, 0.86).normalize().multiplyScalar(dist).add(orbit.target);
    orbit.update();
    pan.target.set(0, 0, 0);
    camPlan.position.set(0, 20, 0);
    camPlan.zoom = 1;
    fitPlan();
    pan.update();
    invalidate();
  }

  // ---- Sürükleme ----
  const ray = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const plane = new THREE.Plane();
  const hit = new THREE.Vector3();
  const UP = new THREE.Vector3(0, 1, 0);

  function aim(e) {
    const r = canvas.getBoundingClientRect();
    pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2);
    ray.setFromCamera(pointer, camera());
  }
  function pick() {
    updateWalls();
    for (const h of ray.intersectObjects(itemGroup.children, true)) {
      if (!h.object.visible) continue;
      let o = h.object;
      while (o && !o.userData.id) o = o.parent;
      if (o) return { id: o.userData.id, point: h.point };
    }
    return null;
  }
  /** İmlecin gösterdiği görünür duvar ve üzerindeki konum. */
  function wallHit() {
    const { room } = store.state;
    let best = null;
    for (const w of walls) {
      if (!w.shown) continue;
      const f = w.frame;
      plane.setFromNormalAndCoplanarPoint(new THREE.Vector3(f.ix, 0, f.iz), new THREE.Vector3(f.ox, 0, f.oz));
      if (!ray.ray.intersectPlane(plane, hit)) continue;
      const u = (hit.x - f.ox) * f.ux + (hit.z - f.oz) * f.uz;
      const off = Math.max(0, -u, u - f.length) + Math.max(0, -hit.y, hit.y - room.height);
      if (!best || off < best.off) best = { off, wall: w.id, u, v: hit.y };
    }
    return best;
  }
  function planeHit(y) {
    plane.set(UP, -y);
    return ray.ray.intersectPlane(plane, hit);
  }

  function beginDrag(it, point) {
    const def = CATALOG[it.type];
    drag = { id: it.id, wall: def.wall };
    if (def.wall && mode === '3d') {
      const h = point && wallHit();
      drag.du = h ? wallU(it, store.state.room) - h.u : 0;
      drag.dv = h ? it.y - h.v : -it.h / 2;
    } else {
      drag.y = point && mode === '3d' ? point.y : it.y;
      const p = point && planeHit(drag.y);
      drag.dx = p ? it.x - p.x : 0;
      drag.dz = p ? it.z - p.z : 0;
    }
    controls().enabled = false;
    canvas.classList.add('tasiyor');
  }

  function beginResize(side) {
    const { from, dir } = handles.spec(side);
    const it = store.item;
    drag = { id: it.id, side, start: { ...it }, from: from.clone(), dir: dir.clone() };
    drag.at = alongAxis(ray.ray, from, dir) ?? 0;
    controls().enabled = false;
    canvas.classList.add('tasiyor');
  }

  function resizeTo() {
    const at = alongAxis(ray.ray, drag.from, drag.dir);
    if (at === null) return;
    store.live(({ items, room }) => {
      const it = items.find((i) => i.id === drag.id);
      if (!it) return;
      const { x, y, z, w, d, h } = drag.start;
      Object.assign(it, { x, y, z, w, d, h });
      resizeSide(it, drag.side, round(drag.start[SIDES[drag.side][0]] + at - drag.at, 0.01), room);
      settle(items, room);
    });
  }

  function dragTo() {
    if (drag.side) return resizeTo();
    store.live(({ items, room }) => {
      const it = items.find((i) => i.id === drag.id);
      if (!it) return;
      if (drag.wall) {
        if (mode === '3d') {
          const h = wallHit();
          if (h) placeOnWall(it, room, h.wall, round(h.u + drag.du, 0.01), round(h.v + drag.dv, 0.01));
        } else {
          const p = planeHit(0);
          if (!p) return;
          const near = WALLS.map((w) => ({ w, f: wallFrame(w, room) }))
            .map(({ w, f }) => ({ w, u: (p.x - f.ox) * f.ux + (p.z - f.oz) * f.uz, off: Math.abs((p.x - f.ox) * f.ix + (p.z - f.oz) * f.iz) }))
            .sort((a, b) => a.off - b.off)[0];
          placeOnWall(it, room, near.w, round(near.u, 0.01));
        }
        return;
      }
      const p = planeHit(drag.y);
      if (!p) return;
      moveWithRiders(it, items, (i) => {
        i.x = round(p.x + drag.dx, 0.01);
        i.z = round(p.z + drag.dz, 0.01);
        snapToWalls(clampToRoom(i, room), room);
      });
      settle(items, room);
    });
  }

  let down = null;
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || !e.isPrimary) return;
    down = { x: e.clientX, y: e.clientY };
    if (store.state.step < 3 || store.locked) return;
    aim(e);
    const side = handles.pick(ray);
    if (side) {
      handles.hover(side);
      return beginResize(side);
    }
    const h = pick();
    if (!h) return;
    const wasSelected = store.selected === h.id;
    store.select(h.id);
    // Dokunmatikte ilk dokunuş seçer, seçili eşya sürüklenir. Böylece kamera rahat döner.
    if (e.pointerType === 'mouse' || wasSelected) beginDrag(store.item, h.point);
  }, { capture: true });
  addEventListener('pointermove', (e) => {
    if (drag && e.isPrimary) {
      if (!drag.moved && down && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 4) return;
      drag.moved = true;
      aim(e);
      dragTo();
    } else if (e.target === canvas && !e.buttons && e.pointerType === 'mouse' && store.state.step === 3 && !store.locked) {
      aim(e);
      const side = handles.pick(ray);
      if (handles.hover(side)) invalidate();
      canvas.classList.toggle('tutulur', Boolean(side || pick()));
    }
  });
  const endDrag = (e) => {
    if (drag) {
      drag = null;
      handles.hover(null);
      controls().enabled = true;
      canvas.classList.remove('tasiyor');
      store.finish();
    } else if (down && e.target === canvas && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 5) {
      aim(e);
      if (!pick()) store.select(null);
    }
    down = null;
  };
  addEventListener('pointerup', endDrag);
  addEventListener('pointercancel', endDrag);

  // ---- Katalog resimleri ----
  let studio = null;
  const thumbs = {};
  /** Resimler ilk istendiğinde çekilir, katalog büyüdükçe giriş yavaşlamaz. */
  function thumbnail(type) {
    if (thumbs[type]) return thumbs[type];
    if (!studio) {
      const r = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      r.setSize(168, 168, false);
      r.toneMapping = THREE.NeutralToneMapping;
      const s = new THREE.Scene();
      s.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture;
      s.environmentIntensity = 0.8;
      const key = new THREE.DirectionalLight('#fff', 2);
      key.position.set(1, 2, 2);
      s.add(key);
      studio = { r, s, cam: new THREE.PerspectiveCamera(22, 1, 0.01, 60) };
    }
    const { r, s, cam } = studio;
    const def = CATALOG[type];
    const g = buildModel(makeItem(type, { closed: def.covers }));
    s.add(g);
    const ball = new THREE.Box3().setFromObject(g).getBoundingSphere(new THREE.Sphere());
    const dir = def.look ?? (def.flat ? [0.5, 1.4, 1] : def.wall ? [0.35, 0.2, 1] : [0.65, 0.5, 1]);
    cam.position.set(...dir).normalize().multiplyScalar((ball.radius / Math.sin(11 * RAD)) * 0.95).add(ball.center);
    cam.lookAt(ball.center);
    r.render(s, cam);
    s.remove(g);
    disposeModel(g);
    return (thumbs[type] = r.domElement.toDataURL());
  }

  function sync() {
    const { room, items } = store.state;
    buildRoom(room);
    syncItems(items);
    applyLight();
    drawGuides();
    renderer.shadowMap.needsUpdate = true;
    invalidate();
  }

  store.subscribe(sync);
  new ResizeObserver(resize).observe(canvas);
  resize();
  sync();
  frameRoom();
  requestAnimationFrame(frame);

  return {
    frameRoom,
    thumbnail,
    get mode() {
      return mode;
    },
    setMode(m) {
      controls().enabled = false;
      mode = m;
      controls().enabled = true;
      drawGuides();
      invalidate();
    },
    setSky(next) {
      sky = next;
      windowView.set(sky);
      applyLight();
      renderer.shadowMap.needsUpdate = true;
      invalidate();
    },
    /** Katalogdan sürüklenen eşyayı imlecin altında taşımaya başlar. */
    dragNew(id, e) {
      down = null;
      beginDrag(store.state.items.find((i) => i.id === id), null);
      drag.moved = true;
      aim(e);
      dragTo();
    },
    /**
     * Odanın çizgisiz, seçimsiz fotoğrafı. nice: kameradan bağımsız en iyi köşe.
     * clear: arkası şeffaf. long: uzun kenar, piksel.
     */
    capture({ nice = false, clear = false, long = 2048 } = {}) {
      const aspect = nice ? 1 : canvas.clientWidth / canvas.clientHeight;
      const cam = nice ? niceCamera(aspect) : camera();
      const [w, h] = aspect > 1 ? [long, Math.round(long / aspect)] : [Math.round(long * aspect), long];
      const back = scene.background;
      cam3d.clearViewOffset(); // panel boşluğu fotoğrafa girmesin
      if (clear) scene.background = null;
      guides.visible = false;
      updateWalls(cam, null);
      renderer.setPixelRatio(1);
      renderer.setSize(w, h, false);
      renderer.render(scene, cam);
      const out = document.createElement('canvas');
      out.width = w;
      out.height = h;
      out.getContext('2d').drawImage(canvas, 0, 0);
      scene.background = back;
      guides.visible = true;
      applyShift();
      renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
      renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
      render();
      return out;
    },
  };
}
