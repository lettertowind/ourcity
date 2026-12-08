/* 水脉地图 · 声音
 * 环境声随天气交叉淡入淡出；走路时有踏雪声；开卷与穿行时可放一段古琴。
 * 浏览器要求用户点过页面才能出声，所以在「入画」之后才真正开始。
 * 音频文件与授权见 CREDITS.md。
 */
(function () {
  'use strict';
  var WM = window.WM = window.WM || {};
  var ctx = null, master = null, on = true, loops = {}, buffers = {}, current = [];
  var FILES = { lake: 'lake.mp3', wind: 'wind.mp3', birds: 'birds.mp3', summer: 'summer.mp3', night: 'night.mp3', embers: 'embers.mp3', steps: 'steps.mp3', qin: 'qin.mp3' };
  var VOL = { lake: 0.55, wind: 0.35, birds: 0.4, summer: 0.5, night: 0.5, embers: 0.35, steps: 0.5, qin: 0.42 };
  try { on = localStorage.getItem('wm-sound') !== 'off'; } catch (e) {}

  function init() {
    if (ctx) return ctx;
    var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
    ctx = new AC(); master = ctx.createGain(); master.gain.value = on ? 1 : 0; master.connect(ctx.destination);
    return ctx;
  }
  function load(name) {
    if (!buffers[name]) buffers[name] = fetch('assets/audio/' + FILES[name]).then(function (r) { if (!r.ok) throw 0; return r.arrayBuffer(); })
      .then(function (b) { return new Promise(function (res, rej) { ctx.decodeAudioData(b, res, rej); }); }).catch(function () { return null; });
    return buffers[name];
  }
  function play(name, loop) {
    if (!init()) return;
    if (loops[name]) return;
    var g = ctx.createGain(); g.gain.value = 0; g.connect(master);
    loops[name] = { g: g, src: null };
    load(name).then(function (buf) {
      if (!buf || !loops[name]) return;
      var s = ctx.createBufferSource(); s.buffer = buf; s.loop = loop !== false; s.connect(g); s.start();
      loops[name].src = s;
      g.gain.setTargetAtTime(VOL[name] || 0.5, ctx.currentTime, 0.8);
    });
  }
  function stop(name, fast) {
    var l = loops[name]; if (!l) return; delete loops[name];
    l.g.gain.setTargetAtTime(0, ctx.currentTime, fast ? 0.15 : 0.7);
    setTimeout(function () { try { l.src && l.src.stop(); } catch (e) {} l.g.disconnect(); }, fast ? 800 : 3000);
  }

  WM.sound = {
    enabled: function () { return on; },
    unlock: function () { if (init() && ctx.state === 'suspended') ctx.resume(); },
    toggle: function (v) {
      on = v == null ? !on : v; try { localStorage.setItem('wm-sound', on ? 'on' : 'off'); } catch (e) {}
      if (init()) master.gain.setTargetAtTime(on ? 1 : 0, ctx.currentTime, 0.2);
      return on;
    },
    ambience: function (names) {
      if (!init()) return;
      names = names || [];
      current.forEach(function (n) { if (names.indexOf(n) < 0) stop(n); });
      names.forEach(function (n) { play(n, true); });
      current = names.slice();
    },
    steps: function (walking) { if (!init()) return; if (walking) play('steps', true); else stop('steps', true); },
    music: function (v) { if (!WM.music || !init()) return; FILES.qin = WM.music; if (v) play('qin', true); else stop('qin'); },
    preload: function (names) { if (init()) names.forEach(load); }
  };
})();
