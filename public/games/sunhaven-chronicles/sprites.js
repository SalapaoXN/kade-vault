/* SUNHAVEN CHRONICLES — procedural pixel sprite & map painter (window.SunSprites) */
(function (global) {
  'use strict';

  var T = 16;

  // ---------- Hero templates (head per class + shared body / leg frames) ----------
  var HEADS = {
    knight: [
      '......RR........',
      '.....KKRKK......',
      '....KHHHHHHK....',
      '...KHhHHHHhHK...',
      '...KHKKKKKKHK...',
      '...KHSKSSKSHK...',
      '...KHSSSSSSHK...',
      '....KKSSSSKK....',
    ],
    mage: [
      '.......KK.......',
      '......KHHK......',
      '.....KHHHHK.....',
      '....KHHyHHHK....',
      '..KKHHHHHHHHKK..',
      '...KkSSSSSSkK...',
      '...KkSKSSKSkK...',
      '....KSSSSSSK....',
    ],
    ranger: [
      '................',
      '.....KKKKKK.....',
      '....KHHHHHHK....',
      '...KHHHHHHHHK...',
      '...KHhSSSShHK...',
      '...KHSKSSKSHK...',
      '...KHSSSSSSHK...',
      '....KHSSSSHK....',
    ],
  };
  var BODY = [
    '...KCCCCCCCCK...',
    '..KSKCCyyCCKSK..',
    '..KSKCCCCCCKSK..',
    '...KKCCCCCCKK...',
  ];
  var LEGS_A = ['....KccccccK....', '....KcK..KcK....', '....KbK..KbK....', '....KK....KK....'];
  var LEGS_B = ['....KccccccK....', '...KcK....KcK...', '...KbK.....KbK..', '...KK.......KK..'];

  var HERO_PAL = {
    knight: { H: '#C9D3DD', h: '#7D8A96', R: '#E6482E', C: '#E6482E', c: '#5B6470', y: '#F5C542' },
    mage: { H: '#3A7BD5', h: '#26457A', y: '#F5C542', k: '#F4EBD3', C: '#3A7BD5', c: '#2B3F73' },
    ranger: { H: '#3FA34D', h: '#2E7A3A', C: '#6E9B3C', c: '#6B4A2B', y: '#D9B45A' },
  };
  var BASE_PAL = { K: '#2B2233', S: '#F2C39B', b: '#4A3426', W: '#FFFFFF' };

  // NPC palette overrides (reuse hero composition)
  var NPC_PAL = {
    guild: { cls: 'knight', H: '#F5C542', h: '#B8862B', R: '#3A7BD5', C: '#3A7BD5', c: '#2B3F73', y: '#F5C542' },
    smith: { cls: 'ranger', H: '#5A3B2A', h: '#3E281C', C: '#8A5A3A', c: '#3E3A3A', y: '#C0C0C0', S: '#E0A87C' },
    quest: { cls: 'mage', H: '#B35CE0', h: '#7A3AA0', y: '#F5C542', k: '#BFBFBF', C: '#8F4CC0', c: '#4E2B6E' },
    portal: { cls: 'mage', H: '#2CB5B5', h: '#1E7E7E', y: '#FFFFFF', k: '#2B2233', C: '#2CB5B5', c: '#1E5E6E' },
    healer: { cls: 'mage', H: '#FFFFFF', h: '#D8D8D8', y: '#F5C542', k: '#F2D16B', C: '#F4F1E8', c: '#D9B45A' },
    tank: { cls: 'knight', H: '#8A6A4A', h: '#5A452F', R: '#3FA34D', C: '#8A6A4A', c: '#4A4A52', y: '#C9D3DD' },
    w_knight: { cls: 'knight', H: '#D8B45A', h: '#9A7B30', R: '#2CB5B5', C: '#2CB5B5', c: '#4A5560', y: '#FFFFFF' },
    w_mage: { cls: 'mage', H: '#E0559A', h: '#9C2E66', y: '#FFFFFF', k: '#3A2A20', C: '#E0559A', c: '#7A2E52' },
    w_ranger: { cls: 'ranger', H: '#8A5A3A', h: '#5A3A22', C: '#C27C3A', c: '#4A3426', y: '#F5C542' },
    w_mage2: { cls: 'mage', H: '#F5A623', h: '#B87412', y: '#3A7BD5', k: '#F4EBD3', C: '#F5A623', c: '#8A5A12' },
  };

  // ---------- Monster templates (2-frame animations) ----------
  var MON = {
    slime: [
      '................', '................', '................', '................', '......KKKK......',
      '....KKWWWWKK....', '...KWWGGGGGGK...', '..KGWGGGGGGGGK..', '..KGGGGGGGGGGK..', '..KGGgGGGGgGGK..',
      '.KGGKWGggGWKGGK.', '.KGGKKGGGGKKGGK.', '.KgGGGGGGGGGGgK.', '..KggggggggggK..', '..KKggggggggKK..', '...KKKKKKKKKK...',
    ],
    boar: [
      '................', '................', '................', '....K.....K.....', '...KBK...KBK....',
      '..KBBBKKKBBBK...', '.KBBBBBBbBBBBK..', 'KWBKBRBBBBBBBBK.', 'KPPBBBBbBBBBbBK.', 'KPPBbBBBBBBbBBK.',
      '.KKBbbBBBBbbBbK.', '..KBBbbbbbbbBK..', '..KbK.KbK.KbK...', '..KK..KK..KK....', '................', '................',
    ],
    shaman: [
      '.......GG.......', '......GgGG......', '......gGK.......', '.....KKKKK......', '....KLLLLLK.....',
      '...KLLWLLLLK....', '...KLyKLLyKLK...', '...KLLLLLLLK....', '....KLLMLLK.....', '...KMMMMmMMK....',
      '..KMMmMMMMyMK...', '..KMMMyMMyMMK...', '...KMMmMMmMMK...', '....KMK.KMK.....', '....KK...KK.....', '................',
    ],
    wisp: [
      '................', '.......W........', '......WAW.......', '.....WAAAW......', '....WAAWAAW.....',
      '...WAAWWWAAW....', '...AAWWWWWAA....', '..AAWAKWWKAWAA..', '..AAWAKWWKAWAA..', '..AAWWWWWWWAA...',
      '...AAWWWWWAA....', '...AAAWWWAAA....', '....AAAAAAA.....', '.....A.W.A......', '......A.A.......', '................',
    ],
    golem: [
      '................', '....KKKKKKKK....', '...KRRRRRRRRK...', '...KRrRKKRrRK...', '...KRAKRKKARK...',
      '...KRRRRrRRRK...', '.KKKKRRRRRRKKKK.', 'KRRRKRRAARRKRRRK', 'KRrRKRAWWARRRrRK', 'KRRRKRRAARRKRRRK',
      '.KKKKRRrRRRKKKK.', '....KRRRRRRK....', '...KRRK..KRRK...', '...KrRK..KRrK...', '...KKKK..KKKK...', '................',
    ],
    bat: [
      '................', '................', '................', 'K..............K', 'KK...K....K...KK',
      'KVK.KKK..KKK.KVK', 'KVVKVVKKKKVVKVVK', '.KVVKVVVVVVKVVK.', '..KVVVRVVRVVVK..', '...KVVVVVVVVK...',
      '....KVVVVVVK....', '.....KK..KK.....', '......K..K......', '................', '................', '................',
    ],
    imp: [
      '................', '...K........K...', '...KRK....KRK...', '....KRKKKKRK....', '....KRRRRRRK....',
      '...KRRRRRRRRK...', '...KRYKRRKYRK...', '...KRRKRRKRRK...', '....KRRWWRRK....', '...KKRRRRRRKK...',
      '..KRKRRRRRRKRK..', '..KK.KRRRRK.KK..', '.....KRK.KRK.Y..', '.....KK...KKKOY.', '..........KK.R..', '...........KK...',
    ],
    hound: [
      '................', '................', '................', '...K............', '..KRK...........',
      '.KRRRK..........', 'KRYRRRKKKKKKK...', 'KRRRRRrRRRRRRK.Y', '.KKRRrRRRRRRRrKO', '...KRRRRRRRRRRKO',
      '...KRrRRRRRRrK.O', '...KRK.KRK.KRK..', '...KK..KK..KK...', '................', '................', '................',
    ],
    dragon: [
      '................', '.K..........K...', 'KRK........KRK..', 'KRRK..KKK..KRRK.', 'KRRRKRRRRRKRRRK.',
      'KRRRRRRRRRRRRRK.', '.KRRRYKRRKYRRK..', '..KRRRRRRRRRK...', '.KWRRROOORRRWK..', '..KKRROOOORRKK..',
      '...KRRROOORRK...', '...KRRKOOOKRK...', '...KKKOOOOOKK...', '....KRRKRRK.....', '....KRK.KRK.....', '....KK...KK.....',
    ],
  };
  var MON_B = {
    slime: [
      '................', '................', '................', '................', '................',
      '................', '.....KKKKKK.....', '...KKWWWWWWKK...', '..KWWGGGGGGGGK..', '.KGWGGGGGGGGGGK.',
      '.KGGKWGggGWKGGK.', '.KGGKKGGGGKKGGK.', '.KgGGGGGGGGGGgK.', '..KggggggggggK..', '..KKggggggggKK..', '...KKKKKKKKKK...',
    ],
    boar: [
      '................', '................', '................', '................', '....K.....K.....',
      '...KBK...KBK....', '..KBBBKKKBBBK...', '.KBBBBBBbBBBBK..', 'KWBKBYBBBBBBBBK.', 'KPPBBBBbBBBBbBK.',
      'KPPBbBBBBBBbBBK.', '.KKBbbBBBBbbBbK.', '.KbKKbK..KbKKbK.', '.KK..KK..KK..KK.', '................', '................',
    ],
    shaman: [
      '........GG......', '.......GgGG.....', '.......GK.......', '.....KKKKK......', '....KLLLLLK.....',
      '...KLLWLLLLK....', '...KLYKLLYKLK...', '...KLLLLLLLK....', '....KLLMLLK.....', '...KMMMMmMMK....',
      '..KMMmMMMMyMK...', '..KMMMyMMyMMK...', '...KMMmMMmMMK...', '...KMK...KMK....', '...KK.....KK....', '................',
    ],
    wisp: [
      '......W.........', '.....WAW........', '.....WAAW.......', '....WAAAWW......', '...WAAWWWAAW....',
      '...AAWWWWWAA....', '..AAWAKWWKAWAA..', '..AAWAKWWKAWAA..', '..AAWWWWWWWAA...', '...AAWWWWWAA....',
      '...AAAWWWAAA....', '....AAAWAWA.....', '.....A.A.A......', '.......A........', '................', '................',
    ],
    golem: [
      '................', '................', '....KKKKKKKK....', '...KRRRRRRRRK...', '...KRrRKKRrRK...',
      '...KRAKRKKARK...', '.KKKKRRRRRRKKKK.', 'KRRRKRWWWRRKRRRK', 'KRrRKRAAWARRRrRK', 'KRRRKRWWWRRKRRRK',
      '.KKKKRRrRRRKKKK.', '....KRRRRRRK....', '..KRRK....KRRK..', '..KrRK....KRrK..', '..KKKK....KKKK..', '................',
    ],
    bat: [
      '................', '................', '................', '................', '.....K....K.....',
      '....KKK..KKK....', '...KVVKKKKVVK...', '.KKVVVVVVVVVVKK.', 'KVVVVVRVVRVVVVVK', 'KVV.KVVVVVVK.VVK',
      '.K...KVVVVK...K.', '.....KK..KK.....', '......K..K......', '................', '................', '................',
    ],
    imp: [
      '................', '...K........K...', '...KRK....KRK...', '....KRKKKKRK....', '....KRRRRRRK....',
      '...KRRRRRRRRK...', '...KRYKRRKYRK...', '...KRRKRRKRRK...', '..KKKRRWWRRKKK..', '.KRKRRRRRRRRKRK.',
      '.KK.KRRRRRRK.KK.', '.....KRRRRK..Y..', '....KRK..KRK.OY.', '....KK....KK.R..', '...........KK...', '................',
    ],
    hound: [
      '................', '................', '................', '................', '...K............',
      '..KRK...........', '.KRRRKKKKKKK..Y.', 'KRYRRRRRRRRRK.YO', 'KRRRRRrRRRRRRKRO', '.KKRRrRRRRRRRrK.',
      '...KRRRRRRRRRRK.', '..KRK..KRK..KRK.', '..KK...KK...KK..', '................', '................', '................',
    ],
    dragon: [
      '................', '................', '....K..KK..K....', '...KRKRRRRKRK...', '..KRRRRRRRRRRK..',
      '..KRRRYKRRKYRK..', '..KRRRRRRRRRRK..', '.KWRRROOORRRRWK.', 'KRRKKRROOORRKKRR', 'KRRRRRROOORRRRRK',
      '.KRRKROOOORKRRK.', '..KK.KOOOOOK.KK.', '.....KOOOOOK....', '...KRRK..KRRK...', '...KRK....KRK...', '...KK......KK...',
    ],
  };
  var MON_PAL = {
    slime: { G: '#7CE055', g: '#2D7D2B', W: '#ECFFDE' },
    boar: { B: '#A46F4B', b: '#633C26', W: '#FFF6E0', P: '#F29CA3', R: '#FF4A3D', Y: '#FFD23F' },
    shaman: { G: '#7CE055', g: '#2E7D2B', L: '#D2EE90', M: '#7E4F32', m: '#52321E', y: '#FFE066', Y: '#FFFFFF', W: '#FFFFFF' },
    wisp: { W: '#F2FEFF', A: '#6FE2F2' },
    golem: { R: '#959CB2', r: '#555B70', A: '#6CE5F5', W: '#E8FEFF' },
    bat: { V: '#7952B3', R: '#FF4A4A' },
    imp: { R: '#E84D35', Y: '#FFE066', O: '#FF9A3D', W: '#FFFFFF' },
    hound: { R: '#CC4128', r: '#6E2216', Y: '#FFE066', O: '#FF9A3D' },
    dragon: { R: '#E04028', Y: '#FFE066', W: '#FFF6E0', O: '#FFAD33' },
  };
  var TINTS = {
    obsidian: { B: '#4C455C', b: '#272233', W: '#FFB347', P: '#FF6B2C', R: '#FF5A36', Y: '#FFE066' },
    aether: { R: '#56B8CC', r: '#2E6D7D', A: '#E8FEFF', W: '#FFFFFF' },
    kingslime: { G: '#8BE85E', g: '#2F8A2C', W: '#FFF7A8' },
  };

  function makeCanvas(w, h) {
    var c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  function pad(rows) {
    var out = [];
    for (var i = 0; i < 16; i++) {
      var r = rows[i] || '';
      if (r.length < 16) r = r + new Array(17 - r.length).join('.');
      out.push(r.slice(0, 16));
    }
    return out;
  }

  function bake(rows, pal, flip, flash) {
    rows = pad(rows);
    var c = makeCanvas(16, 16);
    var x = c.getContext('2d');
    for (var y = 0; y < 16; y++) {
      for (var i = 0; i < 16; i++) {
        var ch = rows[y][i];
        if (ch === '.') continue;
        var col = pal[ch] || BASE_PAL[ch];
        if (!col) continue;
        x.fillStyle = flash ? (ch === 'K' ? '#FFE9A8' : '#FFFFFF') : col;
        x.fillRect(flip ? 15 - i : i, y, 1, 1);
      }
    }
    return c;
  }

  var cache = {};

  function heroRows(cls, frame) {
    return HEADS[cls].concat(BODY, frame ? LEGS_B : LEGS_A);
  }

  function palFor(base, over) {
    var p = {};
    var k;
    for (k in BASE_PAL) p[k] = BASE_PAL[k];
    for (k in base) p[k] = base[k];
    if (over) for (k in over) if (k !== 'cls') p[k] = over[k];
    return p;
  }

  // key: 'hero:knight' | 'npc:smith' | 'mon:slime' | 'mon:boar:obsidian'
  function get(key, frame, flip, flash) {
    var ck = key + '|' + (frame ? 1 : 0) + (flip ? 1 : 0) + (flash ? 1 : 0);
    if (cache[ck]) return cache[ck];
    var parts = key.split(':');
    var c;
    if (parts[0] === 'hero') {
      c = bake(heroRows(parts[1], frame), palFor(HERO_PAL[parts[1]]), flip, flash);
    } else if (parts[0] === 'npc') {
      var np = NPC_PAL[parts[1]];
      c = bake(heroRows(np.cls, frame), palFor(HERO_PAL[np.cls], np), flip, flash);
    } else {
      var id = parts[1];
      var pal = palFor(MON_PAL[id], parts[2] ? TINTS[parts[2]] : null);
      c = bake(frame && MON_B[id] ? MON_B[id] : MON[id], pal, flip, flash);
    }
    cache[ck] = c;
    return c;
  }

  // ---------- deterministic noise ----------
  function hash(x, y, s) {
    var h = (x * 374761393 + y * 668265263 + (s || 0) * 2147483647) | 0;
    h = ((h ^ (h >>> 13)) * 1274126177) | 0;
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  var THEMES = {
    town: { ground: '#72C25B', groundHi: '#8BD66C', groundLo: '#5BA84A', path: '#DDBE86', pathLo: '#C29E68', plaza: '#D8D0BE', plazaLo: '#B8AE98', wall: '#8A6440', wallLo: '#5E4128', water: '#4FA7D8', waterHi: '#9ED8F5', arena: '#D8D0BE' },
    meadow: { ground: '#74C45C', groundHi: '#93DA70', groundLo: '#5AA848', path: '#D9BA7E', pathLo: '#BB9A62', plaza: '#CFC6A8', plazaLo: '#ABA284', wall: '#3B8A3E', wallLo: '#2A6A2E', water: '#4FA7D8', waterHi: '#A4DCF7', arena: '#C8DE8C' },
    ruins: { ground: '#5E9A7A', groundHi: '#74B392', groundLo: '#4A7F64', path: '#AEB1C2', pathLo: '#8D90A4', plaza: '#9EA2BA', plazaLo: '#7F839C', wall: '#5D6178', wallLo: '#41445A', water: '#3D74B8', waterHi: '#8FB8F0', arena: '#9396BA' },
    spire: { ground: '#5E403A', groundHi: '#74514A', groundLo: '#4A302B', path: '#94634A', pathLo: '#764C38', plaza: '#7A4A40', plazaLo: '#5E3830', wall: '#30222A', wallLo: '#1E151B', water: '#FF7A2C', waterHi: '#FFD166', arena: '#73453C' },
  };

  function px(ctx, x, y, w, h, c) {
    ctx.fillStyle = c;
    ctx.fillRect(x, y, w, h);
  }

  function paintTile(ctx, id, tx, ty, th, map) {
    var x = tx * T;
    var y = ty * T;
    var i, r;
    if (id === 0) {
      px(ctx, x, y, T, T, th.ground);
      for (i = 0; i < 7; i++) {
        r = hash(tx, ty, i);
        var gx = Math.floor(r * 16);
        var gy = Math.floor(hash(ty, tx, i + 9) * 15);
        px(ctx, x + gx, y + gy, 1, 1 + (i % 2), i % 3 === 0 ? th.groundLo : th.groundHi);
      }
    } else if (id === 1 || id === 3 || id === 6) {
      var base = id === 1 ? th.path : id === 6 ? th.arena : th.plaza;
      var lo = id === 1 ? th.pathLo : th.plazaLo;
      px(ctx, x, y, T, T, base);
      if (id === 3 || id === 6) {
        // flagstones
        px(ctx, x, y + 7, T, 1, lo);
        px(ctx, x + ((ty % 2) ? 4 : 11), y, 1, 7, lo);
        px(ctx, x + ((ty % 2) ? 11 : 4), y + 8, 1, 8, lo);
      } else {
        for (i = 0; i < 5; i++) {
          px(ctx, x + Math.floor(hash(tx, ty, i + 20) * 15), y + Math.floor(hash(tx, ty, i + 40) * 15), 2, 1, lo);
        }
      }
    } else if (id === 2) {
      px(ctx, x, y, T, T, th.water);
      for (i = 0; i < 2; i++) {
        var wy = 3 + i * 7 + Math.floor(hash(tx, ty, i) * 3);
        var wx = Math.floor(hash(ty, tx, i) * 8);
        px(ctx, x + wx, y + wy, 5, 1, th.waterHi);
      }
      // shore edge
      if (map && ty > 0 && map.tiles[(ty - 1) * map.w + tx] !== 2) px(ctx, x, y, T, 2, th.groundLo);
    } else if (id === 4) {
      px(ctx, x, y, T, T, th.wall);
      px(ctx, x, y + 5, T, 1, th.wallLo);
      px(ctx, x, y + 11, T, 1, th.wallLo);
      px(ctx, x + ((tx + ty) % 2 ? 5 : 10), y, 1, 5, th.wallLo);
      px(ctx, x + ((tx + ty) % 2 ? 11 : 3), y + 6, 1, 5, th.wallLo);
      px(ctx, x + ((tx + ty) % 2 ? 7 : 13), y + 12, 1, 4, th.wallLo);
    }
  }

  // ---------- decor painters (draw at pixel position x,y = tile origin) ----------
  function circle(ctx, cx, cy, r, c) {
    for (var yy = -r; yy <= r; yy++) {
      var span = Math.floor(Math.sqrt(r * r - yy * yy));
      px(ctx, cx - span, cy + yy, span * 2 + 1, 1, c);
    }
  }

  var DECOR = {
    tree: function (ctx, x, y, th, theme) {
      var leaf = theme === 'ruins' ? '#3F7F68' : theme === 'spire' ? '#6B3A2E' : '#3E9E3A';
      var leafHi = theme === 'ruins' ? '#5FA88A' : theme === 'spire' ? '#A0523A' : '#6CC24A';
      px(ctx, x + 2, y + 13, 12, 3, 'rgba(0,0,0,0.18)');
      px(ctx, x + 6, y + 9, 4, 6, '#6B4A2B');
      px(ctx, x + 6, y + 9, 1, 6, '#4A3426');
      circle(ctx, x + 8, y + 6, 6, '#2B2233');
      circle(ctx, x + 8, y + 6, 5, leaf);
      circle(ctx, x + 6, y + 4, 2, leafHi);
      px(ctx, x + 10, y + 7, 2, 1, leafHi);
    },
    pine: function (ctx, x, y) {
      px(ctx, x + 2, y + 13, 12, 3, 'rgba(0,0,0,0.18)');
      px(ctx, x + 7, y + 11, 2, 4, '#6B4A2B');
      for (var i = 0; i < 4; i++) px(ctx, x + 7 - i * 1.5 - 1, y + 1 + i * 3, 4 + i * 3, 3, i % 2 ? '#2E7A3A' : '#3E9E3A');
      px(ctx, x + 7, y + 1, 2, 1, '#6CC24A');
    },
    bush: function (ctx, x, y, th, theme) {
      circle(ctx, x + 8, y + 10, 5, '#2B2233');
      circle(ctx, x + 8, y + 10, 4, theme === 'ruins' ? '#4F8F72' : '#4FAE45');
      px(ctx, x + 6, y + 8, 2, 1, '#8BD66C');
      if (theme === 'meadow') px(ctx, x + 10, y + 10, 1, 1, '#F25F5C');
    },
    rock: function (ctx, x, y, th, theme) {
      var c = theme === 'spire' ? '#3A2A30' : '#9AA0AE';
      var hi = theme === 'spire' ? '#5E4A50' : '#C8CCD6';
      circle(ctx, x + 8, y + 10, 5, '#2B2233');
      circle(ctx, x + 8, y + 10, 4, c);
      px(ctx, x + 6, y + 8, 3, 1, hi);
    },
    flower: function (ctx, x, y) {
      var cols = ['#F25F5C', '#FFE066', '#FFFFFF', '#B35CE0'];
      for (var i = 0; i < 3; i++) {
        var fx = x + 3 + Math.floor(hash(x, y, i) * 10);
        var fy = y + 4 + Math.floor(hash(y, x, i) * 9);
        px(ctx, fx, fy + 1, 1, 2, '#3E9E3A');
        px(ctx, fx - 1, fy, 3, 1, cols[(i + x) % 4]);
        px(ctx, fx, fy - 1, 1, 1, cols[(i + x) % 4]);
      }
    },
    grass: function (ctx, x, y, th) {
      for (var i = 0; i < 3; i++) {
        var gx = x + 3 + i * 4;
        px(ctx, gx, y + 9, 1, 4, th.groundLo);
        px(ctx, gx + 1, y + 10, 1, 3, th.groundHi);
      }
    },
    pillar: function (ctx, x, y, th) {
      px(ctx, x + 2, y + 13, 12, 3, 'rgba(0,0,0,0.2)');
      px(ctx, x + 4, y + 1, 8, 14, '#2B2233');
      px(ctx, x + 5, y + 2, 6, 12, '#B9BCD0');
      px(ctx, x + 5, y + 2, 2, 12, '#DADCEA');
      px(ctx, x + 3, y + 1, 10, 2, '#8D90A4');
      px(ctx, x + 3, y + 13, 10, 2, '#8D90A4');
    },
    brokenPillar: function (ctx, x, y) {
      px(ctx, x + 4, y + 7, 8, 8, '#2B2233');
      px(ctx, x + 5, y + 8, 6, 6, '#B9BCD0');
      px(ctx, x + 5, y + 7, 3, 1, '#DADCEA');
      px(ctx, x + 3, y + 13, 10, 2, '#8D90A4');
    },
    crystal: function (ctx, x, y, th, theme) {
      var c = theme === 'spire' ? '#FF8A3D' : '#7FE3F0';
      var hi = theme === 'spire' ? '#FFE066' : '#E9FDFF';
      px(ctx, x + 6, y + 3, 4, 11, '#2B2233');
      px(ctx, x + 7, y + 4, 2, 9, c);
      px(ctx, x + 7, y + 4, 1, 5, hi);
      px(ctx, x + 3, y + 8, 3, 6, '#2B2233');
      px(ctx, x + 4, y + 9, 1, 4, c);
      px(ctx, x + 10, y + 9, 3, 5, '#2B2233');
      px(ctx, x + 11, y + 10, 1, 3, c);
    },
    lavaRock: function (ctx, x, y) {
      circle(ctx, x + 8, y + 10, 5, '#1E151B');
      circle(ctx, x + 8, y + 10, 4, '#3A2A30');
      px(ctx, x + 6, y + 10, 4, 1, '#FF7A2C');
      px(ctx, x + 8, y + 8, 1, 3, '#FF7A2C');
    },
    bones: function (ctx, x, y) {
      px(ctx, x + 4, y + 10, 8, 2, '#EDE6D6');
      px(ctx, x + 3, y + 9, 2, 4, '#EDE6D6');
      px(ctx, x + 11, y + 9, 2, 4, '#EDE6D6');
    },
    lamp: function (ctx, x, y) {
      px(ctx, x + 7, y + 4, 2, 11, '#2B2233');
      px(ctx, x + 5, y + 1, 6, 4, '#2B2233');
      px(ctx, x + 6, y + 2, 4, 2, '#FFE066');
      px(ctx, x + 5, y + 14, 6, 2, '#4A4458');
    },
    crate: function (ctx, x, y) {
      px(ctx, x + 2, y + 4, 12, 11, '#2B2233');
      px(ctx, x + 3, y + 5, 10, 9, '#B07A48');
      px(ctx, x + 3, y + 9, 10, 1, '#7A522E');
      px(ctx, x + 7, y + 5, 1, 9, '#7A522E');
    },
    barrel: function (ctx, x, y) {
      px(ctx, x + 4, y + 3, 8, 12, '#2B2233');
      px(ctx, x + 5, y + 4, 6, 10, '#9C6B4A');
      px(ctx, x + 5, y + 6, 6, 1, '#5B6470');
      px(ctx, x + 5, y + 11, 6, 1, '#5B6470');
    },
    sign: function (ctx, x, y) {
      px(ctx, x + 7, y + 8, 2, 7, '#6B4A2B');
      px(ctx, x + 2, y + 3, 12, 6, '#2B2233');
      px(ctx, x + 3, y + 4, 10, 4, '#D9B45A');
      px(ctx, x + 4, y + 5, 8, 1, '#8A5A3A');
    },
    board: function (ctx, x, y) {
      px(ctx, x + 1, y + 2, 14, 11, '#2B2233');
      px(ctx, x + 2, y + 3, 12, 9, '#9C6B4A');
      px(ctx, x + 3, y + 4, 4, 3, '#F4EBD3');
      px(ctx, x + 9, y + 5, 4, 4, '#F4EBD3');
      px(ctx, x + 4, y + 8, 4, 3, '#FFE066');
      px(ctx, x + 3, y + 13, 2, 3, '#6B4A2B');
      px(ctx, x + 11, y + 13, 2, 3, '#6B4A2B');
    },
    anvil: function (ctx, x, y) {
      px(ctx, x + 2, y + 6, 12, 4, '#2B2233');
      px(ctx, x + 3, y + 7, 10, 2, '#7D8A96');
      px(ctx, x + 6, y + 10, 4, 4, '#4A4458');
      px(ctx, x + 4, y + 14, 8, 2, '#2B2233');
    },
    fence: function (ctx, x, y) {
      px(ctx, x, y + 7, 16, 2, '#8A5A3A');
      px(ctx, x, y + 11, 16, 2, '#8A5A3A');
      px(ctx, x + 2, y + 5, 2, 10, '#6B4A2B');
      px(ctx, x + 12, y + 5, 2, 10, '#6B4A2B');
    },
  };

  // Building (in tiles) — roof + wall + door. Drawn onto map canvas.
  function paintBuilding(ctx, b) {
    var x = b.x * T;
    var y = b.y * T;
    var w = b.w * T;
    var h = b.h * T;
    var roofH = Math.floor(h * 0.48);
    px(ctx, x + 4, y + h - 2, w, 6, 'rgba(0,0,0,0.18)');
    // walls
    px(ctx, x, y + roofH - 2, w, h - roofH + 2, '#2B2233');
    px(ctx, x + 2, y + roofH, w - 4, h - roofH - 2, b.wall || '#F1E3C4');
    for (var i = 0; i < b.w; i++) px(ctx, x + i * T + 2, y + roofH, 2, h - roofH - 2, 'rgba(120,80,40,0.25)');
    // roof
    for (var r = 0; r < roofH; r++) {
      var inset = Math.max(0, Math.floor((roofH - r) * 0.18));
      px(ctx, x - 4 + inset, y + r, w + 8 - inset * 2, 1, r === 0 ? '#2B2233' : r % 4 === 0 ? b.roofLo : b.roof);
    }
    px(ctx, x - 4, y + roofH - 2, w + 8, 2, '#2B2233');
    // door
    var dx = x + Math.floor(w / 2) - 6;
    px(ctx, dx - 1, y + h - 20, 14, 20, '#2B2233');
    px(ctx, dx, y + h - 19, 12, 19, '#7A4A2A');
    px(ctx, dx + 9, y + h - 10, 2, 2, '#FFE066');
    // windows
    var wy = y + roofH + 6;
    [x + 10, x + w - 22].forEach(function (wx) {
      px(ctx, wx - 1, wy - 1, 14, 12, '#2B2233');
      px(ctx, wx, wy, 12, 10, '#9ED8F5');
      px(ctx, wx + 5, wy, 2, 10, '#2B2233');
      px(ctx, wx, wy + 4, 12, 2, '#2B2233');
    });
    // sign plate
    if (b.label) {
      ctx.font = 'bold 9px monospace';
      var tw = Math.ceil(ctx.measureText(b.label).width) + 8;
      var sx = x + Math.floor(w / 2 - tw / 2);
      var sy = y + roofH - 13;
      px(ctx, sx - 1, sy - 1, tw + 2, 13, '#2B2233');
      px(ctx, sx, sy, tw, 11, b.plate || '#F5C542');
      ctx.fillStyle = '#2B2233';
      ctx.textBaseline = 'middle';
      ctx.fillText(b.label, sx + 4, sy + 6);
    }
  }

  function paintFountain(ctx, cx, cy) {
    circle(ctx, cx, cy, 26, '#2B2233');
    circle(ctx, cx, cy, 24, '#B8AE98');
    circle(ctx, cx, cy, 19, '#2B2233');
    circle(ctx, cx, cy, 18, '#4FA7D8');
    circle(ctx, cx, cy, 6, '#2B2233');
    circle(ctx, cx, cy, 5, '#D8D0BE');
    px(ctx, cx - 9, cy - 8, 6, 1, '#9ED8F5');
    px(ctx, cx + 6, cy + 7, 7, 1, '#9ED8F5');
  }

  function paintPortalPad(ctx, cx, cy, theme) {
    circle(ctx, cx, cy, 14, '#2B2233');
    circle(ctx, cx, cy, 13, theme === 'spire' ? '#4A302B' : '#8D90A4');
    circle(ctx, cx, cy, 10, '#2B2233');
    circle(ctx, cx, cy, 9, '#3A2A6A');
    for (var i = 0; i < 8; i++) {
      var a = (i / 8) * Math.PI * 2;
      px(ctx, Math.round(cx + Math.cos(a) * 12) - 1, Math.round(cy + Math.sin(a) * 12) - 1, 2, 2, '#7FE3F0');
    }
  }

  function paintAltar(ctx, cx, cy, theme) {
    var ring = theme === 'spire' ? '#FF7A2C' : theme === 'ruins' ? '#7FE3F0' : '#F5C542';
    for (var i = 0; i < 16; i++) {
      var a = (i / 16) * Math.PI * 2;
      px(ctx, Math.round(cx + Math.cos(a) * 60) - 2, Math.round(cy + Math.sin(a) * 44) - 2, 4, 4, ring);
    }
    px(ctx, cx - 10, cy - 6, 20, 12, '#2B2233');
    px(ctx, cx - 9, cy - 5, 18, 10, '#8D90A4');
    px(ctx, cx - 3, cy - 3, 6, 6, ring);
  }

  function paintMap(map) {
    var th = THEMES[map.theme];
    var c = makeCanvas(map.w * T, map.h * T);
    var ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    var tx, ty;
    for (ty = 0; ty < map.h; ty++) for (tx = 0; tx < map.w; tx++) paintTile(ctx, map.tiles[ty * map.w + tx], tx, ty, th, map);
    if (map.fountain) paintFountain(ctx, map.fountain.x, map.fountain.y);
    (map.pads || []).forEach(function (p) {
      paintPortalPad(ctx, p.x, p.y, map.theme);
    });
    if (map.altar) paintAltar(ctx, map.altar.x, map.altar.y, map.theme);
    var dec = map.decor.slice().sort(function (a, b) {
      return a.y - b.y;
    });
    dec.forEach(function (d) {
      var fn = DECOR[d.type];
      if (fn) fn(ctx, d.x * T, d.y * T, th, map.theme);
    });
    (map.buildings || []).forEach(function (b) {
      paintBuilding(ctx, b);
    });
    return c;
  }

  // ---------- Skill icons (32x32 data URLs) ----------
  var iconCache = {};
  function skillIcon(id) {
    if (iconCache[id]) return iconCache[id];
    var c = makeCanvas(32, 32);
    var x = c.getContext('2d');
    x.imageSmoothingEnabled = false;

    var pal = {
      whirlwind: { glow: 'rgba(255,94,58,0.38)', mid: '#C8372D', main: '#FF6B42', hi: '#FFD199' },
      aegis:     { glow: 'rgba(245,197,66,0.36)', mid: '#B8841E', main: '#F5C542', hi: '#FFF6C2' },
      sunbreaker:{ glow: 'rgba(255,166,35,0.40)', mid: '#C76F14', main: '#FFAD33', hi: '#FFF3B0' },
      frostnova: { glow: 'rgba(92,225,230,0.38)', mid: '#1E8FA8', main: '#6EE7F0', hi: '#E6FCFF' },
      starfall:  { glow: 'rgba(192,108,255,0.40)', mid: '#7B34B8', main: '#C77DFF', hi: '#F5E1FF' },
      blink:     { glow: 'rgba(77,166,255,0.38)', mid: '#235DA8', main: '#5BB2FF', hi: '#DCEEFF' },
      volley:    { glow: 'rgba(76,217,100,0.36)', mid: '#257A3D', main: '#52E06B', hi: '#DCFFE0' },
      windtrap:  { glow: 'rgba(46,196,182,0.36)', mid: '#1B7B78', main: '#3AD6C8', hi: '#D4FFF9' },
      barrage:   { glow: 'rgba(168,224,53,0.36)', mid: '#63941C', main: '#B4EB42', hi: '#F3FFC4' },
    }[id] || { glow: 'rgba(200,200,220,0.28)', mid: '#5A6275', main: '#A3AFC4', hi: '#FFFFFF' };

    // Dark obsidian base
    px(x, 0, 0, 32, 32, '#0A0E18');
    px(x, 1, 1, 30, 30, '#121726');
    // Subtle top sheen
    px(x, 2, 2, 28, 1, 'rgba(255,255,255,0.06)');

    // Ambient colored glow behind emblem
    var grad = x.createRadialGradient(16, 16, 2, 16, 16, 13);
    grad.addColorStop(0, pal.glow);
    grad.addColorStop(1, 'rgba(18,23,38,0)');
    x.fillStyle = grad;
    x.fillRect(2, 2, 28, 28);

    // Subtle metallic gold inner border with bevel
    px(x, 2, 2, 28, 1, '#9E7B34');
    px(x, 2, 2, 1, 28, '#9E7B34');
    px(x, 2, 29, 28, 1, '#5E461A');
    px(x, 29, 2, 1, 28, '#5E461A');
    px(x, 2, 2, 2, 1, '#F2D27A');
    px(x, 2, 2, 1, 2, '#F2D27A');
    px(x, 28, 2, 2, 1, '#D4AF52');
    px(x, 2, 28, 1, 2, '#D4AF52');
    px(x, 28, 29, 2, 1, '#8C6B28');

    var i, a, rx, ry;
    if (id === 'whirlwind') {
      // Twin glowing cyclone slash arcs
      var arcs = [
        { r: 9, start: -0.6, end: 2.0 },
        { r: 9, start: 2.55, end: 5.15 },
        { r: 5, start: 0.4, end: 3.1 },
      ];
      arcs.forEach(function (arc) {
        for (i = 0; i <= 18; i++) {
          a = arc.start + ((arc.end - arc.start) * i) / 18;
          rx = Math.round(16 + Math.cos(a) * arc.r);
          ry = Math.round(16 + Math.sin(a) * arc.r);
          px(x, rx - 1, ry - 1, 3, 3, pal.mid);
        }
        for (i = 0; i <= 18; i++) {
          a = arc.start + ((arc.end - arc.start) * i) / 18;
          rx = Math.round(16 + Math.cos(a) * arc.r);
          ry = Math.round(16 + Math.sin(a) * arc.r);
          px(x, rx, ry, 2, 2, i > 11 ? pal.hi : pal.main);
        }
      });
      px(x, 15, 15, 2, 2, pal.hi);
    } else if (id === 'aegis') {
      // Radiant kite shield with inner cross
      var rows = [
        [9, 14], [8, 16], [8, 16], [8, 16], [8, 16], [8, 16],
        [9, 14], [9, 14], [10, 12], [11, 10], [12, 8], [13, 6], [14, 4], [15, 2],
      ];
      for (i = 0; i < rows.length; i++) {
        px(x, rows[i][0], 8 + i, rows[i][1], 1, pal.mid);
      }
      for (i = 1; i < rows.length - 1; i++) {
        px(x, rows[i][0] + 1, 8 + i, Math.max(0, rows[i][1] - 2), 1, i < 6 ? pal.main : '#D6A22C');
      }
      // Shield rim & cross highlight
      px(x, 10, 9, 12, 1, pal.hi);
      px(x, 15, 10, 2, 10, pal.hi);
      px(x, 11, 13, 10, 2, pal.hi);
      px(x, 15, 13, 2, 2, '#FFFFFF');
    } else if (id === 'sunbreaker') {
      // Golden solar burst emblem
      var rays = [
        [15, 5, 2, 5], [15, 22, 2, 5], [5, 15, 5, 2], [22, 15, 5, 2],
        [8, 8, 3, 3], [21, 8, 3, 3], [8, 21, 3, 3], [21, 21, 3, 3],
      ];
      rays.forEach(function (r) {
        px(x, r[0], r[1], r[2], r[3], pal.mid);
      });
      px(x, 15, 6, 2, 4, pal.main);
      px(x, 15, 22, 2, 4, pal.main);
      px(x, 6, 15, 4, 2, pal.main);
      px(x, 22, 15, 4, 2, pal.main);
      px(x, 9, 9, 2, 2, pal.main);
      px(x, 21, 9, 2, 2, pal.main);
      px(x, 9, 21, 2, 2, pal.main);
      px(x, 21, 21, 2, 2, pal.main);
      px(x, 12, 12, 8, 8, pal.mid);
      px(x, 13, 11, 6, 10, pal.main);
      px(x, 11, 13, 10, 6, pal.main);
      px(x, 13, 13, 6, 6, pal.hi);
      px(x, 14, 14, 3, 3, '#FFFFFF');
    } else if (id === 'frostnova') {
      // Crisp 6-point pixel snowflake crystal
      px(x, 15, 6, 2, 20, pal.mid);
      px(x, 6, 15, 20, 2, pal.mid);
      for (i = -7; i <= 7; i++) {
        px(x, 15 + i, 15 + i, 2, 2, pal.mid);
        px(x, 15 + i, 15 - i, 2, 2, pal.mid);
      }
      px(x, 15, 7, 2, 18, pal.main);
      px(x, 7, 15, 18, 2, pal.main);
      for (i = -6; i <= 6; i++) {
        px(x, 15 + i, 15 + i, 1, 1, pal.main);
        px(x, 15 + i, 15 - i, 1, 1, pal.main);
      }
      // Crystal tips
      px(x, 13, 8, 2, 2, pal.hi); px(x, 17, 8, 2, 2, pal.hi);
      px(x, 13, 22, 2, 2, pal.hi); px(x, 17, 22, 2, 2, pal.hi);
      px(x, 8, 13, 2, 2, pal.hi); px(x, 8, 17, 2, 2, pal.hi);
      px(x, 22, 13, 2, 2, pal.hi); px(x, 22, 17, 2, 2, pal.hi);
      px(x, 14, 14, 4, 4, pal.hi);
      px(x, 15, 15, 2, 2, '#FFFFFF');
    } else if (id === 'starfall') {
      // Falling arcane comet star with tail
      for (i = 0; i < 9; i++) {
        px(x, 7 + i, 7 + i, 3, 3, i < 3 ? pal.mid : pal.main);
      }
      px(x, 11, 7, 2, 2, pal.hi);
      px(x, 7, 11, 2, 2, pal.mid);
      // 4-point star head
      px(x, 18, 10, 2, 16, pal.mid);
      px(x, 11, 17, 16, 2, pal.mid);
      px(x, 18, 12, 2, 12, pal.main);
      px(x, 13, 17, 12, 2, pal.main);
      px(x, 16, 15, 6, 6, pal.main);
      px(x, 17, 16, 4, 4, pal.hi);
      px(x, 18, 17, 2, 2, '#FFFFFF');
      px(x, 8, 22, 2, 2, pal.hi);
      px(x, 23, 8, 2, 2, pal.hi);
    } else if (id === 'blink') {
      // Astral warp ring + teleport diamond spark
      for (i = 0; i < 20; i++) {
        a = -0.3 + (i / 20) * Math.PI * 1.45;
        rx = Math.round(16 + Math.cos(a) * 8);
        ry = Math.round(16 + Math.sin(a) * 8);
        px(x, rx - 1, ry - 1, 2, 2, i > 12 ? pal.hi : pal.main);
      }
      px(x, 10, 21, 3, 3, pal.mid);
      px(x, 7, 23, 2, 2, pal.main);
      // Target spark top-right
      px(x, 21, 6, 2, 9, pal.main);
      px(x, 17, 10, 10, 2, pal.main);
      px(x, 20, 9, 4, 4, pal.hi);
      px(x, 21, 10, 2, 2, '#FFFFFF');
    } else if (id === 'volley') {
      // Fan of 3 emerald pixel arrows shooting up-right
      var arrows = [
        [7, 21, 10, -1],
        [7, 23, 10, 0],
        [9, 23, 10, 1],
      ];
      arrows.forEach(function (ar, idx) {
        for (i = 0; i < 11; i++) {
          var ax = ar[0] + i + (idx === 2 ? Math.floor(i * 0.2) : idx === 0 ? -Math.floor(i * 0.1) : 0);
          var ay = ar[1] - i - (idx === 0 ? Math.floor(i * 0.2) : idx === 2 ? -Math.floor(i * 0.1) : 0);
          px(x, ax, ay, 2, 2, i > 8 ? pal.hi : pal.main);
        }
      });
      // Arrowheads
      px(x, 14, 7, 4, 2, pal.hi); px(x, 16, 7, 2, 4, pal.hi);
      px(x, 19, 9, 4, 2, pal.hi); px(x, 21, 9, 2, 4, pal.hi);
      px(x, 22, 13, 4, 2, pal.hi); px(x, 24, 13, 2, 4, pal.hi);
      // Subtle glow fletching
      px(x, 6, 22, 3, 2, pal.mid);
      px(x, 8, 24, 3, 2, pal.mid);
    } else if (id === 'windtrap') {
      // Swirling teal wind vortex / funnel trap
      var bands = [
        [7, 8, 18, 2],
        [9, 12, 14, 2],
        [11, 16, 10, 2],
        [13, 20, 6, 2],
      ];
      bands.forEach(function (b, idx) {
        px(x, b[0], b[1] + 1, b[2], b[3], pal.mid);
        px(x, b[0], b[1], b[2], b[3], idx % 2 === 0 ? pal.main : pal.hi);
      });
      px(x, 14, 23, 4, 2, pal.main);
      px(x, 15, 25, 2, 2, pal.hi);
      // Floating wind sparks
      px(x, 6, 11, 2, 2, pal.hi);
      px(x, 24, 14, 2, 2, pal.main);
      px(x, 8, 19, 2, 2, pal.mid);
    } else if (id === 'barrage') {
      // Rapid horizontal electric lime bolts
      var bolts = [
        [6, 9, 15],
        [8, 14, 16],
        [5, 19, 14],
        [10, 23, 13],
      ];
      bolts.forEach(function (b) {
        px(x, b[0], b[1] + 1, b[2], 2, pal.mid);
        px(x, b[0], b[1], b[2], 2, pal.main);
        px(x, b[0] + b[2] - 4, b[1], 4, 2, pal.hi);
        px(x, b[0] + b[2] - 2, b[1] - 1, 2, 4, pal.hi);
      });
    }

    iconCache[id] = c.toDataURL();
    return iconCache[id];
  }

  var portraitCache = {};
  function portraitURL(key) {
    if (portraitCache[key]) return portraitCache[key];
    var c = makeCanvas(48, 48);
    var x = c.getContext('2d');
    x.imageSmoothingEnabled = false;
    x.drawImage(get(key, 0, false, false), 0, 0, 48, 48);
    portraitCache[key] = c.toDataURL();
    return portraitCache[key];
  }

  global.SunSprites = {
    TILE: T,
    get: get,
    paintMap: paintMap,
    skillIcon: skillIcon,
    portraitURL: portraitURL,
    THEMES: THEMES,
    hash: hash,
  };
})(window);
