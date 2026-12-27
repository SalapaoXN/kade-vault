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
    buffs: { atkElixir: 0 },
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

    m.buildings.push({ x: 18, y: 1, w: 8, h: 6, label: 'GUILD HALL', roof: '#3A7BD5', roofLo: '#2B5EA8', wall: '#F4EBD3', plate: '#F5C542' });
    m.buildings.push({ x: 2, y: 8, w: 6, h: 5, label: 'FORGE', roof: '#E6482E', roofLo: '#B8341F', wall: '#E8D2B0', plate: '#F5C542' });
    m.buildings.push({ x: 2, y: 17, w: 6, h: 5, label: 'TAVERN', roof: '#3FA34D', roofLo: '#2E7A3A', wall: '#F1E3C4', plate: '#FFF6E0' });
    m.buildings.push({ x: 32, y: 4, w: 6, h: 5, label: 'QUESTS', roof: '#B35CE0', roofLo: '#8A3FB0', wall: '#F4EBD3', plate: '#FFF6E0' });

    // decor
    [[12, 10], [31, 10], [12, 23], [31, 23], [17, 16], [26, 16]].forEach(function (p) {
      addDecor(m, 'lamp', p[0], p[1]);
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
    var cx = Math.floor(m.w / 2);
    // borders
    for (y = 0; y < m.h; y++)
      for (x = 0; x < m.w; x++) if (x < 2 || y < 2 || x >= m.w - 2 || y >= m.h - 2) setTile(m, x, y, 4);
    // winding path from spawn (bottom) to arena (top)
    var pathCenters = [];
    for (y = m.h - 3; y >= 8; y--) {
      var px = cx + Math.round(Math.sin(y * 0.18) * 7 + Math.sin(y * 0.07 + 1) * 4);
      pathCenters[y] = px;
      for (x = px - 1; x <= px + 1; x++) setTile(m, x, y, 1);
    }
    // side branches
    m.branchEnds = [];
    for (i = 0; i < 3; i++) {
      var by = 14 + i * 10;
      var dir = i % 2 ? 1 : -1;
      var bx = pathCenters[by] || cx;
      var endX = bx;
      for (x = 0; x < 14; x++) {
        var tx = clamp(bx + dir * x, 3, m.w - 4);
        setTile(m, tx, by, 1);
        setTile(m, tx, by + 1, 1);
        endX = tx;
      }
      m.branchEnds.push({
        x: endX * T + T / 2,
        y: (by + 1) * T,
        kind: i === 1 ? 'aether' : 'chest',
      });
    }
    // arena
    var ar = { x: cx, y: 9, rx: 9, ry: 6 };
    for (y = 2; y < 17; y++)
      for (x = cx - 11; x <= cx + 11; x++) {
        var ddx = (x - ar.x) / ar.rx;
        var ddy = (y - ar.y) / ar.ry;
        if (ddx * ddx + ddy * ddy <= 1) setTile(m, x, y, 6);
      }
    // pools / lava
    for (i = 0; i < 7; i++) {
      var pcx = 5 + Math.floor(r() * (m.w - 10));
      var pcy = 18 + Math.floor(r() * (m.h - 26));
      var rad = 2 + r() * 2.5;
      if (Math.abs(pcx - (pathCenters[pcy] || cx)) < rad + 3) continue;
      for (y = Math.floor(pcy - rad); y <= pcy + rad; y++)
        for (x = Math.floor(pcx - rad * 1.4); x <= pcx + rad * 1.4; x++) {
          var qx = (x - pcx) / (rad * 1.4);
          var qy = (y - pcy) / rad;
          if (qx * qx + qy * qy <= 1 && getTile(m, x, y) === 0) setTile(m, x, y, 2);
        }
    }
    // decor scatter
    var set = FIELD_DECOR[z.theme];
    var used = {};
    var spawnX = cx;
    var spawnY = m.h - 4;
    for (i = 0; i < 420; i++) {
      x = 2 + Math.floor(r() * (m.w - 4));
      y = 2 + Math.floor(r() * (m.h - 4));
      if (getTile(m, x, y) !== 0 || used[x + ',' + y]) continue;
      if (Math.abs(x - spawnX) < 4 && Math.abs(y - spawnY) < 4) continue;
      var nearPath = false;
      for (var k = -1; k <= 1 && !nearPath; k++) for (var j = -1; j <= 1; j++) if (getTile(m, x + j, y + k) === 1 || getTile(m, x + j, y + k) === 6) nearPath = true;
      var solid = r() < 0.42 && !nearPath;
      used[x + ',' + y] = 1;
      addDecor(m, solid ? set.solid[Math.floor(r() * set.solid.length)] : set.soft[Math.floor(r() * set.soft.length)], x, y);
    }
    // arena pillars / crystals ring
    for (i = 0; i < 8; i++) {
      var a = (i / 8) * Math.PI * 2;
      var ax = Math.round(ar.x + Math.cos(a) * (ar.rx + 1));
      var ay = Math.round(ar.y + Math.sin(a) * (ar.ry + 1));
      if (getTile(m, ax, ay) === 0 && ay > 2) addDecor(m, z.theme === 'meadow' ? 'pine' : z.theme === 'ruins' ? 'pillar' : 'crystal', ax, ay);
    }
    m.arena = { x: ar.x * T + T / 2, y: ar.y * T + T / 2 };
    m.altar = { x: m.arena.x, y: m.arena.y };
    m.spawn = { x: spawnX * T + T / 2, y: (spawnY - 1) * T + T / 2 };
    m.pads.push({ x: spawnX * T + T / 2, y: (m.h - 3) * T + T / 2 - 4, kind: 'return' });
    for (y = m.h - 6; y < m.h - 2; y++) for (x = spawnX - 2; x <= spawnX + 2; x++) setTile(m, x, y, 3);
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
