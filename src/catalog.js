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
//   rest(h) : üstüne kedi köpek çıkabilen oturma yerinin yüksekliği
//   climbs  : rest olan mobilyanın üstüne bırakılınca oraya oturur
//   front   : masada ön kenara konur (klavye, mouse)
//   ground  : duvarda durur ama yerden ayrılmaz (kapı)
//   art     : art.js içindeki eserin adı
//   upload  : kullanıcı kendi görselini koyabilir
//   frame   : başlangıç çerçevesi, FRAMES içinden
//   look    : katalog resminin çekildiği yön
//   light   : ışık verir. power göreli güç, at ışığın eşya içindeki göreli yüksekliği

export const CATEGORIES = [
  { id: 'yatak', name: 'Yatak' },
  { id: 'depolama', name: 'Dolap ve raf' },
  { id: 'masa', name: 'Masa' },
  { id: 'oturma', name: 'Oturma' },
  { id: 'mutfak', name: 'Mutfak' },
  { id: 'isik', name: 'Işık' },
  { id: 'tekstil', name: 'Halı ve perde' },
  { id: 'spor', name: 'Spor' },
  { id: 'elektronik', name: 'Elektronik' },
  { id: 'sanat', name: 'Poster ve tablo' },
  { id: 'hayvan', name: 'Evcil hayvan' },
  { id: 'dekor', name: 'Kapı ve dekor' },
];

export const FRAMES = [['yok', 'Çerçevesiz'], ['ince', 'İnce'], ['paspartu', 'Paspartulu'], ['klasik', 'Klasik']];

const WHITE = '#f2f1ec';
const OAK = '#c08f5d';
const WALNUT = '#8a5f40';
const DARK = '#30363a';
const GOLD = '#b8924a';

