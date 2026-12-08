#!/usr/bin/env node
/* 3D 游览场景生成：把真实地理数据烘成浏览器可直接读的小文件
 * ------------------------------------------------------------------
 * 输入（都可公开下载，见 README「3D 场景数据」）：
 *   --osm  目录：westlake_rel.xml（西湖水面多边形 relation 2308774 的 /full）与每个场景的 <id>.xml（OSM API map 调用）
 *   --dem  目录：AWS Terrain Tiles（terrarium 编码）的 z13 区域瓦片与 z15 场景瓦片，文件名 z_x_y.png
 * 输出到 assets/scenes/：
 *   region.png / region.json   约 28 km 见方的远景地形（群山轮廓）
 *   <id>/height.png            近景地形，1280 m 见方，513×513，RG 两通道 16 位高度，B 通道标记湖中的岛与堤
 *   <id>/mask.png              1024×1024：R 水面  G 道路  B 建筑  A 桥面/码头
 *   <id>/scene.json            局部坐标系下的建筑、桥、树、地标、出生点
 * 局部坐标：以场景中心（WGS-84）为原点，x 向东、z 向南（three.js 习惯），单位米；水面高度为 0。
 *
 * 依赖 sharp（npm i sharp）。用法：
 *   NODE_PATH=/path/to/node_modules node tools/scenes/build.mjs --osm raw/osm --dem raw/dem
 */
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
import { load, ROOT } from '../_load.mjs';
import { parseOSM, assembleRings } from './osm.mjs';
const require = createRequire(import.meta.url);
const sharp = require('sharp');

const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, arr) => (v.startsWith('--') ? a.concat([[v.slice(2), arr[i + 1]]]) : a), []));
const OSM_DIR = args.osm, DEM_DIR = args.dem, OUT = path.join(ROOT, 'assets/scenes');
const only = args.only ? args.only.split(',') : null;
const WM = load();
const LAKE_LEVEL = 7.2;               // 西湖常水位（米，黄海高程约 7.15）
const HALF = 640, HN = 513, MN = 1024;  // 近景半径、高度网格、掩膜分辨率
fs.mkdirSync(OUT, { recursive: true });

