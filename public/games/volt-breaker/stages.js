/**
 * Volt Breaker DX — Deterministic Seeded PRNG, 5 Handcrafted Stages,
 * Endless Overdrive Generator, and Upgrade Card Pool
 */
(function initVoltStages(global) {
  'use strict';

  function hashSeed(str) {
    var h = 2166136261 >>> 0;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function createRng(seedStr) {
    var a = hashSeed(seedStr || 'VOLT-01') || 1337;
    return function next() {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function generateRandomSeed() {
    var chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    var out = 'V-';
    for (var i = 0; i < 4; i++) {
      out += chars[Math.floor(Math.random() * chars.length)];
    }
    return out;
  }

  function getDailySeed() {
    return 'DAILY-' + new Date().toISOString().slice(0, 10).replace(/-/g, '').slice(2);
  }

  /**
   * Legend:
   * '.' = empty
   * 'C' = Cobalt block (1 HP)
   * 'E' = Emerald block (1 HP)
   * 'M' = Marigold block (1 HP)
   * 'A' = Armored Steel block (2 HP)
   * 'H' = Heavy Titan block (3 HP)
   * 'T' = Explosive TNT block (3x3 chain blast)
   * 'P' = Prism Splitter (spawns extra ball!)
   */
  var HANDCRAFTED = [
    {
      name: 'CIRCUIT ENTRY',
      hasBoss: false,
      rows: [
        '.CCMM..MMCC.',
        '.CEET..TEEC.',
        '..CCPPPPCC..',
        '.AA.MMMM.AA.',
        '..EE.TT.EE..',
      ],
    },
    {
      name: 'ARMOR VAULT',
      hasBoss: false,
      rows: [
        'AAA.MMMM.AAA',
        'A.T.CCCC.T.A',
        'A.P.EEEE.P.A',
        'AA..TTTT..AA',
        '.CC.AAAA.CC.',
        '..EE....EE..',
      ],
    },
    {
      name: 'PRISM REACTOR',
      hasBoss: false,
      rows: [
        '....HHHH....',
        '...AMMMMA...',
        '..ACTPPTCA..',
        '.AEE.MM.EEA.',
        '..ACTPPTCA..',
        '...CC..CC...',
      ],
    },
    {
      name: 'TWIN FORTRESS',
      hasBoss: false,
      rows: [
        'HHHH....HHHH',
        'H.TH.PP.HT.H',
        'H.CH.MM.HC.H',
        'AAAA.TT.AAAA',
        '.EE..CC..EE.',
        '..MM.PP.MM..',
      ],
    },
    {
      name: 'OVERLORD CORE',
      hasBoss: true,
      rows: [
        '............',
        '............',
        '............',
        'AA..TPPT..AA',
        '.CC.AAAA.CC.',
        '..EE.MM.EE..',
      ],
    },
  ];

  var UPGRADE_POOL = [
    {
      id: 'twin_split',
      tag: 'MULTIBALL',
      short: 'TWIN',
      title: 'Twin Split Core',
      desc: 'เริ่มทุกด่านด้วยลูกบอลเพิ่ม +1 ลูก และฟาด Overdrive มีโอกาสแตกบอลเสริม',
    },
    {
      id: 'wide_chassis',
      tag: 'CONTROL',
      short: 'WIDE',
      title: 'Wide Chassis +24%',
      desc: 'ขยายความกว้างไม้ตีเพิ่ม 24% รับลูกเร็วและคุมมุมชิ่งได้แม่นยำขึ้น',
    },
    {
      id: 'magnet_clamp',
      tag: 'TACTIC',
      short: 'MAG',
      title: 'Magnet Clamp',
      desc: 'กดปุ่ม SNAP ค้างไว้เพื่อดูดจับลูกบอลติดไม้ตี แล้วปล่อยเพื่อยิงเล็งมุมได้ตามใจ',
    },
    {
      id: 'laser_chassis',
      tag: 'FIREPOWER',
      short: 'LASER',
      title: 'Pulse Laser Turrets',
      desc: 'ทุกครั้งที่กด SNAP ไม้ตีจะยิงลำแสงเลเซอร์คู่ขึ้นไปทำลายบล็อกด้านบนทันที',
    },
    {
      id: 'shockwave',
      tag: 'BLAST',
      short: 'WAVE',
      title: 'Shockwave Bumper',
      desc: 'ลูกบอล Overdrive ทุกครั้งที่ชนจะปล่อยคลื่นกระแทกรอบจุดปะทะ ทำดาเมจบล็อกใกล้เคียง',
    },
    {
      id: 'overcharge',
      tag: 'SCORE',
      short: 'x1.35',
      title: 'Combo Overcharge',
      desc: 'คูณคะแนนเพิ่ม +35% และลดคูลดาวน์ปุ่ม SNAP ให้ฟาด Overdrive ได้ถี่ขึ้น',
    },
    {
      id: 'extra_shield',
      tag: 'DEFENSE',
      short: 'SHIELD',
      title: 'Reinforced Shield',
      desc: 'ฟื้นฟูเกราะทันที +1 (สูงสุด 5) และสร้างบาเรียกันบอลตกด้านล่าง 1 ครั้งต่อด่าน',
    },
  ];

  function buildStageData(stageNum, seedStr) {
    if (stageNum <= HANDCRAFTED.length) {
      var preset = HANDCRAFTED[stageNum - 1];
      return {
        stageNum: stageNum,
        name: preset.name,
        hasBoss: preset.hasBoss,
        rows: preset.rows,
      };
    }

    // Endless Overdrive deterministic procedural generator
    var rng = createRng((seedStr || 'ENDLESS') + '-ST-' + stageNum);
    var cols = 12;
    var rowCount = Math.min(7, 5 + Math.floor((stageNum - 5) / 2));
    var hasBoss = stageNum % 3 === 0;
    var rows = [];

    for (var r = 0; r < rowCount; r++) {
      if (hasBoss && r < 3) {
        rows.push('............');
        continue;
      }
      var half = [];
      for (var c = 0; c < cols / 2; c++) {
        var roll = rng();
        if (roll < 0.16) half.push('.');
        else if (roll < 0.25) half.push('T');
        else if (roll < 0.33) half.push('P');
        else if (roll < 0.50) half.push('A');
        else if (roll < 0.62) half.push('H');
        else if (roll < 0.75) half.push('C');
        else if (roll < 0.88) half.push('E');
        else half.push('M');
      }
      var mirrored = half.join('') + half.slice().reverse().join('');
      rows.push(mirrored);
    }

    return {
      stageNum: stageNum,
      name: hasBoss ? 'OVERLORD MK-' + Math.floor(stageNum / 3) : 'ENDLESS SECTOR ' + (stageNum - 5),
      hasBoss: hasBoss,
      rows: rows,
    };
  }

  function pickDraftCards(seedStr, stageNum, ownedPerks) {
    var rng = createRng((seedStr || 'VOLT') + '-DRAFT-' + stageNum);
    var pool = UPGRADE_POOL.filter(function (u) {
      if (u.id === 'extra_shield' || u.id === 'wide_chassis' || u.id === 'overcharge') {
        return true; // stackable
      }
      return !ownedPerks[u.id];
    });

    // Fisher-Yates shuffle with seeded rng
    for (var i = pool.length - 1; i > 0; i--) {
      var j = Math.floor(rng() * (i + 1));
      var tmp = pool[i];
      pool[i] = pool[j];
      pool[j] = tmp;
    }

    return pool.slice(0, 3);
  }

  global.VoltStages = {
    createRng: createRng,
    generateRandomSeed: generateRandomSeed,
    getDailySeed: getDailySeed,
    buildStageData: buildStageData,
    pickDraftCards: pickDraftCards,
    UPGRADE_POOL: UPGRADE_POOL,
  };
})(window);
