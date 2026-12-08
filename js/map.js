/* 水脉地图 · 地图页
 * 状态只有四项：选中的路线、范围（景区内 / 全程往返）、打开的点位、高亮的路段。
 * 所有界面都由状态重绘；地图不可用时退到 SVG 示意图，左栏内容照常可用。
 */
(function () {
  'use strict';
  var WM = window.WM, $ = WM.$, $$ = WM.$$, esc = WM.esc, geo = WM.geo;

  var state = { route: null, scope: 'core', poi: null, seg: null };
  var map = null, lines = [], markers = {}, routeLabels = [], meMarker = null, usingFallback = false;
  var lastOverlayClick = 0;
  var mq = window.matchMedia('(max-width: 900px)');
  function isMobile() { return mq.matches; }

  var ROUTE_LABEL_POS = { snow: [120.1452, 30.2418], tea: [120.1085, 30.2262], river: [120.1205, 30.1975] };

  /* ================================================================ 启动 */
  document.addEventListener('DOMContentLoaded', function () {
    $('#brand').innerHTML = WM.brandHtml();
    $('#nav').innerHTML = WM.navHtml('map');
    $('#btn-search').innerHTML = WM.icon('search');
    $('#btn-menu').innerHTML = WM.icon('menu');
    $('#finder-icon').innerHTML = WM.icon('search');
    $('#detail-close').innerHTML = WM.icon('close');
    $('#tool-fit').innerHTML = WM.icon('fit');
    $('#tool-me').innerHTML = WM.icon('locate');

    var q = WM.params();
    if (q.route && WM.route(q.route)) state.route = q.route;
    if (q.scope === 'full') state.scope = 'full';
    var startPoi = q.poi && WM.poi(q.poi) ? q.poi : null;
    if (startPoi && !state.route) state.route = (WM.poi(startPoi).routes || [])[0] || null;

    renderBooks();
    renderRail();
    bindUi();

    WM.loadAMap().then(function (AMap) {
      buildMap(AMap);
      applyState({ fit: true, instant: true });
      if (startPoi) setTimeout(function () { openPoi(startPoi); }, 600);
    }).catch(function (err) {
      buildFallback(err);
      if (startPoi) openPoi(startPoi);
    });
  });

  /* ================================================================ 左栏：三册书 */
  function renderBooks() {
    $('#books').innerHTML = WM.routes.map(function (r) {
      return '<button class="book" type="button" role="tab" data-route="' + r.id + '" aria-selected="' + (state.route === r.id) + '" aria-label="' + esc(r.name + '，' + r.theme) + '"><span class="book__cover"></span>' +
        '<span class="book__slip">' + r.name.replace(/\s/g, '').split('').map(function (ch) { return '<i>' + esc(ch) + '</i>'; }).join('') + '</span>' +
        '<span class="book__glyph" aria-hidden="true">' + esc(r.glyph) + '</span>' +
        '<span class="book__season">' + esc(r.season) + '</span><span class="book__foot"><span class="book__en">' + esc(r.nameEn) + '</span></span></button>';
    }).join('');
    $('#books').classList.toggle('has-sel', !!state.route);
  }

  function renderRail() {
    $$('#books .book').forEach(function (b) { b.setAttribute('aria-selected', String(b.dataset.route === state.route)); });
    $('#books').classList.toggle('has-sel', !!state.route);
    $('#rail-content').innerHTML = state.route ? routeHtml(WM.route(state.route)) : overviewHtml();
  }

  function overviewHtml() {
    var p = WM.progress();
    return '<section class="ov">' +
      '<p class="ov__p">三条路线都从浙江大学紫金港校区出发并返回。景区内步行，较长的接驳段在允许骑行的道路上骑共享单车。选一册翻开，看路线、里程和沿途的故事。</p>' +
      '<table class="prog"><caption>项目进度</caption><thead><tr><th></th><th>目标</th><th>现在</th></tr></thead><tbody>' +
      '<tr><th>文化点</th><td>' + p.target + '</td><td>已列入 ' + p.listed + ' 个<small>初稿 ' + p.drafted + ' · 待补充 ' + p.planned + ' · 已核对 ' + p.verified + '；其中候选 ' + p.candidate + ' 个待确认</small></td></tr>' +
      '<tr><th>主题短片</th><td>' + p.videosTarget + '</td><td>已发布 ' + p.videosPublished + ' 支<small>主题已暂拟，尚未开拍</small></td></tr>' +
      '<tr><th>路线活动</th><td>' + p.eventsTarget + '</td><td>已举办 ' + p.eventsDone + ' 场<small>首场暂定 2026 年冬</small></td></tr>' +
      '<tr><th>参与人次</th><td>≥' + p.attendTarget + '</td><td>' + p.attend + ' 人次<small>按现场签到统计，不含工作人员</small></td></tr>' +
      '</tbody></table>' +
      '<p class="prog__note">「目标」是计划值，「现在」是网站上已有的内容。标注「初稿」的故事仍在核对出处。</p>' +
      '<p class="ov__links"><a class="btn" href="stories.html">' + WM.icon('list') + '全部文化点</a><a class="btn" href="events.html">' + WM.icon('flag') + '活动与成果</a></p>' +
      '</section>';
  }

  function modeIcon(m) { return WM.icon(m); }
  function primaryMode(modes) { return ['walk', 'bike', 'boat'].sort(function (a, b) { return modes[b] - modes[a]; })[0]; }

  function routeHtml(r) {
    var plan = WM.plan(r.id, state.scope), h = '';
    var coreKm = WM.plan(r.id, 'core').total, fullKm = WM.plan(r.id, 'full').total;
    h += '<section class="rt" data-route="' + r.id + '">';
    var art = WM.paintings && WM.paintings[r.id];
    if (art) h += '<figure class="rt__art"><img src="' + esc(art.src) + '" alt="' + esc(art.title) + '" style="object-position:' + art.pos + '"><figcaption>' + esc(art.title) + '<small>' + esc(art.credit) + '</small></figcaption></figure>';
    h += '<p class="rt__when">' + esc(r.when) + '<span>' + esc(r.whenNote) + '</span></p>';
    h += '<h2 class="rt__theme">' + esc(r.theme) + '</h2><p class="rt__en">' + esc(r.themeEn) + '</p>';
    h += '<p class="rt__lead">' + esc(r.lead) + '</p>';
    h += '<blockquote class="rt__quote">' + esc(r.quote.text) + '<cite>' + esc(r.quote.by) + '</cite></blockquote>';

    h += '<div class="scope" role="group" aria-label="查看范围">' +
      '<button type="button" data-scope="core" aria-pressed="' + (state.scope === 'core') + '">景区内<small>' + WM.fmtKm(coreKm) + '</small></button>' +
      '<button type="button" data-scope="full" aria-pressed="' + (state.scope === 'full') + '">全程往返<small>从紫金港出发 · ' + WM.fmtKm(fullKm) + '</small></button></div>';

    var dots = ''; for (var i = 1; i <= 3; i++) dots += '<i' + (i <= r.difficulty.level ? ' class="on"' : '') + '></i>';
    h += '<dl class="stats">' +
      '<div><dt>里程</dt><dd><b>' + WM.fmtKmNum(plan.total) + '</b>公里</dd></div>' +
      '<div><dt>用时（估算，含停留）</dt><dd>约<b> ' + WM.fmtHours(plan.totalMin).replace(' 小时', '') + '</b>小时</dd></div>' +
      '<div><dt>体力</dt><dd class="is-text"><b>' + esc(r.difficulty.label) + '</b><span class="dots">' + dots + '</span></dd></div></dl>';

    h += '<div class="modebar" aria-hidden="true">' + plan.segs.map(function (s) { return '<i data-mode="' + s.seg.mode + '" style="flex:' + Math.max(1, Math.round(s.len)) + '"></i>'; }).join('') + '</div>';
    h += '<ul class="modes">' + ['walk', 'bike', 'boat'].filter(function (m) { return plan.byMode[m] > 0; }).map(function (m) {
      return '<li data-mode="' + m + '">' + modeIcon(m) + WM.modes[m].name + ' ' + WM.fmtKm(plan.byMode[m]) + '</li>';
    }).join('') + '</ul>';
    h += '<p class="rt__diff">' + esc(r.difficulty.note) + '</p>';

    h += '<div class="rt__act">';
    if (r.tour3d) h += '<a class="btn btn--solid" href="tour.html">' + WM.icon('cube') + '进入 3D 游览</a>';
    h += '<a class="btn" href="guide.html?route=' + r.id + '">' + WM.icon('doc') + '路线指南</a>' +
      '<button class="btn" type="button" data-act="gpx">' + WM.icon('download') + 'GPX 轨迹</button></div>';
    if (plan.hasDraft) h += '<p class="rt__draft">含草拟路段：由导航引擎生成，尚未实地踏勘。里程和时间会随踏勘结果更新，请勿直接用于导航。</p>';

    // 行程
    h += '<h3>行程<small>点站名看故事，点路段看位置</small></h3><ol class="tl">';
    plan.stops.forEach(function (s, i) {
      var p = s.poi, meta = s.role === 'start' ? '起点' : s.role === 'end' ? '终点' : (s.stay ? '停留约 ' + s.stay + ' 分钟' : '');
      var tag = p.kind === 'transfer' ? '换乘' : p.kind === 'meeting' ? '集合' : p.status === 'planned' ? '待补充' : p.tier === 'candidate' ? '候选' : '';
      h += '<li class="tl__stop" data-poi="' + p.id + '" data-kind="' + p.kind + '" data-status="' + (p.status || '') + '"><button type="button"><i class="tl__dot"></i>' +
        '<span class="tl__name">' + esc(p.name) + (tag ? '<small>' + tag + '</small>' : '') + '</span><span class="tl__meta">' + meta + '</span></button></li>';
      var leg = plan.legs[i];
      if (leg) {
        var pm = primaryMode(leg.modes), parts = ['walk', 'bike', 'boat'].filter(function (m) { return leg.modes[m] > 20; }).map(function (m) { return WM.modes[m].name; });
        h += '<li class="tl__leg" data-mode="' + pm + '" data-leg="' + i + '"><button type="button">' + modeIcon(pm) + parts.join(' + ') + ' ' + WM.fmtKm(leg.len) + ' · 约 ' + WM.fmtMin(leg.min) + '</button>' +
          leg.segs.map(function (sg) { return '<p class="tl__note" data-seg="' + sg.id + '">' + esc(sg.note) + (sg.status === 'draft' ? '<span class="tl__draft">草拟</span>' : '') + '</p>'; }).join('') + '</li>';
      }
    });
    h += '</ol>';

    // 备选线
    if (plan.alt.length) {
      h += '<ul class="pr">' + plan.alt.map(function (a) { return '<li><b>' + esc(a.seg.name) + '<span class="unv">' + WM.fmtKm(a.len) + ' · 草拟</span></b><span>' + esc(a.seg.note) + ' 地图上以细点线显示。</span></li>'; }).join('') + '</ul>';
    }

    // 实用信息
    var pr = r.practical;
    function list(items, withFlag) {
      return '<ul class="pr">' + items.map(function (x) { return '<li><b>' + esc(x.name) + (withFlag && !x.verified ? '<span class="unv">待踏勘确认</span>' : '') + '</b><span>' + esc(x.note) + '</span></li>'; }).join('') + '</ul>';
    }
    h += '<h3>补给与退出</h3><p class="pr__h">补给点</p>' + list(pr.supplies, true) + '<p class="pr__h">可以提前结束的地方</p>' + list(pr.exits, true);
    h += '<h3>备选安排</h3>' + list(pr.alternatives, false);
    h += '<ul class="rt__notes">' + pr.notes.map(function (n) { return '<li>' + esc(n) + '</li>'; }).join('') + '</ul>';

    if (r.nearby && r.nearby.length) {
      h += '<h3>沿线延伸<small>不在步行线上，可线上探索</small></h3><div class="nearby">' + r.nearby.map(function (id) {
        var p = WM.poi(id); return p ? '<button type="button" data-poi="' + id + '">' + WM.icon('pin') + esc(p.name) + '</button>' : '';
      }).join('') + '</div>';
    }
    h += '</section>';
    return h;
  }

  /* ================================================================ 交互绑定 */
  function bindUi() {
    $('#books').addEventListener('click', function (e) {
      var b = e.target.closest('.book'); if (!b) return;
      selectRoute(state.route === b.dataset.route ? null : b.dataset.route);
    });

    $('#rail-content').addEventListener('click', function (e) {
      var t;
      if ((t = e.target.closest('[data-scope]'))) { state.scope = t.dataset.scope; state.seg = null; renderRail(); applyState({ fit: true }); return; }
      if ((t = e.target.closest('[data-act="gpx"]'))) { WM.downloadGpx(state.route, state.scope); toast('已生成 GPX（WGS-84 坐标）' + (WM.plan(state.route, state.scope).hasDraft ? '，含草拟路段' : '')); return; }
      if ((t = e.target.closest('.tl__stop, .nearby [data-poi]'))) { openPoi(t.dataset.poi); return; }
      if ((t = e.target.closest('.tl__leg'))) { focusLeg(+t.dataset.leg); return; }
    });
    $('#rail-content').addEventListener('mouseover', function (e) {
      var t = e.target.closest('.tl__stop'); hoverPoi(t ? t.dataset.poi : null);
    });
    $('#rail-content').addEventListener('mouseleave', function () { hoverPoi(null); });

    $('#detail-close').addEventListener('click', closeDetail);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { if ($('#finder-list').children.length) { clearFinder(); } else if (state.poi) closeDetail(); }
    });

    $('#tool-in').addEventListener('click', function () { if (map) map.zoomIn(); });
    $('#tool-out').addEventListener('click', function () { if (map) map.zoomOut(); });
    $('#tool-fit').addEventListener('click', function () { fit(); });
    $('#tool-me').addEventListener('click', locateMe);

    // 手机：菜单与搜索
    $('#btn-menu').addEventListener('click', function (e) {
      e.stopPropagation();
      var open = $('#nav .nav').classList.toggle('is-open'); this.setAttribute('aria-expanded', String(open));
    });
    $('#btn-search').addEventListener('click', function () {
      var f = $('#finder'); f.classList.toggle('is-open'); if (f.classList.contains('is-open')) $('#finder-input').focus();
    });
    document.addEventListener('click', function (e) {
      if (!e.target.closest('#nav, #btn-menu')) { var n = $('#nav .nav'); if (n) n.classList.remove('is-open'); }
      if (!e.target.closest('#finder, #btn-search')) clearFinder();
    });

    bindFinder();
    bindSheet();
    mq.addEventListener ? mq.addEventListener('change', function () { fit(); }) : null;
  }

  /* ---------------- 搜索 ---------------- */
  var finderCur = -1, finderHits = [];
  function bindFinder() {
    var input = $('#finder-input'), list = $('#finder-list');
    function search() {
      var q = input.value.trim().toLowerCase(); finderCur = -1;
      if (!q) { list.innerHTML = ''; finderHits = []; return; }
      finderHits = [];
      WM.routes.forEach(function (r) { if ((r.name + r.nameEn + r.theme).toLowerCase().indexOf(q.replace(/\s/g, '')) >= 0 || r.name.replace(/\s|·/g, '').indexOf(q) >= 0) finderHits.push({ type: 'route', id: r.id, name: r.name, sub: '路线 · ' + r.theme }); });
      WM.pois.forEach(function (p) {
        var hay = (p.name + ' ' + (p.nameEn || '') + ' ' + (p.tagline || '') + ' ' + (p.desc || '')).toLowerCase();
        if (hay.indexOf(q) >= 0) finderHits.push({ type: 'poi', id: p.id, name: p.name, rank: (p.name.toLowerCase().indexOf(q) >= 0 ? 0 : 2) + (p.kind === 'cultural' ? 0 : 1),
          sub: (p.kind === 'cultural' ? '文化点' : p.kind === 'meeting' ? '集合点' : '换乘点') + ' · ' + (p.routes || []).map(function (id) { return WM.route(id).name; }).join('、') });
      });
      finderHits.sort(function (a, b) { return (a.rank || 0) - (b.rank || 0); });       // 名字里就有的排前面
      finderHits = finderHits.slice(0, 8);
      list.innerHTML = finderHits.length ? finderHits.map(function (h, i) { return '<button type="button" role="option" data-i="' + i + '">' + esc(h.name) + '<small>' + esc(h.sub) + '</small></button>'; }).join('')
        : '<p class="finder__none">没有找到「' + esc(input.value.trim()) + '」。试试景点名，比如“湖心亭”。</p>';
    }
    function pick(i) {
      var h = finderHits[i]; if (!h) return;
      input.value = ''; clearFinder(); input.blur();
      if (h.type === 'route') selectRoute(h.id); else openPoi(h.id);
    }
    input.addEventListener('input', search);
    input.addEventListener('focus', search);
    input.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault(); if (!finderHits.length) return;
        finderCur = (finderCur + (e.key === 'ArrowDown' ? 1 : -1) + finderHits.length) % finderHits.length;
        $$('button', list).forEach(function (b, i) { b.classList.toggle('is-cur', i === finderCur); });
      } else if (e.key === 'Enter') { e.preventDefault(); pick(finderCur < 0 ? 0 : finderCur); }
    });
    list.addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) pick(+b.dataset.i); });
  }
  function clearFinder() { $('#finder-list').innerHTML = ''; finderHits = []; if (isMobile()) $('#finder').classList.remove('is-open'); }

  /* ---------------- 手机底部抽屉 ---------------- */
  function snap(to) { $('#rail').dataset.snap = to; }
  function bindSheet() {
    var rail = $('#rail'), startY = 0, startT = 0, dragging = false, moved = false, H = 0;
    function currentT() { var m = new DOMMatrixReadOnly(getComputedStyle(rail).transform); return m.m42; }
    function down(e) {
      if (!isMobile()) return;
      if (e.target.closest('.book')) return;                 // 书本身留给点击
      dragging = true; moved = false; H = rail.offsetHeight; startY = e.clientY; startT = currentT();
      rail.classList.add('is-drag'); try { e.currentTarget.setPointerCapture(e.pointerId); } catch (_) {}
    }
    function move(e) {
      if (!dragging) return;
      var dy = e.clientY - startY; if (Math.abs(dy) > 6) moved = true;
      rail.style.transform = 'translateY(' + Math.max(0, Math.min(H - 80, startT + dy)) + 'px)';
    }
    function up(e) {
      if (!dragging) return; dragging = false; rail.classList.remove('is-drag');
      var t = currentT(); rail.style.transform = '';
      if (!moved) { snap(rail.dataset.snap === 'peek' ? 'half' : rail.dataset.snap === 'half' ? 'full' : 'peek'); return; }
      var frac = t / H, dir = e.clientY - startY;
      snap(frac < 0.22 ? 'full' : frac < 0.66 ? (dir > 60 && rail.dataset.snap === 'half' ? 'peek' : 'half') : 'peek');
      setTimeout(function () { if (!state.poi) fit(); }, 420);
    }
    [$('#rail-grip'), $('#rail-intro')].forEach(function (el) {
      el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move);
      el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    });
  }

  /* ================================================================ 状态变更 */
  function selectRoute(id, opts) {
    opts = opts || {};
    state.route = id; state.seg = null;
    if (!id) state.poi = null;
    renderRail();
    if (!opts.keepDetail) closeDetail(true);
    applyState({ fit: !opts.noFit });
    if (!opts.keepScroll) $('#rail-scroll').scrollTop = 0;
    if (isMobile()) snap(id ? 'half' : 'peek');
    syncUrl();
  }

  function openPoi(id) {
    var p = WM.poi(id); if (!p) return;
    var pr = (p.routes || [])[0];
    if (p.kind === 'cultural' && (!state.route || (p.routes || []).indexOf(state.route) < 0)) {
      state.route = pr; state.seg = null; renderRail(); if (isMobile()) snap('peek');
    } else if (!state.route && p.kind !== 'meeting') { state.route = pr; renderRail(); }
    if (p.kind === 'meeting' && state.route && state.scope !== 'full') { state.scope = 'full'; renderRail(); }
    state.poi = id;
    $('#detail-body').innerHTML = WM.poiDetail(p, { context: 'map' });
    $('#detail-body').scrollTop = 0;
    $('#detail').classList.add('is-open');
    $('#detail').dataset.route = pr || '';
    applyState({});
    focusPoi(p);
    $$('#rail-content .tl__stop').forEach(function (li) { li.classList.toggle('is-on', li.dataset.poi === id); });
    syncUrl();
  }

  function closeDetail(silent) {
    if (!state.poi && !$('#detail').classList.contains('is-open')) return;
    state.poi = null;
    $('#detail').classList.remove('is-open');
    $$('#rail-content .tl__stop.is-on').forEach(function (li) { li.classList.remove('is-on'); });
    if (silent !== true) { applyState({}); syncUrl(); }
  }

  function syncUrl() {
    var parts = [];
    if (state.route) parts.push('route=' + state.route);
    if (state.route && state.scope === 'full') parts.push('scope=full');
    if (state.poi) parts.push('poi=' + state.poi);
    try { history.replaceState(null, '', parts.length ? '#' + parts.join('&') : location.pathname + location.search); } catch (_) {}
  }

  function toast(msg, ms) {
    var t = $('#toast'); t.innerHTML = msg; t.classList.add('is-on');
    clearTimeout(toast.timer); toast.timer = setTimeout(function () { t.classList.remove('is-on'); }, ms || 3200);
  }

  /* ================================================================ 高德地图 */
  function buildMap(AMap) {
    map = new AMap.Map('map', {
      zoom: 12, center: [120.118, 30.245], viewMode: '2D', mapStyle: WM.config.amap.style2d,
      features: ['bg', 'road', 'point'], showLabel: true, rotateEnable: false, pitchEnable: false, jogEnable: false, zooms: [10, 19]
    });
    window.__map = map;   // 调试用：控制台里 __map.getZoom()

    WM.routes.forEach(function (r) {
      var color = WM.theme[r.id].color;
      r.segments.forEach(function (s) {
        var path = WM.tracks[s.track]; if (!path) return;
        var boat = s.mode === 'boat', bike = s.mode === 'bike', alt = s.scope === 'alt';
        var line = new AMap.Polyline({
          path: path, strokeColor: boat ? WM.theme.boat : color, strokeWeight: 5, strokeOpacity: 1,
          strokeStyle: (boat || bike || alt) ? 'dashed' : 'solid', strokeDasharray: alt ? [2, 7] : boat ? [10, 7] : bike ? [4, 6] : undefined,
          isOutline: !bike && !alt, outlineColor: '#ffffff', borderWeight: 1.5, lineJoin: 'round', lineCap: 'round', cursor: 'pointer', zIndex: 50
        });
        var hit = new AMap.Polyline({ path: path, strokeColor: '#ffffff', strokeWeight: 22, strokeOpacity: 0.01, cursor: 'pointer', zIndex: 40 });
        [line, hit].forEach(function (l) { l.on('click', function () { lastOverlayClick = Date.now(); onSegClick(r, s); }); });
        map.add([hit, line]);
        lines.push({ route: r.id, seg: s, line: line, hit: hit, color: boat ? WM.theme.boat : color });
      });
      // 总览时的路线名
      var div = document.createElement('div'); div.className = 'rl'; div.dataset.route = r.id;
      div.innerHTML = esc(r.name) + '<small>' + esc(r.season) + '</small>';
      var lm = new AMap.Marker({ position: ROUTE_LABEL_POS[r.id], content: div, anchor: 'top-left', offset: new AMap.Pixel(0, 0), zIndex: 130 });
      lm.on('click', function () { lastOverlayClick = Date.now(); selectRoute(r.id); });
      map.add(lm); routeLabels.push({ m: lm, div: div });
    });

    WM.pois.forEach(function (p) {
      var div = document.createElement('div');
      div.className = 'mk mk--' + p.kind + (p.tier === 'candidate' ? ' mk--cand' : '') + (p.status === 'planned' ? ' mk--planned' : '');
      if (p.kind !== 'meeting') div.dataset.route = (p.routes || [])[0];
      div.innerHTML = '<i></i><span>' + esc(p.name) + '</span>';
      var m = new AMap.Marker({ position: p.pos, content: div, anchor: 'top-left', offset: new AMap.Pixel(0, 0), zIndex: p.kind === 'cultural' ? 120 : 110 });
      m.on('click', function () { lastOverlayClick = Date.now(); openPoi(p.id); });
      map.add(m); markers[p.id] = { m: m, div: div, poi: p };
    });

    map.on('click', function () { if (Date.now() - lastOverlayClick < 350) return; if (state.poi) closeDetail(); });
    map.on('zoomend', updateMarkers);
    map.on('moveend', updateMarkers);
  }

  function lineVisible(l) {
    var sc = l.seg.scope;
    if (!state.route) return sc !== 'alt';
    if (l.route !== state.route) return sc === 'core';
    if (sc === 'alt') return true;
    return state.scope === 'full' || sc === 'core';
  }

  function applyState(opts) {
    opts = opts || {};
    if (usingFallback) { renderFallback(); return; }
    if (!map) return;
    lines.forEach(function (l) {
      var vis = lineVisible(l), sel = state.route && l.route === state.route, other = state.route && !sel;
      var connect = l.seg.scope === 'approach' || l.seg.scope === 'return', alt = l.seg.scope === 'alt';
      var hot = sel && state.seg && (state.seg === l.seg.id || (l.seg.group && state.segGroup === l.seg.group));
      if (!vis) { l.line.hide(); l.hit.hide(); return; }
      l.line.show(); l.hit.show();
      l.line.setOptions({
        strokeWeight: alt ? 3 : other ? 3 : connect ? (sel ? 4 : 3) : (hot ? 8 : sel ? 6 : 5),
        strokeOpacity: other ? 0.3 : state.poi && sel && !hot ? 0.75 : alt ? 0.8 : connect && !sel ? 0.6 : 1,
        zIndex: hot ? 70 : sel ? 60 : 50,
        showDir: !!(sel && !connect && !alt)
      });
    });
    routeLabels.forEach(function (rl) { rl.div.classList.toggle('is-hidden', !!state.route); });
    updateMarkers();
    if (opts.fit) fit(opts.instant);
  }

  function updateMarkers() {
    if (!map) return;
    var z = map.getZoom(), vw = window.innerWidth;
    Object.keys(markers).forEach(function (id) {
      var mk = markers[id], p = mk.poi, inRoute = !state.route || (p.routes || []).indexOf(state.route) >= 0;
      var hidden = (!state.route && p.kind === 'transfer') || (state.route && p.kind === 'meeting' && state.scope !== 'full');
      mk.div.classList.toggle('is-hidden', !!hidden);
      mk.div.classList.toggle('is-dim', !inRoute);
      mk.div.classList.toggle('is-on', state.poi === id);
      var label = state.route ? (inRoute && (z >= 13.4 || p.kind === 'meeting')) : (p.kind === 'meeting' || z >= 14.2);
      mk.div.classList.toggle('show-label', !!label);
      // 标签在屏幕右缘附近时翻到圆点左侧；圆点本身移出屏幕时干脆不显示标签，避免半截字
      var px = map.lngLatToContainer(p.pos);
      var x = px == null ? 0 : (px.x != null ? px.x : px.getX());
      mk.div.classList.toggle('is-flip', x > vw - 104);
      mk.div.classList.toggle('is-out', x < 8 || x > vw - 8);
      mk.m.setzIndex(state.poi === id ? 200 : p.kind === 'cultural' ? 120 : 110);
    });
  }

  function hoverPoi(id) {
    Object.keys(markers).forEach(function (k) { if (k !== state.poi) markers[k].div.classList.toggle('is-on', k === id); });
  }

  function avoid() {
    var H = window.innerHeight;
    if (isMobile()) {
      // 高德 setFitView 的 avoid 顺序是「上、下、左、右」。
      // 下边留出抽屉实际露出的高度；右边留出点位标签的宽度，免得贴边被裁。
      var rail = $('#rail').getBoundingClientRect();
      var bottom = Math.max(120, Math.round(H - rail.top)) + 16;
      return [74, bottom, 24, 96];
    }
    var railW = $('#rail').offsetWidth;
    return [90, 70, railW + 50, $('#detail').classList.contains('is-open') ? 480 : 70];
  }

  function fit(instant) {
    if (!map) return;
    var targets = lines.filter(function (l) { return lineVisible(l) && (!state.route || l.route === state.route) && l.seg.scope !== 'alt'; }).map(function (l) { return l.line; });
    if (!targets.length) return;
    map.setFitView(targets, !!instant, avoid(), 17);
  }

  function focusPoi(p) {
    if (!map) return;
    var mk = markers[p.id]; if (!mk) return;
    var a = avoid(); if (isMobile()) a = [70, 20, 20, 20];
    map.setFitView([mk.m], false, a, Math.max(15.5, Math.min(16.5, map.getZoom())));
  }

  function focusLeg(i) {
    var plan = WM.plan(state.route, state.scope), leg = plan.legs[i]; if (!leg) return;
    var first = leg.segs[0] || (plan.segs.filter(function (s) { return s.d1 > leg.from.d; })[0] || {}).seg;
    state.seg = first ? first.id : null; state.segGroup = first ? first.group : null;
    applyState({});
    if (map) {
      var path = geo.slice(plan.path, plan.cum, leg.from.d, leg.to.d);
      var tmp = new AMap.Polyline({ path: path, strokeOpacity: 0 }); map.add(tmp);
      map.setFitView([tmp], false, avoid(), 17); setTimeout(function () { map.remove(tmp); }, 50);
    }
    if (isMobile()) snap('peek');
  }

  function onSegClick(r, s) {
    var changed = state.route !== r.id;
    if (changed) { state.route = r.id; }
    if ((s.scope === 'approach' || s.scope === 'return') && state.scope !== 'full') { state.scope = 'full'; changed = true; }
    state.seg = s.id; state.segGroup = s.group || null;
    if (changed) { renderRail(); syncUrl(); }
    applyState({ fit: changed });
    var note = $('#rail-content .tl__note[data-seg="' + s.id + '"]');
    if (note) {
      var leg = note.closest('.tl__leg'); leg.classList.remove('is-flash'); void leg.offsetWidth; leg.classList.add('is-flash');
      if (isMobile()) snap('half');
      setTimeout(function () { leg.scrollIntoView({ block: 'center', behavior: WM.reducedMotion() ? 'auto' : 'smooth' }); }, isMobile() ? 380 : 0);
    }
    var len = geo.length(WM.tracks[s.track]);
    toast(esc(s.name) + ' · ' + WM.modes[s.mode].name + ' ' + WM.fmtKm(len) + (s.status === 'draft' ? ' · 草拟' : ''), 2600);
  }

  /* ---------------- 我的位置 ---------------- */
  function locateMe() {
    var btn = $('#tool-me');
    if (!navigator.geolocation) { toast('这台设备不支持定位。'); return; }
    if (location.protocol !== 'https:' && location.hostname !== 'localhost' && location.hostname !== '127.0.0.1') { toast('定位需要通过 https 访问本站。'); return; }
    btn.classList.add('is-on'); toast('正在定位…', 8000);
    navigator.geolocation.getCurrentPosition(function (pos) {
      var g = geo.wgs2gcj([pos.coords.longitude, pos.coords.latitude]);
      var near = WM.pois.filter(function (p) { return p.kind !== 'meeting'; }).map(function (p) { return { p: p, d: geo.dist(g, p.pos) }; }).sort(function (a, b) { return a.d - b.d; })[0];
      if (map) {
        if (!meMarker) { var d = document.createElement('div'); d.className = 'me'; meMarker = new AMap.Marker({ position: g, content: d, anchor: 'top-left', offset: new AMap.Pixel(0, 0), zIndex: 300 }); map.add(meMarker); }
        else meMarker.setPosition(g);
        if (near.d < 30000) map.setFitView([meMarker, markers[near.p.id].m], false, avoid(), 16); else map.setCenter(g);
      }
      toast(near.d < 30000 ? '离你最近：' + esc(near.p.name) + ' · ' + WM.fmtKm(near.d) + '<button type="button" id="toast-go">看看</button>' : '你现在离三条路线都比较远。', 7000);
      var go = $('#toast-go'); if (go) go.addEventListener('click', function () { openPoi(near.p.id); });
    }, function (err) {
      btn.classList.remove('is-on');
      toast(err.code === 1 ? '没有拿到定位权限。可以在浏览器设置里允许本站使用位置。' : '暂时定位不到，请到开阔处再试。', 5000);
    }, { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 });
  }

  /* ================================================================ 示意图（在线地图不可用时） */
  function buildFallback(err) {
    usingFallback = true;
    var el = $('#map'); el.classList.add('is-fallback');
    var why = { 'no-key': '还没有配置高德地图 Key。', network: '连不上高德地图服务。', timeout: '高德地图加载超时。', load: '高德地图没有正确加载。' }[err && err.message] || '在线地图暂时不可用。';
    var note = document.createElement('div'); note.className = 'fallback-note';
    note.innerHTML = '<b>正在显示路线示意图</b>' + why + '路线、点位和故事仍可查看；检查网络后刷新页面即可恢复在线地图。';
    document.body.appendChild(note);
    $('.tools').style.display = 'none'; $('.legend').style.display = 'none';
    el.addEventListener('click', function (e) { var g = e.target.closest('.sk-poi'); if (g) openPoi(g.dataset.poi); else if (state.poi) closeDetail(); });
    renderFallback();
  }
  function renderFallback() {
    var plans = (state.route ? [state.route] : WM.routes.map(function (r) { return r.id; })).map(function (id) { return WM.plan(id, state.route ? state.scope : 'full'); });
    var extra = state.route ? (WM.route(state.route).nearby || []).map(WM.poi) : [];
    var sk = WM.sketch({ plans: plans, width: 900, height: 700, pad: 40, labels: !!state.route, interactive: true, alt: !!state.route, pois: extra });
    $('#map').innerHTML = sk.svg;
  }
})();
