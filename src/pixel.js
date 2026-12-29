// Görselleri küçük piksel resme çevirir. Oda kaydında yalnızca bu küçük hâl durur:
// palet onaltılık renklerdir, her piksel tek harfle paletteki sırasını gösterir.
const DIGITS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
export const PIXEL_MAX = 80; // uzun kenar, en fazla 80 x 80 = 6400 harf

/** Uzun kenarı PIXEL_MAX olacak ölçü. */
export function pixelSize(w, h, max = PIXEL_MAX) {
  const k = Math.min(1, max / Math.max(w, h));
  return [Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k))];
}

/** RGBA pikselleri en çok 64 renkli resme indirir (medyan kesme). */
export function pixelate(rgba, w, h, colors = 64) {
  const px = Array.from({ length: w * h }, (_, i) => [rgba[i * 4], rgba[i * 4 + 1], rgba[i * 4 + 2], i]);
  const spread = (list) => {
    let best = { size: -1, axis: 0 };
    for (let a = 0; a < 3; a++) {
      let lo = 255;
      let hi = 0;
      for (const p of list) {
        lo = Math.min(lo, p[a]);
        hi = Math.max(hi, p[a]);
      }
      if (hi - lo > best.size) best = { size: hi - lo, axis: a };
    }
    return { ...best, list };
  };
  const boxes = [spread(px)];
  while (boxes.length < Math.min(colors, 64)) {
    // Hem geniş hem kalabalık kutu önce bölünür, küçük ama canlı renkler de kaybolmaz.
    const next = boxes.reduce((a, b) => (b.size * Math.sqrt(b.list.length) > a.size * Math.sqrt(a.list.length) ? b : a));
    if (next.size <= 0) break;
    const sorted = next.list.sort((a, b) => a[next.axis] - b[next.axis]);
    let cut = sorted.length >> 1;
    while (cut > 0 && sorted[cut][next.axis] === sorted[cut - 1][next.axis]) cut--;
    if (!cut) while (sorted[cut][next.axis] === sorted[0][next.axis]) cut++;
    boxes.splice(boxes.indexOf(next), 1, spread(sorted.slice(0, cut)), spread(sorted.slice(cut)));
  }
  const out = new Array(w * h);
  const pal = boxes.map(({ list }, n) => {
    const sum = [0, 0, 0];
    for (const p of list) {
      out[p[3]] = DIGITS[n];
      for (let a = 0; a < 3; a++) sum[a] += p[a];
    }
    return sum.map((s) => Math.round(s / list.length).toString(16).padStart(2, '0')).join('');
  });
  return { w, h, pal: pal.join(''), px: out.join('') };
}

/** Dosyadan gelen piksel resmi denetler, bozuksa null döndürür. */
export function cleanPixels(v) {
  if (!v || ![v.w, v.h].every((n) => Number.isInteger(n) && n > 0 && n <= PIXEL_MAX)) return null;
  if (typeof v.pal !== 'string' || typeof v.px !== 'string') return null;
  if (!/^(?:[0-9a-f]{6}){1,64}$/.test(v.pal) || v.px.length !== v.w * v.h || !/^[\w-]+$/.test(v.px)) return null;
  return { w: v.w, h: v.h, pal: v.pal, px: v.px };
}

/** Piksel resmi RGBA dizisine açar. flip: ilk satır altta (WebGL dokusu). */
export function unpack({ w, h, pal, px }, flip = false) {
  const out = new Uint8Array(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    const p = DIGITS.indexOf(px[i]) * 6;
    const at = (flip ? (h - 1 - Math.floor(i / w)) * w + (i % w) : i) * 4;
    for (let a = 0; a < 3; a++) out[at + a] = parseInt(pal.slice(p + a * 2, p + a * 2 + 2) || '0', 16);
    out[at + 3] = 255;
  }
  return out;
}

/** Kullanıcının seçtiği görseli tarayıcıda küçültür. Asıl dosya hiçbir yere kaydedilmez. */
export async function pixelateFile(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const [w, h] = pixelSize(img.naturalWidth, img.naturalHeight);
    let [cw, ch] = pixelSize(img.naturalWidth, img.naturalHeight, 1280);
    let source = img;
    // Yarıya bölerek inmek, tek adımda küçültmenin verdiği cızırtıyı önler.
    for (;;) {
      const c = document.createElement('canvas');
      c.width = cw;
      c.height = ch;
      const x = c.getContext('2d');
      x.imageSmoothingQuality = 'high';
      x.fillStyle = '#fff';
      x.fillRect(0, 0, cw, ch);
      x.drawImage(source, 0, 0, cw, ch);
      if (cw === w && ch === h) return pixelate(x.getImageData(0, 0, w, h).data, w, h);
      source = c;
      cw = Math.max(w, cw >> 1);
      ch = Math.max(h, ch >> 1);
      if (cw < w * 1.5) [cw, ch] = [w, h];
    }
  } finally {
    URL.revokeObjectURL(url);
  }
}
