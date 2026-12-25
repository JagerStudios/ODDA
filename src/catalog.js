// Mobilya kataloğu. w = genişlik, d = derinlik, h = yükseklik (metre).
//   color / color2 : başlangıç renkleri, parts bu renklerin düzenleyicideki adları
//   surface : üstüne lamba, monitör gibi eşyalar konabilir
//   open    : altı boş, sandalye altına girebilir
//   tucks   : masa altına girebilir
//   onTop   : bir mobilyanın üstüne bırakılınca oraya oturur
//   wall    : duvara asılır, y alt kenarın yerden yüksekliğidir
//   ceiling : tavana asılır
//   flat    : yere serilir, çakışma sayılmaz
//   free    : odanın ortasında durur, eklenince duvara yaslanmaz
//   passes  : başka eşyalarla iç içe durabilir
//   light   : ışık verir. power göreli güç, at ışığın eşya içindeki göreli yüksekliği

export const CATEGORIES = [
  { id: 'yatak', name: 'Yatak' },
  { id: 'depolama', name: 'Dolap ve raf' },
  { id: 'masa', name: 'Masa' },
  { id: 'oturma', name: 'Oturma' },
  { id: 'isik', name: 'Işık' },
  { id: 'tekstil', name: 'Halı ve perde' },
  { id: 'spor', name: 'Spor' },
  { id: 'elektronik', name: 'Elektronik' },
  { id: 'dekor', name: 'Dekor' },
];

const WHITE = '#f2f1ec';
const OAK = '#c08f5d';
const WALNUT = '#8a5f40';
const DARK = '#30363a';

