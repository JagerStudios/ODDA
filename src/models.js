// Mobilya modelleri. Her model verilen ölçüye göre çizilir, hazır dosya kullanılmaz.
// Yerel eksenler: taban y = 0, ön yüz +z yönüne bakar, merkez (0, 0).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { CATALOG } from './catalog.js';
import { extraModels } from './models-extra.js';

const materials = new Map();
export function mat(color, rough = 0.75, metal = 0) {
  const key = `${color}|${rough}|${metal}`;
  if (!materials.has(key)) materials.set(key, new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal }));
  return materials.get(key);
}
const shade = (color, k) => `#${new THREE.Color(color).multiplyScalar(k).getHexString()}`;

const METAL = () => mat('#8b9296', 0.35, 0.8);
const BLACK = () => mat('#202426', 0.6);

/** Tabanı y'de duran kutu. r verilirse kenarları yuvarlanır. */
function box(g, w, h, d, m, x = 0, y = 0, z = 0, r = 0) {
  const rr = Math.min(r, w / 2.01, h / 2.01, d / 2.01);
  const mesh = new THREE.Mesh(rr > 0.002 ? new RoundedBoxGeometry(w, h, d, 3, rr) : new THREE.BoxGeometry(w, h, d), m);
  mesh.position.set(x, y + h / 2, z);
  g.add(mesh);
  return mesh;
}
function cyl(g, top, bottom, h, m, x = 0, y = 0, z = 0, seg = 32) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(top, bottom, h, seg), m);
  mesh.position.set(x, y + h / 2, z);
  g.add(mesh);
  return mesh;
}
/** İki nokta arasında boru. */
function rod(g, a, b, r, m) {
  const A = new THREE.Vector3(...a);
  const B = new THREE.Vector3(...b);
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, A.distanceTo(B), 12), m);
  mesh.position.copy(A).add(B).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.sub(A).normalize());
  g.add(mesh);
  return mesh;
}
function wheel(g, r, thick, m, x, y, z) {
  const mesh = cyl(g, r, r, thick, m, x, y - thick / 2, z);
  mesh.rotation.z = Math.PI / 2;
  return mesh;
}
function legs(g, w, d, h, t, m, inset = 0.03) {
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(g, t, h, t, m, sx * (w / 2 - inset - t / 2), 0, sz * (d / 2 - inset - t / 2));
}
const glowMat = (it) => {
  const m = new THREE.MeshStandardMaterial({ color: it.color, roughness: 0.8, side: THREE.DoubleSide });
  if (it.on) {
    m.emissive.set(TONE_COLORS[it.tone]);
    m.emissiveIntensity = 0.35 + it.level * 0.8;
  }
  m.userData.own = true;
  return m;
};
export const TONE_COLORS = { sicak: '#ffc27d', notr: '#ffe9cf', soguk: '#dbe9ff' };