/* ---------------- DEM ---------------- */
const demCache = new Map();
async function demTile(z, x, y) {
  const k = `${z}_${x}_${y}`; if (demCache.has(k)) return demCache.get(k);
  const f = path.join(DEM_DIR, k + '.png'); let v = null;
  if (fs.existsSync(f)) { const { data, info } = await sharp(f).removeAlpha().raw().toBuffer({ resolveWithObject: true }); v = { data, w: info.width }; }
  demCache.set(k, v); return v;
}
function mercPx(lon, lat, z) { const n = 2 ** z * 256, s = Math.sin(lat * Math.PI / 180); return [(lon + 180) / 360 * n, (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n]; }
async function demAt(lon, lat, z) {
  const [px, py] = mercPx(lon, lat, z); const x0 = Math.floor(px - 0.5), y0 = Math.floor(py - 0.5), fx = px - 0.5 - x0, fy = py - 0.5 - y0;
  const v = async (X, Y) => { const t = await demTile(z, Math.floor(X / 256), Math.floor(Y / 256)); if (!t) return null; const i = ((Y & 255) * 256 + (X & 255)) * 3; return t.data[i] * 256 + t.data[i + 1] + t.data[i + 2] / 256 - 32768; };
  const a = await v(x0, y0), b = await v(x0 + 1, y0), c = await v(x0, y0 + 1), d = await v(x0 + 1, y0 + 1);
  if ([a, b, c, d].some(q => q == null)) return null;
  return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy;
}
async function dem(lon, lat) { return (await demAt(lon, lat, 15)) ?? (await demAt(lon, lat, 13)) ?? LAKE_LEVEL; }

/* ---------------- 栅格化 ---------------- */
async function raster(body, N) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${N}" height="${N}" viewBox="0 0 ${N} ${N}" shape-rendering="geometricPrecision"><rect width="${N}" height="${N}" fill="#000"/>${body}</svg>`;
  const { data } = await sharp(Buffer.from(svg)).greyscale().raw().toBuffer({ resolveWithObject: true });
  return data;   // N*N, 0..255
}
function boxBlur(src, N, r, passes = 2) {
  let a = Float32Array.from(src), b = new Float32Array(N * N);
  for (let p = 0; p < passes; p++) {
    for (let y = 0; y < N; y++) { let s = 0; for (let x = -r; x <= r; x++) s += a[y * N + Math.min(N - 1, Math.max(0, x))]; for (let x = 0; x < N; x++) { b[y * N + x] = s / (2 * r + 1); s += a[y * N + Math.min(N - 1, x + r + 1)] - a[y * N + Math.max(0, x - r)]; } }
    for (let x = 0; x < N; x++) { let s = 0; for (let y = -r; y <= r; y++) s += b[Math.min(N - 1, Math.max(0, y)) * N + x]; for (let y = 0; y < N; y++) { a[y * N + x] = s / (2 * r + 1); s += b[Math.min(N - 1, y + r + 1) * N + x] - b[Math.max(0, y - r) * N + x]; } }
  }
  return a;
}
// 到水面的距离（米），近似欧氏距离（两遍 chamfer）
function distanceToWater(water, N, mpp) {
  const INF = 1e9, d = new Float32Array(N * N);
  for (let i = 0; i < N * N; i++) d[i] = water[i] > 127 ? 0 : INF;
  const a = 1, b = Math.SQRT2;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x; if (!d[i]) continue; let v = d[i];
    if (x > 0) v = Math.min(v, d[i - 1] + a); if (y > 0) { v = Math.min(v, d[i - N] + a); if (x > 0) v = Math.min(v, d[i - N - 1] + b); if (x < N - 1) v = Math.min(v, d[i - N + 1] + b); } d[i] = v; }
  for (let y = N - 1; y >= 0; y--) for (let x = N - 1; x >= 0; x--) { const i = y * N + x; let v = d[i];
    if (x < N - 1) v = Math.min(v, d[i + 1] + a); if (y < N - 1) { v = Math.min(v, d[i + N] + a); if (x < N - 1) v = Math.min(v, d[i + N + 1] + b); if (x > 0) v = Math.min(v, d[i + N - 1] + b); } d[i] = v; }
  for (let i = 0; i < N * N; i++) d[i] *= mpp;
  return d;
}

/* ---------------- 西湖水面 ---------------- */
const lakeOSM = parseOSM(path.join(OSM_DIR, 'westlake_rel.xml'));
const lakeRel = lakeOSM.rels.get('2308774');
const lakeOuter = assembleRings(lakeOSM, lakeRel.members.filter(m => m.role === 'outer').map(m => m.ref));
const lakeInner = assembleRings(lakeOSM, lakeRel.members.filter(m => m.role === 'inner').map(m => m.ref));
console.log('西湖：外环', lakeOuter.length, '内环（岛与堤）', lakeInner.length);

function makeFrame(lon0, lat0) {
  const kx = 111320 * Math.cos(lat0 * Math.PI / 180), ky = 110540;
  return {
    lon0, lat0,
    toXZ: (lon, lat) => [(lon - lon0) * kx, -(lat - lat0) * ky],
    toLL: (x, z) => [lon0 + x / kx, lat0 - z / ky]
  };
}
const ringPath = (rings, toPx) => rings.map(r => 'M' + r.map(p => toPx(p).map(v => v.toFixed(2)).join(' ')).join('L') + 'Z').join('');
const polyArea = pts => { let s = 0; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };

