/* 水脉地图 · 第一人称场景引擎
 * ------------------------------------------------------------------
 * 用真实数据复原一个景点周围约 1.3 公里见方的环境：
 *   地形与岸线  assets/scenes/<id>/height.png、mask.png（由 tools/scenes/build.mjs 从 DEM 与 OpenStreetMap 生成）
 *   远山        assets/scenes/region.png
 *   天空与光照  Poly Haven 的全景 HDRI（CC0）
 *   水面        three.js Water（实时倒影）
 *   树、亭、船  Sketchfab 上 CC BY 授权的模型；桥、建筑、三潭石塔、雷峰塔、保俶塔按真实位置与尺度程序生成
 * 这是复原模拟，不是实景影像。
 *
 * 用法：var e = new WM.Scene3D(canvasParent, { onHotspot, onReady, onProgress });
 *       e.load(sceneDef).then(...); e.setWeather('snow'); e.special('dike'); e.dispose();
 */
(function () {
  'use strict';
  var WM = window.WM = window.WM || {};
  var THREE = window.THREE;
  var RAD = Math.PI / 180;
  var A = 'assets/';
  var IS_MOBILE = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) || Math.min(screen.width, screen.height) < 600;

  /* ================================================================ 资源缓存 */
  var texLoader = new THREE.TextureLoader(), gltfLoader = THREE.GLTFLoader ? new THREE.GLTFLoader() : null;
  var cache = { tex: {}, gltf: {}, img: {}, json: {}, env: {} };
  function tex(name, srgb, rep) {
    var key = name + (srgb ? ':s' : '');
    if (!cache.tex[key]) cache.tex[key] = new Promise(function (res) {
      texLoader.load(A + name, function (t) {
        t.wrapS = t.wrapT = THREE.RepeatWrapping; if (srgb) t.encoding = THREE.sRGBEncoding;
        t.anisotropy = 8; if (rep) t.repeat.set(rep, rep); res(t);
      }, undefined, function () { res(null); });
    });
    return cache.tex[key];
  }
  function gltf(name) {
    if (!cache.gltf[name]) cache.gltf[name] = new Promise(function (res) {
      if (!gltfLoader) return res(null);
      gltfLoader.load(A + 'models/' + name + '.glb', res, undefined, function () { res(null); });
    });
    return cache.gltf[name];
  }
  function json(url) { if (!cache.json[url]) cache.json[url] = fetch(A + url).then(function (r) { if (!r.ok) throw new Error(url); return r.json(); }); return cache.json[url]; }
  function pixels(url) {
    if (!cache.img[url]) cache.img[url] = new Promise(function (res, rej) {
      var im = new Image(); im.onload = function () {
        var c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
        var g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0);
        res({ w: im.width, h: im.height, data: g.getImageData(0, 0, im.width, im.height).data, img: im });
      }; im.onerror = function () { rej(new Error(url)); }; im.src = A + url;
    });
    return cache.img[url];
  }

  /* ================================================================ 天气 */
  var WEATHER = {
    snow:  { sky: 'snow',  fog: 0.0024, sun: 0.35, sunColor: 0xdfe6ee, hemi: 0.55, env: 0.9, snow: 0.95, falling: 1.0, exposure: 0.95, haze: 0.55, veil: 0.08, water: 0x31403b, sound: ['lake', 'wind'] },
    clear: { sky: 'clear', fog: 0.0006, sun: 2.4, sunColor: 0xfff1dd, hemi: 0.35, env: 0.8, snow: 0.8, falling: 0, exposure: 0.72, haze: 0.18, veil: 0, water: 0x24403a, sound: ['lake', 'birds'] },
    dusk:  { sky: 'dusk',  skyBright: 0.9, fog: 0.0011, sun: 1.1, sunColor: 0xffb98a, hemi: 0.3, env: 0.75, snow: 0.55, falling: 0, exposure: 0.95, haze: 0.3, veil: 0, water: 0x2c3540, sound: ['lake'] },
    night: { sky: 'night', skyBright: 0.34, fog: 0.0024, sun: 0.1, sunColor: 0x93a9d6, hemi: 0.055, env: 0.18, snow: 0.5, falling: 0, exposure: 0.78, haze: 0.18, veil: 0, water: 0x0e1824, sound: ['night'] },
    white: { sky: 'snow',  fog: 0.011, sun: 0.2, sunColor: 0xc9d3de, hemi: 0.5, env: 0.8, snow: 1.0, falling: 1.6, exposure: 1.05, haze: 1.0, veil: 0.55, water: 0x5b6670, fogColor: [0.66, 0.70, 0.75], sound: ['wind', 'embers'] },
    summer:{ sky: 'clear', fog: 0.0006, sun: 2.6, sunColor: 0xfff4e0, hemi: 0.4, env: 0.85, snow: 0, falling: 0, exposure: 0.7, haze: 0.15, veil: 0, water: 0x2e4a3a, summer: 1, sound: ['summer', 'birds'] }
  };
  WM.WEATHER = WEATHER;

  /* ================================================================ 积雪：给所有材质加一层“向上的面积雪” */
  var U = {
    snow: { value: 0 }, melt: { value: 0 }, sunDir: { value: new THREE.Vector3(0.6, 0.7, 0.4) }, time: { value: 0 }, summer: { value: 0 }
  };
  var NOISE = [
    'float wmHash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }',
    'float wmNoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);',
    '  return mix(mix(wmHash(i), wmHash(i+vec2(1.,0.)), f.x), mix(wmHash(i+vec2(0.,1.)), wmHash(i+vec2(1.,1.)), f.x), f.y); }',
    'float wmFbm(vec2 p){ return wmNoise(p)*0.55 + wmNoise(p*2.13+7.1)*0.3 + wmNoise(p*4.7-3.3)*0.15; }'
  ].join('\n');
  function snowify(mat, o) {
    o = o || {};
    var minY = o.minY != null ? o.minY : 0.3, k = o.k != null ? o.k : 1, local = o.local || '1.0';
    var extraPars = o.fragPars || '', extraMap = o.mapReplace || null, extraVert = o.vertMain || '';
    mat.onBeforeCompile = function (sh) {
      sh.uniforms.uSnow = U.snow; sh.uniforms.uMelt = U.melt; sh.uniforms.uSunDir = U.sunDir; sh.uniforms.uTime = U.time; sh.uniforms.uSummer = U.summer;
      if (o.uniforms) for (var n in o.uniforms) sh.uniforms[n] = o.uniforms[n];
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vWmPos;\n' + (o.vertPars || ''))
        .replace('#include <project_vertex>', (o.vertBeforeProject ? o.vertBeforeProject + '\n' : '') + '#include <project_vertex>\n{ vec4 wp = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\n wp = instanceMatrix * wp;\n#endif\n vWmPos = (modelMatrix * wp).xyz; }\n' + extraVert);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vWmPos;\nuniform float uSnow; uniform float uMelt; uniform vec3 uSunDir; uniform float uTime; uniform float uSummer;\n' + NOISE + '\n' + extraPars)
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{\n' +
          ' vec3 wN = normalize((vec4(normal, 0.0) * viewMatrix).xyz);\n' +
          ' float nz = wmFbm(vWmPos.xz * 0.35);\n' +
          ' float up = smoothstep(' + minY.toFixed(2) + ', ' + (minY + 0.35).toFixed(2) + ', wN.y + (nz - 0.5) * 0.25);\n' +
          ' float cover = uSnow * up * (0.72 + 0.28 * nz) * ' + k.toFixed(2) + ' * (' + local + ');\n' +
          ' float sunFace = dot(wN, normalize(uSunDir));\n' +
          ' cover *= 1.0 - uMelt * smoothstep(-0.05, 0.35, sunFace + (nz - 0.5) * 0.3);\n' +
          ' cover = clamp(cover, 0.0, 1.0);\n' +
          ' diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.90, 0.92, 0.95), cover);\n' +
          ' roughnessFactor = mix(roughnessFactor, 0.55, cover);\n}');
      if (extraMap) sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', extraMap);
      if (o.onShader) o.onShader(sh);
    };
    mat.customProgramCacheKey = function () { return 'wm-snow-' + minY + '-' + k + '-' + (o.key || ''); };
    return mat;
  }
  WM.snowify = snowify;

  /* ================================================================ 引擎 */
  function Scene3D(parent, opts) {
    this.opts = opts || {};
    this.parent = parent;
    var r = this.renderer = new THREE.WebGLRenderer({ antialias: !IS_MOBILE, powerPreference: 'high-performance', preserveDrawingBuffer: !!this.opts.preserve });
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, IS_MOBILE ? 1.5 : 1.75));
    r.outputEncoding = THREE.sRGBEncoding; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 0.9;
    r.shadowMap.enabled = !IS_MOBILE; r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.domElement.className = 'scene3d';
    parent.appendChild(r.domElement);
    this.pmrem = new THREE.PMREMGenerator(r);
    this.camera = new THREE.PerspectiveCamera(60, 1, 0.3, 40000);
    this.camera.layers.enable(1);
    this.clock = new THREE.Clock();
    this.running = false;
    this.ctrl = { yaw: 0, pitch: -0.03, pos: new THREE.Vector3(), walking: null, keys: {}, bob: 0, fly: null, override: null };
    this.wx = { cur: null, from: null, t: 1, params: null };
    this.hot = [];
    this.anims = [];
    var self = this;
    this._onResize = function () { self.resize(); };
    window.addEventListener('resize', this._onResize);
    this._bindInput();
    this.resize();
    this._loop = this._loop.bind(this);
  }
  WM.Scene3D = Scene3D;
  Scene3D.supported = function () {
    try { var c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; }
  };
  var P = Scene3D.prototype;

  P.resize = function () {
    var w = this.parent.clientWidth || window.innerWidth, h = this.parent.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
  };
  P.start = function () { if (!this.running) { this.running = true; this.clock.getDelta(); requestAnimationFrame(this._loop); } };
  P.stop = function () { this.running = false; };

  /* ---------------------------------------------------------------- 载入一个场景 */
  P.load = function (def) {
    var self = this;
    this.def = def;
    this._progress(0.05, '读取地形');
    return Promise.all([
      json('scenes/' + def.id + '/scene.json'), pixels('scenes/' + def.id + '/height.png'), pixels('scenes/' + def.id + '/mask.png'),
      json('scenes/region.json'), pixels('scenes/region.png'), json('3d/sky/skies.json')
    ]).then(function (r) {
      self.sj = r[0]; self.hImg = r[1]; self.mImg = r[2]; self.rj = r[3]; self.rImg = r[4]; self.skies = r[5];
      self._decode();
      self._progress(0.25, '铺设水面与远山');
      return self._build();
    }).then(function () {
      self._progress(1, '');
      self._placeCamera();
      if (self.opts.onReady) self.opts.onReady();
    });
  };
  P._progress = function (p, msg) { if (this.opts.onProgress) this.opts.onProgress(p, msg); };

  P._decode = function () {
    var sj = this.sj, H = this.hImg, n = sj.heightN;
    this.half = sj.half; this.hn = n;
    this.h = new Float32Array(n * n); this.inner = new Float32Array(n * n);
    for (var k = 0; k < n * n; k++) { this.h[k] = (H.data[k * 4] * 256 + H.data[k * 4 + 1]) / 512 - 16; this.inner[k] = H.data[k * 4 + 2] / 255; }
    this.mn = sj.maskN; this.mask = this.mImg.data;
    // 桥面：折线 + 拱高
    // 西湖的石拱桥：OSM 里常把引桥一起画进去，拱只占中段
    var ARCH = /断桥|锦带桥|压堤桥|望山桥|锁澜桥|映波桥|东浦桥|跨虹桥|玉带桥|西泠桥/;
    this.bridges = sj.bridges.map(function (b) {
      var a = b.pts[0], z = b.pts[b.pts.length - 1];
      var named = ARCH.test(b.name || '');
      var arch = !b.road && b.pts.length <= 3 && b.len > 8 && (b.len < 70 || named);
      var span = Math.min(b.len, named ? 46 : b.len);
      return { name: b.name, a: a, b: z, pts: b.pts, len: b.len, w: Math.max(b.width, named ? 7 : b.width), arch: arch,
        rise: arch ? Math.min(named ? 4.8 : 4.2, Math.max(1.3, span * 0.1)) : 0, hw: Math.min(0.5, span / 2 / b.len), road: b.road };
    });
  };
  /* 地面高度（含桥面） */
  P.groundAt = function (x, z, noDeck) {
    var n = this.hn, s = (n - 1) / (2 * this.half);
    var fx = (x + this.half) * s, fz = (z + this.half) * s;
    var i = Math.max(0, Math.min(n - 2, Math.floor(fx))), j = Math.max(0, Math.min(n - 2, Math.floor(fz)));
    var u = Math.min(1, Math.max(0, fx - i)), v = Math.min(1, Math.max(0, fz - j)), h = this.h;
    var g = (h[j * n + i] * (1 - u) + h[j * n + i + 1] * u) * (1 - v) + (h[(j + 1) * n + i] * (1 - u) + h[(j + 1) * n + i + 1] * u) * v;
    if (this.dikeT != null && this.dikeT < 1) g = this._dikeHeight(x, z, g);
    if (noDeck) return g;
    if (this.terrace) { var T = this.terrace, dx = x - T.x, dz = z - T.z, c = Math.cos(T.ang), s2 = Math.sin(T.ang);
      var lx = dx * c - dz * s2, lz = dx * s2 + dz * c; if (Math.abs(lx) < T.W / 2 - 0.5 && lz > -4 && lz < T.D - 4.5) g = Math.max(g, T.H); }
    var d = this.deckAt(x, z); return d != null ? Math.max(g, d) : g;
  };
  P.deckAt = function (x, z) {
    for (var i = 0; i < this.bridges.length; i++) {
      var b = this.bridges[i]; if (b.hidden) continue;
      var pts = b.pts;
      for (var k = 1; k < pts.length; k++) {
        var ax = pts[k - 1][0], az = pts[k - 1][1], dx = pts[k][0] - ax, dz = pts[k][1] - az, L2 = dx * dx + dz * dz || 1;
        var t = ((x - ax) * dx + (z - az) * dz) / L2; if (t < -0.02 || t > 1.02) continue;
        var px = ax + dx * t, pz = az + dz * t, d = Math.hypot(x - px, z - pz);
        if (d <= b.w / 2 + 0.4) {
          return this._bridgeBase(b) + (b.arch ? archY(b, t) : 0);
        }
      }
    }
    return null;
  };
  function archY(b, t) {
    var u = Math.max(0, Math.min(1, (t - (0.5 - b.hw)) / (2 * b.hw)));
    return b.rise * Math.pow(Math.sin(Math.PI * u), 0.9);
  }
  P._bridgeBase = function (b) {
    if (b._base == null) b._base = Math.max(0.9, Math.min(2.5, Math.max(this.groundAt(b.a[0], b.a[1], true), this.groundAt(b.b[0], b.b[1], true))));
    return b._base;
  };
  P.maskAt = function (x, z) {
    var n = this.mn, i = Math.floor((x + this.half) / (2 * this.half) * n), j = Math.floor((z + this.half) / (2 * this.half) * n);
    if (i < 0 || j < 0 || i >= n || j >= n) return null;
    var k = (j * n + i) * 4, m = this.mask; return { water: m[k], road: m[k + 1], build: m[k + 2], deck: m[k + 3] };
  };
  P.walkable = function (x, z) {
    var m = this.maskAt(x, z); if (!m) return false;
    if (this.startXZ && Math.hypot(x - this.startXZ[0], z - this.startXZ[1]) > 420) return false;
    if (this.dikeT != null && this.dikeT < 0.98) return false;
    if (m.build > 40) return false;
    if (m.deck > 110) return true;
    if (this.terrace && this.groundAt(x, z) >= this.terrace.H - 0.01 && m.water > 110) return true;
    if (m.water > 110) return false;
    for (var i = 0; i < this.blockers.length; i++) { var b = this.blockers[i]; if (Math.hypot(x - b[0], z - b[1]) < b[2]) return false; }
    return true;
  };

  /* ---------------------------------------------------------------- 构建 */
  P._build = function () {
    var self = this, def = this.def;
    this._clear();
    var scene = this.scene = new THREE.Scene();
    this.root = new THREE.Group(); scene.add(this.root);
    this.blockers = [];
    this.fog = scene.fog = new THREE.FogExp2(0xc8ccd0, 0.002);
    // 光
    this.sun = new THREE.DirectionalLight(0xffffff, 1);
    this.sun.castShadow = this.renderer.shadowMap.enabled;
    var sc = this.sun.shadow.camera; sc.left = -90; sc.right = 90; sc.top = 90; sc.bottom = -90; sc.near = 1; sc.far = 700;
    this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -0.0005; this.sun.shadow.normalBias = 0.4;
    scene.add(this.sun); scene.add(this.sun.target);
    this.hemi = new THREE.HemisphereLight(0xdfe7ef, 0x4a4a40, 0.5); scene.add(this.hemi);
    var tasks = [
      this._buildSky(), this._buildTerrain(), this._buildRegion(), this._buildWater(),
      this._buildBuildings(), this._buildBridges(), this._buildLandmarks(), this._buildSnowfall()
    ];
    return Promise.all(tasks).then(function () {
      self._progress(0.6, '种树');
      return self._buildTrees();
    }).then(function () {
      self._progress(0.8, '布置船与鸟');
      return Promise.all([self._buildLife(), self._buildSpecial()]);
    }).then(function () {
      self._buildHotspots();
      return self.setWeather(def.weather || 'snow', true);
    });
  };
  P._clear = function () {
    if (this.scene) this.scene.traverse(function (o) {
      if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose();
      if (o.material) [].concat(o.material).forEach(function (m) { if (!m.userData.shared) m.dispose(); });
    });
    this.anims = []; this.hot = []; this.dikeT = null; this.lanternsOn = false; this.summerOn = false; this.moonV = null;
    this.skyYawTarget = 0; this.lanternGrp = null; this.lanternGlow = null; this.lanternBody = null; this.lanternLights = null; this.lanternMix = 0; this.lanternOn = false;
    this.terrace = null; this.towers = null; this.zboat = null; this.lotusLive = null; this.lotusDead = null; this.egret = null; U.melt.value = 0; U.summer.value = 0;
    if (this.hotLayer) this.hotLayer.innerHTML = '';
  };

  /* 天空：两张全景图交叉淡入淡出 + 地平线薄雾 + 白茫茫的“幕” */
  P._buildSky = function () {
    var self = this;
    var geo = new THREE.SphereGeometry(30000, 48, 24);
    this.skyU = {
      tA: { value: null }, tB: { value: null }, mixT: { value: 0 }, haze: { value: 0.3 }, veil: { value: 0 },
      fogC: { value: new THREE.Color(0xcccccc) }, bright: { value: 1 }, moonDir: { value: new THREE.Vector3(0.6, 0.15, 0.4).normalize() }, moon: { value: 0 }, moonTex: { value: null },
      skyYaw: { value: 0 }
    };
    var mat = new THREE.ShaderMaterial({
      uniforms: this.skyU, side: THREE.BackSide, depthWrite: false, fog: false,
      vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = p.xyww; }',
      fragmentShader: [
        'uniform sampler2D tA; uniform sampler2D tB; uniform float mixT; uniform float haze; uniform float veil; uniform vec3 fogC; uniform float bright;',
        'uniform vec3 moonDir; uniform float skyYaw; uniform float moon; uniform sampler2D moonTex; varying vec3 vDir;',
        'vec2 eq(vec3 d){ float cy = cos(skyYaw), sy = sin(skyYaw); vec3 q = vec3(d.x * cy - d.z * sy, d.y, d.x * sy + d.z * cy); return vec2(atan(q.z, q.x) * 0.15915494 + 0.5, asin(clamp(q.y,-1.0,1.0)) * 0.31830989 + 0.5); }',
        'void main(){ vec3 d = normalize(vDir); vec2 uv = eq(d);',
        ' vec3 a = texture2D(tA, uv).rgb; vec3 b = texture2D(tB, uv).rgb; vec3 c = mix(a, b, mixT);',
        ' c *= bright;',
        ' float hz = 1.0 - smoothstep(-0.02, 0.32, d.y);',
        ' c = mix(c, fogC, clamp(haze * hz + veil, 0.0, 1.0));',
        ' if (d.y < 0.0) c = fogC;',
        ' float md = dot(d, normalize(moonDir));',

        ' if (moon > 0.0 && md > 0.9982) { vec3 m1 = normalize(moonDir); vec3 r = normalize(cross(vec3(0.,1.,0.), m1)); vec3 up = cross(m1, r);',
        '   vec2 q = vec2(dot(d - m1, r), dot(d - m1, up)) / 0.038; float rr = length(q);',
        '   if (rr < 1.05) { vec3 mt = texture2D(moonTex, vec2(0.5 + q.x * 0.22, 0.5 + q.y * 0.44)).rgb; c = mix(c, mt * 1.95 + vec3(0.16,0.15,0.13), moon * smoothstep(1.02, 0.94, rr)); } }',
        ' c += vec3(1.0,0.95,0.83) * moon * (0.3 * smoothstep(0.9986, 1.0, md) + 0.07 * smoothstep(0.972, 1.0, md));',
        ' gl_FragColor = vec4(c, 1.0);',
        ' #include <encodings_fragment>',
        '}'
      ].join('\n')
    });
    this.sky = new THREE.Mesh(geo, mat); this.sky.frustumCulled = false; this.sky.renderOrder = -1;
    this.scene.add(this.sky);
    return tex('3d/tex/moon.jpg', true).then(function (t) { self.skyU.moonTex.value = t; });
  };
  var skyTexCache = {};
  P._skyTex = function (k) {
    if (!skyTexCache[k]) skyTexCache[k] = tex('3d/sky/' + k + (IS_MOBILE ? '-m' : '') + '.jpg', true).then(function (t) { if (t) { t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping; t.anisotropy = 4; } return t; });
    return skyTexCache[k];
  };
  P._env = function (k) {
    var self = this;
    if (!cache.env[k]) cache.env[k] = new Promise(function (res) {
      if (!THREE.RGBELoader) return res(null);
      new THREE.RGBELoader().load(A + '3d/sky/' + k + '.hdr', function (t) {
        t.mapping = THREE.EquirectangularReflectionMapping;
        var rt = self.pmrem.fromEquirectangular(t); t.dispose(); res(rt.texture);
      }, undefined, function () { res(null); });
    });
    return cache.env[k];
  };

  /* 近景地形：513×513 网格，水陆、道路、积雪在着色器里混合 */
  P._buildTerrain = function () {
    var self = this, n = this.hn, half = this.half;
    var geo = new THREE.PlaneGeometry(half * 2, half * 2, n - 1, n - 1); geo.rotateX(-Math.PI / 2);
    var pos = geo.attributes.position, inner = new Float32Array(n * n);
    for (var k = 0; k < n * n; k++) { pos.setY(k, this.h[k]); inner[k] = this.inner[k]; }
    geo.setAttribute('aInner', new THREE.BufferAttribute(inner, 1));
    geo.computeVertexNormals();
    this.terrainGeo = geo;
    return Promise.all([tex('scenes/' + this.def.id + '/mask.png'), tex('3d/tex/grass.jpg', true), tex('3d/tex/paving.jpg', true), tex('3d/tex/mud.jpg', true), tex('3d/tex/rock.jpg', true), tex('3d/tex/snow.jpg', true)])
      .then(function (t) {
        t[0].wrapS = t[0].wrapT = THREE.ClampToEdgeWrapping; t[0].anisotropy = 1;
        var uni = { uMask: { value: t[0] }, uGrass: { value: t[1] }, uPave: { value: t[2] }, uMud: { value: t[3] }, uRock: { value: t[4] }, uSnowT: { value: t[5] }, uHalf: { value: half }, uDike: self.dikeU = { value: 1 }, uDikeZ: { value: 0 } };
        self.dikeZU = uni.uDikeZ;
        var mat = snowify(new THREE.MeshStandardMaterial({ roughness: 0.96, metalness: 0 }), {
          key: 'ground', minY: 0.55, k: 1.05, uniforms: uni,
          local: '1.0 - 0.5 * smoothstep(0.3, 0.7, wmRoad)',
          vertPars: 'attribute float aInner; uniform float uDike; uniform float uDikeZ; varying float vInner;',
          vertBeforeProject: [
            'vInner = aInner;',
            'if (uDike < 1.0 && aInner > 0.01) {',
            '  float wave = clamp(uDike * 1.6 - ( (position.z - uDikeZ) / 1400.0 + 0.5 ) * 0.6, 0.0, 1.0);',
            '  transformed.y = mix(-2.6, transformed.y, mix(1.0 - aInner, 1.0, wave)); }'
          ].join('\n'),
          fragPars: 'uniform sampler2D uMask; uniform sampler2D uGrass; uniform sampler2D uPave; uniform sampler2D uMud; uniform sampler2D uRock; uniform sampler2D uSnowT; uniform float uHalf; uniform float uDike; varying float vInner; float wmRoad = 0.0;',
          mapReplace: [
            '{ vec2 muv = (vWmPos.xz + uHalf) / (2.0 * uHalf);',
            '  vec4 m = texture2D(uMask, vec2(muv.x, 1.0 - muv.y));',
            '  vec2 w = vWmPos.xz;',
            '  float macro = wmFbm(w * 0.02);',
            '  vec3 grass = texture2D(uGrass, w / 5.0).rgb;',
            '  float gl = dot(grass, vec3(0.3, 0.55, 0.15));',
            '  vec3 winter = mix(vec3(gl) * vec3(0.92, 0.86, 0.66), vec3(gl) * vec3(0.7, 0.74, 0.58), macro);',
            '  vec3 g = mix(winter, mix(vec3(gl), grass, 0.55) * vec3(0.78, 0.9, 0.66), uSummer);',
            '  vec3 mud = texture2D(uMud, w / 4.0).rgb * vec3(0.8, 0.76, 0.7);',
            '  vec3 rock = texture2D(uRock, w / 3.0).rgb;',
            '  float shore = smoothstep(1.1, 0.15, vWmPos.y);',
            '  vec3 c = mix(g, mix(mud, rock, step(0.55, wmNoise(w * 0.4))), shore);',
            '  wmRoad = smoothstep(0.25, 0.65, m.g) * (1.0 - smoothstep(0.4, 0.8, m.r));',
            '  c = mix(c, texture2D(uPave, w / 2.6).rgb * 0.92, wmRoad);',
            '  c = mix(c, mud * vec3(0.65, 0.6, 0.52), (1.0 - uDike) * vInner * 0.85);',
            '  c *= mix(0.92, 1.06, wmNoise(w * 0.7));',
            '  diffuseColor.rgb = c; }'
          ].join('\n')
        });
        // 积雪里的颗粒感：用雪的贴图调亮度
        var _oc = mat.onBeforeCompile;
        mat.onBeforeCompile = function (sh) { _oc(sh); sh.fragmentShader = sh.fragmentShader.replace('diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.90, 0.92, 0.95), cover);', 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.90, 0.92, 0.95) * (0.9 + 0.12 * texture2D(uSnowT, vWmPos.xz / 3.0).r), cover);'); };
        var mesh = new THREE.Mesh(geo, mat); mesh.receiveShadow = true; mesh.name = 'terrain';
        self.terrain = mesh; self.root.add(mesh);
      });
  };

  /* 远山：区域地形，近景范围内压到水下 */
  P._buildRegion = function () {
    var rj = this.rj, R = this.rImg, W = rj.w, H = rj.h, sj = this.sj;
    var lat0 = sj.origin[1], lon0 = sj.origin[0], kx = 111320 * Math.cos(lat0 * RAD), ky = 110540;
    var b = rj.bounds, w = (b[2] - b[0]) * kx, h = (b[3] - b[1]) * ky;
    var cx = ((b[0] + b[2]) / 2 - lon0) * kx, cz = -((b[1] + b[3]) / 2 - lat0) * ky;
    var geo = new THREE.PlaneGeometry(w, h, W - 1, H - 1); geo.rotateX(-Math.PI / 2);
    var pos = geo.attributes.position, col = new Float32Array(W * H * 3), half = this.half - 8;
    for (var k = 0; k < W * H; k++) {
      var y = (R.data[k * 4] * 256 + R.data[k * 4 + 1]) / 128 - 16;
      var x = pos.getX(k) + cx, z = pos.getZ(k) + cz;
      if (Math.abs(x) < half && Math.abs(z) < half) y = Math.min(y, -12);
      pos.setY(k, y);
      var t = Math.min(1, Math.max(0, (y - 4) / 60)), nz = Math.sin(x * 0.013) * Math.cos(z * 0.011) * 0.5 + 0.5;
      // 山上是常绿林（深绿），平地偏灰褐
      col[k * 3] = 0.36 - t * 0.2 + nz * 0.04; col[k * 3 + 1] = 0.36 - t * 0.12 + nz * 0.05; col[k * 3 + 2] = 0.32 - t * 0.17;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.computeVertexNormals();
    // 远山：常绿林的斑驳暗绿，只在最平的地方积一层薄雪
    var mat = snowify(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 }), {
      key: 'region', minY: 0.82, k: 0.55,
      mapReplace: [
        '{ float f = wmFbm(vWmPos.xz * 0.012), g = wmFbm(vWmPos.xz * 0.05 + 3.0);',
        '  vec3 forest = mix(vec3(0.16, 0.20, 0.14), vec3(0.27, 0.30, 0.20), f) * (0.8 + 0.4 * g);',
        '  float hill = smoothstep(4.0, 30.0, vWmPos.y);',
        '  diffuseColor.rgb = mix(vColor.rgb, forest, hill); }'
      ].join('\n')
    });
    var m = new THREE.Mesh(geo, mat); m.position.set(cx, 0, cz); m.name = 'region';
    this.root.add(m);
    return Promise.resolve();
  };

  /* 水面 */
  P._buildWater = function () {
    var self = this;
    return tex('3d/tex/waternormals.jpg').then(function (n) {
      if (!THREE.Water) { var m = new THREE.Mesh(new THREE.PlaneGeometry(60000, 60000), new THREE.MeshStandardMaterial({ color: 0x2c3a36, roughness: 0.15, metalness: 0.1 })); m.rotation.x = -Math.PI / 2; self.root.add(m); self.water = null; return; }
      var size = IS_MOBILE ? 512 : 1024;
      var water = new THREE.Water(new THREE.PlaneGeometry(60000, 60000), {
        textureWidth: size, textureHeight: size, waterNormals: n, sunDirection: new THREE.Vector3(0.6, 0.6, 0.4).normalize(),
        sunColor: 0xffffff, waterColor: 0x2c3a36, distortionScale: 0.55, fog: true, alpha: 1
      });
      water.rotation.x = -Math.PI / 2; water.position.y = 0;
      water.material.uniforms.size.value = 3.2;
      water.material.uniforms.distortionScale.value = 0.6;
      self.water = water; self.root.add(water);
    });
  };

  /* 建筑：用 OSM 真实轮廓起白墙，黛瓦歇山顶简化为庑殿顶 */
  P._buildBuildings = function () {
    var self = this, list = this.sj.buildings;
    var lm = this.sj.landmarks;
    var walls = [], roofs = [], plinths = [];
    this._lanternSpots = [];
    list.forEach(function (bd) {
      var pts = bd.pts; if (pts.length < 3) return;
      var cx = 0, cz = 0; pts.forEach(function (p) { cx += p[0]; cz += p[1]; }); cx /= pts.length; cz /= pts.length;
      if (self.def.id === 'huxinting' && Math.hypot(cx - lm.huxinting[0], cz - lm.huxinting[1]) < 14) return;   // 湖心亭用模型
      var area = Math.abs(polyArea(pts));
      if (area < 12) return;
      var y0 = Infinity; pts.forEach(function (p) { y0 = Math.min(y0, self.groundAt(p[0], p[1], true)); }); y0 = Math.max(y0, 0.4) - 0.3;
      var H = bd.levels ? bd.levels * 3.3 : area > 2500 ? 11 : area > 800 ? 8 : area > 200 ? 6 : 4.6;
      if (bd.historic) H = Math.min(H, 7.5);
      // 月夜挂灯：挑一面向着游人起点、又够宽的墙，檐下左右各挂一只
      // （位置先记下，整片建筑合并完再统一生成，省 draw call）
      if (area > 90 && pts.length > 3) {
        var sp = self.sj.start || [0, 0];
        var tcx = sp[0] - cx, tcz = sp[1] - cz, tl = Math.hypot(tcx, tcz) || 1;
        tcx /= tl; tcz /= tl;
        var best = null;
        for (var ei = 0; ei < pts.length; ei++) {
          var pa = pts[ei], pb = pts[(ei + 1) % pts.length], el = Math.hypot(pb[0] - pa[0], pb[1] - pa[1]);
          if (el < 4) continue;
          var nx = (pb[1] - pa[1]) / el, nz = -(pb[0] - pa[0]) / el;
          var hmx = (pa[0] + pb[0]) / 2, hmz = (pa[1] + pb[1]) / 2;
          if ((hmx - cx) * nx + (hmz - cz) * nz < 0) { nx = -nx; nz = -nz; }
          var sc2 = (nx * tcx + nz * tcz) * Math.min(el, 26);
          if (!best || sc2 > best.sc) best = { sc: sc2, a: pa, b: pb, nx: nx, nz: nz };
        }
        if (best && best.sc > 4) {
          var ly = y0 + Math.min(3.2, H * 0.66);
          // 沿这面墙每隔三米挂一只，成排才像真的（单点远看只剩一个像素）
          var blen = Math.hypot(best.b[0] - best.a[0], best.b[1] - best.a[1]);
          var n = Math.max(2, Math.min(8, Math.round(blen / 3.2)));
          for (var k = 0; k < n; k++) {
            var t2 = 0.14 + (0.72 * k) / (n - 1);
            self._lanternSpots.push([
              best.a[0] + (best.b[0] - best.a[0]) * t2 + best.nx * 0.5, ly,
              best.a[1] + (best.b[1] - best.a[1]) * t2 + best.nz * 0.5
            ]);
          }
        }
      }
      walls.push(extrudeWalls(pts, y0 + 0.6, y0 + H, y0 + 0.6));
      plinths.push(extrudeWalls(pts, y0, y0 + 0.6, y0));
      roofs.push(hipRoof(pts, y0 + H));
    });
    if (!walls.length) return Promise.resolve();
    var BGU = THREE.BufferGeometryUtils;
    return Promise.all([tex('3d/tex/plaster.jpg', true), tex('3d/tex/roof.jpg', true), tex('3d/tex/roof-n.jpg'), tex('3d/tex/granite.jpg', true)]).then(function (t) {
      var wm = snowify(new THREE.MeshStandardMaterial({ map: t[0], color: 0xf2efe8, roughness: 0.92, side: THREE.DoubleSide }), { key: 'wall', minY: 0.9, k: 0.6,
        // 白墙上开木格窗：每 3.6 米一开间，窗高 1.0–2.6 米；窗棂用细格
        mapReplace: [
          '#include <map_fragment>',
          '{ vec2 q = vUv * 3.0; float bay = fract(q.x / 3.6); float hy = q.y;',
          '  float win = step(0.18, bay) * step(bay, 0.82) * step(0.9, hy) * step(hy, 2.6);',
          '  vec2 lat = fract(vec2(q.x * 3.2, hy * 3.2)); float bar = 1.0 - step(0.12, lat.x) * step(0.12, lat.y);',
          '  vec3 wood = mix(vec3(0.16, 0.11, 0.08), vec3(0.32, 0.22, 0.15), bar);',
          '  float frame = win * (1.0 - step(0.2, bay) * step(bay, 0.8) * step(0.95, hy) * step(hy, 2.55));',
          '  diffuseColor.rgb = mix(diffuseColor.rgb, wood, win);',
          '  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.12, 0.09, 0.07), frame); }'
        ].join('\n') });
      var rm = snowify(new THREE.MeshStandardMaterial({ map: t[1], normalMap: t[2], color: 0x8a8d90, roughness: 0.8, side: THREE.DoubleSide }), { key: 'roof', minY: 0.25, k: 1.1 });
      var pm = new THREE.MeshStandardMaterial({ map: t[3], color: 0x7d7b78, roughness: 0.9, side: THREE.DoubleSide });
      [[walls, wm], [roofs, rm], [plinths, pm]].forEach(function (p) {
        var g = BGU.mergeBufferGeometries(p[0], false); if (!g) return;
        var m = new THREE.Mesh(g, p[1]); m.castShadow = true; m.receiveShadow = true; self.root.add(m);
      });
      self._buildLanterns();
    });
  };

  /* 灯笼：一个实例化的小红球 + 一层加色光晕，只在月夜亮起 */
  var glowTex = null, spriteTex = null;
  /* 一盏红灯笼：朱红椭圆、竹骨、上下金盖、下垂流苏。
     点精灵永远是正方形，所以把灯笼画在方形画布正中，免得被拉扁 */
  function lanternSpriteTexture() {
    if (spriteTex) return spriteTex;
    var S = 128, c = document.createElement('canvas'); c.width = c.height = S;
    var g = c.getContext('2d'), cx = S / 2, cy = S / 2, rx = 40, ry = 47;
    var grd = g.createRadialGradient(cx - 8, cy - 10, 4, cx, cy, ry + 6);
    grd.addColorStop(0, '#ffcf8e'); grd.addColorStop(0.24, '#ff8a3a');
    grd.addColorStop(0.58, '#e63a17'); grd.addColorStop(0.86, '#961a0c');
    grd.addColorStop(1, '#5e0b05');
    g.fillStyle = grd;
    g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); g.fill();
    // 竹骨：几条竖向弧线
    g.strokeStyle = 'rgba(90,14,6,.38)'; g.lineWidth = 1.8;
    [-22, -11, 0, 11, 22].forEach(function (dx) {
      g.beginPath();
      g.moveTo(cx + dx * 0.42, cy - ry + 4);
      g.quadraticCurveTo(cx + dx, cy, cx + dx * 0.42, cy + ry - 4);
      g.stroke();
    });
    // 上下金盖
    g.fillStyle = '#d9b667'; g.fillRect(cx - 17, cy - ry - 7, 34, 8); g.fillRect(cx - 17, cy + ry - 1, 34, 8);
    // 流苏
    g.fillStyle = '#c9a253'; g.fillRect(cx - 2, cy + ry + 6, 4, 10);
    spriteTex = new THREE.CanvasTexture(c);
    return spriteTex;
  }
  function lanternGlowTexture() {
    if (glowTex) return glowTex;
    var c = document.createElement('canvas'); c.width = c.height = 64;
    var ctx = c.getContext('2d');
    var g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,214,158,1)');
    g.addColorStop(0.28, 'rgba(255,158,86,0.62)');
    g.addColorStop(0.62, 'rgba(255,126,60,0.18)');
    g.addColorStop(1, 'rgba(255,110,50,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
    glowTex = new THREE.CanvasTexture(c);
    return glowTex;
  }
  P._buildLanterns = function () {
    var spots = this._lanternSpots || [];
    this.lanternMix = 0;
    if (!spots.length) return;
    var st = this.sj.start || [0, 0];
    var d2 = function (p) { return Math.hypot(p[0] - st[0], p[2] - st[1]); };
    spots.sort(function (a, b) { return d2(a) - d2(b); });
    spots = spots.slice(0, 46);

    var grp = this.lanternGrp = new THREE.Group();
    grp.visible = false; this.root.add(grp);

    var pos = new Float32Array(spots.length * 3);
    spots.forEach(function (p, i) { pos[i * 3] = p[0]; pos[i * 3 + 1] = p[1]; pos[i * 3 + 2] = p[2]; });
    var pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));

    // 灯笼本体：一张画好的灯笼贴图，始终朝向镜头，比光球更像灯笼
    var bodyMat = this.lanternBodyMat = new THREE.PointsMaterial({
      map: lanternSpriteTexture(), size: 0.78, transparent: true, opacity: 0,
      depthWrite: false, sizeAttenuation: true, alphaTest: 0.02
    });
    this.lanternBody = new THREE.Points(pg, bodyMat);
    this.lanternBody.frustumCulled = false; this.lanternBody.renderOrder = 2; grp.add(this.lanternBody);

    this.lanternGlow = new THREE.Points(pg, new THREE.PointsMaterial({
      map: lanternGlowTexture(), color: 0xffa763, size: 2.6, transparent: true, opacity: 0,
      depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true
    }));
    this.lanternGlow.frustumCulled = false; this.lanternGlow.renderOrder = 1; grp.add(this.lanternGlow);

    // 只在最近的两盏上放真实光源：满屏暖光很贵，两盏就够把墙面照出层次
    this.lanternLights = spots.slice(0, 2).map(function (p) {
      var l = new THREE.PointLight(0xff9a52, 0, 18, 2); l.position.set(p[0], p[1] + 0.15, p[2]); grp.add(l); return l;
    });
  };
  function polyArea(pts) { var s = 0; for (var i = 0; i < pts.length; i++) { var a = pts[i], b = pts[(i + 1) % pts.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; }
  function extrudeWalls(pts, y0, y1, yb) {
    yb = yb == null ? y0 : yb;
    var pos = [], uv = [], idx = [], u = 0, n = pts.length;
    for (var i = 0; i < n; i++) {
      var a = pts[i], b = pts[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]), base = pos.length / 3;
      pos.push(a[0], y0, a[1], b[0], y0, b[1], b[0], y1, b[1], a[0], y1, a[1]);
      uv.push(u / 3, (y0 - yb) / 3, (u + L) / 3, (y0 - yb) / 3, (u + L) / 3, (y1 - yb) / 3, u / 3, (y1 - yb) / 3); u += L;
      idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
    var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  // 最小外接矩形上起庑殿顶，出檐 0.8 米，四角微微起翘
  function hipRoof(pts, y) {
    var best = null;
    for (var i = 0; i < pts.length; i++) {
      var a = pts[i], b = pts[(i + 1) % pts.length], ang = Math.atan2(b[1] - a[1], b[0] - a[0]), c = Math.cos(ang), s = Math.sin(ang);
      var minU = Infinity, maxU = -Infinity, minV = Infinity, maxV = -Infinity;
      pts.forEach(function (p) { var u = p[0] * c + p[1] * s, v = -p[0] * s + p[1] * c; minU = Math.min(minU, u); maxU = Math.max(maxU, u); minV = Math.min(minV, v); maxV = Math.max(maxV, v); });
      var area = (maxU - minU) * (maxV - minV); if (!best || area < best.area) best = { area: area, c: c, s: s, u0: minU, u1: maxU, v0: minV, v1: maxV };
    }
    var o = 0.8, u0 = best.u0 - o, u1 = best.u1 + o, v0 = best.v0 - o, v1 = best.v1 + o;
    var L = u1 - u0, W = v1 - v0, swap = W > L;
    var hgt = Math.min(W, L) * 0.36, rid = Math.max(0, Math.abs(L - W) / 2);
    function P2(u, v, yy) { return [u * best.c - v * best.s, yy, u * best.s + v * best.c]; }
    var um = (u0 + u1) / 2, vm = (v0 + v1) / 2, lift = 0.35;
    var c00 = P2(u0, v0, y + lift), c10 = P2(u1, v0, y + lift), c11 = P2(u1, v1, y + lift), c01 = P2(u0, v1, y + lift);
    var e0 = P2(u0 + (u1 - u0) * 0.5, v0, y), e1 = P2(u1, v0 + (v1 - v0) * 0.5, y), e2 = P2(u0 + (u1 - u0) * 0.5, v1, y), e3 = P2(u0, v0 + (v1 - v0) * 0.5, y);
    var r0, r1;
    if (!swap) { r0 = P2(um - rid, vm, y + hgt); r1 = P2(um + rid, vm, y + hgt); }
    else { r0 = P2(um, vm - rid, y + hgt); r1 = P2(um, vm + rid, y + hgt); }
    var tris = !swap ? [[c00, e0, r0], [e0, c10, r1], [e0, r1, r0], [c10, e1, r1], [e1, c11, r1], [c11, e2, r1], [e2, c01, r0], [e2, r0, r1], [c01, e3, r0], [e3, c00, r0]]
                     : [[c00, e0, r0], [e0, c10, r0], [c10, e1, r0], [e1, c11, r1], [e1, r1, r0], [c11, e2, r1], [e2, c01, r1], [c01, e3, r1], [e3, r0, r1], [e3, c00, r0]];
    var pos = [], uv = [];
    tris.forEach(function (t) { t.forEach(function (p) { pos.push(p[0], p[1], p[2]); uv.push((p[0] + p[2]) / 2.2, p[1] / 1.2 + (p[0] - p[2]) / 6); }); });
    var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
    // 确保法线朝上
    var nrm = g.attributes.normal; for (var k = 0; k < nrm.count; k += 3) { if (nrm.getY(k) < 0) { var a = g.attributes.position; for (var q = 0; q < 3; q++) { nrm.setXYZ(k + q, -nrm.getX(k + q), -nrm.getY(k + q), -nrm.getZ(k + q)); } var tmp = [a.getX(k + 1), a.getY(k + 1), a.getZ(k + 1)]; a.setXYZ(k + 1, a.getX(k + 2), a.getY(k + 2), a.getZ(k + 2)); a.setXYZ(k + 2, tmp[0], tmp[1], tmp[2]); } }
    g.computeVertexNormals();
    return g;
  }

  /* 石拱桥与平桥：按 OSM 的真实位置、长度、宽度程序生成 */
  P._buildBridges = function () {
    var self = this;
    return tex('3d/tex/granite.jpg', true).then(function (gt) {
      var gtx = gt.clone(); gtx.needsUpdate = true; gtx.repeat.set(0.35, 0.35);
      var mat = snowify(new THREE.MeshStandardMaterial({ map: gtx, color: 0xb7b2a8, roughness: 0.88 }), { key: 'stone', minY: 0.55, k: 1.0 });
      self.bridgeMat = mat;
      self.bridges.forEach(function (b) {
        var g = b.arch ? archBridge(b, self._bridgeBase(b)) : flatBridge(b, self);
        if (!g) return;
        var m = new THREE.Mesh(g, mat); m.castShadow = true; m.receiveShadow = true; b.mesh = m; self.root.add(m);
      });
    });
  };
  function archBridge(b, base) {
    var L = Math.hypot(b.b[0] - b.a[0], b.b[1] - b.a[1]); if (L < 4) return null;
    var rise = b.rise, w = b.w + 0.6, shape = new THREE.Shape(), N = 28, i;
    N = b.hw < 0.45 ? 48 : N;
    shape.moveTo(-0.6, -1.5); shape.lineTo(-0.6, base - 0.15);
    for (i = 0; i <= N; i++) { var t = i / N; shape.lineTo(t * L, base + archY(b, t)); }
    shape.lineTo(L + 0.6, base - 0.15); shape.lineTo(L + 0.6, -1.5); shape.lineTo(-0.6, -1.5);
    var r = Math.min(L * b.hw * 2 * 0.2, base + rise - 0.9), hole = new THREE.Path();
    if (r > 1.2) { hole.moveTo(L / 2 - r, -1.4); hole.absarc(L / 2, -0.2, r, Math.PI, 0, true); hole.lineTo(L / 2 + r, -1.4); hole.lineTo(L / 2 - r, -1.4); shape.holes.push(hole); }
    var deck = new THREE.ExtrudeGeometry(shape, { depth: w, bevelEnabled: false, steps: 1, curveSegments: 20 });
    deck.translate(0, 0, -w / 2);
    // 栏板
    var rail = new THREE.Shape(); rail.moveTo(0, base + 0.75);
    for (i = 0; i <= N; i++) { var t2 = i / N; rail.lineTo(t2 * L, base + archY(b, t2) + 0.8); }
    for (i = N; i >= 0; i--) { var t3 = i / N; rail.lineTo(t3 * L, base + archY(b, t3) - 0.05); }
    var r1 = new THREE.ExtrudeGeometry(rail, { depth: 0.22, bevelEnabled: false }); r1.translate(0, 0, w / 2 - 0.22);
    var r2 = r1.clone(); r2.translate(0, 0, -w + 0.22);
    var g = THREE.BufferGeometryUtils.mergeBufferGeometries([deck.toNonIndexed(), r1.toNonIndexed(), r2.toNonIndexed()], false);
    var ang = Math.atan2(b.b[1] - b.a[1], b.b[0] - b.a[0]);
    g.applyMatrix4(new THREE.Matrix4().makeRotationY(-ang)); g.translate(b.a[0], 0, b.a[1]);
    g.computeVertexNormals();
    return g;
  }
  function flatBridge(b, self) {
    var parts = [], base = self._bridgeBase(b);
    for (var k = 1; k < b.pts.length; k++) {
      var a = b.pts[k - 1], c = b.pts[k], L = Math.hypot(c[0] - a[0], c[1] - a[1]); if (L < 0.5) continue;
      var box = new THREE.BoxGeometry(L + b.w * 0.5, 0.5, b.w); box.translate(L / 2, base - 0.25, 0);
      var rl = new THREE.BoxGeometry(L, 0.75, 0.16); rl.translate(L / 2, base + 0.35, b.w / 2 - 0.08);
      var rr = rl.clone(); rr.translate(0, 0, -b.w + 0.16);
      var g = THREE.BufferGeometryUtils.mergeBufferGeometries([box.toNonIndexed(), rl.toNonIndexed(), rr.toNonIndexed()], false);
      g.applyMatrix4(new THREE.Matrix4().makeRotationY(-Math.atan2(c[1] - a[1], c[0] - a[0]))); g.translate(a[0], 0, a[1]);
      parts.push(g);
    }
    if (!parts.length) return null;
    var out = THREE.BufferGeometryUtils.mergeBufferGeometries(parts, false); out.computeVertexNormals(); return out;
  }

  /* 地标：湖心亭（模型）、三潭石塔、雷峰塔、保俶塔、御碑亭（程序生成） */
  P._buildLandmarks = function () {
    var self = this, lm = this.sj.landmarks, id = this.def.id, jobs = [];
    var stoneP = tex('3d/tex/granite.jpg', true);
    // 三潭印月：三座石塔，鼎足而立
    var cen = lm.santan;
    if (Math.hypot(cen[0], cen[1]) < 1500) jobs.push(stoneP.then(function (gt) {
      var t = gt.clone(); t.needsUpdate = true; t.repeat.set(1.2, 1.2);
      var mat = snowify(new THREE.MeshStandardMaterial({ map: t, color: 0x9e9a92, roughness: 0.85 }), { key: 'pagoda', minY: 0.45 });
      self.towers = [];
      [[0, -34], [-31, 18], [31, 18]].forEach(function (o, i) {
        var g = pagodaGeometry(), m = new THREE.Mesh(g, mat); m.position.set(cen[0] + o[0], 0, cen[1] + o[1]); m.rotation.y = i * 0.7; m.castShadow = true;
        // 塔身五个圆孔
        var holeMat = new THREE.MeshStandardMaterial({ color: 0x15120e, emissive: 0xffb45a, emissiveIntensity: 0, roughness: 1 });
        for (var h = 0; h < 5; h++) {
          var d = new THREE.Mesh(new THREE.CircleGeometry(0.13, 20), holeMat), a = h / 5 * Math.PI * 2;
          d.position.set(Math.cos(a) * 0.79, 1.42, Math.sin(a) * 0.79); d.lookAt(Math.cos(a) * 3, 1.42, Math.sin(a) * 3); m.add(d);
        }
        var light = new THREE.PointLight(0xffb060, 0, 22, 2); light.position.set(0, 1.42, 0); m.add(light);
        self.towers.push({ mesh: m, holes: holeMat, light: light });
        self.root.add(m);
      });
    }));
    // 雷峰塔与保俶塔：远景地标
    jobs.push(Promise.all([stoneP, tex('3d/tex/brick.jpg', true)]).then(function (t) {
      if (Math.hypot(lm.leifeng[0], lm.leifeng[1]) < 6000) {
        var lf = leifengGeometry(); lf.position.set(lm.leifeng[0], Math.max(lm.leifengH, 30) - 2, lm.leifeng[1]); self.root.add(lf);
      }
      if (Math.hypot(lm.baochu[0], lm.baochu[1]) < 6000) {
        var bt = t[1].clone(); bt.needsUpdate = true; bt.repeat.set(1, 3);
        var bc = baochuGeometry(snowify(new THREE.MeshStandardMaterial({ map: bt, color: 0x9a8a78, roughness: 0.95 }), { key: 'baochu', minY: 0.4 }));
        bc.position.set(lm.baochu[0], Math.max(lm.baochuH, 40) - 1, lm.baochu[1]); self.root.add(bc);
      }
    }));
    // 湖心亭
    if (Math.hypot(lm.huxinting[0], lm.huxinting[1]) < 2500) jobs.push(gltf('pavilion').then(function (g) {
      if (!g) return;
      var o = normalize(g.scene.clone(true), 'height', 12);
      o.position.set(lm.huxinting[0], self.groundAt(lm.huxinting[0], lm.huxinting[1], true) - 0.05, lm.huxinting[1]); o.rotation.y = 14 * RAD;
      prepModel(o, 'pavilion'); self.root.add(o);
      if (id === 'huxinting') self.blockers.push([lm.huxinting[0], lm.huxinting[1], 3.2]);
    }));
    // 平湖秋月：挑出水面的石台，三面石栏
    if (id === 'pinghu') jobs.push(stoneP.then(function (gt) {
      var st = self.sj.start, lk = self.sj.look, ang = Math.atan2(lk[0] - st[0], lk[1] - st[1]);
      var t = gt.clone(); t.needsUpdate = true; t.repeat.set(4, 2);
      var m = snowify(new THREE.MeshStandardMaterial({ map: t, color: 0xb9b3a8, roughness: 0.85 }), { key: 'terrace', minY: 0.5 });
      var g = new THREE.Group(), W = 22, D = 14, H = 0.9;
      var slab = new THREE.Mesh(new THREE.BoxGeometry(W, H + 1.5, D), m); slab.position.set(0, H - (H + 1.5) / 2, D / 2 - 4); slab.receiveShadow = true; g.add(slab);
      var postG = new THREE.BoxGeometry(0.28, 0.95, 0.28), railG = new THREE.BoxGeometry(1, 0.16, 0.16);
      function rail(x0, z0, x1, z1) {
        var L = Math.hypot(x1 - x0, z1 - z0), n = Math.round(L / 2.2);
        for (var i = 0; i <= n; i++) { var p = new THREE.Mesh(postG, m); p.position.set(x0 + (x1 - x0) * i / n, H + 0.47, z0 + (z1 - z0) * i / n); p.castShadow = true; g.add(p); }
        var r = new THREE.Mesh(railG, m); r.scale.x = L; r.position.set((x0 + x1) / 2, H + 0.86, (z0 + z1) / 2); r.rotation.y = -Math.atan2(z1 - z0, x1 - x0); g.add(r);
        var r2 = r.clone(); r2.position.y = H + 0.3; g.add(r2);
      }
      rail(-W / 2, -4, -W / 2, D - 4); rail(-W / 2, D - 4, W / 2, D - 4); rail(W / 2, D - 4, W / 2, -4);
      g.position.set(st[0], 0, st[1]); g.rotation.y = ang;
      self.root.add(g); self.terrace = { x: st[0], z: st[1], ang: ang, W: W, D: D, H: H };
    }));
    // 御碑亭（有碑的热点处）
    (this.def.hotspots || []).forEach(function (h, i) {
      if (h.id !== 'stele') return;
      var at = self.sj.hotspots[i].at;
      jobs.push(Promise.all([stoneP, tex('3d/tex/roof.jpg', true)]).then(function (t) {
        var g = steleGroup(t[0], t[1], self.def.name.replace(/ · .*/, '').replace('苏堤', '苏堤春晓'));
        g.position.set(at[0], self.groundAt(at[0], at[1], true), at[1]);
        g.rotation.y = Math.atan2(self.sj.start[0] - at[0], self.sj.start[1] - at[1]);
        self.root.add(g); self.blockers.push([at[0], at[1], 2.4]);
      }));
    });
    return Promise.all(jobs);
  };
  function pagodaGeometry() {
    // 依照三潭石塔的轮廓：水中的基座、扁圆塔身（开五孔）、宝盖、葫芦顶，水上高约 2.6 米
    var p = [[0, -1.2], [0.62, -1.2], [0.62, 0.25], [0.95, 0.3], [0.95, 0.44], [0.5, 0.52], [0.46, 0.66]];
    for (var i = 0; i <= 14; i++) { var a = -Math.PI / 2 + i / 14 * Math.PI; p.push([0.8 * Math.cos(a) + 0.0001, 1.42 + 0.78 * Math.sin(a)]); }
    p.push([0.36, 2.2], [1.02, 2.26], [1.02, 2.33], [0.3, 2.45], [0.18, 2.5]);
    for (i = 0; i <= 8; i++) { var b = -Math.PI / 2 + i / 8 * Math.PI; p.push([0.26 * Math.cos(b) + 0.0001, 2.74 + 0.25 * Math.sin(b)]); }
    for (i = 0; i <= 8; i++) { var c = -Math.PI / 2 + i / 8 * Math.PI; p.push([0.15 * Math.cos(c) + 0.0001, 3.12 + 0.15 * Math.sin(c)]); }
    p.push([0.04, 3.35], [0, 3.42]);
    return new THREE.LatheGeometry(p.map(function (q) { return new THREE.Vector2(q[0], q[1]); }), 24);
  }
  function leifengGeometry() {
    var g = new THREE.Group();
    var body = new THREE.MeshStandardMaterial({ color: 0x8a5a3c, roughness: 0.8 }), roof = snowify(new THREE.MeshStandardMaterial({ color: 0x3e4a44, roughness: 0.6, metalness: 0.3 }), { key: 'leifeng', minY: 0.3 });
    var y = 0, r = 10.5;
    var base = new THREE.Mesh(new THREE.CylinderGeometry(14, 15, 6, 8), new THREE.MeshStandardMaterial({ color: 0x6d6a64, roughness: 0.9 })); base.position.y = 3; g.add(base); y = 6;
    for (var i = 0; i < 5; i++) {
      var h = 7.6 - i * 0.35, b = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.94, r, h, 8), body); b.position.y = y + h / 2; g.add(b); y += h;
      var e = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.9, r + 3.2, 1.6, 8), roof); e.position.y = y + 0.6; g.add(e); y += 1.4; r *= 0.9;
    }
    var top = new THREE.Mesh(new THREE.ConeGeometry(r * 0.9, 6, 8), roof); top.position.y = y + 3; g.add(top);
    var sp = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.6, 9, 8), new THREE.MeshStandardMaterial({ color: 0xa08a4a, metalness: 0.6, roughness: 0.4 })); sp.position.y = y + 9; g.add(sp);
    g.traverse(function (o) { o.layers.set(0); });
    return g;
  }
  function baochuGeometry(mat) {
    var g = new THREE.Group(), y = 0, r = 3.4;
    for (var i = 0; i < 7; i++) {
      var h = 5.2 - i * 0.25, b = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.88, r, h, 6), mat); b.position.y = y + h / 2; g.add(b); y += h;
      var e = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.88, r * 1.18, 0.5, 6), mat); e.position.y = y + 0.2; g.add(e); y += 0.5; r *= 0.86;
    }
    var sp = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.35, 7, 6), new THREE.MeshStandardMaterial({ color: 0x3a3632, metalness: 0.6, roughness: 0.5 })); sp.position.y = y + 3.5; g.add(sp);
    return g;
  }
  /* 御碑亭：四柱攒尖小亭 + 刻字石碑（碑文用书法字体现场写到贴图上） */
  function steleGroup(stone, roofTex, text) {
    var g = new THREE.Group();
    var st = stone.clone(); st.needsUpdate = true; st.repeat.set(0.6, 0.6);
    var base = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.45, 4.6), snowify(new THREE.MeshStandardMaterial({ map: st, color: 0xa8a49c, roughness: 0.9 }), { key: 'stelebase', minY: 0.5 }));
    base.position.y = 0.22; g.add(base);
    var lac = new THREE.MeshStandardMaterial({ color: 0x3f1712, roughness: 0.45 });
    [[-1.8, -1.8], [1.8, -1.8], [1.8, 1.8], [-1.8, 1.8]].forEach(function (c) { var p = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.15, 3.1, 12), lac); p.position.set(c[0], 0.45 + 1.55, c[1]); p.castShadow = true; g.add(p); });
    var beam = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.3, 4.0), lac); beam.position.y = 3.6; g.add(beam);
    var rt = roofTex.clone(); rt.needsUpdate = true; rt.repeat.set(3, 3);
    var roof = new THREE.Mesh(new THREE.ConeGeometry(3.6, 1.9, 4, 1, true), snowify(new THREE.MeshStandardMaterial({ map: rt, color: 0x8a8d90, roughness: 0.8, side: THREE.DoubleSide }), { key: 'steleroof', minY: 0.2, k: 1.1 }));
    roof.rotation.y = Math.PI / 4; roof.position.y = 4.65; roof.castShadow = true; g.add(roof);
    var fin = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 8), lac); fin.position.y = 5.7; g.add(fin);
    // 碑：正面写四个字
    var c = document.createElement('canvas'); c.width = 256; c.height = 768; var x = c.getContext('2d');
    x.fillStyle = '#7f7b74'; x.fillRect(0, 0, 256, 768);
    for (var i = 0; i < 1800; i++) { x.fillStyle = 'rgba(' + (Math.random() < 0.5 ? '40,38,35' : '200,196,188') + ',' + (Math.random() * 0.12) + ')'; x.fillRect(Math.random() * 256, Math.random() * 768, 2, 2); }
    x.fillStyle = '#2b2824'; x.font = '150px "Ma Shan Zheng", "STKaiti", "KaiTi", serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    text.split('').slice(0, 4).forEach(function (ch, i2) { x.fillText(ch, 128, 110 + i2 * 175); });
    var ct = new THREE.CanvasTexture(c); ct.encoding = THREE.sRGBEncoding;
    var faceM = new THREE.MeshStandardMaterial({ map: ct, roughness: 0.75 }), sideM = new THREE.MeshStandardMaterial({ color: 0x77736c, roughness: 0.8 });
    var stele = new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.6, 0.32), [sideM, sideM, sideM, sideM, faceM, faceM]); stele.position.y = 0.45 + 1.3 + 0.3; stele.castShadow = true; g.add(stele);
    var sb = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.35, 0.6), sideM); sb.position.y = 0.62; g.add(sb);
    return g;
  }

  /* 模型的顶点常被量化成 16 位整数；要把变换烘进几何体，先转回浮点 */
  function floatGeo(g) {
    g = g.clone();
    Object.keys(g.attributes).forEach(function (k) {
      var a = g.attributes[k]; if (a.array instanceof Float32Array && !a.normalized) return;
      var out = new Float32Array(a.count * a.itemSize);
      for (var i = 0; i < a.count; i++) for (var c = 0; c < a.itemSize; c++) out[i * a.itemSize + c] = c === 0 ? a.getX(i) : c === 1 ? a.getY(i) : c === 2 ? a.getZ(i) : a.getW(i);
      g.setAttribute(k, new THREE.BufferAttribute(out, a.itemSize));
    });
    return g;
  }

  /* 模型统一处理：按高度或长度缩放到米、底面落地 */
  function normalize(obj, fit, size) {
    obj.updateMatrixWorld(true);
    var box = new THREE.Box3().setFromObject(obj), s = new THREE.Vector3(), c = new THREE.Vector3(); box.getSize(s); box.getCenter(c);
    var dim = fit === 'length' ? Math.max(s.x, s.z) : s.y, k = size / (dim || 1);
    var wrap = new THREE.Group(), inner = new THREE.Group(); inner.add(obj);
    obj.position.set(-c.x, -box.min.y, -c.z); inner.scale.setScalar(k); wrap.add(inner);
    return wrap;
  }
  function prepModel(o, key) {
    o.traverse(function (m) {
      if (!m.isMesh) return;
      m.castShadow = true; m.receiveShadow = true;
      var mat = m.material;
      if (mat && !mat.userData.wm) {
        mat = mat.clone(); mat.userData.wm = 1;
        if (mat.transparent && mat.map) { mat.alphaTest = 0.45; mat.transparent = false; }
        snowify(mat, { key: key || 'model', minY: 0.35 }); m.material = mat;
      }
    });
  }

  /* 树：近处用细模，远处用轻量模（只在主视图出现、不进倒影） */
  P._buildTrees = function () {
    var self = this, list = this.sj.trees, st = this.sj.start;
    return Promise.all([gltf('willow-lod'), gltf('tree-lod'), gltf('vegpack'), gltf('snowpine')]).then(function (m) {
      // 类型：0 柳（近水）  1 常绿阔叶（香樟一类，混入两种小乔木）  2 松柏  3 落叶小乔木
      var willow = m[0] && protoFrom(m[0].scene, null, 9.5),
          camphor = m[1] && protoFrom(m[1].scene, null, 8.5),
          broadA = m[2] && protoFrom(m[2].scene, /^1_/, 9),
          broadB = m[2] && protoFrom(m[2].scene, /^2_/, 8),
          conifer = m[2] && protoFrom(m[2].scene, /^5_/, 11),
          far = m[3] && protoFrom(m[3].scene, /SnowTree1(?!\.)/, 10);
      var buckets = { willow: [], camphor: [], broadA: [], broadB: [], conifer: [], far: [] };
      var NEAR = IS_MOBILE ? 150 : 230, FAR = IS_MOBILE ? 420 : 620;
      var clear = [[st[0], st[1], 7]], lmk = self.sj.landmarks;
      if (self.def.id === 'huxinting') clear.push([lmk.huxinting[0], lmk.huxinting[1], 15]);
      (self.sj.hotspots || []).forEach(function (h, i) { if (!(self.def.hotspots[i] || {}).far) clear.push([h.at[0], h.at[1], 6]); });
      // 出生点到第一眼望向的地方之间，留一条视廊
      var lk = self.sj.look, vx = lk[0] - st[0], vz = lk[1] - st[1], vl = Math.hypot(vx, vz) || 1;
      list = list.filter(function (t) {
        for (var c = 0; c < clear.length; c++) if (Math.hypot(t[0] - clear[c][0], t[1] - clear[c][1]) < clear[c][2]) return false;
        var px = t[0] - st[0], pz = t[1] - st[1], along = (px * vx + pz * vz) / vl, side = Math.abs(px * vz - pz * vx) / vl;
        return !(along > 0 && along < Math.min(vl, 90) && side < 5 + along * 0.12);
      });
      list.forEach(function (t) {
        var d = Math.hypot(t[0] - st[0], t[1] - st[1]);
        if (d < NEAR) {
          if (t[2] === 0) buckets.willow.push(t);
          else if (t[2] === 1) (t[4] % 3 === 0 ? buckets.camphor : t[4] % 2 ? buckets.broadA : buckets.broadB).push(t);
          else if (t[2] === 2) (t[4] % 3 === 0 ? buckets.conifer : buckets.camphor).push(t);
          else buckets.broadB.push(t);
        } else if (d < FAR && (t[4] % 2 === 0 || t[2] === 0)) buckets.far.push(t);
      });
      self.treeInst = [];
      [['willow', willow, 0], ['camphor', camphor, 0], ['broadA', broadA, 0], ['broadB', broadB, 0], ['conifer', conifer, 0], ['far', far, 1]].forEach(function (b) {
        if (b[1] && buckets[b[0]].length) self.treeInst = self.treeInst.concat(instance(b[1], buckets[b[0]], b[2]));
      });
    });
    function protoFrom(scene, re, height) {
      var parts = [], box = new THREE.Box3();
      scene.updateMatrixWorld(true);
      scene.traverse(function (o) { if (o.isMesh && (!re || re.test(o.name) || (o.parent && re.test(o.parent.name)))) { parts.push(o); box.expandByObject(o); } });
      if (!parts.length) return null;
      var s = new THREE.Vector3(); box.getSize(s); var k = height / (s.y || 1);
      var c = new THREE.Vector3(); box.getCenter(c);
      return parts.map(function (o) {
        var g = floatGeo(o.geometry); g.applyMatrix4(o.matrixWorld); g.translate(-c.x, -box.min.y, -c.z); g.scale(k, k, k);
        var mat = o.material.clone(); if (mat.map) { mat.alphaTest = 0.4; mat.transparent = false; } mat.side = THREE.DoubleSide;
        snowify(mat, { key: 'tree', minY: 0.72, k: 0.38 });
        return { geo: g, mat: mat };
      });
    }
    function instance(proto, items, layer) {
      var dummy = new THREE.Object3D(), out = [];
      proto.forEach(function (p) {
        var im = new THREE.InstancedMesh(p.geo, p.mat, items.length);
        items.forEach(function (t, i) {
          dummy.position.set(t[0], self.groundAt(t[0], t[1], true) - 0.15, t[1]); dummy.rotation.set(0, t[4] * RAD, 0); dummy.scale.setScalar(t[3]); dummy.updateMatrix();
          im.setMatrixAt(i, dummy.matrix);
        });
        im.instanceMatrix.needsUpdate = true; im.frustumCulled = false; im.castShadow = layer === 0; im.receiveShadow = layer === 0;
        im.userData.items = items;
        if (layer === 1) im.layers.set(1);
        self.root.add(im); out.push(im);
      });
      return out;
    }
  };

  /* 船与白鹭 */
  P._buildLife = function () {
    var self = this;
    return Promise.all([gltf('barge'), gltf('boat'), gltf('egret')]).then(function (m) {
      var st = self.sj.start;
      if (m[0]) {
        for (var i = 0; i < 2; i++) {
          var o = normalize(m[0].scene.clone(true), 'length', 15); prepModel(o, 'barge');
          var ring = self._waterRing(i);
          if (!ring) continue;
          o.userData.ring = ring; self.root.add(o);
          self.anims.push(boatAnim(o, ring, self));
        }
      }
      if (m[1]) self.boatProto = m[1];
      if (m[2]) {
        var e = normalize(m[2].scene.clone(true), 'length', 1.6); prepModel(e, 'egret'); e.visible = false; self.root.add(e); self.egret = e;
        self.anims.push(function (t) {
          var w = self.wx.params; if (!w || w.falling > 0.5 || w.sky === 'night') { e.visible = false; return; }
          var p = (t * 0.02) % 1; e.visible = p < 0.5; if (!e.visible) return;
          var q = p * 2, ang = 0.6;
          e.position.set(st[0] - 300 + q * 600 * Math.cos(ang), 9 + Math.sin(q * Math.PI) * 6, st[1] - 120 + q * 600 * Math.sin(ang));
          e.rotation.y = -ang + Math.PI / 2; e.scale.y = 1 + Math.sin(t * 9) * 0.25;
        });
      }
    });
  };
  /* 找一圈完全在水面上、离人远一些的航线 */
  P._waterRing = function (seed) {
    var st = this.sj.start, rng = (seed + 1) * 9301;
    var r01 = function () { rng = (rng * 9301 + 49297) % 233280; return rng / 233280; };
    for (var tries = 0; tries < 80; tries++) {
      var a = r01() * Math.PI * 2, d = 160 + r01() * 300, cx = st[0] + Math.cos(a) * d, cz = st[1] + Math.sin(a) * d, r = 50 + r01() * 70, ok = true;
      for (var k = 0; k < 20 && ok; k++) {
        var b = k / 20 * Math.PI * 2, x = cx + Math.cos(b) * r, z = cz + Math.sin(b) * r * 0.6, m = this.maskAt(x, z);
        if (!m || m.water < 200 || m.deck > 40 || Math.hypot(x - st[0], z - st[1]) < 70) ok = false;
      }
      if (ok) return { cx: cx, cz: cz, r: r, a: seed * 2, sp: (0.02 + seed * 0.006) * (60 / r) };
    }
    return null;
  };
  function boatAnim(o, ring, self) {
    return function (t) {
      var a = ring.a + t * ring.sp, x = ring.cx + Math.cos(a) * ring.r, z = ring.cz + Math.sin(a) * ring.r * 0.6;
      if (self.maskAt(x, z) && self.maskAt(x, z).water < 120) { o.visible = false; return; }
      o.visible = true; o.position.set(x, 0.05 + Math.sin(t * 1.3 + ring.a) * 0.05, z);
      o.rotation.y = -Math.atan2(Math.cos(a) * ring.r * 0.6, -Math.sin(a) * ring.r) + Math.PI / 2;
    };
  }

  /* 落雪：一个跟着镜头走的雪花盒子 */
  P._buildSnowfall = function () {
    var self = this, N = IS_MOBILE ? 3500 : 8000, pos = new Float32Array(N * 3), rnd = new Float32Array(N);
    for (var i = 0; i < N; i++) { pos[i * 3] = Math.random() * 120 - 60; pos[i * 3 + 1] = Math.random() * 40; pos[i * 3 + 2] = Math.random() * 120 - 60; rnd[i] = Math.random(); }
    var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aR', new THREE.BufferAttribute(rnd, 1));
    return tex('3d/tex/snowflake.png').then(function (t) {
      self.snowU = { uT: { value: 0 }, uCam: { value: new THREE.Vector3() }, uAmt: { value: 0 }, uTex: { value: t }, uSize: { value: IS_MOBILE ? 46 : 60 } };
      var mat = new THREE.ShaderMaterial({
        uniforms: self.snowU, transparent: true, depthWrite: false, fog: false,
        vertexShader: [
          'attribute float aR; uniform float uT; uniform vec3 uCam; uniform float uSize; varying float vA; uniform float uAmt;',
          'void main(){ vec3 p = position; float fall = uT * (1.0 + aR * 0.9);',
          ' p.y = mod(p.y - fall - uCam.y, 40.0) + uCam.y - 14.0;',
          ' p.x = mod(p.x + sin(uT * 0.7 + aR * 30.0) * 1.2 + uT * 0.6 - uCam.x + 60.0, 120.0) + uCam.x - 60.0;',
          ' p.z = mod(p.z + cos(uT * 0.5 + aR * 20.0) * 1.2 - uCam.z + 60.0, 120.0) + uCam.z - 60.0;',
          ' vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;',
          ' gl_PointSize = uSize * (0.35 + aR * 0.65) / -mv.z; vA = step(aR, uAmt) * smoothstep(60.0, 8.0, -mv.z); }'
        ].join('\n'),
        fragmentShader: 'uniform sampler2D uTex; varying float vA; void main(){ vec4 c = texture2D(uTex, gl_PointCoord); gl_FragColor = vec4(vec3(1.0), c.a * vA * 0.9); }'
      });
      self.snowPts = new THREE.Points(g, mat); self.snowPts.frustumCulled = false; self.snowPts.layers.set(1); self.scene.add(self.snowPts);
    });
  };

  /* ---------------------------------------------------------------- 各景独有的互动 */
  P._buildSpecial = function () {
    var self = this, sp = this.def.special && this.def.special.id;
    if (sp === 'lotus') return this._buildLotus();
    if (sp === 'zhangdai') return gltf('boat').then(function (m) {
      if (!m) return;
      var o = normalize(m.scene.clone(true), 'length', 7); prepModel(o, 'zboat'); o.visible = false; self.root.add(o);
      var lamp = new THREE.PointLight(0xffb36b, 0, 30, 2); lamp.position.set(0, 2.2, 0); o.add(lamp);
      var bulb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffd08a })); bulb.position.set(0, 2.2, 0); o.add(bulb);
      self.zboat = { o: o, lamp: lamp };
    });
    return Promise.resolve();
  };
  P._buildLotus = function () {
    var self = this, hs = this.def.hotspots.filter(function (h) { return h.id === 'pond'; })[0]; if (!hs) return Promise.resolve();
    var at = this.sj.hotspots[this.def.hotspots.indexOf(hs)].at, items = [];
    for (var i = 0; i < 2600 && items.length < 420; i++) {
      var x = at[0] + (Math.random() - 0.5) * 120, z = at[1] + (Math.random() - 0.5) * 120, m = this.maskAt(x, z);
      if (m && m.water > 200 && m.deck < 40 && this.groundAt(x, z, true) > -2.4) items.push([x, z, Math.random(), Math.random()]);
    }
    if (!items.length) return Promise.resolve();
    return Promise.all([gltf('lotusleaf'), gltf('lotusflower')]).then(function (m) {
      var dummy = new THREE.Object3D();
      // 冬：枯梗与卷边的枯叶
      var stem = new THREE.CylinderGeometry(0.012, 0.018, 1, 4); stem.translate(0, 0.5, 0);
      var stemM = new THREE.MeshStandardMaterial({ color: 0x4a3a2a, roughness: 1 });
      var winter = new THREE.InstancedMesh(stem, stemM, items.length * 2);
      items.forEach(function (t, i) {
        for (var k = 0; k < 2; k++) {
          var h = 0.5 + t[2] * 1.2, bend = (t[3] - 0.5) * 1.4 + k * 0.6;
          dummy.position.set(t[0] + k * 0.4, -0.2, t[1] - k * 0.3); dummy.rotation.set(bend * 0.4, t[3] * 6, bend * 0.5 * (k ? -1 : 1)); dummy.scale.set(1, h + 0.2, 1); dummy.updateMatrix(); winter.setMatrixAt(i * 2 + k, dummy.matrix);
        }
      });
      winter.frustumCulled = false; self.root.add(winter);
      var parts = [winter];
      if (m[0]) {
        var src = null; m[0].scene.traverse(function (o) { if (o.isMesh && !src) src = o; });
        var lg = floatGeo(src.geometry); m[0].scene.updateMatrixWorld(true); lg.applyMatrix4(src.matrixWorld);
        lg.computeBoundingBox(); var bb = lg.boundingBox, s = 1 / Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z); lg.translate(-(bb.min.x + bb.max.x) / 2, -bb.min.y, -(bb.min.z + bb.max.z) / 2); lg.scale(s, s, s);
        var dead = new THREE.MeshStandardMaterial({ map: src.material.map, color: 0x6a5236, roughness: 1, side: THREE.DoubleSide });
        var dl = new THREE.InstancedMesh(lg, dead, items.length);
        var live = snowify(new THREE.MeshStandardMaterial({ map: src.material.map, color: 0xffffff, roughness: 0.6, side: THREE.DoubleSide }), { key: 'lotus' });
        var ll = new THREE.InstancedMesh(lg, live, items.length);
        items.forEach(function (t, i) {
          dummy.position.set(t[0], 0.02 + t[2] * 0.15, t[1]); dummy.rotation.set((t[3] - 0.5) * 1.3, t[2] * 6, (t[2] - 0.5) * 1.1); dummy.scale.setScalar(0.5 + t[3] * 0.35); dummy.updateMatrix(); dl.setMatrixAt(i, dummy.matrix);
          dummy.position.set(t[0], 0.1 + t[2] * 0.9, t[1]); dummy.rotation.set((t[3] - 0.5) * 0.25, t[2] * 6, (t[2] - 0.5) * 0.25); dummy.scale.setScalar(0.65 + t[3] * 0.4); dummy.updateMatrix(); ll.setMatrixAt(i, dummy.matrix);
        });
        dl.frustumCulled = ll.frustumCulled = false; ll.visible = false; self.root.add(dl); self.root.add(ll); parts.push(dl);
        self.lotusLive = [ll];
      }
      if (m[1]) {
        var fl = normalize(m[1].scene.clone(true), 'height', 0.55); prepModel(fl, 'flower'); fl.updateMatrixWorld(true);
        var fparts = []; fl.traverse(function (o) { if (o.isMesh) fparts.push(o); });
        var few = items.filter(function (t, i) { return i % 4 === 0; });
        fparts.forEach(function (o) {
          var g = floatGeo(o.geometry); g.applyMatrix4(o.matrixWorld);
          var im = new THREE.InstancedMesh(g, o.material, few.length);
          few.forEach(function (t, i) { dummy.position.set(t[0] + 0.3, 0.6 + t[3] * 0.8, t[1] + 0.2); dummy.rotation.set(0, t[2] * 6, 0); dummy.scale.setScalar(0.8 + t[2] * 0.5); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); });
          im.frustumCulled = false; im.visible = false; self.root.add(im); self.lotusLive.push(im);
        });
      }
      self.lotusDead = parts;
    });
  };

  /* ---------------------------------------------------------------- 热点 */
  P._buildHotspots = function () {
    var self = this, layer = this.hotLayer;
    if (!layer) { layer = this.hotLayer = document.createElement('div'); layer.className = 'hotlayer'; this.parent.appendChild(layer); }
    layer.innerHTML = '';
    this.hot = (this.def.hotspots || []).map(function (h, i) {
      var at = self.sj.hotspots[i].at, el = document.createElement('button');
      el.type = 'button'; el.className = 'hs' + (h.legend ? ' hs--legend' : '') + (h.far ? ' hs--far' : '');
      el.innerHTML = '<i>' + h.glyph + '</i><span>' + h.title + '</span>';
      el.addEventListener('click', function (e) { e.stopPropagation(); if (self.opts.onHotspot) self.opts.onHotspot(h, i); });
      layer.appendChild(el);
      var y = h.far ? h.h : self.groundAt(at[0], at[1]) + h.h;
      return { def: h, el: el, pos: new THREE.Vector3(at[0], y, at[1]) };
    });
  };
  var _v = new THREE.Vector3();
  P._updateHotspots = function () {
    var w = this.renderer.domElement.clientWidth, h = this.renderer.domElement.clientHeight, cam = this.camera;
    for (var i = 0; i < this.hot.length; i++) {
      var o = this.hot[i], d = cam.position.distanceTo(o.pos);
      _v.copy(o.pos).project(cam);
      var vis = _v.z < 1 && _v.x > -1.1 && _v.x < 1.1 && _v.y > -1.1 && _v.y < 1.2 && (o.def.far || d < 520) && !this.hideHot;
      o.el.style.display = vis ? '' : 'none';
      if (vis) {
        var s = o.def.far ? 0.85 : Math.max(0.6, Math.min(1.15, 40 / d + 0.5));
        o.el.style.transform = 'translate(' + ((_v.x * 0.5 + 0.5) * w).toFixed(1) + 'px,' + ((-_v.y * 0.5 + 0.5) * h).toFixed(1) + 'px) translate(-50%,-100%) scale(' + s.toFixed(2) + ')';
        o.el.classList.toggle('is-near', d < 45);
      }
    }
  };

  /* ---------------------------------------------------------------- 天气 */
  P.setWeather = function (name, instant) {
    var self = this, w = WEATHER[name]; if (!w) return Promise.resolve();
    this.weather = name;
    return Promise.all([this._skyTex(w.sky), this._env(w.sky)]).then(function (r) {
      var skyMeta = self.skies[w.sky] || {};
      var hc = skyMeta.horizon || [200, 200, 200];
      var fogC = w.fogColor ? new THREE.Color(w.fogColor[0], w.fogColor[1], w.fogColor[2]) : new THREE.Color(hc[0] / 255, hc[1] / 255, hc[2] / 255).convertSRGBToLinear().multiplyScalar(name === 'snow' ? 1.25 : 1.05);
      // 太阳方向：取全景图里最亮处
      var u = skyMeta.sunU != null ? skyMeta.sunU : 0.6, v = skyMeta.sunV != null ? skyMeta.sunV : 0.3;
      var phi = (u - 0.5) * 2 * Math.PI, th = (0.5 - v) * Math.PI;
      var sunDir = new THREE.Vector3(Math.cos(phi) * Math.cos(th), Math.max(0.12, Math.sin(th)), Math.sin(phi) * Math.cos(th)).normalize();
      var target = { fog: w.fog, fogC: fogC, sun: w.sun, sunC: new THREE.Color(w.sunColor), hemi: w.hemi, env: w.env, snow: w.snow, falling: w.falling, exposure: w.exposure, haze: w.haze, veil: w.veil, water: new THREE.Color(w.water), sunDir: sunDir, summer: w.summer || 0, skyB: w.skyBright == null ? 1 : w.skyBright };
      var from = self.wx.params ? self._snapshot() : null;
      self.wx = { name: name, params: w, from: from, to: target, t: instant || !from ? 1 : 0, dur: 2.2 };
      // 天空贴图：B 是新的，A 是旧的
      if (instant || !self.skyU.tA.value) { self.skyU.tA.value = r[0]; self.skyU.tB.value = r[0]; self.skyU.mixT.value = 1; }
      else { self.skyU.tA.value = self.skyU.tB.value; self.skyU.tB.value = r[0]; self.skyU.mixT.value = 0; }
      if (r[1]) self.scene.environment = r[1];
      self.skyU.moon.value = name === 'night' ? 1 : 0;
      if (name !== 'night') self.skyYawTarget = 0;
      // 月夜：把圆月摆在视野里偏高一点的位置（各景可用 moonAim 指定方位）
      if (name === 'night') {
        var ma = self.moonAim;
        if (ma) {
          var md0 = new THREE.Vector3(ma[0], 0.3, ma[1]).normalize();
          self.skyU.moonDir.value.copy(md0);
          self.skyYawTarget = self._skyYawFor(Math.atan2(md0.z, md0.x));
        }
        else {
          // 没有指定方位时，把月亮放在进场视线左前方，并转动天空让全景图自带的
          // 那颗月亮正好落到这里——两颗合成一颗，既清晰又不会出现双月
          var st = self.sj.start, lk = self.sj.look;
          // 进场视线在 (x,z) 平面上的方位角，再往左偏 24°
          var az = Math.atan2(lk[1] - st[1], lk[0] - st[0]) + 0.13, el = Math.asin(0.24);
          self.skyU.moonDir.value.set(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el)).normalize();
          self.skyYawTarget = self._skyYawFor(az);
        }
      }
      self._applyWeather(instant || !from ? 1 : 0);
      if (self.opts.onWeather) self.opts.onWeather(name, w);
    });
  };
  /* 全景图里那颗最亮的月亮所在方位角（实测自 night.jpg） */
  P._skyYawFor = function (azimuth) {
    var yaw = 0.6221 - azimuth;
    while (yaw > Math.PI) yaw -= Math.PI * 2;
    while (yaw < -Math.PI) yaw += Math.PI * 2;
    return yaw;
  };
  P._snapshot = function () {
    return { fog: this.fog.density, fogC: this.fog.color.clone(), sun: this.sun.intensity, sunC: this.sun.color.clone(), hemi: this.hemi.intensity, env: this.envI || 1, snow: U.snow.value, falling: this.snowU ? this.snowU.uAmt.value : 0, exposure: this.renderer.toneMappingExposure, haze: this.skyU.haze.value, veil: this.skyU.veil.value, skyB: this.skyU.bright.value, water: this.water ? this.water.material.uniforms.waterColor.value.clone() : new THREE.Color(), sunDir: U.sunDir.value.clone(), summer: U.summer.value };
  };
  P._applyWeather = function (k) {
    var a = this.wx.from, b = this.wx.to; if (!b) return;
    var L = function (x, y) { return a ? x + (y - x) * k : y; }, s = k * k * (3 - 2 * k);
    var t = function (x, y) { return a ? x + (y - x) * s : y; };
    this.fog.density = t(a && a.fog, b.fog);
    this.fog.color.copy(a ? a.fogC.clone().lerp(b.fogC, s) : b.fogC);
    this.skyU.fogC.value.copy(this.fog.color);
    this.sun.intensity = t(a && a.sun, b.sun); this.sun.color.copy(a ? a.sunC.clone().lerp(b.sunC, s) : b.sunC);
    this.hemi.intensity = t(a && a.hemi, b.hemi);
    this.envI = t(a && a.env, b.env);
    U.snow.value = t(a && a.snow, b.snow);
    if (this.snowU) this.snowU.uAmt.value = Math.min(1, t(a && a.falling, b.falling));
    this.renderer.toneMappingExposure = t(a && a.exposure, b.exposure);
    this.skyU.haze.value = t(a && a.haze, b.haze); this.skyU.veil.value = t(a && a.veil, b.veil);
    this.skyU.bright.value = t(a && a.skyB, b.skyB);
    this.skyU.mixT.value = a ? Math.max(this.skyU.mixT.value, s) : 1;
    U.sunDir.value.copy(a ? a.sunDir.clone().lerp(b.sunDir, s).normalize() : b.sunDir);
    U.summer.value = t(a && a.summer, b.summer);
    if (this.water) { this.water.material.uniforms.waterColor.value.copy(a ? a.water.clone().lerp(b.water, s) : b.water); this.water.material.uniforms.sunDirection.value.copy(U.sunDir.value); }
    var self = this;
    this.scene.traverse(function (o) { if (o.material && o.material.isMeshStandardMaterial) o.material.envMapIntensity = self.envI; });
    if (this.renderer.shadowMap.enabled) this.sun.castShadow = this.sun.intensity > 0.8;
    this.lanternOn = this.weather === 'night';
  };

  /* ---------------------------------------------------------------- 互动 */
  P.doSpecial = function (id, arg) {
    var self = this;
    if (id === 'lotus') return this._lotus(!this.summerOn);
    if (id === 'lanterns') return this._lanterns(!this.lanternsOn);
    if (id === 'dike') return this._dike();
    if (id === 'zhangdai') return this._zhangdai();
    if (id === 'moon') return this._moon(arg);
    if (id === 'thaw') return this._thaw();
    return Promise.resolve();
  };
  P._lotus = function (on) {
    var self = this; this.summerOn = on;
    (this.lotusDead || []).forEach(function (m) { m.visible = !on; });
    (this.lotusLive || []).forEach(function (m) { m.visible = on; });
    return this.setWeather(on ? 'summer' : (this.def.weather || 'snow'));
  };
  P._lanterns = function (on) {
    var self = this; this.lanternsOn = on;
    return this.setWeather(on ? 'night' : (this.def.weather || 'clear')).then(function () {
      (self.towers || []).forEach(function (t) { t.holes.emissiveIntensity = on ? 3 : 0; t.light.intensity = on ? 2.2 : 0; });
      // 月亮升在东南方，正好落在三塔一侧
      var a = self.moonAim || [0.55, 0.6];
      self.skyU.moonDir.value.set(a[0], 0.14, a[1]).normalize();
      self.skyYawTarget = self._skyYawFor(Math.atan2(a[1], a[0]));
    });
  };
  P._moon = function (v) {
    // v: 0 黄昏 → 1 月出
    var self = this;
    if (v == null) v = this.moonV == null ? 1 : (this.moonV > 0.5 ? 0 : 1);
    this.moonV = v;
    return this.setWeather(v > 0.5 ? 'night' : 'dusk').then(function () {
      var a = self.moonAim || [0.7, 0.55];
      self.skyU.moonDir.value.set(a[0], 0.05 + v * 0.2, a[1]).normalize();
      self.skyYawTarget = self._skyYawFor(Math.atan2(a[1], a[0]));
    });
  };
  P._thaw = function () {
    var self = this;
    return this.setWeather('clear').then(function () {
      self.tween(6, function (k) { U.melt.value = k; }, function () {});
    });
  };
  P.resetMelt = function () { U.melt.value = 0; };
  P._zhangdai = function () {
    var self = this, z = this.zboat;
    return this.setWeather('white').then(function () {
      if (!z) return;
      var st = self.sj.start, from = [st[0] - 260, st[1] + 40], to = [st[0] - 12, st[1] + 6];
      z.o.visible = true; z.lamp.intensity = 3;
      self.tween(16, function (k) {
        var e = 1 - Math.pow(1 - k, 2.2);
        z.o.position.set(from[0] + (to[0] - from[0]) * e, 0.05, from[1] + (to[1] - from[1]) * e);
        z.o.rotation.y = -Math.atan2(to[1] - from[1], to[0] - from[0]) + Math.PI / 2;
      });
    });
  };
  /* 筑堤：堤先沉入水下，再从南往北一段段堆起，最后长出柳树 */
  P._dike = function () {
    var self = this;
    if (this.dikeT != null && this.dikeT < 1) return Promise.resolve();
    var trees = (this.treeInst || []), saved = trees.map(function (m) { return new Float32Array(m.instanceMatrix.array); });
    var bridges = this.bridges;
    this.dikeZU.value = this.ctrl.pos.z;
    var camFrom = this.ctrl.pos.clone(), yawFrom = this.ctrl.yaw, pitchFrom = this.ctrl.pitch;
    var axis = this._causewayAxis();
    this.ctrl.override = true;
    return new Promise(function (res) {
      // 第一段：镜头升起，堤沉下去
      self.tween(2.2, function (k) {
        self.dikeT = 1 - k; self.dikeU.value = 1 - k;
        self._setCam(camFrom.x - axis.nx * 55 * k, camFrom.y + 26 * k, camFrom.z - axis.nz * 55 * k, axis.yaw, -0.35 * k + pitchFrom * (1 - k));
        bridges.forEach(function (b) { if (b.mesh) { b.mesh.visible = k < 0.6; b.hidden = k > 0.6; } });
        trees.forEach(function (m, i) { scaleInner(m, saved[i], 1 - k); });
      }, function () {
        if (self.opts.onCaption) self.opts.onCaption('dike', 1);
        // 第二段：淤泥一段段堆起
        self.tween(5.5, function (k) { self.dikeT = k * 0.98; self.dikeU.value = k * 0.98; }, function () {
          if (self.opts.onCaption) self.opts.onCaption('dike', 2);
          // 第三段：六桥、杨柳
          self.tween(2.5, function (k) {
            self.dikeT = 0.98 + k * 0.02; self.dikeU.value = self.dikeT;
            bridges.forEach(function (b) { if (b.mesh) { b.mesh.visible = k > 0.1; b.hidden = k < 0.1; } });
            trees.forEach(function (m, i) { scaleInner(m, saved[i], k); });
          }, function () {
            self.dikeT = null; self.dikeU.value = 1;
            trees.forEach(function (m, i) { m.instanceMatrix.array.set(saved[i]); m.instanceMatrix.needsUpdate = true; });
            self.tween(2, function (k) { self._setCam(camFrom.x - axis.nx * 55 * (1 - k), camFrom.y + 26 * (1 - k), camFrom.z - axis.nz * 55 * (1 - k), axis.yaw + (yawFrom - axis.yaw) * k, -0.35 * (1 - k) + pitchFrom * k); }, function () {
              self.ctrl.override = null; self.ctrl.yaw = yawFrom; self.ctrl.pitch = pitchFrom;
              if (self.opts.onCaption) self.opts.onCaption('dike', 3); res();
            });
          });
        });
      });
    });
    function scaleInner(m, src, k) {
      var items = m.userData.items, a = m.instanceMatrix.array, mt = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
      for (var i = 0; i < items.length; i++) {
        if (!items[i][5]) continue;
        mt.fromArray(src, i * 16); mt.decompose(p, q, s); s.multiplyScalar(Math.max(0.001, k)); p.y -= (1 - k) * 3; mt.compose(p, q, s); mt.toArray(a, i * 16);
      }
      m.instanceMatrix.needsUpdate = true;
    }
  };
  P._causewayAxis = function () {
    // 苏堤大致是南北走向，略偏东北
    var nx = 0.25, nz = -0.97, l = Math.hypot(nx, nz); nx /= l; nz /= l;
    return { nx: -0.97, nz: -0.25, yaw: Math.atan2(-nx, -nz) };
  };
  P._dikeHeight = function (x, z, g) {
    var n = this.hn, s = (n - 1) / (2 * this.half);
    var i = Math.max(0, Math.min(n - 1, Math.round((x + this.half) * s))), j = Math.max(0, Math.min(n - 1, Math.round((z + this.half) * s)));
    var inner = this.inner[j * n + i]; if (inner < 0.01) return g;
    var wave = Math.min(1, Math.max(0, this.dikeT * 1.6 - ((z - this.dikeZU.value) / 1400 + 0.5) * 0.6));
    return -2.6 + (g + 2.6) * (1 - inner + inner * wave);
  };

  /* 补间工具 */
  P.tween = function (dur, fn, done) {
    var self = this, t0 = performance.now();
    var a = function (now) {
      var k = Math.min(1, (now - t0) / 1000 / dur); fn(k);
      if (k < 1) self._tweens.push(a); else if (done) done();
    };
    this._tweens = this._tweens || []; this._tweens.push(a);
  };

  /* ---------------------------------------------------------------- 第一人称 */
  P._placeCamera = function () {
    var st = this.sj.start, lk = this.sj.look;
    this.startXZ = st;
    this.ctrl.pos.set(st[0], this.groundAt(st[0], st[1]) + 1.62, st[1]);
    this.ctrl.yaw = Math.atan2(-(lk[0] - st[0]), -(lk[1] - st[1]));
    this.ctrl.pitch = 0.02; this.ctrl.walking = null;
    this._applyCam();
  };
  P._setCam = function (x, y, z, yaw, pitch) { this.camera.position.set(x, y, z); this.camera.rotation.set(pitch, yaw, 0, 'YXZ'); };
  P._applyCam = function () {
    var c = this.ctrl, bob = Math.sin(c.bob) * 0.035;
    this.camera.position.set(c.pos.x, c.pos.y + bob, c.pos.z);
    this.camera.rotation.set(c.pitch, c.yaw, 0, 'YXZ');
  };
  /* 进场：从高处俯冲落到眼睛的高度 */
  P.descend = function (dur) {
    var self = this, c = this.ctrl, end = c.pos.clone(), yaw = c.yaw, pitch = c.pitch;
    c.override = true;
    return new Promise(function (res) {
      self.tween(dur || 2.6, function (k) {
        var e = 1 - Math.pow(1 - k, 3);
        self._setCam(end.x - Math.sin(yaw) * 0 , end.y + 420 * (1 - e), end.z, yaw, pitch - (1 - e) * 1.25);
      }, function () { c.override = null; self._applyCam(); res(); });
    });
  };
  /* 离场：快速升空 */
  P.ascend = function (dur) {
    var self = this, c = this.ctrl, s = c.pos.clone(), yaw = c.yaw, pitch = c.pitch;
    c.override = true;
    return new Promise(function (res) {
      self.tween(dur || 1.1, function (k) { var e = k * k; self._setCam(s.x, s.y + 520 * e, s.z, yaw, pitch - e * 1.3); }, res);
    });
  };
  P.lookAtPoint = function (x, z, y) {
    var c = this.ctrl, self = this, yaw0 = c.yaw, p0 = c.pitch;
    var yaw1 = Math.atan2(-(x - c.pos.x), -(z - c.pos.z)), d = Math.hypot(x - c.pos.x, z - c.pos.z);
    var p1 = Math.atan2((y || c.pos.y) - c.pos.y, d) * 0.9;
    var dy = ((yaw1 - yaw0 + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    this.tween(1.1, function (k) { var e = k * k * (3 - 2 * k); c.yaw = yaw0 + dy * e; c.pitch = p0 + (p1 - p0) * e; });
  };
  P.walkTo = function (x, z) {
    if (!this.walkable(x, z)) return false;
    this.ctrl.walking = { x: x, z: z }; return true;
  };

  P._bindInput = function () {
    var self = this, el = this.parent, drag = null;
    el.addEventListener('pointerdown', function (e) {
      if (e.target.closest('.hs')) return;
      drag = { x: e.clientX, y: e.clientY, yaw: self.ctrl.yaw, pitch: self.ctrl.pitch, moved: 0, id: e.pointerId };
      try { el.setPointerCapture(e.pointerId); } catch (_) {}
    });
    el.addEventListener('pointermove', function (e) {
      if (!drag || drag.id !== e.pointerId) return;
      var dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.moved = Math.max(drag.moved, Math.abs(dx) + Math.abs(dy));
      var k = (e.pointerType === 'touch' ? 0.006 : 0.0042) * (self.camera.fov / 60);
      /* 视角跟手：往右拖就把镜头往右转，往上拖就看天（三维游戏的常见手感）。
         鼠标与触摸共用这一处，所以电脑和手机是同一套方向。 */
      self.ctrl.yaw = drag.yaw - dx * k; self.ctrl.pitch = Math.max(-1.2, Math.min(1.0, drag.pitch - dy * k));
    });
    el.addEventListener('pointerup', function (e) {
      if (!drag || drag.id !== e.pointerId) return;
      var moved = drag.moved; drag = null;
      if (moved < 6 && !self.ctrl.override) self._clickWalk(e);
    });
    el.addEventListener('pointercancel', function () { drag = null; });
    el.addEventListener('wheel', function (e) { e.preventDefault(); self.camera.fov = Math.max(28, Math.min(72, self.camera.fov + e.deltaY * 0.03)); self.camera.updateProjectionMatrix(); }, { passive: false });
    this._kd = function (e) { if (e.target.closest && e.target.closest('input,textarea')) return; self.ctrl.keys[e.key.toLowerCase()] = true; };
    this._ku = function (e) { self.ctrl.keys[e.key.toLowerCase()] = false; };
    window.addEventListener('keydown', this._kd); window.addEventListener('keyup', this._ku);
  };
  var ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  P._clickWalk = function (e) {
    if (!this.terrain) return;
    var r = this.renderer.domElement.getBoundingClientRect();
    ndc.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
    ray.setFromCamera(ndc, this.camera);
    var hits = ray.intersectObject(this.terrain, false);
    var targets = this.bridges.filter(function (b) { return b.mesh && b.mesh.visible; }).map(function (b) { return b.mesh; });
    var bh = targets.length ? ray.intersectObjects(targets, false) : [];
    var hit = bh.length && (!hits.length || bh[0].distance < hits[0].distance) ? bh[0] : hits[0];
    if (!hit || hit.distance > 260) { if (this.opts.onTip) this.opts.onTip('far'); return; }
    if (hit.point.y < 0.05 && !this.deckAt(hit.point.x, hit.point.z)) { if (this.opts.onTip) this.opts.onTip('water'); return; }
    if (!this.walkTo(hit.point.x, hit.point.z) && this.opts.onTip) this.opts.onTip('blocked');
    else this._marker(hit.point);
  };
  P._marker = function (p) {
    if (!this.ringMk) {
      this.ringMk = new THREE.Mesh(new THREE.RingGeometry(0.35, 0.5, 32), new THREE.MeshBasicMaterial({ color: 0xb23a2e, transparent: true, opacity: 0.9, depthWrite: false }));
      this.ringMk.rotation.x = -Math.PI / 2; this.ringMk.layers.set(1);
    }
    if (this.ringMk.parent !== this.scene) this.scene.add(this.ringMk);
    this.ringMk.position.set(p.x, this.groundAt(p.x, p.z) + 0.06, p.z); this.ringMk.visible = true;
  };
  P._move = function (dt) {
    var c = this.ctrl, k = c.keys, sp = (k.shift ? 5.2 : 2.6) * dt, mx = 0, mz = 0;
    if (k.w || k.arrowup) mz -= 1; if (k.s || k.arrowdown) mz += 1; if (k.a || k.arrowleft) mx -= 1; if (k.d || k.arrowright) mx += 1;
    if (k.q) c.yaw += dt * 1.4; if (k.e) c.yaw -= dt * 1.4;
    var moving = false, nx = c.pos.x, nz = c.pos.z;
    if (mx || mz) {
      c.walking = null; var l = Math.hypot(mx, mz); mx /= l; mz /= l;
      var sn = Math.sin(c.yaw), cs = Math.cos(c.yaw);
      nx = c.pos.x + (mz * sn + mx * cs) * sp; nz = c.pos.z + (mz * cs - mx * sn) * sp;
      moving = true;
    } else if (c.walking) {
      var dx = c.walking.x - c.pos.x, dz = c.walking.z - c.pos.z, d = Math.hypot(dx, dz);
      if (d < 0.25) { c.walking = null; if (this.ringMk) this.ringMk.visible = false; }
      else { var s = Math.min(d, 2.6 * dt * Math.min(1, d / 1.5 + 0.3)); nx = c.pos.x + dx / d * s; nz = c.pos.z + dz / d * s; moving = true;
        var ty = Math.atan2(-dx, -dz), dy = ((ty - c.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI; if (d > 2) c.yaw += dy * Math.min(1, dt * 1.5); }
    }
    if (moving) {
      if (this.walkable(nx, nz)) { c.pos.x = nx; c.pos.z = nz; c.bob += dt * 9; this._stepSound(true); }
      else if (this.walkable(nx, c.pos.z)) { c.pos.x = nx; } else if (this.walkable(c.pos.x, nz)) { c.pos.z = nz; }
      else { c.walking = null; if (this.ringMk) this.ringMk.visible = false; }
    } else this._stepSound(false);
    var gy = this.groundAt(c.pos.x, c.pos.z) + 1.62;
    c.pos.y += (gy - c.pos.y) * Math.min(1, dt * 10);
  };
  P._stepSound = function (on) { if (this.opts.onStep && this._stepOn !== on) { this._stepOn = on; this.opts.onStep(on); } };

  /* ---------------------------------------------------------------- 渲染循环 */
  P._loop = function () {
    if (!this.running) return;
    requestAnimationFrame(this._loop);
    var raw = this.clock.getDelta(), dt = Math.min(0.05, raw), rdt = Math.min(0.5, raw), t = this.clock.elapsedTime;
    if (!this.scene) return;
    if (this._tweens && this._tweens.length) { var now = performance.now(), list = this._tweens; this._tweens = []; list.forEach(function (f) { f(now); }); }
    if (this.wx.t < 1) { this.wx.t = Math.min(1, this.wx.t + rdt / this.wx.dur); this._applyWeather(this.wx.t); }
    if (!this.ctrl.override) { this._move(Math.min(0.12, raw)); this._applyCam(); }
    if (this.skyU && this.skyYawTarget != null) {
      var dy = this.skyYawTarget - this.skyU.skyYaw.value;
      if (Math.abs(dy) > 1e-4) this.skyU.skyYaw.value += dy * Math.min(1, dt * 2.0);
    }
    U.time.value = t;
    if (this.water) this.water.material.uniforms.time.value = t * 0.35;
    if (this.snowU) { this.snowU.uT.value = t * 2.2; this.snowU.uCam.value.copy(this.camera.position); }
    this.sky.position.copy(this.camera.position);
    // 阴影跟着人走
    var cp = this.camera.position;
    this.sun.position.set(cp.x + U.sunDir.value.x * 300, cp.y + U.sunDir.value.y * 300, cp.z + U.sunDir.value.z * 300); this.sun.target.position.set(cp.x, cp.y, cp.z);
    for (var i = 0; i < this.anims.length; i++) this.anims[i](t);
    if (this.lanternsOn && this.towers) this.towers.forEach(function (tw, i) { tw.light.intensity = 2.2 + Math.sin(t * 7 + i * 3) * 0.25 + Math.sin(t * 13 + i) * 0.15; });
    if (this.lanternGrp) {
      var lm = this.lanternMix += ((this.lanternOn ? 1 : 0) - this.lanternMix) * Math.min(1, dt * 2.2);
      this.lanternGrp.visible = lm > 0.01;
      if (this.lanternGrp.visible) {
        this.lanternBodyMat.opacity = lm;
        this.lanternGlow.material.opacity = 0.9 * lm;
        for (var li = 0; li < this.lanternLights.length; li++) {
          this.lanternLights[li].intensity = 1.15 * lm * (0.92 + Math.sin(t * 5 + li * 2.1) * 0.08 + Math.sin(t * 11 + li) * 0.05);
        }
      }
    }
    this.renderer.render(this.scene, this.camera);
    this._updateHotspots();
    if (this.opts.onFrame) this.opts.onFrame(dt);
  };

  P.dispose = function () {
    this.stop(); this._clear();
    window.removeEventListener('resize', this._onResize); window.removeEventListener('keydown', this._kd); window.removeEventListener('keyup', this._ku);
    this.renderer.dispose(); if (this.renderer.domElement.parentNode) this.renderer.domElement.parentNode.removeChild(this.renderer.domElement);
  };
  WM.Scene3D.preload = function (names) { names.forEach(function (n) { gltf(n); }); };
})();
