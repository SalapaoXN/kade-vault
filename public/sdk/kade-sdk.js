/**
 * KadeSDK v1.0 — Zero-dependency Client Bridge for KADE Web Game Cartridges
 * Works with Canvas 2D, WebGL/Three.js, Phaser, PixiJS, Godot HTML5, and Unity WebGL games.
 */
(function initKadeSDK(global) {
  'use strict';

  var CHANNEL = 'kade-sdk/v1';
  var SDK_VERSION = '1.0';

  var listeners = {
    init: [],
    pause: [],
    resume: [],
    mute: [],
    restart: [],
  };

  var initPayload = null;
  var inPortal = global.parent && global.parent !== global;

  function post(type, payload) {
    if (!inPortal) return;
    try {
      var targetOrigin = global.location.origin === 'null' ? '*' : global.location.origin;
      global.parent.postMessage(
        {
          channel: CHANNEL,
          type: type,
          payload: payload,
        },
        targetOrigin
      );
    } catch (_err) {
      // Ignore postMessage errors when launched standalone
    }
  }

  function emit(eventName, data) {
    var list = listeners[eventName] || [];
    for (var i = 0; i < list.length; i++) {
      try {
        list[i](data);
      } catch (err) {
        console.error('[KadeSDK] listener error:', err);
      }
    }
  }

  global.addEventListener('message', function (event) {
    if (inPortal && event.source !== global.parent) return;
    var msg = event.data;
    if (!msg || typeof msg !== 'object' || msg.channel !== CHANNEL) return;

    switch (msg.type) {
      case 'KADE:INIT':
        initPayload = msg.payload || {};
        emit('init', initPayload);
        break;
      case 'KADE:PAUSE':
        emit('pause');
        break;
      case 'KADE:RESUME':
        emit('resume');
        break;
      case 'KADE:SET_MUTE':
        emit('mute', Boolean(msg.payload && msg.payload.muted));
        break;
      case 'KADE:RESTART':
        emit('restart');
        break;
    }
  });

  var KadeSDK = {
    version: SDK_VERSION,
    isEmbedded: function () {
      return Boolean(inPortal);
    },
    ready: function (options) {
      var caps = options && Array.isArray(options.capabilities) ? options.capabilities : [];
      post('KADE:READY', { sdkVersion: SDK_VERSION, capabilities: caps });

      // Standalone fallback when opening a cartridge directly without the portal shell
      if (!inPortal) {
        var params = new URLSearchParams(global.location.search);
        var fallbackInit = {
          slug: 'standalone',
          muted: false,
          inputMode: 'ontouchstart' in global || navigator.maxTouchPoints > 0 ? 'touch' : 'desktop',
          highScore: 0,
          bestStage: 0,
          savedState: null,
          unlockedAchievements: [],
          roomCode: params.get('room') || null,
        };
        initPayload = fallbackInit;
        setTimeout(function () {
          emit('init', fallbackInit);
        }, 0);
      }
    },
    onInit: function (cb) {
      listeners.init.push(cb);
      if (initPayload) cb(initPayload);
    },
    onPause: function (cb) {
      listeners.pause.push(cb);
    },
    onResume: function (cb) {
      listeners.resume.push(cb);
    },
    onMuteChange: function (cb) {
      listeners.mute.push(cb);
    },
    onRestart: function (cb) {
      listeners.restart.push(cb);
    },
    submitScore: function (payload) {
      if (!payload || typeof payload.score !== 'number') return;
      post('KADE:SCORE_SUBMIT', {
        score: Math.max(0, Math.floor(payload.score)),
        stage: typeof payload.stage === 'number' ? Math.max(0, Math.floor(payload.stage)) : undefined,
        isFinal: Boolean(payload.isFinal),
      });
    },
    saveState: function (data) {
      post('KADE:SAVE_STATE', { data: data || null });
    },
    unlockAchievement: function (id) {
      if (typeof id !== 'string' || !id) return;
      post('KADE:ACHIEVEMENT', { id: id });
    },
    announceRoomCode: function (roomCode) {
      if (typeof roomCode !== 'string' || !roomCode) return;
      post('KADE:ROOM_CREATED', { roomCode: roomCode });
    },
  };

  global.KadeSDK = KadeSDK;
})(window);
