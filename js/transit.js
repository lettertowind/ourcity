/* 水脉地图 · 景与景之间的穿行
 * 从场景里升起，落到一张染旧了的地图上，一支笔沿真实路线飞快写过去，
 * 路过的桥与码头一一闪过；到了下一景盖一方朱印，再落进去。
 * 地图用高德 2D（在不支持三维的设备上也能跑），笔触画在叠在上面的 canvas 里。
 */
(function () {
  'use strict';
  var WM = window.WM = window.WM || {};
  var geo = WM.geo;

  // 沿途要点名的地方（GCJ-02）；mode 表示从这里开始改用哪种方式
  var PASS = [
    { n: '压堤桥', at: [120.138073, 30.244210] }, { n: '望山桥', at: [120.139484, 30.239366] }, { n: '锁澜桥', at: [120.141068, 30.234614] },
    { n: '映波桥', at: [120.142300, 30.232500] }, { n: '花港码头', at: [120.142682, 30.231871], mode: 'boat', stamp: '登舟' },
    { n: '小瀛洲', at: [120.143800, 30.238560] }, { n: '中山码头', at: [120.143012, 30.250286], mode: 'walk', stamp: '上岸' },
    { n: '孤山', at: [120.144470, 30.250838] }, { n: '锦带桥', at: [120.148707, 30.255135] }, { n: '白堤', at: [120.147374, 30.253329] },
    { n: '北山街', at: [120.142422, 30.255109] }, { n: '岳庙', at: [120.134590, 30.252443] }, { n: '玉带桥', at: [120.135881, 30.247951] }, { n: '杨公堤', at: [120.130851, 30.251424] }
  ];

  function Transit(el) {
    this.el = el; this.mapEl = el.querySelector('#tmap'); this.canvas = el.querySelector('#ink'); this.names = el.querySelector('#tnames');
    this.head = el.querySelector('#thead'); this.seal = el.querySelector('#tseal');
    this.plan = WM.plan('snow', 'core');
    var self = this;
    this.nodeD = WM.scenes.map(function (s) { return geo.locate(self.plan.path, self.plan.cum, s.center, 0, 120).d; });
    this.passD = PASS.map(function (p) { return { p: p, d: geo.locate(self.plan.path, self.plan.cum, p.at, 0, 80).d }; });
    this.dabs = makeDabs();
    window.addEventListener('resize', function () { self._size(); });
  }
  WM.Transit = Transit;
  var P = Transit.prototype;

  P.ready = function () {
    var self = this;
    if (this._ready) return this._ready;
    this._ready = WM.loadAMap().then(function (AMap) {
      self.map = new AMap.Map(self.mapEl, {
        zoom: 16, center: WM.scenes[0].center, viewMode: '2D', mapStyle: WM.config.amap.style2d,
        features: ['bg', 'road'], showLabel: false, dragEnable: false, zoomEnable: false, doubleClickZoom: false, keyboardEnable: false, scrollWheel: false, animateEnable: false
      });
      self._size();
      return new Promise(function (res) { self.map.on('complete', res); setTimeout(res, 6000); });
    }).catch(function () { self.map = null; });
    return this._ready;
  };
  P._size = function () { var r = this.el.getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio || 1); this.canvas.width = r.width * d; this.canvas.height = r.height * d; this.dpr = d; };

  /* 段落信息：路程、主要方式 */
  P.leg = function (i, j) {
    var a = this.nodeD[i], b = j > i ? this.nodeD[j] : this.plan.total, path = geo.slice(this.plan.path, this.plan.cum, a, b);
    var modes = { walk: 0, boat: 0 };
    this.plan.segs.forEach(function (s) { var lo = Math.max(a, s.d0), hi = Math.min(b, s.d1); if (hi > lo) modes[s.seg.mode === 'boat' ? 'boat' : 'walk'] += hi - lo; });
    return { a: a, b: b, len: b - a, path: path, modes: modes };
  };

  /* 播放一段穿行：from 场景序号 → to 场景序号；onMid 在中途（适合开始载入下一景） */
  P.play = function (i, j, opts) {
    var self = this; opts = opts || {};
    return this.ready().then(function () {
      if (self.map && self.map.resize) self.map.resize(); self._size();
      var L = self.leg(i, j), from = WM.scenes[i], to = WM.scenes[j];
      var cum = geo.cumulate(L.path), total = cum[cum.length - 1];
      var dur = Math.max(4.2, Math.min(8.5, 3 + total / 420)) * (WM.reducedMotion() ? 0.5 : 1);
      var segs = self.plan.segs, a0 = L.a;
      var walkKm = WM.fmtKm(L.modes.walk), boatKm = WM.fmtKm(L.modes.boat);
      self.head.innerHTML = '<span class="th__from">' + from.name.replace(/ · .*/, '') + '</span><i></i><span class="th__to">' + to.name.replace(/ · .*/, '') + '</span>' +
        '<small>' + (L.modes.boat > 50 ? '步行 ' + walkKm + ' · 舟行 ' + boatKm : '步行 ' + walkKm) + '</small>';
      self.names.innerHTML = ''; self.seal.className = 'transit__seal'; self.seal.innerHTML = '';
      var passes = self.passD.filter(function (q) { return q.d > L.a + 30 && q.d < L.b - 30; }).map(function (q) { return { p: q.p, t: q.d - L.a, shown: false }; });
      var g = self.canvas.getContext('2d'), map = self.map;
      var t0 = performance.now(), midFired = false, lastStamp = 0;
      var zMax = 17.3, zMin = total > 1600 ? 14.9 : total > 900 ? 15.5 : 16.1;
      return new Promise(function (res) {
        function frame(now) {
          var u = Math.min(1, (now - t0) / 1000 / dur), e = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
          var dHead = e * total, head = geo.at(L.path, cum, dHead).pos;
          var z = zMax - (zMax - zMin) * Math.pow(Math.sin(Math.PI * Math.min(1, u * 1.08)), 0.9);
          if (map) map.setZoomAndCenter(z, head, true);
          self._draw(g, L.path, cum, dHead, a0, segs);
          // 点名
          passes.forEach(function (q) {
            if (!q.shown && dHead >= q.t - 15) { q.shown = true; self._name(q.p, head); if (q.p.stamp && now - lastStamp > 600) { lastStamp = now; self._mode(q.p.stamp); } }
          });
          if (!midFired && u > 0.25) { midFired = true; if (opts.onMid) opts.onMid(); }
          if (u < 1) requestAnimationFrame(frame);
          else { self._arrive(to); setTimeout(res, 900); }
        }
        requestAnimationFrame(frame);
      });
    });
  };

  /* 笔触：沿路线每 5 米落一笔，起笔重、中段匀、收笔带飞白；舟行一段用靛青淡墨 */
  P._draw = function (g, path, cum, dHead, a0, segs) {
    var map = this.map, W = this.canvas.width, H = this.canvas.height, d = this.dpr;
    g.clearRect(0, 0, W, H);
    if (!map) return;
    var step = 4.5, n = Math.floor(dHead / step), prev = null, scale = Math.pow(2, map.getZoom() - 16);
    for (var k = 0; k <= n; k++) {
      var dd = k * step, p = geo.at(path, cum, dd).pos, px = map.lngLatToContainer(p);
      var x = px.x * d, y = px.y * d;
      if (prev) {
        var ang = Math.atan2(y - prev[1], x - prev[0]);
        var boat = isBoat(segs, a0 + dd);
        var taper = Math.min(1, (dHead - dd) / 60), start = Math.max(0, 1 - dd / 25);
        var w = (boat ? 9 : 13) * d * (0.55 + 0.45 * taper + start * 0.9) * (0.9 + 0.2 * Math.sin(dd * 0.07)) * Math.max(0.75, Math.min(1.3, scale));
        var dab = this.dabs[(k * 7) % this.dabs.length];
        g.save(); g.translate(x, y); g.rotate(ang); g.globalAlpha = boat ? 0.6 : 0.88 * (0.65 + 0.35 * taper);
        g.drawImage(boat ? dab.blue : dab.ink, -w * 0.9, -w / 2, w * 1.8, w);
        g.restore();
      } else {
        // 起笔一团墨
        g.save(); g.globalAlpha = 0.85; g.drawImage(this.dabs[0].blot, x - 16 * d, y - 16 * d, 32 * d, 32 * d); g.restore();
      }
      prev = [x, y];
    }
    // 笔锋
    if (prev) { g.save(); g.fillStyle = 'rgba(178,58,46,0.95)'; g.beginPath(); g.arc(prev[0], prev[1], 5 * d, 0, 6.283); g.fill(); g.restore(); }
  };
  function isBoat(segs, d) { for (var i = 0; i < segs.length; i++) if (d >= segs[i].d0 && d < segs[i].d1) return segs[i].seg.mode === 'boat'; return false; }

  P._name = function (p, head) {
    if (!this.map) return;
    var px = this.map.lngLatToContainer(p.at), el = document.createElement('span');
    el.className = 'tn'; el.textContent = p.n;
    el.style.left = px.x + 'px'; el.style.top = px.y + 'px';
    this.names.appendChild(el);
    setTimeout(function () { el.classList.add('is-out'); }, 1400);
    setTimeout(function () { el.remove(); }, 2400);
  };
  P._mode = function (text) {
    var el = document.createElement('span'); el.className = 'tn tn--mode'; el.textContent = text; this.names.appendChild(el);
    setTimeout(function () { el.remove(); }, 1800);
  };
  P._arrive = function (to) {
    var name = to.name.replace(/ · .*/, '');
    this.seal.innerHTML = WM.sealHtml(name.length > 4 ? name.slice(0, 4) : name, 'big');
    this.seal.className = 'transit__seal is-on';
  };

  /* 笔触素材：程序生成的墨点，带纸纹与飞白 */
  function makeDabs() {
    var out = [];
    for (var i = 0; i < 6; i++) {
      out.push({ ink: dab('20,18,15', i, false), blue: dab('36,58,82', i, true), blot: blot(i) });
    }
    return out;
  }
  function dab(rgb, seed, light) {
    var c = document.createElement('canvas'), w = 96, h = 48; c.width = w; c.height = h; var x = c.getContext('2d');
    var r = rnd(seed * 31 + 7);
    for (var b = 0; b < 46; b++) {
      var yy = 6 + r() * (h - 12), a = light ? 0.18 + r() * 0.25 : 0.35 + r() * 0.5, len = w * (0.6 + r() * 0.4);
      x.strokeStyle = 'rgba(' + rgb + ',' + a.toFixed(2) + ')'; x.lineWidth = 1 + r() * 3; x.lineCap = 'round';
      x.beginPath(); x.moveTo((w - len) / 2, yy); x.quadraticCurveTo(w / 2, yy + (r() - 0.5) * 6, (w + len) / 2, yy + (r() - 0.5) * 3); x.stroke();
    }
    var gr = x.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.2, 'rgba(0,0,0,1)'); gr.addColorStop(0.8, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    x.globalCompositeOperation = 'destination-in'; x.fillStyle = gr; x.fillRect(0, 0, w, h);
    return c;
  }
  function blot(seed) {
    var c = document.createElement('canvas'), s = 64; c.width = c.height = s; var x = c.getContext('2d'), r = rnd(seed + 99);
    for (var i = 0; i < 26; i++) { var a = r() * 6.28, d = r() * 18; x.fillStyle = 'rgba(20,18,15,' + (0.18 + r() * 0.3).toFixed(2) + ')'; x.beginPath(); x.arc(32 + Math.cos(a) * d, 32 + Math.sin(a) * d, 6 + r() * 12, 0, 6.283); x.fill(); }
    return c;
  }
  function rnd(s) { return function () { s = s * 16807 % 2147483647; return (s - 1) / 2147483646; }; }
})();
