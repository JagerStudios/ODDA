// Evcil hayvanlar, resimler, kapılar ve sonradan eklenen mobilyalar.
// Ortak çizim araçları models.js'ten gelir, eksenler orada açıklanır.
import * as THREE from 'three';
import { ART } from './art.js';
import { unpack } from './pixel.js';

/** Poster boşken görünen örnek: tepeler ve güneş. */
const SAMPLE = (() => {
  const [w, h] = [40, 56];
  let px = '';
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const near = 40 + Math.round(5 * Math.sin(x / 7));
      const far = 31 + Math.round(4 * Math.sin(x / 5 + 2));
      px += y > near ? 'D' : y > far ? 'C' : Math.hypot(x - 27, y - 17) < 7.5 ? 'B' : 'A';
    }
  return { w, h, pal: 'f6bccbff5a3654706512372a', px };
})();

function pixelTexture(p) {
  const t = new THREE.DataTexture(unpack(p, true), p.w, p.h);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}
const artMaterials = new Map();
function artMaterial(item, art) {
  const make = (p) => new THREE.MeshStandardMaterial({ map: pixelTexture(p), roughness: 0.85 });
  if (item.image) {
    const m = make(item.image);
    m.userData.own = true;
    return m;
  }
  const key = art ?? 'ornek';
  if (!artMaterials.has(key)) artMaterials.set(key, make(ART[art] ?? SAMPLE));
  return artMaterials.get(key);
}

