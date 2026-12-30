// Generates apps/api/src/db/seed-routes.json from OSM bike routing and SRTM
// elevation. Run with: node scripts/generate-routes.mjs
// Route data attribution: © OpenStreetMap contributors (ODbL).
import fs from 'node:fs';

const ROUTES = [
  {
    slug: 'third-ring-loop',
    name: '三环环线',
    description: '沿北京三环绕行一圈，感受城市脉搏。',
    routeType: 'urban',
    difficulty: 'easy',
    region: 'beijing',
    tags: ['城市', '平坦', '热门'],
    scenery: ['urban'],
    isPopular: true,
    sceneryRating: 3.5,
    speedKmh: 18,
    start: { name: '三元桥', lat: 39.9597061, lng: 116.4514799 },
    end: { name: '三元桥', lat: 39.9597061, lng: 116.4514799 },
    waypoints: [
      { name: '国贸桥', lat: 39.9070938, lng: 116.4556316 },
      { name: '刘家窑桥', lat: 39.8561969, lng: 116.4162124 },
      { name: '六里桥', lat: 39.8786861, lng: 116.2968997 },
      { name: '紫竹桥', lat: 39.9413944, lng: 116.3038552 },
      { name: '马甸桥', lat: 39.9668285, lng: 116.3758342 },
      { name: '安贞桥', lat: 39.9675012, lng: 116.4009974 },
    ],
  },
  {
    slug: 'second-ring-moat',
    name: '二环护城河',
    description: '沿二环护城河慢骑，穿过老城与城门。',
    routeType: 'scenic',
    difficulty: 'easy',
    region: 'beijing',
    tags: ['历史', '文化', '平坦'],
    scenery: ['cultural', 'urban'],
    isPopular: true,
    sceneryRating: 4.2,
    speedKmh: 17,
    start: { name: '西直门', lat: 39.9392172, lng: 116.3492348 },
    end: { name: '西直门', lat: 39.9392172, lng: 116.3492348 },
    waypoints: [
      { name: '德胜门', lat: 39.9479367, lng: 116.3726552 },
      { name: '东直门', lat: 39.9400378, lng: 116.4294829 },
      { name: '建国门', lat: 39.9071594, lng: 116.4292321 },
      { name: '永定门', lat: 39.8710543, lng: 116.3931127 },
      { name: '广安门', lat: 39.8802452, lng: 116.3382518 },
    ],
  },
  {
    slug: 'olympic-forest-loop',
    name: '奥林匹克森林公园环线',
    description: '城市绿肺里的轻松环线，适合休闲骑与亲子骑行。',
    routeType: 'leisure',
    difficulty: 'easy',
    region: 'beijing',
    tags: ['自然', '休闲', '短途'],
    scenery: ['nature'],
    isPopular: true,
    sceneryRating: 4.5,
    speedKmh: 14,
    start: { name: '洼里南口', lat: 40.0010633, lng: 116.3888395 },
    end: { name: '洼里南口', lat: 40.0010633, lng: 116.3888395 },
    waypoints: [
      { name: '奥林匹克森林公园', lat: 40.0207203, lng: 116.3849388 },
      { name: '林萃桥', lat: 40.0206001, lng: 116.3667905 },
      { name: '仰山桥', lat: 40.0209833, lng: 116.4024547 },
    ],
  },
  {
    slug: 'changan-avenue',
    name: '长安街东西贯穿',
    description: '从五棵松到四惠，沿长安街穿过北京中轴线。',
    routeType: 'urban',
    difficulty: 'easy',
    region: 'beijing',
    tags: ['地标', '城市', '夜景'],
    scenery: ['urban', 'cultural'],
    isPopular: false,
    sceneryRating: 4.0,
    speedKmh: 18,
    start: { name: '五棵松', lat: 39.9062214, lng: 116.2680336 },
    end: { name: '四惠', lat: 39.9075722, lng: 116.4893819 },
    waypoints: [
      { name: '天安门', lat: 39.9073590, lng: 116.3912630 },
      { name: '国贸', lat: 39.9070164, lng: 116.4556474 },
    ],
  },
  {
    slug: 'miaofengshan-climb',
    name: '妙峰山爬坡',
    description: '北京经典爬坡路线，从军庄一路爬向妙峰山。',
    routeType: 'training',
    difficulty: 'hard',
    region: 'beijing',
    tags: ['爬坡', '挑战', '风景'],
    scenery: ['nature'],
    isPopular: true,
    sceneryRating: 4.3,
    speedKmh: 13,
    start: { name: '军庄', lat: 39.9924247, lng: 116.0899440 },
    end: { name: '妙峰山', lat: 40.0725951, lng: 116.0141011 },
    waypoints: [
      { name: '妙峰山镇', lat: 39.9742713, lng: 116.0436058 },
      { name: '涧沟村', lat: 40.0632003, lng: 116.0332854 },
    ],
  },
  {
    slug: 'shougang-yongding',
    name: '首钢园-永定河',
    description: '工业风与河景的碰撞，沿永定河一路骑到卢沟桥。',
    routeType: 'scenic',
    difficulty: 'medium',
    region: 'beijing',
    tags: ['工业风', '河景', '摄影'],
    scenery: ['urban', 'nature'],
    isPopular: false,
    sceneryRating: 4.1,
    speedKmh: 16,
    start: { name: '首钢园', lat: 39.8968221, lng: 116.1854863 },
    end: { name: '首钢园', lat: 39.8968221, lng: 116.1854863 },
    waypoints: [
      { name: '永定河休闲森林公园', lat: 39.8859311, lng: 116.1765329 },
      { name: '卢沟桥', lat: 39.8490260, lng: 116.2128823 },
      { name: '园博园', lat: 39.8599335, lng: 116.1949479 },
    ],
  },
];

