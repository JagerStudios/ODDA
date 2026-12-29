// Oda fotoğrafı ve story: çekim, önizleme, paylaşma.
//
// Bir web sitesi Instagram'ın story ekranını görsel yüklü hâlde açamaz, o yol yalnızca
// telefon uygulamalarına açık. Telefonda en kısa yol sistemin paylaşım menüsüdür.
// Menüye dosyanın yanında başlık ya da metin verilirse Instagram "Hikâye" seçeneğini
// göstermeyebiliyor, bu yüzden başlık boş gönderilir.
import { choice, h } from './dom.js';
import logo from './logo.svg';

const STORY = [1080, 1920];
const INK = '#12372a';
const FONT = "'Familjen Grotesk Variable', system-ui, sans-serif";

const load = async (src) => {
  const img = new Image();
  img.src = src;
  await img.decode();
  return img;
};
const toBlob = (canvas, type) => new Promise((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error('Görsel oluşturulamadı.'))), type, 0.93));

/** Şeffaf çekimin dolu kısmı. */
function bounds(canvas) {
  const s = 200 / Math.max(canvas.width, canvas.height);
  const small = document.createElement('canvas');
  small.width = Math.ceil(canvas.width * s);
  small.height = Math.ceil(canvas.height * s);
  const x = small.getContext('2d');
  x.drawImage(canvas, 0, 0, small.width, small.height);
  const { data } = x.getImageData(0, 0, small.width, small.height);
  let [l, t, r, b] = [small.width, small.height, 0, 0];
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] < 8) continue;
    const px = ((i - 3) / 4) % small.width;
    const py = Math.floor((i - 3) / 4 / small.width);
    [l, t, r, b] = [Math.min(l, px), Math.min(t, py), Math.max(r, px + 1), Math.max(b, py + 1)];
  }
  if (r <= l) return [0, 0, canvas.width, canvas.height];
  return [l / s, t / s, Math.min(canvas.width, r / s) - l / s, Math.min(canvas.height, b / s) - t / s];
}

/** 1080 x 1920 story. Oda ve yazılar önde, arkası boş ya da kullanıcının görseli. */
async function drawStory(room, size, photo) {
  const c = document.createElement('canvas');
  [c.width, c.height] = STORY;
  const x = c.getContext('2d');
  const [W, H] = STORY;
  if (photo) {
    const k = Math.max(W / photo.width, H / photo.height);
    x.drawImage(photo, (W - photo.width * k) / 2, (H - photo.height * k) / 2, photo.width * k, photo.height * k);
  }
  await document.fonts.load(`700 60px ${FONT}`).catch(() => {});

  const [sx, sy, sw, sh] = bounds(room);
  const k = Math.min(1010 / sw, 1000 / sh);
  const [rw, rh] = [sw * k, sh * k];
  const cy = 900; // Instagram'ın üst ve alt düğmelerinden uzak
  const top = cy - rh / 2;
  x.save();
  x.shadowColor = 'rgb(0 0 0 / 0.35)';
  x.shadowBlur = 50;
  x.shadowOffsetY = 26;
  x.imageSmoothingQuality = 'high';
  x.drawImage(room, sx, sy, sw, sh, (W - rw) / 2, top, rw, rh);
  x.restore();

  // Yazılar kendi zemininde durur ki her arka planda okunsun.
  const tag = (text, left, y, px, fill, ink) => {
    x.font = `650 ${px}px ${FONT}`;
    x.textBaseline = 'middle';
    const [tw, th] = [x.measureText(text).width + px * 0.8, px * 1.5];
    x.fillStyle = fill;
    x.fillRect(left, y, tw, th);
    x.fillStyle = ink;
    x.fillText(text, left + px * 0.4, y + th * 0.53);
    return [tw, th];
  };
  const mark = await load(logo);
  const lh = 76;
  const lw = (lh * mark.width) / mark.height;
  const head = Math.max(270, top - 220);
  x.fillStyle = '#fff';
  x.fillRect(64, head, lw + 56, lh + 48);
  x.drawImage(mark, 92, head + 24, lw, lh);
  tag('Odamı kendim tasarladım', 64, head + lh + 48, 46, INK, '#fff');

  // Odanın eni, teknik çizimdeki gibi ölçü çizgisiyle.
  const line = Math.min(1460, top + rh + 80);
  x.fillStyle = '#ff5a36';
  x.fillRect(64, line - 4, W - 128, 8);
  for (const e of [64, W - 72]) x.fillRect(e, line - 28, 8, 56);
  x.font = `650 44px ${FONT}`;
  const tw = x.measureText(size).width + 35;
  tag(size, (W - tw) / 2, line - 33, 44, '#ff5a36', INK);
  return c;
}

