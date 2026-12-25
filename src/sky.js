// Şehrin saati, güneşin yüksekliği ve hava durumu.
// Hava ve şehir araması Open-Meteo'dan gelir (anahtar gerekmez, CC BY 4.0).

export const CITIES = [
  { name: 'İstanbul', lat: 41.01, lon: 28.95, tz: 'Europe/Istanbul' },
  { name: 'Ankara', lat: 39.92, lon: 32.85, tz: 'Europe/Istanbul' },
  { name: 'İzmir', lat: 38.41, lon: 27.14, tz: 'Europe/Istanbul' },
  { name: 'Bursa', lat: 40.19, lon: 29.06, tz: 'Europe/Istanbul' },
  { name: 'Antalya', lat: 36.91, lon: 30.7, tz: 'Europe/Istanbul' },
  { name: 'Trabzon', lat: 41.01, lon: 39.73, tz: 'Europe/Istanbul' },
];

export const WEATHER_NAMES = {
  acik: 'Açık', bulutlu: 'Parçalı bulutlu', kapali: 'Kapalı', sis: 'Sisli', yagmur: 'Yağmurlu', kar: 'Karlı', firtina: 'Fırtınalı',
};
const CLOUD = { acik: 0.05, bulutlu: 0.45, kapali: 0.9, sis: 0.85, yagmur: 0.95, kar: 0.85, firtina: 1 };

/** WMO hava kodunu uygulamadaki türlere çevirir. */
export function weatherKind(code) {
  if (code <= 1) return 'acik';
  if (code === 2) return 'bulutlu';
  if (code === 3) return 'kapali';
  if (code === 45 || code === 48) return 'sis';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'kar';
  if (code >= 95) return 'firtina';
  if (code >= 51 && code <= 82) return 'yagmur';
  return 'kapali';
}

async function getJson(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export async function searchCity(query) {
  const q = new URLSearchParams({ name: query, count: '6', language: 'tr', format: 'json' });
  const data = await getJson(`https://geocoding-api.open-meteo.com/v1/search?${q}`);
  return (data.results ?? []).map((r) => ({
    name: r.name,
    detail: [r.admin1 !== r.name && r.admin1, r.country].filter(Boolean).join(', '),
    lat: r.latitude,
    lon: r.longitude,
    tz: r.timezone,
  }));
}

export async function fetchWeather(city) {
  const q = new URLSearchParams({ latitude: city.lat, longitude: city.lon, current: 'temperature_2m,weather_code', timezone: 'auto' });
  const { current } = await getJson(`https://api.open-meteo.com/v1/forecast?${q}`);
  if (!Number.isFinite(current?.weather_code)) throw new Error('Eksik yanıt');
  return { kind: weatherKind(current.weather_code), temp: Math.round(current.temperature_2m) };
}

/** Güneşin ufuktan yüksekliği (derece) ve öğleden önce mi olduğu. */
export function sunAt(date, lat, lon) {
  const r = Math.PI / 180;
  const n = date.getTime() / 86400000 + 2440587.5 - 2451545;
  const g = (357.529 + 0.98560028 * n) * r;
  const q = 280.459 + 0.98564736 * n;
  const L = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * r;
  const tilt = 23.439 * r;
  const ra = Math.atan2(Math.cos(tilt) * Math.sin(L), Math.cos(L));
  const dec = Math.asin(Math.sin(tilt) * Math.sin(L));
  const sidereal = (18.697374558 + 24.06570982441908 * n) * 15 + lon;
  const raw = sidereal * r - ra;
  const hour = Math.atan2(Math.sin(raw), Math.cos(raw)); // -pi..pi, 0 = güneş tepede
  const alt = Math.asin(Math.sin(lat * r) * Math.sin(dec) + Math.cos(lat * r) * Math.cos(dec) * Math.cos(hour));
  return { altitude: alt / r, hour: hour / r };
}

function season(date, lat) {
  const m = date.getUTCMonth();
  const north = m === 11 || m < 2 ? 'kis' : m < 5 ? 'ilkbahar' : m < 8 ? 'yaz' : 'sonbahar';
  if (lat >= 0) return north;
  return { kis: 'yaz', yaz: 'kis', ilkbahar: 'sonbahar', sonbahar: 'ilkbahar' }[north];
}

const PRESETS = {
  sabah: { altitude: 14, hour: -60 },
  ogle: { altitude: 48, hour: 5 },
  aksam: { altitude: -3, hour: 88 },
  gece: { altitude: -35, hour: 150 },
};
const smooth = (v, lo, hi) => {
  const t = Math.min(1, Math.max(0, (v - lo) / (hi - lo)));
  return t * t * (3 - 2 * t);
};

/** Sahnenin ışığını ve pencere manzarasını belirleyen her şey. */
export function describeSky({ city, sky, weather, now = new Date() }) {
  const lat = city?.lat ?? 41;
  const lon = city?.lon ?? -now.getTimezoneOffset() / 4;
  const sun = PRESETS[sky.time] ?? sunAt(now, lat, lon);
  const kind = sky.weather === 'canli' ? weather?.kind ?? 'acik' : sky.weather;
  const s = season(now, lat);
  const { altitude } = sun;
  return {
    altitude,
    hour: sun.hour,
    day: smooth(altitude, -5, 10),
    golden: smooth(altitude, -9, 0) * (1 - smooth(altitude, 4, 18)),
    phase: altitude < -5 ? 'Gece' : altitude < 7 ? (sun.hour < 0 ? 'Şafak' : 'Akşam') : 'Gündüz',
    kind,
    cloud: CLOUD[kind],
    season: s,
    snowy: kind === 'kar' || s === 'kis',
    clock: new Intl.DateTimeFormat('tr', { hour: '2-digit', minute: '2-digit', timeZone: city?.tz }).format(now),
    temp: weather?.temp ?? null,
  };
}
