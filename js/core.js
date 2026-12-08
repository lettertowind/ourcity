/* 水脉地图 · 公共模块
 * 所有页面共用：地理计算、路线规划、GPX、页头页脚、点位详情、示意地图、高德加载。
 * 无构建步骤，直接以 <script> 引入；依赖 js/config.js 与 data/*.js 先加载。
 */
(function () {
  'use strict';
  var WM = window.WM = window.WM || {};

  /* ------------------------------------------------------------------ 主题色 */
  WM.theme = {
    snow:  { color: '#2D5677', deep: '#1E3B54', wash: '#DDE7EE' },
    tea:   { color: '#4A7A3A', deep: '#2F5527', wash: '#E1ECD8' },
    river: { color: '#B26F22', deep: '#7A4A12', wash: '#F3E6D1' },
    boat:  '#2E8FB3',
    ink:   '#17262C',
    seal:  '#B23A2E'
  };

  /* ------------------------------------------------------------------ DOM 小工具 */
  WM.$ = function (sel, root) { return (root || document).querySelector(sel); };
  WM.$$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  WM.esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  WM.params = function () {
    var out = {}, src = (location.search.slice(1) + '&' + location.hash.slice(1)).split('&');
    src.forEach(function (kv) { if (!kv) return; var i = kv.indexOf('='); out[decodeURIComponent(i < 0 ? kv : kv.slice(0, i))] = i < 0 ? '' : decodeURIComponent(kv.slice(i + 1)); });
    return out;
  };
  WM.reducedMotion = function () { return window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches; };

  /* ------------------------------------------------------------------ 图标 */
  var ICONS = {
    walk: '<circle cx="13" cy="4.2" r="1.9"/><path d="M9.5 21.5l2.2-6.3-2.4-2.6 1.1-5.2 3.3 1.2 1.8 3 3 1.1M10.4 7.4L7 9.2l-.8 3.3M14.6 15.2l1.3 2.4.5 3.9"/>',
    bike: '<circle cx="5.5" cy="16.5" r="3.6"/><circle cx="18.5" cy="16.5" r="3.6"/><path d="M5.5 16.5l4-8h6l3 8M9.5 8.5l3 8M8 6h3M15 6.5l.5 2"/>',
    boat: '<path d="M3 15.5h18l-2.4 4.2H5.6zM12 3.5v12M12 5.5l5.5 7H12M12 7l-4 5.5h4"/><path d="M2.5 22c1.6 0 1.6-1 3.2-1s1.6 1 3.2 1 1.6-1 3.1-1 1.6 1 3.2 1 1.6-1 3.2-1 1.5 1 3.1 1" />',
    cube: '<path d="M12 2.8l8 4.4v9.6l-8 4.4-8-4.4V7.2zM4 7.2l8 4.4 8-4.4M12 11.6v9.6"/>',
    search: '<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5.5 5.5"/>',
    close: '<path d="M5.5 5.5l13 13M18.5 5.5l-13 13"/>',
    locate: '<circle cx="12" cy="12" r="3.2"/><circle cx="12" cy="12" r="7.5"/><path d="M12 1.5v3M12 19.5v3M1.5 12h3M19.5 12h3"/>',
    fit: '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>',
    download: '<path d="M12 3.5v11M7.5 10.5l4.5 4.5 4.5-4.5M4.5 19.5h15"/>',
    doc: '<path d="M6 3h8.5L19 7.5V21H6zM14 3v5h5M9 12.5h7M9 16h7"/>',
    play: '<path d="M7 4.5v15l12.5-7.5z" fill="currentColor" stroke="none"/>',
    pause: '<path d="M7 4.5h3.6v15H7zM13.4 4.5H17v15h-3.6z" fill="currentColor" stroke="none"/>',
    prev: '<path d="M18.5 5v14L8.5 12zM6 5v14"/>',
    next: '<path d="M5.5 5v14l10-7zM18 5v14"/>',
    back: '<path d="M10.5 5.5L4 12l6.5 6.5M4.5 12H20"/>',
    arrow: '<path d="M13.5 5.5L20 12l-6.5 6.5M19.5 12H4"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.2v.6"/>',
    pin: '<path d="M12 21.5s6.5-6.2 6.5-11A6.5 6.5 0 005.5 10.5c0 4.8 6.5 11 6.5 11z"/><circle cx="12" cy="10.3" r="2.3"/>',
    film: '<rect x="3.5" y="5" width="17" height="14" rx="1.5"/><path d="M10 9.2v5.6l4.8-2.8z"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    compass: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
    snow: '<path d="M12 2.5v19M3.8 7.2l16.4 9.6M20.2 7.2L3.8 16.8M12 6l-2-2M12 6l2-2M12 18l-2 2M12 18l2 2"/>',
    layers: '<path d="M12 3.5l9 5-9 5-9-5zM3 13l9 5 9-5"/>',
    print: '<path d="M7 8V3.5h10V8M7 17H4.5V9.5h15V17H17M7 14h10v6.5H7z"/>',
    check: '<path d="M4.5 12.5l5 5 10-11"/>',
    flag: '<path d="M6 21V4M6 5h11l-2.2 3.5L17 12H6"/>',
    list: '<path d="M8.5 6.5H20M8.5 12H20M8.5 17.5H20M4 6.5h.5M4 12h.5M4 17.5h.5"/>'
  };
  WM.icon = function (name, cls) {
    return '<svg class="ic' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[name] || '') + '</svg>';
  };

  /* ------------------------------------------------------------------ 地理计算 */
  var RAD = Math.PI / 180, R = 6371000;
  var geo = WM.geo = {};
  geo.dist = function (a, b) {
    var dLat = (b[1] - a[1]) * RAD, dLng = (b[0] - a[0]) * RAD;
    var h = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(a[1] * RAD) * Math.cos(b[1] * RAD) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 2 * R * Math.asin(Math.sqrt(h));
  };
  geo.bearing = function (a, b) {          // 0 = 正北，顺时针
    var y = Math.sin((b[0] - a[0]) * RAD) * Math.cos(b[1] * RAD);
    var x = Math.cos(a[1] * RAD) * Math.sin(b[1] * RAD) - Math.sin(a[1] * RAD) * Math.cos(b[1] * RAD) * Math.cos((b[0] - a[0]) * RAD);
    return (Math.atan2(y, x) / RAD + 360) % 360;
  };
  geo.cumulate = function (path) {
    var cum = [0];
    for (var i = 1; i < path.length; i++) cum.push(cum[i - 1] + geo.dist(path[i - 1], path[i]));
    return cum;
  };
  geo.length = function (path) { var c = geo.cumulate(path); return c[c.length - 1]; };
  /* 路径上距起点 d 米处的位置 */
  geo.at = function (path, cum, d) {
    var total = cum[cum.length - 1];
    if (d <= 0) return { pos: path[0].slice(), i: 0 };
    if (d >= total) return { pos: path[path.length - 1].slice(), i: path.length - 2 };
    var lo = 0, hi = cum.length - 1;
    while (hi - lo > 1) { var mid = (lo + hi) >> 1; if (cum[mid] <= d) lo = mid; else hi = mid; }
    var seg = cum[hi] - cum[lo], t = seg ? (d - cum[lo]) / seg : 0;
    return { pos: [path[lo][0] + (path[hi][0] - path[lo][0]) * t, path[lo][1] + (path[hi][1] - path[lo][1]) * t], i: lo };
  };
  /* 取 d0–d1 之间的一段路径 */
  geo.slice = function (path, cum, d0, d1) {
    var a = geo.at(path, cum, d0), b = geo.at(path, cum, d1), out = [a.pos];
    for (var i = a.i + 1; i <= b.i; i++) out.push(path[i]);
    out.push(b.pos);
    return out;
  };
  /* 点到路径的最近位置。from 之后向前找第一个足够近的局部最小值，适合往返与环线 */
  geo.locate = function (path, cum, pos, from, near) {
    from = from || 0; near = near || 60;
    var best = { d: from, gap: Infinity }, first = null, k = Math.cos(pos[1] * RAD) * 111320, kLat = 110540;
    for (var i = 0; i < path.length - 1; i++) {
      if (cum[i + 1] < from) continue;
      var ax = (path[i][0] - pos[0]) * k, ay = (path[i][1] - pos[1]) * kLat;
      var bx = (path[i + 1][0] - pos[0]) * k, by = (path[i + 1][1] - pos[1]) * kLat;
      var dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy;
      var t = L2 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / L2)) : 0;
      var gap = Math.hypot(ax + dx * t, ay + dy * t), d = cum[i] + (cum[i + 1] - cum[i]) * t;
      if (d < from) continue;
      if (gap < best.gap) best = { d: d, gap: gap };
      if (gap < near) { if (!first || gap < first.gap) first = { d: d, gap: gap }; }
      else if (first && gap > first.gap + 40) break;
    }
    return first || best;
  };
  geo.bounds = function (paths) {
    var b = null;
    paths.forEach(function (p) { p.forEach(function (pt) {
      if (!b) b = { w: pt[0], e: pt[0], s: pt[1], n: pt[1] };
      if (pt[0] < b.w) b.w = pt[0]; if (pt[0] > b.e) b.e = pt[0];
      if (pt[1] < b.s) b.s = pt[1]; if (pt[1] > b.n) b.n = pt[1];
    }); });
    return b;
  };

  /* GCJ-02（高德）与 WGS-84（GPS / GPX）互转 */
  (function () {
    var a = 6378245.0, ee = 0.00669342162296594323;
    function tLat(x, y) {
      var r = -100 + 2 * x + 3 * y + 0.2 * y * y + 0.1 * x * y + 0.2 * Math.sqrt(Math.abs(x));
      r += (20 * Math.sin(6 * x * Math.PI) + 20 * Math.sin(2 * x * Math.PI)) * 2 / 3;
      r += (20 * Math.sin(y * Math.PI) + 40 * Math.sin(y / 3 * Math.PI)) * 2 / 3;
      r += (160 * Math.sin(y / 12 * Math.PI) + 320 * Math.sin(y * Math.PI / 30)) * 2 / 3;
      return r;
    }
    function tLng(x, y) {
      var r = 300 + x + 2 * y + 0.1 * x * x + 0.1 * x * y + 0.1 * Math.sqrt(Math.abs(x));
      r += (20 * Math.sin(6 * x * Math.PI) + 20 * Math.sin(2 * x * Math.PI)) * 2 / 3;
      r += (20 * Math.sin(x * Math.PI) + 40 * Math.sin(x / 3 * Math.PI)) * 2 / 3;
      r += (150 * Math.sin(x / 12 * Math.PI) + 300 * Math.sin(x / 30 * Math.PI)) * 2 / 3;
      return r;
    }
    function delta(lng, lat) {
      var dLat = tLat(lng - 105, lat - 35), dLng = tLng(lng - 105, lat - 35);
      var rad = lat * RAD, magic = Math.sin(rad); magic = 1 - ee * magic * magic;
      var sq = Math.sqrt(magic);
      return [(dLng * 180) / (a / sq * Math.cos(rad) * Math.PI), (dLat * 180) / ((a * (1 - ee)) / (magic * sq) * Math.PI)];
    }
    geo.wgs2gcj = function (p) { var d = delta(p[0], p[1]); return [p[0] + d[0], p[1] + d[1]]; };
    geo.gcj2wgs = function (p) {            // 迭代两次，误差在厘米级
      var w = p.slice();
      for (var i = 0; i < 3; i++) { var d = delta(w[0], w[1]); w = [p[0] - d[0], p[1] - d[1]]; }
      return w;
    };
  })();

  /* ------------------------------------------------------------------ 数据访问 */
  var poiIndex = null;
  WM.poi = function (id) {
    if (!poiIndex) { poiIndex = {}; (WM.pois || []).forEach(function (p) { poiIndex[p.id] = p; if ((!p.images || !p.images.length) && WM.photos && WM.photos[p.id]) p.images = WM.photos[p.id]; }); }
    return poiIndex[id];
  };
  WM.route = function (id) { return (WM.routes || []).filter(function (r) { return r.id === id; })[0]; };
  WM.video = function (id) { return (WM.videos || []).filter(function (v) { return v.id === id; })[0]; };
  WM.cultural = function () { return (WM.pois || []).filter(function (p) { return p.kind === 'cultural'; }); };

  /* 文化点进度：目标值与现有内容分开统计 */
  WM.progress = function () {
    var c = WM.cultural(), t = WM.config.targets;
    var main = c.filter(function (p) { return p.tier === 'main'; }).length;
    var cand = c.filter(function (p) { return p.tier === 'candidate'; }).length;
    return {
      target: t.pois, listed: c.length, main: main, candidate: cand, open: Math.max(0, t.pois - c.length),
      drafted: c.filter(function (p) { return p.status === 'draft'; }).length,
      verified: c.filter(function (p) { return p.status === 'verified'; }).length,
      planned: c.filter(function (p) { return p.status === 'planned'; }).length,
      videosTarget: t.videos,
      videosPublished: (WM.videos || []).filter(function (v) { return v.status === 'published'; }).length,
      eventsTarget: t.events,
      eventsDone: (WM.events || []).filter(function (e) { return e.status === 'done'; }).length,
      attendTarget: t.attendances,
      attend: (WM.events || []).reduce(function (s, e) { return s + (e.checkins || 0); }, 0)
    };
  };

  WM.STATUS = {
    verified: { label: '已核对', cls: 'is-verified' },
    draft: { label: '初稿 · 待核对', cls: 'is-draft' },
    planned: { label: '待补充', cls: 'is-planned' }
  };

  /* ------------------------------------------------------------------ 路线规划
   * WM.plan(routeId, scope) 把一条路线的若干路段接成一条连续路径，
   * 并算出里程、分方式里程、估算时间、各站位置与站间路程。
   * scope: 'full' 全程往返 | 'core' 景区内
   */
  var planCache = {};
  WM.plan = function (routeId, scope) {
    scope = scope || 'core';
    var key = routeId + '/' + scope;
    if (planCache[key]) return planCache[key];
    var route = WM.route(routeId), speeds = WM.config.speeds;
    var want = scope === 'full' ? { approach: 1, core: 1, return: 1 } : { core: 1 };
    var path = [], segs = [], byMode = { walk: 0, bike: 0, boat: 0 }, d = 0;
    route.segments.forEach(function (s) {
      if (!want[s.scope]) return;
      var pts = WM.tracks[s.track]; if (!pts) return;
      var len = geo.length(pts);
      segs.push({ seg: s, d0: d, d1: d + len, len: len, path: pts });
      byMode[s.mode] += len; d += len;
      pts.forEach(function (p, i) { if (i === 0 && path.length) return; path.push(p); });
    });
    var cum = geo.cumulate(path), total = cum[cum.length - 1] || 0;

    // 站点落位
    var stops = [], from = 0;
    var list = route.stops.filter(function (s) { return scope === 'full' || !s.scope; });
    list.forEach(function (s, i) {
      var poi = WM.poi(s.poi); if (!poi) return;
      var loc = i === 0 ? { d: 0 } : geo.locate(path, cum, poi.pos, from, 60);
      stops.push({ poi: poi, d: loc.d, stay: s.stay || 0, role: i === 0 ? 'start' : '' });
      from = loc.d;
    });
    // 终点：环线或往返回到起点时补一个收尾站
    var endPos = path[path.length - 1], last = stops[stops.length - 1];
    if (last && total - last.d > 80) {
      var endPoi = (WM.pois || []).filter(function (p) { return geo.dist(p.pos, endPos) < 90; }).sort(function (a, b) { return geo.dist(a.pos, endPos) - geo.dist(b.pos, endPos); })[0];
      if (endPoi) stops.push({ poi: endPoi, d: total, stay: 0, role: 'end' });
    } else if (last) last.role = 'end';

    function modesBetween(a, b) {
      var m = { walk: 0, bike: 0, boat: 0 }, notes = [];
      segs.forEach(function (sg) {
        var lo = Math.max(a, sg.d0), hi = Math.min(b, sg.d1);
        if (hi - lo > 1) m[sg.seg.mode] += hi - lo;
        if (sg.d0 >= a - 1 && sg.d0 < b - 1) notes.push(sg.seg);
      });
      return { m: m, segs: notes };
    }
    function minutes(m) { return m.walk / 1000 / speeds.walk * 60 + m.bike / 1000 / speeds.bike * 60 + m.boat / 1000 / speeds.boat * 60; }

    var legs = [];
    for (var i = 1; i < stops.length; i++) {
      var mb = modesBetween(stops[i - 1].d, stops[i].d);
      legs.push({ from: stops[i - 1], to: stops[i], len: stops[i].d - stops[i - 1].d, modes: mb.m, segs: mb.segs, min: minutes(mb.m) });
    }
    var moveMin = minutes(byMode), stayMin = stops.reduce(function (s, x) { return s + x.stay; }, 0);
    var alt = route.segments.filter(function (s) { return s.scope === 'alt'; }).map(function (s) {
      var pts = WM.tracks[s.track]; return { seg: s, path: pts, len: geo.length(pts) };
    });
    return (planCache[key] = {
      route: route, scope: scope, path: path, cum: cum, total: total, segs: segs, stops: stops, legs: legs,
      byMode: byMode, moveMin: moveMin, stayMin: stayMin, totalMin: moveMin + stayMin, alt: alt,
      hasDraft: segs.some(function (s) { return s.seg.status === 'draft'; })
    });
  };

  WM.fmtKm = function (m) { return m >= 950 ? (m / 1000).toFixed(m >= 9950 ? 0 : 1) + ' 公里' : Math.round(m / 10) * 10 + ' 米'; };
  WM.fmtKmNum = function (m) { return (m / 1000).toFixed(m >= 9950 ? 0 : 1); };
  WM.fmtMin = function (min) {
    min = Math.round(min / 5) * 5; if (min < 5) min = 5;
    if (min < 60) return min + ' 分钟';
    var h = Math.floor(min / 60), r = min % 60;
    return h + ' 小时' + (r ? ' ' + r + ' 分' : '');
  };
  WM.fmtHours = function (min) { var h = Math.round(min / 30) / 2; return (h % 1 ? h.toFixed(1) : h) + ' 小时'; };

  /* ------------------------------------------------------------------ GPX
   * 轨迹与航点转成 WGS-84 后输出，可导入两步路、行者、Garmin 等。
   */
  WM.gpx = function (routeId, scope) {
    var plan = WM.plan(routeId, scope), r = plan.route, e = WM.esc;
    function pt(tag, p, inner) { var w = geo.gcj2wgs(p); return '<' + tag + ' lat="' + w[1].toFixed(6) + '" lon="' + w[0].toFixed(6) + '">' + (inner || '') + '</' + tag + '>'; }
    var out = '<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="水脉地图 Waterways Map" xmlns="http://www.topografix.com/GPX/1/1">\n';
    out += '  <metadata><name>' + e(r.name + (scope === 'full' ? '（全程往返）' : '（景区内）')) + '</name><desc>' +
      e('水脉地图 · ' + r.theme + '。' + (plan.hasDraft ? '含草拟路段，待实地踏勘校准，请勿直接用于导航。' : '') + '坐标已由 GCJ-02 转为 WGS-84。') + '</desc></metadata>\n';
    plan.stops.forEach(function (s) { out += '  ' + pt('wpt', s.poi.pos, '<name>' + e(s.poi.name) + '</name>') + '\n'; });
    out += '  <trk><name>' + e(r.name) + '</name>\n';
    plan.segs.forEach(function (sg) {
      out += '    <trkseg><!-- ' + e(sg.seg.name + ' · ' + WM.modes[sg.seg.mode].name) + ' -->\n';
      sg.path.forEach(function (p) { out += '      ' + pt('trkpt', p) + '\n'; });
      out += '    </trkseg>\n';
    });
    out += '  </trk>\n</gpx>\n';
    return out;
  };
  WM.download = function (filename, text, type) {
    var blob = new Blob([text], { type: type || 'application/gpx+xml' }), a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = filename; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  };
  WM.downloadGpx = function (routeId, scope) {
    WM.download('waterways-' + routeId + '-' + (scope === 'full' ? 'full' : 'scenic') + '.gpx', WM.gpx(routeId, scope));
  };

  /* ------------------------------------------------------------------ 高德地图加载 */
  var amapPromise = null;
  WM.loadAMap = function (plugins) {
    if (amapPromise) return amapPromise;
    amapPromise = new Promise(function (resolve, reject) {
      var c = WM.config.amap;
      if (!c.key) return reject(new Error('no-key'));
      window._AMapSecurityConfig = c.serviceHost ? { serviceHost: c.serviceHost } : { securityJsCode: c.securityJsCode };
      var s = document.createElement('script'), done = false;
      s.src = 'https://webapi.amap.com/maps?v=' + c.version + '&key=' + encodeURIComponent(c.key) + (plugins && plugins.length ? '&plugin=' + plugins.join(',') : '');
      s.onload = function () { done = true; window.AMap ? resolve(window.AMap) : reject(new Error('load')); };
      s.onerror = function () { done = true; reject(new Error('network')); };
      setTimeout(function () { if (!done) reject(new Error('timeout')); }, 15000);
      document.head.appendChild(s);
    });
    return amapPromise;
  };

  /* ------------------------------------------------------------------ 页头与页脚 */
  var NAV = [
    { id: 'map', href: 'index.html', name: '地图', en: 'Map' },
    { id: 'stories', href: 'stories.html', name: '文化点与短片', short: '文化点', en: 'Stories' },
    { id: 'events', href: 'events.html', name: '活动与成果', short: '活动', en: 'Events' }
  ];
  /* 印章：朱底白文。篆字取自 assets/seal/（Wikimedia Commons「古文字计划」的《说文》小篆字形，公有领域），缺字时用毛笔楷书 */
  var TRAD = { 断: '斷', 风: '風', 苏: '蘇', 桥: '橋', 图: '圖', 脉: '脈', 记: '記', 龙: '龍', 茶: '荼', 景: '景', 观: '觀', 湾: '灣', 门: '門', 东: '東', 庙: '廟', 阁: '閣', 码: '碼', 头: '頭', 游: '遊', 画: '畫' };
  WM.sealHtml = function (text, size) {
    var chars = String(text).split('').slice(0, 4), g = WM.SEAL_GLYPHS || [];
    return '<span class="yin' + (size ? ' yin--' + size : '') + '" aria-label="' + WM.esc(text) + ' 印" role="img"><span class="yin__g" data-n="' + chars.length + '">' +
      chars.map(function (c) { var t = TRAD[c] || c; return '<span class="yin__c">' + (g.indexOf(t) >= 0 ? '<img src="assets/seal/' + encodeURIComponent(t) + '.svg" alt="">' : WM.esc(c)) + '</span>'; }).join('') + '</span></span>';
  };
  WM.brandMark = function () { return WM.sealHtml('水脉', 'lg'); };
  WM.brandHtml = function () {
    var s = WM.config.site;
    return '<a class="brand" href="index.html" aria-label="' + WM.esc(s.name) + ' 首页">' + WM.brandMark() +
      '<span class="brand__name">' + WM.esc(s.name) + '<small>' + WM.esc(s.slogan) + '</small></span></a>';
  };
  /* 窄屏用短标签（文化点 / 活动），宽屏用全称；文字都在 DOM 里，屏幕阅读器读全称 */
  WM.navHtml = function (active) {
    return '<nav class="nav" aria-label="主导航">' + NAV.map(function (n) {
      var label = n.short
        ? '<span class="nav__full">' + n.name + '</span><span class="nav__short">' + n.short + '</span>'
        : n.name;
      return '<a href="' + n.href + '"' + (n.id === active ? ' aria-current="page"' : '') + (n.short ? ' aria-label="' + WM.esc(n.name) + '"' : '') + '>' + label + '</a>';
    }).join('') + '<a class="nav__tour" href="tour.html">' + WM.icon('cube') + '3D 游览</a></nav>';
  };
  WM.header = function (active) { return WM.brandHtml() + WM.navHtml(active); };
  WM.footer = function () {
    var s = WM.config.site;
    return '<div class="foot__in"><p class="foot__brand">' + WM.brandMark() + '<span>' + WM.esc(s.name) + '<small>' + WM.esc(s.slogan) + '</small></span></p>' +
      '<p class="foot__note">路线、时间与活动安排随天气、开放情况和踏勘结果更新。地图数据 © 高德地图。标注「初稿」的内容仍在核对出处。' +
      (s.contact ? ' 联系：<a href="mailto:' + WM.esc(s.contact) + '">' + WM.esc(s.contact) + '</a>' : '') + '</p>' +
      '<p class="foot__links"><a href="index.html">地图</a><a href="stories.html">文化点与短片</a><a href="events.html">活动与成果</a><a href="tour.html">3D 游览</a></p></div>';
  };

  /* ------------------------------------------------------------------ 标签 */
  WM.routeChip = function (routeId) {
    var r = WM.route(routeId); if (!r) return '';
    return '<span class="chip chip--route" data-route="' + r.id + '">' + WM.esc(r.name) + '</span>';
  };
  WM.statusChip = function (status) {
    var s = WM.STATUS[status] || WM.STATUS.planned;
    return '<span class="chip chip--status ' + s.cls + '">' + s.label + '</span>';
  };

  /* ------------------------------------------------------------------ 点位详情（地图面板、文化点页、3D 游览共用） */
  WM.credit = function (img) {
    var e = WM.esc, lic = img.license ? (img.licenseUrl ? '<a href="' + e(img.licenseUrl) + '" target="_blank" rel="noopener">' + e(img.license) + '</a>' : e(img.license)) : '';
    var who = img.credit ? (img.source ? '<a href="' + e(img.source) + '" target="_blank" rel="noopener">' + e(img.credit) + '</a>' : e(img.credit)) : '';
    return [who, lic].filter(Boolean).join(' · ');
  };
  WM.media = function (poi, opts) {
    opts = opts || {};
    var img = poi.images && poi.images[0];
    if (img) {
      return '<figure class="media media--photo"><img src="' + WM.esc(img.src) + '" alt="' + WM.esc(img.caption || poi.name) + '" loading="lazy" decoding="async">' +
        (opts.noCaption ? '' : '<figcaption><span>' + WM.esc(img.caption || '') + '</span><small>' + WM.credit(img) + '</small></figcaption>') + '</figure>';
    }
    var routeId = (poi.routes || [])[0] || 'snow';
    return '<figure class="media media--art">' + (WM.art ? WM.art(poi.art || 'water', routeId) : '') +
      (opts.noCaption ? '' : '<figcaption><span>示意插画 · 实拍图片待补</span></figcaption>') + '</figure>';
  };
  WM.gallery = function (poi) {
    var more = (poi.images || []).slice(1); if (!more.length) return '';
    return '<section class="pd__sec"><h3>更多图片</h3><div class="pd__more">' + more.map(function (img) {
      return '<figure><img src="' + WM.esc(img.src) + '" alt="' + WM.esc(img.caption || poi.name) + '" loading="lazy" decoding="async"><figcaption>' + WM.esc(img.caption || '') + '<small>' + WM.credit(img) + '</small></figcaption></figure>';
    }).join('') + '</div></section>';
  };

  WM.poiDetail = function (poi, opts) {
    opts = opts || {};
    var e = WM.esc, h = '';
    if (poi.kind !== 'cultural') {
      h += '<div class="pd pd--plain"><p class="pd__kind">' + (poi.kind === 'meeting' ? '集合点' : '换乘与补给点') + '</p>' +
        '<h2 class="pd__name">' + e(poi.name) + '<small>' + e(poi.nameEn || '') + '</small></h2><p class="pd__desc">' + e(poi.desc || '') + '</p>' +
        '<p class="pd__chips">' + (poi.routes || []).map(WM.routeChip).join('') + '</p></div>';
      return h;
    }
    var onTour = (poi.routes || []).indexOf('snow') >= 0 && WM.tourStops && WM.tourStops().indexOf(poi.id) >= 0;
    h += '<article class="pd" data-route="' + e((poi.routes || [])[0] || '') + '">';
    h += WM.media(poi);
    h += '<p class="pd__chips">' + (poi.routes || []).map(WM.routeChip).join('') + WM.statusChip(poi.status) +
      (poi.tier === 'candidate' ? '<span class="chip chip--cand">候选点</span>' : '') +
      (poi.access === 'island' ? '<span class="chip">需乘船上岛</span>' : '') + '</p>';
    h += '<h2 class="pd__name">' + e(poi.name) + '<small>' + e(poi.nameEn || '') + '</small></h2>';
    if (poi.status === 'planned' || !poi.story || !poi.story.length) {
      h += '<div class="todo"><p class="todo__t">故事待补充</p><p>' + e(poi.tagline || '') + '。这个点位已列入计划，正文、图片与出处将在踏勘和资料核对后发布。</p></div>';
    } else {
      h += '<p class="pd__tag">' + e(poi.tagline) + '</p>';
      h += '<div class="pd__story">' + poi.story.map(function (p) { return '<p>' + e(p) + '</p>'; }).join('') + '</div>';
    }
    if (poi.points && poi.points.length) {
      h += '<section class="pd__sec"><h3>讲解要点</h3><ul class="pd__points">' + poi.points.map(function (p) { return '<li>' + e(p) + '</li>'; }).join('') + '</ul></section>';
    }
    h += WM.gallery(poi);
    if (poi.evidence && poi.evidence.length) {
      h += '<section class="pd__sec"><h3>史实与传说</h3><ul class="pd__ev">' + poi.evidence.map(function (v) {
        var cls = v.type === '传说' ? 'ev--legend' : v.type === '文学' ? 'ev--lit' : 'ev--fact';
        return '<li><span class="ev ' + cls + '">' + e(v.type) + '</span>' + e(v.text) + '</li>';
      }).join('') + '</ul></section>';
    }
    h += '<section class="pd__sec"><h3>出处</h3>';
    if (poi.sources && poi.sources.length) {
      h += '<ul class="pd__src">' + poi.sources.map(function (s) {
        var ok = s.verified && (s.edition || s.page);
        return '<li>' + e(s.cite) + (s.edition ? '，' + e(s.edition) : '') + (s.page ? '，' + e(s.page) : '') +
          (ok ? '<span class="src-ok">' + WM.icon('check') + '已核对</span>' : '<span class="src-todo">版本与页码待核对</span>') + '</li>';
      }).join('') + '</ul>';
    } else h += '<p class="pd__empty">出处待补充。</p>';
    h += '</section>';
    if (poi.check && poi.check.length) {
      h += '<details class="pd__check"><summary>待核对事项（' + poi.check.length + '）</summary><ul>' + poi.check.map(function (c) { return '<li>' + e(c) + '</li>'; }).join('') + '</ul></details>';
    }
    var vids = (poi.videos || []).map(WM.video).filter(Boolean);
    if (vids.length) {
      h += '<section class="pd__sec"><h3>相关短片</h3><ul class="pd__vids">' + vids.map(function (v) {
        return '<li><a href="stories.html#video-' + v.id + '">' + WM.icon('film') + '<span>《' + e(v.title) + '》<small>' + (v.status === 'published' ? (v.duration || '可观看') : '策划中') + '</small></span></a></li>';
      }).join('') + '</ul></section>';
    }
    if (!opts.noActions) {
      h += '<p class="pd__act">';
      if (onTour && opts.context !== 'tour') h += '<a class="btn btn--solid" href="tour.html?from=' + (WM.scenes.filter(function (sc) { return sc.poi === poi.id; })[0] || {}).id + '">' + WM.icon('cube') + '在三维里走进这里</a>';
      if (opts.context !== 'map') h += '<a class="btn" href="index.html#route=' + (poi.routes || [])[0] + '&poi=' + poi.id + '">' + WM.icon('pin') + '在地图上看</a>';
      h += '</p>';
    }
    h += '</article>';
    return h;
  };

  /* 3D 游览经过的点位 id（西湖线景区内） */
  var tourStopsCache = null;
  WM.tourStops = function () {
    if (!tourStopsCache) tourStopsCache = (WM.scenes || []).map(function (s) { return s.poi; });
    return tourStopsCache;
  };

  /* ------------------------------------------------------------------ 示意地图（SVG）
   * 用于路线指南、3D 游览的小地图，以及高德无法加载时的替代显示。
   * opts: { plans:[plan], width, height, pad, labels:true, pois:[poi], onPoi:fn, alt:true }
   */
  WM.sketch = function (opts) {
    var W = opts.width || 600, H = opts.height || 400, pad = opts.pad == null ? 28 : opts.pad;
    var paths = [];
    opts.plans.forEach(function (pl) { pl.segs.forEach(function (s) { paths.push(s.path); }); if (opts.alt) pl.alt.forEach(function (a) { paths.push(a.path); }); });
    (opts.pois || []).forEach(function (p) { paths.push([p.pos]); });
    var b = geo.bounds(paths); if (!b) return '';
    var k = Math.cos((b.s + b.n) / 2 * RAD);
    var gw = (b.e - b.w) * k || 1e-6, gh = (b.n - b.s) || 1e-6;
    var sc = Math.min((W - pad * 2) / gw, (H - pad * 2) / gh);
    var ox = (W - gw * sc) / 2, oy = (H - gh * sc) / 2;
    function X(p) { return (ox + (p[0] - b.w) * k * sc).toFixed(1); }
    function Y(p) { return (oy + (b.n - p[1]) * sc).toFixed(1); }
    function d(path) { return path.map(function (p, i) { return (i ? 'L' : 'M') + X(p) + ' ' + Y(p); }).join(''); }
    var svg = '<svg class="sketch" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="路线示意图">';
    opts.plans.forEach(function (pl) {
      var c = WM.theme[pl.route.id].color;
      if (opts.alt) pl.alt.forEach(function (a) { svg += '<path d="' + d(a.path) + '" fill="none" stroke="' + c + '" stroke-width="1.6" stroke-dasharray="1 5" stroke-linecap="round" opacity=".7"/>'; });
      pl.segs.forEach(function (s) {
        var m = s.seg.mode;
        svg += '<path class="sk-seg" data-seg="' + s.seg.id + '" d="' + d(s.path) + '" fill="none" stroke="' + (m === 'boat' ? WM.theme.boat : c) + '" stroke-width="' + (m === 'bike' ? 1.8 : 3.2) +
          '" stroke-linecap="round" stroke-linejoin="round"' + (m === 'boat' ? ' stroke-dasharray="7 6"' : m === 'bike' ? ' stroke-dasharray="2 5"' : '') + '/>';
      });
    });
    var seen = {};
    function dot(p, routeId, label) {
      if (seen[p.id]) return; seen[p.id] = 1;
      var c = p.kind === 'meeting' ? WM.theme.ink : WM.theme[routeId || (p.routes || ['snow'])[0]].color, x = X(p.pos), y = Y(p.pos);
      svg += '<g class="sk-poi" data-poi="' + p.id + '" tabindex="' + (opts.interactive ? 0 : -1) + '">' +
        '<circle cx="' + x + '" cy="' + y + '" r="' + (p.kind === 'cultural' ? 5 : 3.8) + '" fill="' + (p.kind === 'cultural' ? c : '#fff') + '" stroke="' + (p.kind === 'cultural' ? '#fff' : c) + '" stroke-width="1.8"/>' +
        (label ? '<text x="' + (+x + 9) + '" y="' + (+y + 4) + '">' + WM.esc(p.name) + '</text>' : '') + '</g>';
    }
    opts.plans.forEach(function (pl) { pl.stops.forEach(function (s) { dot(s.poi, pl.route.id, opts.labels); }); });
    (opts.pois || []).forEach(function (p) { dot(p, null, opts.labels); });
    svg += '</svg>';
    return { svg: svg, project: function (p) { return [+X(p), +Y(p)]; } };
  };

  /* ------------------------------------------------------------------ 页面公共初始化 */
  document.addEventListener('DOMContentLoaded', function () {
    var head = WM.$('[data-header]'); if (head) head.innerHTML = WM.header(head.getAttribute('data-header'));
    var foot = WM.$('[data-footer]'); if (foot) foot.innerHTML = WM.footer();
  });
})();