const PI = Math.PI;
const A = 6378245.0;
const EE = 0.00669342162296594323;
function outOfChina(lng, lat) {
  return !(lng > 73.66 && lng < 135.05 && lat > 3.86 && lat < 53.55);
}
function transformLat(x, y) {
  let ret = -100.0 + 2.0 * x + 3.0 * y + 0.2 * y * y + 0.1 * x * y + 0.2 * Math.sqrt(Math.abs(x));
  ret += (20.0 * Math.sin(6.0 * x * PI) + 20.0 * Math.sin(2.0 * x * PI)) * 2.0 / 3.0;
  ret += (20.0 * Math.sin(y * PI) + 40.0 * Math.sin(y / 3.0 * PI)) * 2.0 / 3.0;
  ret += (160.0 * Math.sin(y / 12.0 * PI) + 320 * Math.sin(y * PI / 30.0)) * 2.0 / 3.0;
  return ret;
}
function transformLng(x, y) {
  let ret = 300.0 + x + 2.0 * y + 0.1 * x * x + 0.1 * x * y + 0.1 * Math.sqrt(Math.abs(x));
  ret += (20.0 * Math.sin(6.0 * x * PI) + 20.0 * Math.sin(2.0 * x * PI)) * 2.0 / 3.0;
  ret += (20.0 * Math.sin(x * PI) + 40.0 * Math.sin(x / 3.0 * PI)) * 2.0 / 3.0;
  ret += (150.0 * Math.sin(x / 12.0 * PI) + 300.0 * Math.sin(x / 30.0 * PI)) * 2.0 / 3.0;
  return ret;
}
function wgs84ToGcj02(lng, lat) {
  if (outOfChina(lng, lat)) return [lng, lat];
  let dLat = transformLat(lng - 105.0, lat - 35.0);
  let dLng = transformLng(lng - 105.0, lat - 35.0);
  const radLat = lat / 180.0 * PI;
  let magic = Math.sin(radLat);
  magic = 1 - EE * magic * magic;
  const sqrtMagic = Math.sqrt(magic);
  dLat = (dLat * 180.0) / ((A * (1 - EE)) / (magic * sqrtMagic) * PI);
  dLng = (dLng * 180.0) / (A / sqrtMagic * Math.cos(radLat) * PI);
  return [lng + dLng, lat + dLat];
}
function gcjDistance(a, b) {
  const R = 6371000;
  const dLat = (b.lat - a.lat) * PI / 180;
  const dLng = (b.lng - a.lng) * PI / 180;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * PI / 180) * Math.cos(b.lat * PI / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s));
}
function round(n, d = 6) { return Number(n.toFixed(d)); }

async function fetchJson(url, options) {
  const res = await fetch(url, options);
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res.json();
}

async function getPath(route) {
  const points = [route.start, ...route.waypoints, route.end];
  const path = points.map((p) => `${p.lng},${p.lat}`).join(';');
  const url = `https://routing.openstreetmap.de/routed-bike/route/v1/driving/${path}?overview=full&geometries=geojson&steps=false`;
  const data = await fetchJson(url, { headers: { 'User-Agent': 'ridee-refactor/0.1 (route data generation)' } });
  if (data.code !== 'Ok' || !data.routes?.[0]) throw new Error(`OSRM failed for ${route.slug}: ${data.code}`);
  return data.routes[0];
}