export function extraModels({ mat, shade, box, cyl, rod, wheel, legs, METAL, BLACK }) {
  const own = (props) => {
    const m = new THREE.MeshStandardMaterial(props);
    m.userData.own = true;
    return m;
  };
  const glass = (color = '#cfe6ea', opacity = 0.2) => own({ color, roughness: 0.05, transparent: true, opacity, depthWrite: false });
  const clear = (mesh) => {
    mesh.userData.clear = true; // gölge vermez
    return mesh;
  };
  const ball = (g, m, [x, y, z], [rx, ry, rz], seg = 24) => {
    const s = new THREE.Mesh(new THREE.SphereGeometry(1, seg, Math.round(seg * 0.7)), m);
    s.position.set(x, y, z);
    s.scale.set(rx, ry, rz);
    g.add(s);
    return s;
  };
  const cone = (g, m, [x, y, z], r, h, seg = 16) => {
    const c = new THREE.Mesh(new THREE.ConeGeometry(r, h, seg), m);
    c.position.set(x, y, z);
    g.add(c);
    return c;
  };
  const tube = (g, m, points, r) => {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
    const t = new THREE.Mesh(new THREE.TubeGeometry(curve, 28, r, 10), m);
    g.add(t);
    ball(g, m, points.at(-1), [r, r, r], 10);
    return t;
  };
  /** Sabit ölçüde çizip istenen ölçüye esnetir. */
  const sized = (g, it, w, h, d) => {
    const inner = new THREE.Group();
    inner.scale.set(it.w / w, it.h / h, it.d / d);
    g.add(inner);
    return inner;
  };
  const fur = (c) => mat(c, 0.95);
  const eye = () => mat('#15181a', 0.15);
  const nose = () => mat('#c9807f', 0.6);

  /** Kedi başı: +z yönüne bakar. */
  function catHead(g, color, color2, [x, y, z]) {
    const head = new THREE.Group();
    head.position.set(x, y, z);
    g.add(head);
    const m = fur(color);
    ball(head, m, [0, 0, 0], [0.078, 0.068, 0.068]);
    for (const s of [-1, 1]) {
      const ear = cone(head, m, [s * 0.046, 0.068, -0.005], 0.031, 0.062, 4);
      ear.rotation.set(0, Math.PI / 4, -s * 0.2);
      const inner = cone(head, nose(), [s * 0.046, 0.064, 0.009], 0.018, 0.04, 4);
      inner.rotation.set(0, Math.PI / 4, -s * 0.2);
      ball(head, fur(color2), [s * 0.018, -0.024, 0.056], [0.024, 0.019, 0.02], 14);
      ball(head, mat('#a9c26a', 0.2), [s * 0.031, 0.012, 0.058], [0.015, 0.016, 0.009], 14);
      ball(head, eye(), [s * 0.031, 0.012, 0.0655], [0.005, 0.012, 0.004], 10);
      for (const k of [-1, 1]) rod(head, [s * 0.03, -0.022, 0.068], [s * 0.098, -0.02 + k * 0.012, 0.055], 0.0008, mat('#f5f4ef'));
    }
    ball(head, nose(), [0, -0.012, 0.074], [0.008, 0.006, 0.005], 10);
    return head;
  }

  function fish(g, m, [x, y, z], s, turn = 0) {
    const f = new THREE.Group();
    f.position.set(x, y, z);
    f.rotation.y = turn;
    f.scale.setScalar(s);
    g.add(f);
    ball(f, m, [0, 0, 0], [0.5, 0.27, 0.15], 18);
    const tail = cone(f, m, [-0.62, 0, 0], 0.27, 0.42, 4);
    tail.rotation.z = -Math.PI / 2;
    tail.scale.z = 0.2;
    const fin = cone(f, m, [-0.05, 0.27, 0], 0.2, 0.26, 4);
    fin.scale.z = 0.15;
    ball(f, mat('#ffffff', 0.4), [0.12, 0, 0], [0.05, 0.255, 0.146], 14);
    for (const k of [-1, 1]) ball(f, eye(), [0.34, 0.06, k * 0.095], [0.04, 0.045, 0.02], 10);
  }

  const MODELS = {
    // ---- Evcil hayvanlar ----
    cat(root, it) {
      const g = sized(root, it, 0.24, 0.42, 0.42);
      const m = fur(it.color);
      const pale = fur(it.color2);
      ball(g, m, [0, 0.105, -0.06], [0.1, 0.105, 0.115]);
      const chest = ball(g, m, [0, 0.175, 0.015], [0.073, 0.135, 0.078]);
      chest.rotation.x = -0.28;
      ball(g, pale, [0, 0.19, 0.062], [0.045, 0.085, 0.04]);
      for (const s of [-1, 1]) {
        ball(g, m, [s * 0.075, 0.062, -0.02], [0.042, 0.062, 0.078]);
        ball(g, pale, [s * 0.08, 0.018, 0.055], [0.027, 0.018, 0.042], 14);
        rod(g, [s * 0.035, 0.17, 0.065], [s * 0.036, 0.02, 0.09], 0.023, m);
        ball(g, pale, [s * 0.036, 0.018, 0.102], [0.026, 0.018, 0.034], 14);
      }
      catHead(g, it.color, it.color2, [0, 0.318, 0.055]);
      tube(g, m, [[0, 0.04, -0.15], [0.07, 0.022, -0.185], [0.115, 0.022, -0.1], [0.118, 0.022, 0.02], [0.1, 0.024, 0.09]], 0.018);
    },

    sleepyCat(root, it) {
      const g = sized(root, it, 0.42, 0.17, 0.36);
      const m = fur(it.color);
      ball(g, m, [0, 0.07, -0.02], [0.185, 0.078, 0.15], 32);
      ball(g, m, [-0.085, 0.085, -0.05], [0.095, 0.08, 0.1]);
      const head = new THREE.Group();
      head.position.set(0.1, 0.07, 0.085);
      head.rotation.set(0.1, -0.5, 0.12);
      g.add(head);
      ball(head, m, [0, 0, 0], [0.072, 0.058, 0.062]);
      for (const s of [-1, 1]) {
        const ear = cone(head, m, [s * 0.042, 0.055, -0.005], 0.027, 0.048, 4);
        ear.rotation.set(0, Math.PI / 4, -s * 0.25);
        ball(head, fur(it.color2), [s * 0.016, -0.02, 0.052], [0.021, 0.016, 0.017], 14);
        const lid = rod(head, [s * 0.018, 0.004, 0.0595], [s * 0.042, 0.007, 0.05], 0.0022, eye());
        lid.castShadow = false;
      }
      ball(head, nose(), [0, -0.01, 0.067], [0.007, 0.005, 0.005], 10);
      tube(g, m, [[-0.17, 0.045, -0.03], [-0.18, 0.03, 0.06], [-0.1, 0.028, 0.135], [0, 0.026, 0.15], [0.05, 0.026, 0.14]], 0.021);
      ball(g, fur(it.color2), [0.16, 0.018, 0.12], [0.032, 0.018, 0.024], 14);
    },

    dog(root, it) {
      const g = sized(root, it, 0.3, 0.68, 0.85);
      const m = fur(it.color);
      const pale = fur(it.color2);
      const dark = fur(shade(it.color, 0.72));
      ball(g, m, [0, 0.36, -0.1], [0.115, 0.115, 0.215]);
      ball(g, m, [0, 0.365, 0.075], [0.125, 0.14, 0.14]);
      ball(g, pale, [0, 0.34, 0.15], [0.08, 0.11, 0.08]);
      for (const s of [-1, 1]) {
        ball(g, m, [s * 0.075, 0.3, -0.22], [0.055, 0.105, 0.085]);
        rod(g, [s * 0.08, 0.25, -0.22], [s * 0.08, 0.13, -0.27], 0.032, m);
        rod(g, [s * 0.08, 0.14, -0.27], [s * 0.08, 0.03, -0.245], 0.026, pale);
        ball(g, pale, [s * 0.08, 0.024, -0.225], [0.035, 0.024, 0.05], 14);
        rod(g, [s * 0.075, 0.33, 0.1], [s * 0.075, 0.15, 0.1], 0.036, m);
        rod(g, [s * 0.075, 0.16, 0.1], [s * 0.075, 0.03, 0.1], 0.028, pale);
        ball(g, pale, [s * 0.075, 0.024, 0.12], [0.036, 0.024, 0.052], 14);
      }
      rod(g, [0, 0.4, 0.12], [0, 0.53, 0.21], 0.072, m);
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.076, 0.012, 10, 32), mat('#ff5a36', 0.6));
      collar.position.set(0, 0.468, 0.166);
      collar.rotation.x = Math.PI / 2 - 0.6 + Math.PI;
      g.add(collar);
      ball(g, m, [0, 0.572, 0.235], [0.09, 0.088, 0.1]);
      const snout = ball(g, pale, [0, 0.543, 0.33], [0.048, 0.043, 0.082]);
      snout.rotation.x = 0.1;
      ball(g, eye(), [0, 0.56, 0.402], [0.021, 0.016, 0.014], 14);
      for (const s of [-1, 1]) {
        ball(g, eye(), [s * 0.04, 0.595, 0.317], [0.012, 0.014, 0.009], 12);
        const ear = ball(g, dark, [s * 0.092, 0.565, 0.21], [0.022, 0.078, 0.045]);
        ear.rotation.z = s * 0.22;
      }
      tube(g, m, [[0, 0.4, -0.29], [0, 0.47, -0.36], [0, 0.56, -0.39], [0, 0.63, -0.36]], 0.024);
    },

    aquarium(g, { w, d, h, color, color2 }) {
      const base = h * 0.08;
      const t = 0.008;
      box(g, w, base, d, mat(color2, 0.6), 0, 0, 0, 0.006);
      box(g, w, h * 0.06, d, mat(color2, 0.6), 0, h * 0.94, 0, 0.006);
      box(g, w - t * 3, h * 0.07, d - t * 3, mat('#d8c39a', 1), 0, base, 0);
      const leaf = mat('#4d8a57', 0.8);
      for (let i = 0; i < 9; i++) {
        const x = (((i * 0.381) % 1) - 0.5) * w * 0.86;
        const z = -d * (0.12 + ((i * 0.617) % 1) * 0.22);
        const top = h * (0.35 + ((i * 0.27) % 1) * 0.38);
        tube(g, leaf, [[x, base, z], [x + 0.012, (base + top) / 2, z], [x - 0.008, top, z]], Math.min(0.006, w * 0.01));
      }
      ball(g, mat('#8b9296', 0.95), [w * 0.27, base + h * 0.08, d * 0.05], [w * 0.09, h * 0.1, d * 0.17], 10);
      const s = Math.min(w * 0.17, h * 0.25, d * 0.42);
      fish(g, mat(color, 0.45), [-w * 0.2, h * 0.58, d * 0.12], s, 0.2);
      fish(g, mat(color, 0.45), [w * 0.12, h * 0.4, d * 0.18], s * 0.85, Math.PI - 0.25);
      fish(g, mat(shade(color, 1.35), 0.45), [w * 0.24, h * 0.7, -d * 0.02], s * 0.7, -0.15);
      clear(box(g, w - t * 2, h * 0.78, d - t * 2, glass('#8fd0e0', 0.22), 0, base, 0));
      clear(box(g, w, h * 0.88, d, glass('#e6f5f7', 0.13), 0, base, 0));
    },

    fishBowl(root, it) {
      const g = sized(root, it, 0.27, 0.26, 0.27);
      cyl(g, 0.09, 0.075, 0.035, mat(it.color2, 0.95), 0, 0.008);
      tube(g, mat('#4d8a57', 0.8), [[0.04, 0.04, -0.03], [0.05, 0.09, -0.035], [0.036, 0.15, -0.03]], 0.005);
      fish(g, mat(it.color, 0.45), [-0.005, 0.115, 0.025], 0.085, 0.25);
      const bowl = (r, m, cut) => {
        const s = new THREE.Mesh(new THREE.SphereGeometry(r, 36, 24, 0, Math.PI * 2, cut, Math.PI - cut - 0.42), m);
        s.position.y = 0.123;
        g.add(clear(s));
      };
      bowl(0.127, glass('#8fd0e0', 0.25), 1.05);
      const outer = glass('#e6f5f7', 0.25);
      outer.side = THREE.DoubleSide;
      bowl(0.135, outer, 0.62);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.0785, 0.004, 8, 40), glass('#ffffff', 0.6));
      rim.position.y = 0.233;
      rim.rotation.x = Math.PI / 2;
      g.add(clear(rim));
    },

    petBed(g, { w, d, h, color, color2 }) {
      const t = Math.min(h * 0.5, w * 0.16);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.5 - t / w, t / w, 16, 48), fur(color));
      ring.rotation.x = Math.PI / 2;
      ring.scale.set(w, d, w * (h / 2 / t));
      ring.position.y = h / 2;
      g.add(ring);
      cyl(g, 0.42, 0.42, h * 0.4, fur(color2), 0, h * 0.1, 0, 40).scale.set(w, 1, d);
    },

    petBowls(g, { w, d, h, color }) {
      const r = Math.min(w * 0.23, d * 0.48);
      box(g, w, h * 0.12, d, mat(shade(color, 0.85), 0.8), 0, 0, 0, 0.004);
      for (const [s, fill] of [[-1, '#7a5234'], [1, '#8fd0e0']]) {
        cyl(g, r * 0.86, r, h * 0.88, mat(color, 0.4), s * w * 0.24, h * 0.12, 0, 36);
        cyl(g, r * 0.74, r * 0.74, 0.002, mat(fill, s < 0 ? 1 : 0.1), s * w * 0.24, h, 0, 36);
      }
    },

    catTree(g, { w, d, h, color, color2 }) {
      const m = fur(color);
      const post = mat(color2, 1);
      const t = 0.045;
      box(g, w, t, d, m, 0, 0, 0, 0.015);
      box(g, w * 0.6, t, d * 0.7, m, -w * 0.2, h * 0.52, 0, 0.015);
      box(g, w * 0.7, t, d * 0.75, m, w * 0.12, h - t, 0, 0.015);
      cyl(g, 0.045, 0.045, h * 0.52 - t, post, -w * 0.22, t, 0);
      cyl(g, 0.045, 0.045, h - t * 2, post, w * 0.25, t, 0);
      box(g, w * 0.42, h * 0.24, d * 0.6, m, w * 0.22, t, 0, 0.02);
      const hole = cyl(g, h * 0.075, h * 0.075, 0.01, mat('#2b2622', 1), w * 0.22, 0, 0);
      hole.rotation.x = Math.PI / 2;
      hole.position.set(w * 0.22, t + h * 0.11, d * 0.3);
      rod(g, [-w * 0.1, h - t, d * 0.25], [-w * 0.1, h * 0.8, d * 0.25], 0.002, BLACK());
      ball(g, mat('#ff5a36', 0.9), [-w * 0.1, h * 0.79, d * 0.25], [0.025, 0.025, 0.025], 14);
    },

    // ---- Poster ve tablolar ----
    artwork(g, it, def) {
      const { w, h, d, color, frame } = it;
      const side = Math.min(w, h);
      const bars = (outer, t, depth, m, z) => {
        const [bw, bh] = [w - outer * 2, h - outer * 2];
        for (const s of [-1, 1]) {
          box(g, bw, t, depth, m, 0, s < 0 ? outer : h - outer - t, z, 0.003);
          box(g, t, bh - t * 2, depth, m, s * (bw / 2 - t / 2), outer + t, z, 0.003);
        }
        return outer + t;
      };
      let inset = 0;
      if (frame === 'ince' || frame === 'paspartu') inset = bars(0, Math.min(0.022, side * 0.07), d, mat(color, 0.55), 0);
      if (frame === 'klasik') {
        const metal = mat(color, 0.42, 0.35);
        inset = bars(0, Math.min(0.045, side * 0.1), d, metal, 0);
        inset = bars(inset, Math.min(0.018, side * 0.04), d * 0.55, mat(shade(color, 0.7), 0.5, 0.35), -d * 0.2);
        inset = bars(inset, Math.min(0.012, side * 0.03), d * 0.75, metal, -d * 0.1);
      }
      const back = d * 0.4;
      box(g, w - inset * 1.9, h - inset * 1.9, back, mat('#f7f4ec', 0.9), 0, inset * 0.95, -d / 2 + back / 2);
      if (frame === 'paspartu') inset += side * 0.11;
      const [iw, ih] = [w - inset * 2, h - inset * 2];
      const art = it.image ?? ART[def.art] ?? SAMPLE;
      const geo = new THREE.PlaneGeometry(iw, ih);
      // Resim esnemez, çerçevenin oranına göre ortadan kırpılır.
      const k = iw / ih / (art.w / art.h);
      const uv = geo.attributes.uv;
      for (let i = 0; i < uv.count; i++)
        uv.setXY(i, 0.5 + (uv.getX(i) - 0.5) * Math.min(1, k), 0.5 + (uv.getY(i) - 0.5) * Math.min(1, 1 / k));
      const picture = new THREE.Mesh(geo, artMaterial(it, def.art));
      picture.position.set(0, h / 2, -d / 2 + back + 0.0015);
      g.add(picture);
    },

    // ---- Kapılar ----
    door(g, { w, h, d, color, color2 }, def) {
      const f = Math.min(0.07, w * 0.12);
      const trim = mat(color2, 0.5);
      for (const s of [-1, 1]) box(g, f, h, d, trim, s * (w / 2 - f / 2), 0, 0, 0.004);
      box(g, w - f * 2, f, d, trim, 0, h - f, 0, 0.004);
      const n = def.leaves ?? 1;
      const lw = (w - f * 2) / n;
      const lh = h - f - 0.006;
      const m = mat(color, 0.6);
      const groove = mat(shade(color, 0.88), 0.6);
      for (let i = 0; i < n; i++) {
        const x = -w / 2 + f + lw * (i + 0.5);
        const face = d * 0.1;
        box(g, lw - 0.006, lh, d * 0.6, m, x, 0.006, -d * 0.2, 0.003);
        const pw = lw * 0.68;
        if (def.glass) {
          box(g, pw, lh * 0.56, 0.006, mat('#bcd3d8', 0.08, 0.1), x, lh * 0.38, face);
          for (const k of [-1, 0, 1]) box(g, k ? pw : 0.018, k ? 0.018 : lh * 0.56, 0.012, m, x, k ? lh * (0.66 + k * 0.09) : lh * 0.38, face);
          box(g, pw, lh * 0.22, 0.008, groove, x, lh * 0.09, face, 0.003);
        } else for (const [y, k] of [[0.1, 0.34], [0.52, 0.4]]) {
          box(g, pw, lh * k, 0.008, groove, x, lh * y, face, 0.003);
          box(g, pw - 0.09, lh * k - 0.09, 0.012, m, x, lh * y + 0.045, face, 0.004);
        }
        const side = n > 1 && i === 0 ? 1 : n > 1 ? -1 : 1;
        const hx = x + side * (lw / 2 - 0.055);
        const hy = Math.min(1.02, h * 0.5);
        box(g, 0.035, 0.16, 0.008, METAL(), hx, hy - 0.09, face, 0.003);
        box(g, 0.11, 0.018, 0.02, METAL(), hx - side * 0.04, hy, face + 0.02, 0.006);
      }
    },

    doorBarn(g, { w, h, d, color, color2 }) {
      const rail = mat(color2, 0.45, 0.4);
      const m = mat(color);
      const lh = h - 0.12;
      const lw = w * 0.92;
      rod(g, [-w / 2, h - 0.04, 0], [w / 2, h - 0.04, 0], 0.014, rail);
      const n = Math.max(3, Math.round(lw / 0.16));
      for (let i = 0; i < n; i++) box(g, lw / n - 0.004, lh, d * 0.35, mat(shade(color, i % 2 ? 0.94 : 1)), -lw / 2 + (lw / n) * (i + 0.5), 0.01, -d * 0.15, 0.003);
      const bw = 0.1;
      for (const y of [0.01, lh / 2 - bw / 2, lh - bw + 0.01]) box(g, lw, bw, d * 0.25, m, 0, y, d * 0.12, 0.004);
      for (const s of [-1, 1]) {
        box(g, bw, lh, d * 0.25, m, s * (lw / 2 - bw / 2), 0.01, d * 0.13, 0.004);
        box(g, 0.035, 0.18, 0.012, rail, s * lw * 0.32, h - 0.2, d * 0.3);
        wheel(g, 0.04, 0.02, rail, s * lw * 0.32, h - 0.03, 0).rotation.set(Math.PI / 2, 0, 0);
        const from = s < 0 ? 0.01 + bw : lh / 2 + bw / 2;
        const run = [lw - bw * 2, lh / 2 - bw * 1.4];
        const brace = box(g, Math.hypot(...run), bw * 0.8, d * 0.2, m, 0, 0, d * 0.1, 0.004);
        brace.position.y = from + run[1] / 2;
        brace.rotation.z = Math.atan2(run[1], run[0]) * s;
      }
      box(g, 0.025, 0.3, 0.03, rail, lw * 0.4, Math.min(0.9, h * 0.42), d * 0.36, 0.008);
    },

    // ---- Halılar ----
    shaggyRug(g, { w, d, h, color }, def) {
      const base = h * 0.35;
      const m = fur(shade(color, 0.72));
      if (def.round) cyl(g, 0.49, 0.49, base, m, 0, 0, 0, 64).scale.set(w, 1, d);
      else box(g, w - 0.03, base, d - 0.03, m, 0, 0, 0, 0.02);
      // Her tutam ince bir koni, tek çizimde binlercesi.
      const n = Math.min(15000, Math.max(300, Math.round(w * d * 2700)));
      const thick = Math.sqrt((w * d) / n) * 0.62;
      const tuft = new THREE.ConeGeometry(thick, 1, 4, 1, true);
      tuft.translate(0, 0.5, 0);
      const tufts = new THREE.InstancedMesh(tuft, own({ color: '#ffffff', roughness: 1, side: THREE.DoubleSide }), n);
      const dummy = new THREE.Object3D();
      const tone = new THREE.Color();
      const main = new THREE.Color(color);
      let seed = 7;
      const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < n; i++) {
        let [x, z] = [rnd() - 0.5, rnd() - 0.5];
        if (def.round) {
          const r = Math.sqrt(rnd()) * 0.49;
          const a = rnd() * Math.PI * 2;
          [x, z] = [Math.cos(a) * r, Math.sin(a) * r];
        }
        dummy.position.set(x * (w - 0.03), base * 0.6, z * (d - 0.03));
        dummy.rotation.set((rnd() - 0.5) * 1.5, rnd() * 6.3, (rnd() - 0.5) * 1.5);
        dummy.scale.set(1, (h - base * 0.6) * (0.75 + rnd() * 0.4), 1);
        dummy.updateMatrix();
        tufts.setMatrixAt(i, dummy.matrix);
        tufts.setColorAt(i, tone.copy(main).multiplyScalar(0.86 + rnd() * 0.24));
      }
      g.add(tufts);
    },

    bigRug(g, { w, d, h, color, color2 }) {
      box(g, w, h * 0.8, d, mat(color, 1));
      const y = h * 0.8;
      const pale = mat(color2, 1);
      const dark = mat(shade(color, 0.6), 1);
      const ring = (e, t, m) => {
        for (const s of [-1, 1]) {
          box(g, w - e * 2, 0.002, t, m, 0, y, s * (d / 2 - e - t / 2));
          box(g, t, 0.002, d - e * 2 - t * 2, m, s * (w / 2 - e - t / 2), y, 0);
        }
      };
      ring(0.05, 0.02, pale);
      ring(0.1, 0.12, dark);
      ring(0.25, 0.02, pale);
      const diamond = (x, z, r, m, lift) => {
        const c = cyl(g, r, r, 0.002, m, x, y + lift, z, 4);
        return c;
      };
      for (const [len, across, flip] of [[w - 0.32, d, false], [d - 0.32, w, true]]) {
        const n = Math.max(1, Math.round(len / 0.16));
        for (let i = 0; i <= n; i++)
          for (const s of [-1, 1]) {
            const a = -len / 2 + (len / n) * i;
            const b = s * (across / 2 - 0.16);
            diamond(flip ? b : a, flip ? a : b, 0.035, pale, 0.001);
          }
      }
      const [iw, id] = [w - 0.7, d - 0.7];
      if (iw < 0.3 || id < 0.3) return;
      const cols = Math.max(1, Math.round(iw / 0.55));
      const rows = Math.max(1, Math.round(id / 0.55));
      const r = Math.min(iw / cols, id / rows) / 2;
      for (let i = 0; i < cols; i++)
        for (let j = 0; j < rows; j++) {
          const x = -iw / 2 + (iw / cols) * (i + 0.5);
          const z = -id / 2 + (id / rows) * (j + 0.5);
          diamond(x, z, r * 0.98, pale, 0);
          diamond(x, z, r * 0.8, dark, 0.001);
          diamond(x, z, r * 0.42, pale, 0.002);
          diamond(x, z, r * 0.2, mat(color, 1), 0.003);
        }
    },

    // ---- Elektronik ----
    keyboard(g, { w, d, h, color, color2 }) {
      const body = h * 0.55;
      const tilt = new THREE.Group();
      tilt.rotation.x = 0.06;
      g.add(tilt);
      box(tilt, w, body, d, mat(color, 0.55), 0, h * 0.1, 0, 0.006);
      const rows = [14, 14, 13, 12, 0];
      const kd = (d - 0.012) / 5;
      const kh = h * 0.28;
      const key = mat(color2, 0.7);
      const accent = mat(shade(color2, 0.75), 0.7);
      const cap = (x, z, kw, m) => box(tilt, kw - w * 0.007, kh, kd - w * 0.007, m, x, h * 0.1 + body, z, 0.0025);
      const span = w - 0.014;
      rows.forEach((n, r) => {
        const z = -d / 2 + 0.006 + kd * (r + 0.5);
        const widths = n ? [1 + r * 0.25, ...Array(n - 2).fill(1), 1 + (r % 3) * 0.4] : [1.2, 1.2, 1.2, 6, 1.2, 1.2, 1, 1];
        const unit = span / widths.reduce((a, b) => a + b);
        let x = -span / 2;
        widths.forEach((k, i) => {
          cap(x + (k * unit) / 2, z, k * unit, (i === 0 || i === widths.length - 1) ? accent : key);
          x += k * unit;
        });
      });
    },

    mouse(root, it) {
      const g = sized(root, it, 0.065, 0.038, 0.11);
      const m = mat(it.color, 0.4);
      const shell = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), m);
      shell.scale.set(0.0325, 0.034, 0.055);
      shell.position.y = 0.004;
      g.add(shell);
      cyl(g, 1, 0.97, 0.004, m, 0, 0, 0, 32).scale.set(0.0325, 1, 0.055);
      const seam = rod(g, [0, 0.0375, -0.005], [0, 0.0145, -0.052], 0.0007, BLACK());
      seam.castShadow = false;
      const w = wheel(g, 0.0075, 0.006, mat(it.color2, 0.6), 0, 0.0305, -0.027);
      w.castShadow = false;
    },

    deskSet(g, { w, d, h, color, color2 }) {
      const kw = w * 0.76;
      const k = new THREE.Group();
      const m = new THREE.Group();
      MODELS.keyboard(k, { w: kw, d, h: h * 0.86, color, color2: shade(color, 1.12) });
      MODELS.mouse(m, { w: w * 0.125, d: d * 0.78, h, color: color2, color2: shade(color2, 0.55) });
      k.position.x = -w / 2 + kw / 2;
      m.position.x = w / 2 - w * 0.0625;
      g.add(k, m);
    },

    pcTower(g, { w, d, h, color, color2 }) {
      const m = mat(color, 0.5);
      box(g, w, h - 0.015, d, m, 0, 0.015, 0, 0.008);
      for (const z of [-1, 1]) box(g, w * 0.8, 0.015, 0.04, BLACK(), 0, 0, z * d * 0.36);
      const glow = own({ color: color2, emissive: color2, emissiveIntensity: 0.9, roughness: 0.5 });
      const r = Math.min(w * 0.36, h * 0.13);
      for (let i = 0; i < 3; i++) {
        const y = h * (0.22 + i * 0.29);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.09, 10, 36), glow);
        ring.position.set(0, y, d / 2 + 0.002);
        g.add(ring);
        const hub = cyl(g, r * 0.9, r * 0.9, 0.004, BLACK(), 0, 0, 0, 30);
        hub.rotation.x = Math.PI / 2;
        hub.position.set(0, y, d / 2);
        for (let k = 0; k < 5; k++) {
          const blade = box(g, r * 0.28, r * 0.8, 0.002, mat(shade(color, 1.8), 0.5), 0, 0, 0);
          const a = (k / 5) * Math.PI * 2;
          blade.position.set(Math.sin(a) * r * 0.45, y + Math.cos(a) * r * 0.45, d / 2 + 0.004);
          blade.rotation.z = -a + 0.5;
        }
      }
    },

    // ---- Mutfak ----
    fridge(g, { w, d, h, color, color2 }) {
      const m = mat(color, 0.35, 0.25);
      box(g, w, h - 0.03, d - 0.04, mat(shade(color, 0.85), 0.5), 0, 0.03, -0.02, 0.01);
      box(g, w - 0.06, 0.03, d - 0.1, BLACK(), 0, 0, -0.02);
      const low = h * 0.34;
      for (const [y, k] of [[0.035, low - 0.04], [low, h - low - 0.003]]) box(g, w, k, 0.04, m, 0, y, d / 2 - 0.02, 0.012);
      for (const [y, k] of [[low - 0.24, 0.18], [low + 0.06, Math.min(0.45, h * 0.25)]]) box(g, 0.018, k, 0.025, mat(color2, 0.35, 0.5), -w / 2 + 0.06, y, d / 2 + 0.008, 0.006);
    },

    counter(g, { w, d, h, color, color2 }) {
      const n = Math.max(1, Math.round(w / 0.5));
      const dw = w / n;
      box(g, w, h - 0.13, d - 0.05, mat(shade(color, 0.9), 0.6), 0, 0.1, -0.02);
      box(g, w - 0.02, 0.1, d - 0.12, BLACK(), 0, 0, -0.03);
      for (let i = 0; i < n; i++) {
        const x = -w / 2 + dw * (i + 0.5);
        const split = i % 2 ? 0.16 : 0;
        box(g, dw - 0.008, h - 0.15 - split, 0.02, mat(color, 0.6), x, 0.11, d / 2 - 0.035, 0.004);
        if (split) box(g, dw - 0.008, split - 0.008, 0.02, mat(color, 0.6), x, h - 0.04 - split + 0.008, d / 2 - 0.035, 0.004);
        box(g, Math.min(0.14, dw * 0.4), 0.012, 0.02, METAL(), x, h - 0.1 - split / 8, d / 2 - 0.018, 0.004);
      }
      box(g, w, 0.035, d, mat(color2, 0.35), 0, h - 0.035, 0, 0.006);
      if (w < 0.9) return;
      const sx = w / 2 - 0.36;
      box(g, 0.46, 0.003, d * 0.62, METAL(), sx, h - 0.001, 0.02);
      box(g, 0.4, 0.001, d * 0.5, mat('#5d6467', 0.4, 0.6), sx, h + 0.0025, 0.02);
      tube(g, METAL(), [[sx, h, -d * 0.34], [sx, h + 0.22, -d * 0.34], [sx, h + 0.27, -d * 0.24], [sx, h + 0.2, -d * 0.13]], 0.011);
    },

    stove(g, { w, d, h, color, color2 }) {
      box(g, w, h - 0.02, d - 0.03, mat(color, 0.45), 0, 0, -0.015, 0.006);
      box(g, w, 0.02, d, mat('#1b1e20', 0.12), 0, h - 0.02, 0, 0.004);
      for (const x of [-1, 1]) for (const z of [-1, 1]) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(w * (x * z > 0 ? 0.15 : 0.12), 0.0025, 6, 36), mat('#8b9296', 0.5));
        ring.rotation.x = Math.PI / 2;
        ring.position.set(x * w * 0.23, h + 0.001, z * d * 0.22);
        g.add(ring);
      }
      box(g, w - 0.04, h * 0.5, 0.02, mat('#1b1e20', 0.12), 0, h * 0.24, d / 2 - 0.025, 0.006);
      rod(g, [-w * 0.38, h * 0.78, d / 2 + 0.01], [w * 0.38, h * 0.78, d / 2 + 0.01], 0.01, mat(color2, 0.35, 0.5));
      for (let i = 0; i < 5; i++) {
        const k = cyl(g, 0.017, 0.017, 0.022, mat(color2, 0.4, 0.4), 0, 0, 0, 20);
        k.rotation.x = Math.PI / 2;
        k.position.set((i - 2) * w * 0.17, h * 0.89, d / 2 - 0.022);
      }
    },

    washer(g, { w, d, h, color, color2 }) {
      box(g, w, h, d - 0.02, mat(color, 0.4), 0, 0, -0.01, 0.012);
      const r = Math.min(w, h) * 0.3;
      for (const [radius, z, m] of [[r, 0, mat(color2, 0.4, 0.2)], [r * 0.78, 0.006, mat('#22323a', 0.08)]]) {
        const c = cyl(g, radius, radius, 0.03, m, 0, 0, 0, 48);
        c.rotation.x = Math.PI / 2;
        c.position.set(0, h * 0.42, d / 2 - 0.015 + z);
      }
      box(g, w * 0.3, h * 0.07, 0.006, mat(shade(color, 0.9), 0.5), -w * 0.28, h * 0.85, d / 2 - 0.02, 0.002);
      box(g, w * 0.16, h * 0.05, 0.006, mat('#22323a', 0.1), w * 0.32, h * 0.86, d / 2 - 0.02, 0.002);
      const knob = cyl(g, 0.026, 0.026, 0.025, METAL(), 0, 0, 0, 28);
      knob.rotation.x = Math.PI / 2;
      knob.position.set(w * 0.06, h * 0.885, d / 2 - 0.01);
    },

    wallCabinet(g, { w, d, h, color, color2 }) {
      box(g, w, h, d - 0.022, mat(shade(color, 0.9), 0.6), 0, 0, -0.011, 0.004);
      const n = Math.max(1, Math.round(w / 0.42));
      const dw = w / n;
      for (let i = 0; i < n; i++) {
        const x = -w / 2 + dw * (i + 0.5);
        box(g, dw - 0.008, h - 0.008, 0.02, mat(color, 0.6), x, 0.004, d / 2 - 0.012, 0.004);
        box(g, 0.012, Math.min(0.14, h * 0.3), 0.015, mat(color2, 0.5), x + (i % 2 ? -1 : 1) * (dw / 2 - 0.04), 0.05, d / 2 - 0.002, 0.004);
      }
    },

    microwave(g, { w, d, h, color }) {
      box(g, w, h - 0.01, d - 0.01, mat(color, 0.45), 0, 0.01, -0.005, 0.008);
      box(g, w * 0.66, h * 0.74, 0.008, mat('#16191b', 0.1), -w * 0.13, h * 0.13, d / 2 - 0.008, 0.004);
      box(g, 0.012, h * 0.68, 0.022, METAL(), w * 0.23, h * 0.16, d / 2 + 0.004, 0.004);
      box(g, w * 0.17, h * 0.14, 0.006, mat('#9fd0c4', 0.3), w * 0.37, h * 0.7, d / 2 - 0.007, 0.002);
      for (let i = 0; i < 6; i++) box(g, w * 0.06, h * 0.08, 0.006, mat(shade(color, 1.7), 0.6), w * (0.33 + (i % 2) * 0.08), h * (0.18 + Math.floor(i / 2) * 0.14), d / 2 - 0.007, 0.002);
    },

    // ---- Mobilya ----
    crib(g, { w, d, h, color, color2 }) {
      const m = mat(color2);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(g, 0.045, h, 0.045, m, sx * (w / 2 - 0.0225), 0, sz * (d / 2 - 0.0225), 0.008);
      for (const y of [h * 0.3, h * 0.9]) {
        for (const s of [-1, 1]) {
          box(g, 0.03, 0.05, d - 0.09, m, s * (w / 2 - 0.0225), y, 0, 0.006);
          box(g, w - 0.09, 0.05, 0.03, m, 0, y, s * (d / 2 - 0.0225), 0.006);
        }
      }
      const slats = (len, put) => {
        const n = Math.max(2, Math.round(len / 0.09));
        for (let i = 1; i < n; i++) put(-len / 2 + (len / n) * i);
      };
      for (const s of [-1, 1]) {
        slats(d - 0.09, (z) => cyl(g, 0.009, 0.009, h * 0.6, m, s * (w / 2 - 0.0225), h * 0.32, z, 8));
        slats(w - 0.09, (x) => cyl(g, 0.009, 0.009, h * 0.6, m, x, h * 0.32, s * (d / 2 - 0.0225), 8));
      }
      box(g, w - 0.07, h * 0.1, d - 0.07, mat('#f5f4ef', 0.95), 0, h * 0.34, 0, 0.03);
      box(g, w - 0.08, h * 0.07, d * 0.55, mat(color, 0.95), 0, h * 0.42, d * 0.17, 0.025);
      box(g, w * 0.6, h * 0.07, 0.2, mat('#ffffff', 0.95), 0, h * 0.43, -d / 2 + 0.17, 0.03);
    },

    ottoman(g, { w, d, h, color, color2 }) {
      const foot = Math.min(0.1, h * 0.25);
      legs(g, w, d, foot, 0.04, mat(color2), 0.04);
      box(g, w, h - foot, d, mat(color, 0.95), 0, foot, 0, 0.04);
      box(g, w + 0.004, 0.006, d + 0.004, mat(shade(color, 0.75), 0.95), 0, h * 0.72, 0);
    },

    cubeShelf(g, { w, d, h, color, color2 }) {
      const t = 0.028;
      const m = mat(color, 0.6);
      const cols = Math.max(1, Math.round((w - t) / 0.36));
      const rows = Math.max(1, Math.round((h - t) / 0.36));
      const [cw, rh] = [(w - t) / cols, (h - t) / rows];
      box(g, w - t, h - t, 0.01, mat(shade(color, 0.85), 0.7), 0, t / 2, -d / 2 + 0.006);
      for (let i = 0; i <= cols; i++) box(g, t, h, d, m, -w / 2 + t / 2 + cw * i);
      for (let j = 0; j <= rows; j++) box(g, w, t, d - 0.002, m, 0, rh * j, 0);
      for (let i = 0; i < cols; i++)
        for (let j = 0; j < rows; j++) {
          const x = -w / 2 + t / 2 + cw * (i + 0.5);
          const y = rh * j + t;
          if ((i + j * 2) % 3 === 0) {
            box(g, cw - t - 0.02, rh - t - 0.03, d - 0.05, mat(color2, 0.95), x, y, 0.01, 0.01);
            box(g, 0.08, 0.02, 0.006, mat(shade(color2, 0.6), 0.9), x, y + rh * 0.55, d / 2 - 0.013, 0.003);
          } else if ((i + j * 2) % 3 === 1)
            for (let k = 0; k < 5; k++) box(g, 0.032, (rh - t) * (0.6 + ((k * 0.37) % 0.3)), d * 0.6, mat(['#b8695a', '#e8dcc3', '#5f7d8c', '#30363a', '#d3933f'][k], 0.85), x - cw * 0.35 + k * 0.035, y, -0.02);
        }
    },

    ladderShelf(g, { w, d, h, color, color2 }) {
      const f = mat(color2, 0.5, 0.3);
      for (const s of [-1, 1]) {
        rod(g, [s * (w / 2 - 0.015), 0, d / 2 - 0.02], [s * (w / 2 - 0.015), h, -d / 2 + 0.02], 0.013, f);
        rod(g, [s * (w / 2 - 0.015), 0, -d / 2 + 0.02], [s * (w / 2 - 0.015), h, -d / 2 + 0.02], 0.013, f);
      }
      const n = Math.max(2, Math.round(h / 0.4));
      for (let i = 0; i < n; i++) {
        const k = (i + 0.35) / n;
        const depth = Math.max(0.1, (d - 0.04) * (1 - k) + 0.05);
        const y = h * k;
        box(g, w - 0.03, 0.022, depth, mat(color), 0, y, -d / 2 + 0.01 + depth / 2, 0.004);
        if (i % 2) {
          cyl(g, 0.045, 0.035, 0.08, mat('#e8e4da', 0.8), w * 0.22, y + 0.022, -d / 2 + depth / 2);
          ball(g, mat('#5c8f57', 0.9), [w * 0.22, y + 0.15, -d / 2 + depth / 2], [0.06, 0.06, 0.06], 12);
        } else for (let b = 0; b < 4; b++) box(g, 0.03, 0.17 + ((b * 0.7) % 0.05), Math.min(0.13, depth - 0.02), mat(['#5f7d8c', '#e8dcc3', '#b8695a', '#8fa69a'][b], 0.85), -w * 0.34 + b * 0.034, y + 0.022, -d / 2 + depth / 2);
      }
    },

    shoeRack(g, { w, d, h, color, color2 }) {
      legs(g, w, d, h - 0.02, 0.025, mat(color2, 0.5, 0.3), 0);
      const n = Math.max(2, Math.round(h / 0.22));
      for (let i = 0; i < n; i++) {
        const y = i === n - 1 ? h - 0.02 : 0.08 + ((h - 0.1) / (n - 1)) * i;
        box(g, w, 0.02, d, mat(color), 0, y, 0, 0.004);
        if (i === n - 1) break;
        const pairs = Math.max(1, Math.floor(w / 0.26));
        for (let p = 0; p < pairs; p++)
          for (const s of [-1, 1]) {
            const x = -w / 2 + (w / pairs) * (p + 0.5) + s * 0.045;
            const m = mat(['#f2f1ec', '#b8695a', '#30363a', '#5f7d8c'][(p + i * 2) % 4], 0.8);
            box(g, 0.075, 0.035, d * 0.8, m, x, y + 0.02, 0, 0.015);
            box(g, 0.07, 0.075, d * 0.38, m, x, y + 0.03, -d * 0.2, 0.02);
          }
      }
    },

    coatRack(g, { w, d, h, color }) {
      const m = mat(color);
      cyl(g, 0.02, 0.025, h - 0.02, m);
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + 0.4;
        const [x, z] = [Math.cos(a) * w * 0.48, Math.sin(a) * d * 0.48];
        rod(g, [0, 0.13, 0], [x, 0.015, z], 0.015, m);
        rod(g, [0, h * 0.9, 0], [x * 0.55, h * 0.97, z * 0.55], 0.011, m);
        ball(g, m, [x * 0.55, h * 0.97, z * 0.55], [0.017, 0.017, 0.017], 12);
      }
      ball(g, m, [0, h - 0.025, 0], [0.028, 0.025, 0.028], 16);
    },

    vanity(g, { w, d, h, color, color2 }) {
      const top = Math.min(0.75, h * 0.55);
      legs(g, w, d, top - 0.13, 0.035, mat(color2), 0.02);
      box(g, w, 0.13, d, mat(color, 0.6), 0, top - 0.13, 0, 0.008);
      for (const s of [-1, 1]) {
        box(g, w / 2 - 0.03, 0.1, 0.012, mat(shade(color, 0.95), 0.6), s * w * 0.245, top - 0.115, d / 2 + 0.002, 0.004);
        ball(g, METAL(), [s * w * 0.245, top - 0.065, d / 2 + 0.015], [0.011, 0.011, 0.011], 12);
      }
      const r = Math.min((h - top) / 2 - 0.01, w * 0.36);
      const cy = h - r;
      const disc = (radius, z, m) => {
        const c = cyl(g, radius, radius, 0.012, m, 0, 0, 0, 56);
        c.rotation.x = Math.PI / 2;
        c.position.set(0, cy, z);
      };
      disc(r, -d / 2 + 0.03, mat(color2));
      disc(r * 0.92, -d / 2 + 0.034, mat('#dfe9ea', 0.04, 1));
      rod(g, [0, top, -d / 2 + 0.03], [0, cy - r + 0.02, -d / 2 + 0.03], 0.012, mat(color2));
      for (let i = 0; i < 3; i++) cyl(g, 0.016, 0.02, 0.06 + i * 0.025, mat(['#e5a9b8', '#f3ead6', '#7a6aa8'][i], 0.3), w * 0.33 + i * 0.045 - 0.03, top, -d * 0.12 + (i % 2) * 0.05, 20);
    },

    cornerSofa(g, { w, d, h, color, color2 }) {
      const m = mat(color, 0.95);
      const soft = mat(shade(color, 1.1), 0.95);
      const foot = 0.1;
      const depth = Math.min(0.9, d * 0.62);
      const wing = Math.min(0.95, w * 0.42);
      const arm = 0.16;
      const back = 0.2;
      const zb = -d / 2;
      for (const [x, z] of [[-w / 2 + 0.08, zb + 0.08], [w / 2 - 0.08, zb + 0.08], [w / 2 - 0.08, zb + depth - 0.08], [-w / 2 + 0.08, d / 2 - 0.08], [-w / 2 + wing - 0.08, d / 2 - 0.08]])
        box(g, 0.045, foot, 0.045, mat(color2), x, 0, z);
      box(g, w, h * 0.27, depth, m, 0, foot, zb + depth / 2, 0.04);
      box(g, wing, h * 0.27, d, m, -w / 2 + wing / 2, foot, 0, 0.04);
      box(g, w, h - foot, back, m, 0, foot, zb + back / 2, 0.06);
      box(g, arm, h - foot, d * 0.98, m, -w / 2 + arm / 2, foot, -d * 0.01, 0.055);
      box(g, arm, h * 0.62, depth, m, w / 2 - arm / 2, foot, zb + depth / 2, 0.055);
      const y = foot + h * 0.25;
      box(g, wing - arm - 0.01, h * 0.19, d - back - 0.02, soft, -w / 2 + arm + (wing - arm) / 2, y, back / 2, 0.05);
      const inner = w - wing - arm;
      const n = Math.max(1, Math.round(inner / 0.75));
      for (let i = 0; i < n; i++) {
        const x = -w / 2 + wing + (inner / n) * (i + 0.5);
        box(g, inner / n - 0.01, h * 0.19, depth - back, soft, x, y, zb + back + (depth - back) / 2, 0.05);
        box(g, inner / n - 0.03, h * 0.42, 0.16, soft, x, foot + h * 0.42, zb + back + 0.06, 0.06).rotation.x = -0.14;
      }
      box(g, wing - arm - 0.03, h * 0.42, 0.16, soft, -w / 2 + arm + (wing - arm) / 2, foot + h * 0.42, zb + back + 0.06, 0.06).rotation.x = -0.14;
    },

    beanbag(root, it) {
      const g = sized(root, it, 0.8, 0.8, 0.85);
      const pts = [[0, 0], [0.3, 0], [0.385, 0.08], [0.4, 0.2], [0.37, 0.34], [0.28, 0.5], [0.17, 0.66], [0.09, 0.76], [0, 0.8]];
      const curve = new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, 0)));
      const geo = new THREE.LatheGeometry(curve.getPoints(36).map((p) => new THREE.Vector2(Math.max(0, p.x), Math.max(0, p.y))), 44);
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const [y, z] = [p.getY(i), p.getZ(i)];
        // Ön tarafı oturunca çöker, tepe arkaya yatar.
        const sit = Math.max(0, z + 0.12) * Math.max(0, y - 0.3) * 1.7;
        p.setY(i, y - sit);
        p.setZ(i, z - Math.max(0, y - 0.35) * 0.45);
      }
      geo.computeVertexNormals();
      g.add(new THREE.Mesh(geo, own({ color: it.color, roughness: 0.95, side: THREE.DoubleSide })));
    },

    gamingChair(g, { w, d, h, color, color2 }) {
      const m = mat(color, 0.6);
      const stripe = mat(color2, 0.6);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const [x, z] = [Math.sin(a) * w * 0.46, Math.cos(a) * d * 0.46];
        rod(g, [0, 0.11, 0], [x, 0.07, z], 0.019, BLACK());
        wheel(g, 0.032, 0.032, BLACK(), x, 0.032, z);
      }
      const seat = h * 0.35;
      cyl(g, 0.03, 0.03, seat - 0.09, METAL(), 0, 0.09);
      box(g, w * 0.76, 0.1, d * 0.76, m, 0, seat, d * 0.04, 0.04);
      for (const s of [-1, 1]) box(g, w * 0.12, 0.13, d * 0.72, stripe, s * w * 0.35, seat + 0.005, d * 0.04, 0.045);
      const back = new THREE.Group();
      back.position.set(0, seat + 0.06, -d * 0.3);
      back.rotation.x = -0.12;
      g.add(back);
      const bh = h - seat - 0.06;
      box(back, w * 0.62, bh, 0.09, m, 0, 0, 0, 0.04);
      for (const s of [-1, 1]) {
        box(back, w * 0.12, bh * 0.52, 0.13, stripe, s * w * 0.31, bh * 0.08, 0.02, 0.045);
        box(back, w * 0.1, bh * 0.22, 0.12, m, s * w * 0.29, bh * 0.66, 0.02, 0.04);
        box(back, 0.035, bh * 0.8, 0.006, stripe, s * w * 0.15, bh * 0.08, 0.047, 0.002);
        box(g, 0.035, 0.2, 0.04, BLACK(), s * w * 0.45, seat + 0.03, 0);
        box(g, 0.07, 0.03, d * 0.4, BLACK(), s * w * 0.45, seat + 0.23, 0.03, 0.012);
      }
      box(back, w * 0.36, bh * 0.15, 0.06, stripe, 0, bh * 0.76, 0.06, 0.028);
    },

    barStool(g, { w, d, h, color, color2 }) {
      const m = mat(color2, 0.5, 0.3);
      cyl(g, 0.44, 0.42, 0.04, mat(color), 0, h - 0.04, 0, 44).scale.set(w, 1, d);
      const at = (i, k) => {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
        return [Math.cos(a) * w * k, Math.sin(a) * d * k];
      };
      for (let i = 0; i < 4; i++) {
        const [tx, tz] = at(i, 0.3);
        const [bx, bz] = at(i, 0.62);
        rod(g, [tx, h - 0.04, tz], [bx, 0.006, bz], 0.011, m);
        const [ax, az] = at(i, 0.5);
        const [cx, cz] = at(i + 1, 0.5);
        rod(g, [ax, h * 0.36, az], [cx, h * 0.36, cz], 0.008, m);
      }
    },

    // ---- Dekor ----
    wallClock(g, { w, h, d, color, color2 }) {
      const disc = (k, thick, m, z) => {
        const c = cyl(g, 0.5 * k, 0.5 * k, thick, m, 0, 0, 0, 56);
        c.rotation.x = Math.PI / 2;
        c.scale.set(w, 1, h);
        c.position.set(0, h / 2, z);
      };
      disc(1, d * 0.8, mat(color2, 0.5), -d * 0.1);
      disc(0.9, d * 0.2, mat(color, 0.8), d * 0.32);
      const hand = mat(color2, 0.5);
      const z = d * 0.45;
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const t = box(g, w * 0.018, h * (i % 3 ? 0.04 : 0.08), 0.003, hand);
        t.position.set(Math.sin(a) * w * 0.38, h / 2 + Math.cos(a) * h * 0.38, z);
        t.rotation.z = -a;
      }
      for (const [a, len, t] of [[-1.05, 0.2, 0.035], [1.05, 0.31, 0.022]]) {
        const b = box(g, w * t, h * len, 0.004, hand);
        b.position.set((Math.sin(a) * w * len) / 2, h / 2 + (Math.cos(a) * h * len) / 2, z + 0.002);
        b.rotation.z = -a;
      }
      ball(g, hand, [0, h / 2, z], [w * 0.03, h * 0.03, 0.005], 14);
    },

    vase(root, it) {
      const g = sized(root, it, 0.22, 0.42, 0.22);
      const pts = [[0, 0], [0.04, 0], [0.062, 0.05], [0.058, 0.1], [0.028, 0.15], [0.026, 0.17], [0.034, 0.18]].map(([x, y]) => new THREE.Vector2(x, y));
      g.add(new THREE.Mesh(new THREE.LatheGeometry(pts, 36), own({ color: it.color2, roughness: 0.3, side: THREE.DoubleSide })));
      const stem = mat('#5c8f57', 0.8);
      for (let i = 0; i < 7; i++) {
        const a = i * 2.4;
        const r = 0.02 + (i % 3) * 0.026;
        const top = [Math.cos(a) * r * 1.15, 0.385 - (i % 3) * 0.035, Math.sin(a) * r * 1.15];
        rod(g, [0, 0.12, 0], top, 0.0025, stem);
        for (let k = 0; k < 5; k++) {
          const b = (k / 5) * Math.PI * 2;
          ball(g, mat(shade(it.color, 1 - (i % 2) * 0.12), 0.9), [top[0] + Math.cos(b) * 0.015, top[1], top[2] + Math.sin(b) * 0.015], [0.014, 0.009, 0.014], 10);
        }
        ball(g, mat('#e8c95d', 0.9), [top[0], top[1] + 0.006, top[2]], [0.009, 0.008, 0.009], 10);
      }
    },

    roomDivider(g, { w, d, h, color, color2 }) {
      const n = Math.max(2, Math.round(w / 0.5));
      const a = Math.atan2(d - 0.03, w / n);
      const len = Math.hypot(d - 0.03, w / n);
      for (let i = 0; i < n; i++) {
        const p = new THREE.Group();
        p.position.x = -w / 2 + (w / n) * (i + 0.5);
        p.rotation.y = i % 2 ? a : -a;
        g.add(p);
        const f = mat(color2);
        for (const s of [-1, 1]) box(p, 0.03, h, 0.025, f, s * (len / 2 - 0.015));
        for (const y of [0.1, h * 0.36, h * 0.68, h - 0.03]) box(p, len - 0.06, 0.025, 0.02, f, 0, y);
        box(p, len - 0.06, h - 0.13, 0.006, mat(color, 0.95), 0, 0.11);
      }
    },
  };
  return MODELS;
}
