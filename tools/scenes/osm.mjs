// 极简 OSM XML 解析（只取 node / way / relation 与标签），供场景生成脚本使用
import fs from 'node:fs';
export function parseOSM(file) {
  const xml = fs.readFileSync(file, 'utf8');
  const nodes = new Map(), ways = new Map(), rels = new Map();
  const tagRe = /<tag k="([^"]*)" v="([^"]*)"\s*\/>/g;
  const unesc = s => s.replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  function tags(body) { const t = {}; let m; tagRe.lastIndex = 0; while ((m = tagRe.exec(body))) t[unesc(m[1])] = unesc(m[2]); return t; }
  let m;
  const nodeRe = /<node\b([^>]*?)(\/>|>([\s\S]*?)<\/node>)/g;
  while ((m = nodeRe.exec(xml))) {
    const a = m[1], id = /\bid="(\d+)"/.exec(a)[1], lat = +/\blat="([-\d.]+)"/.exec(a)[1], lon = +/\blon="([-\d.]+)"/.exec(a)[1];
    nodes.set(id, { id, lon, lat, tags: m[3] ? tags(m[3]) : {} });
  }
  const wayRe = /<way\b([^>]*?)>([\s\S]*?)<\/way>/g;
  while ((m = wayRe.exec(xml))) {
    const id = /\bid="(\d+)"/.exec(m[1])[1], refs = [...m[2].matchAll(/<nd ref="(\d+)"/g)].map(x => x[1]);
    ways.set(id, { id, refs, tags: tags(m[2]) });
  }
  const relRe = /<relation\b([^>]*?)>([\s\S]*?)<\/relation>/g;
  while ((m = relRe.exec(xml))) {
    const id = /\bid="(\d+)"/.exec(m[1])[1];
    const members = [...m[2].matchAll(/<member type="(\w+)" ref="(\d+)" role="([^"]*)"/g)].map(x => ({ type: x[1], ref: x[2], role: x[3] }));
    rels.set(id, { id, members, tags: tags(m[2]) });
  }
  return { nodes, ways, rels };
}
// 把多段 way 首尾相连拼成闭合环（多边形关系的成员常常被切成几段）
export function assembleRings(osm, wayIds) {
  const segs = wayIds.map(id => osm.ways.get(id)).filter(Boolean).map(w => w.refs.slice());
  const rings = [];
  while (segs.length) {
    let ring = segs.shift();
    let guard = 0;
    while (ring[0] !== ring[ring.length - 1] && guard++ < 1000) {
      const end = ring[ring.length - 1];
      let i = segs.findIndex(s => s[0] === end || s[s.length - 1] === end);
      if (i < 0) break;
      let s = segs.splice(i, 1)[0]; if (s[0] !== end) s = s.reverse();
      ring = ring.concat(s.slice(1));
    }
    rings.push(ring.map(r => osm.nodes.get(r)).filter(Boolean).map(n => [n.lon, n.lat]));
  }
  return rings;
}
