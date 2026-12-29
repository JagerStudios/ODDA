// Seçili eşyayı elle uzatıp kısaltan 3D oklar. Yerdeki eşyada zemine, asılı eşyada
// duvara yatar. Ayrı sahnede, her şeyin üstüne çizilir ki mobilyanın ardında kaybolmasın.
import * as THREE from 'three';
import { CATALOG } from './catalog.js';
import { SIDES, axisOf, wallFrame, wallOf, wallU } from './geometry.js';

const COLOR = '#ff5a36';
const GAP = 0.03;

function arrowGeometry() {
  const [body, head] = [0.17, 0.4];
  const s = new THREE.Shape()
    .moveTo(0, -body).lineTo(0.46, -body).lineTo(0.46, -head).lineTo(1, 0)
    .lineTo(0.46, head).lineTo(0.46, body).lineTo(0, body).closePath();
  return new THREE.ExtrudeGeometry(s, { depth: 0.14, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 3 });
}

export function createHandles() {
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight('#ffffff', '#7a2a16', 2.4));
  const key = new THREE.DirectionalLight('#ffffff', 1.6);
  key.position.set(2, 5, 3);
  scene.add(key);
  const shape = arrowGeometry();
  // Parmakla tutmak kolay olsun diye oktan geniş, görünmeyen tutma alanı.
  const pad = new THREE.BoxGeometry(1.3, 1.15, 0.5).translate(0.5, 0, 0.1);
  const unseen = new THREE.MeshBasicMaterial({ visible: false });
  const arrows = Object.fromEntries(
    Object.keys(SIDES).map((side) => {
      const g = new THREE.Group();
      const mesh = new THREE.Mesh(shape, new THREE.MeshStandardMaterial({ color: COLOR, roughness: 0.55 }));
      const grip = new THREE.Mesh(pad, unseen);
      grip.userData.side = side;
      g.add(mesh, grip);
      g.visible = false;
      scene.add(g);
      return [side, { group: g, mesh, grip, spec: null }];
    }),
  );
  let hot = null;

  /** Okların dünyadaki başlangıcı, yönü ve yattığı yüzey. */
  function place(it, room, plan) {
    for (const a of Object.values(arrows)) a.spec = null;
    if (!it) return;
    const def = CATALOG[it.type];
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    const UP = V(0, 1, 0);
    /** Çiftin iki ucu da duvara dayanmışsa oklar eşyanın içine alınır, tek ucu dayanmışsa o ok gizlenir. */
    const pair = (names, blocked, make) => {
      const both = blocked[0] && blocked[1];
      names.forEach((side, i) => {
        if (!side || (blocked[i] && !both)) return;
        arrows[side].spec = { ...make(side), inset: both };
      });
    };
    if (def.wall) {
      const f = wallFrame(wallOf(it), room);
      const u = wallU(it, room);
      const along = V(f.ux, 0, f.uz);
      const normal = V(f.ix, 0, f.iz);
      const at = (a, y) => V(f.ox + f.ux * a, y, f.oz + f.uz * a).addScaledVector(normal, it.d + 0.005);
      pair(['left', 'right'], [u - it.w / 2 < GAP, f.length - u - it.w / 2 < GAP], (side) => {
        const s = SIDES[side][1];
        return { from: at(u + (s * it.w) / 2, it.y + it.h / 2), dir: along.clone().multiplyScalar(s), normal: plan ? UP : normal };
      });
      if (!plan)
        pair([def.ground ? null : 'bottom', 'top'], [it.y < GAP, room.height - it.y - it.h < GAP], (side) => {
          const s = SIDES[side][1];
          return { from: at(u, it.y + (s > 0 ? it.h : 0)), dir: UP.clone().multiplyScalar(s), normal };
        });
      return;
    }
    const y = it.y + (def.ceiling ? 0 : 0.012);
    for (const [names, size, k] of [[['left', 'right'], it.w, 'w'], [['back', 'front'], it.d, 'd']]) {
      const { x, z } = axisOf(it, k);
      const edge = (s, extra = 0) => V(it.x + x * s * (size / 2 + extra), y, it.z + z * s * (size / 2 + extra));
      const outside = (s) => {
        const p = edge(s, GAP);
        return Math.abs(p.x) > room.width / 2 || Math.abs(p.z) > room.depth / 2;
      };
      pair(names, [outside(-1), outside(1)], (side) => {
        const s = SIDES[side][1];
        return { from: edge(s), dir: V(x * s, 0, z * s), normal: UP };
      });
    }
    if (plan || def.flat) return;
    const side = def.ceiling ? 'bottom' : 'top';
    arrows[side].spec = { from: V(it.x, it.y + (def.ceiling ? 0 : it.h), it.z), dir: UP.clone().multiplyScalar(SIDES[side][1]), normal: null };
  }

  const basis = new THREE.Matrix4();
  const side = new THREE.Vector3();
  const face = new THREE.Vector3();
  /** Oklar uzaklaşınca da aynı büyüklükte görünür. */
  function layout(camera, height, px) {
    for (const [name, a] of Object.entries(arrows)) {
      a.group.visible = Boolean(a.spec);
      if (!a.spec) continue;
      const { from, dir, normal, inset } = a.spec;
      const perPixel = camera.isPerspectiveCamera
        ? (2 * camera.position.distanceTo(from) * Math.tan((camera.fov * Math.PI) / 360)) / height
        : (camera.top - camera.bottom) / camera.zoom / height;
      const len = Math.min(1.1, Math.max(0.012, perPixel * px)) * (hot === name ? 1.15 : 1);
      if (normal) face.copy(normal);
      else {
        // Yükseklik oku kameraya döner.
        face.copy(camera.position).sub(from).setY(0);
        if (face.lengthSq() < 1e-6) face.set(0, 0, 1);
        face.normalize();
      }
      side.crossVectors(face, dir);
      a.group.quaternion.setFromRotationMatrix(basis.makeBasis(dir, side, face));
      a.group.scale.setScalar(len);
      a.group.position.copy(from).addScaledVector(dir, inset ? -len * 1.15 : len * 0.18);
      a.mesh.material.emissive.set(hot === name ? '#5a1505' : '#000000');
    }
    scene.updateMatrixWorld(true);
  }

  return {
    scene,
    place,
    layout,
    get active() {
      return Object.values(arrows).some((a) => a.spec);
    },
    /** Görünen okların ortası. */
    get middles() {
      return Object.values(arrows).filter((a) => a.spec).map((a) => a.group.localToWorld(new THREE.Vector3(0.5, 0, 0)));
    },
    /** İşaretlenen okun adı. */
    pick(ray) {
      const grips = Object.values(arrows).filter((a) => a.spec).map((a) => a.grip);
      return ray.intersectObjects(grips, false)[0]?.object.userData.side ?? null;
    },
    /** Değiştiyse true döner. */
    hover(name) {
      if (hot === name) return false;
      hot = name;
      return true;
    },
    spec: (name) => arrows[name].spec,
  };
}

/** İmleç ışınının, verilen doğruya en yakın olduğu yerin doğru üzerindeki konumu. */
export function alongAxis(ray, from, dir) {
  const w = from.clone().sub(ray.origin);
  const b = dir.dot(ray.direction);
  const k = 1 - b * b;
  if (k < 0.004) return null;
  return (b * ray.direction.dot(w) - dir.dot(w)) / k;
}