/* ---------------- 远景地形（一次） ---------------- */
async function buildRegion() {
  const W = 512, H = 448, lonA = 120.020, lonB = 120.265, latA = 30.140, latB = 30.350;  // 约 23.5 × 23.3 km
  const toPx = ([lon, lat]) => [(lon - lonA) / (lonB - lonA) * W, (latB - lat) / (latB - latA) * H];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="${W}" height="${H}"/><path fill="#fff" fill-rule="evenodd" d="${ringPath(lakeOuter.concat(lakeInner), toPx)}"/></svg>`;
  const { data: water } = await sharp(Buffer.from(svg)).greyscale().raw().toBuffer({ resolveWithObject: true });
  const out = Buffer.alloc(W * H * 3);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const lon = lonA + (x + 0.5) / W * (lonB - lonA), lat = latB - (y + 0.5) / H * (latB - latA);
    let h = ((await demAt(lon, lat, 13)) ?? LAKE_LEVEL) - LAKE_LEVEL;
    if (water[y * W + x] > 127) h = -6; else h = Math.max(h, 0.4);
    const v = Math.round(Math.max(0, Math.min(65535, (h + 16) * 128)));     // -16 .. +496 m，1/128 m 精度
    out[(y * W + x) * 3] = v >> 8; out[(y * W + x) * 3 + 1] = v & 255;
  }
  await sharp(out, { raw: { width: W, height: H, channels: 3 } }).png({ compressionLevel: 9 }).toFile(path.join(OUT, 'region.png'));
  fs.writeFileSync(path.join(OUT, 'region.json'), JSON.stringify({ w: W, h: H, bounds: [lonA, latA, lonB, latB], encode: 'h = (R*256+G)/128 - 16', lakeLevel: LAKE_LEVEL }));
  console.log('远景地形', W + '×' + H);
}

/* ---------------- 每个场景 ---------------- */
const ROAD_W = { footway: 3, path: 2, steps: 3, pedestrian: 6, cycleway: 3, service: 5, living_street: 6, residential: 7, unclassified: 7, tertiary: 10, secondary: 12, primary: 16, track: 3 };
async function buildScene(sc) {
  const wgs = WM.geo.gcj2wgs(sc.center), F = makeFrame(wgs[0], wgs[1]);
  const osm = parseOSM(path.join(OSM_DIR, sc.id + '.xml'));
  const mpp = 2 * HALF / MN;                                   // 每像素米数
  const toPx = ([lon, lat]) => { const [x, z] = F.toXZ(lon, lat); return [(x + HALF) / mpp, (z + HALF) / mpp]; };
  const wayPts = w => w.refs.map(r => osm.nodes.get(r)).filter(Boolean).map(n => [n.lon, n.lat]);
  const closed = w => w.refs.length > 3 && w.refs[0] === w.refs[w.refs.length - 1];

  // 水面：西湖（含岛）+ 本地小水塘
  let ponds = '';
  for (const w of osm.ways.values()) {
    const t = w.tags;
    if (closed(w) && (t.natural === 'water' || t.water || t.landuse === 'reservoir' || t.landuse === 'basin') && !lakeRel.members.some(m => m.ref === w.id))
      ponds += `<path fill="#fff" d="${ringPath([wayPts(w)], toPx)}"/>`;
  }
  const water = await raster(`<path fill="#fff" fill-rule="evenodd" d="${ringPath(lakeOuter.concat(lakeInner), toPx)}"/>${ponds}`, MN);

  // 道路、桥、码头、建筑
  let roads = '', decks = '', builds = '';
  const bridges = [], buildings = [], piers = [];
  for (const w of osm.ways.values()) {
    const t = w.tags, pts = wayPts(w); if (pts.length < 2) continue;
    const d = 'M' + pts.map(p => toPx(p).map(v => v.toFixed(2)).join(' ')).join('L');
    const wid = ROAD_W[t.highway];
    if (t.bridge && t.bridge !== 'no' && t.highway) {
      const bw = Math.max(3, wid || 4);
      decks += `<path d="${d}" fill="none" stroke="#fff" stroke-width="${(bw / mpp).toFixed(2)}" stroke-linecap="butt" stroke-linejoin="round"/>`;
      const xz = pts.map(p => F.toXZ(p[0], p[1]));
      const len = xz.reduce((s, p, i) => i ? s + Math.hypot(p[0] - xz[i - 1][0], p[1] - xz[i - 1][1]) : 0, 0);
      const near = xz.some(p => Math.abs(p[0]) < HALF && Math.abs(p[1]) < HALF);
      if (near && len > 6) bridges.push({ name: t.name || '', pts: xz.map(p => p.map(v => +v.toFixed(2))), width: bw, len: +len.toFixed(1), road: !!(t.highway && /^(secondary|primary|tertiary|unclassified|residential|service)$/.test(t.highway)) });
    } else if (wid && t.area !== 'yes') {
      roads += `<path d="${d}" fill="none" stroke="#fff" stroke-width="${(wid / mpp).toFixed(2)}" stroke-linecap="round" stroke-linejoin="round"/>`;
    }
    if (t.man_made === 'pier') {
      if (closed(w)) decks += `<path d="${d}Z" fill="#fff"/>`; else decks += `<path d="${d}" fill="none" stroke="#fff" stroke-width="${(3 / mpp).toFixed(2)}"/>`;
      piers.push(pts.map(p => F.toXZ(p[0], p[1]).map(v => +v.toFixed(2))));
    }
    if (t.building && closed(w)) {
      const xz = pts.slice(0, -1).map(p => F.toXZ(p[0], p[1]).map(v => +v.toFixed(2)));
      if (xz.some(p => Math.abs(p[0]) < HALF && Math.abs(p[1]) < HALF)) {
        builds += `<path d="${d}Z" fill="#fff"/>`;
        const lv = parseFloat(t['building:levels']) || 0;
        buildings.push({ name: t.name || '', pts: xz, levels: lv, historic: !!t.historic, area: Math.abs(polyArea(xz)) });
      }
    }
  }
  const road = await raster(roads, MN), deck = await raster(decks, MN), bmask = await raster(builds, MN);
  // 湖内陆地（岛与堤）：在西湖外环之内、又不是水面的地方——用来做「筑堤」动画
  const outerArea = await raster(`<path fill="#fff" d="${ringPath(lakeOuter, toPx)}"/>`, MN);
  const inner = new Uint8Array(MN * MN); for (let k = 0; k < MN * MN; k++) inner[k] = outerArea[k] > 127 && water[k] < 128 ? 255 : 0;

  const distLake = distanceToWater(water, MN, mpp);
  // 高度：DEM − 常水位；水面压到湖底；岸边用模糊过的水陆掩膜做缓坡
  const soft = boxBlur(Array.from(water, v => v / 255), MN, 2, 2);       // 0 陆 … 1 水
  const hh = new Float32Array(HN * HN);
  for (let j = 0; j < HN; j++) for (let i = 0; i < HN; i++) {
    const x = -HALF + i * (2 * HALF / (HN - 1)), z = -HALF + j * (2 * HALF / (HN - 1));
    const [lon, lat] = F.toLL(x, z);
    const land = (await dem(lon, lat)) - LAKE_LEVEL;
    const mx = Math.min(MN - 1, Math.max(0, Math.floor((x + HALF) / mpp))), mz = Math.min(MN - 1, Math.max(0, Math.floor((z + HALF) / mpp)));
    const w = soft[mz * MN + mx], isWater = water[mz * MN + mx] > 127;
    const inLake = outerArea[mz * MN + mx] > 127;
    // 岛与堤：SRTM 在细窄陆地上不准，统一压成高出水面 0.9–1.4 米的平地
    // 湖岸 80 米以内的平地：SRTM 30 米网格在这里常把树冠和楼顶算成地面，按离水距离压低
    const near = distLake ? distLake[mz * MN + mx] : 999;
    const flatCap = near < 80 ? 1.2 + near * 0.06 : Infinity;
    const top = inLake ? Math.min(1.4, Math.max(0.9, land)) : Math.max(0.9, Math.min(land, flatCap));
    const ss = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
    // 岸线落在真实的水陆分界上：陆地一侧只做一道矮坡，水一侧再往下沉
    hh[j * HN + i] = isWater ? -0.25 - 2.35 * ss(0.5, 0.95, w) : Math.max(0.25, top * (1 - 0.7 * ss(0.3, 0.75, w)));
  }
  // 小范围平滑，去掉 SRTM 在平地上的颗粒
  const hs = boxBlur(hh, HN, 1, 1);
  for (let k = 0; k < HN * HN; k++) if (hh[k] > 6) hs[k] = hh[k] * 0.5 + hs[k] * 0.5;
  const hbuf = Buffer.alloc(HN * HN * 3);
  const innerSoft = boxBlur(Array.from(inner, v => v / 255), MN, 3, 1);
  for (let j = 0; j < HN; j++) for (let i = 0; i < HN; i++) {
    const k = j * HN + i, v = Math.round(Math.max(0, Math.min(65535, (hs[k] + 16) * 512)));
    const mx = Math.min(MN - 1, Math.round(i / (HN - 1) * (MN - 1))), mz = Math.min(MN - 1, Math.round(j / (HN - 1) * (MN - 1)));
    hbuf[k * 3] = v >> 8; hbuf[k * 3 + 1] = v & 255; hbuf[k * 3 + 2] = Math.round(Math.min(1, innerSoft[mz * MN + mx] * 1.6) * 255);
  }
  const dir = path.join(OUT, sc.id); fs.mkdirSync(dir, { recursive: true });
  await sharp(hbuf, { raw: { width: HN, height: HN, channels: 3 } }).png({ compressionLevel: 9 }).toFile(path.join(dir, 'height.png'));

  const mbuf = Buffer.alloc(MN * MN * 4);
  for (let k = 0; k < MN * MN; k++) { mbuf[k * 4] = water[k]; mbuf[k * 4 + 1] = road[k]; mbuf[k * 4 + 2] = bmask[k]; mbuf[k * 4 + 3] = deck[k]; }
  await sharp(mbuf, { raw: { width: MN, height: MN, channels: 4 } }).png({ compressionLevel: 9 }).toFile(path.join(dir, 'mask.png'));

  // 树：近水种柳，其余是常绿阔叶（香樟一类）、松与落叶树
  const dist = distanceToWater(water, MN, mpp);
  let seed = 1234 + sc.id.length * 97; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const trees = [], TR = 600;
  for (let z = -TR; z < TR; z += 6.5) for (let x = -TR; x < TR; x += 6.5) {
    const px = x + (rnd() - 0.5) * 5.5, pz = z + (rnd() - 0.5) * 5.5;
    const mx = Math.floor((px + HALF) / mpp), mz = Math.floor((pz + HALF) / mpp); if (mx < 2 || mz < 2 || mx >= MN - 2 || mz >= MN - 2) continue;
    const k = mz * MN + mx;
    if (water[k] > 100 || deck[k] > 60 || bmask[k] > 30) continue;
    let nearRoad = false; for (let dy = -2; dy <= 2 && !nearRoad; dy++) for (let dx = -2; dx <= 2; dx++) { if (road[k + dy * MN + dx] > 60) { nearRoad = true; break; } }
    let nearB = false; for (let dy = -4; dy <= 4 && !nearB; dy += 2) for (let dx = -4; dx <= 4; dx += 2) { if (bmask[k + dy * MN + dx] > 30) { nearB = true; break; } }
    if (nearRoad || nearB) continue;
    const dw = dist[k];
    if (dw >= 2 && dw <= 7.5) { if (rnd() < 0.62) trees.push([+px.toFixed(1), +pz.toFixed(1), 0, +(0.85 + rnd() * 0.35).toFixed(2), Math.round(rnd() * 360), inner[k] ? 1 : 0]); }
    else if (dw > 7.5 && rnd() < 0.36) { const r = rnd(); trees.push([+px.toFixed(1), +pz.toFixed(1), r < 0.62 ? 1 : r < 0.84 ? 2 : 3, +(0.75 + rnd() * 0.5).toFixed(2), Math.round(rnd() * 360), inner[k] ? 1 : 0]); }
  }

  // 出生点：吸附到最近的可走位置（陆地或桥面）
  function snap(gcj) {
    const w = WM.geo.gcj2wgs(gcj), [x, z] = F.toXZ(w[0], w[1]);
    const ok = (px, pz) => {
      const mx = Math.floor((px + HALF) / mpp), mz = Math.floor((pz + HALF) / mpp), k = mz * MN + mx;
      if (!((water[k] < 100 || deck[k] > 120) && bmask[k] < 30)) return false;
      // 离建筑至少 5 米，免得站到屋檐下
      const r = Math.ceil(5 / mpp);
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { if (dx * dx + dy * dy > r * r) continue; if (bmask[k + dy * MN + dx] > 30) return false; }
      return true;
    };
    if (ok(x, z)) return [+x.toFixed(2), +z.toFixed(2)];
    for (let r = 1; r < 120; r += 1) for (let a = 0; a < 24; a++) { const px = x + Math.cos(a / 24 * 6.283) * r, pz = z + Math.sin(a / 24 * 6.283) * r; if (ok(px, pz)) return [+px.toFixed(2), +pz.toFixed(2)]; }
    return [+x.toFixed(2), +z.toFixed(2)];
  }
  const toLocal = gcj => { const w = WM.geo.gcj2wgs(gcj); return F.toXZ(w[0], w[1]).map(v => +v.toFixed(2)); };
  const sceneJson = {
    id: sc.id, origin: [+wgs[0].toFixed(7), +wgs[1].toFixed(7)], half: HALF, heightN: HN, maskN: MN,
    heightEncode: 'h = (R*256+G)/512 - 16', lakeLevel: LAKE_LEVEL,
    start: snap(sc.start.at), look: toLocal(sc.start.look),
    hotspots: sc.hotspots.map(h => ({ id: h.id, at: h.far ? toLocal(h.at) : snap(h.at) })),
    landmarks: {
      leifeng: F.toXZ(120.1450125, 30.2338837).map(v => +v.toFixed(1)), baochu: F.toXZ(120.1433748, 30.2633417).map(v => +v.toFixed(1)),
      santan: F.toXZ(120.1396275, 30.2392285).map(v => +v.toFixed(1)), huxinting: F.toXZ(120.13966, 30.24859).map(v => +v.toFixed(1)),
      baochuH: +((await dem(120.1433748, 30.2633417)) - LAKE_LEVEL).toFixed(1), leifengH: +((await dem(120.1450125, 30.2338837)) - LAKE_LEVEL).toFixed(1)
    },
    bridges, piers, buildings: buildings.sort((a, b) => b.area - a.area).slice(0, 160).map(b => ({ name: b.name, pts: b.pts, levels: b.levels, historic: b.historic })),
    trees
  };
  fs.writeFileSync(path.join(dir, 'scene.json'), JSON.stringify(sceneJson));
  const kb = f => Math.round(fs.statSync(path.join(dir, f)).size / 1024) + 'KB';
  console.log(sc.id.padEnd(10), 'height', kb('height.png'), 'mask', kb('mask.png'), 'scene', kb('scene.json'), '| 桥', bridges.length, '建筑', buildings.length, '树', trees.length, '| 出生点', sceneJson.start.join(','));
}

if (!only || only.includes('region')) await buildRegion();
for (const sc of WM.scenes) if (!only || only.includes(sc.id)) await buildScene(sc);