function sampleByDistance(points, stepM = 200) {
  const out = [];
  let acc = 0;
  let next = 0;
  let prev = null;
  for (const p of points) {
    if (!prev) { out.push({ ...p, distanceM: 0 }); prev = p; continue; }
    const d = gcjDistance(prev, p);
    acc += d;
    while (acc >= next) {
      out.push({ ...p, distanceM: next });
      next += stepM;
    }
    prev = p;
  }
  if (out[out.length - 1].distanceM < acc - 1) out.push({ ...points[points.length - 1], distanceM: acc });
  return { samples: out, totalM: acc };
}

async function getElevations(samples) {
  const results = [];
  for (let i = 0; i < samples.length; i += 100) {
    const chunk = samples.slice(i, i + 100);
    const locs = chunk.map((s) => `${s.lat},${s.lng}`).join('|');
    const data = await fetchJson(`https://api.opentopodata.org/v1/srtm30m?locations=${encodeURIComponent(locs)}`, { headers: { 'User-Agent': 'ridee-refactor/0.1' } });
    results.push(...data.results.map((r) => r.elevation));
    await new Promise((resolve) => setTimeout(resolve, 1100));
  }
  return results;
}

function elevationGain(samples) {
  // smooth 3-point moving average, then sum positive deltas over 3m
  const elev = samples.map((s) => s.elevationM);
  const sm = elev.map((_, i) => {
    const slice = elev.slice(Math.max(0, i - 1), Math.min(elev.length, i + 2));
    return slice.reduce((a, b) => a + b, 0) / slice.length;
  });
  let gain = 0;
  for (let i = 1; i < sm.length; i++) {
    const d = sm[i] - sm[i - 1];
    if (d > 3) gain += d;
  }
  return Math.round(gain);
}

const output = [];
for (const route of ROUTES) {
  process.stderr.write(`Fetching ${route.slug} ...\n`);
  const osrm = await getPath(route);
  const coords = osrm.geometry.coordinates;
  const wgsPath = coords.map(([lng, lat]) => ({ lat, lng }));
  const gcjPath = wgsPath.map((p) => {
    const [lng, lat] = wgs84ToGcj02(p.lng, p.lat);
    return { lat: round(lat), lng: round(lng) };
  });
  const { samples, totalM } = sampleByDistance(gcjPath, 200);
  let elevations = [];
  try {
    elevations = await getElevations(samples);
    process.stderr.write(`  elevation samples: ${elevations.length}\n`);
  } catch (e) {
    process.stderr.write(`  elevation failed: ${e}\n`);
  }
  const profile = samples.map((s, i) => ({
    distanceM: Math.round(s.distanceM),
    elevationM: elevations[i] == null ? null : Math.round(elevations[i]),
  })).filter((p) => p.elevationM != null);
  const elevationGainM = elevationGain(profile);
  const gcjPathSimplified = gcjPath;
  const distanceM = Math.round(totalM);
  const estimatedDurationMin = Math.round((distanceM / 1000 / route.speedKmh) * 60);
  const toPoint = (p) => {
    const [lng, lat] = wgs84ToGcj02(p.lng, p.lat);
    return { name: p.name, lat: round(lat), lng: round(lng) };
  };
  output.push({
    slug: route.slug,
    name: route.name,
    description: route.description,
    routeType: route.routeType,
    difficulty: route.difficulty,
    region: route.region,
    tags: route.tags,
    scenery: route.scenery,
    isPopular: route.isPopular,
    sceneryRating: route.sceneryRating,
    startName: route.start.name,
    endName: route.end.name,
    startPoint: toPoint(route.start),
    endPoint: toPoint(route.end),
    waypoints: route.waypoints.map(toPoint),
    path: gcjPathSimplified,
    distanceM,
    estimatedDurationMin,
    elevationGainM,
    elevationProfile: profile,
    source: 'OpenStreetMap routing (OSRM bike profile) + SRTM elevation; coordinates converted WGS84→GCJ-02',
  });
  process.stderr.write(`  ${route.slug}: ${(distanceM / 1000).toFixed(1)}km, ${estimatedDurationMin}min, gain ${elevationGainM}m, points ${gcjPathSimplified.length}\n`);
}

fs.writeFileSync('apps/api/src/db/seed-routes.json', JSON.stringify(output, null, 2));
console.log(`Wrote ${output.length} routes`);
