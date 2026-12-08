/* 水脉地图 · 示意插画
 * 每个点位在没有实拍照片时显示一幅原创 SVG 插画，全部由下面的代码画出，没有外部素材，不涉及版权。
 * 用法：WM.art('pavilion', 'snow') 返回 <svg> 字符串。母题名写在 data/pois.js 的 art 字段。
 * 新增母题：在 SCENES 里加一个函数，参数 (p, r) 为调色板与随机数，返回 SVG 片段（画布 400×250）。
 */
(function () {
  'use strict';
  var WM = window.WM = window.WM || {};
  var W = 400, H = 250;

  var PAL = {
    snow:  { sky0: '#DDE6EC', sky1: '#F4F7F7', far: '#C3D0D9', mid: '#93A8B7', ink: '#22394A', water: '#E3EBEF', line: '#AFC0CB', light: '#FFFFFF', accent: '#B23A2E' },
    tea:   { sky0: '#E3EDD8', sky1: '#F6F8F0', far: '#C2D6AE', mid: '#86AD6C', ink: '#2C4F25', water: '#DCE8D3', line: '#A9C596', light: '#FBFDF6', accent: '#D9A441' },
    river: { sky0: '#F2E2C6', sky1: '#FAF4E8', far: '#E2C79C', mid: '#C4925A', ink: '#5E3A12', water: '#EBDAB9', line: '#D2B078', light: '#FFFBF2', accent: '#2E8FB3' }
  };

  function rng(seed) { var s = seed % 2147483647; if (s <= 0) s += 2147483646; return function () { s = s * 16807 % 2147483647; return (s - 1) / 2147483646; }; }
  function f(n) { return (+n).toFixed(1); }

  /* 山脊：几条正弦叠加出的平滑轮廓 */
  function ridge(seed, y, amp, fill, op) {
    var r = rng(seed), a = r() * 6, b = r() * 6, c = r() * 6, k1 = 0.008 + r() * 0.006, k2 = 0.021 + r() * 0.01, k3 = 0.05 + r() * 0.02;
    var d = 'M0 ' + H;
    for (var x = 0; x <= W; x += 8) {
      var h = Math.sin(x * k1 + a) * 0.55 + Math.sin(x * k2 + b) * 0.3 + Math.sin(x * k3 + c) * 0.15;
      d += 'L' + x + ' ' + f(y - amp * (0.5 + 0.5 * h));
    }
    return '<path d="' + d + 'L' + W + ' ' + H + 'Z" fill="' + fill + '"' + (op ? ' opacity="' + op + '"' : '') + '/>';
  }
  function water(p, y, seed, n) {
    var r = rng(seed), s = '<rect x="0" y="' + y + '" width="' + W + '" height="' + (H - y) + '" fill="' + p.water + '"/>';
    for (var i = 0; i < (n || 14); i++) {
      var yy = y + 6 + r() * (H - y - 10), x = r() * W, len = 14 + r() * 46;
      s += '<path d="M' + f(x) + ' ' + f(yy) + 'h' + f(len) + '" stroke="' + p.line + '" stroke-width="' + f(0.6 + (yy - y) / (H - y) * 1.2) + '" stroke-linecap="round" opacity="' + f(0.35 + r() * 0.4) + '"/>';
    }
    return s;
  }
  function flakes(seed, n) {
    var r = rng(seed), s = '';
    for (var i = 0; i < n; i++) s += '<circle cx="' + f(r() * W) + '" cy="' + f(r() * H) + '" r="' + f(0.7 + r() * 1.5) + '" fill="#fff" opacity="' + f(0.5 + r() * 0.5) + '"/>';
    return s;
  }
  function sun(p, x, y, rad, col) { return '<circle cx="' + x + '" cy="' + y + '" r="' + rad + '" fill="' + (col || p.light) + '" opacity=".9"/>'; }
  /* 亭：重檐攒尖 */
  function pavilion(p, x, y, s) {
    s = s || 1;
    return '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')" fill="' + p.ink + '">' +
      '<path d="M-27 -14Q-12 -17 0 -31Q12 -17 27 -14Q13 -15 0 -15Q-13 -15 -27 -14Z"/>' +
      '<path d="M-19 -27Q-8 -30 0 -42Q8 -30 19 -27Q9 -28 0 -28Q-9 -28 -19 -27Z"/>' +
      '<path d="M0 -42v-6" stroke="' + p.ink + '" stroke-width="1.6"/>' +
      '<path d="M-17 -14v14M-6 -14v14M6 -14v14M17 -14v14" stroke="' + p.ink + '" stroke-width="2"/><rect x="-22" y="-1" width="44" height="3"/></g>';
  }
  function tree(p, x, y, s, col) {      // 圆冠树
    s = s || 1; col = col || p.mid;
    return '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')"><path d="M0 0v-12" stroke="' + p.ink + '" stroke-width="1.6"/><ellipse cx="0" cy="-18" rx="9" ry="11" fill="' + col + '"/></g>';
  }
  function willow(p, x, y, s, seed) {   // 垂柳
    var r = rng(seed || 7), g = '<g transform="translate(' + x + ' ' + y + ') scale(' + (s || 1) + ')" fill="none" stroke="' + p.ink + '" stroke-linecap="round">' +
      '<path d="M0 0C-1 -12 2 -20 0 -30" stroke-width="2"/>';
    for (var i = 0; i < 9; i++) {
      var dx = -16 + i * 4 + r() * 3, top = -30 + Math.abs(dx) * 0.25, len = 16 + r() * 12;
      g += '<path d="M0 -30Q' + f(dx * 0.6) + ' ' + f(top - 8) + ' ' + f(dx) + ' ' + f(top) + 'q' + f(dx > 0 ? 2 : -2) + ' ' + f(len / 2) + ' 0 ' + f(len) + '" stroke-width=".9" opacity=".8"/>';
    }
    return g + '</g>';
  }
  function bare(p, x, y, s, seed) {     // 冬天的落叶树
    var r = rng(seed || 3), g = '<g transform="translate(' + x + ' ' + y + ') scale(' + (s || 1) + ')" fill="none" stroke="' + p.ink + '" stroke-linecap="round"><path d="M0 0v-20" stroke-width="1.8"/>';
    for (var i = 0; i < 7; i++) { var yy = -8 - i * 2.2, dir = i % 2 ? 1 : -1, l = 7 + r() * 8; g += '<path d="M0 ' + f(yy) + 'l' + f(dir * l) + ' ' + f(-l * 0.8) + 'm' + f(-dir * l * 0.4) + ' ' + f(l * 0.32) + 'l' + f(dir * 1) + ' ' + f(-5) + '" stroke-width=".9"/>'; }
    return g + '</g>';
  }
  function boat(p, x, y, s) {
    return '<g transform="translate(' + x + ' ' + y + ') scale(' + (s || 1) + ')"><path d="M-15 0Q0 6 17 -1Q9 4 0 4Q-9 4 -15 0Z" fill="' + p.ink + '"/>' +
      '<path d="M-4 0Q0 -8 6 0" fill="none" stroke="' + p.ink + '" stroke-width="1.4"/><circle cx="-8" cy="-3" r="1.6" fill="' + p.ink + '"/><circle cx="9" cy="-1.5" r="1.2" fill="' + p.accent + '"/></g>';
  }
  function pagoda(p, x, y, s) {         // 山上的细塔
    return '<path transform="translate(' + x + ' ' + y + ') scale(' + (s || 1) + ')" d="M-2.2 0L-1.2 -22L0 -30L1.2 -22L2.2 0Z" fill="' + p.mid + '"/>';
  }
  function arch(p, x, y, w, h, snow) {  // 单孔石拱桥
    var d = 'M' + (x - w / 2) + ' ' + y + 'Q' + (x - w / 4) + ' ' + (y - h * 0.9) + ' ' + x + ' ' + (y - h) + 'Q' + (x + w / 4) + ' ' + (y - h * 0.9) + ' ' + (x + w / 2) + ' ' + y;
    var s = '<path d="' + d + 'Z" fill="' + p.ink + '"/><path d="M' + (x - w * 0.16) + ' ' + y + 'A' + w * 0.16 + ' ' + h * 0.62 + ' 0 0 1 ' + (x + w * 0.16) + ' ' + y + 'Z" fill="' + p.water + '"/>';
    if (snow) s += '<path d="M' + (x - w / 2) + ' ' + y + 'Q' + (x - w / 4) + ' ' + (y - h * 0.9) + ' ' + x + ' ' + (y - h) + '" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round"/>';
    return s;
  }
  function frame(p, inner, id) {
    return '<svg class="art" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="xMidYMid slice" role="img" aria-label="示意插画">' +
      '<defs><linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + p.sky0 + '"/><stop offset="1" stop-color="' + p.sky1 + '"/></linearGradient></defs>' +
      '<rect width="' + W + '" height="' + H + '" fill="url(#' + id + ')"/>' + inner + '</svg>';
  }

  var SCENES = {
    /* 默认：远山与水 */
    water: function (p) { return ridge(11, 150, 46, p.far) + ridge(29, 158, 26, p.mid, 0.6) + water(p, 156, 5); },

    /* 湖心亭：长堤一痕、亭一点、舟一芥 */
    pavilion: function (p) {
      return ridge(3, 132, 40, p.far, 0.8) + water(p, 132, 8, 10) +
        '<path d="M0 141C90 138 190 144 400 139" stroke="' + p.mid + '" stroke-width="1.6" fill="none" opacity=".75"/>' +
        '<ellipse cx="262" cy="172" rx="58" ry="5" fill="' + p.ink + '"/>' + tree(p, 226, 170, 0.9, p.ink) + tree(p, 296, 170, 1.05, p.ink) + tree(p, 242, 170, 0.6, p.ink) +
        pavilion(p, 266, 170, 0.92) +
        '<path d="M214 180h96" stroke="' + p.line + '" stroke-width="1.4" stroke-linecap="round"/><path d="M232 187h58" stroke="' + p.line + '" stroke-width="1.1" stroke-linecap="round" opacity=".7"/>' +
        boat(p, 104, 206, 1.05) + flakes(41, 46);
    },

    /* 苏堤：长堤、拱桥、垂柳 */
    causeway: function (p) {
      return ridge(17, 126, 52, p.far) + ridge(8, 136, 22, p.mid, 0.45) + water(p, 134, 21) +
        '<path d="M0 168h400v9H0z" fill="' + p.ink + '"/>' + arch(p, 150, 170, 92, 22) + arch(p, 322, 170, 64, 15) +
        willow(p, 52, 168, 1.15, 5) + willow(p, 232, 168, 1.25, 9) + willow(p, 274, 168, 0.9, 12) + willow(p, 376, 168, 1.1, 2) + bare(p, 92, 168, 0.8, 4) +
        '<path d="M110 188h80M286 186h70M30 196h44" stroke="' + p.line + '" stroke-width="1.3" stroke-linecap="round"/>';
    },

    /* 白堤：一道横线与矮桥 */
    dike: function (p) {
      var s = ridge(23, 120, 44, p.far) + pagoda(p, 300, 86, 1) + water(p, 128, 14);
      s += '<path d="M0 176C120 170 260 166 400 150v7C260 173 120 178 0 185Z" fill="' + p.ink + '"/>' + arch(p, 206, 171, 66, 13);
      for (var i = 0; i < 8; i++) { var x = 24 + i * 50, y = 176 - x * 0.062; s += i % 2 ? willow(p, x, y, 0.78 - i * 0.03, i + 3) : bare(p, x, y, 0.8 - i * 0.03, i + 1); }
      return s + '<path d="M40 204h90M220 196h60M300 188h70" stroke="' + p.line + '" stroke-width="1.2" stroke-linecap="round"/>';
    },

    /* 三潭印月：三塔与月 */
    pagodas: function (p) {
      function tower(x, y, s) {
        return '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')"><path d="M-9 0h18l-3 -7h-12z" fill="' + p.ink + '"/><circle cx="0" cy="-16" r="10" fill="' + p.ink + '"/><circle cx="0" cy="-16" r="3.6" fill="' + p.accent + '" opacity=".95"/>' +
          '<path d="M-11 -27h22l-4 -5h-14z" fill="' + p.ink + '"/><path d="M-3.5 -32L0 -47L3.5 -32Z" fill="' + p.ink + '"/>' +
          '<path d="M-7 6h14M-10 12h20M-5 18h10" stroke="' + p.mid + '" stroke-width="1.6" stroke-linecap="round" opacity=".7"/></g>';
      }
      return ridge(31, 120, 34, p.far, 0.9) + water(p, 124, 3, 12) + sun(p, 312, 58, 26, '#FFFDF4') +
        '<path d="M300 140h26M296 152h34M304 164h18" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".85"/>' +
        tower(92, 196, 1.15) + tower(214, 172, 0.8) + tower(318, 204, 1.3);
    },

    /* 断桥残雪：桥的阳面雪先化 */
    bridge: function (p) {
      return ridge(13, 112, 52, p.far) + pagoda(p, 118, 70, 1.15) + water(p, 132, 17) +
        '<path d="M0 172h110v8H0zM290 172h110v8H290z" fill="' + p.ink + '"/>' + arch(p, 200, 176, 196, 40, true) +
        '<path d="M0 172h108" stroke="#fff" stroke-width="3" stroke-linecap="round"/>' +
        '<ellipse cx="200" cy="190" rx="30" ry="6" fill="' + p.line + '" opacity=".6"/>' + bare(p, 40, 172, 1.2, 6) + willow(p, 356, 172, 1.2, 8) + flakes(77, 30);
    },

    /* 平湖秋月：临水平台与月 */
    terrace: function (p) {
      return ridge(5, 126, 30, p.far, 0.85) + water(p, 128, 31, 12) + sun(p, 286, 62, 30, '#FFFDF4') +
        '<path d="M268 140h36M260 154h52M272 168h28M278 182h16" stroke="#fff" stroke-width="2.6" stroke-linecap="round" opacity=".9"/>' +
        '<path d="M0 186h176v6H0z" fill="' + p.ink + '"/><path d="M8 192v20M52 192v20M96 192v20M140 192v20M168 192v20" stroke="' + p.ink + '" stroke-width="2"/>' +
        '<path d="M0 178h176M0 172h176" stroke="' + p.ink + '" stroke-width="1.2"/><path d="M20 172v14M60 172v14M100 172v14M140 172v14M175 172v14" stroke="' + p.ink + '" stroke-width="1.2"/>' +
        pavilion(p, 64, 172, 1.3) + willow(p, 150, 172, 1.2, 14);
    },

    /* 曲院风荷：冬天的残荷 */
    lotus: function (p) {
      var r = rng(61), s = ridge(19, 110, 30, p.far, 0.7) + water(p, 104, 9, 18);
      for (var i = 0; i < 13; i++) {
        var x = 26 + i * 29 + r() * 14, base = 232 - r() * 20, top = 118 + r() * 60, bend = top + 10 + r() * 22, dir = r() > 0.5 ? 1 : -1, len = 12 + r() * 22;
        s += '<path d="M' + f(x) + ' ' + f(base) + 'L' + f(x + dir * 3) + ' ' + f(bend) + 'L' + f(x + dir * len) + ' ' + f(bend + len * (0.5 + r() * 0.7)) + '" fill="none" stroke="' + p.ink + '" stroke-width="' + f(1.2 + r() * 0.8) + '" stroke-linecap="round" stroke-linejoin="round"/>';
        if (r() > 0.45) s += '<path d="M' + f(x + dir * len) + ' ' + f(bend + len * 0.8) + 'l' + f(dir * 7) + ' 2l' + f(-dir * 2) + ' 8l' + f(-dir * 8) + ' -3z" fill="' + p.ink + '" opacity=".85"/>';
        s += '<path d="M' + f(x) + ' ' + f(base) + 'l' + f(-dir * 2) + ' ' + f(10 + r() * 8) + '" stroke="' + p.mid + '" stroke-width="1" opacity=".5"/>';
      }
      return s + pavilion(p, 330, 108, 0.55) + flakes(15, 18);
    },

    /* 北山街：山脚、塔、屋顶与梧桐 */
    street: function (p) {
      var s = ridge(37, 96, 60, p.far) + pagoda(p, 246, 50, 1.3) + ridge(4, 150, 30, p.mid, 0.5);
      var xs = [18, 70, 132, 190, 262, 318, 366];
      xs.forEach(function (x, i) { var w = 40 + (i % 3) * 8, h = 22 + (i % 2) * 8; s += '<path d="M' + x + ' 168v-' + h + 'l' + w / 2 + ' -12l' + w / 2 + ' 12v' + h + 'z" fill="' + (i % 2 ? p.ink : p.mid) + '"/><path d="M' + (x - 3) + ' ' + (168 - h) + 'l' + (w / 2 + 3) + ' -14l' + (w / 2 + 3) + ' 14" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".9"/>'; });
      s += '<path d="M0 168h400v6H0z" fill="' + p.ink + '"/>';
      [44, 112, 172, 236, 300, 352].forEach(function (x, i) { s += bare(p, x, 168, 1.35, i + 20); });
      return s + water(p, 176, 55, 10);
    },

    /* 圣塘闸：闸门与碑亭 */
    sluice: function (p) {
      return ridge(9, 118, 36, p.far) + water(p, 150, 26, 10) +
        '<path d="M0 150h150v60H0zM250 150h150v60H250z" fill="' + p.mid + '" opacity=".75"/><path d="M0 150h150M250 150h150" stroke="' + p.ink + '" stroke-width="3"/>' +
        '<path d="M150 118h14v94h-14zM236 118h14v94h-14z" fill="' + p.ink + '"/><path d="M144 112h112v8H144z" fill="' + p.ink + '"/><path d="M166 126h68v38h-68z" fill="' + p.ink + '" opacity=".55"/>' +
        '<path d="M172 170v34M184 168v40M198 170v36M212 168v40M226 170v34" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".85"/>' +
        '<path d="M160 216q40 -8 80 0M150 228q50 -9 100 0" fill="none" stroke="' + p.line + '" stroke-width="1.6" stroke-linecap="round"/>' +
        pavilion(p, 62, 150, 1.15) + '<rect x="57" y="133" width="10" height="17" fill="' + p.light + '" opacity=".85"/>' + willow(p, 330, 150, 1.4, 31);
    },

    /* 井 / 泉眼 */
    well: function (p) {
      return ridge(43, 104, 50, p.far) + ridge(2, 132, 34, p.mid, 0.55) +
        '<rect y="150" width="400" height="100" fill="' + p.sky1 + '"/><path d="M0 150h400" stroke="' + p.line + '" stroke-width="1.5"/>' +
        '<ellipse cx="200" cy="196" rx="92" ry="30" fill="' + p.ink + '"/><ellipse cx="200" cy="192" rx="78" ry="23" fill="' + p.water + '"/>' +
        '<ellipse cx="200" cy="192" rx="52" ry="14" fill="none" stroke="' + p.mid + '" stroke-width="1.4" opacity=".8"/><ellipse cx="200" cy="192" rx="28" ry="7" fill="none" stroke="' + p.mid + '" stroke-width="1.4"/>' +
        '<ellipse cx="200" cy="192" rx="7" ry="2" fill="' + p.ink + '" opacity=".6"/>' +
        '<path d="M40 150c4 -30 10 -52 6 -84M52 150c6 -36 16 -60 14 -96M348 150c-4 -30 -12 -58 -6 -92" stroke="' + p.ink + '" stroke-width="2.4" fill="none" stroke-linecap="round"/>' +
        '<path d="M46 70l-16 8M46 86l18 -6M66 60l-18 6M66 80l16 -10M342 62l18 8M342 84l-16 -6M344 104l16 2" stroke="' + p.ink + '" stroke-width="3" stroke-linecap="round" opacity=".8"/>';
    },

    /* 茶园：等高线一样的茶垄 */
    terraces: function (p) {
      var s = ridge(53, 78, 44, p.far) + sun(p, 318, 46, 18, p.accent);
      for (var i = 0; i < 9; i++) {
        var y = 104 + i * 17, sag = 10 + i * 2.2;
        s += '<path d="M-10 ' + (y + 12) + 'Q100 ' + (y - sag) + ' 210 ' + (y + 4) + 'T410 ' + (y - 4) + 'V260H-10Z" fill="' + (i % 2 ? p.mid : p.ink) + '" opacity="' + f(0.5 + i * 0.055) + '"/>';
      }
      s += '<g fill="' + p.light + '"><path d="M118 162l8 -5 8 5zM246 190l9 -5.5 9 5.5z"/><rect x="123" y="162" width="6" height="9" fill="' + p.ink + '"/><rect x="252" y="190" width="6" height="10" fill="' + p.ink + '"/></g>';
      return s;
    },

    /* 十八棵御茶：石栏里的茶树 */
    teatree: function (p) {
      var s = ridge(71, 96, 64, p.far) + ridge(6, 140, 36, p.mid, 0.6) + '<rect y="168" width="400" height="82" fill="' + p.sky1 + '"/>';
      var r = rng(18);
      for (var i = 0; i < 9; i++) { var x = 66 + i * 34, y = 176 + (i % 2) * 14; s += '<ellipse cx="' + x + '" cy="' + y + '" rx="' + f(17 + r() * 4) + '" ry="' + f(12 + r() * 3) + '" fill="' + (i % 3 ? p.ink : p.mid) + '"/>'; }
      s += '<path d="M30 206h340M30 220h340" stroke="' + p.far + '" stroke-width="3.2"/>';
      for (var j = 0; j < 9; j++) s += '<rect x="' + (28 + j * 42.5) + '" y="198" width="6" height="30" rx="1.5" fill="' + p.line + '"/>';
      return s + '<path d="M0 228h400" stroke="' + p.line + '" stroke-width="1.4"/>';
    },

    /* 茶博：茶垄间的展厅 */
    museum: function (p) {
      var s = ridge(27, 92, 50, p.far);
      for (var i = 0; i < 4; i++) { var y = 128 + i * 12; s += '<path d="M-10 ' + (y + 8) + 'Q110 ' + (y - 8) + ' 220 ' + (y + 2) + 'T410 ' + y + 'V260H-10Z" fill="' + p.mid + '" opacity="' + f(0.45 + i * 0.1) + '"/>'; }
      s += '<path d="M96 176l64 -26 64 26z" fill="' + p.ink + '"/><rect x="108" y="176" width="104" height="30" fill="' + p.light + '"/><path d="M122 182v24M146 182v24M174 182v24M198 182v24" stroke="' + p.ink + '" stroke-width="2.4"/>' +
        '<path d="M236 186l46 -18 46 18z" fill="' + p.ink + '"/><rect x="246" y="186" width="72" height="20" fill="' + p.light + '"/><path d="M262 190v16M282 190v16M302 190v16" stroke="' + p.ink + '" stroke-width="2"/>';
      for (var k = 0; k < 3; k++) { var yy = 206 + k * 14; s += '<path d="M-10 ' + (yy + 6) + 'Q120 ' + (yy - 6) + ' 240 ' + (yy + 3) + 'T410 ' + yy + 'V260H-10Z" fill="' + p.ink + '" opacity="' + f(0.55 + k * 0.15) + '"/>'; }
      return s + tree(p, 70, 200, 1.5, p.ink) + tree(p, 344, 204, 1.7, p.ink);
    },

    /* 山径：石阶上山 */
    trail: function (p) {
      var s = ridge(83, 80, 50, p.far) + ridge(12, 130, 70, p.mid, 0.6) + ridge(47, 190, 50, p.ink, 0.75);
      var d = 'M150 250', x = 150, y = 250;
      for (var i = 0; i < 16; i++) { x += (i % 8 < 4 ? 11 : -6); y -= 9; d += 'L' + x + ' ' + y; }
      s += '<path d="' + d + '" fill="none" stroke="' + p.light + '" stroke-width="9" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="2 7"/>';
      return s + tree(p, 96, 206, 1.8, p.ink) + tree(p, 300, 190, 2.1, p.ink) + tree(p, 334, 214, 1.5, p.mid) + sun(p, 330, 44, 16, p.accent);
    },

    /* 虎跑：岩缝出泉 */
    spring: function (p) {
      return ridge(91, 70, 50, p.far) +
        '<path d="M0 60L70 40L150 72L176 132L160 186L0 196Z" fill="' + p.mid + '"/><path d="M400 50L330 34L262 76L236 138L250 188L400 198Z" fill="' + p.mid + '" opacity=".85"/>' +
        '<path d="M70 40L96 92L150 72M96 92L120 150L176 132M330 34L300 96L262 76M300 96L284 150" fill="none" stroke="' + p.ink + '" stroke-width="1.6" opacity=".55"/>' +
        '<path d="M196 96c2 20 -3 40 1 62M206 100c-2 22 4 40 0 60" stroke="' + p.accent + '" stroke-width="2.6" fill="none" stroke-linecap="round"/>' +
        '<ellipse cx="202" cy="192" rx="96" ry="26" fill="' + p.ink + '"/><ellipse cx="202" cy="189" rx="84" ry="20" fill="' + p.sky1 + '"/>' +
        '<ellipse cx="202" cy="188" rx="44" ry="10" fill="none" stroke="' + p.accent + '" stroke-width="1.5" opacity=".7"/><ellipse cx="202" cy="188" rx="20" ry="4.5" fill="none" stroke="' + p.accent + '" stroke-width="1.5"/>' +
        '<path d="M306 214h22l-3 20h-16z" fill="' + p.ink + '"/><path d="M306 214q11 -16 22 0" fill="none" stroke="' + p.ink + '" stroke-width="1.6"/>';
    },

    /* 九溪：溪水横过路面，踩石而过 */
    stream: function (p) {
      var s = ridge(101, 70, 46, p.far) + ridge(14, 112, 60, p.mid, 0.7) + ridge(33, 150, 44, p.ink, 0.5);
      s += '<path d="M236 104C200 130 250 150 196 176C140 202 180 224 96 250H330C330 226 232 214 262 184C290 158 236 138 252 104Z" fill="' + p.light + '"/>';
      s += '<path d="M228 124q10 6 20 0M214 150q14 7 28 0M176 190q22 9 54 0M150 222q40 10 110 0" fill="none" stroke="' + p.accent + '" stroke-width="1.6" stroke-linecap="round"/>';
      [[150, 206], [178, 204], [206, 203], [234, 204], [262, 206]].forEach(function (c) { s += '<ellipse cx="' + c[0] + '" cy="' + c[1] + '" rx="10" ry="4.6" fill="' + p.ink + '"/>'; });
      return s + tree(p, 60, 196, 2.2, p.ink) + tree(p, 100, 214, 1.6, p.mid) + tree(p, 330, 190, 2.4, p.ink) + tree(p, 366, 216, 1.7, p.mid);
    },

    /* 钱塘江：一线潮 */
    river: function (p) {
      var s = sun(p, 300, 58, 24, '#FFF6E0') + ridge(111, 104, 16, p.far, 0.9);
      s += '<rect y="104" width="400" height="146" fill="' + p.water + '"/>';
      s += '<path d="M0 150C60 138 120 160 190 146S330 136 400 150v18C330 152 250 172 190 164S60 156 0 168Z" fill="#fff"/>';
      s += '<path d="M0 148C60 136 120 158 190 144S330 134 400 148" fill="none" stroke="' + p.accent + '" stroke-width="2"/>';
      s += '<path d="M20 124h70M150 120h40M260 126h90M40 190h120M210 198h150M90 216h80M250 224h100" stroke="' + p.line + '" stroke-width="1.5" stroke-linecap="round" opacity=".8"/>';
      s += '<path d="M0 232h400v18H0z" fill="' + p.ink + '"/><path d="M0 232h400" stroke="' + p.mid + '" stroke-width="3"/>';
      for (var i = 0; i < 10; i++) s += '<path d="M' + (10 + i * 42) + ' 232v-9" stroke="' + p.ink + '" stroke-width="2"/>';
      return s + '<path d="M0 223h400" stroke="' + p.ink + '" stroke-width="1.6"/>';
    },

    /* 钱塘江大桥：钢桁梁 */
    truss: function (p) {
      var s = sun(p, 86, 60, 22, '#FFF6E0') + ridge(121, 124, 30, p.far) + '<rect y="130" width="400" height="120" fill="' + p.water + '"/>';
      s += '<path d="M0 144h400v6H0zM0 118h400v3H0z" fill="' + p.ink + '"/>';
      for (var i = 0; i < 16; i++) { var x = i * 26; s += '<path d="M' + x + ' 147L' + (x + 13) + ' 119L' + (x + 26) + ' 147M' + (x + 13) + ' 119V147" fill="none" stroke="' + p.ink + '" stroke-width="1.6"/>'; }
      [40, 144, 248, 352].forEach(function (x) { s += '<path d="M' + (x - 9) + ' 150h18l4 62h-26z" fill="' + p.ink + '"/><path d="M' + (x - 16) + ' 218h32M' + (x - 10) + ' 228h20" stroke="' + p.line + '" stroke-width="1.5" stroke-linecap="round"/>'; });
      return s + '<path d="M70 190h50M180 200h60M280 186h56M110 232h90" stroke="' + p.line + '" stroke-width="1.5" stroke-linecap="round" opacity=".8"/>' + boat(p, 208, 226, 1);
    }
  };

  var uid = 0;
  WM.art = function (name, routeId) {
    var p = PAL[routeId] || PAL.snow, fn = SCENES[name] || SCENES.water;
    return frame(p, fn(p), 'artg' + (++uid));
  };
  WM.artNames = Object.keys(SCENES);
})();