export const CATALOG = {
  bed: { name: 'Çift kişilik yatak', cat: 'yatak', w: 1.6, d: 2.05, h: 0.95, color: '#5f7d8c', color2: OAK, parts: ['Nevresim', 'Karyola'] },
  singleBed: { name: 'Tek kişilik yatak', cat: 'yatak', w: 0.95, d: 2.05, h: 0.9, color: '#b8695a', color2: WHITE, parts: ['Nevresim', 'Karyola'], model: 'bed' },
  bunkBed: { name: 'Ranza', cat: 'yatak', w: 1, d: 2.05, h: 1.65, color: '#5d7a63', color2: OAK, parts: ['Nevresim', 'Karyola'] },
  nightstand: { name: 'Komodin', cat: 'yatak', w: 0.45, d: 0.4, h: 0.5, color: WHITE, color2: DARK, parts: ['Gövde', 'Kulp'], surface: true, model: 'drawers' },

  wardrobe: { name: 'Gardırop', cat: 'depolama', w: 1.5, d: 0.6, h: 2.1, color: WHITE, color2: DARK, parts: ['Gövde', 'Kulp'] },
  dresser: { name: 'Şifonyer', cat: 'depolama', w: 0.9, d: 0.45, h: 0.95, color: OAK, color2: DARK, parts: ['Gövde', 'Kulp'], surface: true, model: 'drawers' },
  bookshelf: { name: 'Kitaplık', cat: 'depolama', w: 0.8, d: 0.3, h: 1.9, color: OAK, surface: true },
  lowShelf: { name: 'Alçak kitaplık', cat: 'depolama', w: 1.2, d: 0.35, h: 0.8, color: WHITE, surface: true, model: 'bookshelf' },
  wallShelf: { name: 'Duvar rafı', cat: 'depolama', w: 0.9, d: 0.24, h: 0.04, y: 1.5, color: OAK, wall: true, surface: true },

  desk: { name: 'Çalışma masası', cat: 'masa', w: 1.4, d: 0.65, h: 0.74, color: OAK, color2: DARK, parts: ['Tabla', 'Ayak'], surface: true, open: true },
  table: { name: 'Yemek masası', cat: 'masa', w: 1.4, d: 0.8, h: 0.75, color: WALNUT, color2: WALNUT, parts: ['Tabla', 'Ayak'], surface: true, open: true, free: true },
  roundTable: { name: 'Yuvarlak masa', cat: 'masa', w: 0.9, d: 0.9, h: 0.75, color: WHITE, color2: WHITE, parts: ['Tabla', 'Ayak'], surface: true, open: true, free: true },
  coffeeTable: { name: 'Sehpa', cat: 'masa', w: 0.9, d: 0.5, h: 0.4, color: OAK, color2: DARK, parts: ['Tabla', 'Ayak'], surface: true, open: true, model: 'table', free: true },
  tvUnit: { name: 'TV ünitesi', cat: 'masa', w: 1.5, d: 0.4, h: 0.48, color: WHITE, color2: OAK, parts: ['Gövde', 'Ayak'], surface: true },

  sofa: { name: 'Kanepe', cat: 'oturma', w: 1.9, d: 0.88, h: 0.8, color: '#5d7a63', color2: OAK, parts: ['Kumaş', 'Ayak'] },
  armchair: { name: 'Berjer', cat: 'oturma', w: 0.8, d: 0.8, h: 0.85, color: '#d3933f', color2: OAK, parts: ['Kumaş', 'Ayak'], model: 'sofa' },
  officeChair: { name: 'Ofis sandalyesi', cat: 'oturma', w: 0.6, d: 0.6, h: 0.95, color: DARK, tucks: true, free: true },
  chair: { name: 'Sandalye', cat: 'oturma', w: 0.45, d: 0.5, h: 0.82, color: OAK, color2: OAK, parts: ['Oturak', 'İskelet'], tucks: true, free: true },
  pouf: { name: 'Puf', cat: 'oturma', w: 0.5, d: 0.5, h: 0.4, color: '#e5a9b8', free: true },

  bulb: { name: 'Tavan ampulü', cat: 'isik', w: 0.1, d: 0.1, h: 0.35, color: DARK, ceiling: true, light: { power: 1, at: 0.12 } },
  pendant: { name: 'Sarkıt lamba', cat: 'isik', w: 0.45, d: 0.45, h: 0.8, color: '#d9694a', ceiling: true, light: { power: 1, at: 0.05 } },
  ceilingLamp: { name: 'Tavan lambası', cat: 'isik', w: 0.45, d: 0.45, h: 0.1, color: WHITE, ceiling: true, light: { power: 1.3, at: -0.5 } },
  floorLamp: { name: 'Lambader', cat: 'isik', w: 0.4, d: 0.4, h: 1.6, color: '#f3ead6', color2: DARK, parts: ['Başlık', 'Ayak'], light: { power: 0.7, at: 0.85 } },
  tableLamp: { name: 'Masa lambası', cat: 'isik', w: 0.24, d: 0.24, h: 0.42, color: '#f3ead6', color2: OAK, parts: ['Başlık', 'Ayak'], onTop: true, light: { power: 0.35, at: 0.75 }, model: 'floorLamp' },
  sconce: { name: 'Aplik', cat: 'isik', w: 0.16, d: 0.16, h: 0.26, y: 1.6, color: '#f3ead6', wall: true, light: { power: 0.35, at: 0.5 } },
  ledStrip: { name: 'LED şerit', cat: 'isik', w: 1.6, d: 0.03, h: 0.03, y: 2.2, color: WHITE, wall: true, passes: true, light: { power: 0.45, at: 0.5 } },

  rug: { name: 'Halı', cat: 'tekstil', w: 1.6, d: 2.2, h: 0.012, color: '#dcd3c0', color2: '#8d5a4a', parts: ['Zemin', 'Bordür'], flat: true },
  roundRug: { name: 'Yuvarlak halı', cat: 'tekstil', w: 1.6, d: 1.6, h: 0.012, color: '#8fa69a', color2: WHITE, parts: ['Zemin', 'Bordür'], flat: true },
  curtain: { name: 'Fon perde', cat: 'tekstil', w: 1.8, d: 0.1, h: 2.3, y: 0.05, color: '#b8c4b4', color2: DARK, parts: ['Kumaş', 'Korniş'], wall: true, passes: true, covers: true },
  blind: { name: 'Stor perde', cat: 'tekstil', w: 1.5, d: 0.05, h: 1.4, y: 0.9, color: '#e7e1d3', wall: true, passes: true, covers: true },

  treadmill: { name: 'Koşu bandı', cat: 'spor', w: 0.8, d: 1.7, h: 1.35, color: DARK, color2: '#ff5a36', parts: ['Gövde', 'Şerit'] },
  exerciseBike: { name: 'Kondisyon bisikleti', cat: 'spor', w: 0.5, d: 1.05, h: 1.2, color: DARK, color2: '#ff5a36', parts: ['Gövde', 'Volan'] },
  yogaMat: { name: 'Yer matı', cat: 'spor', w: 0.61, d: 1.8, h: 0.01, color: '#7a6aa8', flat: true },
  bench: { name: 'Ağırlık sehpası', cat: 'spor', w: 1.2, d: 1.35, h: 1.1, color: DARK, color2: '#8b9296', parts: ['Minder', 'İskelet'], free: true },
  dumbbells: { name: 'Dambıl rafı', cat: 'spor', w: 1, d: 0.45, h: 0.75, color: DARK, color2: '#8b9296', parts: ['Dambıl', 'Raf'] },
  gymBall: { name: 'Pilates topu', cat: 'spor', w: 0.65, d: 0.65, h: 0.65, color: '#5b8fb0', free: true },

  tv: { name: 'Televizyon', cat: 'elektronik', w: 1.1, d: 0.22, h: 0.7, color: '#1c2022', onTop: true, model: 'monitor' },
  wallTv: { name: 'Duvar televizyonu', cat: 'elektronik', w: 1.25, d: 0.06, h: 0.72, y: 1.05, color: '#1c2022', wall: true },
  monitor: { name: 'Monitör', cat: 'elektronik', w: 0.6, d: 0.2, h: 0.45, color: '#23282b', onTop: true },
  laptop: { name: 'Dizüstü bilgisayar', cat: 'elektronik', w: 0.33, d: 0.24, h: 0.22, color: '#a9afb3', onTop: true },
  speaker: { name: 'Hoparlör', cat: 'elektronik', w: 0.2, d: 0.24, h: 0.34, color: DARK, onTop: true },

  plant: { name: 'Saksı bitkisi', cat: 'dekor', w: 0.45, d: 0.45, h: 1.2, color: '#4d7d4c', color2: '#e8e4da', parts: ['Yaprak', 'Saksı'] },
  smallPlant: { name: 'Küçük bitki', cat: 'dekor', w: 0.2, d: 0.2, h: 0.32, color: '#5c8f57', color2: '#c4694b', parts: ['Yaprak', 'Saksı'], onTop: true, model: 'plant' },
  picture: { name: 'Tablo', cat: 'dekor', w: 0.6, d: 0.03, h: 0.8, y: 1.2, color: '#d9694a', color2: WALNUT, parts: ['Resim', 'Çerçeve'], wall: true },
  mirror: { name: 'Boy aynası', cat: 'dekor', w: 0.5, d: 0.03, h: 1.5, y: 0.3, color: OAK, wall: true },
  radiator: { name: 'Kalorifer peteği', cat: 'dekor', w: 1, d: 0.12, h: 0.6, color: '#f4f4f1' },
  bin: { name: 'Çöp kovası', cat: 'dekor', w: 0.26, d: 0.26, h: 0.32, color: '#6d7478', tucks: true },
};

export const SWATCHES = ['#f2f1ec', '#c08f5d', '#8a5f40', '#30363a', '#5f7d8c', '#5d7a63', '#d3933f', '#b8695a', '#e5a9b8', '#7a6aa8'];
export const WALL_SWATCHES = ['#f3f3ef', '#e4e7df', '#c9d6cc', '#c4d3dc', '#ecd3cd', '#e8d9b5', '#8fa69a', '#4e6470'];
export const FLOOR_SWATCHES = ['#d9b98c', '#c99f6e', '#a5744a', '#6f4a33', '#d6d3cb', '#9aa09f', '#4b4f51', '#e9e6de'];
export const BACKDROP_SWATCHES = ['#dfe7e1', '#f6bccb', '#c4d3dc', '#ecd9b0', '#b9b3cc', '#12372a', '#23282b'];