const MODELS = {
  bed(g, { w, d, h, color, color2 }) {
    const wood = mat(color2);
    const base = h * 0.3;
    box(g, w, h, 0.06, wood, 0, 0, -d / 2 + 0.03, 0.015);
    box(g, w, base * 0.6, d - 0.06, wood, 0, base * 0.4, 0.03, 0.01);
    legs(g, w, d, base * 0.4, 0.06, wood);
    const len = d - 0.1;
    box(g, w - 0.06, h * 0.2, len, mat('#f5f4ef', 0.95), 0, base, 0.03, 0.05);
    const top = base + h * 0.2;
    box(g, w, h * 0.13, len * 0.7, mat(color, 0.95), 0, top - h * 0.08, 0.03 + len * 0.155, 0.045);
    box(g, w, h * 0.05, len * 0.12, mat('#f5f4ef', 0.95), 0, top + h * 0.025, 0.03 - len * 0.17, 0.02);
    const n = w > 1.15 ? 2 : 1;
    const pw = Math.min(0.68, (w - 0.12) / n - 0.04);
    for (let i = 0; i < n; i++)
      box(g, pw, h * 0.13, 0.4, mat('#ffffff', 0.95), n === 1 ? 0 : (i - 0.5) * (pw + 0.05), top - h * 0.01, -d / 2 + 0.31, 0.06);
  },

  bunkBed(g, it) {
    const { w, d, h, color, color2 } = it;
    const wood = mat(color2);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(g, 0.06, h, 0.06, wood, sx * (w / 2 - 0.03), 0, sz * (d / 2 - 0.03));
    for (const y of [h * 0.17, h * 0.68]) {
      box(g, w, 0.1, d, wood, 0, y, 0, 0.01);
      box(g, w - 0.12, 0.13, d - 0.12, mat('#f5f4ef', 0.95), 0, y + 0.08, 0, 0.04);
      box(g, w - 0.1, 0.07, d * 0.66, mat(color, 0.95), 0, y + 0.17, d * 0.14, 0.03);
      box(g, w * 0.66, 0.09, 0.34, mat('#ffffff', 0.95), 0, y + 0.19, -d / 2 + 0.28, 0.04);
    }
    for (const sx of [-1, 1]) box(g, 0.025, 0.07, d - 0.1, wood, sx * (w / 2 - 0.015), h - 0.1, 0);
    for (const x of [w / 2 - 0.42, w / 2 - 0.08]) box(g, 0.035, h, 0.035, wood, x, 0, d / 2 + -0.02);
    for (let i = 1; i < 6; i++) box(g, 0.34, 0.03, 0.03, wood, w / 2 - 0.25, (h * i) / 6.5, d / 2 - 0.02);
  },

  drawers(g, { w, d, h, color, color2 }) {
    const n = Math.max(1, Math.round(h / 0.24));
    const foot = 0.05;
    box(g, w, h - foot, d - 0.02, mat(color, 0.6), 0, foot, -0.01, 0.008);
    box(g, w - 0.06, foot, d - 0.08, mat(shade(color, 0.6)), 0, 0, -0.02);
    const fh = (h - foot - 0.03) / n;
    for (let i = 0; i < n; i++) {
      const y = foot + 0.015 + i * fh;
      box(g, w - 0.03, fh - 0.012, 0.02, mat(shade(color, 0.96), 0.6), 0, y + 0.006, d / 2 - 0.015, 0.004);
      box(g, Math.min(0.16, w * 0.4), 0.012, 0.015, mat(color2, 0.4, 0.4), 0, y + fh * 0.7, d / 2 - 0.007);
    }
  },

  wardrobe(g, { w, d, h, color, color2 }) {
    box(g, w, h - 0.06, d - 0.03, mat(color, 0.6), 0, 0.06, -0.015, 0.008);
    box(g, w - 0.04, 0.06, d - 0.08, mat(shade(color, 0.55)), 0, 0, -0.02);
    const n = Math.max(1, Math.round(w / 0.5));
    const dw = (w - 0.02) / n;
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + 0.01 + dw * (i + 0.5);
      box(g, dw - 0.008, h - 0.1, 0.022, mat(shade(color, 0.97), 0.6), x, 0.08, d / 2 - 0.02, 0.004);
      const side = i % 2 === 0 && i < n - 1 ? 1 : -1;
      box(g, 0.014, Math.min(0.3, h * 0.2), 0.02, mat(color2, 0.4, 0.4), x + side * (dw / 2 - 0.05), h * 0.45, d / 2 - 0.01);
    }
  },

  bookshelf(g, { w, d, h, color }) {
    const m = mat(color);
    const t = 0.025;
    for (const s of [-1, 1]) box(g, t, h, d, m, s * (w / 2 - t / 2));
    box(g, w - t * 2, h, 0.012, mat(shade(color, 0.85)), 0, 0, -d / 2 + 0.006);
    const rows = Math.max(1, Math.round(h / 0.36));
    const step = (h - t) / rows;
    const spines = ['#b8695a', '#e8dcc3', '#5f7d8c', '#30363a', '#d3933f', '#8fa69a', '#f2f1ec', '#7c4d5b'];
    let k = 3;
    const rnd = () => (k = (k * 137 + 71) % 1009) / 1009;
    for (let i = 0; i <= rows; i++) {
      const y = i * step;
      box(g, w - t * 2, t, d - 0.012, m, 0, y, 0.006);
      if (i === rows) break;
      let x = -w / 2 + t + 0.02;
      const end = x + (w - 0.12) * (0.4 + rnd() * 0.55);
      while (x < end) {
        const bw = 0.018 + rnd() * 0.028;
        const bh = Math.min(step - 0.06, 0.17 + rnd() * 0.11);
        if (bh > 0.05) box(g, bw, bh, Math.min(0.17, d - 0.06), mat(spines[Math.floor(rnd() * 8)], 0.85), x + bw / 2, y + t, -0.02);
        x += bw + 0.002;
      }
    }
  },

  wallShelf: (g, { w, d, h, color }) => box(g, w, h, d, mat(color), 0, 0, 0, 0.006),

  desk(g, { w, d, h, color, color2 }) {
    box(g, w, 0.03, d, mat(color), 0, h - 0.03, 0, 0.006);
    const leg = mat(color2, 0.5, 0.3);
    for (const s of [-1, 1]) {
      const x = s * (w / 2 - 0.08);
      for (const z of [-1, 1]) box(g, 0.035, h - 0.03, 0.035, leg, x, 0, z * (d / 2 - 0.05));
      box(g, 0.035, 0.035, d - 0.1, leg, x, h - 0.065, 0);
    }
    box(g, w - 0.16, 0.035, 0.02, leg, 0, h - 0.065, -d / 2 + 0.05);
  },

  table(g, { w, d, h, color, color2 }) {
    box(g, w, 0.035, d, mat(color), 0, h - 0.035, 0, 0.01);
    legs(g, w, d, h - 0.035, Math.min(0.06, w * 0.08), mat(color2), 0.04);
    box(g, w - 0.16, 0.05, d - 0.16, mat(shade(color2, 0.9)), 0, h - 0.085, 0);
  },

  roundTable(g, { w, d, h, color, color2 }) {
    cyl(g, 0.5, 0.5, 0.03, mat(color, 0.5), 0, h - 0.03, 0, 64).scale.set(w, 1, d);
    cyl(g, 0.035, 0.05, h - 0.03, mat(color2, 0.5));
    cyl(g, 0.27, 0.3, 0.025, mat(color2, 0.5), 0, 0, 0, 48).scale.set(w, 1, d);
  },

  tvUnit(g, { w, d, h, color, color2 }) {
    const foot = h * 0.28;
    legs(g, w, d, foot, 0.04, mat(color2), 0.06);
    box(g, w, h - foot, d - 0.02, mat(color, 0.6), 0, foot, -0.01, 0.008);
    const n = Math.max(2, Math.round(w / 0.5));
    for (let i = 0; i < n; i++)
      box(g, w / n - 0.012, h - foot - 0.03, 0.02, mat(shade(color, 0.96), 0.6), -w / 2 + (w / n) * (i + 0.5), foot + 0.015, d / 2 - 0.012, 0.004);
  },

  sofa(g, { w, d, h, color, color2 }) {
    const m = mat(color, 0.95);
    const soft = mat(shade(color, 1.1), 0.95);
    const foot = 0.1;
    const arm = Math.min(0.17, w * 0.17);
    legs(g, w, d, foot, 0.045, mat(color2), 0.05);
    box(g, w, h * 0.27, d, m, 0, foot, 0, 0.04);
    box(g, w, h - foot, d * 0.24, m, 0, foot, -d * 0.38, 0.06);
    for (const s of [-1, 1]) box(g, arm, h * 0.62, d, m, s * (w / 2 - arm / 2), foot, 0, 0.055);
    const inner = w - arm * 2;
    const n = Math.max(1, Math.round(inner / 0.75));
    for (let i = 0; i < n; i++) {
      const x = -inner / 2 + (inner / n) * (i + 0.5);
      box(g, inner / n - 0.01, h * 0.19, d * 0.74, soft, x, foot + h * 0.25, d * 0.12, 0.05);
      box(g, inner / n - 0.02, h * 0.42, d * 0.18, soft, x, foot + h * 0.42, -d * 0.2, 0.06).rotation.x = -0.14;
    }
  },

  officeChair(g, { w, d, h, color }) {
    const m = mat(color, 0.9);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const x = Math.sin(a) * w * 0.44;
      const z = Math.cos(a) * d * 0.44;
      rod(g, [0, 0.1, 0], [x, 0.065, z], 0.016, METAL());
      wheel(g, 0.03, 0.03, BLACK(), x, 0.03, z);
    }
    const seat = h * 0.47;
    cyl(g, 0.025, 0.025, seat - 0.09, METAL(), 0, 0.09);
    box(g, w * 0.82, 0.08, d * 0.78, m, 0, seat, d * 0.04, 0.035);
    box(g, w * 0.76, h * 0.42, 0.06, m, 0, h * 0.57, -d * 0.38, 0.03).rotation.x = -0.1;
    box(g, 0.05, h * 0.2, 0.025, BLACK(), 0, seat + 0.02, -d * 0.4);
    for (const s of [-1, 1]) {
      box(g, 0.03, h * 0.2, 0.03, BLACK(), s * w * 0.44, seat + 0.03, 0);
      box(g, 0.05, 0.025, d * 0.4, BLACK(), s * w * 0.44, seat + 0.03 + h * 0.2, 0.02, 0.01);
    }
  },

  chair(g, { w, d, h, color, color2 }) {
    const m = mat(color2);
    const seat = h * 0.55;
    legs(g, w, d, seat - 0.03, 0.035, m, 0.01);
    box(g, w, 0.035, d, mat(color), 0, seat - 0.03, 0, 0.012);
    for (const s of [-1, 1]) box(g, 0.035, h - seat, 0.03, m, s * (w / 2 - 0.028), seat, -d / 2 + 0.025);
    box(g, w - 0.04, h * 0.17, 0.02, mat(color), 0, h * 0.81, -d / 2 + 0.03, 0.008);
    box(g, w - 0.06, 0.03, 0.018, m, 0, h * 0.69, -d / 2 + 0.025);
  },

  pouf(g, { w, d, h, color }) {
    cyl(g, 0.5, 0.5, h - 0.06, mat(color, 0.95), 0, 0, 0, 48).scale.set(w, 1, d);
    const top = new THREE.Mesh(new THREE.SphereGeometry(0.5, 48, 16, 0, Math.PI * 2, 0, Math.PI / 2), mat(color, 0.95));
    top.scale.set(w, 0.12, d);
    top.position.y = h - 0.06;
    g.add(top);
  },

  bulb(g, it) {
    const { w, h, color } = it;
    cyl(g, w * 0.5, w * 0.5, 0.02, mat(color), 0, h - 0.02);
    cyl(g, 0.004, 0.004, h - w - 0.05, BLACK(), 0, w + 0.03, 0, 8);
    cyl(g, w * 0.2, w * 0.24, 0.05, mat(color), 0, w * 0.85);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(w / 2, 24, 16), glowMat({ ...it, color: '#fff6e2' }));
    ball.position.y = w / 2;
    g.add(ball);
  },

  pendant(g, it) {
    const { w, d, h, color } = it;
    const sh = Math.min(h * 0.4, w * 0.6);
    cyl(g, 0.05, 0.05, 0.02, mat(color), 0, h - 0.02);
    cyl(g, 0.004, 0.004, h - sh, BLACK(), 0, sh, 0, 8);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.5, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2), mat(color, 0.5).clone());
    dome.material.side = THREE.DoubleSide;
    dome.material.userData.own = true;
    dome.scale.set(w, sh * 2, d);
    g.add(dome);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.045, 20, 12), glowMat({ ...it, color: '#fff6e2' }));
    ball.position.y = sh * 0.35;
    g.add(ball);
  },

  ceilingLamp(g, it) {
    const { w, d, h } = it;
    cyl(g, 0.4, 0.4, h * 0.3, METAL(), 0, h * 0.7, 0, 48).scale.set(w, 1, d);
    cyl(g, 0.5, 0.46, h * 0.7, glowMat(it), 0, 0, 0, 48).scale.set(w, 1, d);
  },

  floorLamp(g, it) {
    const { w, d, h, color2 } = it;
    const m = mat(color2, 0.5, 0.2);
    const sh = Math.min(h * 0.4, w * 0.75);
    cyl(g, w * 0.32, w * 0.34, 0.02, m);
    cyl(g, Math.min(0.012, w * 0.05), Math.min(0.012, w * 0.05), h - sh * 0.4, m, 0, 0.02, 0, 12);
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.5, sh, 40, 1, true), glowMat(it));
    s.scale.set(w, 1, d);
    s.position.y = h - sh / 2;
    g.add(s);
  },

  sconce(g, it) {
    const { w, d, h } = it;
    box(g, w * 0.5, h * 0.5, 0.015, METAL(), 0, h * 0.25, -d / 2 + 0.008);
    rod(g, [0, h * 0.5, -d / 2], [0, h * 0.5, 0.01], 0.01, METAL());
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.5, h, 32, 1, true), glowMat(it));
    s.scale.set(w, 1, d * 0.85);
    s.position.set(0, h / 2, d * 0.07);
    g.add(s);
  },

  ledStrip(g, it) {
    const { w, d, h } = it;
    box(g, w, h, d * 0.4, METAL(), 0, 0, -d * 0.3);
    box(g, w - 0.01, h * 0.7, d * 0.6, glowMat({ ...it, color: '#ffffff' }), 0, h * 0.15, d * 0.2);
  },

  rug(g, { w, d, h, color, color2 }) {
    box(g, w, h * 0.8, d, mat(color, 1));
    const line = mat(color2, 1);
    const e = 0.09;
    const t = 0.035;
    for (const s of [-1, 1]) {
      box(g, w - e * 2, 0.002, t, line, 0, h * 0.8, s * (d / 2 - e - t / 2));
      box(g, t, 0.002, d - e * 2, line, s * (w / 2 - e - t / 2), h * 0.8, 0);
    }
  },

  roundRug(g, { w, d, h, color, color2 }) {
    cyl(g, 0.5, 0.5, h * 0.7, mat(color2, 1), 0, 0, 0, 64).scale.set(w, 1, d);
    cyl(g, 0.45, 0.45, h * 0.3, mat(color, 1), 0, h * 0.7, 0, 64).scale.set(w, 1, d);
  },

  curtain(g, { w, d, h, color, color2, closed }) {
    const r = rod(g, [-w / 2, h - 0.02, 0], [w / 2, h - 0.02, 0], 0.012, mat(color2, 0.4, 0.4));
    r.castShadow = true;
    const panel = closed ? w / 2 : Math.min(w * 0.2, 0.45);
    const m = new THREE.MeshStandardMaterial({ color, roughness: 1, side: THREE.DoubleSide });
    m.userData.own = true;
    for (const s of [-1, 1]) {
      const geo = new THREE.PlaneGeometry(panel, h - 0.03, 60, 1);
      const p = geo.attributes.position;
      const folds = closed ? w * 7 : w * 3;
      for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin((p.getX(i) / panel) * Math.PI * 2 * folds) * d * 0.32);
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, m);
      mesh.position.set(s * (w / 2 - panel / 2), (h - 0.03) / 2, 0);
      g.add(mesh);
    }
  },

  blind(g, { w, d, h, color, closed }) {
    box(g, w, d, d, mat(shade(color, 0.85)), 0, h - d, 0, 0.01);
    const drop = closed ? h - d : h * 0.22;
    box(g, w - 0.04, drop, 0.004, mat(color, 0.95), 0, h - d - drop, 0);
    box(g, w - 0.04, 0.02, 0.014, mat(shade(color, 0.8)), 0, h - d - drop, 0);
  },

  treadmill(g, { w, d, h, color, color2 }) {
    const m = mat(color, 0.6);
    box(g, w, 0.13, d * 0.94, m, 0, 0.03, d * 0.03, 0.03);
    box(g, w * 0.66, 0.012, d * 0.82, mat('#17191a', 0.95), 0, 0.155, d * 0.07);
    for (const s of [-1, 1]) box(g, 0.025, 0.012, d * 0.82, mat(color2, 0.6), s * w * 0.37, 0.158, d * 0.07);
    box(g, w, 0.16, d * 0.16, m, 0, 0.05, -d * 0.4, 0.05);
    for (const s of [-1, 1]) {
      rod(g, [s * w * 0.44, 0.12, -d * 0.36], [s * w * 0.44, h * 0.9, -d * 0.44], 0.03, m);
      rod(g, [s * w * 0.44, h * 0.76, -d * 0.42], [s * w * 0.44, h * 0.73, -d * 0.14], 0.02, BLACK());
    }
    box(g, w, h * 0.15, 0.06, m, 0, h * 0.84, -d * 0.44, 0.025).rotation.x = -0.35;
    box(g, w * 0.4, h * 0.09, 0.01, mat('#9fd0c4', 0.3), 0, h * 0.875, -d * 0.44 + 0.036).rotation.x = -0.35;
  },

  exerciseBike(g, { w, d, h, color, color2 }) {
    const m = mat(color, 0.6);
    for (const z of [-0.42, 0.42]) box(g, w, 0.05, 0.07, m, 0, 0, z * d, 0.02);
    box(g, 0.07, 0.06, d * 0.84, m, 0, 0.04, 0, 0.015);
    wheel(g, h * 0.21, 0.05, mat(color2, 0.5), 0, h * 0.29, -d * 0.24);
    wheel(g, h * 0.05, 0.07, METAL(), 0, h * 0.29, -d * 0.24);
    rod(g, [0, 0.08, d * 0.02], [0, h * 0.68, d * 0.2], 0.03, m);
    rod(g, [0, h * 0.4, d * 0.1], [0, h * 0.62, -d * 0.24], 0.028, m);
    rod(g, [0, h * 0.1, -d * 0.36], [0, h * 0.92, -d * 0.24], 0.028, m);
    box(g, 0.2, 0.06, 0.27, BLACK(), 0, h * 0.68, d * 0.22, 0.03);
    rod(g, [-w * 0.45, h * 0.94, -d * 0.2], [w * 0.45, h * 0.94, -d * 0.2], 0.016, BLACK());
    for (const s of [-1, 1]) rod(g, [s * w * 0.45, h * 0.94, -d * 0.2], [s * w * 0.4, h * 0.98, -d * 0.36], 0.018, BLACK());
    box(g, 0.16, 0.11, 0.02, mat('#9fd0c4', 0.3), 0, h * 0.9, -d * 0.26).rotation.x = -0.5;
    for (const s of [-1, 1]) {
      rod(g, [s * 0.06, h * 0.26, 0], [s * 0.08, h * 0.26 + s * 0.13, s * 0.08], 0.011, METAL());
      box(g, 0.09, 0.02, 0.07, BLACK(), s * 0.13, h * 0.26 + s * 0.13 - 0.01, s * 0.08);
    }
  },

  yogaMat: (g, { w, d, h, color }) => box(g, w, h, d, mat(color, 1), 0, 0, 0),

  bench(g, { w, d, h, color, color2 }) {
    const frame = mat(color2, 0.4, 0.6);
    const pad = mat(color, 0.8);
    const seat = h * 0.4;
    box(g, 0.28, 0.07, d * 0.86, pad, 0, seat, d * 0.05, 0.03);
    box(g, 0.05, 0.05, d * 0.8, frame, 0, seat - 0.05, d * 0.05);
    for (const z of [-d * 0.28, d * 0.4]) {
      box(g, 0.05, seat - 0.05, 0.05, frame, 0, 0, z);
      box(g, 0.46, 0.04, 0.05, frame, 0, 0, z);
    }
    const z = -d * 0.4;
    for (const s of [-1, 1]) box(g, 0.05, h * 0.86, 0.05, frame, s * 0.3, 0, z);
    box(g, 0.6, 0.04, 0.05, frame, 0, h * 0.3, z);
    rod(g, [-w / 2, h * 0.86, z + 0.04], [w / 2, h * 0.86, z + 0.04], 0.014, METAL());
    for (const s of [-1, 1]) {
      wheel(g, h * 0.14, 0.04, BLACK(), s * (w / 2 - 0.09), h * 0.86, z + 0.04);
      wheel(g, h * 0.1, 0.03, mat(color, 0.6), s * (w / 2 - 0.05), h * 0.86, z + 0.04);
    }
  },

  dumbbells(g, { w, d, h, color, color2 }) {
    const frame = mat(color2, 0.4, 0.6);
    for (const s of [-1, 1]) {
      box(g, 0.04, h, 0.04, frame, s * (w / 2 - 0.02), 0, -d * 0.3);
      box(g, 0.04, 0.04, d, frame, s * (w / 2 - 0.02), 0, 0);
    }
    const n = Math.max(2, Math.floor((w - 0.08) / 0.17));
    for (const [row, y] of [[0, h * 0.38], [1, h * 0.86]]) {
      box(g, w - 0.04, 0.02, d * 0.5, frame, 0, y, -d * 0.1);
      const r = row ? 0.045 : 0.06;
      for (let i = 0; i < n; i++) {
        const x = -w / 2 + 0.04 + ((w - 0.08) / n) * (i + 0.5);
        rod(g, [x, y + 0.02 + r, -d * 0.1 - 0.1], [x, y + 0.02 + r, -d * 0.1 + 0.1], 0.014, METAL());
        for (const s of [-1, 1]) {
          const z = -d * 0.1 + s * 0.09;
          rod(g, [x, y + 0.02 + r, z - 0.03], [x, y + 0.02 + r, z + 0.03], r, mat(color, 0.7));
        }
      }
    }
  },

  gymBall(g, { w, d, h, color }) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.5, 48, 32), mat(color, 0.45));
    s.scale.set(w, h, d);
    s.position.y = h / 2;
    g.add(s);
  },

  monitor(g, { w, d, h, color }) {
    const m = mat(color, 0.5);
    const sh = Math.min(h * 0.8, w * 0.62);
    box(g, w * 0.4, 0.012, d, m, 0, 0, 0, 0.004);
    box(g, 0.05, h * 0.45, 0.02, m, 0, 0.01, -d * 0.2);
    box(g, w, sh, 0.03, m, 0, h - sh, 0, 0.008);
    box(g, w - 0.024, sh - 0.024, 0.002, mat('#3c5560', 0.15), 0, h - sh + 0.012, 0.016);
  },

  wallTv(g, { w, d, h, color }) {
    box(g, w, h, d, mat(color, 0.5), 0, 0, 0, 0.008);
    box(g, w - 0.03, h - 0.03, 0.002, mat('#3c5560', 0.15), 0, 0.015, d / 2);
  },

  laptop(g, { w, d, h, color }) {
    const m = mat(color, 0.4, 0.5);
    box(g, w, 0.015, d, m, 0, 0, 0, 0.005);
    box(g, w * 0.88, 0.001, d * 0.45, BLACK(), 0, 0.0151, -d * 0.12);
    const lid = new THREE.Group();
    box(lid, w, h - 0.015, 0.008, m, 0, 0, 0, 0.003);
    box(lid, w - 0.02, h - 0.04, 0.001, mat('#46656f', 0.15), 0, 0.012, 0.005);
    lid.position.set(0, 0.015, -d / 2 + 0.01);
    lid.rotation.x = -0.2;
    g.add(lid);
  },

  speaker(g, { w, d, h, color }) {
    box(g, w, h, d, mat(color, 0.7), 0, 0, 0, 0.01);
    for (const [y, r] of [[h * 0.33, w * 0.36], [h * 0.74, w * 0.2]]) {
      const c = cyl(g, r, r, 0.006, mat('#0f1112', 0.4), 0, y, d / 2);
      c.rotation.x = Math.PI / 2;
      c.position.y = y;
    }
  },

  plant(g, { w, d, h, color, color2 }) {
    const ph = Math.min(h * 0.32, w * 0.8);
    cyl(g, w * 0.34, w * 0.25, ph, mat(color2, 0.8));
    cyl(g, w * 0.31, w * 0.31, 0.01, mat('#4b382b', 1), 0, ph - 0.004);
    const leaf = new THREE.SphereGeometry(0.5, 12, 8);
    const tones = [mat(color, 0.7), mat(shade(color, 0.78), 0.7), mat(shade(color, 1.2), 0.7)];
    const n = 17;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const a = i * 2.4;
      const y = ph + (h - ph) * (0.2 + 0.68 * t);
      const r = w * (0.31 - 0.2 * t);
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r * (d / w);
      rod(g, [0, ph, 0], [x * 0.8, y, z * 0.8], w * 0.012, tones[1]);
      const m = new THREE.Mesh(leaf, tones[i % 3]);
      m.scale.set(w * 0.36, w * 0.035, w * 0.2);
      m.position.set(x, y, z);
      m.rotation.set(0, -a, 0.5 + t * 0.55);
      g.add(m);
    }
  },

  picture(g, { w, h, d, color, color2 }) {
    box(g, w, h, d * 0.8, mat(color2), 0, 0, -d * 0.1);
    box(g, w - 0.04, h - 0.04, d * 0.2, mat('#f7f4ec', 0.9), 0, 0.02, d * 0.31);
    const z = d * 0.42;
    const s = Math.min(w, h);
    const flat = (geo, c, x, y, k) => {
      const m = new THREE.Mesh(geo, mat(c, 0.9));
      m.position.set(x, y, z + k);
      g.add(m);
    };
    flat(new THREE.CircleGeometry(s * 0.2, 40), color, s * 0.08, h * 0.62, 0);
    flat(new THREE.CircleGeometry(s * 0.27, 40, 0, Math.PI), shade(color, 0.45), -s * 0.06, h * 0.24, 0.001);
  },

  mirror(g, { w, h, d, color }) {
    box(g, w, h, d * 0.8, mat(color), 0, 0, -d * 0.1, 0.005);
    box(g, w - 0.05, h - 0.05, d * 0.2, mat('#dfe9ea', 0.04, 1), 0, 0.025, d * 0.35);
  },

  radiator(g, { w, d, h, color }) {
    const m = mat(color, 0.5);
    const n = Math.max(3, Math.round(w / 0.07));
    const low = 0.1;
    for (let i = 0; i < n; i++) box(g, (w / n) * 0.72, h - low, d * 0.7, m, -w / 2 + (w / n) * (i + 0.5), low, 0, 0.012);
    for (const y of [low + 0.05, h - 0.09]) box(g, w, 0.035, d * 0.4, m, 0, y, 0);
    for (const s of [-1, 1]) cyl(g, 0.011, 0.011, low + 0.06, METAL(), s * w * 0.46, 0, 0, 10);
  },

  bin(g, { w, d, h, color }) {
    const m = mat(color, 0.7).clone();
    m.side = THREE.DoubleSide;
    m.userData.own = true;
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.38, h, 32, 1, true), m);
    body.scale.set(w, 1, d);
    body.position.y = h / 2;
    g.add(body);
    cyl(g, 0.38, 0.38, 0.01, m).scale.set(w, 1, d);
  },
};

Object.assign(MODELS, extraModels({ mat, shade, box, cyl, rod, wheel, legs, METAL, BLACK }));

export function buildModel(item) {
  const def = CATALOG[item.type];
  const g = new THREE.Group();
  MODELS[def.model ?? item.type](g, item, def);
  g.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = !def.flat && !def.light && !o.userData.clear;
    o.receiveShadow = true;
  });
  return g;
}

export function disposeModel(group) {
  group.traverse((o) => {
    o.geometry?.dispose();
    if (o.isInstancedMesh) o.dispose();
    if (o.material?.userData.own) {
      o.material.map?.dispose();
      o.material.dispose();
    }
  });
}
