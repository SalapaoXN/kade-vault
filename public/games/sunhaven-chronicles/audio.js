/* SUNHAVEN CHRONICLES — chiptune SFX synth (window.SunAudio) */
(function (global) {
  'use strict';
  var ctx = null;
  var master = null;
  var bgmGain = null;
  var noiseBuffer = null;
  var muted = false;
  var last = {};

  var bgmTrack = null;
  var bgmPaused = false;
  var bgmStep = 0;
  var bgmTimer = null;

  var BGM_TRACKS = {
    town: {
      tempo: 265,
      lead: [72, 0, 76, 79, 81, 0, 79, 76, 74, 0, 77, 76, 72, 0, 71, 0],
      bass: [48, 0, 55, 0, 53, 0, 55, 0, 50, 0, 55, 0, 48, 0, 55, 0],
      leadType: 'triangle',
      bassType: 'sine',
    },
    meadow: {
      tempo: 225,
      lead: [67, 71, 74, 0, 79, 76, 74, 71, 72, 76, 79, 0, 76, 74, 72, 74],
      bass: [43, 0, 50, 0, 47, 0, 50, 0, 48, 0, 55, 0, 50, 0, 54, 0],
      leadType: 'triangle',
      bassType: 'triangle',
    },
    ruins: {
      tempo: 255,
      lead: [69, 0, 72, 76, 75, 0, 72, 69, 68, 0, 71, 74, 72, 0, 69, 0],
      bass: [45, 0, 52, 0, 45, 0, 52, 0, 44, 0, 51, 0, 45, 0, 52, 0],
      leadType: 'sine',
      bassType: 'triangle',
    },
    spire: {
      tempo: 195,
      lead: [62, 65, 69, 65, 70, 69, 65, 64, 62, 65, 69, 74, 72, 70, 69, 65],
      bass: [38, 38, 45, 38, 41, 41, 45, 41, 38, 38, 46, 38, 45, 43, 41, 40],
      leadType: 'square',
      bassType: 'triangle',
    },
    boss: {
      tempo: 168,
      lead: [64, 64, 71, 64, 72, 71, 67, 66, 64, 64, 74, 72, 71, 69, 67, 66],
      bass: [40, 40, 40, 40, 43, 43, 45, 45, 40, 40, 40, 40, 47, 45, 43, 42],
      leadType: 'square',
      bassType: 'sawtooth',
    },
  };

  function midiHz(m) {
    return 440 * Math.pow(2, (m - 69) / 12);
  }

  function ensure() {
    if (ctx) return ctx;
    var AC = global.AudioContext || global.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.32;
    master.connect(ctx.destination);
    bgmGain = ctx.createGain();
    bgmGain.gain.value = 0.085;
    bgmGain.connect(master);
    var len = Math.floor(ctx.sampleRate * 1.0);
    noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
    var d = noiseBuffer.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return ctx;
  }

  function unlock() {
    var c = ensure();
    if (c && c.state === 'suspended') c.resume();
    if (bgmTrack && !bgmPaused && bgmTimer === null) startBgmLoop();
  }

  function setMuted(m) {
    muted = !!m;
    if (master) master.gain.value = muted ? 0 : 0.32;
  }

  function bgmNote(type, midi, dur, vol) {
    if (!ctx || !bgmGain || muted || bgmPaused || !midi || ctx.state !== 'running') return;
    var t = ctx.currentTime;
    var o = ctx.createOscillator();
    var g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(midiHz(midi), t);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g);
    g.connect(bgmGain);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  function stopBgmLoop() {
    if (bgmTimer !== null) {
      global.clearInterval(bgmTimer);
      bgmTimer = null;
    }
  }

  function startBgmLoop() {
    stopBgmLoop();
    if (!bgmTrack || bgmPaused) return;
    var tr = BGM_TRACKS[bgmTrack] || BGM_TRACKS.town;
    var stepDur = tr.tempo / 1000;
    bgmTimer = global.setInterval(function () {
      if (bgmPaused || muted || !ctx || ctx.state !== 'running') return;
      var i = bgmStep % tr.lead.length;
      bgmNote(tr.leadType, tr.lead[i], stepDur * 1.15, tr.leadType === 'square' ? 0.32 : 0.55);
      bgmNote(tr.bassType, tr.bass[i], stepDur * 1.45, tr.bassType === 'sawtooth' ? 0.25 : 0.45);
      bgmStep++;
    }, tr.tempo);
  }

  function setBgm(track) {
    if (bgmTrack === track && bgmTimer !== null) return;
    bgmTrack = track && BGM_TRACKS[track] ? track : null;
    bgmStep = 0;
    startBgmLoop();
  }

  function setPaused(p) {
    bgmPaused = !!p;
    if (bgmPaused) stopBgmLoop();
    else startBgmLoop();
  }

  function tone(type, f0, f1, dur, vol, delay) {
    var c = ensure();
    if (!c || muted) return;
    var t = c.currentTime + (delay || 0);
    var o = c.createOscillator();
    var g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g);
    g.connect(master);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  function noise(dur, vol, hp, delay) {
    var c = ensure();
    if (!c || muted || !noiseBuffer) return;
    var t = c.currentTime + (delay || 0);
    var src = c.createBufferSource();
    src.buffer = noiseBuffer;
    src.loop = dur > 1.0;
    var f = c.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = hp || 800;
    var g = c.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.linearRampToValueAtTime(0.0001, t + dur);
    src.connect(f);
    f.connect(g);
    g.connect(master);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  var SFX = {
    swing: function () { noise(0.08, 0.25, 2200); tone('square', 520, 260, 0.07, 0.05); },
    shoot: function () { tone('square', 880, 440, 0.08, 0.06); },
    bolt: function () { tone('triangle', 660, 1320, 0.12, 0.08); tone('sine', 990, 500, 0.1, 0.04, 0.02); },
    cast: function () { tone('triangle', 440, 880, 0.18, 0.08); tone('square', 660, 1320, 0.14, 0.03, 0.05); },
    hit: function () { noise(0.05, 0.2, 1200); tone('square', 220, 110, 0.06, 0.05); },
    crit: function () { noise(0.07, 0.3, 900); tone('square', 990, 330, 0.1, 0.07); },
    enemyDie: function () { tone('square', 440, 80, 0.2, 0.07); noise(0.12, 0.15, 600); },
    hurt: function () { tone('sawtooth', 200, 90, 0.15, 0.08); },
    levelUp: function () { [523, 659, 784, 1047].forEach(function (f, i) { tone('square', f, f, 0.14, 0.07, i * 0.09); }); tone('triangle', 1568, 1568, 0.3, 0.05, 0.36); },
    coin: function () { tone('square', 988, 988, 0.05, 0.05); tone('square', 1319, 1319, 0.08, 0.05, 0.05); },
    forgeOk: function () { noise(0.06, 0.3, 3000); [784, 988, 1175, 1568].forEach(function (f, i) { tone('triangle', f, f, 0.12, 0.07, 0.06 + i * 0.07); }); },
    forgeFail: function () { noise(0.1, 0.3, 2500); tone('sawtooth', 300, 80, 0.4, 0.07, 0.05); },
    bossRoar: function () { tone('sawtooth', 110, 55, 0.7, 0.12); noise(0.5, 0.2, 200); },
    portal: function () { tone('sine', 300, 1200, 0.45, 0.08); tone('triangle', 600, 2400, 0.4, 0.04, 0.05); },
    click: function () { tone('square', 660, 660, 0.03, 0.04); },
    heal: function () { [659, 784, 988].forEach(function (f, i) { tone('sine', f, f, 0.16, 0.06, i * 0.06); }); },
    quest: function () { [784, 988, 1319].forEach(function (f, i) { tone('square', f, f, 0.1, 0.06, i * 0.08); }); },
    dash: function () { noise(0.12, 0.18, 1500); },
    slam: function () { noise(0.25, 0.35, 150); tone('square', 120, 40, 0.3, 0.1); },
    telegraph: function () { tone('square', 330, 330, 0.06, 0.03); },
  };

  function play(name) {
    var now = Date.now();
    if (last[name] && now - last[name] < 45) return;
    last[name] = now;
    var fn = SFX[name];
    if (fn) {
      try { fn(); } catch (_e) { /* ignore */ }
    }
  }

  global.SunAudio = { play: play, unlock: unlock, setMuted: setMuted, setBgm: setBgm, setPaused: setPaused };
})(window);
