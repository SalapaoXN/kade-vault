/* SUNHAVEN CHRONICLES — procedural pixel sprite & map painter (window.SunSprites) */
(function (global) {
  'use strict';

  var T = 16;

  // ---------- Hero 16x16 templates (3-tone shaded, facing right) ----------
  var HERO_IDLE = {
    knight: [
      '...rRRKK........',
      '..rRRKLLHHK.....',
      '..rKKLLHHHhK....',
      '...KLHHHHhhK....',
      '...KKHKKKKKK....',
      '...KHKSSKSSKK...',
      '...KKHSSSSssK...',
      '....KKsssssKK...',
      '..KrKYyLTTyyYK..',
      '..rRKdKTTCCdKK..',
      '.rRRKdKCCddCK...',
      '.rRKKKyyYYYYK...',
      '..KK..KcK.KpK...',
      '......KcK.KpK...',
      '......KbK.KBK...',
      '......KK...KK...',
    ],
    mage: [
      '..KKK...........',
      '.KLLHK..........',
      '..KLHHK.........',
      '...KLHHhK.......',
      '...KLLHHhKK.....',
      '..KyyYYYYyyK....',
      '.KKHLLHHhhhKK...',
      '..KKkSKSSKSKK...',
      '...KkSSSSssKK...',
      '...KKRrrRRKK....',
      '..KTTCRrCTTdK...',
      '.KTCCYRdRCCCK...',
      '.KTCCdRdCCYCK...',
      '..KccyRrycpdK...',
      '..KcRpYpRcpK....',
      '...KKbK.KbKK....',
    ],
    ranger: [
      '................',
      '.....KKKKKK.....',
      '..KWKLLHHHHK....',
      '..WqKLLHHHHhK...',
      '..KqKHhSSSShK...',
      '...KKHSKSSKsK...',
      '...KqhSSSSssK...',
      '..rRRKKsssKK....',
      '.rRRKTTyyTTdK...',
      '..KKKTCyYTCCK...',
      '...KTTCCyCCdK...',
      '...KKCyyyyCKK...',
      '....KccK.KcpK...',
      '....KcK...KpK...',
      '....KbK...KBK...',
      '....KK.....KK...',
    ],
  };

  var HERO_WALK = {
    knight: [
      '..rRRKK.........',
      '.rRRKLLHHK......',
      '.rRKKLLHHHhK....',
      '..KKLHHHHhhK....',
      '...KKHKKKKKK....',
      '...KHKSSKSSKK...',
      '...KKHSSSSssK...',
      '..rKKKsssssKK...',
      '.rRRKYyLTTyyYK..',
      'rRRrKdKTTCCdKK..',
      'rRKKKdKCCddCK...',
      '.KK.KKyyYYYYK...',
      '.....KcK..KpK...',
      '....KcK....KpK..',
      '....KbK....KBK..',
      '....KK......KK..',
    ],
    mage: [
      '.KKK............',
      'KLLHK...........',
      '.KLHHK..........',
      '..KLHHhK........',
      '...KLLHHhKK.....',
      '..KyyYYYYyyK....',
      '.KKHLLHHhhhKK...',
      '..KKkSKSSKSKK...',
      '...KkSSSSssKK...',
      '..rKKRrrRRKK....',
      '.KTTCRrCTTdK....',
      'KTCCYRdRCCCK....',
      'KTCCdRdCCYCKK...',
      '.KccyRrycpdpK...',
      '.KcRpYpRcp.KK...',
      '..KKbK..KbK.....',
    ],
    ranger: [
      '................',
      '.....KKKKKK.....',
      '.KWK.LLHHHHK....',
      '.WqKKLLHHHHhK...',
      '..KqKHhSSSShK...',
      '...KKHSKSSKsK...',
      '.rRKKhSSSSssK...',
      'rRRRrKKsssKK....',
      'rRKKKTTyyTTdK...',
      '..KKKTCyYTCCK...',
      '...KTTCCyCCdK...',
      '...KKCyyyyCKK...',
      '...KccK..KcpK...',
      '..KcK.....KpK...',
      '..KbK.....KBK...',
      '..KK.......KK...',
    ],
  };

  var CLASS_PAL = {
    knight: {
      L: '#EEF4FA', H: '#B8C6D6', h: '#6C7A8C',
      T: '#DDE6F0', C: '#9AA8BA', d: '#576374',
      R: '#E84830', r: '#962218',
      y: '#F2BF38', Y: '#FFF2A6',
      c: '#6E7C8E', p: '#424C59',
    },
    mage: {
      L: '#78B7FF', H: '#3A7BD5', h: '#1E4382',
      T: '#5A9BE8', C: '#2D62B5', d: '#1A366E',
      R: '#7FE3F0', r: '#3AA6C4',
      y: '#F5C542', Y: '#FFF4AD',
      k: '#F4EBD3',
      c: '#264E94', p: '#162C59',
    },
    ranger: {
      L: '#7CE06E', H: '#3FA34D', h: '#236630',
      T: '#8EC454', C: '#5E9136', d: '#365C22',
      R: '#F29F3D', r: '#B5621B',
      y: '#D9A74A', Y: '#FFE899',
      q: '#9E6234',
      c: '#6E4F33', p: '#452F1C',
    },
  };
  var HERO_PAL = CLASS_PAL;
  var BASE_PAL = { K: '#2B2233', S: '#F4C69C', s: '#C88E66', b: '#593E2D', B: '#332117', W: '#FFFFFF', q: '#9E6234' };

  // NPC palette overrides (reuse 3-tone hero composition with zero bleed)
  var NPC_PAL = {
    guild: {
      cls: 'knight',
      L: '#FFF0A8', H: '#F5C542', h: '#B8862B',
      T: '#6FA3F2', C: '#3A7BD5', d: '#224C8A',
      R: '#3A7BD5', r: '#1F488A',
      y: '#F5C542', Y: '#FFF6C2',
      c: '#35508C', p: '#1F3159',
    },
    smith: {
      cls: 'ranger',
      L: '#8A6048', H: '#5A3B2A', h: '#3A2317',
      T: '#B8815A', C: '#8A5A3A', d: '#5C3820',
      R: '#E66038', r: '#9C3419',
      y: '#D0D6DE', Y: '#F5F7FA',
      q: '#6B4A2E', S: '#E2AB80', s: '#B07850',
      c: '#504C52', p: '#2E2B30',
    },
    quest: {
      cls: 'mage',
      L: '#DB96FF', H: '#B35CE0', h: '#733099',
      T: '#BD7DE6', C: '#8F4CC0', d: '#58297A',
      R: '#FFE066', r: '#C99624',
      y: '#F5C542', Y: '#FFF6C2',
      k: '#DCE0E8',
      c: '#63348A', p: '#3C1D57',
    },
    portal: {
      cls: 'mage',
      L: '#8FF2F2', H: '#2CB5B5', h: '#187073',
      T: '#62D6D6', C: '#2CB5B5', d: '#196973',
      R: '#FFFFFF', r: '#80DCE8',
      y: '#E0FCFF', Y: '#FFFFFF',
      k: '#2B2233',
      c: '#246B7D', p: '#133F4D',
    },
    healer: {
      cls: 'mage',
      L: '#FFFFFF', H: '#F2EFE6', h: '#CFCAC0',
      T: '#FFFBF0', C: '#F4F1E8', d: '#CEC8B8',
      R: '#FFE066', r: '#D9A72B',
      y: '#F5C542', Y: '#FFF7C2',
      k: '#F2D16B',
      c: '#E8D28E', p: '#B59B52',
    },
    tank: {
      cls: 'knight',
      L: '#B89774', H: '#8A6A4A', h: '#57412B',
      T: '#B08F6E', C: '#8A6A4A', d: '#57412B',
      R: '#4FB85E', r: '#2A7336',
      y: '#C9D3DD', Y: '#EEF4FA',
      c: '#5A5E68', p: '#363840',
    },
    w_knight: {
      cls: 'knight',
      L: '#F5DE96', H: '#D8B45A', h: '#967428',
      T: '#62DBDB', C: '#2CB5B5', d: '#1B6E73',
      R: '#2CB5B5', r: '#196A70',
      y: '#F0F6FA', Y: '#FFFFFF',
      c: '#5C6A78', p: '#38414C',
    },
    w_mage: {
      cls: 'mage',
      L: '#FF94C8', H: '#E0559A', h: '#992860',
      T: '#F27DB8', C: '#D1458A', d: '#822455',
      R: '#FFFFFF', r: '#FFB3D9',
      y: '#FFF0F7', Y: '#FFFFFF',
      k: '#423128',
      c: '#8F3160', p: '#541A38',
    },
    w_ranger: {
      cls: 'ranger',
      L: '#B8845E', H: '#8A5A3A', h: '#54331E',
      T: '#DEA062', C: '#C27C3A', d: '#7D4B1D',
      R: '#FFE066', r: '#BD8C24',
      y: '#F5C542', Y: '#FFF4B8',
      q: '#6E4526',
      c: '#5E422E', p: '#38261A',
    },
    w_mage2: {
      cls: 'mage',
      L: '#FFD078', H: '#F5A623', h: '#B36F0C',
      T: '#FFB84A', C: '#E08F14', d: '#945B08',
      R: '#6FA3F2', r: '#2E62B5',
      y: '#3A7BD5', Y: '#99C4FF',
      k: '#F4EBD3',
      c: '#A86D14', p: '#66400A',
    },
    // Zone-specific Quest NPCs (v2.3)
    lyra_ranger: {
      cls: 'ranger',
      L: '#8CF07A', H: '#45B856', h: '#246E32',
      T: '#65D49B', C: '#2E9E6B', d: '#1B6345',
      R: '#FFE066', r: '#C99624',
      y: '#F5C542', Y: '#FFF4B3',
      q: '#A86D3A',
      c: '#6B4A2E', p: '#422C1A',
    },
    orin_scholar: {
      cls: 'mage',
      L: '#C6D4F5', H: '#7D91C4', h: '#465480',
      T: '#768CB8', C: '#4B5E8A', d: '#2D3959',
      R: '#7FE3F0', r: '#3299B0',
      y: '#F5C542', Y: '#FFF4AD',
      k: '#E6ECF5',
      c: '#38476B', p: '#202940',
    },
    kael_vanguard: {
      cls: 'knight',
      L: '#9E9AB0', H: '#655E78', h: '#3A354A',
      T: '#7A708C', C: '#4D455C', d: '#2B2536',
      R: '#FF6B2C', r: '#A82E12',
      y: '#FFAD33', Y: '#FFF099',
      c: '#453E52', p: '#282330',
    },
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
    return frame ? HERO_WALK[cls] : HERO_IDLE[cls];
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

  function tileAt(map, tx, ty) {
    if (!map || tx < 0 || ty < 0 || tx >= map.w || ty >= map.h) return 4;
    return map.tiles[ty * map.w + tx];
  }

  function paintTile(ctx, id, tx, ty, th, map) {
    var x = tx * T;
    var y = ty * T;
    var theme = map ? map.theme : 'town';
    var n = tileAt(map, tx, ty - 1);
    var s = tileAt(map, tx, ty + 1);
    var w = tileAt(map, tx - 1, ty);
    var e = tileAt(map, tx + 1, ty);
    var i, r, rr, cx0, cy0;

    if (id === 0) {
      if (theme === 'spire') {
        // Layered dark basalt plates + fracture cracks + faint glowing magma fissures
        var bShades = ['#5E403A', '#523631', '#482F2B'];
        px(ctx, x, y, T, T, bShades[Math.floor(hash(tx, ty, 3) * bShades.length)]);
        px(ctx, x, y + 8, T, 1, '#362121');
        px(ctx, x + (ty % 2 ? 5 : 10), y, 1, 8, '#362121');
        px(ctx, x + (ty % 2 ? 12 : 4), y + 9, 1, 7, '#362121');
        // Subtle basalt plate highlights
        for (i = 0; i < 4; i++) {
          cx0 = Math.floor(hash(tx, ty, i + 10) * 14);
          cy0 = Math.floor(hash(ty, tx, i + 15) * 14);
          px(ctx, x + cx0, y + cy0, 2, 1, th.groundHi);
        }
        // Dark fracture cracks
        if (hash(tx, ty, 21) < 0.55) {
          var fx = 3 + Math.floor(hash(tx, ty, 22) * 8);
          var fy = 2 + Math.floor(hash(ty, tx, 23) * 8);
          px(ctx, x + fx, y + fy, 2, 1, '#26171A');
          px(ctx, x + fx + 1, y + fy + 1, 1, 2, '#26171A');
          px(ctx, x + fx + 2, y + fy + 2, 2, 1, '#26171A');
        }
        // Faint branching magma fissures on ~30% of tiles
        if (hash(tx, ty, 31) < 0.3) {
          var mx = 3 + Math.floor(hash(tx, ty, 32) * 7);
          var my = 3 + Math.floor(hash(ty, tx, 33) * 7);
          px(ctx, x + mx, y + my, 3, 1, '#B8381A');
          px(ctx, x + mx + 2, y + my + 1, 2, 1, '#B8381A');
          px(ctx, x + mx + 1, y + my + 2, 1, 2, '#B8381A');
          px(ctx, x + mx + 1, y + my, 2, 1, '#FF6E24');
          px(ctx, x + mx + 2, y + my + 1, 1, 1, '#FFB84D');
        }
      } else if (theme === 'ruins') {
        // Mossy ruins floor with scattered rubble pebbles and buried stone chips
        px(ctx, x, y, T, T, hash(tx, ty, 2) < 0.35 ? '#589274' : th.ground);
        for (i = 0; i < 6; i++) {
          cx0 = Math.floor(hash(tx, ty, i) * 15);
          cy0 = Math.floor(hash(ty, tx, i + 9) * 14);
          px(ctx, x + cx0, y + cy0, 1, 1 + (i % 2), i % 3 === 0 ? th.groundLo : th.groundHi);
        }
        // Scattered rubble pebbles
        if (hash(tx, ty, 44) < 0.42) {
          var rbx = 2 + Math.floor(hash(tx, ty, 45) * 11);
          var rby = 3 + Math.floor(hash(ty, tx, 46) * 10);
          px(ctx, x + rbx, y + rby, 2, 2, '#5E6278');
          px(ctx, x + rbx, y + rby, 2, 1, '#8E92A8');
        }
        // Buried stone chip
        if (hash(tx, ty, 49) < 0.22) {
          var scx = 3 + Math.floor(hash(tx, ty, 50) * 9);
          var scy = 4 + Math.floor(hash(ty, tx, 51) * 9);
          px(ctx, x + scx, y + scy, 4, 2, '#797E99');
          px(ctx, x + scx, y + scy, 3, 1, '#AEB1C2');
        }
      } else if (theme === 'meadow') {
        // Low-frequency turf variation + angled grass tufts + wildflowers + pebbles
        px(ctx, x, y, T, T, hash(Math.floor(tx / 2), Math.floor(ty / 2), 5) < 0.45 ? '#6CBD55' : th.ground);
        for (i = 0; i < 7; i++) {
          cx0 = Math.floor(hash(tx, ty, i) * 15);
          cy0 = Math.floor(hash(ty, tx, i + 9) * 14);
          if (i % 2 === 0 && cy0 < 13) {
            px(ctx, x + cx0, y + cy0, 1, 2, th.groundLo);
            px(ctx, x + cx0 + 1, y + cy0 + 1, 1, 1, th.groundHi);
          } else {
            px(ctx, x + cx0, y + cy0, 1, 1, th.groundHi);
          }
        }
        // Tiny wildflower clusters on ~22% of tiles
        if (hash(tx, ty, 61) < 0.22) {
          var wfCols = ['#FFE066', '#FFF6E0', '#FF94B2', '#9BD4FF'];
          var wfCount = hash(tx, ty, 62) < 0.5 ? 2 : 3;
          for (i = 0; i < wfCount; i++) {
            var fx0 = 2 + Math.floor(hash(tx, ty, 63 + i) * 12);
            var fy0 = 2 + Math.floor(hash(ty, tx, 70 + i) * 11);
            px(ctx, x + fx0, y + fy0 + 1, 1, 1, '#3D8235');
            px(ctx, x + fx0, y + fy0, 1, 1, wfCols[Math.floor(hash(tx + i, ty, 77) * wfCols.length)]);
          }
        }
        // Small smooth pebbles on ~18% of tiles
        if (hash(tx, ty, 81) < 0.18) {
          var pbx = 3 + Math.floor(hash(tx, ty, 82) * 10);
          var pby = 3 + Math.floor(hash(ty, tx, 83) * 10);
          px(ctx, x + pbx, y + pby + 1, 2, 1, '#798272');
          px(ctx, x + pbx, y + pby, 2, 1, '#A9B0A0');
        }
      } else {
        // Town ground: multi-shade grass tufts + subtle clover/dapple flecks
        px(ctx, x, y, T, T, hash(tx, ty, 7) < 0.35 ? '#6BB856' : th.ground);
        for (i = 0; i < 6; i++) {
          cx0 = Math.floor(hash(tx, ty, i) * 15);
          cy0 = Math.floor(hash(ty, tx, i + 9) * 14);
          px(ctx, x + cx0, y + cy0, 1, 1 + (i % 2), i % 3 === 0 ? th.groundLo : th.groundHi);
        }
        if (hash(tx, ty, 19) < 0.25) {
          cx0 = 2 + Math.floor(hash(tx, ty, 20) * 11);
          cy0 = 2 + Math.floor(hash(ty, tx, 21) * 11);
          px(ctx, x + cx0, y + cy0, 2, 1, '#9EE67B');
          px(ctx, x + cx0, y + cy0 + 1, 1, 1, '#4C913C');
        }
      }
    } else if (id === 1 || id === 3 || id === 6) {
      var base = id === 1 ? th.path : id === 6 ? th.arena : th.plaza;
      var lo = id === 1 ? th.pathLo : th.plazaLo;
      px(ctx, x, y, T, T, base);

      if (theme === 'town' && (id === 3 || id === 6)) {
        // Multi-shade staggered 4x4 cobblestone grid
        var cobbles = ['#DBD3C1', '#CFC5B0', '#C4B9A2', '#D4CCB8'];
        px(ctx, x, y, T, T, '#9D937D');
        for (var ry = 0; ry < 4; ry++) {
          var offX = ry % 2 ? 2 : 0;
          for (var rx = -1; rx < 5; rx++) {
            var sx0 = rx * 4 + offX;
            var sy0 = ry * 4;
            var cl = Math.max(x, x + sx0);
            var cr = Math.min(x + T, x + sx0 + 3);
            if (cr <= cl) continue;
            var cc = cobbles[Math.floor(hash(tx * 5 + rx, ty * 5 + ry, 12) * cobbles.length)];
            px(ctx, cl, y + sy0, cr - cl, 3, cc);
            if (cl === x + sx0) px(ctx, cl, y + sy0, 1, 1, '#E5DEC9');
          }
        }
      } else if (theme === 'ruins') {
        // Multi-shade ancient flagstones with cracks & moss seams
        var rShades = ['#A6AABF', '#979BB0', '#8A8EA6'];
        px(ctx, x, y, T, T, '#666A82');
        var splitY = 7;
        var splitX1 = ty % 2 ? 5 : 10;
        var splitX2 = ty % 2 ? 11 : 4;
        px(ctx, x, y, splitX1, splitY, rShades[Math.floor(hash(tx, ty, 1) * 3)]);
        px(ctx, x + splitX1 + 1, y, T - splitX1 - 1, splitY, rShades[Math.floor(hash(tx, ty, 2) * 3)]);
        px(ctx, x, y + splitY + 1, splitX2, T - splitY - 1, rShades[Math.floor(hash(tx, ty, 3) * 3)]);
        px(ctx, x + splitX2 + 1, y + splitY + 1, T - splitX2 - 1, T - splitY - 1, rShades[Math.floor(hash(tx, ty, 4) * 3)]);
        // Top bevel highlight
        px(ctx, x + 1, y, Math.max(0, splitX1 - 2), 1, '#B9BDD1');
        px(ctx, x + splitX2 + 2, y + splitY + 1, Math.max(0, T - splitX2 - 3), 1, '#B9BDD1');
        // Hairline diagonal cracks on ~45% of tiles
        if (hash(tx, ty, 35) < 0.45) {
          var crx = 2 + Math.floor(hash(tx, ty, 36) * 8);
          var cry = 2 + Math.floor(hash(ty, tx, 37) * 8);
          px(ctx, x + crx, y + cry, 1, 1, '#52566B');
          px(ctx, x + crx + 1, y + cry + 1, 2, 1, '#52566B');
          px(ctx, x + crx + 3, y + cry + 2, 1, 2, '#52566B');
        }
        // Subtle moss creeping along mortar seams
        if (hash(tx, ty, 41) < 0.5 || n === 0 || s === 0 || w === 0 || e === 0) {
          px(ctx, x + Math.floor(hash(tx, ty, 42) * 10), y + splitY, 3, 1, '#4E8A68');
          if (hash(tx, ty, 43) < 0.5) px(ctx, x + Math.floor(hash(ty, tx, 44) * 11), y + splitY, 2, 1, '#6AB084');
        }
        if (n === 0) { px(ctx, x, y, T, 1, '#4E8A68'); px(ctx, x + 2, y + 1, 4, 1, '#6AB084'); }
        if (s === 0) { px(ctx, x, y + T - 1, T, 1, '#4E8A68'); px(ctx, x + 8, y + T - 2, 5, 1, '#6AB084'); }
        if (w === 0) px(ctx, x, y, 1, T, '#4E8A68');
        if (e === 0) px(ctx, x + T - 1, y, 1, T, '#4E8A68');
      } else if (theme === 'spire') {
        // Scorched basalt paving slabs with ash flecks & ember seams
        var sBase = id === 1 ? '#875740' : id === 6 ? '#6E4138' : '#73463C';
        px(ctx, x, y, T, T, '#3A2322');
        var sy1 = 7;
        var sx1 = ty % 2 ? 6 : 11;
        var sx2 = ty % 2 ? 12 : 5;
        px(ctx, x, y, sx1, sy1, sBase);
        px(ctx, x + sx1 + 1, y, T - sx1 - 1, sy1, '#6E4438');
        px(ctx, x, y + sy1 + 1, sx2, T - sy1 - 1, '#6A4236');
        px(ctx, x + sx2 + 1, y + sy1 + 1, T - sx2 - 1, T - sy1 - 1, sBase);
        for (i = 0; i < 4; i++) {
          px(ctx, x + Math.floor(hash(tx, ty, i + 20) * 14), y + Math.floor(hash(ty, tx, i + 25) * 14), 1, 1, i % 2 ? '#9E7B6A' : '#4E312D');
        }
        if (hash(tx, ty, 38) < 0.25) px(ctx, x + Math.floor(hash(tx, ty, 39) * 12), y + sy1, 2, 1, '#D95A26');
      } else if (id === 3 || id === 6) {
        // Default flagstones (meadow plaza/sanctum)
        px(ctx, x, y + 7, T, 1, lo);
        px(ctx, x + (ty % 2 ? 4 : 11), y, 1, 7, lo);
        px(ctx, x + (ty % 2 ? 11 : 4), y + 8, 1, 8, lo);
        px(ctx, x + 1, y, 3, 1, 'rgba(255,250,235,0.22)');
      } else {
        // Dirt path speckles
        for (i = 0; i < 5; i++) {
          px(ctx, x + Math.floor(hash(tx, ty, i + 20) * 14), y + Math.floor(hash(tx, ty, i + 40) * 14), 2, 1, lo);
        }
      }

      // Town stone curb borders along paths/plaza edges bordering grass
      if (theme === 'town') {
        if (n === 0) { px(ctx, x, y, T, 1, '#7D7462'); px(ctx, x, y + 1, T, 2, '#B4AA94'); }
        if (s === 0) { px(ctx, x, y + T - 1, T, 1, '#7D7462'); px(ctx, x, y + T - 3, T, 2, '#B4AA94'); }
        if (w === 0) { px(ctx, x, y, 1, T, '#7D7462'); px(ctx, x + 1, y, 2, T, '#B4AA94'); }
        if (e === 0) { px(ctx, x + T - 1, y, 1, T, '#7D7462'); px(ctx, x + T - 3, y, 2, T, '#B4AA94'); }
      }

      // Meadow organic dirt-to-grass path edge dither
      if (theme === 'meadow' && id === 1) {
        if (n === 0) {
          for (i = 0; i < T; i += 2) {
            rr = Math.floor(hash(tx * T + i, ty, 90) * 3) + 1;
            px(ctx, x + i, y, 2, rr, rr > 2 ? th.groundLo : th.ground);
          }
          if (hash(tx, ty, 91) < 0.5) px(ctx, x + Math.floor(hash(tx, ty, 92) * 12), y + 4, 2, 1, '#A88752');
        }
        if (s === 0) {
          for (i = 0; i < T; i += 2) {
            rr = Math.floor(hash(tx * T + i, ty, 93) * 3) + 1;
            px(ctx, x + i, y + T - rr, 2, rr, th.ground);
          }
        }
        if (w === 0) {
          for (i = 0; i < T; i += 2) {
            rr = Math.floor(hash(tx, ty * T + i, 94) * 3) + 1;
            px(ctx, x, y + i, rr, 2, th.ground);
          }
        }
        if (e === 0) {
          for (i = 0; i < T; i += 2) {
            rr = Math.floor(hash(tx, ty * T + i, 95) * 3) + 1;
            px(ctx, x + T - rr, y + i, rr, 2, th.ground);
          }
        }
      }
    } else if (id === 2) {
      if (theme === 'spire') {
        // Molten lava with deep orange-red base, flowing bands, and charred basalt crust rim
        px(ctx, x, y, T, T, '#D9431A');
        for (i = 0; i < 3; i++) {
          var ly = 2 + i * 5 + Math.floor(hash(tx, ty, i + 5) * 2);
          var lx = Math.floor(hash(ty, tx, i + 8) * 7);
          px(ctx, x + lx, y + ly, 7, 2, i === 1 ? '#FFE066' : '#FF7A2C');
        }
        if (n !== 2) { px(ctx, x, y, T, 2, '#2B181A'); px(ctx, x, y + 2, T, 1, '#8C2314'); }
        if (s !== 2) { px(ctx, x, y + T - 2, T, 2, '#2B181A'); px(ctx, x, y + T - 3, T, 1, '#8C2314'); }
        if (w !== 2) { px(ctx, x, y, 2, T, '#2B181A'); px(ctx, x + 2, y, 1, T, '#8C2314'); }
        if (e !== 2) { px(ctx, x + T - 2, y, 2, T, '#2B181A'); px(ctx, x + T - 3, y, 1, T, '#8C2314'); }
      } else {
        // Water with deep streaks, ripples, undercut north bank & shoreline foam on all edges
        px(ctx, x, y, T, T, th.water);
        if (theme === 'meadow') px(ctx, x, y + 5, T, 4, '#3B8EC2');
        for (i = 0; i < 2; i++) {
          var wy = 3 + i * 7 + Math.floor(hash(tx, ty, i) * 3);
          var wx = Math.floor(hash(ty, tx, i) * 8);
          px(ctx, x + wx, y + wy, 5, 1, th.waterHi);
        }
        var bankDark = theme === 'meadow' ? '#3B5E2E' : th.groundLo;
        var bankMid = theme === 'meadow' ? '#52783B' : th.groundLo;
        var bankTrim = theme === 'meadow' ? '#88AE62' : th.waterHi;
        var foam = theme === 'meadow' ? '#D4F4FF' : '#C7EBFA';
        if (n !== 2) {
          px(ctx, x, y, T, 2, bankDark);
          px(ctx, x, y + 2, T, 1, bankMid);
          for (i = 1; i < T; i += 4) px(ctx, x + i, y + 3, 2, 1, foam);
        }
        if (s !== 2) {
          px(ctx, x, y + T - 2, T, 2, bankTrim);
          for (i = 0; i < T; i += 4) px(ctx, x + i, y + T - 3, 2, 1, foam);
        }
        if (w !== 2) {
          px(ctx, x, y, 2, T, bankTrim);
          for (i = 1; i < T; i += 4) px(ctx, x + 2, y + i, 1, 2, foam);
        }
        if (e !== 2) {
          px(ctx, x + T - 2, y, 2, T, bankTrim);
          for (i = 0; i < T; i += 4) px(ctx, x + T - 3, y + i, 1, 2, foam);
        }
      }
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
    flowerbed: function (ctx, x, y) {
      // Framed stone/wood planter border packed with soil & colorful blooms
      px(ctx, x, y + 2, 16, 13, '#2B2233');
      px(ctx, x + 1, y + 3, 14, 11, '#A67242');
      px(ctx, x + 1, y + 3, 14, 1, '#C99660');
      px(ctx, x + 2, y + 5, 12, 8, '#543521');
      px(ctx, x + 3, y + 6, 10, 6, '#3D8235');
      px(ctx, x + 4, y + 7, 8, 4, '#56AB46');
      var blooms = [
        [3, 6, '#FF6B8B'], [6, 5, '#FFE066'], [10, 6, '#FFF6E0'],
        [4, 9, '#B35CE0'], [8, 8, '#FF6B8B'], [11, 9, '#FFE066'],
      ];
      blooms.forEach(function (bl) {
        px(ctx, x + bl[0], y + bl[1], 2, 2, bl[2]);
        px(ctx, x + bl[0], y + bl[1], 1, 1, '#FFFFFF');
      });
    },
  };

  // Building (in tiles) — layered shingles, timber walls, arched door, warm windows, hanging signs, chimney
  function paintBuilding(ctx, b) {
    var x = b.x * T;
    var y = b.y * T;
    var w = b.w * T;
    var h = b.h * T;
    var roofH = Math.floor(h * 0.46);
    var wallY = y + roofH - 2;
    var wallH = h - roofH + 2;
    var roofBase = b.roof || '#3A7BD5';
    var roofLo = b.roofLo || '#2B5EA8';
    var roofHi = b.roofHi || '#6FA3F2';
    var kind = b.kind || 'guild';

    // Soft layered ground shadow
    px(ctx, x + 3, y + h - 1, w + 4, 8, 'rgba(0,0,0,0.22)');
    px(ctx, x + 1, y + h, w + 2, 4, 'rgba(0,0,0,0.28)');

    // Walls outer border & warm plaster base
    px(ctx, x, wallY, w, wallH, '#2B2233');
    px(ctx, x + 2, wallY + 2, w - 4, wallH - 4, b.wall || '#F1E3C4');

    // Stone foundation plinth (bottom 6px)
    var plinthY = y + h - 7;
    px(ctx, x + 1, plinthY, w - 2, 7, '#2B2233');
    px(ctx, x + 2, plinthY + 1, w - 4, 5, '#7D8294');
    px(ctx, x + 2, plinthY + 1, w - 4, 1, '#9EA3B5');
    for (var sx0 = x + 10; sx0 < x + w - 4; sx0 += 10) {
      px(ctx, sx0, plinthY + 1, 1, 5, '#595D6E');
    }

    // Timber-framed beams & diagonal upper braces
    var timberDark = '#5C3B22';
    var timberHi = '#7D5332';
    // Corner posts
    px(ctx, x + 2, wallY + 2, 4, wallH - 9, timberDark);
    px(ctx, x + 3, wallY + 2, 1, wallH - 9, timberHi);
    px(ctx, x + w - 6, wallY + 2, 4, wallH - 9, timberDark);
    px(ctx, x + w - 5, wallY + 2, 1, wallH - 9, timberHi);
    // Mid vertical studs
    for (var i = 1; i < b.w; i++) {
      var bx = x + i * T - 1;
      if (bx > x + 6 && bx < x + w - 8 && Math.abs(bx - (x + w / 2)) > 10) {
        px(ctx, bx, wallY + 2, 3, wallH - 9, timberDark);
        px(ctx, bx + 1, wallY + 2, 1, wallH - 9, timberHi);
      }
    }
    // Mid horizontal crossbeam
    var beamY = wallY + Math.floor((wallH - 9) * 0.48);
    px(ctx, x + 2, beamY, w - 4, 3, timberDark);
    px(ctx, x + 2, beamY, w - 4, 1, timberHi);
    // Diagonal braces in top bays
    [x + 6, x + w - 12].forEach(function (brx, bi) {
      for (var d = 0; d < 6; d++) {
        px(ctx, bi === 0 ? brx + d : brx + 5 - d, wallY + 4 + d, 2, 2, timberDark);
      }
    });

    // Overhanging roof eaves shadow band on upper wall
    px(ctx, x + 2, wallY + 1, w - 4, 4, 'rgba(30,20,40,0.34)');

    // Brick chimney behind/on roof slope (matching b.chimney)
    if (b.chimney) {
      var chx = x + b.chimney.ox;
      var chy = y + b.chimney.oy;
      px(ctx, chx - 4, chy, 8, 12, '#2B2233');
      px(ctx, chx - 3, chy + 1, 6, 10, '#8A4E3C');
      px(ctx, chx - 3, chy + 1, 2, 10, '#AD6A52');
      px(ctx, chx - 3, chy + 4, 6, 1, '#5A3024');
      px(ctx, chx - 3, chy + 8, 6, 1, '#5A3024');
      px(ctx, chx - 5, chy - 2, 10, 3, '#2B2233');
      px(ctx, chx - 4, chy - 1, 8, 1, '#7D8294');
    }

    // Layered shingled roof
    for (var r = 0; r < roofH; r++) {
      var inset = Math.max(0, Math.floor((roofH - r) * 0.19));
      var rx = x - 5 + inset;
      var rw = w + 10 - inset * 2;
      var course = Math.floor(r / 4);
      var inCourse = r % 4;
      var rowCol = r === 0 ? '#2B2233' : inCourse === 3 ? roofLo : inCourse === 1 ? roofHi : roofBase;
      px(ctx, rx, y + r, rw, 1, rowCol);
      // Shingle outline edges
      px(ctx, rx, y + r, 1, 1, '#2B2233');
      px(ctx, rx + rw - 1, y + r, 1, 1, '#2B2233');
      // Staggered vertical shingle notches
      if (r > 1 && r < roofH - 2 && inCourse > 0) {
        var shift = (course % 2) * 3;
        for (var sx1 = rx + 3 + shift; sx1 < rx + rw - 2; sx1 += 6) {
          px(ctx, sx1, y + r, 1, 1, roofLo);
        }
      }
    }
    // Overhanging eaves trim
    px(ctx, x - 5, y + roofH - 3, w + 10, 3, '#2B2233');
    px(ctx, x - 4, y + roofH - 2, w + 8, 1, roofHi);

    // Raised ridge cap along roof top
    var topInset = Math.max(0, Math.floor(roofH * 0.19));
    px(ctx, x - 5 + topInset, y - 2, w + 10 - topInset * 2, 4, '#2B2233');
    px(ctx, x - 4 + topInset, y - 1, w + 8 - topInset * 2, 2, roofHi);
    if (kind === 'guild') {
      // Gold finials on Guild Hall ridge ends
      px(ctx, x - 4 + topInset, y - 4, 3, 4, '#2B2233');
      px(ctx, x - 3 + topInset, y - 3, 1, 2, '#FFE066');
      px(ctx, x + w + 1 - topInset, y - 4, 3, 4, '#2B2233');
      px(ctx, x + w + 2 - topInset, y - 3, 1, 2, '#FFE066');
    }

    // Arched wooden door with stone keystone trim & protruding steps
    var dcx = x + Math.floor(w / 2);
    var doorW = 14;
    var doorH = 21;
    var dx = dcx - Math.floor(doorW / 2);
    var dy = y + h - doorH;
    // Stone arch frame
    px(ctx, dx - 2, dy + 2, doorW + 4, doorH - 2, '#2B2233');
    px(ctx, dx - 1, dy, doorW + 2, 4, '#2B2233');
    px(ctx, dx - 1, dy + 3, doorW + 2, doorH - 3, '#8F95A8');
    px(ctx, dcx - 2, dy - 1, 4, 3, '#B8BECE');
    // Wooden arched door leaf
    px(ctx, dx + 1, dy + 2, doorW - 2, doorH - 2, '#54311B');
    px(ctx, dx + 2, dy + 1, doorW - 4, doorH - 1, '#7A4A2A');
    px(ctx, dx + 4, dy + 2, 1, doorH - 3, '#4A2B16');
    px(ctx, dx + 7, dy + 2, 1, doorH - 3, '#4A2B16');
    px(ctx, dx + 10, dy + 2, 1, doorH - 3, '#4A2B16');
    // Iron hinges & brass ring handle
    px(ctx, dx + 1, dy + 7, 3, 1, '#2B2233');
    px(ctx, dx + 1, dy + 14, 3, 1, '#2B2233');
    px(ctx, dx + 9, dy + 11, 2, 2, '#FFE066');
    px(ctx, dx + 10, dy + 11, 1, 1, '#FFF9CC');
    // Protruding stone steps
    px(ctx, dx - 2, y + h - 2, doorW + 4, 4, '#2B2233');
    px(ctx, dx - 1, y + h - 1, doorW + 2, 2, '#B0B5C6');
    px(ctx, dx - 1, y + h - 1, doorW + 2, 1, '#D5DAE8');

    // Warm glowing amber windows with shutters
    var wy = wallY + 7;
    var winXs = b.w >= 8 ? [x + 12, x + 32, x + w - 44, x + w - 24] : [x + 11, x + w - 23];
    winXs.forEach(function (wx) {
      if (Math.abs(wx + 6 - dcx) < 16) return;
      // Shutters
      px(ctx, wx - 3, wy, 2, 11, timberDark);
      px(ctx, wx + 13, wy, 2, 11, timberDark);
      // Frame + lintel/sill
      px(ctx, wx - 1, wy - 1, 14, 13, '#2B2233');
      px(ctx, wx - 2, wy - 2, 16, 2, timberHi);
      px(ctx, wx - 2, wy + 10, 16, 2, '#8F95A8');
      // Warm amber gradient panes
      px(ctx, wx, wy, 12, 10, '#D97A2B');
      px(ctx, wx + 1, wy + 1, 10, 8, '#FFBA42');
      px(ctx, wx + 2, wy + 2, 4, 3, '#FFF3A8');
      // Dark muntin crossbars
      px(ctx, wx + 5, wy, 2, 10, '#2B2233');
      px(ctx, wx, wy + 4, 12, 2, '#2B2233');
    });

    // Entrance wall-mounted iron lanterns (flanking door)
    [dx - 5, dx + doorW + 2].forEach(function (lx) {
      px(ctx, lx, dy + 6, 3, 5, '#2B2233');
      px(ctx, lx + 1, dy + 7, 1, 3, '#FFCC44');
      px(ctx, lx + 1, dy + 8, 1, 1, '#FFF9CC');
    });

    // Base doorway decor: potted flower planters or forge crate/coal pail
    if (kind === 'forge') {
      // Coal pail / supply box beside forge door
      px(ctx, dx - 14, y + h - 7, 8, 7, '#2B2233');
      px(ctx, dx - 13, y + h - 6, 6, 5, '#7A4A2A');
      px(ctx, dx - 13, y + h - 4, 6, 1, '#4A2B16');
      px(ctx, dx + doorW + 6, y + h - 6, 7, 6, '#2B2233');
      px(ctx, dx + doorW + 7, y + h - 5, 5, 4, '#4B505C');
      px(ctx, dx + doorW + 8, y + h - 6, 3, 2, '#FF6B2C');
    } else {
      // Terracotta potted flower planters flanking doorway
      [dx - 13, dx + doorW + 6].forEach(function (plx, pi) {
        px(ctx, plx, y + h - 6, 7, 6, '#2B2233');
        px(ctx, plx + 1, y + h - 5, 5, 4, '#B55B3A');
        px(ctx, plx + 1, y + h - 5, 5, 1, '#D47B57');
        px(ctx, plx + 1, y + h - 9, 5, 4, '#3D8235');
        px(ctx, plx + 2, y + h - 10, 2, 2, pi === 0 ? '#FF6B8B' : '#FFE066');
        px(ctx, plx + 4, y + h - 9, 2, 2, '#FFF6E0');
      });
    }

    // Role-specific hanging shop sign on iron bracket
    var hbx = x + w - 12;
    var hby = wallY + 4;
    px(ctx, hbx, hby, 12, 2, '#2B2233');
    px(ctx, hbx + 10, hby + 2, 1, 2, '#2B2233');
    px(ctx, hbx + 5, hby + 3, 11, 11, '#2B2233');
    px(ctx, hbx + 6, hby + 4, 9, 9, '#5C3B22');
    if (kind === 'forge') {
      // Anvil emblem
      px(ctx, hbx + 7, hby + 6, 7, 2, '#CBD5E1');
      px(ctx, hbx + 9, hby + 8, 3, 2, '#94A3B8');
      px(ctx, hbx + 8, hby + 10, 5, 2, '#CBD5E1');
    } else if (kind === 'tavern') {
      // Glowing potion flask emblem
      px(ctx, hbx + 9, hby + 5, 3, 2, '#E2E8F0');
      px(ctx, hbx + 8, hby + 7, 5, 4, '#4ADE80');
      px(ctx, hbx + 9, hby + 8, 1, 2, '#DCFCE7');
    } else if (kind === 'guild') {
      // Heraldic shield/guild crest emblem
      px(ctx, hbx + 8, hby + 5, 5, 5, '#F5C542');
      px(ctx, hbx + 9, hby + 10, 3, 2, '#D49E24');
      px(ctx, hbx + 10, hby + 6, 1, 4, '#3A7BD5');
      px(ctx, hbx + 9, hby + 7, 3, 1, '#3A7BD5');
    } else {
      // Wax-sealed scroll crest emblem
      px(ctx, hbx + 8, hby + 5, 5, 7, '#F4EBD3');
      px(ctx, hbx + 7, hby + 5, 7, 1, '#C9A76E');
      px(ctx, hbx + 7, hby + 11, 7, 1, '#C9A76E');
      px(ctx, hbx + 9, hby + 8, 3, 2, '#E6482E');
    }

    // Sign plate centered cleanly above the eaves
    if (b.label) {
      ctx.font = 'bold 9px monospace';
      var tw = Math.ceil(ctx.measureText(b.label).width) + 8;
      var sx = x + Math.floor(w / 2 - tw / 2);
      var sy = y + roofH - 14;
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
