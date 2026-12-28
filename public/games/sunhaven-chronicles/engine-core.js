/* SUNHAVEN CHRONICLES — core game engine (part 1: setup, save, world building) */
(function () {
  'use strict';

  var D = window.SunData;
  var S = window.SunSprites;
  var A = window.SunAudio;
  var SDK = window.KadeSDK;
  var T = S.TILE;
  var SAVE_KEY = 'sunhaven:save';

  // ---------- DOM ----------
  function $(id) {
    return document.getElementById(id);
  }
  var canvas = $('sh-canvas');
  var ctx = canvas.getContext('2d');
  var el = {
    hud: $('sh-hud'),
    portrait: $('sh-portrait'),
    name: $('sh-name'),
    level: $('sh-level'),
    hpFill: $('sh-hp-fill'),
    hpText: $('sh-hp-text'),
    mpFill: $('sh-mp-fill'),
    mpText: $('sh-mp-text'),
    expFill: $('sh-exp-fill'),
    expText: $('sh-exp-text'),
    gold: $('sh-gold'),
    shards: $('sh-shards'),
    cp: $('sh-cp'),
    chat: $('sh-chat'),
    zoneBanner: $('sh-zone-banner'),
    zoneName: $('sh-zone-name'),
    zoneRec: $('sh-zone-rec'),
    boss: $('sh-boss'),
    bossName: $('sh-boss-name'),
    bossFill: $('sh-boss-fill'),
    charDot: $('sh-char-dot'),
    tracker: $('sh-tracker'),
    hint: $('sh-interact-hint'),
    hintText: $('sh-interact-text'),
    potionCount: $('sh-potion-count'),
    tPotionCount: $('sh-t-potion-count'),
    tInteract: $('sh-t-interact'),
    toasts: $('sh-toasts'),
    title: $('sh-title'),
    cont: $('sh-continue'),
    contMeta: $('sh-continue-meta'),
    create: $('sh-create'),
    classGrid: $('sh-class-grid'),
    nameInput: $('sh-name-input'),
    createWarn: $('sh-create-warn'),
    modalWrap: $('sh-modal-wrap'),
    modalTitle: $('sh-modal-title'),
    modalBody: $('sh-modal-body'),
    death: $('sh-death'),
    deathText: $('sh-death-text'),
  };

  // ---------- helpers ----------
  function clamp(v, a, b) {
    return v < a ? a : v > b ? b : v;
  }
  function dist(a, b) {
    var dx = a.x - b.x;
    var dy = a.y - b.y;
    return Math.sqrt(dx * dx + dy * dy);
  }
  function angTo(a, b) {
    return Math.atan2(b.y - a.y, b.x - a.x);
  }
  function angDiff(a, b) {
    var d = a - b;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return Math.abs(d);
  }
  function rand(a, b) {
    return a + Math.random() * (b - a);
  }
  function randi(a, b) {
    return Math.floor(rand(a, b + 1));
  }
  function pick(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }
  function fmt(n) {
    n = Math.floor(n);
    if (n >= 1000000) return (n / 1000000).toFixed(1) + 'M';
    if (n >= 10000) return (n / 1000).toFixed(1) + 'K';
    return String(n);
  }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function seeded(seed) {
    var s = seed >>> 0;
    return function () {
      s = (s + 0x6d2b79f5) | 0;
      var t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // ---------- global state ----------
  var G = {
    mode: 'title', // title | create | play
    save: null,
    d: null, // derived stats
    zoneId: 'town',
    map: null,
    mapCanvas: null,
    player: null,
    enemies: [],
    projectiles: [],
    hazards: [],
    effects: [],
    traps: [],
    particles: [],
    floaters: [],
    drops: [],
    npcs: [],
    wanderers: [],
    companions: [],
    boss: null,
    bossTimer: 0,
    spawnTimer: 0,
    cam: { x: 0, y: 0 },
    shake: 0,
    time: 0,
    portalPaused: false,
    modal: null,
    dead: false,
    saveTimer: 0,
    chatTimer: 4,
    hudTimer: 0,
    muted: false,
    touch: false,
    interact: null,
    lastSaveData: null,
    initPayload: null,
    pendingCreateClass: 'knight',
    banner: 0,
    ambientT: 0,
    hitstop: 0,
    shrines: [],
    vents: [],
    buffs: { atkElixir: 0, cdBoost: 0, atkShrine: 0, speedBoost: 0 },
  };

  var view = { w: 0, h: 0, dpr: 1, zoom: 3, vw: 0, vh: 0 };

  function resize() {
    view.dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    view.w = Math.floor(window.innerWidth * view.dpr);
    view.h = Math.floor(window.innerHeight * view.dpr);
    canvas.width = view.w;
    canvas.height = view.h;
    view.zoom = clamp(Math.round(Math.min(view.w, view.h) / 250), 2, 8);
    view.vw = view.w / view.zoom;
    view.vh = view.h / view.zoom;
    ctx.imageSmoothingEnabled = false;
  }
  window.addEventListener('resize', resize);
  resize();

  // ---------- save / load ----------
  function validSave(s) {
    return s && typeof s === 'object' && s.version === D.SAVE_VERSION && typeof s.name === 'string' && D.CLASSES[s.classId] && s.level >= 1;
  }
  function normalizeSave(s) {
    var base = D.newSave(s.name, s.classId);
    for (var k in base) if (s[k] === undefined) s[k] = base[k];
    Object.keys(D.CLASSES).forEach(function (c) {
      if (!s.skillRanks[c]) s.skillRanks[c] = base.skillRanks[c] || {};
      D.CLASSES[c].skills.forEach(function (sk) {
        if (typeof s.skillRanks[c][sk] !== 'number') s.skillRanks[c][sk] = 0;
      });
    });
    var first = D.CLASSES[s.classId].skills[0];
    if (!s.skillRanks[s.classId][first]) s.skillRanks[s.classId][first] = 1;
    if (!Array.isArray(s.hired)) s.hired = [];
    if (!Array.isArray(s.relics)) s.relics = [];
    if (s.activeRelic === undefined) s.activeRelic = null;
    if (!s.equipment || typeof s.equipment !== 'object') {
      s.equipment = { weapon: D.makeStarterWeapon(s.classId, s.forge || 0), armor: null, ring: null };
    }
    if (!s.equipment.weapon) {
      s.equipment.weapon = D.makeStarterWeapon(s.classId, s.forge || 0);
    }
    if (s.equipment.armor === undefined) s.equipment.armor = null;
    if (s.equipment.ring === undefined) s.equipment.ring = null;
    s.equipment.weapon.forge = Math.max(0, Math.min(D.FORGE_MAX, s.equipment.weapon.forge || 0));
    s.forge = s.equipment.weapon.forge;
    if (!Array.isArray(s.inventory)) s.inventory = [];
    if (s.inventory.length > D.INV_MAX) s.inventory.length = D.INV_MAX;
    if (!s.zoneQuests || typeof s.zoneQuests !== 'object') s.zoneQuests = {};
    D.ZONE_ORDER.forEach(function (zid) {
      var zq = s.zoneQuests[zid];
      if (!zq || typeof zq !== 'object') {
        s.zoneQuests[zid] = { idx: 0, active: null };
      } else {
        if (typeof zq.idx !== 'number' || zq.idx < 0) zq.idx = 0;
        if (!zq.active || typeof zq.active !== 'object' || !zq.active.id || !Array.isArray(zq.active.counts)) {
          zq.active = null;
        }
      }
    });
    return s;
  }
  function addItem(item) {
    if (!G.save || !item) return false;
    var inv = G.save.inventory;
    if (item.kind === 'consumable' || item.kind === 'material') {
      for (var i = 0; i < inv.length; i++) {
        if (inv[i].kind === item.kind && inv[i].id === item.id) {
          inv[i].qty = Math.min(99, (inv[i].qty || 1) + (item.qty || 1));
          return true;
        }
      }
    }
    if (inv.length >= D.INV_MAX) return false;
    inv.push(item);
    return true;
  }
  function readLocal() {
    try {
      var raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      var s = JSON.parse(raw);
      return validSave(s) ? s : null;
    } catch (_e) {
      return null;
    }
  }
  function loadBestSave() {
    var portal = G.initPayload && validSave(G.initPayload.savedState) ? G.initPayload.savedState : null;
    var local = readLocal();
    var best = portal;
    if (local && (!best || (local.savedAt || 0) > (best.savedAt || 0))) best = local;
    return best ? normalizeSave(JSON.parse(JSON.stringify(best))) : null;
  }
  function persist() {
    if (!G.save || G.mode !== 'play') return;
    G.save.savedAt = Date.now();
    var data = JSON.parse(JSON.stringify(G.save));
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    } catch (_e) {
      /* storage full or blocked */
    }
    if (SDK) SDK.saveState(data);
    G.saveTimer = 0;
  }
  function submitScore(isFinal) {
    if (!SDK || !G.save) return;
    SDK.submitScore({ score: G.d.power, stage: G.save.level, isFinal: !!isFinal });
  }
  function unlockAch(id) {
    if (!G.save) return;
    G.save.achievements = G.save.achievements || [];
    if (G.save.achievements.indexOf(id) >= 0) return;
    G.save.achievements.push(id);
    if (SDK) SDK.unlockAchievement(id);
    var a = D.ACHIEVEMENTS.filter(function (x) {
      return x.id === id;
    })[0];
    if (a) toast('ACHIEVEMENT: ' + a.title, a.description, 'quest');
  }

  // derived points (computed, not stored — per class for skills)
  function statPointsAvail() {
    var s = G.save;
    return (s.level - 1) * 3 - (s.stats.str + s.stats.agi + s.stats.int + s.stats.vit);
  }
  function skillPointsAvail() {
    var s = G.save;
    var ranks = s.skillRanks[s.classId];
    var spent = 0;
    for (var k in ranks) spent += ranks[k];
    return s.level - 1 - (spent - 1);
  }
  function hasUpgradeableSkill() {
    var s = G.save;
    if (!s || skillPointsAvail() <= 0) return false;
    var skills = D.CLASSES[s.classId].skills;
    for (var i = 0; i < skills.length; i++) {
      var id = skills[i];
      if (s.level >= D.SKILLS[id].unlock && (s.skillRanks[s.classId][id] || 0) < D.MAX_SKILL_RANK) {
        return true;
      }
    }
    return false;
  }
  function refreshDerived() {
    G.d = D.derive(G.save, G.buffs);
    if (G.player) {
      G.player.hp = Math.min(G.player.hp, G.d.maxHp);
      G.player.mp = Math.min(G.player.mp, G.d.maxMp);
    }
  }

  // ---------- map building ----------
  function newMap(w, h, theme) {
    var m = {
      w: w,
      h: h,
      theme: theme,
      tiles: new Uint8Array(w * h),
      solid: new Uint8Array(w * h),
      pblock: new Uint8Array(w * h),
      decor: [],
      buildings: [],
      pads: [],
      circles: [],
      bridges: [],
      speedPads: [],
      vents: [],
      shrines: [],
      breakables: [],
      eliteSpawns: [],
      sanctumStairs: [],
      torches: [],
    };
    return m;
  }
  function setTile(m, x, y, id) {
    if (x < 0 || y < 0 || x >= m.w || y >= m.h) return;
    m.tiles[y * m.w + x] = id;
  }
  function getTile(m, x, y) {
    if (x < 0 || y < 0 || x >= m.w || y >= m.h) return 4;
    return m.tiles[y * m.w + x];
  }
  var SOLID_DECOR = { tree: 1, pine: 1, rock: 1, pillar: 1, brokenPillar: 1, crystal: 1, lavaRock: 1, crate: 1, barrel: 1, anvil: 1, board: 1, lamp: 1, fence: 1, sign: 1 };
  function addDecor(m, type, x, y) {
    m.decor.push({ type: type, x: x, y: y });
  }
  function finalizeMap(m) {
    var i;
    for (i = 0; i < m.w * m.h; i++) {
      var t = m.tiles[i];
      m.solid[i] = t === 2 || t === 4 ? 1 : 0;
      m.pblock[i] = t === 4 ? 1 : 0;
    }
    m.decor.forEach(function (d) {
      if (SOLID_DECOR[d.type]) {
        m.solid[d.y * m.w + d.x] = 1;
        m.pblock[d.y * m.w + d.x] = 1;
      }
    });
    m.buildings.forEach(function (b) {
      for (var y = b.y; y < b.y + b.h; y++)
        for (var x = b.x; x < b.x + b.w; x++) {
          m.solid[y * m.w + x] = 1;
          m.pblock[y * m.w + x] = 1;
        }
    });
  }

  function buildTown() {
    var m = newMap(44, 32, 'town');
    var x, y;
    // plaza
    for (y = 10; y <= 23; y++) for (x = 12; x <= 31; x++) setTile(m, x, y, 3);
    // roads
    for (x = 31; x <= 42; x++) for (y = 15; y <= 17; y++) setTile(m, x, y, 1);
    for (y = 7; y <= 10; y++) for (x = 20; x <= 23; x++) setTile(m, x, y, 1);
    for (x = 8; x <= 12; x++) for (y = 13; y <= 15; y++) setTile(m, x, y, 1);
    for (x = 8; x <= 12; x++) for (y = 20; y <= 22; y++) setTile(m, x, y, 1);
    for (y = 10; y <= 12; y++) for (x = 34; x <= 36; x++) setTile(m, x, y, 1);
    for (y = 23; y <= 27; y++) for (x = 20; x <= 23; x++) setTile(m, x, y, 1);
    // pond south-east
    for (y = 24; y <= 28; y++)
      for (x = 31; x <= 38; x++) {
        var dx = (x - 34.5) / 4;
        var dy = (y - 26) / 2.6;
        if (dx * dx + dy * dy < 1) setTile(m, x, y, 2);
      }
    // borders: tree line
    for (x = 0; x < m.w; x++) {
      addDecor(m, x % 3 ? 'tree' : 'pine', x, 0);
      addDecor(m, x % 2 ? 'tree' : 'pine', x, m.h - 1);
    }
    for (y = 1; y < m.h - 1; y++) {
      addDecor(m, y % 2 ? 'tree' : 'pine', 0, y);
      if (y < 14 || y > 18) addDecor(m, y % 3 ? 'tree' : 'pine', m.h ? m.w - 1 : 0, y);
    }
    // east gate edge (wall behind portal)
    for (y = 14; y <= 18; y++) setTile(m, m.w - 1, y, 4);

    m.buildings.push({ x: 18, y: 1, w: 8, h: 6, kind: 'guild', label: 'GUILD HALL', roof: '#3A7BD5', roofLo: '#245294', roofHi: '#6FA3F2', wall: '#F4EBD3', plate: '#F5C542', chimney: { ox: 22, oy: -2 } });
    m.buildings.push({ x: 2, y: 8, w: 6, h: 5, kind: 'forge', label: 'FORGE', roof: '#E6482E', roofLo: '#A32B19', roofHi: '#FF7D66', wall: '#E8D2B0', plate: '#F5C542', chimney: { ox: 72, oy: -2 } });
    m.buildings.push({ x: 2, y: 17, w: 6, h: 5, kind: 'tavern', label: 'TAVERN', roof: '#3FA34D', roofLo: '#246E30', roofHi: '#74D17F', wall: '#F1E3C4', plate: '#FFF6E0', chimney: { ox: 18, oy: -2 } });
    m.buildings.push({ x: 32, y: 4, w: 6, h: 5, kind: 'quests', label: 'QUESTS', roof: '#B35CE0', roofLo: '#77329C', roofHi: '#D896FF', wall: '#F4EBD3', plate: '#FFF6E0', chimney: { ox: 74, oy: -2 } });

    // decor
    [[12, 10], [31, 10], [12, 23], [31, 23], [17, 16], [26, 16]].forEach(function (p) {
      addDecor(m, 'lamp', p[0], p[1]);
    });
    // flowerbeds flanking plaza corners & building fronts (non-solid)
    [[13, 9], [16, 9], [27, 9], [30, 9], [15, 24], [18, 24], [25, 24], [28, 24]].forEach(function (p) {
      if (getTile(m, p[0], p[1]) === 0) addDecor(m, 'flowerbed', p[0], p[1]);
    });
    addDecor(m, 'anvil', 9, 11);
    addDecor(m, 'crate', 9, 9);
    addDecor(m, 'barrel', 8, 16);
    addDecor(m, 'barrel', 9, 23);
    addDecor(m, 'board', 38, 10);
    addDecor(m, 'sign', 30, 14);
    addDecor(m, 'crate', 39, 7);
    var r = seeded(42);
    for (var i = 0; i < 70; i++) {
      x = 1 + Math.floor(r() * (m.w - 2));
      y = 1 + Math.floor(r() * (m.h - 2));
      if (getTile(m, x, y) === 0 && !m.buildings.some(function (b) {
        return x >= b.x - 1 && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
      })) addDecor(m, r() < 0.55 ? 'flower' : 'grass', x, y);
    }
    // a few trees near edges for framing
    [[3, 26], [6, 28], [12, 28], [16, 27], [27, 27], [40, 25], [41, 21], [40, 3], [28, 3], [14, 4], [11, 2], [29, 8]].forEach(function (p) {
      if (getTile(m, p[0], p[1]) === 0) addDecor(m, 'tree', p[0], p[1]);
    });

    m.fountain = { x: 22 * T, y: 16.5 * T };
    m.circles.push({ x: m.fountain.x, y: m.fountain.y, r: 24 });
    m.pads.push({ x: 40.5 * T, y: 16.5 * T, kind: 'travel' });
    m.spawn = { x: 22 * T, y: 21 * T };
    m.portalSpawn = { x: 37.5 * T, y: 16.5 * T };
    finalizeMap(m);
    return m;
  }

  var FIELD_DECOR = {
    meadow: { solid: ['tree', 'tree', 'pine', 'rock'], soft: ['flower', 'grass', 'grass', 'bush'] },
    ruins: { solid: ['pillar', 'brokenPillar', 'tree', 'crystal', 'rock'], soft: ['grass', 'bones', 'bush'] },
    spire: { solid: ['lavaRock', 'rock', 'crystal', 'lavaRock'], soft: ['bones', 'grass'] },
  };

  function buildField(zoneId) {
    var z = D.ZONES[zoneId];
    var m = newMap(z.w, z.h, z.theme);
    var r = seeded(zoneId.length * 7919 + zoneId.charCodeAt(0) * 31);
    var x, y, i;
    m.branchEnds = [];

    function fillRect(x0, y0, x1, y1, id) {
      for (var yy = Math.max(2, y0); yy <= Math.min(m.h - 3, y1); yy++) {
        for (var xx = Math.max(2, x0); xx <= Math.min(m.w - 3, x1); xx++) {
          setTile(m, xx, yy, id);
        }
      }
    }
    function carvePath(x0, y0, x1, y1, halfW, id) {
      var steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1) * 2;
      for (var s = 0; s <= steps; s++) {
        var cx0 = Math.round(x0 + ((x1 - x0) * s) / steps);
        var cy0 = Math.round(y0 + ((y1 - y0) * s) / steps);
        fillRect(cx0 - halfW, cy0 - halfW, cx0 + halfW, cy0 + halfW, id || 1);
      }
    }
    function addBridge(x0, y0, x1, y1, orient, style) {
      fillRect(x0, y0, x1, y1, 1);
      m.bridges.push({ x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1, orient: orient, style: style });
    }
    function carveEllipse(ecx, ecy, rx, ry, id) {
      for (var yy = Math.max(2, Math.floor(ecy - ry)); yy <= Math.min(m.h - 3, Math.ceil(ecy + ry)); yy++) {
        for (var xx = Math.max(2, Math.floor(ecx - rx)); xx <= Math.min(m.w - 3, Math.ceil(ecx + rx)); xx++) {
          var dx = (xx - ecx) / rx;
          var dy = (yy - ecy) / ry;
          if (dx * dx + dy * dy <= 1) setTile(m, xx, yy, id);
        }
      }
    }

    // Outer border walls (2 tiles thick)
    for (y = 0; y < m.h; y++) {
      for (x = 0; x < m.w; x++) {
        if (x < 2 || y < 2 || x >= m.w - 2 || y >= m.h - 2) setTile(m, x, y, 4);
      }
    }

    var used = {};
    function markKeepClear(cx0, cy0, rx, ry) {
      for (var yy = cy0 - ry; yy <= cy0 + ry; yy++) {
        for (var xx = cx0 - rx; xx <= cx0 + rx; xx++) used[xx + ',' + yy] = 1;
      }
    }
    function placeSolidDecor(type, dx, dy) {
      if (dx < 2 || dy < 2 || dx >= m.w - 2 || dy >= m.h - 2) return;
      if (used[dx + ',' + dy]) return;
      used[dx + ',' + dy] = 1;
      addDecor(m, type, dx, dy);
    }

    var spawnTx = 32, spawnTy = 42;
    var arenaTx = 32, arenaTy = 8, arenaRx = 9, arenaRy = 5;
    var breakKind = 'crate';

    if (zoneId === 'meadow') {
      // ===== Zone 1: South -> North River Valley =====
      spawnTx = 32; spawnTy = 42;
      arenaTx = 32; arenaTy = 8; arenaRx = 9; arenaRy = 5;
      breakKind = 'crate';

      // Safe entry camp (South-Center)
      fillRect(29, 40, 35, 44, 3);
      markKeepClear(32, 42, 5, 4);
      m.pads.push({ x: 32 * T + 8, y: 44 * T + 4, kind: 'return' });

      // Elevated Boss Sanctum (North-Center)
      carveEllipse(arenaTx, arenaTy, arenaRx, arenaRy, 6);
      fillRect(30, 13, 34, 15, 3);
      m.sanctumStairs.push({ x: 30, y: 13, w: 5, h: 2, dir: 'v' });
      [[29, 13], [35, 13], [25, 8], [39, 8]].forEach(function (tp) {
        m.torches.push({ x: tp[0] * T + 8, y: tp[1] * T + 8 });
      });
      markKeepClear(arenaTx, arenaTy, arenaRx + 2, arenaRy + 2);

      // Winding horizontal river across middle (ty 24..27)
      for (x = 2; x < m.w - 2; x++) {
        var rMid = 25 + Math.round(Math.sin(x * 0.14) * 1.4);
        for (y = rMid - 1; y <= rMid + 2; y++) setTile(m, x, y, 2);
      }

      // 2 wooden bridges (4 tiles wide each)
      addBridge(15, 22, 18, 29, 'v', 'wood');
      addBridge(45, 22, 48, 29, 'v', 'wood');
      markKeepClear(16, 25, 4, 5);
      markKeepClear(46, 25, 4, 5);

      // Valley roads connecting entry -> both bridges -> sanctum
      carvePath(32, 40, 16, 30, 2, 1);
      carvePath(32, 40, 46, 30, 2, 1);
      carvePath(16, 22, 32, 15, 2, 1);
      carvePath(46, 22, 32, 15, 2, 1);

      // West Wing (Riverbend): Spring Shrine
      fillRect(6, 15, 12, 20, 3);
      carvePath(12, 18, 17, 21, 1, 1);
      markKeepClear(9, 18, 4, 4);
      m.shrines.push({ kind: 'spring', name: 'Spring Shrine', x: 9 * T + 8, y: 18 * T + 8, cd: 0 });

      // East Wing (Timber Grove): Enclosed forest cove + Chest + Elite guard
      fillRect(51, 31, 59, 39, 1);
      carvePath(46, 35, 52, 35, 1, 1);
      for (x = 50; x <= 60; x++) {
        placeSolidDecor('pine', x, 30);
        placeSolidDecor('tree', x, 40);
      }
      for (y = 31; y <= 39; y++) {
        placeSolidDecor('tree', 60, y);
        if (y < 33 || y > 37) placeSolidDecor('pine', 50, y);
      }
      markKeepClear(55, 35, 4, 4);
      m.branchEnds.push({ x: 57 * T + 8, y: 35 * T + 8, kind: 'chest' });
      m.eliteSpawns.push({ x: 53 * T + 8, y: 35 * T + 8 });

      // Extra aether node in SW grove
      fillRect(7, 32, 11, 36, 1);
      carvePath(11, 34, 17, 34, 1, 1);
      markKeepClear(9, 34, 3, 3);
      m.branchEnds.push({ x: 9 * T + 8, y: 34 * T + 8, kind: 'aether' });

    } else if (zoneId === 'ruins') {
      // ===== Zone 2: West -> East Pillared Halls =====
      spawnTx = 6; spawnTy = 24;
      arenaTx = 55; arenaTy = 24; arenaRx = 6; arenaRy = 8;
      breakKind = 'urn';

      // Safe entry camp (West Gate)
      fillRect(4, 21, 9, 27, 3);
      markKeepClear(6, 24, 4, 5);
      m.pads.push({ x: 4 * T + 8, y: 24 * T + 8, kind: 'return' });

      // Elevated Boss Sanctum (East Dais)
      carveEllipse(arenaTx, arenaTy, arenaRx, arenaRy, 6);
      fillRect(47, 22, 49, 26, 3);
      m.sanctumStairs.push({ x: 47, y: 22, w: 2, h: 5, dir: 'h' });
      [[47, 21], [47, 27], [55, 15], [55, 33]].forEach(function (tp) {
        m.torches.push({ x: tp[0] * T + 8, y: tp[1] * T + 8 });
      });
      markKeepClear(arenaTx, arenaTy, arenaRx + 2, arenaRy + 2);

      // Horizontal ruined dividing walls forming upper, middle, lower corridors
      fillRect(12, 18, 46, 19, 4);
      fillRect(12, 29, 46, 30, 4);
      // Wide cross-passages (4 tiles wide) through walls
      [18, 32, 43].forEach(function (gx) {
        fillRect(gx, 18, gx + 3, 19, 3);
        fillRect(gx, 29, gx + 3, 30, 3);
      });

      // Flagstone halls for upper, middle, lower corridors
      fillRect(10, 12, 47, 16, 1);
      fillRect(10, 22, 47, 26, 3);
      fillRect(10, 32, 47, 36, 1);
      // Connect west gate to all 3 corridors
      fillRect(9, 12, 12, 36, 1);
      // Connect east end of all 3 corridors to boss sanctum
      fillRect(44, 12, 47, 36, 1);

      // North Wing (Collapsed Hall): Aether Obelisk shrine
      fillRect(26, 3, 40, 10, 4);
      fillRect(28, 4, 38, 9, 3);
      fillRect(31, 9, 35, 12, 3); // 5-tile wide doorway
      markKeepClear(33, 7, 5, 4);
      m.shrines.push({ kind: 'obelisk', name: 'Aether Obelisk', x: 33 * T + 8, y: 6 * T + 8, cd: 0 });

      // South Wing (Sunken Vault): Guaranteed Chest + Elite guard
      fillRect(26, 38, 40, 45, 4);
      fillRect(28, 39, 38, 44, 3);
      fillRect(31, 36, 35, 39, 3); // 5-tile wide doorway
      markKeepClear(33, 41, 5, 4);
      m.branchEnds.push({ x: 36 * T + 8, y: 42 * T + 4, kind: 'chest' });
      m.eliteSpawns.push({ x: 31 * T + 8, y: 42 * T + 4 });

      // Extra aether node in NW alcove
      fillRect(13, 5, 19, 9, 3);
      fillRect(15, 9, 17, 12, 1);
      markKeepClear(16, 7, 3, 3);
      m.branchEnds.push({ x: 16 * T + 8, y: 7 * T + 8, kind: 'aether' });

      // Solid projectile-blocking stone pillars along corridors (leaving >= 3 tiles clearance)
      [[15, 24], [24, 24], [38, 24], [24, 14], [39, 14], [24, 34], [39, 34]].forEach(function (pl) {
        placeSolidDecor('pillar', pl[0], pl[1]);
      });

      // 4 glowing Rune Speed Pads
      [[16, 22], [28, 14], [28, 34], [41, 24]].forEach(function (sp) {
        m.speedPads.push({ x: sp[0] * T + 8, y: sp[1] * T + 8, r: 13 });
        markKeepClear(sp[0], sp[1], 1, 1);
      });

    } else {
      // ===== Zone 3 (spire): SW -> NE Volcanic Switchback =====
      spawnTx = 8; spawnTy = 41;
      arenaTx = 53; arenaTy = 9; arenaRx = 8; arenaRy = 6;
      breakKind = 'crystal';

      // Diagonal lava channels perpendicular to SW->NE ascent (x - y = -12 and x - y = +18)
      for (y = 2; y < m.h - 2; y++) {
        for (x = 2; x < m.w - 2; x++) {
          var diag = x - y;
          if (Math.abs(diag - -12) <= 2 || Math.abs(diag - 18) <= 2) {
            setTile(m, x, y, 2);
          }
        }
      }

      // Safe entry camp (Southwest Foothills)
      fillRect(5, 38, 12, 44, 3);
      markKeepClear(8, 41, 5, 4);
      m.pads.push({ x: 6 * T + 8, y: 42 * T + 8, kind: 'return' });

      // Elevated Boss Sanctum (Northeast Caldera)
      carveEllipse(arenaTx, arenaTy, arenaRx, arenaRy, 6);
      fillRect(44, 12, 47, 15, 3);
      m.sanctumStairs.push({ x: 44, y: 12, w: 4, h: 3, dir: 'v' });
      [[44, 11], [48, 16], [53, 3], [60, 9]].forEach(function (tp) {
        m.torches.push({ x: tp[0] * T + 8, y: tp[1] * T + 8 });
      });
      markKeepClear(arenaTx, arenaTy, arenaRx + 2, arenaRy + 2);

      // Northwest Ridge: Ember Brazier shrine
      fillRect(6, 6, 14, 13, 3);
      markKeepClear(10, 10, 5, 4);
      m.shrines.push({ kind: 'brazier', name: 'Ember Brazier', x: 10 * T + 8, y: 9 * T + 8, cd: 0 });

      // Southeast Pit: Basalt island surrounded by lava moat + Chest + Elite guard
      fillRect(48, 34, 60, 45, 2);
      fillRect(50, 36, 58, 43, 3);
      addBridge(46, 38, 51, 41, 'h', 'basalt');
      markKeepClear(54, 40, 5, 4);
      m.branchEnds.push({ x: 56 * T + 8, y: 40 * T + 8, kind: 'chest' });
      m.eliteSpawns.push({ x: 52 * T + 8, y: 39 * T + 8 });

      // 4 Basalt Bridges (4–5 tiles wide) crossing the two diagonal lava channels
      addBridge(11, 24, 19, 28, 'h', 'basalt');
      addBridge(24, 37, 32, 41, 'h', 'basalt');
      addBridge(32, 15, 40, 19, 'h', 'basalt');
      addBridge(43, 26, 51, 30, 'h', 'basalt');
      markKeepClear(15, 26, 4, 3);
      markKeepClear(28, 39, 4, 3);
      markKeepClear(36, 17, 4, 3);
      markKeepClear(47, 28, 4, 3);

      // S-curve / split volcanic switchback roads
      carvePath(10, 39, 15, 28, 2, 1);
      carvePath(11, 40, 26, 39, 2, 1);
      carvePath(15, 24, 10, 13, 2, 1);
      carvePath(19, 26, 34, 17, 2, 1);
      carvePath(31, 39, 45, 39, 2, 1);
      carvePath(32, 37, 44, 28, 2, 1);
      carvePath(39, 17, 46, 14, 2, 1);
      carvePath(49, 27, 47, 15, 2, 1);

      // Extra aether node on central volcanic ridge
      markKeepClear(28, 27, 3, 3);
      m.branchEnds.push({ x: 28 * T + 8, y: 27 * T + 8, kind: 'aether' });

      // 5 periodic Magma Vents along switchback paths
      [[22, 34], [24, 21], [35, 29], [42, 19], [38, 38]].forEach(function (vp) {
        if (getTile(m, vp[0], vp[1]) === 2) setTile(m, vp[0], vp[1], 1);
        m.vents.push({ x: vp[0] * T + 8, y: vp[1] * T + 8, r: 24 });
        markKeepClear(vp[0], vp[1], 1, 1);
      });
    }

    // Scatter ambient decor (preserving roads, plazas, water/lava, bridges & key areas)
    var set = FIELD_DECOR[z.theme];
    for (i = 0; i < 340; i++) {
      x = 2 + Math.floor(r() * (m.w - 4));
      y = 2 + Math.floor(r() * (m.h - 4));
      if (getTile(m, x, y) !== 0 || used[x + ',' + y]) continue;
      if (Math.abs(x - spawnTx) < 6 && Math.abs(y - spawnTy) < 6) continue;
      var nearPath = false;
      for (var k = -1; k <= 1 && !nearPath; k++) {
        for (var j = -1; j <= 1; j++) {
          var nt = getTile(m, x + j, y + k);
          if (nt === 1 || nt === 3 || nt === 6) nearPath = true;
        }
      }
      var isSolid = r() < 0.36 && !nearPath;
      used[x + ',' + y] = 1;
      addDecor(m, isSolid ? set.solid[Math.floor(r() * set.solid.length)] : set.soft[Math.floor(r() * set.soft.length)], x, y);
    }

    // Scatter 14 destructible breakables along walkable paths/edges
    var bTries = 0;
    while (m.breakables.length < 14 && bTries < 400) {
      bTries++;
      x = 4 + Math.floor(r() * (m.w - 8));
      y = 4 + Math.floor(r() * (m.h - 8));
      var bt = getTile(m, x, y);
      if ((bt !== 1 && bt !== 0) || used[x + ',' + y]) continue;
      if (Math.hypot(x - spawnTx, y - spawnTy) < 7) continue;
      if (Math.hypot(x - arenaTx, y - arenaTy) < arenaRx + 3) continue;
      var bx = x * T + 8, by = y * T + 8;
      var tooClose = m.breakables.some(function (b) { return Math.hypot(b.x - bx, b.y - by) < 56; });
      if (tooClose) continue;
      used[x + ',' + y] = 1;
      m.breakables.push({ kind: breakKind, x: bx, y: by });
    }

    m.arena = { x: arenaTx * T + 8, y: arenaTy * T + 8 };
    m.altar = { x: m.arena.x, y: m.arena.y };
    m.spawn = { x: spawnTx * T + 8, y: spawnTy * T + 8 };
    finalizeMap(m);
    return m;
  }

  // ---------- collision ----------
  function solidAt(px, py) {
    var m = G.map;
    var tx = Math.floor(px / T);
    var ty = Math.floor(py / T);
    if (tx < 0 || ty < 0 || tx >= m.w || ty >= m.h) return true;
    return m.solid[ty * m.w + tx] === 1;
  }
  function blocked(x, y, r) {
    var rr = r * 0.85;
    if (solidAt(x - rr, y - rr) || solidAt(x + rr, y - rr) || solidAt(x - rr, y + rr) || solidAt(x + rr, y + rr)) return true;
    var c = G.map.circles;
    for (var i = 0; i < c.length; i++) {
      var dx = x - c[i].x;
      var dy = y - c[i].y;
      if (dx * dx + dy * dy < (c[i].r + r) * (c[i].r + r)) return true;
    }
    return false;
  }
  function moveEntity(e, dx, dy) {
    var nudge = e === G.player || e.kind === 'comp';
    var off, s;
    if (dx) {
      if (!blocked(e.x + dx, e.y, e.r)) e.x += dx;
      else {
        e.hitWall = true;
        if (nudge) {
          for (off = 1; off <= 4; off++) {
            if ((!dy || dy > 0) && !blocked(e.x + dx, e.y + off, e.r)) {
              s = Math.min(Math.abs(dx), off);
              if (!blocked(e.x, e.y + s, e.r)) e.y += s;
              break;
            }
            if ((!dy || dy < 0) && !blocked(e.x + dx, e.y - off, e.r)) {
              s = Math.min(Math.abs(dx), off);
              if (!blocked(e.x, e.y - s, e.r)) e.y -= s;
              break;
            }
          }
        }
      }
    }
    if (dy) {
      if (!blocked(e.x, e.y + dy, e.r)) e.y += dy;
      else {
        e.hitWall = true;
        if (nudge) {
          for (off = 1; off <= 4; off++) {
            if ((!dx || dx > 0) && !blocked(e.x + off, e.y + dy, e.r)) {
              s = Math.min(Math.abs(dy), off);
              if (!blocked(e.x + s, e.y, e.r)) e.x += s;
              break;
            }
            if ((!dx || dx < 0) && !blocked(e.x - off, e.y + dy, e.r)) {
              s = Math.min(Math.abs(dy), off);
              if (!blocked(e.x - s, e.y, e.r)) e.x -= s;
              break;
            }
          }
        }
      }
    }
  }
  function projBlocked(px, py) {
    var m = G.map;
    var tx = Math.floor(px / T);
    var ty = Math.floor(py / T);
    if (tx < 0 || ty < 0 || tx >= m.w || ty >= m.h) return true;
    return m.pblock[ty * m.w + tx] === 1;
  }
  function randomOpenPoint(minDistFromPlayer, avoidArena) {
    var m = G.map;
    for (var tries = 0; tries < 200; tries++) {
      var x = (3 + Math.random() * (m.w - 6)) * T;
      var y = (3 + Math.random() * (m.h - 6)) * T;
      if (blocked(x, y, 7)) continue;
      if (G.player && Math.hypot(x - G.player.x, y - G.player.y) < minDistFromPlayer) continue;
      if (avoidArena && m.arena && Math.hypot(x - m.arena.x, y - m.arena.y) < 150) continue;
      if (m.spawn && Math.hypot(x - m.spawn.x, y - m.spawn.y) < 110) continue;
      return { x: x, y: y };
    }
    return null;
  }

  // expose for later parts
  window.__SH = {
    D: D, S: S, A: A, SDK: SDK, T: T, G: G, view: view, el: el, canvas: canvas, ctx: ctx,
    clamp: clamp, dist: dist, angTo: angTo, angDiff: angDiff, rand: rand, randi: randi, pick: pick, fmt: fmt, esc: esc,
    persist: persist, submitScore: submitScore, unlockAch: unlockAch, loadBestSave: loadBestSave, normalizeSave: normalizeSave, addItem: addItem,
    statPointsAvail: statPointsAvail, skillPointsAvail: skillPointsAvail, hasUpgradeableSkill: hasUpgradeableSkill, refreshDerived: refreshDerived,
    buildTown: buildTown, buildField: buildField, blocked: blocked, moveEntity: moveEntity, projBlocked: projBlocked,
    randomOpenPoint: randomOpenPoint, solidAt: solidAt,
  };
  function toast(title, sub, kind) {
    window.__SH.toast(title, sub, kind);
  }
})();
