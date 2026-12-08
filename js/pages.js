/* 水脉地图 · 内容页：文化点与短片、活动与成果、路线指南
 * 三个页面共用一个脚本，按 <body> 的 class 决定执行哪一段。内容全部来自 data/ 下的文件。
 */
(function () {
  'use strict';
  var WM = window.WM, $ = WM.$, $$ = WM.$$, esc = WM.esc;

  document.addEventListener('DOMContentLoaded', function () {
    var b = document.body.classList;
    if (b.contains('page-stories')) stories();
    if (b.contains('page-events')) events();
    if (b.contains('page-guide')) guide();
  });

  function routeName(id) { var r = WM.route(id); return r ? r.name : ''; }
  var VIDEO_STATUS = { planned: '策划中', shooting: '拍摄中', editing: '后期制作', published: '已发布' };
  var EVENT_STATUS = { planning: '筹备中', open: '报名中', done: '已举办' };
  var OUT_STATUS = { planned: '未开始', progress: '进行中', done: '已完成' };

  /* ================================================================ 文化点与短片 */
  function heroArt(key) {
    var a = WM.paintings && WM.paintings[key], h = $('.hero'); if (!a || !h) return;
    h.insertAdjacentHTML('afterbegin', '<figure class="hero__art"><img src="' + esc(a.src) + '" alt="' + esc(a.title) + '" style="object-position:' + a.pos + '"><figcaption>' + esc(a.title) + ' · ' + esc(a.credit) + '</figcaption></figure>');
  }
  function stories() {
    heroArt('xihu');
    var pois = WM.cultural(), prog = WM.progress(), filter = { route: 'all', state: 'all' };
    pois.forEach(function (p) { WM.poi(p.id); });               // 触发图片合并

    // 二十格进度
    var order = pois.slice().sort(function (a, b) { return (a.tier === 'main' ? 0 : 1) - (b.tier === 'main' ? 0 : 1); });
    var h = '';
    for (var i = 0; i < prog.target; i++) {
      var p = order[i];
      if (p) h += '<button type="button" class="slot slot--' + (p.status === 'verified' ? 'verified' : p.status === 'planned' ? 'planned' : p.tier === 'candidate' ? 'cand' : 'draft') + '" data-route="' + p.routes[0] + '" data-poi="' + p.id + '" title="' + esc(p.name) + '"><span class="sr">' + esc(p.name) + '</span></button>';
      else h += '<span class="slot slot--open" title="待选定"></span>';
    }
    $('#slots').innerHTML = h;
    $('#slots-key').innerHTML =
      '<li><i class="slot slot--verified"></i>已核对 ' + prog.verified + '</li>' +
      '<li><i class="slot slot--draft"></i>初稿，待核对 ' + pois.filter(function (p) { return p.status === 'draft' && p.tier === 'main'; }).length + '</li>' +
      '<li><i class="slot slot--cand"></i>候选点，待团队确认 ' + prog.candidate + '</li>' +
      '<li><i class="slot slot--planned"></i>已列入，内容待补充 ' + prog.planned + '</li>' +
      '<li><i class="slot slot--open"></i>待选定 ' + prog.open + '</li>';

    // 筛选
    function chips() {
      var r = [['all', '全部路线']].concat(WM.routes.map(function (x) { return [x.id, x.name]; }));
      var s = [['all', '全部状态'], ['main', '行程主点'], ['candidate', '候选点'], ['planned', '待补充']];
      $('#filters').innerHTML = '<div>' + r.map(function (x) { return '<button type="button" data-f="route" data-v="' + x[0] + '"' + (x[0] !== 'all' ? ' data-route="' + x[0] + '"' : '') + ' aria-pressed="' + (filter.route === x[0]) + '">' + esc(x[1]) + '</button>'; }).join('') + '</div>' +
        '<div>' + s.map(function (x) { return '<button type="button" data-f="state" data-v="' + x[0] + '" aria-pressed="' + (filter.state === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</div>';
    }
    function grid() {
      var list = pois.filter(function (p) {
        if (filter.route !== 'all' && p.routes.indexOf(filter.route) < 0) return false;
        if (filter.state === 'main') return p.tier === 'main' && p.status !== 'planned';
        if (filter.state === 'candidate') return p.tier === 'candidate';
        if (filter.state === 'planned') return p.status === 'planned';
        return true;
      });
      var g = list.map(function (p) {
        return '<a class="pcard" href="#poi=' + p.id + '" data-poi="' + p.id + '" data-route="' + p.routes[0] + '">' + WM.media(p, { noCaption: true }) +
          '<div class="pcard__txt"><p class="pcard__chips">' + WM.routeChip(p.routes[0]) + WM.statusChip(p.status) + (p.tier === 'candidate' ? '<span class="chip chip--cand">候选点</span>' : '') + '</p>' +
          '<h3>' + esc(p.name) + '</h3><p>' + esc(p.status === 'planned' ? '已列入计划，故事与图片待补充。' : p.tagline) + '</p></div></a>';
      }).join('');
      if (filter.route === 'all' && filter.state === 'all') for (var i = 0; i < prog.open; i++) g += '<div class="pcard pcard--open"><div class="pcard__txt"><h3>待选定</h3><p>这个位置留给以后选定并核对的文化点。</p></div></div>';
      $('#grid').innerHTML = g || '<p class="empty">这个筛选条件下暂时没有点位。</p>';
    }
    chips(); grid();
    $('#filters').addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; filter[b.dataset.f] = b.dataset.v; chips(); grid(); });

    // 阅读层
    var reader = $('#reader'), lastFocus = null;
    $('#reader-close').innerHTML = WM.icon('close');
    function open(id, push) {
      var p = WM.poi(id); if (!p || p.kind !== 'cultural') return;
      lastFocus = document.activeElement;
      reader.dataset.route = p.routes[0];
      $('#reader-body').innerHTML = WM.poiDetail(p, { context: 'stories' });
      reader.hidden = false; document.body.classList.add('is-reading'); $('#reader-body').scrollTop = 0; $('#reader-close').focus();
      if (push !== false) try { history.replaceState(null, '', '#poi=' + id); } catch (_) {}
    }
    function close() {
      reader.hidden = true; document.body.classList.remove('is-reading');
      try { history.replaceState(null, '', location.pathname); } catch (_) {}
      if (lastFocus && lastFocus.focus) lastFocus.focus();
    }
    document.addEventListener('click', function (e) {
      var t = e.target.closest('[data-poi]');
      if (t && !t.closest('.reader')) { e.preventDefault(); open(t.dataset.poi); return; }
      if (e.target === reader) close();
    });
    $('#reader-close').addEventListener('click', close);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !reader.hidden) close(); });

    // 短片
    $('#vgrid').innerHTML = (WM.videos || []).map(function (v, i) {
      var ready = v.status === 'published' && (v.src || v.embed);
      var media = ready ? (v.embed ? '<iframe src="' + esc(v.embed) + '" title="' + esc(v.title) + '" loading="lazy" allowfullscreen></iframe>' : '<video controls preload="none" ' + (v.poster ? 'poster="' + esc(v.poster) + '"' : '') + ' src="' + esc(v.src) + '"></video>')
        : WM.art(v.art, v.routes[0]) + '<span class="vcard__state">' + (VIDEO_STATUS[v.status] || '策划中') + '</span>';
      return '<article class="vcard' + (ready ? '' : ' vcard--todo') + '" id="video-' + v.id + '" data-route="' + v.routes[0] + '"><div class="vcard__media">' + media + '</div>' +
        '<div class="vcard__txt"><p class="vcard__n">第 ' + (i + 1) + ' 支 · ' + v.routes.map(routeName).join(' / ') + (v.duration ? ' · ' + esc(v.duration) : '') + '</p><h3>《' + esc(v.title) + '》</h3><p>' + esc(v.theme) + '</p>' +
        '<p class="vcard__pois">' + v.pois.map(function (id) { var p = WM.poi(id); return p ? '<a href="#poi=' + id + '" data-poi="' + id + '">' + esc(p.name) + '</a>' : ''; }).join('') + '</p>' +
        (v.text ? '<p><a class="btn" href="' + esc(v.text) + '">' + WM.icon('doc') + '配套文字</a></p>' : '') + '</div></article>';
    }).join('');

    window.addEventListener('hashchange', function () { var h = WM.params(); if (h.poi) open(h.poi, false); });
    var q = WM.params();
    if (q.poi) open(q.poi, false);
    else if (location.hash.indexOf('#video-') === 0) { var el = $(location.hash); if (el) setTimeout(function () { el.scrollIntoView({ block: 'center' }); el.classList.add('is-target'); }, 80); }
  }

  /* ================================================================ 活动与成果 */
  function events() {
    heroArt('qianli');
    var prog = WM.progress(), L = WM.config.links;
    // 参与人次：三十个圆点
    var dots = ''; for (var i = 0; i < prog.attendTarget; i++) dots += '<i' + (i < prog.attend ? ' class="on"' : '') + '></i>';
    $('#meter').innerHTML = '<div class="meter__dots" aria-hidden="true">' + dots + '</div>' +
      '<p class="meter__txt"><b>' + prog.attend + '</b> / ' + prog.attendTarget + ' 人次<span>三场活动累计的目标是不少于 ' + prog.attendTarget + ' 人次，按现场签到统计，不含工作人员。这是计划目标；左边的圆点只在活动举办并签到之后才会填上。</span></p>';

    $('#event-list').innerHTML = (WM.events || []).map(function (e, i) {
      var r = WM.route(e.route), plan = WM.plan(e.route, 'core'), full = WM.plan(e.route, 'full');
      var when = e.date ? e.date.replace(/^(\d+)-(\d+)-(\d+)$/, function (_, y, m, d) { return y + ' 年 ' + (+m) + ' 月 ' + (+d) + ' 日'; }) : e.when;
      var signup = e.status === 'done' ? '' : (L.signup && e.status === 'open' ? '<a class="btn btn--solid" href="' + esc(L.signup) + '" target="_blank" rel="noopener">报名参加</a>' : '<span class="btn is-off">报名通道待开放</span>');
      return '<article class="ecard" id="event-' + e.id + '" data-route="' + e.route + '">' +
        '<header class="ecard__head"><p class="ecard__n">第 ' + '一二三'.charAt(i) + ' 场 · ' + esc(r.season) + '</p><h2>' + esc(e.title) + '</h2><p class="ecard__sub">' + esc(e.subtitle) + '</p>' +
        '<span class="chip chip--status ' + (e.status === 'done' ? 'is-verified' : 'is-draft') + '">' + EVENT_STATUS[e.status] + '</span></header>' +
        '<dl class="ecard__facts"><div><dt>时间</dt><dd>' + esc(when) + (e.date ? '' : '<small>具体日期待定</small>') + '</dd></div>' +
        '<div><dt>集合</dt><dd>' + esc(e.meet) + '</dd></div>' +
        '<div><dt>路程</dt><dd>景区内 ' + WM.fmtKm(plan.total) + '，约 ' + WM.fmtHours(plan.totalMin) + '<small>从紫金港往返全程 ' + WM.fmtKm(full.total) + '；均为估算</small></dd></div>' +
        '<div><dt>体力</dt><dd>' + esc(r.difficulty.label) + '<small>' + esc(r.difficulty.note) + '</small></dd></div></dl>' +
        '<div class="ecard__plan"><h3>当天安排（暂拟）</h3><ol>' + e.plan.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ol><p class="ecard__note">' + esc(e.note) + '</p></div>' +
        '<p class="ecard__act">' + signup + '<a class="btn" href="guide.html?route=' + e.route + '">' + WM.icon('doc') + '路线指南</a><a class="btn" href="index.html#route=' + e.route + '">' + WM.icon('pin') + '在地图上看</a>' +
        (r.tour3d ? '<a class="btn" href="tour.html">' + WM.icon('cube') + '3D 游览</a>' : '') + '</p></article>';
    }).join('');

    // 回顾与反馈
    var fb = (WM.events || []).map(function (e) {
      var has = e.status === 'done' && (e.recap.summary || e.recap.photos.length || e.feedback.learned.length);
      var h = '<article class="recap' + (has ? '' : ' recap--todo') + '" data-route="' + e.route + '"><h3>' + esc(e.title) + '</h3>';
      if (!has) return h + '<p>活动还没有举办。结束后这里会有活动回顾、照片与短片，以及汇总后的参与者反馈。</p></article>';
      if (e.checkins != null) h += '<p class="recap__n">实到 <b>' + e.checkins + '</b> 人' + (e.feedback.responses != null ? ' · 收回问卷 <b>' + e.feedback.responses + '</b> 份' : '') + (e.feedback.rating != null ? ' · 平均评分 <b>' + e.feedback.rating + '</b>' : '') + '</p>';
      if (e.recap.summary) h += '<p>' + esc(e.recap.summary) + '</p>';
      if (e.recap.photos.length) h += '<div class="recap__photos">' + e.recap.photos.map(function (ph) { return '<figure><img src="' + esc(ph.src) + '" alt="' + esc(ph.caption || '') + '" loading="lazy"><figcaption>' + esc(ph.caption || '') + '<small>' + WM.credit(ph) + '</small></figcaption></figure>'; }).join('') + '</div>';
      if (e.feedback.learned.length) h += '<h4>大家说学到了</h4><ul>' + e.feedback.learned.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>';
      if (e.feedback.suggestions.length) h += '<h4>希望改进的地方</h4><ul>' + e.feedback.suggestions.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>';
      return h + '</article>';
    }).join('');
    $('#fb').innerHTML = '<div class="fb__list">' + fb + '</div>' +
      '<aside class="fb__entry"><h3>参加过活动？</h3><p>告诉我们哪一段讲得清楚、哪里走得太赶。问卷不记名。</p>' +
      (L.feedback ? '<a class="btn btn--ink" href="' + esc(L.feedback) + '" target="_blank" rel="noopener">填写反馈问卷</a>' : '<span class="btn is-off">问卷将在首场活动后开放</span>') +
      '<p class="fb__privacy">这个页面只展示汇总后的反馈。个人报名信息、签到记录和问卷原始答卷由项目组内部保存，不会公开。</p></aside>';

    $('#outs').innerHTML = (WM.outputs || []).map(function (o) {
      return '<li class="out out--' + o.status + '"><span class="out__state">' + OUT_STATUS[o.status] + '</span><div><h3>' + esc(o.name) + '</h3><p>' + esc(o.desc) + '</p></div>' +
        (o.link ? '<a class="btn" href="' + esc(o.link) + '">' + esc(o.linkText || '查看') + '</a>' : '<span class="out__none">暂无公开入口</span>') + '</li>';
    }).join('');
  }

  /* ================================================================ 路线指南 */
  function guide() {
    var q = WM.params(), route = WM.route(q.route) || WM.routes[0], scope = q.scope === 'full' ? 'full' : 'core';
    function url(r, s) { return 'guide.html?route=' + r + (s === 'full' ? '&scope=full' : ''); }
    function primary(m) { return ['walk', 'bike', 'boat'].sort(function (a, b) { return m[b] - m[a]; })[0]; }

    function render() {
      var plan = WM.plan(route.id, scope), r = route;
      document.body.dataset.route = r.id; document.title = r.name + ' 路线指南 · 水脉地图';
      $('#gbar').innerHTML = '<div class="gbar__tabs">' + WM.routes.map(function (x) { return '<a href="' + url(x.id, scope) + '" data-route="' + x.id + '"' + (x.id === r.id ? ' aria-current="page"' : '') + '>' + esc(x.name) + '</a>'; }).join('') + '</div>' +
        '<div class="gbar__act"><div class="seg2"><a href="' + url(r.id, 'core') + '"' + (scope === 'core' ? ' aria-current="true"' : '') + '>景区内</a><a href="' + url(r.id, 'full') + '"' + (scope === 'full' ? ' aria-current="true"' : '') + '>全程往返</a></div>' +
        '<button type="button" class="btn" id="g-gpx">' + WM.icon('download') + 'GPX 轨迹</button><button type="button" class="btn btn--ink" id="g-print">' + WM.icon('print') + '打印 / 存为 PDF</button></div>';

      var sk = WM.sketch({ plans: [plan], width: 520, height: 520, pad: 44, labels: true, alt: true });
      var h = '<header class="guide__head"><div><p class="guide__kicker">水脉地图 · 路线指南 · ' + (scope === 'full' ? '全程往返' : '景区内') + '</p><h1>' + esc(r.name) + '</h1><p class="guide__theme">' + esc(r.theme) + '</p>' +
        '<p class="guide__lead">' + esc(r.lead) + '</p>' +
        '<dl class="guide__facts"><div><dt>时间</dt><dd>' + esc(r.when) + '</dd></div><div><dt>里程</dt><dd>' + WM.fmtKm(plan.total) + '</dd></div><div><dt>用时</dt><dd>约 ' + WM.fmtHours(plan.totalMin) + '</dd></div><div><dt>体力</dt><dd>' + esc(r.difficulty.label) + '</dd></div></dl>' +
        '<p class="guide__modes">' + ['walk', 'bike', 'boat'].filter(function (m) { return plan.byMode[m] > 0; }).map(function (m) { return WM.icon(m) + WM.modes[m].name + ' ' + WM.fmtKm(plan.byMode[m]); }).join('　') + '</p>' +
        '<p class="guide__small">用时按步行 ' + WM.config.speeds.walk + '、骑行 ' + WM.config.speeds.bike + '、乘船 ' + WM.config.speeds.boat + ' 公里/小时估算，并加上各站建议停留时间。' + esc(r.difficulty.note) + '</p></div>' +
        '<figure class="guide__map">' + sk.svg + '<figcaption>路线示意图，上北下南。实线步行，点线骑行，蓝色虚线乘船' + (plan.alt.length ? '，细点线为备选' : '') + '。</figcaption></figure></header>';

      if (plan.hasDraft) h += '<p class="guide__draft"><b>草拟版本。</b>标「草拟」的路段由导航引擎生成，尚未实地踏勘；里程、时间和站点顺序会随踏勘结果更新。请以活动通知为准，不要直接用于导航。</p>';

      h += '<section><h2>行程</h2><table class="gtable"><thead><tr><th>站点</th><th>到下一站</th><th>里程</th><th>约需</th><th>说明</th></tr></thead><tbody>';
      plan.stops.forEach(function (s, i) {
        var leg = plan.legs[i], p = s.poi;
        h += '<tr><th>' + esc(p.name) + '<small>' + (s.role === 'start' ? '起点' : s.role === 'end' ? '终点' : s.stay ? '停留约 ' + s.stay + ' 分钟' : '经过') + '</small></th>';
        if (leg) {
          var parts = ['walk', 'bike', 'boat'].filter(function (m) { return leg.modes[m] > 20; }).map(function (m) { return WM.modes[m].name; });
          h += '<td data-mode="' + primary(leg.modes) + '">' + parts.join(' + ') + '</td><td>' + WM.fmtKm(leg.len) + '</td><td>' + WM.fmtMin(leg.min) + '</td><td>' +
            leg.segs.map(function (sg) { return esc(sg.note) + (sg.status === 'draft' ? '<em>草拟</em>' : ''); }).join(' ') + '</td>';
        } else h += '<td colspan="4">行程结束。</td>';
        h += '</tr>';
      });
      h += '</tbody></table></section>';

      var cult = plan.stops.map(function (s) { return s.poi; }).filter(function (p, i, a) { return p.kind === 'cultural' && a.indexOf(p) === i; });
      h += '<section><h2>沿途看什么</h2><div class="gpois">' + cult.map(function (p) {
        return '<div class="gpoi"><h3>' + esc(p.name) + WM.statusChip(p.status) + '</h3><p class="gpoi__tag">' + esc(p.status === 'planned' ? '内容待补充' : p.tagline) + '</p><ul>' + (p.points || []).slice(0, 3).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>';
      }).join('') + '</div></section>';

      var pr = r.practical;
      function li(items, flag) { return '<ul class="glist">' + items.map(function (x) { return '<li><b>' + esc(x.name) + '</b>' + (flag && !x.verified ? '<em>待踏勘确认</em>' : '') + '<span>' + esc(x.note) + '</span></li>'; }).join('') + '</ul>'; }
      h += '<section class="gcols"><div><h2>补给点</h2>' + li(pr.supplies, true) + '</div><div><h2>可以提前结束的地方</h2>' + li(pr.exits, true) + '</div></section>';
      h += '<section><h2>备选安排</h2>' + li(pr.alternatives.concat(plan.alt.map(function (a) { return { name: a.seg.name + '（' + WM.fmtKm(a.len) + '，草拟）', note: a.seg.note }; })), false) + '</section>';
      h += '<section><h2>出发前</h2><ul class="gnotes">' + pr.notes.map(function (n) { return '<li>' + esc(n) + '</li>'; }).join('') +
        '<li>出发前一天看天气预报；带足饮水，穿防滑的鞋。</li><li>全程听从领队安排，过马路和上下船时不要掉队。</li></ul></section>';
      h += '<footer class="guide__foot">水脉地图 · ' + esc(WM.config.site.slogan) + '　|　本指南由网站数据生成于 ' + new Date().toLocaleDateString('zh-CN') + '　|　地图数据 © 高德地图</footer>';
      $('#guide').innerHTML = h;
      $('#g-print').addEventListener('click', function () { window.print(); });
      $('#g-gpx').addEventListener('click', function () { WM.downloadGpx(r.id, scope); });
    }
    render();
  }
})();
