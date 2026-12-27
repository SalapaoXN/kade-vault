/* SUNHAVEN CHRONICLES — game data & formulas (window.SunData) */
(function (global) {
  'use strict';

  var SAVE_VERSION = 1;

  var CLASSES = {
    knight: {
      id: 'knight',
      name: 'Aegis Knight',
      thai: 'อัศวินโล่สุริยะ',
      role: 'ระยะประชิด • ถึก • กวาดศัตรูรอบตัว',
      color: '#E6482E',
      bonus: { str: 3, agi: 0, int: 0, vit: 3 },
      hpBase: 120,
      mpBase: 30,
      defBase: 6,
      attack: { type: 'melee', range: 28, arc: 1.9, cd: 0.46, mult: 1.0 },
      skills: ['whirlwind', 'aegis', 'sunbreaker'],
    },
    mage: {
      id: 'mage',
      name: 'Astral Mage',
      thai: 'จอมเวทดวงดาว',
      role: 'ระยะไกล • เวทแรง • ควบคุมฝูง',
      color: '#3A7BD5',
      bonus: { str: 0, agi: 1, int: 5, vit: 0 },
      hpBase: 85,
      mpBase: 60,
      defBase: 2,
      attack: { type: 'bolt', speed: 210, cd: 0.52, mult: 1.0, life: 0.9 },
      skills: ['frostnova', 'starfall', 'blink'],
    },
    ranger: {
      id: 'ranger',
      name: 'Gale Ranger',
      thai: 'นักธนูวายุ',
      role: 'ระยะไกล • คริติคอลสูง • คล่องตัว',
      color: '#3FA34D',
      bonus: { str: 1, agi: 5, int: 0, vit: 0 },
      hpBase: 95,
      mpBase: 40,
      defBase: 3,
      attack: { type: 'arrow', speed: 300, cd: 0.36, mult: 0.82, life: 0.75 },
      skills: ['volley', 'windtrap', 'barrage'],
    },
  };

  var SKILLS = {
    whirlwind: { id: 'whirlwind', name: 'Whirlwind', thai: 'พายุดาบหมุน', unlock: 1, mp: 12, cd: 5, power: 0.9, desc: 'หมุนดาบรอบตัว 3 จังหวะ โจมตีศัตรูทุกตัวในรัศมี' },
    aegis: { id: 'aegis', name: 'Aegis Ward', thai: 'โล่สุริยะ', unlock: 3, mp: 18, cd: 14, power: 0, desc: 'ลดความเสียหายที่ได้รับ 65% และฟื้น HP 12% เป็นเวลา 4 วินาที' },
    sunbreaker: { id: 'sunbreaker', name: 'Sunbreaker', thai: 'ทุบพสุธาสุริยัน', unlock: 6, mp: 26, cd: 10, power: 2.6, desc: 'กระโดดไปข้างหน้าแล้วทุบพื้น สร้างความเสียหายวงกว้างและทำให้มึนงง' },
    frostnova: { id: 'frostnova', name: 'Frost Nova', thai: 'วงแหวนน้ำแข็ง', unlock: 1, mp: 14, cd: 6, power: 1.2, desc: 'ระเบิดน้ำแข็งรอบตัว สร้างความเสียหายและทำให้ศัตรูช้าลง 50%' },
    starfall: { id: 'starfall', name: 'Starfall', thai: 'ดาวตกถล่ม', unlock: 3, mp: 24, cd: 9, power: 2.2, desc: 'เรียกอุกกาบาตลงใส่ศัตรูใกล้เคียง จำนวนลูกเพิ่มตามระดับสกิล' },
    blink: { id: 'blink', name: 'Astral Blink', thai: 'วาร์ปดวงดาว', unlock: 6, mp: 16, cd: 7, power: 1.5, desc: 'เทเลพอร์ตไปข้างหน้าพร้อมระเบิดพลังดวงดาว อมตะชั่วขณะ' },
    volley: { id: 'volley', name: 'Arrow Volley', thai: 'ห่าธนูพัด', unlock: 1, mp: 12, cd: 5, power: 0.85, desc: 'ยิงธนูกระจายรูปพัด จำนวนลูกเพิ่มตามระดับสกิล' },
    windtrap: { id: 'windtrap', name: 'Gale Snare', thai: 'กับดักลมหมุน', unlock: 3, mp: 18, cd: 10, power: 0.35, desc: 'วางพายุหมุนที่ดูดศัตรูเข้ากลางและสร้างความเสียหายต่อเนื่อง 4 วินาที' },
    barrage: { id: 'barrage', name: 'Storm Barrage', thai: 'พายุลูกศร', unlock: 6, mp: 28, cd: 14, power: 0.7, desc: 'ยิงธนูอัตโนมัติรัวเร็วใส่ศัตรูใกล้สุดเป็นเวลา 2.2 วินาที' },
  };

  var STAT_INFO = {
    str: { label: 'STR', thai: 'พลังกาย', desc: 'เพิ่มพลังโจมตีกายภาพ (อัศวิน) และพลังธนูเล็กน้อย' },
    agi: { label: 'AGI', thai: 'ความคล่อง', desc: 'เพิ่มคริติคอล ความเร็วโจมตี และความเร็วเคลื่อนที่' },
    int: { label: 'INT', thai: 'สติปัญญา', desc: 'เพิ่มพลังเวท MP สูงสุด และพลังสกิลทุกอาชีพ' },
    vit: { label: 'VIT', thai: 'ความอึด', desc: 'เพิ่ม HP สูงสุดและพลังป้องกัน' },
  };

  var MAX_LEVEL = 30;
  var MAX_SKILL_RANK = 5;

  function expToNext(lv) {
    return Math.round(50 * Math.pow(lv, 1.6));
  }

  function weaponPower(forgeLv) {
    var p = 8 + forgeLv * 5;
    if (forgeLv > 5) p += (forgeLv - 5) * 4;
    return p;
  }

  function totalStats(save) {
    var cls = CLASSES[save.classId];
    var a = save.stats;
    return {
      str: 4 + cls.bonus.str + a.str,
      agi: 4 + cls.bonus.agi + a.agi,
      int: 4 + cls.bonus.int + a.int,
      vit: 4 + cls.bonus.vit + a.vit,
    };
  }

  function derive(save) {
    var cls = CLASSES[save.classId];
    var s = totalStats(save);
    var lv = save.level;
    var wp = weaponPower(save.forge || 0);
    var relic = save.activeRelic || null;
    var crit = 0.05 + s.agi * 0.007 + (cls.id === 'ranger' ? 0.06 : 0) + (relic === 'ignis_fang' ? 0.12 : 0);
    var atk;
    if (cls.id === 'knight') atk = wp + s.str * 2.4 + lv * 1.6;
    else if (cls.id === 'mage') atk = wp + s.int * 2.5 + lv * 1.5;
    else atk = wp + s.agi * 1.7 + s.str * 0.8 + lv * 1.5;
    var skillAtk = atk * (1 + s.int * 0.012);
    var maxHp = Math.round(cls.hpBase + s.vit * 14 + lv * 10);
    if (relic === 'moss_crown') maxHp = Math.round(maxHp * 1.15);
    var mpRegen = 1.2 + s.int * 0.12;
    if (relic === 'aether_core') mpRegen *= 1.2;
    var d = {
      stats: s,
      maxHp: maxHp,
      maxMp: Math.round(cls.mpBase + s.int * 7 + lv * 3),
      def: Math.round((cls.defBase + s.vit * 1.4 + lv * 0.8) * 10) / 10,
      crit: Math.min(0.75, crit),
      critMult: 1.7 + (relic === 'ignis_fang' ? 0.2 : 0),
      cdMult: relic === 'aether_core' ? 0.85 : 1,
      atkSpeed: 1 + s.agi * 0.018,
      move: 74 * (1 + Math.min(0.35, s.agi * 0.006)),
      atk: Math.round(atk),
      skillAtk: Math.round(skillAtk),
      mpRegen: mpRegen,
      weapon: wp,
    };
    d.power = Math.round(d.atk * 4 + d.maxHp * 0.6 + d.def * 6 + d.crit * 400 + lv * 25);
    return d;
  }

  function skillRankPower(rank) {
    return 1 + (rank - 1) * 0.2;
  }
  function skillRankCd(base, rank) {
    return base * (1 - (rank - 1) * 0.08);
  }

  var FORGE_RATES = [1, 1, 1, 0.95, 0.85, 0.75, 0.65, 0.55, 0.45, 0.38];
  var FORGE_MAX = 10;
  function forgeCost(lv) {
    return {
      gold: Math.round(40 * Math.pow(lv + 1, 1.7)),
      shards: lv < 2 ? 0 : lv - 1,
      rate: FORGE_RATES[lv] != null ? FORGE_RATES[lv] : 0.3,
    };
  }
  function forgeTier(lv) {
    if (lv >= 9) return { name: 'Legendary', thai: 'ตำนาน', color: '#F5A623' };
    if (lv >= 6) return { name: 'Epic', thai: 'มหากาพย์', color: '#B35CE0' };
    if (lv >= 3) return { name: 'Rare', thai: 'หายาก', color: '#3A7BD5' };
    if (lv >= 1) return { name: 'Uncommon', thai: 'ดี', color: '#3FA34D' };
    return { name: 'Common', thai: 'ธรรมดา', color: '#9AA0A6' };
  }
  var WEAPON_NAMES = { knight: 'Sunsteel Blade', mage: 'Starwood Staff', ranger: 'Galewind Bow' };

  // Monster archetypes. hp/atk scaled by zone mult.
  var MONSTERS = {
    slime: { id: 'slime', name: 'Moss Slime', sprite: 'slime', ai: 'hopper', hp: 34, atk: 7, speed: 38, exp: 9, gold: [2, 5], radius: 6 },
    boar: { id: 'boar', name: 'Thorn Boar', sprite: 'boar', ai: 'charger', hp: 52, atk: 10, speed: 34, exp: 13, gold: [3, 7], radius: 7 },
    shaman: { id: 'shaman', name: 'Sprout Shaman', sprite: 'shaman', ai: 'ranged', hp: 30, atk: 8, speed: 30, exp: 12, gold: [3, 6], radius: 6, shot: { speed: 90, color: '#7CD957' } },
    wisp: { id: 'wisp', name: 'Aether Wisp', sprite: 'wisp', ai: 'ranged', hp: 40, atk: 9, speed: 42, exp: 14, gold: [4, 8], radius: 6, shot: { speed: 100, color: '#7FE3F0' } },
    golem: { id: 'golem', name: 'Rune Golem', sprite: 'golem', ai: 'slammer', hp: 95, atk: 14, speed: 24, exp: 20, gold: [6, 11], radius: 8 },
    bat: { id: 'bat', name: 'Dusk Bat', sprite: 'bat', ai: 'chaser', hp: 28, atk: 8, speed: 62, exp: 11, gold: [3, 6], radius: 6 },
    imp: { id: 'imp', name: 'Cinder Imp', sprite: 'imp', ai: 'ranged', hp: 44, atk: 10, speed: 44, exp: 16, gold: [5, 9], radius: 6, shot: { speed: 115, color: '#FF8A3D' } },
    obsidian: { id: 'obsidian', name: 'Obsidian Ram', sprite: 'boar', tint: 'obsidian', ai: 'charger', hp: 80, atk: 15, speed: 38, exp: 19, gold: [6, 11], radius: 7 },
    hound: { id: 'hound', name: 'Ember Hound', sprite: 'hound', ai: 'chaser', hp: 50, atk: 12, speed: 66, exp: 15, gold: [5, 9], radius: 6 },
  };

  var BOSSES = {
    mossking: { id: 'mossking', name: 'King Moss Slime', sprite: 'slime', scale: 3, hp: 900, atk: 14, speed: 30, exp: 260, gold: [120, 160], shards: 3, radius: 18, patterns: ['jumpSlam', 'radial', 'summon'], minion: 'slime', color: '#7CD957' },
    warden: { id: 'warden', name: 'Aether Warden', sprite: 'golem', tint: 'aether', scale: 3, hp: 2600, atk: 22, speed: 28, exp: 720, gold: [320, 420], shards: 6, radius: 20, patterns: ['circleRain', 'laserCross', 'teleport', 'radial'], minion: 'wisp', color: '#7FE3F0' },
    wyrm: { id: 'wyrm', name: 'Ignis Wyrmlord', sprite: 'dragon', scale: 3, hp: 5200, atk: 30, speed: 34, exp: 1600, gold: [700, 900], shards: 10, radius: 20, patterns: ['cone', 'charge', 'circleRain', 'radial', 'summon'], minion: 'imp', color: '#FF6B2C' },
  };

  var ZONES = {
    town: {
      id: 'town', name: 'Sunhaven Plaza', thai: 'ลานเมืองซันเฮเวน', w: 44, h: 32, theme: 'town', safe: true, rec: 0,
    },
    meadow: {
      id: 'meadow', name: 'Verdant Meadow', thai: 'ทุ่งหญ้าเขียวขจี', w: 64, h: 48, theme: 'meadow', rec: 1, mult: 1,
      monsters: [['slime', 5], ['boar', 3], ['shaman', 2]], count: 16, boss: 'mossking', bgm: 'meadow',
    },
    ruins: {
      id: 'ruins', name: 'Moonlit Ruins', thai: 'ซากปรักหักพังแสงจันทร์', w: 64, h: 48, theme: 'ruins', rec: 5, mult: 2.6,
      monsters: [['wisp', 3], ['golem', 2], ['bat', 4]], count: 18, boss: 'warden', bgm: 'ruins',
    },
    spire: {
      id: 'spire', name: 'Ember Spire', thai: 'หอคอยเพลิงอัคคี', w: 64, h: 48, theme: 'spire', rec: 9, mult: 5.2,
      monsters: [['imp', 3], ['obsidian', 2], ['hound', 3]], count: 20, boss: 'wyrm', bgm: 'spire',
    },
  };
  var ZONE_ORDER = ['meadow', 'ruins', 'spire'];

  // Quest chain
  var QUESTS = [
    { id: 'q1', title: 'เมือกเขียวรุกทุ่ง', desc: 'กำจัด Moss Slime ในทุ่งหญ้าเขียวขจี', zone: 'meadow', goals: [{ kind: 'kill', target: 'slime', count: 8 }], reward: { exp: 90, gold: 80, shards: 1, potions: 2 } },
    { id: 'q2', title: 'ปราบผู้บุกรุกป่า', desc: 'จัดการ Thorn Boar และ Sprout Shaman ที่ป่วนทุ่งหญ้า', zone: 'meadow', goals: [{ kind: 'kill', target: 'boar', count: 5 }, { kind: 'kill', target: 'shaman', count: 4 }], reward: { exp: 180, gold: 140, shards: 2, potions: 2 } },
    { id: 'q3', title: 'ราชาเมือกมอส', desc: 'บุกแท่นบูชาทางเหนือของทุ่งหญ้าแล้วโค่น King Moss Slime', zone: 'meadow', goals: [{ kind: 'boss', target: 'mossking', count: 1 }], reward: { exp: 300, gold: 260, shards: 3, potions: 3 } },
    { id: 'q4', title: 'เสียงกระซิบในซากปรัก', desc: 'สำรวจซากปรักหักพังแสงจันทร์และกำจัดมอนสเตอร์ 14 ตัว', zone: 'ruins', goals: [{ kind: 'zoneKill', target: 'ruins', count: 14 }], reward: { exp: 520, gold: 380, shards: 3, potions: 3 } },
    { id: 'q5', title: 'ผู้พิทักษ์อีเธอร์', desc: 'ทำลาย Aether Warden ผู้คุมแท่นศิลารูน', zone: 'ruins', goals: [{ kind: 'boss', target: 'warden', count: 1 }], reward: { exp: 900, gold: 700, shards: 5, potions: 4 } },
    { id: 'q6', title: 'เปลวเพลิงแห่งยอดหอคอย', desc: 'ฝ่าศัตรู 12 ตัวในหอคอยเพลิงและโค่น Ignis Wyrmlord', zone: 'spire', goals: [{ kind: 'zoneKill', target: 'spire', count: 12 }, { kind: 'boss', target: 'wyrm', count: 1 }], reward: { exp: 2000, gold: 1500, shards: 8, potions: 5 } },
  ];

  function bountyFor(level) {
    var zone = level >= 9 ? 'spire' : level >= 5 ? 'ruins' : 'meadow';
    return {
      id: 'bounty',
      title: 'ค่าหัวกิลด์: ' + ZONES[zone].name,
      desc: 'กำจัดมอนสเตอร์ 20 ตัวใน ' + ZONES[zone].thai + ' (ทำซ้ำได้)',
      zone: zone,
      repeatable: true,
      goals: [{ kind: 'zoneKill', target: zone, count: 20 }],
      reward: { exp: Math.round(expToNext(level) * 0.35), gold: 60 + level * 30, shards: 2 + Math.floor(level / 4), potions: 1 },
    };
  }

  var ACHIEVEMENTS = [
    { id: 'first_quest', title: 'FIRST CONTRACT', description: 'ส่งเควสต์แรกให้ Quest Keeper สำเร็จ' },
    { id: 'level_5', title: 'RISING HERO', description: 'อัปเลเวลตัวละครถึง Lv.5' },
    { id: 'slime_king', title: 'MOSS CROWN BREAKER', description: 'ปราบ King Moss Slime' },
    { id: 'aether_warden', title: 'RUNE SHATTER', description: 'ปราบ Aether Warden' },
    { id: 'wyrmlord', title: 'DRAGONFALL', description: 'ปราบ Ignis Wyrmlord บอสแห่งหอคอยเพลิง' },
    { id: 'legendary_forge', title: 'MASTER SMITH', description: 'ตีบวกอาวุธถึง +6 (ระดับ Epic)' },
  ];

  var NPC_LINES = {
    guild: ['ยินดีต้อนรับสู่กิลด์ซันเฮเวน! ที่นี่เปลี่ยนอาชีพและรีเซ็ตสเตตัสได้', 'นักผจญภัยที่ดี ต้องรู้จักปรับตัวตามศัตรู'],
    smith: ['ค้อนของข้าพร้อมแล้ว! เอาอาวุธมาตีบวกกันเถอะ', 'Aether Shard หาได้จากมอนสเตอร์และบอส ยิ่งบวกสูงยิ่งต้องใช้มาก'],
    quest: ['มีงานให้ทำเสมอสำหรับคนกล้า', 'ทำเควสต์หลักจบแล้ว ยังมีค่าหัวกิลด์ทำซ้ำได้นะ'],
    portal: ['ประตูมิติพร้อมพาเจ้าไปทุกที่ที่เคยปลดล็อก', 'แนะนำให้เลเวลถึงระดับแนะนำก่อนบุกพื้นที่ใหม่'],
    healer: ['ข้าชื่อ Lyra นักบวชแห่งแสง จ้างข้าไปด้วยสิ ข้าจะคอยรักษาให้', 'บาดเจ็บหรือ? น้ำพุกลางเมืองฟื้นพลังให้ฟรีนะ'],
    tank: ['Bram นักรบเกราะหนัก! จ้างข้าไปช่วยรับดาเมจได้เลย', 'ข้าจะยืนขวางระหว่างเจ้ากับเขี้ยวเล็บพวกมันเอง'],
  };

  var WANDERERS = [
    { name: 'Kaito', classId: 'knight', title: 'Lv.12' },
    { name: 'Mira', classId: 'mage', title: 'Lv.9' },
    { name: 'Thane', classId: 'ranger', title: 'Lv.15' },
    { name: 'Pim', classId: 'mage', title: 'Lv.4' },
  ];

  var CHAT_LINES = [
    'ใครไปตีราชาเมือกบ้าง ชวนด้วย~',
    'เพิ่งตีบวกอาวุธ +5 ติดแล้ว ฟินมาก',
    'Ruins ตอนกลางคืนบรรยากาศดีจัง',
    'ขาย Aether Shard ราคาถูกจ้า (ล้อเล่น)',
    'Frost Nova + Starfall คอมโบโคตรโหด',
    'Aegis Knight สาย VIT ถึกจนบอสร้องไห้',
    'ใครรู้วิธีหลบเลเซอร์ Warden บ้าง',
    'แวะน้ำพุก่อนออกล่าทุกครั้งนะทุกคน',
    'Gale Ranger คริติคอลแตกเป็นพันเลย',
    'ไปหอคอยเพลิงต้องอย่างต่ำ Lv.9 นะ',
    'พึ่งได้ Achievement DRAGONFALL ร้องไห้',
    'Lyra ฮีลเก่งกว่าเพื่อนผมอีก 555',
  ];

  var COMPANIONS = {
    healer: { id: 'healer', name: 'Lyra', role: 'Healer', classId: 'mage', cost: 60, color: '#F2D16B' },
    tank: { id: 'tank', name: 'Bram', role: 'Guardian', classId: 'knight', cost: 60, color: '#8A6A4A' },
  };

  function newSave(name, classId) {
    var ranks = {};
    Object.keys(CLASSES).forEach(function (k) {
      ranks[k] = {};
      CLASSES[k].skills.forEach(function (s) {
        ranks[k][s] = 0;
      });
    });
    ranks[classId][CLASSES[classId].skills[0]] = 1;
    return {
      version: SAVE_VERSION,
      name: name,
      classId: classId,
      level: 1,
      exp: 0,
      gold: 60,
      shards: 0,
      potions: 3,
      stats: { str: 0, agi: 0, int: 0, vit: 0 },
      skillRanks: ranks,
      forge: 0,
      questIndex: 0,
      quest: null,
      bounty: null,
      bossKills: {},
      unlockedZones: ['meadow'],
      companion: null,
      relics: [],
      activeRelic: null,
      totalKills: 0,
      playTime: 0,
      created: Date.now(),
    };
  }

  var RELICS = {
    moss_crown: {
      id: 'moss_crown',
      bossId: 'mossking',
      name: 'Moss Crown',
      thai: 'มงกุฎมอส',
      desc: '+15% HP สูงสุด & ฟื้น HP ระหว่างต่อสู้',
      color: '#3FA34D',
    },
    aether_core: {
      id: 'aether_core',
      bossId: 'warden',
      name: 'Aether Core',
      thai: 'แกนอีเธอร์',
      desc: '-15% คูลดาวน์สกิล & +20% ฟื้น MP',
      color: '#7FE3F0',
    },
    ignis_fang: {
      id: 'ignis_fang',
      bossId: 'wyrm',
      name: 'Ignis Fang',
      thai: 'เขี้ยวอัคคี',
      desc: '+12% คริติคอล & +20% แรงคริติคอล',
      color: '#FF7A2C',
    },
  };
  var RELIC_ORDER = ['moss_crown', 'aether_core', 'ignis_fang'];

  global.SunData = {
    SAVE_VERSION: SAVE_VERSION,
    CLASSES: CLASSES,
    SKILLS: SKILLS,
    STAT_INFO: STAT_INFO,
    MAX_LEVEL: MAX_LEVEL,
    MAX_SKILL_RANK: MAX_SKILL_RANK,
    expToNext: expToNext,
    weaponPower: weaponPower,
    totalStats: totalStats,
    derive: derive,
    skillRankPower: skillRankPower,
    skillRankCd: skillRankCd,
    FORGE_MAX: FORGE_MAX,
    forgeCost: forgeCost,
    forgeTier: forgeTier,
    WEAPON_NAMES: WEAPON_NAMES,
    MONSTERS: MONSTERS,
    BOSSES: BOSSES,
    ZONES: ZONES,
    ZONE_ORDER: ZONE_ORDER,
    QUESTS: QUESTS,
    bountyFor: bountyFor,
    ACHIEVEMENTS: ACHIEVEMENTS,
    NPC_LINES: NPC_LINES,
    WANDERERS: WANDERERS,
    CHAT_LINES: CHAT_LINES,
    COMPANIONS: COMPANIONS,
    RELICS: RELICS,
    RELIC_ORDER: RELIC_ORDER,
    newSave: newSave,
  };
})(window);
