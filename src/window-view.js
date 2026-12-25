// Pencerenin arkasındaki manzara: gökyüzü, tepeler, şehir ve mevsim tuvale çizilir,
// yağmur ve kar gölgelendiricide akar.
import * as THREE from 'three';

const W = 1600;
const H = 800;
const lerp = (a, b, t) => a + (b - a) * t;
const hex = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
const mix = (a, b, t) => {
  const [x, y] = [hex(a), hex(b)];
  return `#${x.map((v, i) => Math.round(lerp(v, y[i], t)).toString(16).padStart(2, '0')).join('')}`;
};

/** Gökyüzünün tepe ve ufuk renkleri. Otomatik arka plan da bunu kullanır. */
export function skyColors(sky) {
  let top = mix('#0c1626', '#5c9bd1', sky.day);
  let low = mix('#22304a', '#cfe4ef', sky.day);
  top = mix(top, mix('#0f1720', '#8d9aa3', sky.day), sky.cloud * 0.9);
  low = mix(low, mix('#232d38', '#c6cdd0', sky.day), sky.cloud * 0.9);
  const glow = sky.golden * (1 - sky.cloud * 0.75);
  return { top: mix(top, '#6a5a86', glow * 0.5), low: mix(low, '#f79a5b', glow * 0.85) };
}

function paint(ctx, sky) {
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const { top, low } = skyColors(sky);
  const horizon = H * 0.66;
  const lit = (c) => mix(mix('#0b121b', c, 0.16 + sky.day * 0.84), low, 0.12);

  const g = ctx.createLinearGradient(0, 0, 0, horizon);
  g.addColorStop(0, top);
  g.addColorStop(1, low);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  const clear = 1 - sky.cloud;
  if (sky.day < 0.5) {
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 220; i++) {
      ctx.globalAlpha = rnd() * clear * (1 - sky.day * 2);
      const s = rnd() < 0.1 ? 3 : 1.6;
      ctx.fillRect(rnd() * W, rnd() * horizon * 0.95, s, s);
    }
    ctx.globalAlpha = clear * (1 - sky.day * 2);
    ctx.fillStyle = '#f4efdc';
    ctx.beginPath();
    ctx.arc(W * 0.62, H * 0.3, 26, 0, 7);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  if (sky.altitude > -4 && clear > 0.1) {
    const x = W * (0.5 - (Math.max(-90, Math.min(90, sky.hour)) / 90) * 0.35);
    const y = horizon - Math.min(1, Math.max(0, sky.altitude) / 55) * horizon * 0.8 - 10;
    const halo = ctx.createRadialGradient(x, y, 0, x, y, 190);
    halo.addColorStop(0, `rgba(255,244,214,${0.95 * clear})`);
    halo.addColorStop(0.15, `rgba(255,236,190,${0.5 * clear})`);
    halo.addColorStop(1, 'rgba(255,230,180,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(x - 190, y - 190, 380, 380);
  }

  const clouds = Math.round(sky.cloud * 26);
  for (let i = 0; i < clouds; i++) {
    const x = rnd() * W;
    const y = rnd() * horizon * 0.72;
    const r = 34 + rnd() * 50;
    ctx.fillStyle = mix(low, sky.kind === 'firtina' ? '#4d565e' : '#ffffff', 0.15 + sky.day * 0.45);
    ctx.globalAlpha = 0.5;
    for (let k = 0; k < 5; k++) {
      ctx.beginPath();
      ctx.ellipse(x + (k - 2) * r * 0.75, y + Math.abs(k - 2) * r * 0.12, r, r * (0.55 - Math.abs(k - 2) * 0.1), 0, 0, 7);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;

  const ground = sky.snowy ? '#e8eef0' : { ilkbahar: '#86a964', yaz: '#7a9a58', sonbahar: '#a98d55', kis: '#8d9080' }[sky.season];
  const ridge = (base, amp, color, f) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = 0; x <= W; x += 10) ctx.lineTo(x, base - (Math.sin((x / W) * 6.283 * f) * 0.6 + Math.sin((x / W) * 6.283 * (f + 3) + 2) * 0.4) * amp);
    ctx.lineTo(W, H);
    ctx.fill();
  };
  ridge(horizon - 14, 34, mix(lit(sky.snowy ? '#cbd7de' : '#8ba39a'), low, 0.45), 2);

  // Uzaktaki şehir. Işıklar hava karardıkça yanar.
  for (let x = 0; x < W; ) {
    const bw = 26 + rnd() * 46;
    const bh = 30 + rnd() * rnd() * 150;
    const y = horizon + 26 - bh;
    ctx.fillStyle = mix(lit(['#b7a99a', '#a3a9a8', '#c6b8a4', '#93999c'][Math.floor(rnd() * 4)]), low, 0.25);
    ctx.fillRect(x, y, bw, bh);
    if (sky.snowy) {
      ctx.fillStyle = lit('#f5f9fa');
      ctx.fillRect(x, y, bw, 5);
    }
    for (let wy = y + 11; wy < horizon; wy += 14)
      for (let wx = x + 6; wx < x + bw - 7; wx += 11) {
        const on = rnd() < 0.45 * (1 - sky.day);
        ctx.fillStyle = on ? '#ffd58a' : lit('#6d7a80');
        ctx.fillRect(wx, wy, 5, 7);
      }
    x += bw + (rnd() < 0.3 ? 20 * rnd() : 0);
  }

  ridge(horizon + 40, 12, lit(ground), 3);
  const bare = sky.season === 'kis';
  for (let i = 0; i < 15; i++) {
    const x = (i + 0.2 + rnd() * 0.6) * (W / 15);
    const y = horizon + 52 + rnd() * 90;
    const s = 0.75 + (y - horizon) / 170;
    ctx.strokeStyle = lit('#5d4a3c');
    ctx.lineCap = 'round';
    const branch = (bx, by, a, len, wdt) => {
      const ex = bx + Math.cos(a) * len;
      const ey = by + Math.sin(a) * len;
      ctx.lineWidth = wdt;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      if (len > 8) for (const t of [-0.45, 0.4]) branch(ex, ey, a + t + (rnd() - 0.5) * 0.3, len * 0.7, wdt * 0.65);
    };
    if (bare) {
      branch(x, y, -Math.PI / 2, 30 * s, 6 * s);
    } else {
      ctx.lineWidth = 6 * s;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y - 36 * s);
      ctx.stroke();
      const leaf = { ilkbahar: '#7fb05c', yaz: '#4f8447', sonbahar: '#c77a35' }[sky.season];
      for (let k = 0; k < 7; k++) {
        ctx.fillStyle = lit(mix(leaf, '#ffffff', rnd() * 0.16));
        ctx.beginPath();
        ctx.arc(x + (rnd() - 0.5) * 42 * s, y - (44 + rnd() * 32) * s, (15 + rnd() * 9) * s, 0, 7);
        ctx.fill();
      }
    }
  }
  if (sky.kind === 'sis') {
    const f = ctx.createLinearGradient(0, H * 0.25, 0, H);
    f.addColorStop(0, `${low}66`);
    f.addColorStop(0.5, `${low}ee`);
    f.addColorStop(1, `${low}cc`);
    ctx.fillStyle = f;
    ctx.fillRect(0, 0, W, H);
  }
}