export const CATALOG = {
  bed: { name: 'Çift kişilik yatak', cat: 'yatak', w: 1.6, d: 2.05, h: 0.95, color: '#5f7d8c', color2: OAK, parts: ['Nevresim', 'Karyola'], rest: (h) => h * 0.55 },
  singleBed: { name: 'Tek kişilik yatak', cat: 'yatak', w: 0.95, d: 2.05, h: 0.9, color: '#b8695a', color2: WHITE, parts: ['Nevresim', 'Karyola'], model: 'bed', rest: (h) => h * 0.55 },
  bunkBed: { name: 'Ranza', cat: 'yatak', w: 1, d: 2.05, h: 1.65, color: '#5d7a63', color2: OAK, parts: ['Nevresim', 'Karyola'], rest: (h) => h * 0.68 + 0.24 },
  nightstand: { name: 'Komodin', cat: 'yatak', w: 0.45, d: 0.4, h: 0.5, color: WHITE, color2: DARK, parts: ['Gövde', 'Kulp'], surface: true, model: 'drawers' },
  crib: { name: 'Beşik', cat: 'yatak', w: 0.7, d: 1.3, h: 0.95, color: '#c4d3dc', color2: WHITE, parts: ['Nevresim', 'Karyola'], rest: (h) => h * 0.5 },
  blanketBox: { name: 'Yatak ucu puf', cat: 'yatak', w: 1.3, d: 0.42, h: 0.45, color: '#8fa69a', color2: OAK, parts: ['Kumaş', 'Ayak'], free: true, rest: (h) => h, model: 'ottoman' },

  wardrobe: { name: 'Gardırop', cat: 'depolama', w: 1.5, d: 0.6, h: 2.1, color: WHITE, color2: DARK, parts: ['Gövde', 'Kulp'] },
  dresser: { name: 'Şifonyer', cat: 'depolama', w: 0.9, d: 0.45, h: 0.95, color: OAK, color2: DARK, parts: ['Gövde', 'Kulp'], surface: true, model: 'drawers' },
  bookshelf: { name: 'Kitaplık', cat: 'depolama', w: 0.8, d: 0.3, h: 1.9, color: OAK, surface: true },
  lowShelf: { name: 'Alçak kitaplık', cat: 'depolama', w: 1.2, d: 0.35, h: 0.8, color: WHITE, surface: true, model: 'bookshelf' },
  wallShelf: { name: 'Duvar rafı', cat: 'depolama', w: 0.9, d: 0.24, h: 0.04, y: 1.5, color: OAK, wall: true, surface: true },
  sideboard: { name: 'Konsol', cat: 'depolama', w: 1.6, d: 0.42, h: 0.8, color: WALNUT, color2: DARK, parts: ['Gövde', 'Ayak'], surface: true, model: 'tvUnit' },
  cubeShelf: { name: 'Küp raf', cat: 'depolama', w: 1.12, d: 0.36, h: 1.12, color: WHITE, color2: '#b8695a', parts: ['Gövde', 'Kutular'], surface: true },
  ladderShelf: { name: 'Merdiven raf', cat: 'depolama', w: 0.65, d: 0.42, h: 1.8, color: OAK, color2: DARK, parts: ['Raflar', 'İskelet'] },
  shoeRack: { name: 'Ayakkabılık', cat: 'depolama', w: 0.8, d: 0.3, h: 0.5, color: OAK, color2: DARK, parts: ['Raflar', 'İskelet'], surface: true },
  coatRack: { name: 'Ayaklı askılık', cat: 'depolama', w: 0.5, d: 0.5, h: 1.75, color: WALNUT },

  desk: { name: 'Çalışma masası', cat: 'masa', w: 1.4, d: 0.65, h: 0.74, color: OAK, color2: DARK, parts: ['Tabla', 'Ayak'], surface: true, open: true },
  table: { name: 'Yemek masası', cat: 'masa', w: 1.4, d: 0.8, h: 0.75, color: WALNUT, color2: WALNUT, parts: ['Tabla', 'Ayak'], surface: true, open: true, free: true },
  roundTable: { name: 'Yuvarlak masa', cat: 'masa', w: 0.9, d: 0.9, h: 0.75, color: WHITE, color2: WHITE, parts: ['Tabla', 'Ayak'], surface: true, open: true, free: true },
  coffeeTable: { name: 'Sehpa', cat: 'masa', w: 0.9, d: 0.5, h: 0.4, color: OAK, color2: DARK, parts: ['Tabla', 'Ayak'], surface: true, open: true, model: 'table', free: true },
  tvUnit: { name: 'TV ünitesi', cat: 'masa', w: 1.5, d: 0.4, h: 0.48, color: WHITE, color2: OAK, parts: ['Gövde', 'Ayak'], surface: true },
  vanity: { name: 'Makyaj masası', cat: 'masa', w: 1, d: 0.45, h: 1.4, color: WHITE, color2: OAK, parts: ['Gövde', 'Ayak ve ayna'], open: true },
  sideTable: { name: 'Yan sehpa', cat: 'masa', w: 0.45, d: 0.45, h: 0.55, color: WALNUT, color2: DARK, parts: ['Tabla', 'Ayak'], surface: true, open: true, model: 'roundTable' },
  barTable: { name: 'Bar masası', cat: 'masa', w: 0.65, d: 0.65, h: 1.05, color: OAK, color2: DARK, parts: ['Tabla', 'Ayak'], surface: true, open: true, free: true, model: 'roundTable' },

  sofa: { name: 'Kanepe', cat: 'oturma', w: 1.9, d: 0.88, h: 0.8, color: '#5d7a63', color2: OAK, parts: ['Kumaş', 'Ayak'], rest: (h) => 0.1 + h * 0.44 },
  cornerSofa: { name: 'Köşe koltuk', cat: 'oturma', w: 2.5, d: 1.6, h: 0.8, color: '#9aa09f', color2: DARK, parts: ['Kumaş', 'Ayak'], rest: (h) => 0.1 + h * 0.44 },
  armchair: { name: 'Berjer', cat: 'oturma', w: 0.8, d: 0.8, h: 0.85, color: '#d3933f', color2: OAK, parts: ['Kumaş', 'Ayak'], model: 'sofa', rest: (h) => 0.1 + h * 0.44 },
  beanbag: { name: 'Armut koltuk', cat: 'oturma', w: 0.8, d: 0.85, h: 0.8, color: '#5f7d8c', free: true, rest: (h) => h * 0.5 },
  officeChair: { name: 'Ofis sandalyesi', cat: 'oturma', w: 0.6, d: 0.6, h: 0.95, color: DARK, tucks: true, free: true },
  gamingChair: { name: 'Oyuncu koltuğu', cat: 'oturma', w: 0.68, d: 0.68, h: 1.3, color: DARK, color2: '#ff5a36', parts: ['Döşeme', 'Şerit'], tucks: true, free: true },
  chair: { name: 'Sandalye', cat: 'oturma', w: 0.45, d: 0.5, h: 0.82, color: OAK, color2: OAK, parts: ['Oturak', 'İskelet'], tucks: true, free: true },
  pouf: { name: 'Puf', cat: 'oturma', w: 0.5, d: 0.5, h: 0.4, color: '#e5a9b8', free: true, rest: (h) => h },
  barStool: { name: 'Bar taburesi', cat: 'oturma', w: 0.4, d: 0.4, h: 0.75, color: OAK, color2: DARK, parts: ['Oturak', 'Ayak'], tucks: true, free: true },

  fridge: { name: 'Buzdolabı', cat: 'mutfak', w: 0.7, d: 0.68, h: 1.85, color: '#d5d9da', color2: DARK, parts: ['Gövde', 'Kulp'] },
  counter: { name: 'Mutfak tezgâhı', cat: 'mutfak', w: 1.6, d: 0.62, h: 0.9, color: '#5d7a63', color2: WHITE, parts: ['Dolap', 'Tezgâh'], surface: true },
  stove: { name: 'Fırın ve ocak', cat: 'mutfak', w: 0.6, d: 0.62, h: 0.9, color: WHITE, color2: DARK, parts: ['Gövde', 'Kulp'] },
  washer: { name: 'Çamaşır makinesi', cat: 'mutfak', w: 0.6, d: 0.6, h: 0.85, color: WHITE, color2: '#5f7d8c', parts: ['Gövde', 'Kapak'], surface: true },
  wallCabinet: { name: 'Üst dolap', cat: 'mutfak', w: 1.6, d: 0.34, h: 0.65, y: 1.45, color: '#5d7a63', color2: OAK, parts: ['Gövde', 'Kulp'], wall: true },
  microwave: { name: 'Mikrodalga', cat: 'mutfak', w: 0.48, d: 0.36, h: 0.28, color: DARK, onTop: true },

  bulb: { name: 'Tavan ampulü', cat: 'isik', w: 0.1, d: 0.1, h: 0.35, color: DARK, ceiling: true, light: { power: 1, at: 0.12 } },
  pendant: { name: 'Sarkıt lamba', cat: 'isik', w: 0.45, d: 0.45, h: 0.8, color: '#d9694a', ceiling: true, light: { power: 1, at: 0.05 } },
  ceilingLamp: { name: 'Tavan lambası', cat: 'isik', w: 0.45, d: 0.45, h: 0.1, color: WHITE, ceiling: true, light: { power: 1.3, at: -0.5 } },
  floorLamp: { name: 'Lambader', cat: 'isik', w: 0.4, d: 0.4, h: 1.6, color: '#f3ead6', color2: DARK, parts: ['Başlık', 'Ayak'], light: { power: 0.7, at: 0.85 } },
  tableLamp: { name: 'Masa lambası', cat: 'isik', w: 0.24, d: 0.24, h: 0.42, color: '#f3ead6', color2: OAK, parts: ['Başlık', 'Ayak'], onTop: true, light: { power: 0.35, at: 0.75 }, model: 'floorLamp' },
  sconce: { name: 'Aplik', cat: 'isik', w: 0.16, d: 0.16, h: 0.26, y: 1.6, color: '#f3ead6', wall: true, light: { power: 0.35, at: 0.5 } },
  ledStrip: { name: 'LED şerit', cat: 'isik', w: 1.6, d: 0.03, h: 0.03, y: 2.2, color: WHITE, wall: true, passes: true, light: { power: 0.45, at: 0.5 } },

  rug: { name: 'Halı', cat: 'tekstil', w: 1.6, d: 2.2, h: 0.012, color: '#dcd3c0', color2: '#8d5a4a', parts: ['Zemin', 'Bordür'], flat: true },
  roundRug: { name: 'Yuvarlak halı', cat: 'tekstil', w: 1.6, d: 1.6, h: 0.012, color: '#8fa69a', color2: WHITE, parts: ['Zemin', 'Bordür'], flat: true },
  shaggyRug: { name: 'Büyük shaggy halı', cat: 'tekstil', w: 2.8, d: 2, h: 0.05, color: '#ece5d6', flat: true },
  roundShaggy: { name: 'Yuvarlak shaggy halı', cat: 'tekstil', w: 1.6, d: 1.6, h: 0.05, color: '#e5a9b8', flat: true, model: 'shaggyRug', round: true },
  bigRug: { name: 'Büyük desenli halı', cat: 'tekstil', w: 3, d: 2, h: 0.014, color: '#8d3f3a', color2: '#e8d9b5', parts: ['Zemin', 'Desen'], flat: true },
  runner: { name: 'Yolluk', cat: 'tekstil', w: 0.8, d: 2.4, h: 0.012, color: '#5f7d8c', color2: WHITE, parts: ['Zemin', 'Bordür'], flat: true, model: 'rug' },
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
  deskSet: { name: 'Kablosuz klavye ve mouse seti', cat: 'elektronik', w: 0.52, d: 0.14, h: 0.035, color: WHITE, color2: '#e5a9b8', parts: ['Klavye', 'Mouse'], onTop: true, front: true, look: [0.5, 1.1, 1] },
  keyboard: { name: 'Kablosuz klavye', cat: 'elektronik', w: 0.38, d: 0.13, h: 0.03, color: DARK, color2: '#e7e1d3', parts: ['Gövde', 'Tuşlar'], onTop: true, front: true, look: [0.5, 1.1, 1] },
  mouse: { name: 'Kablosuz mouse', cat: 'elektronik', w: 0.065, d: 0.11, h: 0.038, color: WHITE, color2: '#ff5a36', parts: ['Gövde', 'Tekerlek'], onTop: true, front: true, look: [0.5, 1.1, -1] },
  pcTower: { name: 'Bilgisayar kasası', cat: 'elektronik', w: 0.22, d: 0.45, h: 0.47, color: DARK, color2: '#7a6aa8', parts: ['Kasa', 'Fan ışığı'], onTop: true, tucks: true },
  speaker: { name: 'Hoparlör', cat: 'elektronik', w: 0.2, d: 0.24, h: 0.34, color: DARK, onTop: true },

  doorPanel: { name: 'Ahşap kapı', cat: 'dekor', w: 0.9, d: 0.07, h: 2.1, y: 0, color: '#e6dccb', color2: WHITE, parts: ['Kapı', 'Kasa'], wall: true, ground: true, door: 'swing', model: 'door' },
  doorGlass: { name: 'Camlı kapı', cat: 'dekor', w: 0.9, d: 0.07, h: 2.1, y: 0, color: WALNUT, color2: WALNUT, parts: ['Kapı', 'Kasa'], wall: true, ground: true, door: 'swing', model: 'door', glass: true },
  doorDouble: { name: 'Çift kanatlı kapı', cat: 'dekor', w: 1.5, d: 0.07, h: 2.15, y: 0, color: WHITE, color2: WHITE, parts: ['Kapı', 'Kasa'], wall: true, ground: true, door: 'swing', model: 'door', glass: true, leaves: 2 },
  doorBarn: { name: 'Sürgülü ahşap kapı', cat: 'dekor', w: 1.1, d: 0.08, h: 2.2, y: 0, color: OAK, color2: DARK, parts: ['Kapı', 'Ray'], wall: true, ground: true, door: 'slide' },
  wallClock: { name: 'Duvar saati', cat: 'dekor', w: 0.34, d: 0.04, h: 0.34, y: 1.7, color: WHITE, color2: DARK, parts: ['Kadran', 'Çerçeve'], wall: true },
  vase: { name: 'Çiçekli vazo', cat: 'dekor', w: 0.22, d: 0.22, h: 0.42, color: '#e5a9b8', color2: '#5f7d8c', parts: ['Çiçek', 'Vazo'], onTop: true },
  roomDivider: { name: 'Paravan', cat: 'dekor', w: 1.5, d: 0.3, h: 1.75, color: '#f3ead6', color2: WALNUT, parts: ['Kumaş', 'Çerçeve'] },
  plant: { name: 'Saksı bitkisi', cat: 'dekor', w: 0.45, d: 0.45, h: 1.2, color: '#4d7d4c', color2: '#e8e4da', parts: ['Yaprak', 'Saksı'] },
  smallPlant: { name: 'Küçük bitki', cat: 'dekor', w: 0.2, d: 0.2, h: 0.32, color: '#5c8f57', color2: '#c4694b', parts: ['Yaprak', 'Saksı'], onTop: true, model: 'plant' },
  picture: { name: 'Soyut tablo', cat: 'sanat', w: 0.6, d: 0.03, h: 0.8, y: 1.2, color: '#d9694a', color2: WALNUT, parts: ['Resim', 'Çerçeve'], wall: true },
  poster: { name: 'Kendi posterin', cat: 'sanat', w: 0.5, d: 0.025, h: 0.7, y: 1.1, color: DARK, parts: ['Çerçeve'], wall: true, model: 'artwork', upload: true, frame: 'ince' },
  posterWide: { name: 'Kendi posterin, yatay', cat: 'sanat', w: 0.9, d: 0.025, h: 0.6, y: 1.15, color: WHITE, parts: ['Çerçeve'], wall: true, model: 'artwork', upload: true, frame: 'yok' },
  artWave: { name: 'Kanagawa’nın Büyük Dalgası, Hokusai', art: 'dalga', w: 0.9, h: 0.62, color: WALNUT, frame: 'paspartu' },
  artStarry: { name: 'Yıldızlı Gece, Van Gogh', art: 'yildizli', w: 0.92, h: 0.74, color: GOLD, frame: 'klasik' },
  artSunrise: { name: 'İzlenim: Gün Doğumu, Monet', art: 'gundogumu', w: 0.8, h: 0.64, color: GOLD, frame: 'klasik' },
  artBridge: { name: 'Nilüfer Göleti ve Köprü, Monet', art: 'kopru', w: 0.7, h: 0.85, color: GOLD, frame: 'klasik' },
  artLilies: { name: 'Nilüferler, Monet', art: 'nilufer', w: 0.8, h: 0.77, color: WHITE, frame: 'ince' },
  artSunflowers: { name: 'Ayçiçekleri, Monet', art: 'aycicekleri', w: 0.66, h: 0.8, color: GOLD, frame: 'klasik' },
  artSelf: { name: 'Hasır Şapkalı Otoportre, Van Gogh', art: 'otoportre', w: 0.52, h: 0.63, color: WALNUT, frame: 'klasik' },
  artIrises: { name: 'Süsenler, Van Gogh', art: 'suseler', w: 0.84, h: 0.66, color: OAK, frame: 'ince' },
  artJatte: { name: 'Grande Jatte Adası’nda Bir Pazar, Seurat', art: 'jatte', w: 1, h: 0.77, color: WHITE, frame: 'klasik' },
  artPitcher: { name: 'Su Sürahili Genç Kadın, Vermeer', art: 'surahi', w: 0.52, h: 0.58, color: DARK, frame: 'klasik' },
  artTree: { name: 'Hayat Ağacı, Klimt', art: 'agac', w: 1.2, h: 0.67, color: GOLD, frame: 'ince' },
  artTemeraire: { name: 'Savaşan Temeraire, Turner', art: 'temeraire', w: 0.92, h: 0.7, color: GOLD, frame: 'klasik' },

  cat: { name: 'Kedi', cat: 'hayvan', w: 0.24, d: 0.42, h: 0.42, color: '#d3933f', color2: WHITE, parts: ['Tüy', 'Göğüs ve pati'], free: true, onTop: true, climbs: true },
  sleepyCat: { name: 'Uyuyan kedi', cat: 'hayvan', w: 0.42, d: 0.36, h: 0.17, color: '#6d7478', color2: WHITE, parts: ['Tüy', 'Göğüs ve pati'], free: true, onTop: true, climbs: true },
  dog: { name: 'Köpek', cat: 'hayvan', w: 0.3, d: 0.85, h: 0.68, color: '#c08f5d', color2: '#f3ead6', parts: ['Tüy', 'Göğüs ve pati'], free: true, climbs: true },
  smallDog: { name: 'Küçük köpek', cat: 'hayvan', w: 0.2, d: 0.48, h: 0.38, color: '#f2f1ec', color2: '#8a5f40', parts: ['Tüy', 'Göğüs ve pati'], free: true, climbs: true, model: 'dog' },
  aquarium: { name: 'Akvaryum', cat: 'hayvan', w: 0.8, d: 0.36, h: 0.5, color: '#ff8a3c', color2: DARK, parts: ['Balık', 'Kapak ve taban'], onTop: true },
  fishBowl: { name: 'Fanusta balık', cat: 'hayvan', w: 0.27, d: 0.27, h: 0.26, color: '#ff5a36', color2: '#c4d3dc', parts: ['Balık', 'Çakıl'], onTop: true },
  petBed: { name: 'Evcil hayvan yatağı', cat: 'hayvan', w: 0.7, d: 0.55, h: 0.2, color: '#5f7d8c', color2: '#f3ead6', parts: ['Kenar', 'Minder'], free: true, rest: (h) => h * 0.5 },
  petBowls: { name: 'Mama ve su kabı', cat: 'hayvan', w: 0.42, d: 0.2, h: 0.07, color: '#e5a9b8' },
  catTree: { name: 'Kedi ağacı', cat: 'hayvan', w: 0.55, d: 0.5, h: 1.3, color: '#dcd3c0', color2: OAK, parts: ['Peluş', 'Direk'], rest: (h) => h },

  mirror: { name: 'Boy aynası', cat: 'dekor', w: 0.5, d: 0.03, h: 1.5, y: 0.3, color: OAK, wall: true },
  radiator: { name: 'Kalorifer peteği', cat: 'dekor', w: 1, d: 0.12, h: 0.6, color: '#f4f4f1' },
  bin: { name: 'Çöp kovası', cat: 'dekor', w: 0.26, d: 0.26, h: 0.32, color: '#6d7478', tucks: true },
};

// Tabloların ortak özellikleri tek yerden gelir.
for (const def of Object.values(CATALOG)) if (def.art) Object.assign(def, { cat: 'sanat', d: 0.04, y: 1.15, parts: ['Çerçeve'], wall: true, model: 'artwork' });

export const SWATCHES = ['#f2f1ec', '#c08f5d', '#8a5f40', '#30363a', '#5f7d8c', '#5d7a63', '#d3933f', '#b8695a', '#e5a9b8', '#7a6aa8'];
export const WALL_SWATCHES = ['#f3f3ef', '#e4e7df', '#c9d6cc', '#c4d3dc', '#ecd3cd', '#e8d9b5', '#8fa69a', '#4e6470'];
export const FLOOR_SWATCHES = ['#d9b98c', '#c99f6e', '#a5744a', '#6f4a33', '#d6d3cb', '#9aa09f', '#4b4f51', '#e9e6de'];
export const BACKDROP_SWATCHES = ['#dfe7e1', '#f6bccb', '#c4d3dc', '#ecd9b0', '#b9b3cc', '#12372a', '#23282b'];
