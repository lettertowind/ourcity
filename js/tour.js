/* 水脉地图 · 西湖六景三维游览（总控）
 * 三个阶段：intro 开卷 → scene 入景（第一人称）→ transit 穿行（地图）→ scene …
 * 场景引擎见 js/scene3d.js，穿行见 js/transit.js，场景内容见 data/scenes.js。
 */
(function () {
  'use strict';
  var WM = window.WM, $ = WM.$, $$ = WM.$$, esc = WM.esc;
  var S = WM.scenes, cur = -1, engine = null, transit = null, busy = false, from = 0;
  var WX = [['snow', '落雪'], ['clear', '雪霁'], ['dusk', '薄暮'], ['night', '月夜']];
  var CAPTIONS = {
    dike: [
      '北宋元祐五年，苏轼上书：“杭州之有西湖，如人之有眉目，盖不可废也。”那时湖面已被葑草占去大半。',
      '挖出的葑草和淤泥无处堆放，就在湖里自南向北，筑成一道长堤。',
      '堤上修六座桥，让里湖与外湖的水相通；种上芙蓉与杨柳。后人叫它“苏公堤”。'
    ],
    zhangdai: ['崇祯五年十二月，余住西湖。', '大雪三日，湖中人鸟声俱绝。', '是日更定矣，余拏一小舟，拥毳衣炉火，独往湖心亭看雪。', '雾凇沆砀，天与云与山与水，上下一白。', '湖上影子，惟长堤一痕、湖心亭一点、与余舟一芥、舟中人两三粒而已。'],
    lanterns: ['中秋夜，塔中点上蜡烛，洞口蒙一层薄纸。', '灯光映入湖中，与月影相乱，人称“三潭印月”。'],
    thaw: ['雪霁。向阳的一面雪先化，背阴的一面还白着。', '远远看去，桥像是断了一截——这就是“断桥残雪”的一种解释。'],
    lotus: ['“毕竟西湖六月中，风光不与四时同。接天莲叶无穷碧，映日荷花别样红。”', '——杨万里《晓出净慈寺送林子方》'],
    moon: ['平湖秋月：湖平如镜的晚上，月亮像落在脚边。']
  };

  document.addEventListener('DOMContentLoaded', function () {
    var q = WM.params();
    from = Math.max(0, S.map(function (s) { return s.id; }).indexOf(q.from || q.node));
    buildIntro(); buildHud();
    if (!WM.Scene3D || !WM.Scene3D.supported()) {
      $('#inote').innerHTML = '<b>这台设备的浏览器不支持三维显示（WebGL）。</b>可以回到地图，看每一处的故事与照片。';
      $('#btn-start').disabled = true;
    }
    // 双击 HTML 文件打开（file://）时，浏览器不允许页面读取旁边的场景数据与模型，三维游览无法载入
    if (location.protocol === 'file:') {
      $('#inote').innerHTML = '<b>现在是直接双击文件打开的，浏览器出于安全限制，不允许三维游览读取场景数据。</b>' +
        '请关掉这个页面，回到网站文件夹，双击 <b>START-Windows.bat</b>（Windows）或 <b>START-macOS.command</b>（苹果电脑），它会在本机启动网站并自动打开浏览器；' +
        '或者把整个文件夹部署到网站服务器上再访问。';
      $('#inote').classList.add('is-warn');
      $('#btn-start').addEventListener('click', function () { tip('请用文件夹里的 START 启动程序打开网站，详见按钮下方的说明。', 6000); $('#inote').scrollIntoView({ block: 'center', behavior: 'smooth' }); });
      return;
    }
    $('#btn-start').addEventListener('click', start);
    $('#story-close').innerHTML = WM.icon('close'); $('#about-close').innerHTML = WM.icon('close');
    $('#story-close').addEventListener('click', closeStory);
    $('#btn-about').innerHTML = WM.icon('info'); $('#btn-about').addEventListener('click', function () { $('#about').hidden = false; });
    $('#about-close').addEventListener('click', function () { $('#about').hidden = true; });
    $('#about').addEventListener('click', function (e) { if (e.target === this) this.hidden = true; });
    $('#about-credits').innerHTML = credits();
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { closeStory(); $('#about').hidden = true; }
      if (e.key === ' ' && document.body.dataset.stage === 'scene' && !e.target.closest('input,button,a')) { e.preventDefault(); next(); }
    });
    if (q.autostart != null) start();
  });

  /* ---------------------------------------------------------------- 开卷 */
  function buildIntro() {
    $('#inodes').innerHTML = S.map(function (s, i) {
      var ph = (WM.photos && WM.photos[s.poi] || [])[0];
      return '<li><button type="button" data-i="' + i + '" aria-pressed="' + (i === from) + '">' +
        (ph ? '<img src="' + esc(ph.src) + '" alt="" loading="lazy">' : '') +
        '<span class="in__n">' + ['一', '二', '三', '四', '五', '六'][i] + '</span><b>' + esc(s.name.replace(/ · .*/, '')) + '</b></button></li>';
    }).join('');
    $('#inodes').addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return; from = +b.dataset.i;
      $$('#inodes button').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); fromLabel();
    });
    fromLabel();
  }
  function fromLabel() { $('#ifrom').textContent = '从' + S[from].name.replace(/ · .*/, '') + '开始'; }

  function start() {
    if (busy) return; busy = true;
    WM.sound.unlock(); WM.sound.music(true);
    if (!engine) engine = new WM.Scene3D($('#stage'), {
      onHotspot: openStory, onProgress: progress, onCaption: caption, onTip: tip,
      onStep: function (on) { WM.sound.steps(on); },
      onWeather: function (name, w) { WM.sound.ambience(w.sound); markWeather(name); }
    });
    transit = transit || new WM.Transit($('#transit'));
    transit.ready();
    WM.Scene3D.preload(['willow-lod', 'tree-lod', 'vegpack', 'snowpine', 'pavilion', 'barge', 'boat', 'egret']);
    document.body.classList.add('is-loading');
    mist(true);
    engine.load(S[from]).then(function () {
      cur = from; document.body.dataset.stage = 'scene'; $('#intro').classList.add('is-gone');
      enterScene(true);
    }).catch(fail);
  }
  function fail(e) {
    busy = false; document.body.classList.remove('is-loading'); mist(false);
    tip('场景没有载入成功（' + (e && e.message || e) + '）。请检查网络后刷新；如果是双击文件打开的，请改用文件夹里的 START 启动程序。', 10000);
    if (window.console) console.error(e);
  }
  function progress(p, msg) { document.body.style.setProperty('--load', Math.round(p * 100) + '%'); }

  /* ---------------------------------------------------------------- 入景 */
  function enterScene(first) {
    var s = S[cur];
    renderHud();
    engine.start(); engine.hideHot = true;
    WM.sound.music(false);
    document.body.classList.remove('is-loading');
    $('#hud').hidden = false;
    mist(false);
    return engine.descend(first ? 3.0 : 2.4).then(function () {
      engine.hideHot = false; busy = false;
      hint();
      if (queued != null && queued !== cur) { var q = queued; queued = null; next(q); } else queued = null;
    });
  }
  function hint() {
    var h = $('#hhint'); h.classList.add('is-on'); clearTimeout(hint.t); hint.t = setTimeout(function () { h.classList.remove('is-on'); }, 7000);
  }

  /* ---------------------------------------------------------------- 穿行 */
  var queued = null;
  function next(target) {
    if (cur < 0) return;
    if (busy) { queued = target == null ? (cur + 1) % S.length : target; return; }
    var to = target != null ? target : (cur + 1) % S.length;
    if (to === cur) return;
    busy = true; closeStory(); caption(null);
    var i = cur;
    engine.hideHot = true;
    engine.ascend(1.0).then(function () {
      mist(true, true);
      return wait(380);
    }).then(function () {
      $('#hud').hidden = true;
      document.body.dataset.stage = 'transit'; $('#transit').setAttribute('aria-hidden', 'false');
      mist(false);
      WM.sound.music(true);
      var loaded = null;
      return transit.play(i, to, { onMid: function () { engine.stop(); loaded = engine.load(S[to]); } }).then(function () {
        mist(true); document.body.classList.add('is-loading');
        return Promise.all([loaded || engine.load(S[to]), wait(700)]);
      });
    }).then(function () {
      cur = to; document.body.dataset.stage = 'scene'; $('#transit').setAttribute('aria-hidden', 'true');
      return enterScene(false);
    }).catch(fail);
  }

  /* ---------------------------------------------------------------- 界面 */
  function buildHud() {
    $('#weather').innerHTML = WX.map(function (w) { return '<button type="button" data-w="' + w[0] + '" aria-pressed="false">' + w[1] + '</button>'; }).join('');
    $('#weather').addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b || !engine || busy) return;
      engine.resetMelt(); engine.lanternsOn = false; (engine.towers || []).forEach(function (t) { t.holes.emissiveIntensity = 0; t.light.intensity = 0; });
      engine.setWeather(b.dataset.w);
    });
    $('#btn-sound').innerHTML = soundIcon(); $('#btn-sound').setAttribute('aria-pressed', String(WM.sound.enabled()));
    $('#btn-sound').addEventListener('click', function () { var on = WM.sound.toggle(); this.setAttribute('aria-pressed', String(on)); });
    $('#hnext').addEventListener('click', function () { next(); });
    $('#hnodes').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) next(+b.dataset.i); });
    $('#hspecial').addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b || !engine || busy) return;
      var sp = S[cur].special; if (!sp) return;
      b.disabled = true;
      if (sp.id === 'moon') { $('#hslider').hidden = false; }
      if (sp.id !== 'dike') caption(sp.id);
      // 镜头转向这次互动的主角；月亮升在它的上方
      var LOOK = { lotus: 'pond', lanterns: 'towers', thaw: 'bridge', moon: 'lake', zhangdai: 'west' }, hs = engine.hot.filter(function (o) { return o.def.id === LOOK[sp.id]; })[0];
      if (hs) {
        var cp = engine.camera.position, dx = hs.pos.x - cp.x, dz = hs.pos.z - cp.z, l = Math.hypot(dx, dz) || 1;
        engine.lookAtPoint(hs.pos.x, hs.pos.z, sp.id === 'moon' || sp.id === 'lanterns' ? cp.y + l * 0.12 : hs.pos.y);
        engine.moonAim = [dx / l, dz / l];
      }
      engine.doSpecial(sp.id).then(function () { b.disabled = false; });
      if (sp.id === 'zhangdai') setTimeout(function () { b.disabled = false; }, 4000);
    });
    $('#moonv').addEventListener('input', function () {
      var v = +this.value / 100; if (!engine) return;
      clearTimeout(this._t); var self = this; this._t = setTimeout(function () { engine.doSpecial('moon', v); }, 120);
      var a = engine.moonAim || [0.7, 0.55]; engine.skyU.moonDir.value.set(a[0], 0.05 + v * 0.2, a[1]).normalize();
    });
  }
  function renderHud() {
    var s = S[cur], nx = S[(cur + 1) % S.length];
    $('#htitle').innerHTML = '<span class="ht__n">第' + ['一', '二', '三', '四', '五', '六'][cur] + '景</span><b>' + esc(s.name.replace(/ · .*/, '')) + '</b>' + WM.sealHtml(s.name.replace(/ · .*/, '').slice(0, 2), 'sm');
    $('#hlead').textContent = s.lead || '';
    $('#hnodes').innerHTML = S.map(function (x, i) { return '<button type="button" data-i="' + i + '"' + (i === cur ? ' aria-current="true"' : '') + ' title="' + esc(x.name) + '"><i></i><span>' + esc(x.name.replace(/ · .*/, '')) + '</span></button>'; }).join('');
    $('#hspecial').innerHTML = s.special ? '<button type="button" class="btn-seal btn-seal--sm"><span>' + esc(s.special.label) + '</span></button><small>' + esc(s.special.hint || '') + '</small>' : '';
    $('#hslider').hidden = true; $('#moonv').value = 0;
    var leg = transit ? transit.leg(cur, (cur + 1) % S.length) : null, boat = leg && leg.modes.boat > 50;
    $('#hnext').innerHTML = '<small>往下一景' + (boat ? ' · 舟行' : ' · 步行') + '</small><b>' + esc(nx.name.replace(/ · .*/, '')) + '</b>' + WM.icon('arrow');
    $('#back').href = 'index.html#route=snow&poi=' + s.poi;
  }
  function markWeather(name) { $$('#weather button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.w === name)); }); }

  /* 故事卷 */
  function openStory(h) {
    var p = h.poi && WM.poi(h.poi), html = '';
    if (p) html = WM.poiDetail(p, { context: 'tour' });
    else html = '<article class="pd pd--plain">' + (h.legend ? '<p class="pd__kind">传说</p>' : '<p class="pd__kind">此处</p>') + '<h2 class="pd__name">' + esc(h.title) + '</h2></article>';
    if (h.text) html = '<p class="story__here">' + esc(h.text) + '</p>' + html;
    $('#story-body').innerHTML = html; $('#story-body').scrollTop = 0;
    $('#story').classList.add('is-open');
    if (engine && h.id) { var hs = engine.hot.filter(function (o) { return o.def === h; })[0]; if (hs) engine.lookAtPoint(hs.pos.x, hs.pos.z, hs.pos.y); }
  }
  function closeStory() { $('#story').classList.remove('is-open'); }

  /* 题字：特别互动时，竖排的诗文一句句浮现 */
  function caption(id, step) {
    var el = $('#caption'); clearTimeout(caption.t);
    if (!id) { el.innerHTML = ''; el.className = 'caption'; return; }
    var lines = CAPTIONS[id] || []; if (step) lines = [lines[step - 1]].filter(Boolean);
    el.className = 'caption is-on caption--' + id;
    el.innerHTML = lines.map(function (l, i) { return '<p style="animation-delay:' + (step ? 0 : i * 2.2) + 's">' + esc(l) + '</p>'; }).join('');
    caption.t = setTimeout(function () { el.classList.remove('is-on'); }, (step ? 7 : lines.length * 2.2 + 9) * 1000);
  }
  function tip(kind, ms) {
    var msg = { far: '太远了，走近一些再点。', water: '那里是水面，走不过去。', blocked: '那里过不去，换个地方试试。' }[kind] || kind;
    var t = $('#tip'); t.textContent = msg; t.classList.add('is-on'); clearTimeout(tip.t); tip.t = setTimeout(function () { t.classList.remove('is-on'); }, ms || 2200);
  }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function mist(on, ink) { var m = $('#mist'); m.classList.toggle('is-on', !!on); m.classList.toggle('is-ink', !!ink); }

  function credits() {
    var out = (WM.models || []).map(function (m) { return '<li>' + esc(m.use) + '：<a href="' + esc(m.source) + '" target="_blank" rel="noopener">' + esc(m.name) + '</a>，' + esc(m.author) + '，' + esc(m.license) + '</li>'; });
    (WM.assets3d || []).forEach(function (a) { out.push('<li>' + esc(a.use) + '：' + (a.source ? '<a href="' + esc(a.source) + '" target="_blank" rel="noopener">' + esc(a.name) + '</a>' : esc(a.name)) + '，' + esc(a.author) + '，' + esc(a.license) + '</li>'); });
    return out.join('');
  }
  function soundIcon() { return '<svg class="ic" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path class="w" d="M15.5 9a4.5 4.5 0 010 6M18 6.5a8 8 0 010 11"/></svg>'; }

  window.__tour = { next: next, get engine() { return engine; }, get cur() { return cur; } };
})();
