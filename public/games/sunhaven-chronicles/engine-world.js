/* SUNHAVEN CHRONICLES — engine part 2: entities, combat, AI, bosses, progression */
(function () {
  'use strict';
  var H = window.__SH;
  var D = H.D, A = H.A, G = H.G, T = H.T;
  var clamp = H.clamp, dist = H.dist, angTo = H.angTo, angDiff = H.angDiff, rand = H.rand, randi = H.randi, pick = H.pick;

  G.input = { keys: {}, mouse: { x: 0, y: 0, down: false, active: false }, stick: { x: 0, y: 0, active: false }, atkHeld: false, skillQueue: [], dashQueued: false, potionQueued: false };
  G.timers = [];
  G.mapCache = {};

  function schedule(delay, fn) {
    G.timers.push({ t: delay, fn: fn });
  }

  // ---------- fx ----------
  function particles(x, y, color, n, speed, life, size, grav) {
    for (var i = 0; i < n; i++) {
      var a = Math.random() * Math.PI * 2;
      var s = (speed || 60) * (0.4 + Math.random() * 0.8);
      G.particles.push({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: (life || 0.5) * (0.6 + Math.random() * 0.6), max: life || 0.5, color: color, size: size || 2, grav: grav || 0 });
    }
    if (G.particles.length > 700) G.particles.splice(0, G.particles.length - 700);
  }
  function floater(x, y, text, color, big) {
    G.floaters.push({ x: x + rand(-4, 4), y: y, text: text, color: color, t: 0, big: !!big });
  }
  function effect(o) {
    o.t = 0;
    G.effects.push(o);
    return o;
  }

  // ---------- player ----------
  function makePlayer(x, y) {
    return {
      x: x, y: y, r: 5, face: 1, aim: -Math.PI / 2, moveAng: -Math.PI / 2,
      hp: G.d.maxHp, mp: G.d.maxMp,
      atkCd: 0, dashCd: 0, dashT: 0, dashDx: 0, dashDy: 0, dashGhostT: 0, iframes: 0,
      skillCd: [0, 0, 0], walkT: 0, moving: false, flash: 0,
      aegis: 0, barrage: 0, barrageT: 0, potionCd: 0, swingT: 0, swingMax: 0.2, swingAng: 0, leap: null,
      combo: 0, comboT: 0,
      lastHurt: -99, lastAttack: -99,
    };
  }

  function nearestEnemy(from, range) {
    var best = null;
    var bd = range;
    for (var i = 0; i < G.enemies.length; i++) {
      var e = G.enemies[i];
      if (e.dead || e.hidden) continue;
      var d = dist(from, e) - e.r;
      if (d < bd) {
        bd = d;
        best = e;
      }
    }
    return best;
  }

  function currentAim() {
    var p = G.player;
    var inp = G.input;
    if (inp.mouse.active && !G.touch) {
      var wx = G.cam.x + inp.mouse.x / H.view.zoom;
      var wy = G.cam.y + inp.mouse.y / H.view.zoom;
      return Math.atan2(wy - (p.y - 6), wx - p.x);
    }
    var t = nearestEnemy(p, 150);
    if (t) return Math.atan2(t.y - 4 - (p.y - 6), t.x - p.x);
    return p.moveAng;
  }

  function hurtPlayer(raw, srcLevel) {
    var p = G.player;
    if (!p || p.iframes > 0 || G.dead || G.zoneId === 'town') return;
    if (srcLevel != null && srcLevel - G.save.level >= 6) {
      raw *= 1 + (srcLevel - G.save.level - 5) * 0.2;
    }
    var dmg = (raw * 60) / (60 + G.d.def);
    if (p.aegis > 0) dmg *= 0.35;
    dmg = Math.max(1, Math.round(dmg * rand(0.9, 1.1)));
    p.hp -= dmg;
    p.iframes = 0.4;
    p.flash = 0.15;
    p.lastHurt = G.time;
    G.streak = 0;
    G.streakT = 0;
    floater(p.x, p.y - 18, '-' + dmg, '#FF5A5A');
    A.play('hurt');
    G.shake = Math.max(G.shake, 3);
    if (p.hp <= 0) {
      p.hp = 0;
      H.onDeath();
    }
  }

  function damageEnemy(e, base, opts) {
    if (e.dead || e.hidden) return 0;
    opts = opts || {};
    var gap = (e.level || 1) - G.save.level;
    var penalized = gap >= 6;
    var crit = !opts.noCrit && Math.random() < G.d.crit;
    var raw = base * rand(0.9, 1.1) * (crit ? G.d.critMult : 1);
    if (penalized) raw *= gap >= 8 ? 0.05 : Math.max(0.15, 1 - (gap - 5) * 0.22);
    var dmg = Math.max(1, Math.round(raw));
    e.hp -= dmg;
    e.flash = 0.1;
    e.aggro = true;
    if (!opts.noReward) e.hitByPlayer = true;
    var flColor = penalized ? '#9AA0A6' : crit ? '#FFD23F' : opts.color || '#FFFFFF';
    floater(e.x, e.y - (e.kind === 'boss' ? e.r * 2 + 8 : 18), String(dmg), flColor, crit && !penalized);
    if (crit) {
      A.play('crit');
      G.hitstop = Math.max(G.hitstop, 0.035);
    } else A.play('hit');
    if (opts.kb && e.kind !== 'boss') {
      var a = opts.kbAng != null ? opts.kbAng : angTo(G.player, e);
      var kbSpd = opts.kb * 15;
      e.kbVx = (e.kbVx || 0) + Math.cos(a) * kbSpd;
      e.kbVy = (e.kbVy || 0) + Math.sin(a) * kbSpd;
    }
    if (opts.slow) e.slow = Math.max(e.slow, opts.slow);
    if (opts.stun && e.kind !== 'boss') e.stun = Math.max(e.stun, opts.stun);
    particles(e.x, e.y - 6, crit ? '#FFD23F' : '#FFFFFF', crit ? 7 : 3, 70, 0.25, 2);
    if (e.hp <= 0) killEnemy(e, !opts.noReward || !!e.hitByPlayer);
    return dmg;
  }

  function enemiesInRadius(x, y, r) {
    var out = [];
    for (var i = 0; i < G.enemies.length; i++) {
      var e = G.enemies[i];
      if (e.dead || e.hidden) continue;
      var dx = e.x - x;
      var dy = e.y - 4 - y;
      if (Math.sqrt(dx * dx + dy * dy) <= r + e.r) out.push(e);
    }
    return out;
  }

  function breakProp(pr) {
    if (!pr || !pr.breakable || pr.opened) return;
    pr.opened = true;
    if (H.zoneQuestProgress) H.zoneQuestProgress('break', pr.kind, G.zoneId);
    var z = D.ZONES[G.zoneId] || { mult: 1 };
    var mult = z.mult || 1;
    var pCol = pr.kind === 'crate' ? '#C48A4B' : pr.kind === 'urn' ? '#9EC5E6' : '#FF8A3D';
    particles(pr.x, pr.y - 4, pCol, 12, 85, 0.4, 2);
    A.play('hit');
    var roll = Math.random();
    if (roll < 0.55) {
      dropLoot(pr.x, pr.y, 'gold', Math.max(2, Math.round(randi(4, 10) * mult)));
    } else if (roll < 0.8) {
      dropLoot(pr.x, pr.y, 'hpOrb', 1);
    } else {
      dropLoot(pr.x, pr.y, 'mpOrb', 1);
    }
  }

  function hitBreakablesInRadius(x, y, r) {
    if (!G.props) return;
    for (var i = 0; i < G.props.length; i++) {
      var pr = G.props[i];
      if (!pr.breakable || pr.opened) continue;
      if (Math.hypot(pr.x - x, pr.y - 4 - y) <= r + (pr.r || 8)) breakProp(pr);
    }
  }

  // ---------- player attacks ----------
  function basicAttack() {
    var p = G.player;
    var cls = D.CLASSES[G.save.classId];
    var atk = cls.attack;
    var step = p.combo || 0;
    var finisher = step === 2;
    p.combo = (step + 1) % 3;
    p.comboT = 1.1;
    p.aim = currentAim();
    p.face = Math.cos(p.aim) >= 0 ? 1 : -1;
    p.atkCd = atk.cd / G.d.atkSpeed;
    p.lastAttack = G.time;
    var dmg = G.d.atk * atk.mult * (finisher ? 1.35 : 1);
    if (atk.type === 'melee') {
      var range = finisher ? atk.range + 7 : atk.range;
      var arc = finisher ? atk.arc + 0.75 : atk.arc;
      p.swingT = finisher ? 0.24 : 0.2;
      p.swingMax = p.swingT;
      p.swingAng = p.aim;
      A.play(finisher ? 'slam' : 'swing');
      for (var i = 0; i < G.enemies.length; i++) {
        var e = G.enemies[i];
        if (e.dead || e.hidden) continue;
        var d = dist(p, e) - e.r;
        if (d <= range && angDiff(angTo({ x: p.x, y: p.y - 6 }, { x: e.x, y: e.y - 6 }), p.aim) <= arc / 2 + (d < 10 ? 1.2 : 0)) {
          damageEnemy(e, dmg, { kb: finisher ? 10 : 6, color: finisher ? '#FFE9A8' : null });
        }
      }
      if (G.props) {
        for (var bi = 0; bi < G.props.length; bi++) {
          var bp = G.props[bi];
          if (!bp.breakable || bp.opened) continue;
          var bd = Math.hypot(bp.x - p.x, bp.y - p.y) - (bp.r || 7);
          if (bd <= range + 4 && angDiff(angTo({ x: p.x, y: p.y - 6 }, { x: bp.x, y: bp.y - 4 }), p.aim) <= arc / 2 + 0.4) {
            breakProp(bp);
          }
        }
      }
      if (finisher) {
        G.hitstop = Math.max(G.hitstop, 0.03);
        G.shake = Math.max(G.shake, 2.2);
        particles(p.x + Math.cos(p.aim) * (range * 0.65), p.y - 6 + Math.sin(p.aim) * (range * 0.65), '#FFE9A8', 9, 95, 0.3, 2);
      }
      effect({ type: 'slash', x: p.x, y: p.y - 6, ang: p.aim, r: range, arc: arc, life: finisher ? 0.22 : 0.18, color: finisher ? '#FFE9A8' : '#FFFFFF', heavy: finisher });
    } else {
      p.swingT = finisher ? 0.2 : 0.15;
      p.swingMax = p.swingT;
      p.swingAng = p.aim;
      if (finisher) {
        shootPlayerProjectile(atk.type, p.aim - 0.09, dmg * 0.72, atk.speed, atk.life);
        shootPlayerProjectile(atk.type, p.aim + 0.09, dmg * 0.72, atk.speed, atk.life);
        particles(p.x + Math.cos(p.aim) * 8, p.y - 6 + Math.sin(p.aim) * 8, atk.type === 'bolt' ? '#9ED8F5' : '#FFE9A8', 7, 80, 0.25, 2);
        A.play(atk.type === 'bolt' ? 'cast' : 'crit');
      } else {
        shootPlayerProjectile(atk.type, p.aim, dmg, atk.speed, atk.life);
        A.play(atk.type === 'bolt' ? 'bolt' : 'shoot');
      }
    }
  }

  function shootPlayerProjectile(kind, ang, dmg, speed, life, extra) {
    var p = G.player;
    var pr = {
      team: 'p', kind: kind, x: p.x + Math.cos(ang) * 6, y: p.y - 6 + Math.sin(ang) * 6,
      vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed, r: kind === 'bolt' ? 4 : 3,
      dmg: dmg, life: life, pierce: kind === 'arrow' ? 0 : 0, hit: [], ang: ang,
    };
    if (extra) for (var k in extra) pr[k] = extra[k];
    G.projectiles.push(pr);
    return pr;
  }

  function skillPower(id) {
    var rank = G.save.skillRanks[G.save.classId][id] || 1;
    return D.SKILLS[id].power * D.skillRankPower(rank) * G.d.skillAtk;
  }

  function castSkill(slot) {
    var p = G.player;
    var cls = D.CLASSES[G.save.classId];
    var id = cls.skills[slot];
    var sk = D.SKILLS[id];
    var rank = G.save.skillRanks[G.save.classId][id] || 0;
    if (rank <= 0) {
      floater(p.x, p.y - 22, G.save.level < sk.unlock ? 'ปลดล็อก Lv.' + sk.unlock : 'อัปสกิลก่อน (C)', '#FFE9A8');
      return;
    }
    if (p.skillCd[slot] > 0) return;
    if (p.mp < sk.mp) {
      floater(p.x, p.y - 22, 'MP ไม่พอ', '#9ED8F5');
      return;
    }
    if (G.zoneId === 'town') {
      floater(p.x, p.y - 22, 'ใช้สกิลในเมืองไม่ได้', '#FFE9A8');
      return;
    }
    p.mp -= sk.mp;
    p.skillCd[slot] = D.skillRankCd(sk.cd, rank) * (G.d.cdMult || 1);
    p.aim = currentAim();
    p.swingT = Math.max(p.swingT, 0.2);
    p.swingMax = Math.max(p.swingMax || 0.2, 0.2);
    p.swingAng = p.aim;
    var pow = skillPower(id);
    A.play('cast');
    var i, list;
    switch (id) {
      case 'whirlwind':
        for (i = 0; i < 3; i++)
          (function (idx) {
            schedule(idx * 0.18, function () {
              list = enemiesInRadius(p.x, p.y - 6, 40);
              list.forEach(function (e) {
                damageEnemy(e, pow, { kb: 8 });
              });
              hitBreakablesInRadius(p.x, p.y - 6, 42);
              var baseAng = idx * 2.1 + p.aim;
              effect({ type: 'slash', x: p.x, y: p.y - 6, r: 38, ang: baseAng, arc: 4.4, life: 0.24, color: '#E6482E', heavy: true, follow: true });
              effect({ type: 'slash', x: p.x, y: p.y - 6, r: 32, ang: baseAng + 0.5, arc: 3.8, life: 0.2, color: '#FFD23F', heavy: true, follow: true });
              effect({ type: 'ring', x: p.x, y: p.y - 6, r: 40, life: 0.24, color: '#FFF3B0', follow: true });
              particles(p.x, p.y - 6, '#FFD23F', 8, 95, 0.28, 2);
              particles(p.x, p.y - 6, '#FF6B42', 6, 80, 0.24, 2);
              G.shake = Math.max(G.shake, 1.5);
              A.play('swing');
            });
          })(i);
        break;
      case 'aegis':
        p.aegis = 4;
        var heal = Math.round(G.d.maxHp * 0.12);
        p.hp = Math.min(G.d.maxHp, p.hp + heal);
        floater(p.x, p.y - 22, '+' + heal, '#7CFF8A');
        effect({ type: 'ring', x: p.x, y: p.y - 6, r: 28, life: 0.45, color: '#F5C542', follow: true });
        effect({ type: 'ring', x: p.x, y: p.y - 6, r: 18, life: 0.35, color: '#FFF6C2', follow: true });
        particles(p.x, p.y - 6, '#F5C542', 14, 70, 0.55, 2, -40);
        A.play('heal');
        break;
      case 'sunbreaker':
        var ld = 60;
        var tx = p.x, ty = p.y;
        for (i = 1; i <= 12; i++) {
          var nx = p.x + Math.cos(p.aim) * (ld * i) / 12;
          var ny = p.y + Math.sin(p.aim) * (ld * i) / 12;
          if (H.blocked(nx, ny, p.r)) break;
          tx = nx;
          ty = ny;
        }
        p.leap = { sx: p.x, sy: p.y, tx: tx, ty: ty, t: 0, dur: 0.32, pow: pow };
        p.iframes = Math.max(p.iframes, 0.4);
        break;
      case 'frostnova':
        enemiesInRadius(p.x, p.y - 6, 54).forEach(function (e) {
          damageEnemy(e, pow, { slow: 3, color: '#BDF4FF', kb: 6 });
        });
        hitBreakablesInRadius(p.x, p.y - 6, 56);
        effect({ type: 'iceBurst', x: p.x, y: p.y - 6, r: 56, life: 0.42, color: '#7FE3F0' });
        effect({ type: 'ring', x: p.x, y: p.y - 6, r: 54, life: 0.38, color: '#E8FEFF' });
        effect({ type: 'ring', x: p.x, y: p.y - 6, r: 36, life: 0.3, color: '#5CE1E6' });
        particles(p.x, p.y - 6, '#BDF4FF', 28, 130, 0.5, 2);
        particles(p.x, p.y - 6, '#FFFFFF', 12, 95, 0.35, 2);
        G.shake = Math.max(G.shake, 2.2);
        break;
      case 'starfall':
        var n = 3 + (rank >= 3 ? 1 : 0) + (rank >= 5 ? 1 : 0);
        var targets = G.enemies.filter(function (e) {
          return !e.dead && !e.hidden && dist(e, p) < 170;
        });
        for (i = 0; i < n; i++) {
          var tgt = targets.length ? targets[i % targets.length] : null;
          var mx = tgt ? tgt.x + rand(-10, 10) : p.x + Math.cos(p.aim) * 60 + rand(-30, 30);
          var my = tgt ? tgt.y - 4 + rand(-10, 10) : p.y + Math.sin(p.aim) * 60 + rand(-30, 30);
          (function (mx, my, delay) {
            effect({ type: 'mark', x: mx, y: my, r: 34, life: 0.55 + delay, color: '#C77DFF' });
            schedule(0.28 + delay, function () {
              effect({ type: 'comet', x: mx, y: my, sx: mx + 26, sy: my - 92, life: 0.27, color: '#E3B5FF' });
            });
            schedule(0.55 + delay, function () {
              enemiesInRadius(mx, my, 34).forEach(function (e) {
                damageEnemy(e, pow * 0.6, { kb: 4, color: '#E3B5FF' });
              });
              hitBreakablesInRadius(mx, my, 36);
              effect({ type: 'boom', x: mx, y: my, r: 36, life: 0.32, color: '#C77DFF' });
              effect({ type: 'ring', x: mx, y: my, r: 40, life: 0.34, color: '#FFE066' });
              particles(mx, my, '#FFE066', 14, 120, 0.45, 2);
              particles(mx, my, '#C77DFF', 10, 95, 0.4, 2);
              G.shake = Math.max(G.shake, 3);
              A.play('slam');
            });
          })(mx, my, i * 0.12);
        }
        break;
      case 'blink':
        var ox = p.x, oy = p.y;
        var bx = p.x, by = p.y;
        for (i = 1; i <= 14; i++) {
          var qx = p.x + Math.cos(p.aim) * (70 * i) / 14;
          var qy = p.y + Math.sin(p.aim) * (70 * i) / 14;
          if (H.blocked(qx, qy, p.r)) break;
          bx = qx;
          by = qy;
        }
        effect({ type: 'afterimage', x: ox, y: oy, sprite: 'hero:' + G.save.classId, frame: 0, flip: p.face < 0, life: 0.38 });
        effect({ type: 'afterimage', x: (ox + bx) / 2, y: (oy + by) / 2, sprite: 'hero:' + G.save.classId, frame: 1, flip: p.face < 0, life: 0.24 });
        [{ x: ox, y: oy }, { x: bx, y: by }].forEach(function (pt) {
          enemiesInRadius(pt.x, pt.y - 6, 36).forEach(function (e) {
            damageEnemy(e, pow, { kb: 8, color: '#9ED8F5' });
          });
          hitBreakablesInRadius(pt.x, pt.y - 6, 38);
          effect({ type: 'runeBurst', x: pt.x, y: pt.y - 6, r: 36, life: 0.36, color: '#5BB2FF' });
          effect({ type: 'boom', x: pt.x, y: pt.y - 6, r: 32, life: 0.26, color: '#9ED8F5' });
          particles(pt.x, pt.y - 6, '#DCEEFF', 14, 100, 0.4, 2);
        });
        p.x = bx;
        p.y = by;
        p.iframes = Math.max(p.iframes, 0.5);
        A.play('portal');
        break;
      case 'volley':
        var cnt = 5 + rank;
        var spread = 0.9;
        for (i = 0; i < cnt; i++) {
          var a = p.aim - spread / 2 + (spread * i) / (cnt - 1);
          shootPlayerProjectile('arrow', a, pow, 310, 0.62, { pierce: 1, glow: true, trailColor: '#B4EB42' });
        }
        effect({ type: 'slash', x: p.x + Math.cos(p.aim) * 10, y: p.y - 6 + Math.sin(p.aim) * 10, r: 14, ang: p.aim, arc: 1.8, life: 0.16, color: '#DCFFE0', heavy: true });
        particles(p.x + Math.cos(p.aim) * 8, p.y - 6 + Math.sin(p.aim) * 8, '#DCFFE0', 10, 85, 0.22, 2);
        A.play('shoot');
        break;
      case 'windtrap':
        var t = nearestEnemy(p, 160);
        var wx = t ? t.x : p.x + Math.cos(p.aim) * 60;
        var wy = t ? t.y : p.y + Math.sin(p.aim) * 60;
        G.traps.push({ x: wx, y: wy, r: 54, life: 4, tick: 0, pow: pow });
        effect({ type: 'ring', x: wx, y: wy, r: 56, life: 0.35, color: '#3AD6C8' });
        break;
      case 'barrage':
        p.barrage = 2.2;
        p.barrageT = 0;
        p.barragePow = pow;
        effect({ type: 'ring', x: p.x, y: p.y - 6, r: 22, life: 0.3, color: '#B4EB42', follow: true });
        break;
    }
  }

  function dash() {
    var p = G.player;
    if (p.dashCd > 0 || p.leap) return;
    var inp = G.input;
    var mx = 0, my = 0;
    if (inp.stick.active) {
      mx = inp.stick.x;
      my = inp.stick.y;
    } else {
      if (inp.keys.KeyA || inp.keys.ArrowLeft) mx -= 1;
      if (inp.keys.KeyD || inp.keys.ArrowRight) mx += 1;
      if (inp.keys.KeyW || inp.keys.ArrowUp) my -= 1;
      if (inp.keys.KeyS || inp.keys.ArrowDown) my += 1;
    }
    var a = mx || my ? Math.atan2(my, mx) : p.moveAng;
    p.dashDx = Math.cos(a);
    p.dashDy = Math.sin(a);
    p.dashT = 0.16;
    p.dashCd = 3.0;
    p.iframes = Math.max(p.iframes, 0.25);
    A.play('dash');
  }

  function usePotion() {
    var p = G.player;
    if (p.potionCd > 0) return;
    var bagIdx = -1;
    if (G.save.potions <= 0) {
      var inv = G.save.inventory || [];
      for (var bi = 0; bi < inv.length; bi++) {
        if (inv[bi].kind === 'consumable' && inv[bi].id === 'hp_potion' && (inv[bi].qty || 1) > 0) {
          bagIdx = bi;
          break;
        }
      }
      if (bagIdx < 0) {
        floater(p.x, p.y - 22, 'ยาหมด', '#FFB3A3');
        return;
      }
    }
    if (p.hp >= G.d.maxHp) {
      floater(p.x, p.y - 22, 'HP เต็มแล้ว', '#FFE9A8');
      return;
    }
    if (bagIdx >= 0) {
      var stk = G.save.inventory[bagIdx];
      stk.qty = (stk.qty || 1) - 1;
      if (stk.qty <= 0) G.save.inventory.splice(bagIdx, 1);
    } else {
      G.save.potions--;
    }
    p.potionCd = 1.2;
    var heal = Math.round(G.d.maxHp * 0.4);
    p.hp = Math.min(G.d.maxHp, p.hp + heal);
    floater(p.x, p.y - 22, '+' + heal, '#7CFF8A', true);
    particles(p.x, p.y - 6, '#7CFF8A', 12, 50, 0.5, 2, -40);
    A.play('heal');
  }

  function updatePlayer(dt) {
    var p = G.player;
    var inp = G.input;
    p.atkCd -= dt;
    p.dashCd -= dt;
    p.iframes -= dt;
    p.flash -= dt;
    p.potionCd -= dt;
    p.swingT -= dt;
    p.aegis -= dt;
    p.dashGhostT -= dt;
    if (p.slow > 0) p.slow -= dt;
    if (G.buffs) {
      var buffExpired = false;
      if (G.buffs.atkElixir > 0) {
        G.buffs.atkElixir -= dt;
        if (G.buffs.atkElixir <= 0) {
          G.buffs.atkElixir = 0;
          buffExpired = true;
          floater(p.x, p.y - 22, 'Elixir หมด', '#FFE9A8');
        }
      }
      if (G.buffs.cdBoost > 0) {
        G.buffs.cdBoost -= dt;
        if (G.buffs.cdBoost <= 0) {
          G.buffs.cdBoost = 0;
          buffExpired = true;
          floater(p.x, p.y - 22, 'CD Boost หมด', '#7FE3F0');
        }
      }
      if (G.buffs.atkShrine > 0) {
        G.buffs.atkShrine -= dt;
        if (G.buffs.atkShrine <= 0) {
          G.buffs.atkShrine = 0;
          buffExpired = true;
          floater(p.x, p.y - 22, 'ATK Shrine หมด', '#FF9A3D');
        }
      }
      if (G.buffs.speedBoost > 0) {
        G.buffs.speedBoost -= dt;
        if (p.moving && Math.random() < 0.45) {
          particles(p.x, p.y - 4, '#6CE5F5', 1, 20, 0.25, 2);
        }
        if (G.buffs.speedBoost <= 0) {
          G.buffs.speedBoost = 0;
          buffExpired = true;
        }
      }
      if (buffExpired) H.refreshDerived();
    }
    if (p.comboT > 0) {
      p.comboT -= dt;
      if (p.comboT <= 0) p.combo = 0;
    }
    if (G.streakT > 0) {
      G.streakT -= dt;
      if (G.streakT <= 0) G.streak = 0;
    }
    for (var i = 0; i < 3; i++) p.skillCd[i] -= dt;

    // regen
    var outCombat = G.time - p.lastHurt > 4 && G.time - p.lastAttack > 3;
    p.mp = Math.min(G.d.maxMp, p.mp + G.d.mpRegen * (outCombat ? 2.2 : 1) * dt);
    if (outCombat) p.hp = Math.min(G.d.maxHp, p.hp + G.d.maxHp * 0.025 * dt);
    else if (G.save.activeRelic === 'moss_crown') p.hp = Math.min(G.d.maxHp, p.hp + G.d.maxHp * 0.015 * dt);
    if (G.zoneId === 'town' && G.map.fountain && Math.hypot(p.x - G.map.fountain.x, p.y - G.map.fountain.y) < 46) {
      if (p.hp < G.d.maxHp || p.mp < G.d.maxMp) {
        p.hp = Math.min(G.d.maxHp, p.hp + G.d.maxHp * 0.5 * dt);
        p.mp = Math.min(G.d.maxMp, p.mp + G.d.maxMp * 0.5 * dt);
        if (Math.random() < 0.3) particles(p.x + rand(-6, 6), p.y - 4, '#9ED8F5', 1, 10, 0.6, 2, -30);
      }
    }

    // leap (sunbreaker)
    if (p.leap) {
      var L = p.leap;
      L.t += dt;
      var k = Math.min(1, L.t / L.dur);
      p.x = L.sx + (L.tx - L.sx) * k;
      p.y = L.sy + (L.ty - L.sy) * k;
      p.hop = Math.sin(k * Math.PI) * 16;
      if (k >= 1) {
        p.hop = 0;
        p.leap = null;
        enemiesInRadius(p.x, p.y - 4, 46).forEach(function (e) {
          damageEnemy(e, L.pow, { stun: 1.2, kb: 10, color: '#FFD23F' });
        });
        hitBreakablesInRadius(p.x, p.y - 4, 48);
        effect({ type: 'pillar', x: p.x, y: p.y - 2, r: 22, life: 0.42, color: '#FFF3B0' });
        effect({ type: 'boom', x: p.x, y: p.y - 2, r: 46, life: 0.35, color: '#FFD23F' });
        effect({ type: 'ring', x: p.x, y: p.y - 2, r: 58, life: 0.42, color: '#FFE066' });
        effect({ type: 'ring', x: p.x, y: p.y - 2, r: 38, life: 0.3, color: '#FFFFFF' });
        particles(p.x, p.y, '#FFE066', 18, 130, 0.48, 2, 100);
        particles(p.x, p.y, '#C9A36B', 18, 110, 0.5, 3, 120);
        G.shake = Math.max(G.shake, 6);
        A.play('slam');
      }
      return;
    }

    // movement
    var mx = 0, my = 0;
    if (inp.stick.active) {
      mx = inp.stick.x;
      my = inp.stick.y;
    } else {
      if (inp.keys.KeyA || inp.keys.ArrowLeft) mx -= 1;
      if (inp.keys.KeyD || inp.keys.ArrowRight) mx += 1;
      if (inp.keys.KeyW || inp.keys.ArrowUp) my -= 1;
      if (inp.keys.KeyS || inp.keys.ArrowDown) my += 1;
      var len = Math.hypot(mx, my);
      if (len > 0) {
        mx /= len;
        my /= len;
      }
    }
    var mag = Math.hypot(mx, my);
    p.moving = mag > 0.12;
    if (p.dashT > 0) {
      p.dashT -= dt;
      H.moveEntity(p, p.dashDx * 270 * dt, p.dashDy * 270 * dt);
      if (p.dashGhostT <= 0) {
        p.dashGhostT = 0.04;
        effect({
          type: 'afterimage',
          x: p.x,
          y: p.y,
          sprite: 'hero:' + G.save.classId,
          frame: p.moving && Math.floor(p.walkT) % 2,
          flip: p.face < 0,
          life: 0.22,
        });
      }
    } else if (p.moving) {
      var spd = G.d.move * (p.barrage > 0 ? 0.6 : 1) * (p.swingT > 0 ? 0.75 : 1) * (p.slow > 0 ? 0.62 : 1);
      p.moveAng = Math.atan2(my, mx);
      H.moveEntity(p, mx * spd * dt, my * spd * dt);
      p.walkT += dt * (4 + mag * 4);
      if (Math.abs(mx) > 0.2) p.face = mx > 0 ? 1 : -1;
    }

    // aim / face to pointer
    if (inp.mouse.active && !G.touch) {
      p.aim = currentAim();
    }

    // queued actions
    if (inp.dashQueued) {
      inp.dashQueued = false;
      dash();
    }
    if (inp.potionQueued) {
      inp.potionQueued = false;
      usePotion();
    }
    while (inp.skillQueue.length) castSkill(inp.skillQueue.shift());
    if (inp.atkHeld && p.atkCd <= 0 && G.zoneId !== 'town') basicAttack();

    // barrage
    if (p.barrage > 0) {
      p.barrage -= dt;
      p.barrageT -= dt;
      if (p.barrageT <= 0) {
        p.barrageT = 0.09;
        var t = nearestEnemy(p, 190);
        var a = t ? Math.atan2(t.y - 4 - (p.y - 6), t.x - p.x) + rand(-0.06, 0.06) : p.aim + rand(-0.15, 0.15);
        p.aim = a;
        p.face = Math.cos(a) >= 0 ? 1 : -1;
        p.swingT = 0.08;
        p.swingMax = 0.08;
        p.swingAng = a;
        shootPlayerProjectile('arrow', a, p.barragePow, 325, 0.62, { glow: true, trailColor: '#B4EB42' });
        particles(p.x + Math.cos(a) * 8, p.y - 6 + Math.sin(a) * 8, '#E9FF97', 3, 60, 0.16, 2);
        A.play('shoot');
      }
    }
  }

  // ---------- enemies ----------
  function spawnEnemy(id, x, y, opts) {
    var def = D.MONSTERS[id];
    var z = D.ZONES[G.zoneId];
    var mult = z.mult || 1;
    var elite = !!(opts && opts.elite);
    var lvRange = def.lvRange || [z.minLv || 1, z.maxLv || 1];
    var level = opts && opts.level != null ? opts.level : Math.round((lvRange[0] + lvRange[1]) / 2);
    var st = D.monsterStats(def, level);
    var hpVal = Math.round(st.hp * (elite ? 2.2 : 1));
    var e = {
      kind: 'mon', id: id, def: def, level: st.level, x: x, y: y, r: elite ? Math.round(def.radius * 1.25) : def.radius,
      hp: hpVal, maxHp: hpVal, atk: st.atk * (elite ? 1.35 : 1), gold: st.gold, speed: def.speed,
      ai: def.ai, st: 'idle', t: rand(0.2, 1.2), cd: rand(0.6, 1.6), vx: 0, vy: 0, slow: 0, stun: 0, flash: 0, face: 1,
      homeX: x, homeY: y, aggro: !!(opts && opts.aggro), contactCd: 0, exp: Math.round(st.exp * (elite ? 2.5 : 1)), mult: mult,
      sprite: 'mon:' + def.sprite + (def.tint ? ':' + def.tint : ''), bob: rand(0, 6), wx: x, wy: y, wt: 0,
      minion: !!(opts && opts.minion), spawnT: 0.4,
      elite: elite, scale: elite ? 1.35 : 1,
    };
    G.enemies.push(e);
    return e;
  }

  function spawnZoneEnemy() {
    var z = D.ZONES[G.zoneId];
    var pt = H.randomOpenPoint(170, true);
    if (!pt) return;
    var sp = G.map.spawn || { x: (G.map.w / 2) * T, y: (G.map.h - 4) * T };
    var ar = G.map.arena || { x: (G.map.w / 2) * T, y: 8 * T };
    var t = clamp(dist(pt, sp) / Math.max(1, dist(sp, ar)), 0, 1);
    var zMin = z.minLv || 1;
    var zMax = z.maxLv || D.MAX_LEVEL;
    var pLv = clamp(G.save ? G.save.level : zMin, zMin, zMax);
    var isElite = Math.random() < 0.1;
    var ids = z.monsters.map(function (m) { return m[0]; }).sort(function (a, b) {
      var ra = D.MONSTERS[a].lvRange || [1, 1];
      var rb = D.MONSTERS[b].lvRange || [1, 1];
      return (ra[0] + ra[1]) / 2 - (rb[0] + rb[1]) / 2;
    });
    var id, lv;
    if (isElite) {
      lv = clamp(pLv + randi(4, 6), zMin, zMax);
      var tough = ids.slice(Math.max(0, ids.length - 2));
      id = pick(tough);
    } else {
      lv = clamp(Math.round(pLv + t * 4 + rand(-0.6, 0.6)), zMin, Math.min(zMax, pLv + 4));
      var questTargets = {};
      var activeQ = G.save && G.save.quest;
      if (activeQ && D.QUESTS) {
        var qDef = D.QUESTS.filter(function (q) { return q.id === activeQ.id; })[0];
        if (qDef && qDef.zone === G.zoneId && qDef.goals) {
          qDef.goals.forEach(function (g, gi) {
            if (g.kind === 'kill' && (activeQ.counts[gi] || 0) < g.count) {
              questTargets[g.target] = true;
            }
          });
        }
      }
      var localTargets = {};
      var localZq = G.save && G.save.zoneQuests && G.save.zoneQuests[G.zoneId];
      if (localZq && localZq.active && D.ZONE_QUESTS && D.ZONE_QUESTS[G.zoneId]) {
        var zqData = D.ZONE_QUESTS[G.zoneId];
        var lqDef = zqData.chain.filter(function (q) { return q.id === localZq.active.id; })[0] ||
          (zqData.repeatable && zqData.repeatable.id === localZq.active.id ? zqData.repeatable : null);
        if (lqDef && lqDef.goals) {
          lqDef.goals.forEach(function (g, gi) {
            if (g.kind === 'kill' && g.target !== 'any' && (localZq.active.counts[gi] || 0) < g.count) {
              localTargets[g.target] = true;
            }
          });
        }
      }
      var weights = ids.map(function (mid) {
        var lr = D.MONSTERS[mid].lvRange || [1, D.MAX_LEVEL];
        var midLv = (lr[0] + lr[1]) / 2;
        var w = Math.max(0.25, 1.4 / (1 + Math.abs(midLv - lv) * 0.45));
        if (questTargets[mid]) w *= 1.8;
        if (localTargets[mid]) w *= 1.5;
        return w;
      });
      var totalW = 0;
      for (var wi = 0; wi < weights.length; wi++) totalW += weights[wi];
      var roll = Math.random() * totalW;
      id = ids[ids.length - 1];
      for (var si = 0; si < ids.length; si++) {
        roll -= weights[si];
        if (roll <= 0) {
          id = ids[si];
          break;
        }
      }
    }
    spawnEnemy(id, pt.x, pt.y, { level: lv, elite: isElite });
  }

  function enemyTarget(e) {
    var p = G.player;
    var best = p;
    var bd = dist(e, p);
    for (var i = 0; i < G.companions.length; i++) {
      var c = G.companions[i];
      if (c.id !== 'tank') continue;
      var d = dist(e, c) * 0.6;
      if (d < bd && d < 50) {
        best = c;
        bd = d;
      }
    }
    return best;
  }

  function moveToward(e, tx, ty, spd, dt) {
    var a = Math.atan2(ty - e.y, tx - e.x);
    H.moveEntity(e, Math.cos(a) * spd * dt, Math.sin(a) * spd * dt);
    if (Math.abs(Math.cos(a)) > 0.2) e.face = Math.cos(a) > 0 ? 1 : -1;
  }

  function enemyShoot(e, tx, ty, speed, color, dmgMult, spread) {
    var a = Math.atan2(ty - (e.y - 6), tx - e.x) + (spread || 0);
    G.projectiles.push({ team: 'e', x: e.x, y: e.y - 6, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, r: 3, dmg: e.atk * (dmgMult || 1), life: 2.6, color: color || '#FF6B6B', srcLevel: e.level });
  }

  function updateEnemy(e, dt) {
    var p = G.player;
    e.flash -= dt;
    e.contactCd -= dt;
    e.slow -= dt;
    if (e.spawnT > 0) {
      e.spawnT -= dt;
      return;
    }
    if (e.kbVx || e.kbVy) {
      H.moveEntity(e, (e.kbVx || 0) * dt, (e.kbVy || 0) * dt);
      var kbDamp = Math.pow(0.8, dt * 60);
      e.kbVx *= kbDamp;
      e.kbVy *= kbDamp;
      if (Math.random() < 0.35 && Math.hypot(e.kbVx, e.kbVy) > 25) {
        particles(e.x, e.y, '#C9A36B', 1, 20, 0.25, 1.5);
      }
      if (Math.abs(e.kbVx) < 2 && Math.abs(e.kbVy) < 2) {
        e.kbVx = 0;
        e.kbVy = 0;
      }
    }
    if (e.stun > 0) {
      e.stun -= dt;
      return;
    }
    var spd = e.speed * (e.slow > 0 ? 0.5 : 1);
    var tgt = enemyTarget(e);
    var d = dist(e, tgt);
    var dp = dist(e, p);
    if (!e.aggro && dp < 115) e.aggro = true;
    if (e.aggro && dp > 300 && !e.minion) {
      e.aggro = false;
      e.st = 'idle';
      e.hopT = 0;
    }
    e.hitWall = false;
    if (!e.aggro) {
      e.wt -= dt;
      if (e.wt <= 0) {
        e.wx = e.homeX + rand(-40, 40);
        e.wy = e.homeY + rand(-40, 40);
        e.wt = rand(2, 4);
      }
      if (Math.hypot(e.wx - e.x, e.wy - e.y) > 4) moveToward(e, e.wx, e.wy, spd * 0.4, dt);
      return;
    }
    switch (e.ai) {
      case 'hopper':
        if (e.st === 'wind') {
          e.wt -= dt;
          if (e.wt <= 0) {
            e.st = 'hop';
            e.hopT = 0.35;
            e.vx = (e.tx - e.x) / 0.35;
            e.vy = (e.ty - e.y) / 0.35;
          }
        } else if (e.st === 'hop') {
          e.hopT -= dt;
          H.moveEntity(e, e.vx * dt, e.vy * dt);
          if (e.hopT <= 0) {
            e.hopT = 0;
            e.st = 'idle';
            e.t = rand(0.75, 1.15);
            particles(e.x, e.y, e.id === 'slime' ? '#7CE055' : '#C9A36B', 8, 50, 0.3, 2);
            effect({ type: 'ring', x: e.x, y: e.y, r: e.r + 14, life: 0.22, color: e.id === 'slime' ? '#7CE055' : '#E6482E' });
            if (Math.hypot(p.x - e.x, p.y - e.y) <= e.r + 14 + p.r) {
              hurtPlayer(e.atk, e.level);
            }
            if (e.id === 'slime') {
              G.hazards.push({
                kind: 'circle', pool: true, x: e.x, y: e.y, r: e.r + 10,
                delay: 0.12, linger: 2.5, tickEvery: 0.55, tickCd: 0.25,
                slowPlayer: 0.55, dmg: Math.max(1, e.atk * 0.28),
                color: '#7CE055', srcLevel: e.level,
              });
            }
          }
        } else {
          e.t -= dt;
          if (e.t <= 0) {
            var ha = angTo(e, tgt) + rand(-0.2, 0.2);
            var hdist = Math.min(Math.max(24, d), spd * 2.8 * 0.35);
            e.tx = e.x + Math.cos(ha) * hdist;
            e.ty = e.y + Math.sin(ha) * hdist;
            e.face = e.tx >= e.x ? 1 : -1;
            e.st = 'wind';
            e.wt = 0.35;
          }
        }
        break;
      case 'charger':
        if (e.st === 'wind') {
          e.wt -= dt;
          if (e.wt <= 0) {
            e.st = 'charge';
            e.ct = 0.5;
            e.hitOnce = false;
            e.emberT = 0.08;
            e.emberCount = 0;
          }
        } else if (e.st === 'charge') {
          H.moveEntity(e, Math.cos(e.ca) * spd * 4.4 * dt, Math.sin(e.ca) * spd * 4.4 * dt);
          e.ct -= dt;
          if (Math.random() < 0.5) particles(e.x, e.y, e.id === 'obsidian' ? '#FF7A2C' : '#C9A36B', 1, 20, 0.3, 2);
          if (e.id === 'obsidian') {
            e.emberT -= dt;
            if (e.emberT <= 0 && e.emberCount < 3) {
              e.emberT = 0.16;
              e.emberCount++;
              G.hazards.push({
                kind: 'circle', pool: true, x: e.x, y: e.y, r: 14,
                delay: 0.08, linger: 1.8, tickEvery: 0.45, tickCd: 0.15,
                dmg: Math.max(1, e.atk * 0.35), color: '#FF7A2C', srcLevel: e.level,
              });
            }
          }
          if (!e.hitOnce && dp < e.r + p.r + 2) {
            e.hitOnce = true;
            hurtPlayer(e.atk * 1.4, e.level);
          }
          if (e.ct <= 0 || e.hitWall) {
            effect({ type: 'ring', x: e.x, y: e.y, r: e.r + 20, life: 0.28, color: e.id === 'obsidian' ? '#FF7A2C' : '#FFD23F' });
            particles(e.x, e.y, e.id === 'obsidian' ? '#FF7A2C' : '#C9A36B', 10, 65, 0.32, 2);
            if (!e.hitOnce && Math.hypot(p.x - e.x, p.y - e.y) <= e.r + 20 + p.r) {
              hurtPlayer(e.atk * 0.7, e.level);
            }
            e.st = 'rest';
            e.rt = 0.8;
            e.cd = rand(1.8, 2.6);
          }
        } else if (e.st === 'rest') {
          e.rt -= dt;
          if (e.rt <= 0) e.st = 'idle';
        } else {
          e.cd -= dt;
          if (d < 95 && e.cd <= 0) {
            e.st = 'wind';
            e.wt = 0.55;
            e.ca = angTo(e, tgt);
            e.face = Math.cos(e.ca) > 0 ? 1 : -1;
          } else moveToward(e, tgt.x, tgt.y, spd, dt);
        }
        break;
      case 'ranged':
        if (e.st === 'wind') {
          e.wt -= dt;
          if (e.wt <= 0) {
            var aimX = e.x + Math.cos(e.ca) * 60;
            var aimY = e.y - 6 + Math.sin(e.ca) * 60;
            if (e.id === 'shaman') {
              e.shotAlt = !e.shotAlt;
              if (e.shotAlt) {
                G.hazards.push({
                  kind: 'circle', x: tgt.x, y: tgt.y, r: 26, delay: 0.75,
                  dmg: e.atk * 1.15, color: '#7CE055', small: true, thorn: true, srcLevel: e.level,
                });
                effect({ type: 'ring', x: e.x, y: e.y - 6, r: 16, life: 0.28, color: '#7CE055' });
              } else {
                enemyShoot(e, aimX, aimY, e.def.shot.speed, e.def.shot.color, 1);
              }
            } else if (e.id === 'imp') {
              enemyShoot(e, aimX, aimY, e.def.shot.speed, e.def.shot.color, 0.9, -0.28);
              enemyShoot(e, aimX, aimY, e.def.shot.speed, e.def.shot.color, 1, 0);
              enemyShoot(e, aimX, aimY, e.def.shot.speed, e.def.shot.color, 0.9, 0.28);
            } else if (e.id === 'wisp') {
              e.wispTick = (e.wispTick || 0) + 1;
              if (e.wispTick % 2 === 0) {
                var side = (Math.random() < 0.5 ? 1 : -1) * (Math.PI / 2);
                var ba = angTo(e, tgt) + side + rand(-0.35, 0.35);
                var bdist = 32;
                var wx = e.x + Math.cos(ba) * bdist;
                var wy = e.y + Math.sin(ba) * bdist;
                effect({ type: 'runeBurst', x: e.x, y: e.y - 6, r: 16, life: 0.26, color: '#6CE5F5' });
                if (!H.blocked(wx, wy, e.r)) {
                  e.x = wx;
                  e.y = wy;
                }
                effect({ type: 'runeBurst', x: e.x, y: e.y - 6, r: 16, life: 0.26, color: '#E8FEFF' });
                var beamAng = Math.atan2(tgt.y - (e.y - 4), tgt.x - e.x);
                e.face = Math.cos(beamAng) >= 0 ? 1 : -1;
                G.hazards.push({
                  kind: 'line', x: e.x, y: e.y - 6, ang: beamAng, len: 135, w: 12,
                  delay: 0.7, linger: 0.25, dmg: e.atk * 1.15, color: '#6CE5F5', srcLevel: e.level,
                });
              } else {
                enemyShoot(e, aimX, aimY, e.def.shot.speed, e.def.shot.color, 1);
                if (e.mult > 2) enemyShoot(e, aimX, aimY, e.def.shot.speed, e.def.shot.color, 0.8, 0.28);
              }
            } else {
              enemyShoot(e, aimX, aimY, e.def.shot.speed, e.def.shot.color, 1);
              if (e.mult > 2) enemyShoot(e, aimX, aimY, e.def.shot.speed, e.def.shot.color, 0.8, 0.28);
              if (e.mult > 4) enemyShoot(e, aimX, aimY, e.def.shot.speed, e.def.shot.color, 0.8, -0.28);
            }
            e.st = 'idle';
            e.cd = rand(1.6, 2.3);
          }
        } else {
          if (d > 115) moveToward(e, tgt.x, tgt.y, spd, dt);
          else if (d < 70) moveToward(e, e.x * 2 - tgt.x, e.y * 2 - tgt.y, spd, dt);
          else {
            e.strafe = e.strafe || (Math.random() < 0.5 ? 1 : -1);
            var sa = angTo(e, tgt) + (Math.PI / 2) * e.strafe;
            H.moveEntity(e, Math.cos(sa) * spd * 0.6 * dt, Math.sin(sa) * spd * 0.6 * dt);
            if (e.hitWall || Math.random() < 0.005) e.strafe *= -1;
          }
          e.face = tgt.x > e.x ? 1 : -1;
          e.cd -= dt;
          if (e.cd <= 0 && d < 175) {
            e.st = 'wind';
            e.wt = 0.45;
            e.ca = Math.atan2(tgt.y - 6 - (e.y - 6), tgt.x - e.x);
            e.face = Math.cos(e.ca) >= 0 ? 1 : -1;
          }
        }
        break;
      case 'slammer':
        if (e.st === 'wind') {
          e.wt -= dt;
          if (e.wt <= 0) {
            e.st = 'rest';
            e.rt = 0.9;
          }
        } else if (e.st === 'rest') {
          e.rt -= dt;
          if (e.rt <= 0) e.st = 'idle';
        } else {
          e.cd -= dt;
          if (d < 36 && e.cd <= 0) {
            e.st = 'wind';
            e.wt = 0.65;
            e.cd = 2.4;
            G.hazards.push({ kind: 'circle', x: e.x, y: e.y - 2, r: 32, delay: 0.65, dmg: e.atk * 1.35, color: '#FF9A3D', small: true, srcLevel: e.level });
            if (e.id === 'golem') {
              for (var gi = 0; gi < 4; gi++) {
                G.hazards.push({
                  kind: 'line', x: e.x, y: e.y - 2, ang: (gi * Math.PI) / 2, len: 68, w: 12,
                  delay: 0.75, linger: 0.22, dmg: e.atk * 1.0, color: '#6CE5F5', srcLevel: e.level,
                });
              }
            }
          } else moveToward(e, tgt.x, tgt.y, spd, dt);
        }
        break;
      case 'chaser':
        if (e.st === 'wind') {
          e.wt -= dt;
          if (e.wt <= 0) {
            e.st = 'lunge';
            e.lt = 0.22;
            e.hitOnce = false;
            if (e.id === 'hound') {
              effect({ type: 'slash', x: e.x + Math.cos(e.ca) * 8, y: e.y - 5 + Math.sin(e.ca) * 8, r: 16, ang: e.ca, arc: 1.9, life: 0.2, color: '#FF7A2C', heavy: true });
              particles(e.x, e.y - 4, '#FFD23F', 5, 55, 0.22, 2);
            }
          }
        } else if (e.st === 'lunge') {
          e.lt -= dt;
          H.moveEntity(e, Math.cos(e.ca) * spd * 3.1 * dt, Math.sin(e.ca) * spd * 3.1 * dt);
          if (e.id === 'hound' && Math.random() < 0.6) particles(e.x, e.y - 4, '#FF7A2C', 1, 25, 0.2, 2);
          if (!e.hitOnce && dp < e.r + p.r + 3) {
            e.hitOnce = true;
            hurtPlayer(e.atk, e.level);
          }
          if (e.lt <= 0 || e.hitWall) {
            if (e.id === 'bat') {
              effect({ type: 'ring', x: e.x, y: e.y - 4, r: 28, life: 0.28, color: '#C77DFF' });
              effect({ type: 'ring', x: e.x, y: e.y - 4, r: 18, life: 0.2, color: '#F5E1FF' });
              if (!e.hitOnce && Math.hypot(p.x - e.x, p.y - e.y) <= 28 + p.r) {
                hurtPlayer(e.atk * 0.55, e.level);
              }
            }
            if (e.id === 'hound' && (e.comboStep || 0) < 1 && !e.hitWall) {
              e.comboStep = 1;
              e.st = 'wind';
              e.wt = 0.28;
              e.ca = angTo(e, tgt);
              e.face = Math.cos(e.ca) >= 0 ? 1 : -1;
            } else {
              e.comboStep = 0;
              e.st = 'rest';
              e.rt = 0.55;
              e.cd = rand(1.1, 1.6);
            }
          }
        } else if (e.st === 'rest') {
          e.rt -= dt;
          if (e.rt <= 0) e.st = 'idle';
        } else {
          e.cd -= dt;
          if (d < 46 && e.cd <= 0) {
            e.comboStep = 0;
            e.st = 'wind';
            e.wt = 0.35;
            e.ca = angTo(e, tgt);
            e.face = Math.cos(e.ca) >= 0 ? 1 : -1;
          } else {
            var ca = angTo(e, tgt) + Math.sin(G.time * 5 + e.bob) * 0.55;
            H.moveEntity(e, Math.cos(ca) * spd * dt, Math.sin(ca) * spd * dt);
            e.face = Math.cos(ca) > 0 ? 1 : -1;
          }
        }
        break;
    }
  }

  function separate() {
    var list = G.enemies;
    for (var i = 0; i < list.length; i++) {
      var a = list[i];
      if (a.dead) continue;
      for (var j = i + 1; j < list.length; j++) {
        var b = list[j];
        if (b.dead) continue;
        var dx = b.x - a.x;
        var dy = b.y - a.y;
        var min = a.r + b.r;
        var d2 = dx * dx + dy * dy;
        if (d2 > 0 && d2 < min * min) {
          var dd = Math.sqrt(d2);
          var push = (min - dd) * 0.5;
          var nx = dx / dd;
          var ny = dy / dd;
          if (a.kind !== 'boss') H.moveEntity(a, -nx * push, -ny * push);
          if (b.kind !== 'boss') H.moveEntity(b, nx * push, ny * push);
        }
      }
    }
  }

  function dropLoot(x, y, kind, amount) {
    G.drops.push({ kind: kind, amount: amount, x: x + rand(-6, 6), y: y + rand(-6, 6), vx: rand(-40, 40), vy: rand(-40, 40), t: 0 });
  }

  function awardItemDrop(x, y, item, quiet) {
    if (!item) return false;
    var ok = H.addItem(item);
    if (!ok) {
      if (!quiet) floater(x, y - 28, 'กระเป๋าเต็ม!', '#FF9A3D');
      return false;
    }
    var rar = D.RARITIES[item.rarity] || D.RARITIES.common;
    var isGear = item.kind === 'weapon' || item.kind === 'armor' || item.kind === 'ring';
    if (!quiet) {
      floater(x, y - (isGear ? 30 : 22), (item.qty > 1 ? 'x' + item.qty + ' ' : '') + item.name, rar.color, isGear && (item.rarity === 'rare' || item.rarity === 'epic' || item.rarity === 'legendary'));
    }
    if (isGear && (item.rarity === 'rare' || item.rarity === 'epic' || item.rarity === 'legendary')) {
      H.toast('ดรอปไอเทม ' + rar.label + '!', item.name + ' (Lv.' + item.level + ')', 'quest');
    }
    return true;
  }

  function zoneMaterialId(zoneId) {
    if (zoneId === 'spire') return 'ember_core';
    if (zoneId === 'ruins') return 'rune_dust';
    return Math.random() < 0.6 ? 'slime_gel' : 'beast_pelt';
  }

  function rollConsumableId() {
    var r = Math.random();
    if (r < 0.18) return 'atk_elixir';
    if (r < 0.48) return 'mp_potion';
    return 'hp_potion';
  }

  function killEnemy(e, rewarded) {
    if (e.dead) return;
    e.dead = true;
    particles(e.x, e.y - 6, e.kind === 'boss' || e.elite ? '#FFD23F' : '#FFFFFF', e.kind === 'boss' ? 60 : e.elite ? 24 : 12, e.kind === 'boss' ? 160 : 90, 0.6, e.kind === 'boss' ? 3 : 2);
    A.play('enemyDie');
    if (e.kind === 'boss') return H.onBossDefeated(e);
    if (e.id === 'imp') {
      G.hazards.push({
        kind: 'circle', x: e.x, y: e.y, r: 30, delay: 0.65,
        dmg: e.atk * 1.25, color: '#FF7A2C', small: true, srcLevel: e.level,
      });
      particles(e.x, e.y - 4, '#FF7A2C', 10, 75, 0.35, 2);
    }
    if (!rewarded) return;
    G.streak = (G.streak || 0) + 1;
    G.streakT = 10;
    var streakMult = G.streak >= 10 ? 1.3 : G.streak >= 5 ? 1.15 : 1;
    gainExp(Math.round(e.exp * streakMult));
    var g = randi(e.gold[0], e.gold[1]) * (e.elite ? 2.5 : 1) * streakMult;
    var coins = g > 20 ? 3 : g > 8 ? 2 : 1;
    for (var i = 0; i < coins; i++) dropLoot(e.x, e.y, 'gold', Math.max(1, Math.round(g / coins)));
    if (e.elite) {
      dropLoot(e.x, e.y, 'shard', 1);
      floater(e.x, e.y - 26, 'ELITE!', '#FFD23F', true);
      awardItemDrop(e.x, e.y, D.makeStackItem(zoneMaterialId(G.zoneId), randi(1, 2)), true);
      if (Math.random() < 0.4) awardItemDrop(e.x, e.y, D.makeStackItem(rollConsumableId(), 1), true);
      if (Math.random() < 0.75) awardItemDrop(e.x, e.y, D.generateGear(pick(['weapon', 'armor', 'ring']), e.level, D.rollRarity('elite'), G.save.classId));
    } else {
      if (Math.random() < 0.07 * (e.mult > 2 ? 1.6 : 1)) dropLoot(e.x, e.y, 'shard', 1);
      if (Math.random() < 0.35) awardItemDrop(e.x, e.y, D.makeStackItem(zoneMaterialId(G.zoneId), 1), true);
      if (Math.random() < 0.14) awardItemDrop(e.x, e.y, D.makeStackItem(rollConsumableId(), 1), true);
      if (Math.random() < 0.18) awardItemDrop(e.x, e.y, D.generateGear(pick(['weapon', 'armor', 'ring']), e.level, D.rollRarity('normal'), G.save.classId));
    }
    if (Math.random() < 0.035) dropLoot(e.x, e.y, 'potion', 1);
    G.save.totalKills = (G.save.totalKills || 0) + 1;
    H.questProgress(e.id, G.zoneId, false, !!e.elite);
  }

  function openProp(pr) {
    if (!pr || pr.opened) return;
    pr.opened = true;
    var z = D.ZONES[G.zoneId] || { mult: 1 };
    var mult = z.mult || 1;
    if (pr.kind === 'aether') {
      A.play('forgeOk');
      particles(pr.x, pr.y - 6, '#7FE3F0', 22, 110, 0.55, 2.5);
      effect({ type: 'ring', x: pr.x, y: pr.y - 4, r: 28, life: 0.35, color: '#7FE3F0' });
      var shards = randi(1, 2);
      for (var i = 0; i < shards; i++) dropLoot(pr.x, pr.y, 'shard', 1);
      dropLoot(pr.x, pr.y, 'gold', Math.round(randi(14, 24) * mult));
      floater(pr.x, pr.y - 20, '+' + shards + ' Shard', '#7FE3F0', true);
    } else {
      A.play('quest');
      particles(pr.x, pr.y - 6, '#FFD23F', 24, 110, 0.55, 2.5);
      effect({ type: 'ring', x: pr.x, y: pr.y - 4, r: 26, life: 0.35, color: '#FFD23F' });
      var gTotal = Math.round(randi(28, 48) * mult);
      for (var j = 0; j < 4; j++) dropLoot(pr.x, pr.y, 'gold', Math.max(1, Math.round(gTotal / 4)));
      if (Math.random() < 0.6) dropLoot(pr.x, pr.y, 'shard', 1);
      if (Math.random() < 0.4) dropLoot(pr.x, pr.y, 'potion', 1);
      var chestLv = clamp(Math.max(G.save.level, z.minLv || 1), z.minLv || 1, z.maxLv || D.MAX_LEVEL);
      awardItemDrop(pr.x, pr.y, D.generateGear(pick(['weapon', 'armor', 'ring']), chestLv, D.rollRarity('chest'), G.save.classId));
      if (Math.random() < 0.65) awardItemDrop(pr.x, pr.y, D.makeStackItem(rollConsumableId(), 1), true);
      floater(pr.x, pr.y - 20, 'TREASURE!', '#FFD23F', true);
      if (H.zoneQuestProgress) H.zoneQuestProgress('chest', 'chest', G.zoneId);
    }
    H.persist();
  }

  // ---------- boss ----------
  function spawnBoss() {
    var z = D.ZONES[G.zoneId];
    var def = D.BOSSES[z.boss];
    var a = G.map.arena;
    var st = D.bossStats(def);
    var b = {
      kind: 'boss', id: def.id, def: def, level: st.level, x: a.x, y: a.y - 12, r: def.radius, hp: st.hp, maxHp: st.hp, atk: st.atk, exp: st.exp, gold: st.gold, speed: def.speed,
      scale: def.scale, sprite: 'mon:' + def.sprite + (def.tint ? ':' + def.tint : def.id === 'mossking' ? ':kingslime' : ''),
      t: 1.6, flash: 0, face: 1, stun: 0, slow: 0, contactCd: 0, phase2: false, hop: 0, hidden: false, charging: null, bob: 0, spawnT: 0.8, lastPat: '',
    };
    G.enemies.push(b);
    G.boss = b;
    H.el.boss.classList.remove('is-hidden');
    H.el.bossName.textContent = def.name;
    A.play('bossRoar');
    if (A.setBgm) A.setBgm('boss');
    G.shake = 8;
    effect({ type: 'boom', x: b.x, y: b.y, r: 70, life: 0.6, color: def.color });
    H.chat('ระบบ', def.name + ' ปรากฏตัวที่แท่นบูชา!', true);
  }

  function bossPattern(b, name) {
    var p = G.player;
    var ph = b.phase2;
    var i, n;
    b.lastPat = name;
    A.play('telegraph');
    switch (name) {
      case 'jumpSlam':
        var tx = p.x, ty = p.y;
        if (H.blocked(tx, ty, b.r)) {
          var anchor = G.map.arena || { x: b.x, y: b.y };
          for (i = 1; i <= 16; i++) {
            var frac = i / 16;
            var cx = p.x + (anchor.x - p.x) * frac;
            var cy = p.y + (anchor.y - p.y) * frac;
            if (!H.blocked(cx, cy, b.r)) {
              tx = cx;
              ty = cy;
              break;
            }
          }
          if (H.blocked(tx, ty, b.r)) {
            tx = b.x;
            ty = b.y;
          }
        }
        G.hazards.push({ kind: 'circle', x: tx, y: ty, r: 42, delay: 0.95, dmg: b.atk * 1.5, color: b.def.color, srcLevel: b.level });
        b.jump = { sx: b.x, sy: b.y, tx: tx, ty: ty, t: 0, dur: 0.95 };
        schedule(0.95, function () {
          if (b.dead) return;
          n = ph ? 12 : 8;
          for (i = 0; i < n; i++) bossShot(b, (i / n) * Math.PI * 2, 85, 0.7);
          G.shake = 7;
          A.play('slam');
          particles(b.x, b.y, '#C9A36B', 26, 140, 0.5, 3, 100);
        });
        return 1.0;
      case 'radial':
        n = ph ? 18 : 12;
        var off = Math.random() * Math.PI;
        for (i = 0; i < n; i++) bossShot(b, off + (i / n) * Math.PI * 2, 80, 0.8);
        if (ph)
          schedule(0.4, function () {
            if (b.dead) return;
            for (var j = 0; j < n; j++) bossShot(b, off + Math.PI / n + (j / n) * Math.PI * 2, 95, 0.8);
          });
        return 0.4;
      case 'summon':
        var alive = G.enemies.filter(function (e) {
          return e.minion && !e.dead;
        }).length;
        n = Math.min(ph ? 4 : 2, 6 - alive);
        for (i = 0; i < n; i++) {
          var a = (i / Math.max(1, n)) * Math.PI * 2 + rand(0, 1);
          var sx = b.x + Math.cos(a) * 40;
          var sy = b.y + Math.sin(a) * 30;
          if (!H.blocked(sx, sy, 6)) {
            spawnEnemy(b.def.minion, sx, sy, { minion: true, aggro: true });
            particles(sx, sy, b.def.color, 10, 60, 0.4, 2);
          }
        }
        return 0.6;
      case 'circleRain':
        n = ph ? 8 : 5;
        G.hazards.push({ kind: 'circle', x: p.x, y: p.y, r: 26, delay: 1.0, dmg: b.atk * 1.25, color: b.def.color, srcLevel: b.level });
        for (i = 1; i < n; i++) G.hazards.push({ kind: 'circle', x: p.x + rand(-70, 70), y: p.y + rand(-55, 55), r: 26, delay: rand(0.8, 1.4), dmg: b.atk * 1.25, color: b.def.color, srcLevel: b.level });
        return 0.8;
      case 'laserCross':
        var base = ph && Math.random() < 0.5 ? Math.PI / 4 : 0;
        for (i = 0; i < 4; i++) G.hazards.push({ kind: 'line', x: b.x, y: b.y - 10, ang: base + (i * Math.PI) / 2, len: 260, w: 16, delay: 1.0, linger: 0.35, dmg: b.atk * 1.5, color: b.def.color, srcLevel: b.level });
        if (ph) schedule(1.2, function () {
          if (b.dead) return;
          for (var j = 0; j < 4; j++) G.hazards.push({ kind: 'line', x: b.x, y: b.y - 10, ang: base + Math.PI / 4 + (j * Math.PI) / 2, len: 260, w: 16, delay: 0.9, linger: 0.35, dmg: b.atk * 1.5, color: b.def.color, srcLevel: b.level });
        });
        b.root = ph ? 2.4 : 1.4;
        return ph ? 1.8 : 1.2;
      case 'teleport':
        b.hidden = true;
        particles(b.x, b.y - 10, b.def.color, 30, 90, 0.5, 3);
        schedule(0.55, function () {
          if (b.dead) return;
          for (var k = 0; k < 12; k++) {
            var ta = Math.random() * Math.PI * 2;
            var nx = p.x + Math.cos(ta) * 75;
            var ny = p.y + Math.sin(ta) * 60;
            if (!H.blocked(nx, ny, b.r)) {
              b.x = nx;
              b.y = ny;
              break;
            }
          }
          b.hidden = false;
          particles(b.x, b.y - 10, b.def.color, 30, 90, 0.5, 3);
          var m = ph ? 14 : 10;
          for (var j = 0; j < m; j++) bossShot(b, (j / m) * Math.PI * 2, 75, 0.7);
        });
        return 0.8;
      case 'cone':
        var ca = angTo(b, p);
        b.face = Math.cos(ca) > 0 ? 1 : -1;
        G.hazards.push({ kind: 'cone', x: b.x, y: b.y - 10, ang: ca, len: 140, spread: ph ? 1.25 : 0.95, delay: 0.85, dmg: b.atk * 1.6, color: '#FF7A2C', fire: true, srcLevel: b.level });
        b.root = 1.1;
        return 1.0;
      case 'charge':
        var cha = angTo(b, p);
        G.hazards.push({ kind: 'line', x: b.x, y: b.y - 6, ang: cha, len: 220, w: 30, delay: 0.7, dmg: 0, color: '#FF7A2C', srcLevel: b.level });
        schedule(0.7, function () {
          if (b.dead) return;
          b.charging = { ang: cha, t: 0.58, hit: false };
          A.play('bossRoar');
        });
        b.root = 1.3;
        return 1.3;
    }
    return 0.5;
  }

  function bossShot(b, a, speed, mult) {
    G.projectiles.push({ team: 'e', x: b.x, y: b.y - 14, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, r: 4, dmg: b.atk * mult, life: 3.5, color: b.def.color, big: true, srcLevel: b.level });
  }

  function updateBoss(b, dt) {
    var p = G.player;
    b.flash -= dt;
    b.contactCd -= dt;
    b.slow -= dt;
    b.stun = 0;
    if (b.spawnT > 0) {
      b.spawnT -= dt;
      return;
    }
    if (!b.phase2 && b.hp < b.maxHp * 0.5) {
      b.phase2 = true;
      A.play('bossRoar');
      G.shake = 8;
      H.toast(b.def.name + ' โกรธจัด!', 'เฟส 2 — รูปแบบโจมตีรุนแรงขึ้น', 'bad');
      b.t = 0.8;
      effect({ type: 'boom', x: b.x, y: b.y - 10, r: 80, life: 0.5, color: '#FF5A5A' });
    }
    if (b.jump) {
      var J = b.jump;
      J.t += dt;
      var k = Math.min(1, J.t / J.dur);
      b.x = J.sx + (J.tx - J.sx) * k;
      b.y = J.sy + (J.ty - J.sy) * k;
      b.hop = Math.sin(k * Math.PI) * 50;
      if (k >= 1) {
        b.jump = null;
        b.hop = 0;
      }
      return;
    }
    if (b.charging) {
      var C = b.charging;
      C.t -= dt;
      H.moveEntity(b, Math.cos(C.ang) * 380 * dt, Math.sin(C.ang) * 380 * dt);
      particles(b.x, b.y, '#FF9A3D', 2, 40, 0.3, 3);
      if (!C.hit && dist(b, p) < b.r + p.r + 4) {
        C.hit = true;
        hurtPlayer(b.atk * 1.4, b.level);
      }
      if (C.t <= 0 || b.hitWall) {
        b.charging = null;
        b.hitWall = false;
        G.shake = 5;
      }
      return;
    }
    if (b.root > 0) b.root -= dt;
    else if (!b.hidden) {
      var d = dist(b, p);
      if (d > 46) moveToward(b, p.x, p.y, b.speed * (b.phase2 ? 1.35 : 1) * (b.slow > 0 ? 0.6 : 1), dt);
      b.face = p.x > b.x ? 1 : -1;
    }
    // keep boss near arena
    var a = G.map.arena;
    if (Math.hypot(b.x - a.x, b.y - a.y) > 230 && !b.hidden) moveToward(b, a.x, a.y, b.speed * 2, dt);
    b.t -= dt;
    if (b.t <= 0 && !b.hidden) {
      var pats = b.def.patterns;
      var choice = pick(pats);
      if (choice === b.lastPat && pats.length > 1) choice = pick(pats);
      var extra = bossPattern(b, choice);
      b.t = (b.phase2 ? 1.5 : 2.2) + (extra || 0);
    }
    if (!b.hidden && dist(b, p) < b.r + p.r && b.contactCd <= 0) {
      hurtPlayer(b.atk * 0.9, b.level);
      b.contactCd = 1;
    }
  }

  // ---------- hazards ----------
  function pointSegDist(px, py, x1, y1, x2, y2) {
    var dx = x2 - x1;
    var dy = y2 - y1;
    var l2 = dx * dx + dy * dy;
    var t = l2 ? clamp(((px - x1) * dx + (py - y1) * dy) / l2, 0, 1) : 0;
    return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
  }
  function hazardHits(hz, p) {
    var py = p.y - 4;
    if (hz.kind === 'circle') return Math.hypot(p.x - hz.x, py - hz.y) <= hz.r + p.r;
    if (hz.kind === 'line') {
      var x2 = hz.x + Math.cos(hz.ang) * hz.len;
      var y2 = hz.y + Math.sin(hz.ang) * hz.len;
      return pointSegDist(p.x, py, hz.x, hz.y, x2, y2) <= hz.w / 2 + p.r;
    }
    if (hz.kind === 'cone') {
      var d = Math.hypot(p.x - hz.x, py - hz.y);
      return d <= hz.len && angDiff(Math.atan2(py - hz.y, p.x - hz.x), hz.ang) <= hz.spread / 2;
    }
    return false;
  }
  function updateHazards(dt) {
    var p = G.player;
    for (var i = G.hazards.length - 1; i >= 0; i--) {
      var hz = G.hazards[i];
      hz.age = (hz.age || 0) + dt;
      if (!hz.fired && hz.age >= hz.delay) {
        hz.fired = true;
        hz.fireAge = 0;
        if (hz.pool) {
          particles(hz.x, hz.y, hz.color, 5, 35, 0.35, 2);
        } else {
          if (hz.dmg > 0 && hazardHits(hz, p)) hurtPlayer(hz.dmg, hz.srcLevel);
          if (hz.kind === 'circle') {
            particles(hz.x, hz.y, hz.color, hz.small ? 8 : 14, 90, 0.4, 2);
            if (!hz.small) A.play('slam');
            G.shake = Math.max(G.shake, hz.small ? 2 : 3.5);
          } else if (hz.fire) {
            for (var k = 0; k < 40; k++) {
              var a = hz.ang + rand(-hz.spread / 2, hz.spread / 2);
              var s = rand(60, 220);
              G.particles.push({ x: hz.x, y: hz.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.5, max: 0.5, color: pick(['#FF7A2C', '#FFD166', '#FF4E2C']), size: 3, grav: -20 });
            }
            A.play('slam');
          }
        }
      }
      if (hz.fired) {
        hz.fireAge += dt;
        if (hz.pool) {
          hz.tickCd = (hz.tickCd || 0) - dt;
          if (hz.fireAge < hz.linger && hazardHits(hz, p)) {
            if (hz.slowPlayer) p.slow = Math.max(p.slow || 0, hz.slowPlayer);
            if (hz.dmg > 0 && hz.tickCd <= 0) {
              hz.tickCd = hz.tickEvery || 0.55;
              hurtPlayer(hz.dmg, hz.srcLevel);
            }
          }
          if (Math.random() < 0.14) {
            var pa = Math.random() * Math.PI * 2;
            var pr = Math.random() * hz.r * 0.78;
            G.particles.push({ x: hz.x + Math.cos(pa) * pr, y: hz.y + Math.sin(pa) * pr * 0.65, vx: 0, vy: -18, life: 0.35, max: 0.35, color: hz.color, size: 2, grav: 0 });
          }
        } else if (hz.linger && hz.fireAge < hz.linger && hz.dmg > 0 && !hz.hitOnce && hazardHits(hz, p)) {
          hz.hitOnce = true;
          hurtPlayer(hz.dmg * 0.5, hz.srcLevel);
        }
        if (hz.fireAge > (hz.linger || 0.25)) G.hazards.splice(i, 1);
      }
    }
  }

  // ---------- projectiles ----------
  function updateProjectiles(dt) {
    var p = G.player;
    for (var i = G.projectiles.length - 1; i >= 0; i--) {
      var pr = G.projectiles[i];
      if (!pr) continue;
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      pr.life -= dt;
      var dead = pr.life <= 0 || H.projBlocked(pr.x, pr.y + 4);
      if (!dead && pr.team === 'p') {
        for (var j = 0; j < G.enemies.length; j++) {
          var e = G.enemies[j];
          if (e.dead || e.hidden || pr.hit.indexOf(e) >= 0) continue;
          var ey = e.y - (e.kind === 'boss' ? e.r : 6);
          if (Math.hypot(e.x - pr.x, ey - pr.y) <= e.r + pr.r + (e.kind === 'boss' ? 4 : 0)) {
            damageEnemy(e, pr.dmg, { kb: pr.kind === 'bolt' ? 5 : 3, kbAng: Math.atan2(pr.vy, pr.vx), noCrit: pr.noCrit, noReward: pr.noReward, color: pr.kind === 'light' ? '#FFF6A8' : null });
            pr.hit.push(e);
            if (pr.kind === 'bolt') {
              particles(pr.x, pr.y, '#9ED8F5', 6, 60, 0.3, 2);
            }
            if (pr.pierce > 0) pr.pierce--;
            else {
              dead = true;
              break;
            }
          }
        }
        if (!dead && G.props) {
          for (var bp = 0; bp < G.props.length; bp++) {
            var bpr = G.props[bp];
            if (!bpr.breakable || bpr.opened) continue;
            if (Math.hypot(bpr.x - pr.x, bpr.y - 4 - pr.y) <= (bpr.r || 8) + pr.r) {
              breakProp(bpr);
              if (pr.pierce > 0) pr.pierce--;
              else {
                dead = true;
                break;
              }
            }
          }
        }
      } else if (!dead && pr.team === 'e') {
        if (Math.hypot(p.x - pr.x, p.y - 6 - pr.y) <= p.r + pr.r) {
          hurtPlayer(pr.dmg, pr.srcLevel);
          dead = true;
        }
      }
      if (dead) {
        if (pr.team === 'e') particles(pr.x, pr.y, pr.color, 4, 40, 0.25, 2);
        G.projectiles.splice(i, 1);
      }
    }
  }

  function updateTraps(dt) {
    for (var i = G.traps.length - 1; i >= 0; i--) {
      var t = G.traps[i];
      t.life -= dt;
      t.tick -= dt;
      var list = enemiesInRadius(t.x, t.y, t.r);
      list.forEach(function (e) {
        if (e.kind === 'boss') return;
        var a = Math.atan2(t.y - e.y, t.x - e.x);
        if (Math.hypot(t.x - e.x, t.y - e.y) > 6) H.moveEntity(e, Math.cos(a) * 46 * dt, Math.sin(a) * 46 * dt);
      });
      if (t.tick <= 0) {
        t.tick = 0.5;
        list.forEach(function (e) {
          damageEnemy(e, t.pow, { noCrit: false, color: '#BDF4FF' });
        });
      }
      if (Math.random() < 0.78) {
        var a2 = Math.random() * Math.PI * 2;
        var rad = t.r * (0.45 + Math.random() * 0.48);
        var pCol = Math.random() < 0.35 ? '#52E06B' : Math.random() < 0.6 ? '#3AD6C8' : 'rgba(220,255,245,0.92)';
        G.particles.push({ x: t.x + Math.cos(a2) * rad, y: t.y + Math.sin(a2) * rad * 0.72, vx: -Math.sin(a2) * 72, vy: Math.cos(a2) * 44 - 8, life: 0.42, max: 0.42, color: pCol, size: Math.random() < 0.3 ? 3 : 2, grav: 0 });
      }
      if (t.life <= 0) G.traps.splice(i, 1);
    }
  }

  // ---------- drops ----------
  function updateDrops(dt) {
    var p = G.player;
    var damp = Math.pow(0.88, dt * 60);
    for (var i = G.drops.length - 1; i >= 0; i--) {
      var d = G.drops[i];
      d.t += dt;
      var nx = d.x + d.vx * dt;
      var ny = d.y + d.vy * dt;
      if (!H.solidAt(nx, d.y)) d.x = nx;
      else d.vx = -d.vx * 0.4;
      if (!H.solidAt(d.x, ny)) d.y = ny;
      else d.vy = -d.vy * 0.4;
      d.vx *= damp;
      d.vy *= damp;
      var dd = Math.hypot(p.x - d.x, p.y - 4 - d.y);
      if (d.t > 0.35 && dd < 56) {
        var a = Math.atan2(p.y - 4 - d.y, p.x - d.x);
        var s = 160 * (1 - dd / 70) + 40;
        d.x += Math.cos(a) * s * dt;
        d.y += Math.sin(a) * s * dt;
      }
      if (d.t > 0.35 && dd < 8) {
        if (d.kind === 'gold') {
          G.save.gold += d.amount;
          floater(p.x, p.y - 20, '+' + d.amount + 'G', '#FFD23F');
          A.play('coin');
        } else if (d.kind === 'shard') {
          G.save.shards += d.amount;
          floater(p.x, p.y - 24, '+' + d.amount + ' Shard', '#7FE3F0', true);
          A.play('quest');
        } else if (d.kind === 'potion') {
          G.save.potions += d.amount;
          floater(p.x, p.y - 24, '+1 ยา', '#FF8A8A', true);
          A.play('coin');
        } else if (d.kind === 'hpOrb') {
          var hAmt = Math.max(8, Math.round(G.d.maxHp * 0.1));
          p.hp = Math.min(G.d.maxHp, p.hp + hAmt);
          floater(p.x, p.y - 22, '+' + hAmt + ' HP', '#7CFF8A');
          A.play('heal');
        } else if (d.kind === 'mpOrb') {
          var mAmt = Math.max(8, Math.round(G.d.maxMp * 0.14));
          p.mp = Math.min(G.d.maxMp, p.mp + mAmt);
          floater(p.x, p.y - 22, '+' + mAmt + ' MP', '#7FE3F0');
          A.play('coin');
        }
        G.drops.splice(i, 1);
      } else if (d.t > 60) G.drops.splice(i, 1);
    }
  }

  function useShrine(sh) {
    if (!sh || !G.player) return;
    var p = G.player;
    if (sh.cd > 0) {
      floater(sh.x, sh.y - 22, 'รอ ' + Math.ceil(sh.cd) + 's', '#9AA0A6');
      return;
    }
    sh.cd = 45;
    if (H.zoneQuestProgress) H.zoneQuestProgress('shrine', sh.kind, G.zoneId);
    G.buffs = G.buffs || { atkElixir: 0, cdBoost: 0, atkShrine: 0, speedBoost: 0 };
    if (sh.kind === 'spring') {
      var h = Math.round(G.d.maxHp * 0.5);
      var m = Math.round(G.d.maxMp * 0.5);
      p.hp = Math.min(G.d.maxHp, p.hp + h);
      p.mp = Math.min(G.d.maxMp, p.mp + m);
      p.slow = 0;
      effect({ type: 'ring', x: sh.x, y: sh.y - 6, r: 34, life: 0.45, color: '#7FE3F0' });
      particles(sh.x, sh.y - 8, '#7CFF8A', 18, 85, 0.5, 2);
      floater(p.x, p.y - 24, '+50% HP/MP!', '#7CFF8A', true);
      A.play('heal');
    } else if (sh.kind === 'obelisk') {
      G.buffs.cdBoost = 30;
      H.refreshDerived();
      effect({ type: 'runeBurst', x: sh.x, y: sh.y - 8, r: 36, life: 0.45, color: '#6CE5F5' });
      particles(sh.x, sh.y - 8, '#7FE3F0', 18, 90, 0.5, 2);
      floater(p.x, p.y - 24, 'CD -25% (30s)', '#7FE3F0', true);
      A.play('cast');
    } else if (sh.kind === 'brazier') {
      G.buffs.atkShrine = 30;
      H.refreshDerived();
      effect({ type: 'ring', x: sh.x, y: sh.y - 8, r: 36, life: 0.45, color: '#FF9A3D' });
      particles(sh.x, sh.y - 8, '#FFD23F', 20, 95, 0.5, 2);
      floater(p.x, p.y - 24, 'ATK +20% (30s)', '#FF9A3D', true);
      A.play('levelUp');
    }
  }

  function updateZoneMechanics(dt) {
    var p = G.player;
    if (!p || !G.map) return;
    // Shrine cooldowns
    (G.shrines || []).forEach(function (sh) {
      if (sh.cd > 0) sh.cd = Math.max(0, sh.cd - dt);
    });
    // Ruins Rune Speed Pads
    (G.map.speedPads || []).forEach(function (sp) {
      if (Math.hypot(p.x - sp.x, p.y - sp.y) <= (sp.r || 13) + p.r) {
        if (!G.buffs || G.buffs.speedBoost < 2.2) {
          G.buffs = G.buffs || { atkElixir: 0, cdBoost: 0, atkShrine: 0, speedBoost: 0 };
          G.buffs.speedBoost = 3.0;
          H.refreshDerived();
          effect({ type: 'ring', x: sp.x, y: sp.y, r: 22, life: 0.3, color: '#6CE5F5' });
          particles(sp.x, sp.y, '#E8FEFF', 10, 75, 0.35, 2);
          floater(p.x, p.y - 22, 'SPEED +35%!', '#6CE5F5');
          A.play('dash');
        }
      }
    });
    // Spire periodic Magma Vents (damage BOTH player and enemies)
    (G.vents || []).forEach(function (v) {
      v.t -= dt;
      if (v.st === 'idle' && v.t <= 0) {
        v.st = 'warn';
        v.t = 1.1;
        v.dur = 1.1;
      } else if (v.st === 'warn' && v.t <= 0) {
        v.st = 'erupt';
        v.t = 0.35;
        v.dur = 0.35;
        effect({ type: 'boom', x: v.x, y: v.y, r: v.r, life: 0.32, color: '#FF7A2C' });
        effect({ type: 'ring', x: v.x, y: v.y, r: v.r + 6, life: 0.35, color: '#FFD23F' });
        particles(v.x, v.y, '#FF7A2C', 14, 110, 0.45, 2.5, -40);
        if (Math.hypot(p.x - v.x, p.y - v.y) <= v.r + p.r) {
          hurtPlayer(Math.max(10, (G.save.level || 25) * 1.4), G.save.level);
        }
        G.enemies.forEach(function (e) {
          if (e.dead || e.hidden) return;
          if (Math.hypot(e.x - v.x, e.y - v.y) <= v.r + e.r) {
            damageEnemy(e, Math.max(24, e.maxHp * 0.14), { noCrit: true, color: '#FF7A2C', kb: 6, kbAng: angTo(v, e) });
          }
        });
      } else if (v.st === 'erupt' && v.t <= 0) {
        v.st = 'idle';
        v.t = rand(3.2, 4.8);
      }
    });
  }

  // ---------- companions / wanderers ----------
  function makeCompanion(id) {
    var def = D.COMPANIONS[id];
    var p = G.player;
    return { kind: 'comp', id: id, def: def, sprite: 'npc:' + id, x: p.x - 14, y: p.y + 6, r: 5, face: 1, walkT: 0, cd: 1, healCd: 2, moving: false };
  }

  function updateCompanion(c, dt) {
    var p = G.player;
    c.cd -= dt;
    c.healCd -= dt;
    var spd = G.d.move * 1.08;
    var fx = p.x - Math.cos(p.moveAng) * 18 + (c.id === 'tank' ? 10 : -10);
    var fy = p.y - Math.sin(p.moveAng) * 14;
    var target = null;
    if (G.zoneId !== 'town') target = nearestEnemy(p, c.id === 'tank' ? 110 : 140);
    if (dist(c, p) > 240) {
      c.x = p.x - 10;
      c.y = p.y + 8;
    }
    c.moving = false;
    if (c.id === 'tank' && target && dist(target, p) < 130) {
      if (dist(c, target) > target.r + 10) {
        moveToward(c, target.x, target.y, spd, dt);
        c.moving = true;
      } else if (c.cd <= 0) {
        c.cd = 0.9;
        damageEnemy(target, G.d.atk * 0.45 + G.save.level * 2, { kb: 4, noCrit: true, color: '#FFE9A8', kbAng: angTo(c, target) });
        effect({ type: 'slash', x: c.x, y: c.y - 6, ang: angTo(c, target), r: 18, arc: 1.6, life: 0.15, color: '#FFE9A8' });
      }
    } else if (Math.hypot(fx - c.x, fy - c.y) > 10) {
      moveToward(c, fx, fy, spd * (Math.hypot(fx - c.x, fy - c.y) > 50 ? 1.4 : 1), dt);
      c.moving = true;
    }
    if (c.id === 'healer') {
      if (c.healCd <= 0 && p.hp < G.d.maxHp * 0.85 && G.zoneId !== 'town') {
        c.healCd = 3.2;
        var amt = Math.round(G.d.maxHp * 0.08 + G.save.level * 2);
        p.hp = Math.min(G.d.maxHp, p.hp + amt);
        floater(p.x, p.y - 22, '+' + amt, '#7CFF8A');
        particles(p.x, p.y - 8, '#FFF6A8', 10, 40, 0.5, 2, -40);
        A.play('heal');
      }
      if (target && c.cd <= 0) {
        c.cd = 1.4;
        var a = Math.atan2(target.y - 6 - (c.y - 6), target.x - c.x);
        G.projectiles.push({ team: 'p', kind: 'light', x: c.x, y: c.y - 6, vx: Math.cos(a) * 190, vy: Math.sin(a) * 190, r: 3, dmg: G.d.atk * 0.32 + G.save.level, life: 1, pierce: 0, hit: [], noCrit: true, ang: a });
      }
    }
    if (c.moving) c.walkT += dt * 7;
    if (target) c.face = target.x > c.x ? 1 : -1;
  }

  function makeWanderer(def, x, y) {
    var key = def.classId === 'knight' ? 'w_knight' : def.classId === 'ranger' ? 'w_ranger' : def.name === 'Pim' ? 'w_mage2' : 'w_mage';
    return { kind: 'wand', name: def.name, title: def.title, sprite: 'npc:' + key, classId: def.classId, x: x, y: y, r: 5, tx: x, ty: y, wait: rand(0.5, 3), face: 1, walkT: 0, bubble: null, cd: 0, moving: false };
  }

  function updateWanderer(w, dt) {
    w.wait -= dt;
    w.cd -= dt;
    w.moving = false;
    if (w.bubble) {
      w.bubble.t -= dt;
      if (w.bubble.t <= 0) w.bubble = null;
    }
    var target = null;
    if (G.zoneId !== 'town') {
      var best = 150;
      G.enemies.forEach(function (e) {
        if (e.dead || e.hidden || e.kind === 'boss') return;
        var d = dist(w, e);
        if (d < best) {
          best = d;
          target = e;
        }
      });
    }
    if (target) {
      var range = w.classId === 'knight' ? target.r + 12 : 70;
      if (dist(w, target) > range) {
        moveToward(w, target.x, target.y, 60, dt);
        w.moving = true;
      } else if (w.cd <= 0) {
        w.cd = 1.1;
        var dmg = Math.max(1, Math.round(target.maxHp * 0.09));
        if (w.classId === 'knight') {
          effect({ type: 'slash', x: w.x, y: w.y - 6, ang: angTo(w, target), r: 20, arc: 1.6, life: 0.15, color: '#FFFFFF' });
          damageEnemy(target, dmg, { noCrit: true, noReward: true, color: '#C8D2DC' });
        } else {
          var a = Math.atan2(target.y - w.y, target.x - w.x);
          G.projectiles.push({ team: 'p', kind: w.classId === 'mage' ? 'bolt' : 'arrow', x: w.x, y: w.y - 6, vx: Math.cos(a) * 200, vy: Math.sin(a) * 200, r: 3, dmg: dmg, life: 0.8, pierce: 0, hit: [], noCrit: true, ang: a, noReward: true });
        }
      }
      w.face = target.x > w.x ? 1 : -1;
    } else if (w.wait <= 0) {
      if (Math.hypot(w.tx - w.x, w.ty - w.y) < 4) {
        w.wait = rand(1.5, 5);
        var pt = G.zoneId === 'town' ? { x: (13 + Math.random() * 18) * T, y: (11 + Math.random() * 12) * T } : H.randomOpenPoint(0, false);
        if (pt && !H.blocked(pt.x, pt.y, 5)) {
          w.tx = pt.x;
          w.ty = pt.y;
        }
      } else {
        w.hitWall = false;
        moveToward(w, w.tx, w.ty, 42, dt);
        w.moving = true;
        if (w.hitWall) {
          w.tx = w.x;
          w.ty = w.y;
        }
      }
    }
    if (w.moving) w.walkT += dt * 6;
  }

  // ---------- progression ----------
  function gainExp(n) {
    var s = G.save;
    if (s.level >= D.MAX_LEVEL) return;
    s.exp += n;
    var prevLv = s.level;
    var leveled = false;
    while (s.level < D.MAX_LEVEL && s.exp >= D.expToNext(s.level)) {
      s.exp -= D.expToNext(s.level);
      s.level++;
      leveled = true;
    }
    if (s.level >= D.MAX_LEVEL) s.exp = 0;
    if (leveled) {
      H.refreshDerived();
      G.player.hp = G.d.maxHp;
      G.player.mp = G.d.maxMp;
      var unlockedNames = [];
      D.CLASSES[s.classId].skills.forEach(function (id) {
        var u = D.SKILLS[id].unlock;
        if (u > prevLv && u <= s.level) unlockedNames.push(D.SKILLS[id].name);
      });
      var unlockNote = unlockedNames.length ? ' • ปลดล็อกสกิล ' + unlockedNames.join(', ') + '!' : '';
      H.toast('LEVEL UP! Lv.' + s.level, '+3 Stat Point • +1 Skill Point' + unlockNote, 'level');
      A.play('levelUp');
      particles(G.player.x, G.player.y - 8, '#FFD23F', 40, 120, 0.8, 3, -60);
      effect({ type: 'ring', x: G.player.x, y: G.player.y - 6, r: 40, life: 0.6, color: '#FFD23F', follow: true });
      H.chat('ระบบ', s.name + ' อัปเลเวลเป็น Lv.' + s.level + '!', true);
      if (s.level >= 5) H.unlockAch('level_5');
      D.ZONE_ORDER.forEach(function (z) {
        if (s.unlockedZones.indexOf(z) < 0 && s.level >= D.ZONES[z].rec) {
          s.unlockedZones.push(z);
          H.chat('ระบบ', 'ปลดล็อกพื้นที่ใหม่: ' + D.ZONES[z].name, true);
        }
      });
      H.persist();
      H.submitScore(true);
    }
  }

  Object.assign(H, {
    schedule: schedule, particles: particles, floater: floater, effect: effect,
    makePlayer: makePlayer, updatePlayer: updatePlayer, hurtPlayer: hurtPlayer, damageEnemy: damageEnemy,
    spawnEnemy: spawnEnemy, spawnZoneEnemy: spawnZoneEnemy, updateEnemy: updateEnemy, separate: separate,
    spawnBoss: spawnBoss, updateBoss: updateBoss, updateHazards: updateHazards, updateProjectiles: updateProjectiles,
    updateTraps: updateTraps, updateDrops: updateDrops, dropLoot: dropLoot, openProp: openProp, awardItemDrop: awardItemDrop,
    useShrine: useShrine, updateZoneMechanics: updateZoneMechanics,
    makeCompanion: makeCompanion, updateCompanion: updateCompanion, makeWanderer: makeWanderer, updateWanderer: updateWanderer,
    gainExp: gainExp, nearestEnemy: nearestEnemy, castSkill: castSkill,
  });
})();
