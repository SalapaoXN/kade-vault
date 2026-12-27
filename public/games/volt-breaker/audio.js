/**
 * Volt Breaker DX — Procedural Web Audio Synthesizer
 * Zero external audio assets; auto-unlocks cleanly on iPad Safari touch.
 */
(function initVoltAudio(global) {
  'use strict';

  var ctx = null;
  var muted = false;

  // Pentatonic scale frequencies (C5 -> C7) for musical combo escalation
  var PENTATONIC = [
    523.25, 587.33, 659.25, 783.99, 880.0,
    1046.5, 1174.66, 1318.51, 1567.98, 1760.0, 2093.0,
  ];

  function ensureContext() {
    if (muted) return null;
    if (!ctx) {
      var AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(function () {});
    }
    return ctx;
  }

  function tone(freq, duration, type, gainVal, slideTo) {
    var c = ensureContext();
    if (!c) return;
    var now = c.currentTime;
    var osc = c.createOscillator();
    var gain = c.createGain();
    osc.type = type || 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainVal || 0.14, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function noiseBurst(duration, gainVal) {
    var c = ensureContext();
    if (!c) return;
    var sampleCount = Math.floor(c.sampleRate * duration);
    var buffer = c.createBuffer(1, sampleCount, c.sampleRate);
    var data = buffer.getChannelData(0);
    for (var i = 0; i < sampleCount; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / sampleCount);
    }
    var src = c.createBufferSource();
    src.buffer = buffer;

    var filter = c.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 650;

    var gain = c.createGain();
    gain.gain.setValueAtTime(gainVal || 0.16, c.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(c.destination);
    src.start();
  }

  global.VoltAudio = {
    unlock: function () {
      ensureContext();
    },
    setMuted: function (isMuted) {
      muted = Boolean(isMuted);
    },
    paddleHit: function () {
      tone(290, 0.08, 'triangle', 0.14, 420);
    },
    wallHit: function () {
      tone(190, 0.05, 'sine', 0.08, 160);
    },
    brickBreak: function (combo) {
      var idx = Math.min(PENTATONIC.length - 1, Math.max(0, (combo || 1) - 1));
      tone(PENTATONIC[idx], 0.11, 'square', 0.09, PENTATONIC[idx] * 1.12);
    },
    armorClank: function () {
      tone(340, 0.07, 'sawtooth', 0.09, 220);
      tone(680, 0.05, 'triangle', 0.06, 520);
    },
    snapParry: function () {
      tone(440, 0.16, 'sawtooth', 0.14, 1180);
      tone(660, 0.2, 'triangle', 0.12, 1320);
    },
    explosion: function () {
      tone(130, 0.22, 'sawtooth', 0.18, 42);
      noiseBurst(0.22, 0.18);
    },
    laser: function () {
      tone(980, 0.07, 'square', 0.06, 360);
    },
    lifeLost: function () {
      tone(260, 0.25, 'sawtooth', 0.15, 90);
    },
    stageClear: function () {
      var notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach(function (n, idx) {
        setTimeout(function () {
          tone(n, 0.18, 'triangle', 0.13);
        }, idx * 80);
      });
    },
    upgradePick: function () {
      tone(587.33, 0.1, 'triangle', 0.12, 880);
      setTimeout(function () {
        tone(880, 0.14, 'triangle', 0.12, 1174.66);
      }, 75);
    },
  };
})(window);
