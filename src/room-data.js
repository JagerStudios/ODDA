// Eksenler: oda merkezi (0, 0). x sola/sağa, z arkaya/öne gider. Ölçüler metre.
//   n = arka duvar (z = -derinlik/2)   s = ön duvar (z = +derinlik/2)
//   w = sol duvar  (x = -genişlik/2)   e = sağ duvar (x = +genişlik/2)
// Kapı ve pencerede offset, duvara içeriden bakınca sol köşeden olan mesafedir.

/** Yeni kullanıcının başladığı boş oda. */
export const EMPTY_ROOM = {
  step: 0,
  city: null,
  sky: { time: 'canli', weather: 'canli' },
  room: {
    width: 4,
    depth: 3.5,
    height: 2.7,
    wallColor: '#e4e7df',
    floorColor: '#c99f6e',
    floorType: 'parke',
    backdrop: null,
    openings: [],
  },
  items: [],
};

/** Giriş ekranının arkasında görünen örnek oda. Hiçbir kullanıcıya kaydedilmez. */
export const DEMO_ROOM = {
  step: 3,
  city: null,
  sky: { time: 'canli', weather: 'canli' },
  room: {
    ...EMPTY_ROOM.room,
    wallColor: '#c9d6cc',
    openings: [{ id: 'pencere', type: 'window', wall: 'n', offset: 2.2, width: 1.5, height: 1.3, sill: 0.95 }],
  },
  items: [
    { id: 'hali', type: 'rug', x: 0.5, z: 0.4, rot: 90 },
    { id: 'yatak', type: 'bed', x: -1.19, z: -0.7, rot: 0, color: '#b8695a' },
    { id: 'masa', type: 'desk', x: 1, z: -1.42, rot: 0 },
    { id: 'monitor', type: 'monitor', x: 0.9, z: -1.55, rot: 0 },
    { id: 'masa-lambasi', type: 'tableLamp', x: 1.5, z: -1.5, rot: 0 },
    { id: 'sandalye', type: 'officeChair', x: 0.95, z: -0.8, rot: 180 },
    { id: 'dolap', type: 'bookshelf', x: -1.85, z: 1.1, rot: 90 },
    { id: 'bitki', type: 'plant', x: -0.1, z: -1.5, rot: 0 },
    { id: 'tablo', type: 'picture', x: -1.985, z: -0.6, y: 1.35, rot: 90 },
    { id: 'sarkit', type: 'pendant', x: 0.2, z: 0.2, rot: 0 },
  ],
};