export function createShare({ view, store, icon }) {
  const phone = matchMedia('(pointer: coarse)').matches;
  let angle = 'simdi';
  let format = 'foto';
  let photo = null;
  let ready = {}; // { foto, story } hazır dosyalar: paylaşım menüsü bekletilince açılmaz
  let turn = 0;

  const shown = h('img', { alt: 'Paylaşılacak görselin önizlemesi' });
  const frame = h('div', { className: 'onizleme' }, shown);
  const note = h('p', { className: 'not', role: 'status' });

  // Bildirim balonu pencerenin arkasında kalır, bu yüzden haber pencerede verilir.
  const say = (text) => (note.textContent = text);

  async function shoot() {
    const mine = ++turn;
    ready = {};
    buttons.forEach((b) => (b.disabled = true));
    try {
      const nice = angle === 'sik';
      const plain = view.capture({ nice });
      const cut = view.capture({ nice, clear: true, long: 1800 });
      const { width, depth } = store.state.room;
      const story = await drawStory(cut, `${Math.round(width * 100)} × ${Math.round(depth * 100)} cm`, photo);
      const made = {
        foto: { canvas: plain, blob: await toBlob(plain, 'image/jpeg'), name: 'odda-oda.jpg' },
        story: { canvas: story, blob: await toBlob(story, photo ? 'image/jpeg' : 'image/png'), name: photo ? 'odda-story.jpg' : 'odda-story.png' },
      };
      if (mine !== turn) return;
      ready = made;
      buttons.forEach((b) => (b.disabled = false));
      preview();
    } catch {
      if (mine === turn) say('Fotoğraf çekilemedi. Sayfayı yenileyip yeniden dene.');
    }
  }

  function preview() {
    if (!ready[format]) return;
    URL.revokeObjectURL(shown.src);
    shown.src = URL.createObjectURL(ready[format].blob);
    frame.classList.toggle('story', format === 'story');
    frame.classList.toggle('bos', format === 'story' && !photo);
    backs.hidden = format !== 'story';
    drop.hidden = !photo;
    note.textContent = format !== 'story' ? ''
      : photo ? 'Story, görselinle birlikte hazır.'
      : 'Kareli yer boştur (şeffaf PNG). Arkasına görsel ekleyebilirsin.';
    ways.update();
  }

  const fileOf = ({ blob, name }) => new File([blob], name, { type: blob.type });
  const canSend = (f) => phone && Boolean(navigator.canShare?.({ files: [f] }));
  async function send(f) {
    try {
      await navigator.share({ files: [f], title: '' });
      return true;
    } catch (err) {
      return err.name === 'AbortError'; // kullanıcı vazgeçti
    }
  }
  function download({ blob, name }) {
    const url = URL.createObjectURL(blob);
    h('a', { href: url, download: name }).click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }

  async function instagram() {
    format = 'story';
    preview();
    const shot = ready.story;
    if (canSend(fileOf(shot)) && (await send(fileOf(shot)))) return;
    download(shot);
    if (!phone) window.open('https://www.instagram.com/', '_blank', 'noopener');
    say(phone ? 'Story kaydedildi. Instagram’da yeni hikâye açıp galeriden seç.' : 'Story indirildi. Telefonuna gönderip Instagram’da hikâyene ekle.');
  }
  async function whatsapp() {
    const shot = ready[format];
    if (canSend(fileOf(shot)) && (await send(fileOf(shot)))) return;
    let copied = false;
    if (!phone)
      try {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': toBlob(shot.canvas, 'image/png') })]);
        copied = true;
      } catch {
        // Pano izni yok: dosya olarak iner.
      }
    if (!copied) download(shot);
    if (!phone) window.open('https://web.whatsapp.com/', '_blank', 'noopener');
    say(copied ? 'Görsel kopyalandı. WhatsApp’ta sohbeti açıp yapıştır.' : 'Görsel kaydedildi. WhatsApp’ta sohbete ekle.');
  }
  async function save() {
    const shot = ready[format];
    // iPhone'da indirilen dosya galeriye girmez, menüdeki "Görüntüyü Kaydet" girer.
    const apple = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.userAgent.includes('Mac') && navigator.maxTouchPoints > 1);
    if (apple && canSend(fileOf(shot)) && (await send(fileOf(shot)))) return;
    download(shot);
    say(phone ? 'Görsel kaydedildi.' : 'Görsel indirilenlere kaydedildi.');
  }

  const setAngle = choice('Açı', [['simdi', 'Şu anki görüntü'], ['sik', 'Tüm oda']], () => angle, (v) => ((angle = v), setAngle.update(), shoot()));
  const ways = choice('Biçim', [['foto', 'Fotoğraf'], ['story', 'Story']], () => format, (v) => ((format = v), preview()));
  const picker = (capture) => {
    const input = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: async () => {
      const [f] = input.files;
      input.value = '';
      if (!f) return;
      const url = URL.createObjectURL(f);
      try {
        photo = await load(url);
        shoot();
      } catch {
        say('Bu görsel açılamadı. JPG, PNG ya da WebP dosyası dene.');
      } finally {
        URL.revokeObjectURL(url);
      }
    } });
    if (capture) input.setAttribute('capture', 'environment');
    return input;
  };
  const gallery = picker(false);
  const camera = picker(true);
  const small = (name, onclick, cls = 'ikinci') => h('button', { type: 'button', className: cls, onclick }, name);
  const drop = small('Boş yap', () => ((photo = null), shoot()), 'ikinci tehlike');
  const backs = h('div', { className: 'grup' }, h('h3', {}, 'Arka plan'),
    h('div', { className: 'isler' }, phone && small('Fotoğraf çek', () => camera.click()), small('Görsel ekle', () => gallery.click()), drop), gallery, camera);
  const buttons = [
    small('Instagram story', instagram, 'ana'),
    small('WhatsApp', whatsapp),
    small(phone ? 'Galeriye kaydet' : 'Bilgisayara kaydet', save),
  ];
  const dialog = h('dialog', { className: 'paylas', 'aria-labelledby': 'paylas-baslik' },
    frame,
    h('div', { className: 'yan' },
      h('header', {}, h('h2', { id: 'paylas-baslik' }, 'Odanı paylaş'),
        h('button', { type: 'button', className: 'kapat', 'aria-label': 'Kapat', onclick: () => dialog.close() }, icon('M6 6l12 12M18 6 6 18'))),
      setAngle.el, ways.el, backs, note, h('div', { className: 'yollar' }, buttons)));
  dialog.addEventListener('close', () => {
    turn++;
    ready = {};
  });
  document.body.append(dialog);

  return {
    get isOpen() {
      return dialog.open;
    },
    open() {
      backs.hidden = format !== 'story';
      dialog.showModal();
      shoot();
    },
  };
}