const vertex = `
  varying vec2 vWall; varying vec3 vRay;
  uniform mat4 uWallInverse;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vec3 p = (uWallInverse * world).xyz;
    vec3 cam = (uWallInverse * vec4(cameraPosition, 1.0)).xyz;
    vWall = p.xy; vRay = p - cam;
    gl_Position = projectionMatrix * viewMatrix * world;
  }`;
const fragment = `
  varying vec2 vWall; varying vec3 vRay;
  uniform sampler2D uMap; uniform float uTime; uniform int uFall; uniform float uLight;
  float rand(vec2 c) { return fract(sin(dot(c, vec2(12.9898, 78.233))) * 43758.5453); }
  void main() {
    vec2 slope = clamp(vRay.xy / max(0.2, -vRay.z), -1.5, 1.5);
    vec2 p = vWall + slope * vec2(0.7, 0.3);
    vec3 col = texture2D(uMap, vec2(p.x / 9.0, (p.y + 0.35) / 4.5)).rgb;
    if (uFall == 1) {
      for (int i = 0; i < 3; i++) {
        float f = float(i);
        vec2 q = vec2((p.x + p.y * 0.12) * (28.0 + f * 14.0), 0.0);
        float c = floor(q.x);
        float y = fract(p.y * (0.9 + f * 0.3) + uTime * (2.4 + rand(vec2(c, f)) * 1.2) + rand(vec2(c, f + 3.0)));
        float streak = smoothstep(0.0, 0.12, y) * (1.0 - smoothstep(0.12, 0.2, y)) * smoothstep(0.5, 0.15, abs(fract(q.x) - 0.5));
        col = mix(col, vec3(0.75, 0.83, 0.9) * uLight, streak * 0.42);
      }
    } else if (uFall == 2) {
      for (int i = 0; i < 4; i++) {
        float f = float(i);
        float size = 7.0 + f * 4.0;
        vec2 q = vec2(p.x + sin(uTime * 0.6 + p.y * 2.0 + f) * 0.05, p.y + uTime * (0.42 - f * 0.05)) * size;
        vec2 cell = floor(q);
        vec2 off = vec2(rand(cell + f), rand(cell + f + 7.0)) * 0.6 + 0.2;
        float flake = smoothstep(0.17, 0.07, length(fract(q) - off)) * step(0.35, rand(cell + f + 13.0));
        col = mix(col, vec3(1.0) * uLight, flake * 0.95);
      }
    }
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }`;

export function createWindowView() {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.MirroredRepeatWrapping;
  const shared = { uMap: { value: map }, uTime: { value: 0 }, uFall: { value: 0 }, uLight: { value: 1 } };
  let key = '';

  return {
    /** Her duvarın kendi yerel çerçevesi olduğundan malzemesi de ayrıdır. */
    material: (wallInverse) =>
      new THREE.ShaderMaterial({ uniforms: { ...shared, uWallInverse: { value: wallInverse } }, vertexShader: vertex, fragmentShader: fragment }),
    set(sky) {
      const next = [sky.kind, sky.season, sky.snowy, Math.round(sky.altitude), Math.round(sky.hour / 4)].join();
      if (next === key) return;
      key = next;
      paint(ctx, sky);
      map.needsUpdate = true;
      shared.uFall.value = { yagmur: 1, firtina: 1, kar: 2 }[sky.kind] ?? 0;
      shared.uLight.value = 0.3 + sky.day * 0.7;
    },
    tick: (t) => (shared.uTime.value = t),
    get moving() {
      return shared.uFall.value > 0;
    },
  };
}
