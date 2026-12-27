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

  var MAX_LEVEL = 50;
  var MAX_SKILL_RANK = 5;

  function expToNext(lv) {
    return Math.round(55 * Math.pow(lv, 1.55));
  }

  function expectedPlayerDps(lv) {
    var prim = 7 + lv * 2.1;
    var wp = 8 + Math.min(10, (lv - 1) * 0.22) * 6;
    var atk = wp + prim * 2.25 + lv * 1.55;
    var spd = 1 + Math.min(1.0, (4 + lv * 0.45) * 0.018);
    var crit = 1 + Math.min(0.45, 0.06 + lv * 0.006);
    return (atk * spd * crit * 1.12) / 0.45;
  }

  function monsterStats(def, level) {
    var lv = Math.max(1, Math.min(MAX_LEVEL, level));
    var hp = Math.round(expectedPlayerDps(lv) * 2.0 * (def.hpMult || 1));
    var atk = Math.round((10 + lv * 2.4) * (def.atkMult || 1));
    var exp = Math.round((14 + lv * 8 + Math.pow(lv, 1.45) * 2.2) * (def.expMult || 1) * 1.25);
    var goldBase = (4 + lv * 2.8) * (def.goldMult || 1) * 1.25;
    return {
      level: lv,
      hp: Math.max(20, hp),
      atk: Math.max(4, atk),
      exp: Math.max(10, exp),
      gold: [Math.max(2, Math.round(goldBase * 0.75)), Math.max(4, Math.round(goldBase * 1.25))],
    };
  }

  function bossStats(def) {
    var lv = def.level || 10;
    var hp = Math.round(expectedPlayerDps(lv) * 13 * (def.hpMult || 1));
    var atk = Math.round((12 + lv * 2.6) * (def.atkMult || 1));
    var exp = Math.round((160 + lv * 36 + Math.pow(lv, 1.5) * 8) * 1.25);
    var goldBase = (70 + lv * 24) * 1.25;
    return {
      level: lv,
      hp: hp,
      atk: atk,
      exp: exp,
      gold: [Math.round(goldBase * 0.85), Math.round(goldBase * 1.15)],
    };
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

  // Monster archetypes. Scaled dynamically by individual level via monsterStats().
  var MONSTERS = {
    slime: { id: 'slime', name: 'Moss Slime', sprite: 'slime', ai: 'hopper', lvRange: [2, 4], hpMult: 0.8, atkMult: 0.9, expMult: 0.9, goldMult: 0.9, speed: 38, radius: 6 },
    shaman: { id: 'shaman', name: 'Sprout Shaman', sprite: 'shaman', ai: 'ranged', lvRange: [5, 7], hpMult: 0.72, atkMult: 1.0, expMult: 1.0, goldMult: 1.0, speed: 30, radius: 6, shot: { speed: 92, color: '#7CD957' } },
    boar: { id: 'boar', name: 'Thorn Boar', sprite: 'boar', ai: 'charger', lvRange: [7, 9], hpMult: 1.1, atkMult: 1.15, expMult: 1.15, goldMult: 1.15, speed: 34, radius: 7 },
    bat: { id: 'bat', name: 'Dusk Bat', sprite: 'bat', ai: 'chaser', lvRange: [11, 15], hpMult: 0.72, atkMult: 0.92, expMult: 0.92, goldMult: 0.95, speed: 62, radius: 6 },
    wisp: { id: 'wisp', name: 'Aether Wisp', sprite: 'wisp', ai: 'ranged', lvRange: [16, 20], hpMult: 0.8, atkMult: 1.05, expMult: 1.05, goldMult: 1.05, speed: 42, radius: 6, shot: { speed: 105, color: '#7FE3F0' } },
    golem: { id: 'golem', name: 'Rune Golem', sprite: 'golem', ai: 'slammer', lvRange: [20, 24], hpMult: 1.25, atkMult: 1.25, expMult: 1.25, goldMult: 1.25, speed: 24, radius: 8 },
    imp: { id: 'imp', name: 'Cinder Imp', sprite: 'imp', ai: 'ranged', lvRange: [27, 34], hpMult: 0.78, atkMult: 1.05, expMult: 1.0, goldMult: 1.05, speed: 44, radius: 6, shot: { speed: 118, color: '#FF8A3D' } },
    hound: { id: 'hound', name: 'Ember Hound', sprite: 'hound', ai: 'chaser', lvRange: [35, 42], hpMult: 0.95, atkMult: 1.12, expMult: 1.12, goldMult: 1.12, speed: 66, radius: 6 },
    obsidian: { id: 'obsidian', name: 'Obsidian Ram', sprite: 'boar', tint: 'obsidian', ai: 'charger', lvRange: [42, 48], hpMult: 1.25, atkMult: 1.28, expMult: 1.25, goldMult: 1.25, speed: 38, radius: 7 },
  };

  var BOSSES = {
    mossking: { id: 'mossking', name: 'King Moss Slime', sprite: 'slime', scale: 3, level: 10, hpMult: 0.95, atkMult: 1.05, speed: 30, shards: 3, radius: 18, patterns: ['jumpSlam', 'radial', 'summon'], minion: 'slime', color: '#7CD957' },
    warden: { id: 'warden', name: 'Aether Warden', sprite: 'golem', tint: 'aether', scale: 3, level: 25, hpMult: 1.08, atkMult: 1.15, speed: 28, shards: 6, radius: 20, patterns: ['circleRain', 'laserCross', 'teleport', 'radial'], minion: 'wisp', color: '#7FE3F0' },
    wyrm: { id: 'wyrm', name: 'Ignis Wyrmlord', sprite: 'dragon', scale: 3, level: 50, hpMult: 1.2, atkMult: 1.25, speed: 34, shards: 10, radius: 20, patterns: ['cone', 'charge', 'circleRain', 'radial', 'summon'], minion: 'imp', color: '#FF6B2C' },
  };

  var ZONES = {
    town: {
      id: 'town', name: 'Sunhaven Plaza', thai: 'ลานเมืองซันเฮเวน', w: 44, h: 32, theme: 'town', safe: true, rec: 0,
    },
    meadow: {
      id: 'meadow', name: 'Verdant Meadow', thai: 'ทุ่งหญ้าเขียวขจี', w: 64, h: 48, theme: 'meadow', rec: 1, minLv: 1, maxLv: 10, mult: 1,
      monsters: [['slime', 5], ['shaman', 3], ['boar', 3]], count: 16, boss: 'mossking', bgm: 'meadow',
    },
    ruins: {
      id: 'ruins', name: 'Moonlit Ruins', thai: 'ซากปรักหักพังแสงจันทร์', w: 64, h: 48, theme: 'ruins', rec: 10, minLv: 10, maxLv: 25, mult: 2.6,
      monsters: [['bat', 4], ['wisp', 3], ['golem', 3]], count: 18, boss: 'warden', bgm: 'ruins',
    },
    spire: {
      id: 'spire', name: 'Ember Spire', thai: 'หอคอยเพลิงอัคคี', w: 64, h: 48, theme: 'spire', rec: 25, minLv: 25, maxLv: 50, mult: 5.2,
      monsters: [['imp', 4], ['hound', 3], ['obsidian', 3]], count: 20, boss: 'wyrm', bgm: 'spire',
    },
  };
  var ZONE_ORDER = ['meadow', 'ruins', 'spire'];

  // Quest chain
  var QUESTS = [
    { id: 'q1', title: 'เมือกเขียวรุกทุ่ง', desc: 'กำจัด Moss Slime ในทุ่งหญ้าเขียวขจี', zone: 'meadow', goals: [{ kind: 'kill', target: 'slime', count: 8 }], reward: { exp: 115, gold: 100, shards: 1, potions: 2 } },
    { id: 'q2', title: 'ปราบผู้บุกรุกป่า', desc: 'จัดการ Thorn Boar และ Sprout Shaman ที่ป่วนทุ่งหญ้า', zone: 'meadow', goals: [{ kind: 'kill', target: 'boar', count: 5 }, { kind: 'kill', target: 'shaman', count: 4 }], reward: { exp: 380, gold: 240, shards: 2, potions: 2 } },
    { id: 'q3', title: 'ราชาเมือกมอส', desc: 'บุกแท่นบูชาทางเหนือของทุ่งหญ้าแล้วโค่น King Moss Slime', zone: 'meadow', goals: [{ kind: 'boss', target: 'mossking', count: 1 }], reward: { exp: 900, gold: 480, shards: 3, potions: 3 } },
    { id: 'q4', title: 'เสียงกระซิบในซากปรัก', desc: 'สำรวจซากปรักหักพังแสงจันทร์และกำจัดมอนสเตอร์ 14 ตัว', zone: 'ruins', goals: [{ kind: 'zoneKill', target: 'ruins', count: 14 }], reward: { exp: 2600, gold: 900, shards: 4, potions: 3 } },
    { id: 'q5', title: 'ผู้พิทักษ์อีเธอร์', desc: 'ทำลาย Aether Warden ผู้คุมแท่นศิลารูน', zone: 'ruins', goals: [{ kind: 'boss', target: 'warden', count: 1 }], reward: { exp: 5200, gold: 1600, shards: 6, potions: 4 } },
    { id: 'q6', title: 'เปลวเพลิงแห่งยอดหอคอย', desc: 'ฝ่าศัตรู 12 ตัวในหอคอยเพลิงและโค่น Ignis Wyrmlord', zone: 'spire', goals: [{ kind: 'zoneKill', target: 'spire', count: 12 }, { kind: 'boss', target: 'wyrm', count: 1 }], reward: { exp: 14000, gold: 3800, shards: 10, potions: 5 } },
  ];

  function bountyFor(level) {
    var zone = level >= 25 ? 'spire' : level >= 10 ? 'ruins' : 'meadow';
    return {
      id: 'bounty',
      title: 'ค่าหัวกิลด์: ' + ZONES[zone].name,
      desc: 'กำจัดมอนสเตอร์ 20 ตัวใน ' + ZONES[zone].thai + ' (ทำซ้ำได้)',
      zone: zone,
      repeatable: true,
      goals: [{ kind: 'zoneKill', target: zone, count: 20 }],
      reward: { exp: Math.round(expToNext(level) * 0.35 * 1.25), gold: Math.round((80 + level * 42) * 1.25), shards: 2 + Math.floor(level / 6), potions: 1 },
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
    monsterStats: monsterStats,
    bossStats: bossStats,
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
