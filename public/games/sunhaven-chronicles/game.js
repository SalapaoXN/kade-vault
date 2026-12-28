/* SUNHAVEN CHRONICLES — part 3: zones, quests, renderer, UI/modals, input, SDK, main loop */
(function () {
  'use strict';
  var H = window.__SH;
  var D = H.D, S = H.S, A = H.A, SDK = H.SDK, G = H.G, T = H.T, el = H.el, canvas = H.canvas, ctx = H.ctx, view = H.view;
  var clamp = H.clamp, dist = H.dist, rand = H.rand, randi = H.randi, pick = H.pick, fmt = H.fmt, esc = H.esc;

  // ---------- toast & chat ----------
  function toast(title, sub, kind) {
    var d = document.createElement('div');
    d.className = 'sh-toast' + (kind ? ' sh-toast--' + kind : '');
    d.innerHTML = esc(title) + (sub ? '<small>' + esc(sub) + '</small>' : '');
    el.toasts.appendChild(d);
    setTimeout(function () {
      d.classList.add('is-out');
      setTimeout(function () {
        if (d.parentNode) d.parentNode.removeChild(d);
      }, 400);
    }, 2600);
  }

  function chat(who, text, isSys) {
    var li = document.createElement('li');
    if (isSys) li.className = 'is-system';
    li.innerHTML = '<b>[' + esc(who) + ']</b> ' + esc(text);
    el.chat.appendChild(li);
    while (el.chat.children.length > 4) el.chat.removeChild(el.chat.firstChild);
    setTimeout(function () {
      li.classList.add('is-fade');
      setTimeout(function () {
        if (li.parentNode) li.parentNode.removeChild(li);
      }, 600);
    }, 10000);
  }

  // ---------- quests ----------
  function currentQuestDef() {
    var s = G.save;
    if (s.quest) {
      return D.QUESTS.filter(function (q) {
        return q.id === s.quest.id;
      })[0] || null;
    }
    return null;
  }
  function nextMainQuest() {
    return D.QUESTS[G.save.questIndex] || null;
  }
  function questDone(def, prog) {
    if (!def || !prog) return false;
    for (var i = 0; i < def.goals.length; i++) if ((prog.counts[i] || 0) < def.goals[i].count) return false;
    return true;
  }
  function acceptQuest(isBounty) {
    var s = G.save;
    if (isBounty) {
      var b = D.bountyFor(s.level);
      s.bounty = { def: b, counts: [0] };
      toast('รับภารกิจค่าหัว!', b.title, 'quest');
    } else {
      var q = nextMainQuest();
      if (!q) return;
      s.quest = { id: q.id, counts: q.goals.map(function () { return 0; }) };
      toast('รับเควสต์ใหม่!', q.title, 'quest');
    }
    A.play('quest');
    H.persist();
    updateTracker();
  }
  function turnInQuest(isBounty) {
    var s = G.save;
    var def = isBounty ? s.bounty && s.bounty.def : currentQuestDef();
    var prog = isBounty ? s.bounty : s.quest;
    if (!def || !questDone(def, prog)) return;
    var r = def.reward;
    s.gold += r.gold || 0;
    s.shards += r.shards || 0;
    s.potions += r.potions || 0;
    if (isBounty) s.bounty = null;
    else {
      s.quest = null;
      s.questIndex++;
      if (s.questIndex >= 1) H.unlockAch('first_quest');
      if (def.id === 'q3' && s.unlockedZones.indexOf('ruins') < 0) s.unlockedZones.push('ruins');
      if (def.id === 'q5' && s.unlockedZones.indexOf('spire') < 0) s.unlockedZones.push('spire');
    }
    toast('ส่งเควสต์สำเร็จ!', '+' + r.exp + ' EXP  +' + r.gold + 'G' + (r.shards ? '  +' + r.shards + ' Shard' : '') + (r.potions ? '  +' + r.potions + ' ยา' : ''), 'quest');
    A.play('levelUp');
    H.gainExp(r.exp || 0);
    H.persist();
    updateTracker();
  }
  // ---------- zone quests ----------
  function zoneQuestState(zoneId) {
    var s = G.save;
    if (!s || !D.ZONE_QUESTS || !D.ZONE_QUESTS[zoneId]) return null;
    if (!s.zoneQuests || typeof s.zoneQuests !== 'object') s.zoneQuests = {};
    if (!s.zoneQuests[zoneId]) s.zoneQuests[zoneId] = { idx: 0, active: null };
    return s.zoneQuests[zoneId];
  }
  function zoneQuestDef(zoneId, qid) {
    var zqData = D.ZONE_QUESTS && D.ZONE_QUESTS[zoneId];
    if (!zqData || !qid) return null;
    var hit = zqData.chain.filter(function (q) { return q.id === qid; })[0];
    if (hit) return hit;
    if (zqData.repeatable && zqData.repeatable.id === qid) return zqData.repeatable;
    return null;
  }
  function nextZoneQuest(zoneId) {
    var zqData = D.ZONE_QUESTS && D.ZONE_QUESTS[zoneId];
    var zq = zoneQuestState(zoneId);
    if (!zqData || !zq) return null;
    if (zq.idx < zqData.chain.length) return zqData.chain[zq.idx];
    return zqData.repeatable || null;
  }
  function rollZoneQuestGear(rollKind, zoneId) {
    var z = D.ZONES[zoneId] || { minLv: 1, maxLv: D.MAX_LEVEL };
    var lv = clamp(Math.max(G.save.level || 1, z.minLv || 1), z.minLv || 1, z.maxLv || D.MAX_LEVEL);
    var r = Math.random();
    var rar = 'uncommon';
    if (rollKind === 'uncommon_rare') rar = r < 0.45 ? 'rare' : 'uncommon';
    else if (rollKind === 'rare_plus') rar = r < 0.08 ? 'legendary' : r < 0.35 ? 'epic' : 'rare';
    else if (rollKind === 'epic_rare') rar = r < 0.12 ? 'legendary' : r < 0.62 ? 'epic' : 'rare';
    return D.generateGear(pick(['weapon', 'armor', 'ring']), lv, rar, G.save.classId);
  }
  function gearRollLabel(rollKind) {
    if (rollKind === 'uncommon_rare') return 'สุ่มอุปกรณ์ Uncommon/Rare';
    if (rollKind === 'rare_plus') return 'การันตีอุปกรณ์ Rare+';
    if (rollKind === 'epic_rare') return 'การันตีอุปกรณ์ Rare/Epic';
    return 'สุ่มอุปกรณ์';
  }
  function ensureZoneQuestProps(def, zoneId) {
    if (!def || !def.goals || !G.props || G.zoneId !== zoneId) return;
    def.goals.forEach(function (g) {
      if (g.kind === 'break') {
        var avail = G.props.filter(function (pr) { return pr.breakable && !pr.opened && pr.kind === g.target; }).length;
        if (avail < g.count) {
          G.props.forEach(function (pr) {
            if (pr.breakable && pr.kind === g.target) pr.opened = false;
          });
        }
      } else if (g.kind === 'chest') {
        var chests = G.props.filter(function (pr) { return !pr.breakable && !pr.opened && pr.kind === 'chest'; }).length;
        if (chests < g.count) {
          G.props.forEach(function (pr) {
            if (!pr.breakable && pr.kind === 'chest') pr.opened = false;
          });
        }
      }
    });
  }
  function acceptZoneQuest(zoneId) {
    var zq = zoneQuestState(zoneId);
    var q = nextZoneQuest(zoneId);
    if (!zq || !q || zq.active) return;
    zq.active = { id: q.id, counts: q.goals.map(function () { return 0; }) };
    ensureZoneQuestProps(q, zoneId);
    toast('รับเควสต์พื้นที่!', q.title, 'quest');
    A.play('quest');
    H.persist();
    updateTracker();
  }
  function turnInZoneQuest(zoneId) {
    var s = G.save;
    var zq = zoneQuestState(zoneId);
    if (!zq || !zq.active) return;
    var def = zoneQuestDef(zoneId, zq.active.id);
    if (!def || !questDone(def, zq.active)) return;
    var r = def.reward || {};
    s.gold += r.gold || 0;
    s.shards += r.shards || 0;
    s.potions += r.potions || 0;
    var extraMsg = '';
    if (r.gearRoll) {
      var gear = rollZoneQuestGear(r.gearRoll, zoneId);
      if (H.addItem(gear)) {
        var gr = D.RARITIES[gear.rarity] || D.RARITIES.common;
        extraMsg = '  +' + gear.name + ' (' + gr.label + ')';
      } else {
        var fallbackG = D.sellValue(gear);
        s.gold += fallbackG;
        extraMsg = '  (กระเป๋าเต็ม +' + fallbackG + 'G)';
      }
    }
    if (!def.repeatable) zq.idx = (zq.idx || 0) + 1;
    zq.active = null;
    toast('ส่งเควสต์พื้นที่สำเร็จ!', '+' + (r.exp || 0) + ' EXP  +' + (r.gold || 0) + 'G' + (r.shards ? '  +' + r.shards + ' Shard' : '') + (r.potions ? '  +' + r.potions + ' ยา' : '') + extraMsg, 'quest');
    A.play('levelUp');
    H.gainExp(r.exp || 0);
    H.persist();
    updateTracker();
  }
  function zoneQuestProgress(kind, target, zoneId) {
    var zq = zoneQuestState(zoneId);
    if (!zq || !zq.active) return;
    var def = zoneQuestDef(zoneId, zq.active.id);
    if (!def) return;
    var wasDone = questDone(def, zq.active);
    var changed = false;
    def.goals.forEach(function (g, idx) {
      if ((zq.active.counts[idx] || 0) >= g.count) return;
      var hit = false;
      if (kind === 'kill' && g.kind === 'kill') {
        hit = g.target === target || (g.target === 'any' && (!g.zone || g.zone === zoneId));
      } else if (kind === 'elite' && g.kind === 'elite') {
        hit = true;
      } else if (kind === 'break' && g.kind === 'break') {
        hit = g.target === target;
      } else if (kind === 'chest' && g.kind === 'chest') {
        hit = true;
      } else if (kind === 'shrine' && g.kind === 'shrine') {
        hit = !g.target || g.target === 'any' || g.target === target;
      }
      if (hit) {
        zq.active.counts[idx] = (zq.active.counts[idx] || 0) + 1;
        changed = true;
      }
    });
    if (changed) {
      if (!wasDone && questDone(def, zq.active)) {
        var npc = D.ZONE_NPCS && D.ZONE_NPCS[zoneId];
        toast('เควสต์พื้นที่สำเร็จ!', 'กลับไปส่งที่ ' + (npc ? npc.name : 'NPC ประจำโซน'), 'quest');
        A.play('quest');
      }
      H.persist();
      updateTracker();
    }
  }

  function questProgress(monId, zoneId, isBoss, isElite) {
    var s = G.save;
    function apply(def, prog) {
      if (!def || !prog) return;
      var changed = false;
      var wasDone = questDone(def, prog);
      def.goals.forEach(function (g, idx) {
        if ((prog.counts[idx] || 0) >= g.count) return;
        var hit = (g.kind === 'kill' && !isBoss && g.target === monId) || (g.kind === 'boss' && isBoss && g.target === monId) || (g.kind === 'zoneKill' && !isBoss && g.target === zoneId);
        if (hit) {
          prog.counts[idx] = (prog.counts[idx] || 0) + 1;
          changed = true;
        }
      });
      if (changed && !wasDone && questDone(def, prog)) {
        toast('เควสต์สำเร็จแล้ว!', 'กลับไปส่งที่ Quest Keeper ในซันเฮเวน', 'quest');
        A.play('quest');
      }
    }
    apply(currentQuestDef(), s.quest);
    if (s.bounty) apply(s.bounty.def, s.bounty);
    if (!isBoss) {
      zoneQuestProgress('kill', monId, zoneId);
      if (isElite) zoneQuestProgress('elite', 'any', zoneId);
    }
    updateTracker();
  }

  function goalLabel(g, zoneId) {
    if (!g) return '';
    if (g.kind === 'kill') {
      if (g.target === 'any') {
        var zn = D.ZONES[g.zone || zoneId];
        return 'มอนสเตอร์ใน ' + (zn ? zn.name : 'พื้นที่');
      }
      return (D.MONSTERS[g.target] && D.MONSTERS[g.target].name) || g.target;
    }
    if (g.kind === 'boss') return (D.BOSSES[g.target] && D.BOSSES[g.target].name) || g.target;
    if (g.kind === 'zoneKill') return 'มอนสเตอร์ใน ' + ((D.ZONES[g.target] && D.ZONES[g.target].name) || g.target);
    if (g.kind === 'elite') return 'มอนสเตอร์ Elite';
    if (g.kind === 'break') {
      var bNames = { crate: 'ลังไม้ (Crate)', urn: 'โถโบราณ (Urn)', crystal: 'ผลึกเพลิง (Crystal)' };
      return 'ทำลาย ' + (bNames[g.target] || g.target);
    }
    if (g.kind === 'chest') return 'เปิดหีบสมบัติ';
    if (g.kind === 'shrine') {
      var sNames = { spring: 'Spring Shrine', obelisk: 'Aether Obelisk', brazier: 'Ember Brazier' };
      return 'เปิดใช้ ' + (sNames[g.target] || 'ศาลเจ้า');
    }
    return g.target || g.kind;
  }

  function updateTracker() {
    if (!G.save) return;
    var s = G.save;
    var def = currentQuestDef();
    var prog = s.quest;
    var mainHtml = '';
    if (def && prog) {
      var done = questDone(def, prog);
      mainHtml += '<span class="sh-tr-label">เควสต์หลัก</span>';
      mainHtml += '<h3><span>' + esc(def.title) + '</span>' + (done ? '<small>ส่งได้!</small>' : '') + '</h3>';
      def.goals.forEach(function (g, i) {
        var c = Math.min(g.count, prog.counts[i] || 0);
        mainHtml += '<p class="' + (c >= g.count ? 'is-done' : '') + '"><span>' + esc(goalLabel(g, def.zone)) + '</span><span>' + c + '/' + g.count + '</span></p>';
      });
      if (done) mainHtml += '<div class="sh-tr-hint">คุยกับ Quest Keeper ในเมือง</div>';
    } else if (nextMainQuest()) {
      mainHtml += '<span class="sh-tr-label">เควสต์หลัก</span>';
      mainHtml += '<h3><span>เควสต์หลักพร้อมรับ</span><small>!</small></h3><div class="sh-tr-hint">คุยกับ Quest Keeper (ขวาบนของลานเมือง)</div>';
    } else if (!s.bounty) {
      mainHtml += '<span class="sh-tr-label">เควสต์หลัก</span>';
      mainHtml += '<h3><span>พิชิตทุกเควสต์หลักแล้ว!</span></h3><div class="sh-tr-hint">รับค่าหัวกิลด์เพิ่มได้ที่ Quest Keeper</div>';
    }
    if (s.bounty) {
      var bd = s.bounty.def;
      var bdone = questDone(bd, s.bounty);
      mainHtml += '<h3' + (mainHtml ? ' style="margin-top:6px;padding-top:4px;border-top:1px dashed rgba(240,232,213,0.18)"' : '') + '><span>' + esc(bd.title) + '</span>' + (bdone ? '<small>ส่งได้!</small>' : '') + '</h3>';
      mainHtml += '<p class="' + (bdone ? 'is-done' : '') + '"><span>' + esc(goalLabel(bd.goals[0], bd.zone)) + '</span><span>' + Math.min(bd.goals[0].count, s.bounty.counts[0]) + '/' + bd.goals[0].count + '</span></p>';
      if (bdone && !(def && prog && questDone(def, prog))) mainHtml += '<div class="sh-tr-hint">คุยกับ Quest Keeper ในเมือง</div>';
    }
    var html = '<div class="sh-tr-sec sh-tr-sec--main">' + mainHtml + '</div>';

    if (G.zoneId !== 'town' && D.ZONE_QUESTS && D.ZONE_QUESTS[G.zoneId]) {
      var zq = zoneQuestState(G.zoneId);
      var zDef = zq && zq.active ? zoneQuestDef(G.zoneId, zq.active.id) : null;
      if (zDef && zq.active) {
        var zDone = questDone(zDef, zq.active);
        var zNpc = D.ZONE_NPCS && D.ZONE_NPCS[G.zoneId];
        html += '<div class="sh-tr-sec sh-tr-sec--local">';
        html += '<span class="sh-tr-label">เควสต์พื้นที่</span>';
        html += '<h3><span>' + esc(zDef.title) + '</span>' + (zDone ? '<small class="sh-tr-badge--local">ส่งได้!</small>' : '') + '</h3>';
        zDef.goals.forEach(function (g, i) {
          var c = Math.min(g.count, zq.active.counts[i] || 0);
          html += '<p class="' + (c >= g.count ? 'is-done' : '') + '"><span>' + esc(goalLabel(g, G.zoneId)) + '</span><span>' + c + '/' + g.count + '</span></p>';
        });
        if (zDone) html += '<div class="sh-tr-hint">คุยกับ ' + esc(zNpc ? zNpc.name : 'NPC') + '</div>';
        html += '</div>';
      }
    }
    el.tracker.innerHTML = html;
  }

  // ---------- zone loading ----------
  function getMap(zoneId) {
    if (!G.mapCache[zoneId]) {
      var m = zoneId === 'town' ? H.buildTown() : H.buildField(zoneId);
      G.mapCache[zoneId] = { map: m, canvas: S.paintMap(m) };
    }
    return G.mapCache[zoneId];
  }

  function enterZone(zoneId, fromPortal) {
    var z = D.ZONES[zoneId];
    var cached = getMap(zoneId);
    G.zoneId = zoneId;
    G.map = cached.map;
    G.mapCanvas = cached.canvas;
    G.enemies = [];
    G.projectiles = [];
    G.hazards = [];
    G.effects = [];
    G.traps = [];
    G.particles = [];
    G.floaters = [];
    G.drops = [];
    G.props = (G.map.branchEnds || []).map(function (be) {
      return { kind: be.kind, x: be.x, y: be.y, r: 9, opened: false };
    }).concat((G.map.breakables || []).map(function (br) {
      return { kind: br.kind, x: br.x, y: br.y, r: 8, hp: 1, breakable: true, opened: false };
    }));
    G.shrines = (G.map.shrines || []).map(function (sh) {
      return { kind: sh.kind, name: sh.name, x: sh.x, y: sh.y, cd: 0 };
    });
    G.vents = (G.map.vents || []).map(function (v) {
      return { x: v.x, y: v.y, r: v.r || 24, st: 'idle', t: rand(1.0, 3.6), dur: 1.1 };
    });
    G.timers = [];
    G.npcs = [];
    G.wanderers = [];
    G.companions = [];
    G.boss = null;
    G.bossTimer = 0;
    G.spawnTimer = 2;
    G.streak = 0;
    G.streakT = 0;
    el.boss.classList.add('is-hidden');

    var sp = zoneId === 'town' && fromPortal ? G.map.portalSpawn : G.map.spawn;
    if (!G.player) G.player = H.makePlayer(sp.x, sp.y);
    else {
      G.player.x = sp.x;
      G.player.y = sp.y;
      G.player.leap = null;
      G.player.hop = 0;
      G.player.aegis = 0;
      G.player.dashT = 0;
      G.player.barrage = 0;
      G.player.iframes = 0.6;
      if (zoneId === 'town') {
        G.player.hp = G.d.maxHp;
        G.player.mp = G.d.maxMp;
      }
    }
    clearInput();
    if (G.save.companion) G.companions.push(H.makeCompanion(G.save.companion));

    if (zoneId === 'town') {
      G.npcs = [
        { id: 'guild', name: 'Guild Master', role: 'อาชีพ & รีสเตตัส', sprite: 'npc:guild', x: 22 * T, y: 8 * T, r: 6 },
        { id: 'smith', name: 'Blacksmith Orin', role: 'ตีบวกอาวุธ', sprite: 'npc:smith', x: 9.5 * T, y: 13.5 * T, r: 6 },
        { id: 'quest', name: 'Quest Keeper', role: 'รับ/ส่งเควสต์', sprite: 'npc:quest', x: 35 * T, y: 10.5 * T, r: 6 },
        { id: 'portal', name: 'Portal Mage', role: 'วาร์ปไปล่ามอน', sprite: 'npc:portal', x: 38.5 * T, y: 15 * T, r: 6 },
        { id: 'healer', name: 'Lyra (Healer)', role: 'เพื่อนร่วมทีม', sprite: 'npc:healer', x: 9.5 * T, y: 21 * T, r: 6 },
        { id: 'tank', name: 'Bram (Tank)', role: 'เพื่อนร่วมทีม', sprite: 'npc:tank', x: 11 * T, y: 22.5 * T, r: 6 },
      ];
      D.WANDERERS.forEach(function (w, i) {
        G.wanderers.push(H.makeWanderer(w, (15 + i * 4) * T, (12 + (i % 2) * 8) * T));
      });
    } else {
      var zNpc = D.ZONE_NPCS && D.ZONE_NPCS[zoneId];
      if (zNpc && G.map.spawn) {
        G.npcs.push({
          id: zNpc.id,
          zoneNpc: zoneId,
          name: zNpc.name,
          role: zNpc.role,
          sprite: zNpc.sprite,
          x: G.map.spawn.x + zNpc.dx * T,
          y: G.map.spawn.y + zNpc.dy * T,
          r: 6,
          face: zNpc.dx < 0 ? 1 : -1,
        });
      }
      for (var i = 0; i < z.count; i++) H.spawnZoneEnemy();
      // Guaranteed Elite guard(s) in Elite Treasure Cove
      var zIds = z.monsters.map(function (m) { return m[0]; }).sort(function (a, b) {
        var ra = D.MONSTERS[a].lvRange || [1, 1];
        var rb = D.MONSTERS[b].lvRange || [1, 1];
        return (ra[0] + ra[1]) / 2 - (rb[0] + rb[1]) / 2;
      });
      var guardId = zIds[zIds.length - 1];
      var pLv = clamp(G.save ? G.save.level : (z.minLv || 1), z.minLv || 1, z.maxLv || D.MAX_LEVEL);
      var guardLv = clamp(pLv + randi(4, 5), z.minLv || 1, z.maxLv || D.MAX_LEVEL);
      (G.map.eliteSpawns || []).forEach(function (es) {
        H.spawnEnemy(guardId, es.x, es.y, { level: guardLv, elite: true });
      });
      for (var j = 0; j < 2; j++) {
        var pt = H.randomOpenPoint(80, true);
        if (pt) G.wanderers.push(H.makeWanderer(D.WANDERERS[(j + (zoneId === 'ruins' ? 1 : zoneId === 'spire' ? 2 : 0)) % D.WANDERERS.length], pt.x, pt.y));
      }
    }

    G.cam.x = G.player.x - view.vw / 2;
    G.cam.y = G.player.y - view.vh / 2;
    el.zoneName.textContent = z.name;
    el.zoneRec.textContent = z.safe ? 'SAFE TOWN • ' + z.thai : 'RECOMMENDED Lv.' + z.rec + ' • ' + z.thai;
    el.zoneBanner.classList.add('is-show');
    G.banner = 3.2;
    A.play('portal');
    if (A.setBgm) A.setBgm(zoneId);
    H.persist();
    updateSkillIcons();
    updateTracker();
  }

  function onBossDefeated(b) {
    var def = b.def;
    G.boss = null;
    G.bossTimer = 60;
    G.hazards = [];
    G.projectiles.forEach(function (pr) {
      if (pr.team === 'e') pr.life = 0;
    });
    el.boss.classList.add('is-hidden');
    if (A.setBgm) A.setBgm(G.zoneId);
    G.save.bossKills[def.id] = (G.save.bossKills[def.id] || 0) + 1;
    var g = randi(b.gold[0], b.gold[1]);
    for (var i = 0; i < 8; i++) H.dropLoot(b.x, b.y, 'gold', Math.round(g / 8));
    for (var j = 0; j < def.shards; j++) H.dropLoot(b.x, b.y, 'shard', 1);
    H.dropLoot(b.x, b.y, 'potion', 2);
    if (H.awardItemDrop) {
      var bossMat = def.id === 'wyrm' ? 'dragon_scale' : def.id === 'warden' ? 'rune_dust' : 'slime_gel';
      H.awardItemDrop(b.x, b.y, D.makeStackItem(bossMat, def.id === 'wyrm' ? 1 : 3), true);
      H.awardItemDrop(b.x, b.y, D.makeStackItem('atk_elixir', 1), true);
      H.awardItemDrop(b.x, b.y, D.makeStackItem('mp_potion', 1), true);
      var bDrops = Math.random() < 0.5 ? 2 : 1;
      for (var bi = 0; bi < bDrops; bi++) {
        H.awardItemDrop(b.x, b.y, D.generateGear(pick(['weapon', 'armor', 'ring']), b.level, D.rollRarity('boss'), G.save.classId));
      }
    }
    H.gainExp(b.exp);
    toast('ปราบ ' + def.name + ' สำเร็จ!', '+' + b.exp + ' EXP • +' + def.shards + ' Shards', 'level');
    H.chat('ระบบ', G.save.name + ' ปราบ ' + def.name + ' สำเร็จ!', true);
    A.play('levelUp');
    G.shake = 10;
    questProgress(def.id, G.zoneId, true);
    // Drop unique Boss Relic on first defeat
    G.save.relics = G.save.relics || [];
    (D.RELIC_ORDER || []).forEach(function (rid) {
      var rel = D.RELICS[rid];
      if (rel && rel.bossId === def.id && G.save.relics.indexOf(rid) < 0) {
        G.save.relics.push(rid);
        if (!G.save.activeRelic) {
          G.save.activeRelic = rid;
          H.refreshDerived();
        }
        toast('ได้รับวัตถุโบราณ: ' + rel.name + '!', rel.desc, 'quest');
        H.chat('ระบบ', 'ได้รับ Relic: ' + rel.name + ' (' + rel.thai + ')', true);
      }
    });
    if (def.id === 'mossking') {
      H.unlockAch('slime_king');
      if (G.save.unlockedZones.indexOf('ruins') < 0) G.save.unlockedZones.push('ruins');
    }
    if (def.id === 'warden') {
      H.unlockAch('aether_warden');
      if (G.save.unlockedZones.indexOf('spire') < 0) G.save.unlockedZones.push('spire');
    }
    if (def.id === 'wyrm') H.unlockAch('wyrmlord');
    H.persist();
    H.submitScore(true);
  }

  function onDeath() {
    G.dead = true;
    G.streak = 0;
    G.streakT = 0;
    clearInput();
    var lost = Math.floor(G.save.gold * 0.1);
    G.save.gold -= lost;
    el.deathText.textContent = 'คุณสูญเสีย ' + lost + ' Gold และจะฟื้นคืนชีพที่น้ำพุกลางเมืองซันเฮเวน';
    el.death.classList.remove('is-hidden');
    H.persist();
  }

  // ---------- interactions ----------
  function findInteract() {
    var p = G.player;
    var best = null;
    var bd = 30;
    G.npcs.forEach(function (n) {
      var d = dist(p, n);
      if (d < bd) {
        bd = d;
        best = { kind: 'npc', target: n, label: 'คุยกับ ' + n.name };
      }
    });
    (G.props || []).forEach(function (pr) {
      if (pr.opened || pr.breakable) return;
      var d = Math.hypot(p.x - pr.x, p.y - pr.y);
      if (d < 26 && d < bd) {
        bd = d;
        best = { kind: 'prop', target: pr, label: pr.kind === 'aether' ? 'เก็บผลึกอีเธอร์' : 'เปิดหีบสมบัติ' };
      }
    });
    (G.shrines || []).forEach(function (sh) {
      var d = Math.hypot(p.x - sh.x, p.y - sh.y);
      if (d < 28 && d < bd) {
        bd = d;
        var sLabel = sh.cd > 0 ? sh.name + ' (รอ ' + Math.ceil(sh.cd) + 's)' : 'ใช้ ' + sh.name;
        best = { kind: 'shrine', target: sh, label: sLabel };
      }
    });
    (G.map.pads || []).forEach(function (pad) {
      var d = Math.hypot(p.x - pad.x, p.y - pad.y);
      if (d < 24 && d < bd) {
        bd = d;
        best = { kind: 'pad', target: pad, label: pad.kind === 'return' ? 'กลับเมืองซันเฮเวน' : 'เปิดประตูมิติ' };
      }
    });
    return best;
  }

  function doInteract() {
    var it = G.interact;
    if (!it) return;
    if (it.kind === 'prop') {
      H.openProp(it.target);
      return;
    }
    if (it.kind === 'shrine') {
      H.useShrine(it.target);
      return;
    }
    A.play('click');
    if (it.kind === 'pad') {
      if (it.target.kind === 'return') enterZone('town', true);
      else openModal('portal');
      return;
    }
    openModal(it.target.id);
  }

  // ---------- modals ----------
  function openModal(type, tab) {
    G.modal = { type: type, tab: tab || 'stats', _resetScroll: true };
    clearInput();
    renderModal();
    el.modalWrap.classList.remove('is-hidden');
  }
  function closeModal() {
    G.modal = null;
    el.modalWrap.classList.add('is-hidden');
  }

  function npcHeader(id, text) {
    return '<div class="sh-npc-talk"><img src="' + S.portraitURL('npc:' + id) + '" alt="" /><div class="sh-bubble">' + esc(text) + '</div></div>';
  }

  function itemIcon(it) {
    if (!it) return '';
    if (it.kind === 'weapon') return '⚔️';
    if (it.kind === 'armor') return '🛡️';
    if (it.kind === 'ring') return '💍';
    var def = D.CONSUMABLES[it.id] || D.MATERIALS[it.id];
    return def ? def.icon : '📦';
  }
  var STAT_LABELS = { atk: 'ATK', maxHp: 'HP', def: 'DEF', crit: 'CRIT', str: 'STR', agi: 'AGI', int: 'INT', vit: 'VIT' };
  function fmtStatVal(k, v) {
    return k === 'crit' ? Math.round(v * 100) + '%' : String(Math.round(v));
  }
  function compareStatsHtml(item, equipped) {
    var st = D.itemStats(item);
    var eqSt = equipped ? D.itemStats(equipped) : {};
    var keys = {};
    Object.keys(st).forEach(function (k) { keys[k] = 1; });
    Object.keys(eqSt).forEach(function (k) { keys[k] = 1; });
    var order = ['atk', 'maxHp', 'def', 'crit', 'str', 'agi', 'int', 'vit'].filter(function (k) { return keys[k]; });
    if (!order.length) return '';
    var rows = order.map(function (k) {
      var a = st[k] || 0;
      var b = eqSt[k] || 0;
      var diff = a - b;
      var diffHtml = '';
      if (equipped && Math.abs(diff) > 0.001) {
        var pos = diff > 0;
        var dTxt = k === 'crit' ? (pos ? '+' : '') + Math.round(diff * 100) + '%' : (pos ? '+' : '') + Math.round(diff);
        diffHtml = ' <span class="' + (pos ? 'sh-diff-pos' : 'sh-diff-neg') + '">' + (pos ? '▲ ' : '▼ ') + dTxt + '</span>';
      }
      return '<div class="sh-row"><span>' + (STAT_LABELS[k] || k) + '</span><b>' + (a ? '+' + fmtStatVal(k, a) : '0') + diffHtml + '</b></div>';
    });
    return rows.join('');
  }

  function zoneLockInfo(zid, s) {
    var z = D.ZONES[zid];
    if (!z || zid === 'town' || zid === 'meadow') {
      return { unlocked: true, reqLv: z ? z.rec : 0, reqBoss: null, missing: [] };
    }
    var reqLv = zid === 'ruins' ? Math.max(z.rec, 10) : zid === 'spire' ? Math.max(z.rec, 25) : z.rec;
    var reqBoss = zid === 'ruins' ? 'mossking' : zid === 'spire' ? 'warden' : null;
    var missing = [];
    if (s.level < reqLv) missing.push('ต้อง Lv.' + reqLv);
    if (reqBoss && !(s.bossKills && s.bossKills[reqBoss] > 0)) {
      missing.push('ปราบ ' + D.BOSSES[reqBoss].name);
    }
    return { unlocked: missing.length === 0, reqLv: reqLv, reqBoss: reqBoss, missing: missing };
  }

  function renderModal() {
    if (!G.modal || !G.save) return;
    var s = G.save;
    var d = G.d;
    var cls = D.CLASSES[s.classId];
    var m = G.modal;
    var prevScroll = m._resetScroll ? 0 : el.modalBody.scrollTop;
    m._resetScroll = false;
    var eq = s.equipment || { weapon: D.makeStarterWeapon(s.classId, s.forge || 0), armor: null, ring: null };
    var eqWep = eq.weapon || D.makeStarterWeapon(s.classId, s.forge || 0);
    var html = '';

    if (m.type === 'char') {
      el.modalTitle.textContent = s.name + ' — ' + cls.name + ' (Lv.' + s.level + ')';
      var sp = H.statPointsAvail();
      var skp = H.skillPointsAvail();
      var bagCount = (s.inventory || []).length;
      html += '<div class="sh-tabs">' +
        '<button class="sh-tab' + (m.tab === 'stats' ? ' is-active' : '') + '" data-act="tab" data-val="stats">ค่าพลัง' + (sp > 0 ? ' (' + sp + ')' : '') + '</button>' +
        '<button class="sh-tab' + (m.tab === 'skills' ? ' is-active' : '') + '" data-act="tab" data-val="skills">สกิล' + (skp > 0 ? ' (' + skp + ')' : '') + '</button>' +
        '<button class="sh-tab' + (m.tab === 'bag' ? ' is-active' : '') + '" data-act="tab" data-val="bag">กระเป๋า (' + bagCount + ')</button>' +
        '<button class="sh-tab' + (m.tab === 'info' ? ' is-active' : '') + '" data-act="tab" data-val="info">คู่มือ & เซฟ</button>' +
        '</div>';
      if (m.tab === 'stats') {
        var wRar = D.RARITIES[eqWep.rarity] || D.RARITIES.common;
        var elixirLeft = G.buffs && G.buffs.atkElixir > 0 ? Math.ceil(G.buffs.atkElixir) : 0;
        html += '<div class="sh-grid2"><div class="sh-card"><h3>ค่าสเตตัส <small>เหลือ ' + sp + ' แต้ม</small></h3>';
        ['str', 'agi', 'int', 'vit'].forEach(function (k) {
          var info = D.STAT_INFO[k];
          html += '<div class="sh-row"><div class="sh-stat-name"><b>' + info.label + ' ' + d.stats[k] + ' <small>(' + info.thai + ')</small></b><small>' + info.desc + '</small></div>' +
            '<button class="sh-plus" data-act="stat" data-val="' + k + '"' + (sp <= 0 ? ' disabled' : '') + '>+</button></div>';
        });
        html += '</div><div class="sh-card"><h3>พลังต่อสู้ <small>CP ' + fmt(d.power) + '</small></h3>' +
          '<div class="sh-row"><span>อาวุธ</span><b>' + esc(eqWep.name) + (eqWep.forge > 0 ? ' +' + eqWep.forge : '') + ' <span class="sh-pill" style="background:' + wRar.color + ';color:#fff">' + wRar.thai + '</span></b></div>' +
          '<div class="sh-row"><span>HP สูงสุด</span><b>' + d.maxHp + '</b></div>' +
          '<div class="sh-row"><span>MP สูงสุด</span><b>' + d.maxMp + '</b></div>' +
          '<div class="sh-row"><span>พลังโจมตี (ATK)</span><b>' + d.atk + (elixirLeft > 0 ? ' <span class="sh-pill sh-pill--buff">+25% ' + elixirLeft + 's</span>' : '') + '</b></div>' +
          '<div class="sh-row"><span>พลังป้องกัน (DEF)</span><b>' + d.def + '</b></div>' +
          '<div class="sh-row"><span>คริติคอล</span><b>' + Math.round(d.crit * 100) + '%</b></div>' +
          '<div class="sh-row"><span>ความเร็วโจมตี / วิ่ง</span><b>' + Math.round(d.atkSpeed * 100) + '% / ' + Math.round((d.move / 74) * 100) + '%</b></div>' +
          '</div></div>';
        html += '<div class="sh-card sh-card--gap"><h3>วัตถุโบราณ (Boss Relics) <small>สวมใส่ได้ 1 ชิ้น</small></h3>';
        (D.RELIC_ORDER || []).forEach(function (rid) {
          var rel = D.RELICS[rid];
          var owned = (s.relics || []).indexOf(rid) >= 0;
          var equipped = s.activeRelic === rid;
          var bossName = (D.BOSSES[rel.bossId] && D.BOSSES[rel.bossId].name) || rel.bossId;
          html += '<div class="sh-row"><div class="sh-stat-name"><b>' +
            '<span class="sh-pill' + (owned ? '' : ' sh-pill--locked') + '"' + (owned ? ' style="background:' + rel.color + ';color:#111521"' : '') + '>' + esc(rel.name) + '</span> ' +
            '<small>(' + esc(rel.thai) + ')</small></b>' +
            '<small>' + (owned ? esc(rel.desc) : 'ดรอปจาก ' + esc(bossName)) + '</small></div>' +
            '<button class="sh-btn sh-btn--sm' + (equipped ? ' sh-btn--good' : ' sh-btn--primary') + '" data-act="equipRelic" data-val="' + rid + '"' + (!owned ? ' disabled' : '') + '>' +
            (equipped ? 'ใส่อยู่' : owned ? 'สวมใส่' : 'ล็อก') + '</button></div>';
        });
        html += '</div>';
      } else if (m.tab === 'bag') {
        var inv = s.inventory || [];
        var activeRel = s.activeRelic && D.RELICS[s.activeRelic] ? D.RELICS[s.activeRelic] : null;
        var trashVal = 0;
        inv.forEach(function (it) {
          if (it.kind === 'material' || ((it.kind === 'weapon' || it.kind === 'armor' || it.kind === 'ring') && it.rarity === 'common' && !(it.forge > 0))) {
            trashVal += D.sellValue(it);
          }
        });

        html += '<div class="sh-bag-layout">';
        // Left column: 24-slot grid + quick-sell
        html += '<div class="sh-bag-col sh-bag-col--left"><div class="sh-card"><h3>กระเป๋า (' + bagCount + '/' + D.INV_MAX + ') <button type="button" class="sh-btn sh-btn--sm" data-act="sellTrash"' + (trashVal <= 0 ? ' disabled' : '') + '>ขาย Common & วัตถุดิบ (+' + trashVal + 'G)</button></h3>' +
          '<div class="sh-bag-grid">';
        for (var gi = 0; gi < D.INV_MAX; gi++) {
          var git = inv[gi];
          if (!git) {
            html += '<div class="sh-bag-empty"></div>';
          } else {
            var gr = D.RARITIES[git.rarity] || D.RARITIES.common;
            var sel = m.selIdx === gi;
            html += '<button type="button" class="sh-bag-slot' + (sel ? ' is-selected' : '') + '" data-act="selItem" data-val="' + gi + '" title="' + esc(git.name) + '" style="--rar:' + gr.color + '">' +
              '<span class="sh-bag-ico">' + itemIcon(git) + '</span>' +
              (git.forge > 0 ? '<b class="sh-bag-forge">+' + git.forge + '</b>' : '') +
              (git.qty > 1 ? '<b class="sh-bag-qty">' + git.qty + '</b>' : '') +
              '<span class="sh-bag-dot"></span>' +
              '</button>';
          }
        }
        html += '</div></div></div>';

        // Right column: 4 equipped slots + selected item detail/compare & actions
        html += '<div class="sh-bag-col sh-bag-col--right"><div class="sh-card"><h3>สวมใส่อยู่ (4 ช่อง)</h3>' +
          '<div class="sh-equip-grid">';
        [
          { key: 'weapon', label: 'อาวุธ', it: eqWep, icon: '⚔️' },
          { key: 'armor', label: 'เกราะ', it: eq.armor, icon: '🛡️' },
          { key: 'ring', label: 'แหวน', it: eq.ring, icon: '💍' },
          { key: 'relic', label: 'Relic', it: activeRel, icon: '👑' },
        ].forEach(function (sl) {
          var borderCol = sl.it ? (sl.key === 'relic' ? sl.it.color : (D.RARITIES[sl.it.rarity] || D.RARITIES.common).color) : '';
          var title = sl.it ? esc(sl.it.name) + (sl.key === 'weapon' && sl.it.forge > 0 ? ' +' + sl.it.forge : '') : 'ว่าง';
          var clickable = (sl.key === 'armor' || sl.key === 'ring') && sl.it;
          html += '<button type="button" class="sh-equip-slot' + (clickable || sl.key === 'relic' ? ' is-interactive' : '') + (sl.it ? ' has-item' : '') + '"' +
            (clickable ? ' data-act="unequip" data-val="' + sl.key + '"' : sl.key === 'relic' ? ' data-act="tab" data-val="stats"' : '') +
            (borderCol ? ' style="--rar:' + borderCol + '"' : '') + '>' +
            '<span class="sh-equip-ico">' + sl.icon + '</span>' +
            '<b class="sh-equip-lbl">' + sl.label + '</b>' +
            '<span class="sh-equip-name">' + title + '</span>' +
            (clickable ? '<small class="sh-equip-hint">แตะเพื่อถอด</small>' : '') +
            '</button>';
        });
        html += '</div></div>';

        var selIt = m.selIdx != null ? inv[m.selIdx] : null;
        if (selIt) {
          var sr = D.RARITIES[selIt.rarity] || D.RARITIES.common;
          var isGear = selIt.kind === 'weapon' || selIt.kind === 'armor' || selIt.kind === 'ring';
          var def = D.CONSUMABLES[selIt.id] || D.MATERIALS[selIt.id];
          var sv = D.sellValue(selIt);
          var salv = D.salvageShards(selIt);
          html += '<div class="sh-card sh-card--gap sh-item-detail" style="--rar:' + sr.color + '">' +
            '<h3><span>' + itemIcon(selIt) + ' ' + esc(selIt.name) + (selIt.forge > 0 ? ' +' + selIt.forge : '') + (selIt.qty > 1 ? ' x' + selIt.qty : '') + '</span>' +
            '<span class="sh-pill" style="background:' + sr.color + ';color:#fff">' + sr.label + (isGear ? ' • Lv.' + selIt.level : '') + '</span></h3>';
          if (isGear) {
            var curInSlot = selIt.slot === 'weapon' ? eqWep : eq[selIt.slot];
            html += compareStatsHtml(selIt, curInSlot);
          } else if (def) {
            html += '<p class="sh-item-desc">' + esc(def.desc) + ' <small>(' + esc(def.thai) + ')</small></p>';
          }
          html += '<div class="sh-actions-row">';
          if (isGear) {
            html += '<button type="button" class="sh-btn sh-btn--sm sh-btn--primary" data-act="equip" data-val="' + m.selIdx + '">สวมใส่</button>';
            if (selIt.slot === 'weapon' && eqWep.forge > 0) {
              var tf = D.transferForgeResult(eqWep.forge, selIt.rarity);
              if (tf === null) {
                html += '<button type="button" class="sh-btn sh-btn--sm" disabled>โอน + ไม่ได้ (Legendary เริ่ม +0)</button>';
              } else if (tf <= (selIt.forge || 0)) {
                html += '<button type="button" class="sh-btn sh-btn--sm" disabled>โอนไม่ได้ (+ไม่เพิ่ม)</button>';
              } else {
                html += '<button type="button" class="sh-btn sh-btn--sm sh-btn--good" data-act="transferEquip" data-val="' + m.selIdx + '">โอน +' + eqWep.forge + '→+' + tf + ' & ใส่</button>';
              }
            }
          } else if (selIt.kind === 'consumable') {
            html += '<button type="button" class="sh-btn sh-btn--sm sh-btn--good" data-act="useItem" data-val="' + m.selIdx + '">ใช้งาน</button>';
          }
          html += '<button type="button" class="sh-btn sh-btn--sm" data-act="sellItem" data-val="' + m.selIdx + '">ขาย (+' + sv + 'G)</button>';
          if (salv > 0) {
            html += '<button type="button" class="sh-btn sh-btn--sm sh-btn--danger" data-act="salvageItem" data-val="' + m.selIdx + '">แยกส่วน (+' + salv + ' Shard)</button>';
          }
          html += '</div></div>';
        } else {
          html += '<p class="sh-bag-hint">แตะไอเทมในกระเป๋าเพื่อดูค่าพลัง เปรียบเทียบ สวมใส่ ขาย หรือแยกส่วน</p>';
        }
        html += '</div></div>';
      } else if (m.tab === 'skills') {
        html += '<div class="sh-card"><h3>สกิลอาชีพ ' + cls.name + ' <small>เหลือ ' + skp + ' แต้มสกิล</small></h3>';
        cls.skills.forEach(function (id, idx) {
          var sk = D.SKILLS[id];
          var rank = s.skillRanks[s.classId][id] || 0;
          var locked = s.level < sk.unlock;
          var canUp = !locked && skp > 0 && rank < D.MAX_SKILL_RANK;
          html += '<div class="sh-skill-row' + (locked ? ' is-locked' : '') + '"><img src="' + S.skillIcon(id) + '" alt="" />' +
            '<div><b>[' + (idx + 1) + '] ' + sk.name + ' (' + sk.thai + ')</b> ' +
            (locked ? '<span class="sh-pill sh-pill--warn">ปลดล็อก Lv.' + sk.unlock + '</span>' : '<span class="sh-pill">Rank ' + rank + '/' + D.MAX_SKILL_RANK + '</span>') +
            '<p>' + esc(sk.desc) + ' • MP ' + sk.mp + ' • CD ' + (D.skillRankCd(sk.cd, Math.max(1, rank)) * (d.cdMult || 1)).toFixed(1) + 's</p></div>' +
            '<button class="sh-btn sh-btn--sm sh-btn--primary" data-act="skill" data-val="' + id + '"' + (!canUp ? ' disabled' : '') + '>' + (rank === 0 ? 'เรียน' : rank >= D.MAX_SKILL_RANK ? 'MAX' : 'อัป +1') + '</button></div>';
        });
        html += '</div>';
      } else {
        html += '<div class="sh-card"><h3>วิธีเล่น & สถิติ</h3><ul class="sh-help">' +
          '<li><b>iPad / มือถือ:</b> ลากจอยซ้ายเพื่อเดิน • กดค้าง <b>ATK</b> (ล็อกเป้าอัตโนมัติ) • <b>DASH</b> หลบอมตะ • ปุ่มสกิล 1-3 และปุ่มยา</li>' +
          '<li><b>คีย์บอร์ด:</b> WASD เดิน • คลิกซ้ายหรือ <b>J</b> โจมตี • <b>Space</b> พุ่งหลบ • <b>1/2/3</b> สกิล • <b>R</b> ดื่มยา • <b>E</b> คุย • <b>C/Q</b> หน้าต่าง</li>' +
          '<li>เดินเข้าใกล้น้ำพุกลางเมืองซันเฮเวนเพื่อฟื้น HP/MP ฟรี • ล่าบอสได้ที่แท่นบูชาด้านบนสุดของแต่ละแผนที่</li>' +
          '</ul><div class="sh-row" style="margin-top:8px"><span>มอนสเตอร์ที่กำจัดแล้ว</span><b>' + (s.totalKills || 0) + '</b></div>' +
          '<div class="sh-actions-row">' +
          (G.zoneId !== 'town' ? '<button class="sh-btn sh-btn--sm sh-btn--primary" data-act="warp" data-val="town">วาร์ปกลับซันเฮเวน</button>' : '') +
          '<button class="sh-btn sh-btn--sm" data-act="save">บันทึกตอนนี้</button>' +
          '<button class="sh-btn sh-btn--sm sh-btn--danger" data-act="title">กลับหน้าหลัก</button>' +
          '</div></div>';
      }
    } else if (m.type === 'quest' || m.type === 'quests') {
      el.modalTitle.textContent = m.type === 'quest' ? 'Quest Keeper' : 'บันทึกเควสต์';
      if (m.type === 'quest') html += npcHeader('quest', pick(D.NPC_LINES.quest));
      var cur = currentQuestDef();
      var next = nextMainQuest();
      if (cur && s.quest) {
        var done = questDone(cur, s.quest);
        html += '<div class="sh-card"><h3>เควสต์หลัก: ' + esc(cur.title) + ' <small>' + (done ? 'พร้อมส่ง!' : 'กำลังทำ') + '</small></h3><p>' + esc(cur.desc) + '</p>';
        cur.goals.forEach(function (g, i) {
          html += '<div class="sh-row"><span>' + esc(goalLabel(g)) + '</span><b>' + Math.min(g.count, s.quest.counts[i] || 0) + ' / ' + g.count + '</b></div>';
        });
        html += '<div class="sh-quest-reward"><span class="sh-pill">+' + cur.reward.exp + ' EXP</span><span class="sh-pill">+' + cur.reward.gold + 'G</span><span class="sh-pill sh-pill--alt">+' + cur.reward.shards + ' Shards</span></div>';
        if (done && m.type === 'quest') html += '<button class="sh-btn sh-btn--good" data-act="turnin" data-val="main">ส่งเควสต์และรับรางวัล</button>';
        else if (done) html += '<p><small>กลับไปคุยกับ Quest Keeper ในเมืองเพื่อส่งเควสต์</small></p>';
        html += '</div>';
      } else if (next) {
        html += '<div class="sh-card"><h3>เควสต์หลักถัดไป: ' + esc(next.title) + '</h3><p>' + esc(next.desc) + '</p>' +
          '<div class="sh-quest-reward"><span class="sh-pill">+' + next.reward.exp + ' EXP</span><span class="sh-pill">+' + next.reward.gold + 'G</span><span class="sh-pill sh-pill--alt">+' + next.reward.shards + ' Shards</span></div>' +
          (m.type === 'quest' ? '<button class="sh-btn sh-btn--primary" data-act="accept" data-val="main">รับเควสต์</button>' : '<p><small>คุยกับ Quest Keeper ในเมืองเพื่อรับเควสต์</small></p>') + '</div>';
      } else {
        html += '<div class="sh-card"><h3>เควสต์หลักสำเร็จครบทั้งหมดแล้ว!</h3><p>คุณคือวีรบุรุษแห่งซันเฮเวน สามารถรับภารกิจค่าหัวด้านล่างซ้ำได้เรื่อยๆ</p></div>';
      }
      // Bounty
      html += '<div class="sh-card sh-card--gap">';
      if (s.bounty) {
        var bd = s.bounty.def;
        var bdone = questDone(bd, s.bounty);
        html += '<h3>' + esc(bd.title) + ' <small>' + (bdone ? 'พร้อมส่ง!' : 'กำลังทำ') + '</small></h3>' +
          '<div class="sh-row"><span>' + esc(goalLabel(bd.goals[0])) + '</span><b>' + Math.min(bd.goals[0].count, s.bounty.counts[0]) + ' / ' + bd.goals[0].count + '</b></div>' +
          (bdone && m.type === 'quest' ? '<div class="sh-actions-row"><button class="sh-btn sh-btn--good" data-act="turnin" data-val="bounty">รับรางวัลค่าหัว</button></div>' : '');
      } else {
        var nb = D.bountyFor(s.level);
        html += '<h3>ค่าหัวกิลด์ (ทำซ้ำได้)</h3><p>' + esc(nb.desc) + '</p>' +
          '<div class="sh-quest-reward"><span class="sh-pill">+' + nb.reward.exp + ' EXP</span><span class="sh-pill">+' + nb.reward.gold + 'G</span><span class="sh-pill sh-pill--alt">+' + nb.reward.shards + ' Shards</span></div>' +
          (m.type === 'quest' ? '<button class="sh-btn sh-btn--sm sh-btn--primary" data-act="accept" data-val="bounty">รับค่าหัวกิลด์</button>' : '');
      }
      html += '</div>';
      // Local zone quest log summary
      var activeLocalList = [];
      (D.ZONE_ORDER || []).forEach(function (zid) {
        var zq0 = zoneQuestState(zid);
        if (zq0 && zq0.active) {
          var ldef0 = zoneQuestDef(zid, zq0.active.id);
          if (ldef0) activeLocalList.push({ zoneId: zid, def: ldef0, prog: zq0.active });
        }
      });
      if (activeLocalList.length) {
        activeLocalList.forEach(function (entry) {
          var ldone = questDone(entry.def, entry.prog);
          var lnpc = D.ZONE_NPCS && D.ZONE_NPCS[entry.zoneId];
          html += '<div class="sh-card sh-card--gap" style="border-left:3px solid #70d7f4">' +
            '<h3><span style="color:#70d7f4">[' + esc((D.ZONES[entry.zoneId] && D.ZONES[entry.zoneId].name) || entry.zoneId) + '] ' + esc(entry.def.title) + '</span>' +
            '<small>' + (ldone ? 'พร้อมส่ง!' : 'กำลังทำ') + '</small></h3>';
          entry.def.goals.forEach(function (g, i) {
            html += '<div class="sh-row"><span>' + esc(goalLabel(g, entry.zoneId)) + '</span><b>' + Math.min(g.count, entry.prog.counts[i] || 0) + ' / ' + g.count + '</b></div>';
          });
          if (ldone) html += '<p><small>กลับไปคุยกับ ' + esc(lnpc ? lnpc.name : 'NPC ประจำโซน') + ' เพื่อส่งเควสต์</small></p>';
          html += '</div>';
        });
      }
    } else if (m.type.indexOf('zn_') === 0) {
      var zIdKey = m.type.slice(3);
      var zNpcDef = D.ZONE_NPCS && D.ZONE_NPCS[zIdKey];
      var zqData = D.ZONE_QUESTS && D.ZONE_QUESTS[zIdKey];
      var zqSt = zoneQuestState(zIdKey);
      if (zNpcDef && zqData && zqSt) {
        el.modalTitle.textContent = zNpcDef.name + ' — ' + ((D.ZONES[zIdKey] && D.ZONES[zIdKey].name) || zIdKey);
        html += npcHeader(zNpcDef.sprite.replace(/^npc:/, ''), pick(zNpcDef.lines));
        var zCur = zqSt.active ? zoneQuestDef(zIdKey, zqSt.active.id) : null;
        var zNext = !zCur ? nextZoneQuest(zIdKey) : null;
        var zShow = zCur || zNext;
        if (zShow) {
          var stepLabel = zShow.repeatable ? 'ลาดตระเวน (ทำซ้ำได้)' : 'บทที่ ' + (Math.min(zqData.chain.length, (zqSt.idx || 0) + 1)) + '/' + zqData.chain.length;
          var zDoneNow = zCur ? questDone(zCur, zqSt.active) : false;
          var zr = zShow.reward || {};
          html += '<div class="sh-card" style="border-left:3px solid #70d7f4">' +
            '<h3><span style="color:#70d7f4">' + esc(zShow.title) + '</span><small>' + stepLabel + (zDoneNow ? ' • พร้อมส่ง!' : '') + '</small></h3>' +
            '<p>' + esc(zShow.desc) + '</p>';
          if (zCur) {
            zCur.goals.forEach(function (g, i) {
              html += '<div class="sh-row"><span>' + esc(goalLabel(g, zIdKey)) + '</span><b>' + Math.min(g.count, zqSt.active.counts[i] || 0) + ' / ' + g.count + '</b></div>';
            });
          } else {
            zShow.goals.forEach(function (g) {
              html += '<div class="sh-row"><span>' + esc(goalLabel(g, zIdKey)) + '</span><b>0 / ' + g.count + '</b></div>';
            });
          }
          html += '<div class="sh-quest-reward">' +
            (zr.exp ? '<span class="sh-pill">+' + zr.exp + ' EXP</span>' : '') +
            (zr.gold ? '<span class="sh-pill">+' + zr.gold + 'G</span>' : '') +
            (zr.shards ? '<span class="sh-pill sh-pill--alt">+' + zr.shards + ' Shards</span>' : '') +
            (zr.potions ? '<span class="sh-pill">+' + zr.potions + ' ยา</span>' : '') +
            (zr.gearRoll ? '<span class="sh-pill sh-pill--buff">' + esc(gearRollLabel(zr.gearRoll)) + '</span>' : '') +
            '</div>';
          if (zCur && zDoneNow) {
            html += '<button class="sh-btn sh-btn--good" data-act="turninZone" data-val="' + zIdKey + '">ส่งเควสต์และรับรางวัล</button>';
          } else if (!zCur) {
            html += '<button class="sh-btn sh-btn--primary" data-act="acceptZone" data-val="' + zIdKey + '">รับเควสต์</button>';
          } else {
            html += '<p><small>ทำเป้าหมายให้ครบแล้วกลับมาส่งกับ ' + esc(zNpcDef.name) + '</small></p>';
          }
          html += '</div>';
        }
      }
    } else if (m.type === 'smith') {
      el.modalTitle.textContent = 'Blacksmith Orin — ตีบวกอาวุธ';
      html += npcHeader('smith', m.msg || pick(D.NPC_LINES.smith));
      var curF = eqWep.forge || 0;
      var wRar2 = D.RARITIES[eqWep.rarity] || D.RARITIES.common;
      var tier2 = D.forgeTier(curF);
      var cost = D.forgeCost(curF);
      var maxed = curF >= D.FORGE_MAX;
      var afford = s.gold >= cost.gold && s.shards >= cost.shards;
      var curAtk = D.itemStats(eqWep).atk || 0;
      var nextAtk = curAtk + (D.forgeBonus(curF + 1) - D.forgeBonus(curF));
      html += '<div class="sh-card"><div class="sh-forge">' +
        '<div class="sh-weapon' + (m.fx ? ' is-' + m.fx : '') + '" style="--tier:' + tier2.color + '">+' + curF + '</div>' +
        '<div><h3>' + esc(eqWep.name) + ' +' + curF + ' <span class="sh-pill" style="background:' + wRar2.color + ';color:#fff">' + wRar2.label + '</span></h3>' +
        '<div class="sh-row"><span>พลังอาวุธ (ATK)</span><b>' + curAtk + (maxed ? '' : ' → ' + nextAtk) + '</b></div>' +
        (maxed ? '<p><b>อาวุธถึงระดับสูงสุดแล้ว!</b></p>' :
          '<div class="sh-row"><span>ค่าตีบวก</span><b>' + cost.gold + 'G' + (cost.shards ? ' + ' + cost.shards + ' Shards' : '') + '</b></div>' +
          '<div class="sh-row"><span>โอกาสสำเร็จ</span><b>' + Math.round(cost.rate * 100) + '% (ไม่ลดระดับเมื่อพลาด)</b></div>') +
        '<div class="sh-actions-row">' +
        (maxed ? '' : '<button class="sh-btn sh-btn--primary" data-act="forge"' + (!afford ? ' disabled' : '') + '>ตีบวกเป็น +' + (curF + 1) + '</button>') +
        '<button class="sh-btn" data-act="buyPotion"' + (s.gold < 25 ? ' disabled' : '') + '>ซื้อยาฟื้น HP (25G)</button></div>' +
        '</div></div></div>';
    } else if (m.type === 'guild') {
      el.modalTitle.textContent = 'Guild Master — เปลี่ยนอาชีพ & รีสเตตัส';
      html += npcHeader('guild', pick(D.NPC_LINES.guild));
      html += '<div class="sh-class-grid">';
      Object.keys(D.CLASSES).forEach(function (k) {
        var c = D.CLASSES[k];
        var cur2 = k === s.classId;
        html += '<button class="sh-class' + (cur2 ? ' is-active' : '') + '" data-act="switchClass" data-val="' + k + '">' +
          '<img src="' + S.portraitURL('hero:' + k) + '" alt="" /><strong>' + c.name + '</strong><span>' + c.thai + '</span><span>' + (cur2 ? 'อาชีพปัจจุบัน' : 'เปลี่ยนฟรี') + '</span></button>';
      });
      html += '</div>';
      var rcost = s.level * 25;
      html += '<div class="sh-card"><div class="sh-row"><div><b>รีเซ็ตแต้มสเตตัสและสกิลทั้งหมด</b><br><small>คืนแต้มทั้งหมดเพื่อจัดสายใหม่</small></div>' +
        '<button class="sh-btn sh-btn--sm sh-btn--primary" data-act="respec"' + (s.gold < rcost ? ' disabled' : '') + '>รีเซ็ต (' + rcost + 'G)</button></div></div>';
    } else if (m.type === 'portal') {
      el.modalTitle.textContent = 'ประตูมิติซันเฮเวน';
      html += npcHeader('portal', pick(D.NPC_LINES.portal));
      html += '<div class="sh-zone-list">';
      D.ZONE_ORDER.forEach(function (zid) {
        var z = D.ZONES[zid];
        var info = zoneLockInfo(zid, s);
        var bossDef = D.BOSSES[z.boss];
        var btnLabel = info.unlocked ? 'วาร์ป' : info.missing[0];
        html += '<div class="sh-zone-item' + (!info.unlocked ? ' is-locked' : '') + '"><div>' +
          '<strong>' + z.name + ' <span class="sh-pill' + (s.level < info.reqLv ? ' sh-pill--warn' : ' sh-pill--alt') + '">Lv.' + info.reqLv + '+</span></strong>' +
          '<small>' + z.thai + ' • บอส: ' + bossDef.name + (s.bossKills && s.bossKills[z.boss] ? ' (ปราบแล้ว ' + s.bossKills[z.boss] + ' ครั้ง)' : '') +
          (!info.unlocked ? '<br>เงื่อนไข: ' + info.missing.join(' • ') : '') + '</small></div>' +
          '<button class="sh-btn sh-btn--sm sh-btn--primary" data-act="warp" data-val="' + zid + '"' + (!info.unlocked ? ' disabled' : '') + '>' + btnLabel + '</button></div>';
      });
      html += '</div>';
    } else if (m.type === 'healer' || m.type === 'tank') {
      var comp = D.COMPANIONS[m.type];
      var hired = s.hired && s.hired.indexOf(m.type) >= 0;
      var active = s.companion === m.type;
      el.modalTitle.textContent = comp.name + ' (' + comp.role + ')';
      html += npcHeader(m.type, pick(D.NPC_LINES[m.type]));
      html += '<div class="sh-card"><p>' + (m.type === 'healer' ? 'Lyra จะติดตามคุณไปทุกสนาม คอยรักษา HP และยิงลำแสงช่วยโจมตี' : 'Bram จะวิ่งเข้าชนมอนสเตอร์ ช่วยรับดาเมจและฟาดศัตรูให้คุณ') + '</p><div class="sh-actions-row">';
      if (active) html += '<button class="sh-btn sh-btn--danger" data-act="dismiss">พักเพื่อนร่วมทีม</button>';
      else if (hired) html += '<button class="sh-btn sh-btn--good" data-act="equipComp" data-val="' + m.type + '">พาออกผจญภัยด้วย</button>';
      else html += '<button class="sh-btn sh-btn--primary" data-act="hireComp" data-val="' + m.type + '"' + (s.gold < comp.cost ? ' disabled' : '') + '>จ้างถาวร (' + comp.cost + 'G)</button>';
      html += '</div></div>';
    }

    el.modalBody.innerHTML = html;
    el.modalBody.scrollTop = prevScroll;
  }

  function handleModalAction(act, val) {
    var s = G.save;
    if (act === 'close') return closeModal();
    if (act === 'tab') {
      G.modal.tab = val;
      G.modal.selIdx = null;
      G.modal._resetScroll = true;
      return renderModal();
    }
    if (act === 'selItem') {
      var si = Number(val);
      G.modal.selIdx = G.modal.selIdx === si ? null : si;
      A.play('click');
      renderModal();
      if (G.modal.selIdx != null && window.innerWidth < 600) {
        var detail = el.modalBody.querySelector('.sh-item-detail');
        if (detail && detail.scrollIntoView) {
          detail.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
      }
      return;
    }
    if (act === 'unequip') {
      if ((val !== 'armor' && val !== 'ring') || !s.equipment || !s.equipment[val]) return;
      if (!H.addItem(s.equipment[val])) {
        toast('กระเป๋าเต็ม!', 'ขายหรือแยกส่วนไอเทมก่อนถอด', 'bad');
        return;
      }
      s.equipment[val] = null;
      H.refreshDerived();
      A.play('click');
      H.persist();
      H.submitScore(false);
      return renderModal();
    }
    if (act === 'equip' || act === 'transferEquip') {
      var ei = Number(val);
      var target = s.inventory[ei];
      if (!target || (target.kind !== 'weapon' && target.kind !== 'armor' && target.kind !== 'ring')) return;
      var slot = target.slot;
      var old = s.equipment[slot] || null;
      if (act === 'transferEquip') {
        if (slot !== 'weapon' || !old || !(old.forge > 0)) return;
        var nextF = D.transferForgeResult(old.forge, target.rarity);
        if (nextF === null || nextF <= (target.forge || 0)) return;
        target.forge = nextF;
        old.forge = 0; // Anti-exploit: reset source weapon forge to 0
        toast('โอนตีบวกสำเร็จ!', target.name + ' กลายเป็น +' + nextF + ' (อาวุธเดิมรีเซ็ตเป็น +0)', 'quest');
      }
      s.equipment[slot] = target;
      if (old) s.inventory[ei] = old;
      else s.inventory.splice(ei, 1);
      if (slot === 'weapon') s.forge = target.forge || 0;
      G.modal.selIdx = null;
      H.refreshDerived();
      A.play(act === 'transferEquip' ? 'forgeOk' : 'click');
      H.persist();
      H.submitScore(false);
      return renderModal();
    }
    if (act === 'useItem') {
      var ui = Number(val);
      var cit = s.inventory[ui];
      if (!cit || cit.kind !== 'consumable') return;
      var p = G.player;
      if (cit.id === 'hp_potion') {
        if (p.hp >= G.d.maxHp) return toast('HP เต็มแล้ว', '', 'quest');
        var hh = Math.round(G.d.maxHp * 0.4);
        p.hp = Math.min(G.d.maxHp, p.hp + hh);
        toast('ฟื้นฟู +' + hh + ' HP', '', 'quest');
        A.play('heal');
      } else if (cit.id === 'mp_potion') {
        if (p.mp >= G.d.maxMp) return toast('MP เต็มแล้ว', '', 'quest');
        var hm = Math.round(G.d.maxMp * 0.5);
        p.mp = Math.min(G.d.maxMp, p.mp + hm);
        toast('ฟื้นฟู +' + hm + ' MP', '', 'quest');
        A.play('heal');
      } else if (cit.id === 'atk_elixir') {
        G.buffs.atkElixir = 30;
        H.refreshDerived();
        toast('ดื่ม Attack Elixir!', '+25% ATK เป็นเวลา 30 วินาที', 'quest');
        A.play('quest');
      } else return;
      cit.qty = (cit.qty || 1) - 1;
      if (cit.qty <= 0) {
        s.inventory.splice(ui, 1);
        G.modal.selIdx = null;
      }
      H.persist();
      return renderModal();
    }
    if (act === 'sellItem') {
      var sli = Number(val);
      var sit = s.inventory[sli];
      if (!sit) return;
      var gained = D.sellValue(sit);
      s.gold += gained;
      s.inventory.splice(sli, 1);
      G.modal.selIdx = null;
      A.play('coin');
      toast('ขาย ' + sit.name + ' สำเร็จ', '+' + gained + 'G', 'quest');
      H.persist();
      return renderModal();
    }
    if (act === 'salvageItem') {
      var svi = Number(val);
      var svit = s.inventory[svi];
      var sh = D.salvageShards(svit);
      if (!svit || sh <= 0) return;
      s.shards += sh;
      s.inventory.splice(svi, 1);
      G.modal.selIdx = null;
      A.play('forgeOk');
      toast('แยกส่วน ' + svit.name, '+' + sh + ' Aether Shard', 'quest');
      H.persist();
      return renderModal();
    }
    if (act === 'sellTrash') {
      var totalG = 0;
      var soldCount = 0;
      s.inventory = (s.inventory || []).filter(function (it) {
        var isTrash = it.kind === 'material' || ((it.kind === 'weapon' || it.kind === 'armor' || it.kind === 'ring') && it.rarity === 'common' && !(it.forge > 0));
        if (isTrash) {
          totalG += D.sellValue(it);
          soldCount++;
          return false;
        }
        return true;
      });
      if (soldCount <= 0) return;
      s.gold += totalG;
      G.modal.selIdx = null;
      A.play('coin');
      toast('ขายไอเทม ' + soldCount + ' ช่อง', '+' + totalG + 'G', 'quest');
      H.persist();
      return renderModal();
    }
    if (act === 'stat') {
      if (H.statPointsAvail() <= 0) return;
      s.stats[val]++;
      H.refreshDerived();
      A.play('click');
      H.persist();
      H.submitScore(false);
      return renderModal();
    }
    if (act === 'skill') {
      var sk = D.SKILLS[val];
      var r = s.skillRanks[s.classId][val] || 0;
      if (H.skillPointsAvail() <= 0 || s.level < sk.unlock || r >= D.MAX_SKILL_RANK) return;
      s.skillRanks[s.classId][val] = r + 1;
      A.play('quest');
      H.persist();
      updateSkillIcons();
      return renderModal();
    }
    if (act === 'accept') {
      acceptQuest(val === 'bounty');
      return renderModal();
    }
    if (act === 'turnin') {
      turnInQuest(val === 'bounty');
      return renderModal();
    }
    if (act === 'acceptZone') {
      acceptZoneQuest(val);
      return renderModal();
    }
    if (act === 'turninZone') {
      turnInZoneQuest(val);
      return renderModal();
    }
    if (act === 'forge') {
      var wep = s.equipment && s.equipment.weapon;
      if (!wep) return;
      var fLv = wep.forge || 0;
      var cost = D.forgeCost(fLv);
      if (fLv >= D.FORGE_MAX || s.gold < cost.gold || s.shards < cost.shards) return;
      s.gold -= cost.gold;
      s.shards -= cost.shards;
      if (Math.random() <= cost.rate) {
        wep.forge = fLv + 1;
        s.forge = wep.forge;
        H.refreshDerived();
        A.play('forgeOk');
        G.modal.fx = 'glow';
        G.modal.msg = 'สำเร็จ! ' + wep.name + ' เลื่อนขั้นเป็น +' + wep.forge + ' แล้ว!';
        if (wep.forge >= 6) H.unlockAch('legendary_forge');
        H.submitScore(true);
      } else {
        A.play('forgeFail');
        G.modal.fx = 'shake';
        G.modal.msg = 'ตีพลาด… วัสดุหายไป แต่อาวุธยังคงอยู่ระดับ +' + wep.forge;
      }
      H.persist();
      return renderModal();
    }
    if (act === 'buyPotion') {
      if (s.gold < 25) return;
      s.gold -= 25;
      s.potions++;
      A.play('coin');
      G.modal.fx = null;
      G.modal.msg = 'ซื้อยาฟื้น HP เรียบร้อย! (มีทั้งหมด ' + s.potions + ' ขวด)';
      H.persist();
      return renderModal();
    }
    if (act === 'switchClass') {
      if (val === s.classId || !D.CLASSES[val]) return;
      s.classId = val;
      if (s.equipment && s.equipment.weapon && String(s.equipment.weapon.uid || '').indexOf('starter_') === 0) {
        s.equipment.weapon.name = D.WEAPON_NAMES[val];
        s.equipment.weapon.uid = 'starter_' + val;
      }
      var first = D.CLASSES[val].skills[0];
      if (!s.skillRanks[val][first]) s.skillRanks[val][first] = 1;
      H.refreshDerived();
      G.player.hp = G.d.maxHp;
      G.player.mp = G.d.maxMp;
      A.play('levelUp');
      toast('เปลี่ยนอาชีพเป็น ' + D.CLASSES[val].name + '!', '', 'quest');
      updateSkillIcons();
      H.persist();
      H.submitScore(false);
      return renderModal();
    }
    if (act === 'respec') {
      var rc = s.level * 25;
      if (s.gold < rc) return;
      s.gold -= rc;
      s.stats = { str: 0, agi: 0, int: 0, vit: 0 };
      Object.keys(D.CLASSES).forEach(function (c) {
        D.CLASSES[c].skills.forEach(function (sk, idx) {
          s.skillRanks[c][sk] = idx === 0 ? 1 : 0;
        });
      });
      H.refreshDerived();
      A.play('quest');
      toast('รีเซ็ตแต้มทั้งหมดแล้ว!', 'เปิดหน้าตัวละคร (C) เพื่ออัปใหม่', 'quest');
      H.persist();
      return renderModal();
    }
    if (act === 'warp') {
      if (val !== 'town' && !zoneLockInfo(val, s).unlocked) return;
      closeModal();
      return enterZone(val, val === 'town');
    }
    if (act === 'hireComp') {
      var comp = D.COMPANIONS[val];
      if (s.gold < comp.cost) return;
      s.gold -= comp.cost;
      s.hired = s.hired || [];
      if (s.hired.indexOf(val) < 0) s.hired.push(val);
      s.companion = val;
      G.companions = [H.makeCompanion(val)];
      A.play('quest');
      toast(comp.name + ' เข้าร่วมปาร์ตี้แล้ว!', '', 'quest');
      H.persist();
      return renderModal();
    }
    if (act === 'equipComp') {
      s.companion = val;
      G.companions = [H.makeCompanion(val)];
      A.play('click');
      H.persist();
      return renderModal();
    }
    if (act === 'equipRelic') {
      if ((s.relics || []).indexOf(val) < 0 || !D.RELICS[val]) return;
      s.activeRelic = s.activeRelic === val ? null : val;
      H.refreshDerived();
      A.play('click');
      toast(s.activeRelic ? 'สวมใส่ ' + D.RELICS[val].name + ' แล้ว' : 'ถอด ' + D.RELICS[val].name + ' แล้ว', '', 'quest');
      H.persist();
      H.submitScore(false);
      return renderModal();
    }
    if (act === 'dismiss') {
      s.companion = null;
      G.companions = [];
      A.play('click');
      H.persist();
      return renderModal();
    }
    if (act === 'save') {
      H.persist();
      toast('บันทึกความคืบหน้าแล้ว', '', 'quest');
      return;
    }
    if (act === 'title') {
      H.persist();
      closeModal();
      showTitle();
      return;
    }
  }

  el.modalWrap.addEventListener('click', function (ev) {
    if (ev.target === el.modalWrap) return closeModal();
    var btn = ev.target.closest('[data-act]');
    if (!btn) return;
    handleModalAction(btn.getAttribute('data-act'), btn.getAttribute('data-val'));
  });

  // ---------- HUD ----------
  var skillSlots = Array.prototype.map.call(document.querySelectorAll('[data-skill]'), function (node) {
    return {
      node: node,
      index: Number(node.getAttribute('data-skill')),
      cdEl: node.querySelector('.sh-cd'),
    };
  });
  var dashCdEls = [
    document.querySelector('.sh-slot--dash .sh-cd'),
    document.querySelector('#sh-t-dash .sh-cd'),
  ];
  var potionCdEls = [
    document.querySelector('.sh-slot--potion .sh-cd'),
    document.querySelector('#sh-t-potion .sh-cd'),
  ];

  function updateSkillIcons() {
    if (!G.save) return;
    var cls = D.CLASSES[G.save.classId];
    el.portrait.src = S.portraitURL('hero:' + G.save.classId);
    skillSlots.forEach(function (slot) {
      var id = cls.skills[slot.index];
      var sk = D.SKILLS[id];
      var img = slot.node.querySelector('img');
      if (img) img.src = S.skillIcon(id);
      var lk = slot.node.querySelector('.sh-lock');
      if (lk) lk.textContent = 'Lv.' + sk.unlock;
    });
  }

  function updateHUD() {
    var s = G.save;
    var p = G.player;
    var d = G.d;
    if (!s || !p || !d) return;
    el.name.textContent = s.name;
    el.level.textContent = 'Lv.' + s.level;
    el.hpFill.style.width = clamp((p.hp / d.maxHp) * 100, 0, 100) + '%';
    el.hpText.textContent = Math.ceil(p.hp) + '/' + d.maxHp;
    el.mpFill.style.width = clamp((p.mp / d.maxMp) * 100, 0, 100) + '%';
    el.mpText.textContent = Math.floor(p.mp) + '/' + d.maxMp;
    var need = D.expToNext(s.level);
    var expPct = s.level >= D.MAX_LEVEL ? 100 : clamp((s.exp / need) * 100, 0, 100);
    el.expFill.style.width = expPct + '%';
    el.expText.textContent = s.level >= D.MAX_LEVEL ? 'MAX' : Math.floor(expPct) + '%';
    el.gold.textContent = fmt(s.gold);
    el.shards.textContent = fmt(s.shards);
    el.cp.textContent = fmt(d.power);
    var totalPot = s.potions || 0;
    (s.inventory || []).forEach(function (it) {
      if (it.kind === 'consumable' && it.id === 'hp_potion') totalPot += it.qty || 1;
    });
    el.potionCount.textContent = totalPot;
    el.tPotionCount.textContent = totalPot;
    el.charDot.classList.toggle('is-hidden', H.statPointsAvail() <= 0 && !H.hasUpgradeableSkill());

    var cls = D.CLASSES[s.classId];
    skillSlots.forEach(function (slot) {
      var i = slot.index;
      var id = cls.skills[i];
      var sk = D.SKILLS[id];
      var rank = s.skillRanks[s.classId][id] || 0;
      slot.node.classList.toggle('is-locked', rank <= 0);
      slot.node.classList.toggle('is-nomp', rank > 0 && p.mp < sk.mp);
      var maxCd = D.skillRankCd(sk.cd, Math.max(1, rank)) * (d.cdMult || 1);
      if (slot.cdEl) slot.cdEl.style.height = clamp((p.skillCd[i] / maxCd) * 100, 0, 100) + '%';
    });
    var dashPct = clamp((p.dashCd / 3.0) * 100, 0, 100) + '%';
    if (dashCdEls[0]) dashCdEls[0].style.height = dashPct;
    if (dashCdEls[1]) dashCdEls[1].style.height = dashPct;
    var potionPct = clamp((p.potionCd / 1.2) * 100, 0, 100) + '%';
    if (potionCdEls[0]) potionCdEls[0].style.height = potionPct;
    if (potionCdEls[1]) potionCdEls[1].style.height = potionPct;

    if (G.boss) {
      el.bossFill.style.width = clamp((G.boss.hp / G.boss.maxHp) * 100, 0, 100) + '%';
    }
    if (G.interact) {
      el.hint.classList.remove('is-hidden');
      el.hintText.textContent = G.interact.label;
      el.tInteract.classList.remove('is-hidden');
      el.tInteract.textContent =
        G.interact.kind === 'pad'
          ? G.interact.target.kind === 'return' ? 'กลับเมือง' : 'วาร์ป'
          : G.interact.kind === 'prop'
          ? G.interact.target.kind === 'aether' ? 'เก็บ' : 'เปิด'
          : G.interact.kind === 'shrine'
          ? 'ศาลเจ้า'
          : 'คุย';
    } else {
      el.hint.classList.add('is-hidden');
      el.tInteract.classList.add('is-hidden');
    }
    var walletEl = el.gold && el.gold.parentNode && el.gold.parentNode.parentNode;
    if (walletEl) {
      var streakEl = document.getElementById('sh-streak');
      var st = G.streak || 0;
      if (st >= 2 && G.zoneId !== 'town') {
        if (!streakEl) {
          streakEl = document.createElement('span');
          streakEl.id = 'sh-streak';
          streakEl.className = 'sh-chip';
          walletEl.appendChild(streakEl);
        }
        var bonus = st >= 10 ? ' +30%' : st >= 5 ? ' +15%' : '';
        streakEl.textContent = '🔥 x' + st + bonus;
        streakEl.style.background = st >= 10 ? '#FF9A3D' : st >= 5 ? '#F5C542' : '#FFE9A8';
        streakEl.style.color = '#141926';
      } else if (streakEl && streakEl.parentNode) {
        streakEl.parentNode.removeChild(streakEl);
      }
      var syncBuffChip = function (id, secs, text, bg) {
        var chip = document.getElementById(id);
        if (secs > 0) {
          if (!chip) {
            chip = document.createElement('span');
            chip.id = id;
            chip.className = 'sh-chip';
            chip.style.background = bg;
            chip.style.color = '#141926';
            walletEl.appendChild(chip);
          }
          chip.textContent = text + ' ' + secs + 's';
        } else if (chip && chip.parentNode) {
          chip.parentNode.removeChild(chip);
        }
      };
      var bf = G.buffs || {};
      syncBuffChip('sh-elixir', bf.atkElixir > 0 ? Math.ceil(bf.atkElixir) : 0, '⚡+25%', '#FF9A3D');
      syncBuffChip('sh-cdboost', bf.cdBoost > 0 ? Math.ceil(bf.cdBoost) : 0, '💠CD-25%', '#7FE3F0');
      syncBuffChip('sh-atkshrine', bf.atkShrine > 0 ? Math.ceil(bf.atkShrine) : 0, '🔥ATK+20%', '#F5C542');
      syncBuffChip('sh-speed', bf.speedBoost > 0 ? Math.ceil(bf.speedBoost) : 0, '💨SPD', '#6CE5F5');
    }
  }

  // ---------- title / create screens ----------
  function showTitle() {
    G.mode = 'title';
    el.hud.classList.add('is-hidden');
    el.create.classList.add('is-hidden');
    el.death.classList.add('is-hidden');
    el.title.classList.remove('is-hidden');
    G.lastSaveData = H.loadBestSave();
    if (G.lastSaveData) {
      el.cont.classList.remove('is-hidden');
      el.contMeta.textContent = G.lastSaveData.name + ' • Lv.' + G.lastSaveData.level + ' ' + D.CLASSES[G.lastSaveData.classId].name;
    } else el.cont.classList.add('is-hidden');
    // Render Sunhaven Plaza live in the background!
    var town = getMap('town');
    G.map = town.map;
    G.mapCanvas = town.canvas;
    G.zoneId = 'town';
    if (A.setBgm) A.setBgm('town');
  }

  function showCreate() {
    G.mode = 'create';
    el.title.classList.add('is-hidden');
    el.create.classList.remove('is-hidden');
    el.createWarn.classList.toggle('is-hidden', !G.lastSaveData);
    var html = '';
    Object.keys(D.CLASSES).forEach(function (k) {
      var c = D.CLASSES[k];
      html += '<button type="button" class="sh-class' + (G.pendingCreateClass === k ? ' is-active' : '') + '" data-cls="' + k + '">' +
        '<img src="' + S.portraitURL('hero:' + k) + '" alt="" /><strong>' + c.name + '</strong><span>' + c.thai + '</span><span>' + c.role + '</span>' +
        '<div class="sh-class-skills">' + c.skills.map(function (sk) { return '<img src="' + S.skillIcon(sk) + '" alt="" />'; }).join('') + '</div></button>';
    });
    el.classGrid.innerHTML = html;
    if (!el.nameInput.value) el.nameInput.value = 'Hero';
  }

  function startGame(save) {
    G.save = H.normalizeSave(save);
    var kickedZone = null;
    if (G.save.zone && G.save.zone !== 'town') {
      var zInfo = zoneLockInfo(G.save.zone, G.save);
      if (!zInfo.unlocked) {
        kickedZone = {
          name: (D.ZONES[G.save.zone] && D.ZONES[G.save.zone].name) || G.save.zone,
          missing: zInfo.missing,
        };
        G.save.zone = 'town';
        H.persist();
      }
    }
    G.buffs = { atkElixir: 0, cdBoost: 0, atkShrine: 0, speedBoost: 0 };
    H.refreshDerived();
    G.mode = 'play';
    G.dead = false;
    G.player = null;
    el.title.classList.add('is-hidden');
    el.create.classList.add('is-hidden');
    el.death.classList.add('is-hidden');
    el.hud.classList.remove('is-hidden');
    enterZone('town', false);
    if (kickedZone) {
      toast('โซน ' + kickedZone.name + ' ถูกล็อกอยู่', 'ย้ายกลับเมือง • ' + kickedZone.missing.join(' • '), 'bad');
    }
    chat('ระบบ', 'ยินดีต้อนรับสู่ Sunhaven Plaza! คุยกับ Quest Keeper เพื่อรับเควสต์แรก', true);
    H.submitScore(false);
  }

  el.cont.addEventListener('click', function () {
    A.unlock();
    A.play('click');
    if (G.lastSaveData) startGame(G.lastSaveData);
  });
  document.getElementById('sh-new').addEventListener('click', function () {
    A.unlock();
    A.play('click');
    showCreate();
  });
  document.getElementById('sh-create-back').addEventListener('click', function () {
    A.play('click');
    showTitle();
  });
  el.classGrid.addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-cls]');
    if (!b) return;
    A.play('click');
    G.pendingCreateClass = b.getAttribute('data-cls');
    showCreate();
  });
  document.getElementById('sh-create-go').addEventListener('click', function () {
    A.unlock();
    A.play('levelUp');
    var name = (el.nameInput.value || '').trim().slice(0, 12) || 'Hero';
    startGame(D.newSave(name, G.pendingCreateClass));
  });
  document.getElementById('sh-revive').addEventListener('click', function () {
    A.play('heal');
    G.dead = false;
    el.death.classList.add('is-hidden');
    enterZone('town', false);
  });
  document.getElementById('sh-btn-char').addEventListener('click', function () {
    A.play('click');
    if (G.modal && G.modal.type === 'char') closeModal();
    else openModal('char', H.statPointsAvail() > 0 ? 'stats' : H.hasUpgradeableSkill() ? 'skills' : 'stats');
  });
  document.getElementById('sh-btn-quest').addEventListener('click', function () {
    A.play('click');
    if (G.modal && G.modal.type === 'quests') closeModal();
    else openModal('quests');
  });
  el.tracker.addEventListener('click', function () {
    A.play('click');
    openModal('quests');
  });

  // ---------- input ----------
  var stickZone = document.getElementById('sh-stick-zone');
  var stickBase = document.getElementById('sh-stick');
  var stickKnob = document.getElementById('sh-stick-knob');
  var stickId = null;
  var stickOrigin = { x: 0, y: 0 };

  function clearInput() {
    G.input.keys = {};
    G.input.atkHeld = false;
    G.input.dashQueued = false;
    G.input.potionQueued = false;
    G.input.skillQueue = [];
    G.input.stick.active = false;
    G.input.stick.x = 0;
    G.input.stick.y = 0;
    stickId = null;
    if (stickKnob) stickKnob.style.transform = '';
    document.querySelectorAll('#sh-touch .is-pressed').forEach(function (n) {
      n.classList.remove('is-pressed');
    });
  }

  function setTouch(on) {
    G.touch = !!on;
    document.body.classList.toggle('is-touch', G.touch);
  }
  window.addEventListener('blur', clearInput);
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      clearInput();
      H.persist();
      if (A.setPaused) A.setPaused(true);
    } else if (!G.portalPaused && A.setPaused) {
      A.setPaused(false);
    }
  });
  window.addEventListener('pagehide', function () {
    H.persist();
  });
  window.addEventListener('keydown', function (ev) {
    A.unlock();
    if (G.mode !== 'play') return;
    if (ev.target && ev.target.tagName === 'INPUT') return;
    if (G.touch) setTouch(false);
    G.input.keys[ev.code] = true;
    if (ev.code === 'Escape') {
      if (G.modal) closeModal();
      return;
    }
    if (ev.code === 'KeyC') {
      if (G.modal && G.modal.type === 'char') closeModal();
      else if (!G.modal) openModal('char', 'stats');
      return;
    }
    if (ev.code === 'KeyQ') {
      if (G.modal && G.modal.type === 'quests') closeModal();
      else if (!G.modal) openModal('quests');
      return;
    }
    if (G.modal || G.dead) return;
    if (ev.code === 'KeyE') doInteract();
    if (ev.code === 'Space' || ev.code === 'ShiftLeft') {
      ev.preventDefault();
      G.input.dashQueued = true;
    }
    if (ev.code === 'Digit1') G.input.skillQueue.push(0);
    if (ev.code === 'Digit2') G.input.skillQueue.push(1);
    if (ev.code === 'Digit3') G.input.skillQueue.push(2);
    if (ev.code === 'KeyR') G.input.potionQueued = true;
    if (ev.code === 'KeyJ') G.input.atkHeld = true;
  });
  window.addEventListener('keyup', function (ev) {
    G.input.keys[ev.code] = false;
    if (ev.code === 'KeyJ') G.input.atkHeld = false;
  });
  canvas.addEventListener('pointermove', function (ev) {
    if (ev.pointerType === 'touch') return;
    if (ev.pointerType === 'mouse' && G.touch) setTouch(false);
    G.input.mouse.x = ev.clientX * view.dpr;
    G.input.mouse.y = ev.clientY * view.dpr;
    G.input.mouse.active = true;
  });
  canvas.addEventListener('pointerdown', function (ev) {
    A.unlock();
    if (ev.pointerType === 'touch') {
      setTouch(true);
      return;
    }
    if (ev.pointerType === 'mouse' && G.touch) setTouch(false);
    if (G.mode !== 'play' || G.modal || G.dead) return;
    if (ev.button === 0) {
      G.input.mouse.x = ev.clientX * view.dpr;
      G.input.mouse.y = ev.clientY * view.dpr;
      G.input.mouse.active = true;
      G.input.atkHeld = true;
    }
  });
  window.addEventListener('pointerup', function (ev) {
    if (ev.pointerType !== 'touch') G.input.atkHeld = false;
  });

  // Virtual joystick
  stickZone.addEventListener('pointerdown', function (ev) {
    A.unlock();
    setTouch(true);
    if (stickId !== null) return;
    stickId = ev.pointerId;
    stickZone.setPointerCapture(stickId);
    var r = stickBase.getBoundingClientRect();
    stickOrigin.x = r.left + r.width / 2;
    stickOrigin.y = r.top + r.height / 2;
    updateStick(ev);
  });
  function updateStick(ev) {
    var dx = ev.clientX - stickOrigin.x;
    var dy = ev.clientY - stickOrigin.y;
    var max = 44;
    var d = Math.hypot(dx, dy);
    if (d > max) {
      dx = (dx / d) * max;
      dy = (dy / d) * max;
    }
    stickKnob.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
    G.input.stick.active = d > 6;
    G.input.stick.x = dx / max;
    G.input.stick.y = dy / max;
  }
  stickZone.addEventListener('pointermove', function (ev) {
    if (ev.pointerId === stickId) updateStick(ev);
  });
  function endStick(ev) {
    if (ev.pointerId !== stickId) return;
    stickId = null;
    stickKnob.style.transform = '';
    G.input.stick.active = false;
    G.input.stick.x = 0;
    G.input.stick.y = 0;
  }
  stickZone.addEventListener('pointerup', endStick);
  stickZone.addEventListener('pointercancel', endStick);

  function bindTouchBtn(node, onDown, onUp) {
    node.addEventListener('pointerdown', function (ev) {
      ev.preventDefault();
      A.unlock();
      setTouch(true);
      node.classList.add('is-pressed');
      if (onDown) onDown();
    });
    function up() {
      node.classList.remove('is-pressed');
      if (onUp) onUp();
    }
    node.addEventListener('pointerup', up);
    node.addEventListener('pointercancel', up);
    node.addEventListener('pointerleave', up);
  }
  bindTouchBtn(document.getElementById('sh-t-atk'), function () { G.input.atkHeld = true; }, function () { G.input.atkHeld = false; });
  bindTouchBtn(document.getElementById('sh-t-dash'), function () { G.input.dashQueued = true; });
  bindTouchBtn(document.getElementById('sh-t-potion'), function () { G.input.potionQueued = true; });
  bindTouchBtn(el.tInteract, function () { doInteract(); });
  document.querySelectorAll('#sh-touch [data-skill]').forEach(function (btn) {
    var i = Number(btn.getAttribute('data-skill'));
    bindTouchBtn(btn, function () { G.input.skillQueue.push(i); });
  });

  // ---------- update ----------
  function step(dt) {
    G.time += dt;
    if (G.mode !== 'play') {
      // gentle orbit camera over Sunhaven Plaza on title screen
      if (G.map) {
        G.cam.x = 22 * T - view.vw / 2 + Math.cos(G.time * 0.25) * 32;
        G.cam.y = 16 * T - view.vh / 2 + Math.sin(G.time * 0.2) * 20;
      }
      return;
    }
    if (G.portalPaused || G.modal || G.dead) return;
    if (G.hitstop > 0) {
      G.hitstop -= dt;
      return;
    }

    // timers
    for (var i = G.timers.length - 1; i >= 0; i--) {
      G.timers[i].t -= dt;
      if (G.timers[i].t <= 0) {
        var fn = G.timers[i].fn;
        G.timers.splice(i, 1);
        fn();
      }
    }

    H.updatePlayer(dt);
    G.companions.forEach(function (c) { H.updateCompanion(c, dt); });
    G.wanderers.forEach(function (w) { H.updateWanderer(w, dt); });

    // enemies + boss
    for (i = G.enemies.length - 1; i >= 0; i--) {
      var e = G.enemies[i];
      if (e.dead) {
        G.enemies.splice(i, 1);
        continue;
      }
      if (e.kind === 'boss') H.updateBoss(e, dt);
      else H.updateEnemy(e, dt);
    }
    H.separate();

    // zone respawns + boss trigger
    if (G.zoneId !== 'town') {
      var z = D.ZONES[G.zoneId];
      var nonMinion = G.enemies.filter(function (e) { return e.kind === 'mon' && !e.minion; }).length;
      if (nonMinion < z.count) {
        G.spawnTimer -= dt;
        if (G.spawnTimer <= 0) {
          G.spawnTimer = 6;
          H.spawnZoneEnemy();
        }
      }
      if (!G.boss) {
        if (G.bossTimer > 0) G.bossTimer -= dt;
        else if (G.map.altar && Math.hypot(G.player.x - G.map.altar.x, G.player.y - G.map.altar.y) < 110) H.spawnBoss();
      }
    }

    H.updateProjectiles(dt);
    H.updateHazards(dt);
    H.updateTraps(dt);
    H.updateDrops(dt);
    if (G.zoneId !== 'town') H.updateZoneMechanics(dt);

    // effects / particles / floaters
    for (i = G.effects.length - 1; i >= 0; i--) {
      G.effects[i].t += dt;
      if (G.effects[i].follow) {
        G.effects[i].x = G.player.x;
        G.effects[i].y = G.player.y - 6;
      }
      if (G.effects[i].t >= G.effects[i].life) G.effects.splice(i, 1);
    }
    for (i = G.particles.length - 1; i >= 0; i--) {
      var pt = G.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += pt.grav * dt;
      pt.life -= dt;
      if (pt.life <= 0) G.particles.splice(i, 1);
    }
    for (i = G.floaters.length - 1; i >= 0; i--) {
      G.floaters[i].t += dt;
      G.floaters[i].y -= 26 * dt;
      if (G.floaters[i].t > 0.75) G.floaters.splice(i, 1);
    }

    // ambient particles (biome-specific)
    G.ambientT -= dt;
    if (G.ambientT <= 0) {
      if (G.zoneId === 'spire') {
        G.ambientT = 0.14;
        var emCol = pick(['#FF6B2C', '#FFAD33', '#FFF099']);
        G.particles.push({ x: G.cam.x + Math.random() * view.vw, y: G.cam.y + Math.random() * view.vh, vx: rand(-10, 10), vy: rand(-30, -14), life: rand(1.3, 2.2), max: 2.2, color: emCol, size: Math.random() < 0.4 ? 2 : 1.2, grav: -6 });
      } else if (G.zoneId === 'ruins') {
        G.ambientT = 0.2;
        var ruCol = pick(['#7FE3F0', '#C77DFF', '#E8FEFF']);
        G.particles.push({ x: G.cam.x + Math.random() * view.vw, y: G.cam.y + Math.random() * view.vh, vx: rand(-8, 8), vy: rand(-8, 4), life: rand(2.0, 3.0), max: 3.0, color: ruCol, size: Math.random() < 0.45 ? 1.8 : 1.2, grav: 0 });
      } else {
        G.ambientT = 0.26;
        var mdCol = G.zoneId === 'town' ? pick(['#FFF6A8', '#FFE899']) : pick(['#FFF6A8', '#B8FF9E']);
        G.particles.push({ x: G.cam.x + Math.random() * view.vw, y: G.cam.y + Math.random() * view.vh, vx: rand(-6, 6), vy: rand(-6, 5), life: 2.2, max: 2.2, color: mdCol, size: 1.5, grav: 0 });
      }
    }

    // ambient world chat
    G.chatTimer -= dt;
    if (G.chatTimer <= 0 && G.wanderers.length) {
      G.chatTimer = rand(10, 18);
      var w = pick(G.wanderers);
      var line = pick(D.CHAT_LINES);
      w.bubble = { text: line, t: 4.5 };
      if (G.zoneId === 'town') chat(w.name, line, false);
    }

    // camera
    var tx = G.player.x - view.vw / 2;
    var ty = G.player.y - 6 - view.vh / 2;
    tx = clamp(tx, 0, Math.max(0, G.map.w * T - view.vw));
    ty = clamp(ty, 0, Math.max(0, G.map.h * T - view.vh));
    G.cam.x += (tx - G.cam.x) * Math.min(1, dt * 8);
    G.cam.y += (ty - G.cam.y) * Math.min(1, dt * 8);
    if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * 20);

    // interact & HUD
    G.interact = findInteract();
    if (G.banner > 0) {
      G.banner -= dt;
      if (G.banner <= 0) el.zoneBanner.classList.remove('is-show');
    }
    G.save.playTime = (G.save.playTime || 0) + dt;
    G.saveTimer += dt;
    if (G.saveTimer >= 20) H.persist();
    G.hudTimer -= dt;
    if (G.hudTimer <= 0) {
      G.hudTimer = 0.08;
      updateHUD();
    }
  }

  // ---------- renderer ----------
  var WEAPON_RAR_PAL = {
    common:    { mid: '#C4CDD6', hi: '#F2F6FA', dk: '#6B7480' },
    uncommon:  { mid: '#52CC69', hi: '#C6FFD0', dk: '#246B33' },
    rare:      { mid: '#4C9BFF', hi: '#CCE6FF', dk: '#1E4D99' },
    epic:      { mid: '#C77DFF', hi: '#F3DCFF', dk: '#6D2C9E' },
    legendary: { mid: '#FFAD33', hi: '#FFF2A6', dk: '#A65D08' },
  };
  function drawHeldWeapon(ctx, o, eqWep, classId, wAng) {
    var rarId = (eqWep && eqWep.rarity) || 'common';
    var pal = WEAPON_RAR_PAL[rarId] || WEAPON_RAR_PAL.common;
    var forgeLv = (eqWep && eqWep.forge) || 0;
    var swinging = o.swingT > 0;
    var swingDur = Math.max(0.05, o.swingMax || 0.2);
    var prog = swinging ? clamp(1 - o.swingT / swingDur, 0, 1) : 0;
    var hop = o.hop || 0;
    var hx = o.x + Math.cos(wAng) * 5.2;
    var hy = o.y - 6.2 - hop + Math.sin(wAng) * 3.8;

    ctx.save();
    ctx.translate(Math.round(hx), Math.round(hy));
    var drawAng = wAng;
    var recoil = 0;
    if (classId === 'knight') {
      if (swinging) {
        var dir = o.combo % 2 === 0 ? 1 : -1;
        drawAng = (o.swingAng != null ? o.swingAng : wAng) + dir * (-1.15 + prog * 2.3);
        recoil = Math.sin(prog * Math.PI) * 2.5;
      } else {
        drawAng = wAng + (o.face >= 0 ? -0.35 : 0.35);
      }
    } else if (classId === 'mage') {
      if (swinging) recoil = Math.sin(prog * Math.PI) * 3.2;
      else drawAng = wAng + (o.face >= 0 ? -0.25 : 0.25);
    } else {
      if (swinging) recoil = -Math.sin(prog * Math.PI) * 2.8;
    }
    ctx.rotate(drawAng);
    if (recoil) ctx.translate(recoil, 0);

    // Subtle golden aura when weapon enhance >= +5
    if (forgeLv >= 5) {
      var gp = 0.22 + 0.16 * Math.sin(G.time * 6.5);
      ctx.fillStyle = 'rgba(255,214,82,' + gp.toFixed(2) + ')';
      ctx.beginPath();
      ctx.arc(classId === 'ranger' ? 3 : 8, 0, classId === 'ranger' ? 5.5 : 6.5, 0, Math.PI * 2);
      ctx.fill();
    }

    if (classId === 'knight') {
      // Pommel + grip + gold crossguard + tapered rarity-tinted blade
      ctx.fillStyle = '#2B2233';
      ctx.fillRect(-3, -1, 4, 2);
      ctx.fillRect(0, -3, 3, 6);
      ctx.fillRect(2, -2, 11, 4);
      ctx.fillRect(13, -1, 2, 2);
      ctx.fillStyle = '#F5C542';
      ctx.fillRect(-2, -1, 1, 2);
      ctx.fillRect(1, -2, 1, 4);
      ctx.fillStyle = '#5C3B22';
      ctx.fillRect(-1, -0.5, 2, 1);
      ctx.fillStyle = pal.dk;
      ctx.fillRect(3, 0, 9, 1);
      ctx.fillStyle = pal.mid;
      ctx.fillRect(3, -1, 10, 1);
      ctx.fillStyle = pal.hi;
      ctx.fillRect(3, -1, 9, 0.7);
      ctx.fillRect(13, -0.5, 1, 1);
      if (forgeLv >= 5) {
        var gx = 3 + ((G.time * 16) % 10);
        ctx.fillStyle = '#FFF9C4';
        ctx.fillRect(Math.round(gx), -1, 2, 2);
      }
    } else if (classId === 'mage') {
      // Wooden/obsidian shaft + gold prongs + glowing rarity-tinted crystal orb
      ctx.fillStyle = '#2B2233';
      ctx.fillRect(-4, -1.5, 13, 3);
      ctx.fillStyle = '#6E472B';
      ctx.fillRect(-3, -0.5, 11, 1);
      ctx.fillStyle = '#F5C542';
      ctx.fillRect(7, -2, 2, 1);
      ctx.fillRect(7, 1, 2, 1);
      ctx.fillRect(8, -2, 1, 4);
      // Crystal orb
      var orbR = 2.2 + Math.sin(G.time * 7) * 0.35;
      ctx.fillStyle = '#2B2233';
      ctx.beginPath();
      ctx.arc(10.5, 0, orbR + 0.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pal.mid;
      ctx.beginPath();
      ctx.arc(10.5, 0, orbR, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pal.hi;
      ctx.fillRect(9.5, -1.2, 1.4, 1.4);
      if (forgeLv >= 5) {
        ctx.fillStyle = '#FFF9C4';
        ctx.fillRect(10, -2, 1, 1);
        ctx.fillRect(12, 1, 1, 1);
      }
    } else {
      // Recurve bow + taut string + rarity-tipped arrow when ready
      ctx.fillStyle = '#2B2233';
      ctx.fillRect(0, -6, 3, 12);
      ctx.fillStyle = '#7A4A2A';
      ctx.fillRect(1, -4, 1, 8);
      ctx.fillStyle = pal.mid;
      ctx.fillRect(1, -5, 2, 2);
      ctx.fillRect(1, 3, 2, 2);
      ctx.fillStyle = pal.hi;
      ctx.fillRect(2, -5, 1, 1);
      ctx.fillRect(2, 4, 1, 1);
      // Curved limbs back
      ctx.fillStyle = '#2B2233';
      ctx.fillRect(-1, -6, 2, 2);
      ctx.fillRect(-1, 4, 2, 2);
      // Bowstring
      ctx.strokeStyle = '#EDE6D6';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(0, -5);
      ctx.lineTo(swinging ? -2 : -0.5, 0);
      ctx.lineTo(0, 5);
      ctx.stroke();
      // Nocked arrow when ready
      if (!swinging) {
        ctx.fillStyle = '#D9B45A';
        ctx.fillRect(-1, -0.5, 6, 1);
        ctx.fillStyle = pal.hi;
        ctx.fillRect(5, -1, 2, 2);
      }
      if (forgeLv >= 5) {
        var by = -4 + ((G.time * 14) % 8);
        ctx.fillStyle = '#FFF9C4';
        ctx.fillRect(1, Math.round(by), 1.5, 1.5);
      }
    }
    ctx.restore();
  }

  function render() {
    ctx.fillStyle = '#1c2a3a';
    ctx.fillRect(0, 0, view.w, view.h);
    if (!G.mapCanvas) return;

    var sx = G.shake ? rand(-G.shake, G.shake) : 0;
    var sy = G.shake ? rand(-G.shake, G.shake) : 0;
    var cx = Math.floor(G.cam.x + sx);
    var cy = Math.floor(G.cam.y + sy);

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.scale(view.zoom, view.zoom);
    ctx.translate(-cx, -cy);

    ctx.drawImage(G.mapCanvas, 0, 0);

    // 2.5D depth: beveled southern wall/cliff faces & ground shadows
    var vx0 = Math.max(0, Math.floor(cx / T) - 1);
    var vy0 = Math.max(0, Math.floor(cy / T) - 1);
    var vx1 = Math.min(G.map.w - 1, Math.ceil((cx + view.vw) / T) + 1);
    var vy1 = Math.min(G.map.h - 2, Math.ceil((cy + view.vh) / T) + 1);
    var wallFace = G.zoneId === 'spire' ? '#1A1118' : G.zoneId === 'ruins' ? '#32364A' : '#244A2A';
    var wallRim = G.zoneId === 'spire' ? '#4C3036' : G.zoneId === 'ruins' ? '#797E99' : '#4C9A4E';
    for (var wy = vy0; wy <= vy1; wy++) {
      for (var wx = vx0; wx <= vx1; wx++) {
        var tid = G.map.tiles[wy * G.map.w + wx];
        var below = G.map.tiles[(wy + 1) * G.map.w + wx];
        if (tid === 4 && below !== 4) {
          ctx.fillStyle = wallRim;
          ctx.fillRect(wx * T, wy * T + T - 5, T, 1);
          ctx.fillStyle = wallFace;
          ctx.fillRect(wx * T, wy * T + T - 4, T, 4);
          ctx.fillStyle = 'rgba(0,0,0,0.28)';
          ctx.fillRect(wx * T, (wy + 1) * T, T, 3);
        } else if (tid === 2) {
          var above = wy > 0 ? G.map.tiles[(wy - 1) * G.map.w + wx] : 2;
          var leftT = wx > 0 ? G.map.tiles[wy * G.map.w + wx - 1] : 2;
          var rightT = wx < G.map.w - 1 ? G.map.tiles[wy * G.map.w + wx + 1] : 2;
          if (G.zoneId === 'spire') {
            var lavaP = 0.25 + 0.22 * Math.sin(G.time * 4.5 + wx * 0.7 + wy * 0.5);
            ctx.fillStyle = 'rgba(255,140,48,' + lavaP.toFixed(2) + ')';
            if (above !== 2) ctx.fillRect(wx * T, wy * T + 2, T, 2);
            if (below !== 2) ctx.fillRect(wx * T, wy * T + T - 4, T, 2);
            if (leftT !== 2) ctx.fillRect(wx * T + 2, wy * T, 2, T);
            if (rightT !== 2) ctx.fillRect(wx * T + T - 4, wy * T, 2, T);
          } else if (G.zoneId === 'meadow' || G.zoneId === 'town') {
            var foamShift = Math.round(Math.sin(G.time * 3 + wx * 0.9 + wy) * 1.5);
            ctx.fillStyle = 'rgba(232,251,255,0.55)';
            if (above !== 2) ctx.fillRect(wx * T + 3 + foamShift, wy * T + 3, 4, 1);
            if (below !== 2) ctx.fillRect(wx * T + 6 - foamShift, wy * T + T - 3, 4, 1);
          }
        }
      }
    }
    // Animated Town building entrance lantern glows & drifting chimney smoke wisps
    if (G.zoneId === 'town' && G.map.buildings) {
      G.map.buildings.forEach(function (b) {
        var bx0 = b.x * T;
        var by0 = b.y * T;
        var bw0 = b.w * T;
        var bh0 = b.h * T;
        var dcx0 = bx0 + Math.floor(bw0 / 2);
        var dy0 = by0 + bh0 - 21;
        var lf = 0.78 + 0.22 * Math.sin(G.time * 9 + bx0);
        // Entrance lantern warm halos
        ctx.fillStyle = 'rgba(255,196,80,' + (0.19 * lf).toFixed(2) + ')';
        ctx.beginPath();
        ctx.arc(dcx0 - 11, dy0 + 8, 7 * lf, 0, Math.PI * 2);
        ctx.arc(dcx0 + 11, dy0 + 8, 7 * lf, 0, Math.PI * 2);
        ctx.fill();
        // Chimney drifting smoke wisps
        if (b.chimney) {
          var sx0 = bx0 + b.chimney.ox;
          var sy0 = by0 + b.chimney.oy - 2;
          for (var wi = 0; wi < 4; wi++) {
            var wt = (G.time * 0.45 + wi * 0.25 + bx0 * 0.01) % 1;
            var wx0 = sx0 + Math.sin(G.time * 1.4 + wi * 1.7 + bx0) * (1.8 + wt * 3) + wt * 6;
            var wy0 = sy0 - wt * 18;
            var wAlpha = (1 - wt) * 0.42;
            var wRad = 2 + wt * 3.5;
            ctx.fillStyle = 'rgba(235,232,226,' + wAlpha.toFixed(2) + ')';
            ctx.beginPath();
            ctx.arc(wx0, wy0, wRad, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      });
    }
    // Drop shadows beneath solid decor (trees, pillars, rocks, crystals)
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    (G.map.decor || []).forEach(function (dc) {
      if (dc.x < vx0 || dc.x > vx1 || dc.y < vy0 || dc.y > vy1) return;
      if (dc.type === 'tree' || dc.type === 'pine' || dc.type === 'pillar' || dc.type === 'brokenPillar' || dc.type === 'rock' || dc.type === 'lavaRock' || dc.type === 'crystal') {
        ctx.beginPath();
        ctx.ellipse(dc.x * T + 8, dc.y * T + 14, 7, 3, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    });

    // Bridges (wooden planks / basalt slabs + side railings)
    (G.map.bridges || []).forEach(function (br) {
      var bx = br.x * T, by = br.y * T, bw = br.w * T, bh = br.h * T;
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.fillRect(bx - 1, by + 2, bw + 2, bh + 1);
      if (br.style === 'wood') {
        ctx.fillStyle = '#8C5B32';
        ctx.fillRect(bx, by, bw, bh);
        ctx.fillStyle = '#A67242';
        if (br.orient === 'v') {
          for (var py = by + 2; py < by + bh - 2; py += 5) ctx.fillRect(bx + 2, py, bw - 4, 3);
          ctx.fillStyle = '#52341A';
          ctx.fillRect(bx, by, 2, bh);
          ctx.fillRect(bx + bw - 2, by, 2, bh);
        } else {
          for (var px = bx + 2; px < bx + bw - 2; px += 5) ctx.fillRect(px, by + 2, 3, bh - 4);
          ctx.fillStyle = '#52341A';
          ctx.fillRect(bx, by, bw, 2);
          ctx.fillRect(bx, by + bh - 2, bw, 2);
        }
      } else {
        ctx.fillStyle = '#3B3547';
        ctx.fillRect(bx, by, bw, bh);
        ctx.fillStyle = '#544B63';
        for (var sx0 = bx + 2; sx0 < bx + bw - 2; sx0 += 8) ctx.fillRect(sx0, by + 2, 6, bh - 4);
        ctx.fillStyle = '#FF7A2C';
        ctx.globalAlpha = 0.7;
        ctx.fillRect(bx, by, bw, 1.5);
        ctx.fillRect(bx, by + bh - 1.5, bw, 1.5);
      }
      ctx.restore();
    });

    // Stepped Boss Sanctum stairs & flanking torches
    (G.map.sanctumStairs || []).forEach(function (st) {
      var sx = st.x * T, sy = st.y * T, sw = st.w * T, sh = st.h * T;
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(sx, sy + sh, sw, 3);
      if (st.dir === 'v') {
        for (var ry = 0; ry < sh; ry += 6) {
          ctx.fillStyle = ry % 12 === 0 ? 'rgba(255,246,224,0.28)' : 'rgba(20,25,38,0.28)';
          ctx.fillRect(sx + 1, sy + ry, sw - 2, 2);
        }
      } else {
        for (var rx = 0; rx < sw; rx += 6) {
          ctx.fillStyle = rx % 12 === 0 ? 'rgba(255,246,224,0.28)' : 'rgba(20,25,38,0.28)';
          ctx.fillRect(sx + rx, sy + 1, 2, sh - 2);
        }
      }
      ctx.restore();
    });
    (G.map.torches || []).forEach(function (tc) {
      var flick = 0.78 + 0.22 * Math.sin(G.time * 14 + tc.x);
      ctx.save();
      ctx.fillStyle = 'rgba(255,168,54,' + (0.24 * flick).toFixed(2) + ')';
      ctx.beginPath();
      ctx.arc(tc.x, tc.y - 6, 15 * flick, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2B2233';
      ctx.fillRect(Math.round(tc.x - 2), Math.round(tc.y - 8), 4, 8);
      ctx.fillStyle = '#FF7A2C';
      ctx.fillRect(Math.round(tc.x - 2), Math.round(tc.y - 11), 4, 4);
      ctx.fillStyle = '#FFE066';
      ctx.fillRect(Math.round(tc.x - 1), Math.round(tc.y - 10), 2, 2);
      ctx.restore();
    });

    // Ruins Rune Speed Pads
    (G.map.speedPads || []).forEach(function (sp) {
      var pulse = 0.55 + 0.35 * Math.sin(G.time * 6 + sp.x);
      ctx.save();
      ctx.fillStyle = 'rgba(108,229,245,' + (0.18 * pulse).toFixed(2) + ')';
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, sp.r || 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(108,229,245,' + (0.75 * pulse).toFixed(2) + ')';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, (sp.r || 13) - 1, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#E8FEFF';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(sp.x - 4, sp.y - 4);
      ctx.lineTo(sp.x + 2, sp.y);
      ctx.lineTo(sp.x - 4, sp.y + 4);
      ctx.moveTo(sp.x + 1, sp.y - 4);
      ctx.lineTo(sp.x + 6, sp.y);
      ctx.lineTo(sp.x + 1, sp.y + 4);
      ctx.stroke();
      ctx.restore();
    });

    // Spire Magma Vents
    (G.vents || []).forEach(function (v) {
      ctx.save();
      ctx.fillStyle = '#24151B';
      ctx.beginPath();
      ctx.ellipse(v.x, v.y, 10, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = v.st === 'erupt' ? '#FFE066' : v.st === 'warn' ? '#FF5A36' : '#B8341F';
      ctx.beginPath();
      ctx.ellipse(v.x, v.y, 6, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      if (v.st === 'warn') {
        var wp = clamp(1 - v.t / (v.dur || 1.1), 0, 1);
        ctx.fillStyle = 'rgba(230,72,46,0.22)';
        ctx.beginPath();
        ctx.arc(v.x, v.y, v.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,122,44,0.38)';
        ctx.beginPath();
        ctx.arc(v.x, v.y, v.r * wp, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FF5A36';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(v.x, v.y, v.r, 0, Math.PI * 2);
        ctx.stroke();
      } else if (v.st === 'erupt') {
        ctx.fillStyle = 'rgba(255,154,61,0.65)';
        ctx.beginPath();
        ctx.arc(v.x, v.y, v.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    });

    // portal swirl & fountain sparkles
    if (G.map.fountain) {
      var f = G.map.fountain;
      ctx.fillStyle = '#E9FDFF';
      for (var k = 0; k < 4; k++) {
        var fa = G.time * 2 + k * 1.57;
        ctx.fillRect(Math.round(f.x + Math.cos(fa) * 6), Math.round(f.y - 4 + Math.sin(fa * 2) * 3), 2, 2);
      }
    }
    (G.map.pads || []).forEach(function (pad) {
      ctx.strokeStyle = '#7FE3F0';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(pad.x, pad.y, 7 + Math.sin(G.time * 4) * 2, G.time * 3, G.time * 3 + Math.PI * 1.4);
      ctx.stroke();
    });

    // traps (windtrap vortex)
    G.traps.forEach(function (t) {
      ctx.save();
      ctx.fillStyle = 'rgba(46,196,182,0.12)';
      ctx.beginPath();
      ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(58,214,200,0.75)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
      ctx.stroke();
      for (var ti = 0; ti < 3; ti++) {
        var tr = t.r * (0.35 + ti * 0.24);
        var ta = G.time * (8 - ti * 2) + ti * 2.1;
        ctx.strokeStyle = ti % 2 === 0 ? 'rgba(82,224,107,0.85)' : 'rgba(212,255,249,0.85)';
        ctx.lineWidth = 2.2 - ti * 0.4;
        ctx.beginPath();
        ctx.arc(t.x, t.y, tr, ta, ta + Math.PI * 1.15);
        ctx.stroke();
      }
      ctx.restore();
    });

    // hazards (ground telegraphs, pools & active beams)
    G.hazards.forEach(function (hz) {
      var p = clamp((hz.age || 0) / Math.max(0.01, hz.delay), 0, 1);
      ctx.save();
      if (hz.kind === 'circle' && hz.pool) {
        var fade = hz.fired ? clamp(1 - (hz.fireAge || 0) / (hz.linger || 1), 0, 1) : p;
        ctx.globalAlpha = 0.25 + fade * 0.45;
        ctx.fillStyle = hz.color || '#7CE055';
        ctx.beginPath();
        ctx.ellipse(hz.x, hz.y, hz.r, hz.r * 0.72, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = hz.color || '#7CE055';
        ctx.lineWidth = 1.5;
        ctx.globalAlpha = 0.35 + fade * 0.55;
        ctx.stroke();
        ctx.fillStyle = '#FFFFFF';
        ctx.globalAlpha = fade * 0.4;
        var br = 2 + Math.sin(G.time * 8 + hz.x) * 1.2;
        ctx.beginPath();
        ctx.arc(hz.x - hz.r * 0.28, hz.y - hz.r * 0.14, Math.max(0.8, br), 0, Math.PI * 2);
        ctx.fill();
      } else if (hz.kind === 'circle') {
        var cCol = hz.thorn ? (hz.color || '#7CE055') : '#E6482E';
        ctx.fillStyle = hz.fired ? 'rgba(255,255,255,0.75)' : (hz.thorn ? 'rgba(124,224,85,0.22)' : 'rgba(230,72,46,0.22)');
        ctx.beginPath();
        ctx.arc(hz.x, hz.y, hz.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = hz.fired ? '#FFFFFF' : cCol;
        ctx.lineWidth = 1.5;
        ctx.stroke();
        if (!hz.fired) {
          ctx.fillStyle = hz.thorn ? 'rgba(124,224,85,0.38)' : 'rgba(230,72,46,0.35)';
          ctx.beginPath();
          ctx.arc(hz.x, hz.y, hz.r * p, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (hz.kind === 'line') {
        ctx.translate(hz.x, hz.y);
        ctx.rotate(hz.ang);
        ctx.fillStyle = hz.fired ? hz.color : 'rgba(230,72,46,0.26)';
        ctx.fillRect(0, -hz.w / 2, hz.len, hz.w);
        if (hz.fired) {
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, -hz.w * 0.25, hz.len, hz.w * 0.5);
        } else {
          ctx.strokeStyle = hz.color || '#E6482E';
          ctx.lineWidth = 1;
          ctx.strokeRect(0, -hz.w / 2, hz.len, hz.w);
          ctx.fillStyle = hz.color || 'rgba(230,72,46,0.5)';
          ctx.globalAlpha = 0.45;
          ctx.fillRect(0, (-hz.w / 2) * p, hz.len, hz.w * p);
        }
      } else if (hz.kind === 'cone') {
        ctx.fillStyle = hz.fired ? 'rgba(255,154,61,0.65)' : 'rgba(230,72,46,0.24)';
        ctx.beginPath();
        ctx.moveTo(hz.x, hz.y);
        ctx.arc(hz.x, hz.y, hz.len, hz.ang - hz.spread / 2, hz.ang + hz.spread / 2);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#E6482E';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      ctx.restore();
    });

    // drops
    G.drops.forEach(function (d) {
      var bob = Math.sin(G.time * 6 + d.x) * 1.5;
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.fillRect(Math.round(d.x - 2), Math.round(d.y + 1), 4, 2);
      if (d.kind === 'gold') {
        ctx.fillStyle = '#2B2233';
        ctx.fillRect(Math.round(d.x - 3), Math.round(d.y - 4 + bob), 6, 6);
        ctx.fillStyle = '#FFD23F';
        ctx.fillRect(Math.round(d.x - 2), Math.round(d.y - 3 + bob), 4, 4);
      } else if (d.kind === 'shard') {
        ctx.fillStyle = '#2B2233';
        ctx.fillRect(Math.round(d.x - 3), Math.round(d.y - 6 + bob), 6, 8);
        ctx.fillStyle = '#7FE3F0';
        ctx.fillRect(Math.round(d.x - 2), Math.round(d.y - 5 + bob), 4, 6);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(Math.round(d.x - 1), Math.round(d.y - 4 + bob), 1, 3);
      } else if (d.kind === 'hpOrb' || d.kind === 'mpOrb') {
        ctx.fillStyle = '#2B2233';
        ctx.beginPath();
        ctx.arc(d.x, d.y - 3 + bob, 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = d.kind === 'hpOrb' ? '#7CFF8A' : '#6CE5F5';
        ctx.beginPath();
        ctx.arc(d.x, d.y - 3 + bob, 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(Math.round(d.x - 1), Math.round(d.y - 5 + bob), 1, 1);
      } else {
        ctx.fillStyle = '#2B2233';
        ctx.fillRect(Math.round(d.x - 3), Math.round(d.y - 5 + bob), 6, 7);
        ctx.fillStyle = '#E6482E';
        ctx.fillRect(Math.round(d.x - 2), Math.round(d.y - 4 + bob), 4, 5);
      }
    });

    // enemy attack telegraphs
    G.enemies.forEach(function (e) {
      if (e.dead || e.hidden || e.kind !== 'mon') return;
      if (e.ai === 'charger' && e.st === 'wind') {
        var len = e.speed * 4.4 * 0.5;
        var w = e.r * 2 + 2;
        var pulse = 0.25 + 0.15 * Math.sin(G.time * 24);
        ctx.save();
        ctx.translate(e.x, e.y - 2);
        ctx.rotate(e.ca);
        ctx.fillStyle = 'rgba(230,72,46,' + pulse + ')';
        ctx.fillRect(0, -w / 2, len, w);
        ctx.strokeStyle = '#E6482E';
        ctx.lineWidth = 1;
        ctx.strokeRect(0, -w / 2, len, w);
        ctx.restore();
      } else if (e.ai === 'hopper' && (e.st === 'wind' || e.st === 'hop')) {
        var hr = e.r + 14;
        var hp = e.st === 'wind' ? clamp(1 - e.wt / 0.35, 0, 1) : 1;
        ctx.save();
        ctx.fillStyle = 'rgba(230,72,46,0.18)';
        ctx.beginPath();
        ctx.arc(e.tx, e.ty, hr, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#E6482E';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = 'rgba(230,72,46,0.32)';
        ctx.beginPath();
        ctx.arc(e.tx, e.ty, hr * hp, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (e.ai === 'ranged' && e.st === 'wind') {
        var rp = clamp(1 - e.wt / 0.45, 0, 1);
        var ox = e.x + Math.cos(e.ca) * 7;
        var oy = e.y - 6 + Math.sin(e.ca) * 7;
        var scol = (e.def.shot && e.def.shot.color) || '#FF6B6B';
        ctx.save();
        ctx.strokeStyle = scol;
        ctx.globalAlpha = 0.25 + rp * 0.35;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(ox, oy);
        ctx.lineTo(ox + Math.cos(e.ca) * 130, oy + Math.sin(e.ca) * 130);
        ctx.stroke();
        ctx.globalAlpha = 0.75;
        ctx.fillStyle = scol;
        ctx.beginPath();
        ctx.arc(ox, oy, 2 + rp * 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(ox, oy, 0.8 + rp * 1.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (e.ai === 'chaser' && e.st === 'wind') {
        var llen = e.speed * 3.1 * 0.22;
        var lw = e.r * 2 + 2;
        var lpulse = 0.22 + 0.14 * Math.sin(G.time * 24);
        ctx.save();
        ctx.translate(e.x, e.y - 2);
        ctx.rotate(e.ca);
        ctx.fillStyle = 'rgba(230,72,46,' + lpulse + ')';
        ctx.fillRect(0, -lw / 2, llen, lw);
        ctx.strokeStyle = '#E6482E';
        ctx.lineWidth = 1;
        ctx.strokeRect(0, -lw / 2, llen, lw);
        ctx.restore();
      }
    });

    // auto-aim target reticle under locked enemy
    if (G.mode === 'play' && G.player && G.zoneId !== 'town') {
      var lock = H.nearestEnemy(G.player, 150);
      if (lock) {
        var autoMode = G.touch || !G.input.mouse.active;
        var aimedAtLock =
          autoMode ||
          H.angDiff(Math.atan2(lock.y - 4 - (G.player.y - 6), lock.x - G.player.x), G.player.aim) < 0.45;
        if (aimedAtLock) {
          var rr = lock.r + 3 + Math.sin(G.time * 10) * 1;
          var rx = Math.round(lock.x);
          var ry = Math.round(lock.y + 1);
          ctx.save();
          ctx.strokeStyle = '#2B2233';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.ellipse(rx, ry, rr, rr * 0.48, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = '#FFD23F';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.ellipse(rx, ry, rr, rr * 0.48, 0, 0, Math.PI * 2);
          ctx.stroke();
          // crisp pixel corner ticks
          ctx.fillStyle = '#FFD23F';
          ctx.fillRect(Math.round(rx - rr - 2), ry - 1, 2, 2);
          ctx.fillRect(Math.round(rx + rr), ry - 1, 2, 2);
          ctx.restore();
        }
      }
    }

    // Y-sorted actors
    var list = [];
    if (G.mode === 'play' && G.player) list.push({ y: G.player.y, kind: 'player', o: G.player });
    G.npcs.forEach(function (n) { list.push({ y: n.y, kind: 'npc', o: n }); });
    (G.props || []).forEach(function (pr) { if (!(pr.breakable && pr.opened)) list.push({ y: pr.y, kind: 'prop', o: pr }); });
    (G.shrines || []).forEach(function (sh) { list.push({ y: sh.y, kind: 'shrine', o: sh }); });
    G.wanderers.forEach(function (w) { list.push({ y: w.y, kind: 'wand', o: w }); });
    G.companions.forEach(function (c) { list.push({ y: c.y, kind: 'comp', o: c }); });
    G.enemies.forEach(function (e) { if (!e.hidden) list.push({ y: e.y, kind: e.kind, o: e }); });
    list.sort(function (a, b) { return a.y - b.y; });

    list.forEach(function (item) {
      var o = item.o;
      if (item.kind === 'shrine') {
        var sx0 = Math.round(o.x);
        var sy0 = Math.round(o.y);
        var ready = !(o.cd > 0);
        var pulse = 0.5 + 0.5 * Math.sin(G.time * 4 + sx0);
        var auraCol = o.kind === 'spring' ? 'rgba(124,255,138,' : o.kind === 'obelisk' ? 'rgba(108,229,245,' : 'rgba(255,138,43,';
        // Soft ground shadow
        ctx.fillStyle = 'rgba(0,0,0,0.34)';
        ctx.beginPath();
        ctx.ellipse(sx0, sy0 + 2, 15, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        // Ambient aura glow when ready
        if (ready) {
          var sg = 0.18 + 0.12 * pulse;
          ctx.fillStyle = auraCol + sg.toFixed(2) + ')';
          ctx.beginPath();
          ctx.arc(sx0, sy0 - 13, 21, 0, Math.PI * 2);
          ctx.fill();
        }
        // Circular carved stone dais
        var daisOuter = o.kind === 'brazier' ? '#1A1320' : '#242030';
        var daisMid = o.kind === 'brazier'
          ? (ready ? '#4A3B54' : '#322B3A')
          : o.kind === 'obelisk'
            ? (ready ? '#566480' : '#3D4454')
            : (ready ? '#6E8072' : '#4C5450');
        var daisTop = o.kind === 'brazier'
          ? (ready ? '#6A5674' : '#403848')
          : o.kind === 'obelisk'
            ? (ready ? '#798AA8' : '#4E5668')
            : (ready ? '#90A894' : '#5F6A64');
        ctx.fillStyle = daisOuter;
        ctx.beginPath();
        ctx.ellipse(sx0, sy0 + 1, 13, 5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = daisMid;
        ctx.beginPath();
        ctx.ellipse(sx0, sy0, 12, 4.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = daisTop;
        ctx.beginPath();
        ctx.ellipse(sx0, sy0 - 0.5, 9, 3, 0, 0, Math.PI * 2);
        ctx.fill();
        // Carved notches along front edge of dais
        ctx.fillStyle = daisOuter;
        ctx.fillRect(sx0 - 7, sy0 + 2, 1, 2);
        ctx.fillRect(sx0 - 2, sy0 + 3, 1, 2);
        ctx.fillRect(sx0 + 2, sy0 + 3, 1, 2);
        ctx.fillRect(sx0 + 7, sy0 + 2, 1, 2);

        if (o.kind === 'spring') {
          // Flanking stone lanterns
          [-13, 13].forEach(function (lx) {
            ctx.fillStyle = '#243025';
            ctx.fillRect(sx0 + lx - 2, sy0 - 6, 4, 6);
            ctx.fillStyle = ready ? '#7E9180' : '#4B544E';
            ctx.fillRect(sx0 + lx - 1, sy0 - 5, 2, 4);
            ctx.fillStyle = '#243025';
            ctx.fillRect(sx0 + lx - 2, sy0 - 8, 4, 2);
            ctx.fillStyle = ready ? '#7CFF8A' : '#3E4842';
            ctx.fillRect(sx0 + lx - 1, sy0 - 7, 2, 2);
            if (ready) {
              ctx.fillStyle = '#E8FFDD';
              ctx.fillRect(sx0 + lx, sy0 - 7, 1, 1);
            }
          });
          // Emerald spring basin
          ctx.fillStyle = '#243025';
          ctx.fillRect(sx0 - 6, sy0 - 5, 12, 5);
          ctx.fillStyle = ready ? '#7D8E7E' : '#4A544E';
          ctx.fillRect(sx0 - 5, sy0 - 4, 10, 3);
          ctx.fillStyle = ready ? '#1C8E64' : '#313E3A';
          ctx.fillRect(sx0 - 4, sy0 - 4, 8, 2);
          if (ready) {
            var rip = Math.round(Math.sin(G.time * 5 + sx0) * 1.5);
            ctx.fillStyle = '#6BFFB0';
            ctx.fillRect(sx0 - 3, sy0 - 4, 6, 1);
            ctx.fillStyle = '#D9FFEC';
            ctx.fillRect(sx0 - 1 + rip, sy0 - 4, 2, 1);
          }
          // Twin mossy stone pillars
          [-10, 5].forEach(function (px) {
            ctx.fillStyle = '#243025';
            ctx.fillRect(sx0 + px, sy0 - 24, 5, 22);
            ctx.fillStyle = ready ? '#6D7F70' : '#4B5550';
            ctx.fillRect(sx0 + px + 1, sy0 - 23, 3, 20);
            ctx.fillStyle = ready ? '#92A894' : '#5F6A64';
            ctx.fillRect(sx0 + px + 1, sy0 - 23, 1, 19);
            // Pillar base plinth
            ctx.fillStyle = '#243025';
            ctx.fillRect(sx0 + px - 1, sy0 - 4, 7, 3);
            ctx.fillStyle = ready ? '#7E9180' : '#505A54';
            ctx.fillRect(sx0 + px, sy0 - 3, 5, 1);
          });
          // Archway lintel & keystone
          ctx.fillStyle = '#243025';
          ctx.fillRect(sx0 - 11, sy0 - 27, 22, 5);
          ctx.fillStyle = ready ? '#6D7F70' : '#4B5550';
          ctx.fillRect(sx0 - 10, sy0 - 26, 20, 3);
          ctx.fillStyle = ready ? '#92A894' : '#5F6A64';
          ctx.fillRect(sx0 - 9, sy0 - 26, 18, 1);
          // Keystone crest
          ctx.fillStyle = '#243025';
          ctx.fillRect(sx0 - 3, sy0 - 29, 6, 4);
          ctx.fillStyle = ready ? '#48A85B' : '#3E4C42';
          ctx.fillRect(sx0 - 2, sy0 - 28, 4, 2);
          if (ready) {
            ctx.fillStyle = '#8CFF9C';
            ctx.fillRect(sx0 - 1, sy0 - 28, 2, 1);
          }
          // Glowing vines & blossoms wrapped around archway
          ctx.fillStyle = ready ? '#2E7D44' : '#39463D';
          ctx.fillRect(sx0 - 9, sy0 - 21, 2, 2);
          ctx.fillRect(sx0 - 8, sy0 - 18, 2, 3);
          ctx.fillRect(sx0 - 9, sy0 - 13, 2, 4);
          ctx.fillRect(sx0 - 8, sy0 - 8, 2, 3);
          ctx.fillRect(sx0 + 7, sy0 - 22, 2, 3);
          ctx.fillRect(sx0 + 6, sy0 - 17, 2, 3);
          ctx.fillRect(sx0 + 7, sy0 - 12, 2, 4);
          ctx.fillRect(sx0 + 6, sy0 - 7, 2, 2);
          ctx.fillRect(sx0 - 7, sy0 - 25, 14, 2);
          ctx.fillRect(sx0 - 4, sy0 - 23, 2, 2);
          ctx.fillRect(sx0 + 3, sy0 - 23, 2, 2);
          if (ready) {
            // Luminous leaves
            ctx.fillStyle = '#7CFF8A';
            ctx.fillRect(sx0 - 9, sy0 - 17, 1, 1);
            ctx.fillRect(sx0 + 8, sy0 - 15, 1, 1);
            ctx.fillRect(sx0 - 3, sy0 - 22, 1, 1);
            ctx.fillRect(sx0 + 4, sy0 - 22, 1, 1);
            // Blossoms
            ctx.fillStyle = '#FF9EE0';
            ctx.fillRect(sx0 - 8, sy0 - 20, 2, 2);
            ctx.fillRect(sx0 + 7, sy0 - 19, 2, 2);
            ctx.fillRect(sx0 - 6, sy0 - 26, 2, 2);
            ctx.fillRect(sx0 + 5, sy0 - 26, 2, 2);
            ctx.fillStyle = '#FFEAF8';
            ctx.fillRect(sx0 - 8, sy0 - 20, 1, 1);
            ctx.fillRect(sx0 + 7, sy0 - 19, 1, 1);
            ctx.fillRect(sx0 - 6, sy0 - 26, 1, 1);
            ctx.fillRect(sx0 + 5, sy0 - 26, 1, 1);
            // Animated orbiting fireflies
            for (var fi = 0; fi < 5; fi++) {
              var fa = G.time * 1.9 + fi * 1.256 + sx0 * 0.1;
              var fx = sx0 + Math.cos(fa) * (10 + (fi % 2) * 3);
              var fy = sy0 - 14 + Math.sin(fa * 1.6) * 7;
              ctx.fillStyle = 'rgba(180,255,140,0.45)';
              ctx.fillRect(Math.round(fx) - 1, Math.round(fy) - 1, 3, 3);
              ctx.fillStyle = '#F2FF9E';
              ctx.fillRect(Math.round(fx), Math.round(fy), 1, 1);
            }
          }
        } else if (o.kind === 'obelisk') {
          // Flanking runic braziers
          [-13, 13].forEach(function (lx) {
            ctx.fillStyle = '#1A1D2B';
            ctx.fillRect(sx0 + lx - 2, sy0 - 6, 4, 6);
            ctx.fillStyle = ready ? '#566480' : '#3B4252';
            ctx.fillRect(sx0 + lx - 1, sy0 - 5, 2, 4);
            ctx.fillStyle = ready ? '#6CE5F5' : '#3E4756';
            ctx.fillRect(sx0 + lx - 1, sy0 - 7, 2, 2);
            if (ready) {
              var lb = Math.round(Math.sin(G.time * 9 + lx) * 1);
              ctx.fillStyle = '#E8FEFF';
              ctx.fillRect(sx0 + lx, sy0 - 8 + lb, 1, 2);
            }
          });
          // Twin cracked ancient runic pillars
          [-10, 5].forEach(function (px, idx) {
            ctx.fillStyle = '#1A1D2B';
            ctx.fillRect(sx0 + px, sy0 - 26, 5, 24);
            ctx.fillStyle = ready ? '#4E5B78' : '#383F52';
            ctx.fillRect(sx0 + px + 1, sy0 - 25, 3, 22);
            ctx.fillStyle = ready ? '#798AA8' : '#4D556B';
            ctx.fillRect(sx0 + px + 1, sy0 - 25, 1, 21);
            // Pointed ancient crown
            ctx.fillStyle = '#1A1D2B';
            ctx.fillRect(sx0 + px + 1, sy0 - 28, 3, 2);
            ctx.fillStyle = ready ? '#798AA8' : '#4D556B';
            ctx.fillRect(sx0 + px + 2, sy0 - 27, 1, 1);
            // Pillar base plinth
            ctx.fillStyle = '#1A1D2B';
            ctx.fillRect(sx0 + px - 1, sy0 - 4, 7, 3);
            ctx.fillStyle = ready ? '#5E6E8E' : '#42495C';
            ctx.fillRect(sx0 + px, sy0 - 3, 5, 1);
            // Cracks
            ctx.fillStyle = '#1A1D2B';
            if (idx === 0) {
              ctx.fillRect(sx0 + px + 2, sy0 - 19, 2, 1);
              ctx.fillRect(sx0 + px + 1, sy0 - 18, 1, 1);
              ctx.fillRect(sx0 + px + 3, sy0 - 10, 1, 2);
            } else {
              ctx.fillRect(sx0 + px + 1, sy0 - 15, 2, 1);
              ctx.fillRect(sx0 + px + 3, sy0 - 14, 1, 1);
              ctx.fillRect(sx0 + px + 2, sy0 - 21, 1, 2);
            }
            // Engraved glowing rune glyphs
            ctx.fillStyle = ready ? (pulse > 0.35 ? '#7FE3F0' : '#46B4C8') : '#3E485A';
            ctx.fillRect(sx0 + px + 2, sy0 - 22, 1, 2);
            ctx.fillRect(sx0 + px + 2, sy0 - 16, 1, 3);
            ctx.fillRect(sx0 + px + 2, sy0 - 11, 1, 2);
            ctx.fillRect(sx0 + px + 2, sy0 - 7, 1, 2);
          });
          // Crackling cyan arcane lightning arc between pillar tops when ready
          if (ready) {
            var arcY = sy0 - 23;
            var j1 = Math.sin(G.time * 28 + sx0) * 2.5;
            var j2 = Math.cos(G.time * 34 + sx0 * 1.3) * 3;
            var j3 = Math.sin(G.time * 41 + sx0 * 0.7) * 2.5;
            ctx.save();
            ctx.strokeStyle = 'rgba(108,229,245,0.55)';
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.moveTo(sx0 - 5, arcY);
            ctx.lineTo(sx0 - 2, arcY + j1);
            ctx.lineTo(sx0, arcY + j2);
            ctx.lineTo(sx0 + 2, arcY + j3);
            ctx.lineTo(sx0 + 5, arcY);
            ctx.stroke();
            ctx.strokeStyle = '#E8FEFF';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(sx0 - 5, arcY);
            ctx.lineTo(sx0 - 2, arcY + j1);
            ctx.lineTo(sx0, arcY + j2);
            ctx.lineTo(sx0 + 2, arcY + j3);
            ctx.lineTo(sx0 + 5, arcY);
            ctx.stroke();
            ctx.restore();
          }
          // Hovering rune core
          var obBob = ready ? Math.sin(G.time * 3.8 + sx0) * 2 : 0;
          var cy0 = Math.round(sy0 - 12 + obBob);
          ctx.fillStyle = '#1A1D2B';
          ctx.fillRect(sx0 - 4, cy0 - 3, 8, 6);
          ctx.fillRect(sx0 - 2, cy0 - 5, 4, 10);
          ctx.fillStyle = ready ? '#3CC8DE' : '#4A5568';
          ctx.fillRect(sx0 - 3, cy0 - 2, 6, 4);
          ctx.fillRect(sx0 - 1, cy0 - 4, 2, 8);
          ctx.fillStyle = ready ? '#E8FEFF' : '#718096';
          ctx.fillRect(sx0 - 1, cy0 - 2, 2, 4);
          if (ready) {
            ctx.fillStyle = '#7FE3F0';
            ctx.fillRect(sx0 - 2, cy0 - 1, 1, 2);
            ctx.fillRect(sx0 + 1, cy0 - 1, 1, 2);
          }
        } else {
          // brazier — Ember Spire: Dark obsidian & gold horned archway
          // Flanking iron fire braziers
          [-13, 13].forEach(function (lx) {
            ctx.fillStyle = '#18121E';
            ctx.fillRect(sx0 + lx - 2, sy0 - 6, 4, 6);
            ctx.fillStyle = '#3B3547';
            ctx.fillRect(sx0 + lx - 1, sy0 - 5, 2, 4);
            ctx.fillStyle = ready ? '#D4AF37' : '#6B5D38';
            ctx.fillRect(sx0 + lx - 2, sy0 - 6, 4, 1);
            if (ready) {
              var lf = Math.round(Math.sin(G.time * 14 + lx) * 1);
              ctx.fillStyle = '#FF5A1F';
              ctx.fillRect(sx0 + lx - 1, sy0 - 9 + lf, 2, 3);
              ctx.fillStyle = '#FFE066';
              ctx.fillRect(sx0 + lx, sy0 - 8 + lf, 1, 2);
            }
          });
          // Twin obsidian pillars with gold trim collars
          [-10, 5].forEach(function (px) {
            ctx.fillStyle = '#18121E';
            ctx.fillRect(sx0 + px, sy0 - 22, 5, 20);
            ctx.fillStyle = ready ? '#2E253A' : '#292430';
            ctx.fillRect(sx0 + px + 1, sy0 - 21, 3, 18);
            ctx.fillStyle = ready ? '#4E3F60' : '#3C3545';
            ctx.fillRect(sx0 + px + 1, sy0 - 21, 1, 17);
            // Gold trim collars
            ctx.fillStyle = ready ? '#D4AF37' : '#6B5D38';
            ctx.fillRect(sx0 + px, sy0 - 18, 5, 2);
            ctx.fillRect(sx0 + px, sy0 - 8, 5, 2);
            // Base plinth
            ctx.fillStyle = '#18121E';
            ctx.fillRect(sx0 + px - 1, sy0 - 4, 7, 3);
            ctx.fillStyle = ready ? '#D4AF37' : '#6B5D38';
            ctx.fillRect(sx0 + px, sy0 - 3, 5, 1);
          });
          // Obsidian arch lintel & outward horns
          ctx.fillStyle = '#18121E';
          ctx.fillRect(sx0 - 11, sy0 - 25, 22, 4);
          ctx.fillStyle = ready ? '#2E253A' : '#292430';
          ctx.fillRect(sx0 - 10, sy0 - 24, 20, 2);
          ctx.fillStyle = ready ? '#D4AF37' : '#6B5D38';
          ctx.fillRect(sx0 - 10, sy0 - 24, 20, 1);
          // Horned tips
          ctx.fillStyle = '#18121E';
          ctx.fillRect(sx0 - 13, sy0 - 26, 3, 3);
          ctx.fillRect(sx0 - 14, sy0 - 29, 3, 3);
          ctx.fillRect(sx0 + 10, sy0 - 26, 3, 3);
          ctx.fillRect(sx0 + 11, sy0 - 29, 3, 3);
          ctx.fillStyle = ready ? '#D4AF37' : '#6B5D38';
          ctx.fillRect(sx0 - 13, sy0 - 28, 1, 2);
          ctx.fillRect(sx0 + 12, sy0 - 28, 1, 2);
          // Center gold solar crest
          ctx.fillStyle = '#18121E';
          ctx.fillRect(sx0 - 3, sy0 - 28, 6, 4);
          ctx.fillStyle = ready ? '#D4AF37' : '#6B5D38';
          ctx.fillRect(sx0 - 2, sy0 - 27, 4, 2);
          if (ready) {
            ctx.fillStyle = '#FFF099';
            ctx.fillRect(sx0 - 1, sy0 - 27, 2, 1);
          }
          // Dark iron chains suspending the solar/ember orb
          ctx.fillStyle = '#24202B';
          ctx.fillRect(sx0 - 5, sy0 - 21, 1, 2);
          ctx.fillRect(sx0 - 4, sy0 - 19, 1, 2);
          ctx.fillRect(sx0 + 4, sy0 - 21, 1, 2);
          ctx.fillRect(sx0 + 3, sy0 - 19, 1, 2);
          ctx.fillStyle = '#625A6E';
          ctx.fillRect(sx0 - 5, sy0 - 20, 1, 1);
          ctx.fillRect(sx0 + 4, sy0 - 20, 1, 1);
          // Suspended blazing solar/ember orb
          var obf = ready ? Math.round(Math.sin(G.time * 10 + sx0) * 1) : 0;
          var oy0 = sy0 - 16 + obf;
          ctx.fillStyle = ready ? 'rgba(255,90,26,0.45)' : 'rgba(0,0,0,0.2)';
          ctx.beginPath();
          ctx.arc(sx0, oy0, 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = ready ? '#FF4E1A' : '#322C38';
          ctx.fillRect(sx0 - 3, oy0 - 3, 6, 6);
          ctx.fillStyle = ready ? '#FF9A3D' : '#453F4D';
          ctx.fillRect(sx0 - 2, oy0 - 2, 4, 4);
          if (ready) {
            ctx.fillStyle = '#FFF29C';
            ctx.fillRect(sx0 - 1, oy0 - 1, 2, 2);
          }
          // Gold-rimmed fire brazier on dais
          ctx.fillStyle = '#18121E';
          ctx.fillRect(sx0 - 6, sy0 - 6, 12, 5);
          ctx.fillStyle = '#3B3547';
          ctx.fillRect(sx0 - 5, sy0 - 5, 10, 3);
          ctx.fillStyle = ready ? '#D4AF37' : '#6B5D38';
          ctx.fillRect(sx0 - 5, sy0 - 6, 10, 2);
          if (ready) {
            var fb = Math.round(Math.sin(G.time * 13 + sx0) * 1.2);
            ctx.fillStyle = '#FF5A1F';
            ctx.fillRect(sx0 - 4, sy0 - 9 + fb, 8, 4);
            ctx.fillStyle = '#FF9A3D';
            ctx.fillRect(sx0 - 3, sy0 - 8 + fb, 6, 3);
            ctx.fillStyle = '#FFF08A';
            ctx.fillRect(sx0 - 2, sy0 - 7 + fb, 4, 2);
          } else {
            ctx.fillStyle = '#4A4652';
            ctx.fillRect(sx0 - 3, sy0 - 6, 6, 1);
          }
        }
      } else if (item.kind === 'prop') {
        var px0 = Math.round(o.x);
        var py0 = Math.round(o.y);
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.beginPath();
        ctx.ellipse(px0, py0 + 1, o.breakable ? 5.5 : 7, o.breakable ? 2.2 : 2.8, 0, 0, Math.PI * 2);
        ctx.fill();
        if (o.kind === 'crate') {
          ctx.fillStyle = '#2B2233';
          ctx.fillRect(px0 - 6, py0 - 11, 12, 11);
          ctx.fillStyle = '#A86E38';
          ctx.fillRect(px0 - 5, py0 - 10, 10, 9);
          ctx.fillStyle = '#7A4B22';
          ctx.fillRect(px0 - 5, py0 - 6, 10, 1);
          ctx.fillRect(px0 - 1, py0 - 10, 2, 9);
          ctx.fillStyle = '#D9A066';
          ctx.fillRect(px0 - 4, py0 - 9, 3, 2);
        } else if (o.kind === 'urn') {
          ctx.fillStyle = '#2B2233';
          ctx.fillRect(px0 - 5, py0 - 10, 10, 10);
          ctx.fillStyle = '#6B7A99';
          ctx.fillRect(px0 - 4, py0 - 9, 8, 8);
          ctx.fillStyle = '#9EC5E6';
          ctx.fillRect(px0 - 3, py0 - 11, 6, 2);
          ctx.fillRect(px0 - 3, py0 - 7, 2, 4);
        } else if (o.kind === 'crystal') {
          ctx.fillStyle = '#2B2233';
          ctx.fillRect(px0 - 4, py0 - 12, 8, 12);
          ctx.fillStyle = '#FF6B2C';
          ctx.fillRect(px0 - 3, py0 - 11, 6, 10);
          ctx.fillStyle = '#FFE066';
          ctx.fillRect(px0 - 2, py0 - 10, 2, 6);
        } else if (o.kind === 'aether') {
          if (o.opened) {
            ctx.fillStyle = '#2B2233';
            ctx.fillRect(px0 - 5, py0 - 3, 4, 3);
            ctx.fillRect(px0 + 1, py0 - 2, 4, 2);
            ctx.fillStyle = '#7FE3F0';
            ctx.fillRect(px0 - 4, py0 - 2, 2, 1);
            ctx.fillRect(px0 + 2, py0 - 1, 2, 1);
          } else {
            var glow = 0.25 + 0.15 * Math.sin(G.time * 6 + px0);
            ctx.fillStyle = 'rgba(127,227,240,' + glow + ')';
            ctx.beginPath();
            ctx.arc(px0, py0 - 8, 10, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#2B2233';
            ctx.fillRect(px0 - 4, py0 - 15, 8, 15);
            ctx.fillRect(px0 - 7, py0 - 9, 4, 9);
            ctx.fillRect(px0 + 3, py0 - 10, 4, 10);
            ctx.fillStyle = '#7FE3F0';
            ctx.fillRect(px0 - 3, py0 - 14, 6, 13);
            ctx.fillRect(px0 - 6, py0 - 8, 2, 7);
            ctx.fillRect(px0 + 4, py0 - 9, 2, 8);
            ctx.fillStyle = '#E9FDFF';
            ctx.fillRect(px0 - 2, py0 - 13, 2, 7);
          }
        } else {
          // Treasure chest
          if (o.opened) {
            ctx.fillStyle = '#2B2233';
            ctx.fillRect(px0 - 7, py0 - 9, 14, 9);
            ctx.fillStyle = '#6B4A2B';
            ctx.fillRect(px0 - 6, py0 - 6, 12, 5);
            ctx.fillStyle = '#3B2818';
            ctx.fillRect(px0 - 5, py0 - 8, 10, 3);
          } else {
            var cGlow = 0.22 + 0.14 * Math.sin(G.time * 5 + py0);
            ctx.fillStyle = 'rgba(255,210,63,' + cGlow + ')';
            ctx.beginPath();
            ctx.arc(px0, py0 - 5, 10, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#2B2233';
            ctx.fillRect(px0 - 7, py0 - 11, 14, 11);
            ctx.fillStyle = '#A86E38';
            ctx.fillRect(px0 - 6, py0 - 10, 12, 9);
            ctx.fillStyle = '#FFD23F';
            ctx.fillRect(px0 - 6, py0 - 6, 12, 2);
            ctx.fillRect(px0 - 2, py0 - 7, 4, 4);
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(px0 - 5, py0 - 9, 3, 1);
          }
        }
      } else if (item.kind === 'player') {
        var pCls = G.save.classId;
        var spr = S.get('hero:' + pCls, o.moving && Math.floor(o.walkT) % 2, o.face < 0, o.flash > 0);
        var hopP = o.hop || 0;
        var eqWep = G.save.equipment && G.save.equipment.weapon;
        var wAng = o.swingT > 0
          ? (o.swingAng != null ? o.swingAng : o.aim)
          : (G.input.mouse.active && !G.touch) || G.zoneId !== 'town'
            ? (o.aim != null ? o.aim : (o.face >= 0 ? 0 : Math.PI))
            : (o.face >= 0 ? 0.1 : Math.PI - 0.1);
        var wepBehind = Math.sin(wAng) < -0.55;

        // Softer two-layer grounded shadow ellipse (scales subtly with jump hop)
        var shScale = clamp(1 - hopP / 42, 0.6, 1);
        ctx.fillStyle = 'rgba(0,0,0,0.16)';
        ctx.beginPath();
        ctx.ellipse(o.x, o.y + 1.5, 7.6 * shScale, 3.2 * shScale, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.beginPath();
        ctx.ellipse(o.x, o.y + 1, 5.4 * shScale, 2.2 * shScale, 0, 0, Math.PI * 2);
        ctx.fill();

        if (o.aegis > 0) {
          ctx.save();
          var ap = 0.72 + 0.28 * Math.sin(G.time * 10);
          ctx.fillStyle = 'rgba(245,197,66,0.16)';
          ctx.beginPath();
          ctx.arc(o.x, o.y - 7, 12.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(255,243,176,' + ap.toFixed(2) + ')';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(o.x, o.y - 7, 12.5, 0, Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = '#F5C542';
          ctx.lineWidth = 2;
          for (var ai = 0; ai < 3; ai++) {
            var aa = G.time * 4 + (ai * Math.PI * 2) / 3;
            ctx.beginPath();
            ctx.arc(o.x, o.y - 7, 15, aa, aa + 0.9);
            ctx.stroke();
          }
          ctx.restore();
        }

        ctx.save();
        if (o.iframes > 0 && Math.floor(G.time * 24) % 2) ctx.globalAlpha = 0.5;
        if (wepBehind && eqWep) drawHeldWeapon(ctx, o, eqWep, pCls, wAng);

        // Flowing cape / scarf tail flutter while moving or dashing
        if (o.moving || o.dashT > 0) {
          var tailCol = pCls === 'knight' ? '#E84830' : pCls === 'mage' ? '#7FE3F0' : '#F29F3D';
          var tailDk = pCls === 'knight' ? '#962218' : pCls === 'mage' ? '#2D62B5' : '#B5621B';
          var back = o.face >= 0 ? -1 : 1;
          var flutter = Math.sin(G.time * 18) * 1.4;
          var tailX = Math.round(o.x + back * (o.dashT > 0 ? 7.5 : 5.5));
          var tailY = Math.round(o.y - 7.5 - hopP + flutter);
          ctx.fillStyle = tailDk;
          ctx.fillRect(tailX - 1, tailY, 3, 2);
          ctx.fillStyle = tailCol;
          ctx.fillRect(tailX + back * 2 - 1, tailY + (flutter > 0 ? 1 : -1), 2, 2);
        }

        // Subtle idle breathing bob/squash-stretch anchored at feet, or crisp walk bounce
        var scaleX = 1;
        var scaleY = 1;
        var drawY = o.y - hopP;
        if (!o.moving && hopP <= 0) {
          var breath = Math.sin(G.time * 3.4);
          scaleX = 1 - breath * 0.028;
          scaleY = 1 + breath * 0.036;
        } else if (o.moving) {
          drawY -= Math.abs(Math.sin(o.walkT * Math.PI * 0.5)) * 1.1;
        }
        ctx.save();
        ctx.translate(Math.round(o.x), Math.round(drawY + 1));
        ctx.scale(scaleX, scaleY);
        ctx.drawImage(spr, -8, -16);
        ctx.restore();

        if (!wepBehind && eqWep) drawHeldWeapon(ctx, o, eqWep, pCls, wAng);
        ctx.restore();
      } else if (item.kind === 'npc' || item.kind === 'wand' || item.kind === 'comp') {
        var fr = o.moving && Math.floor(o.walkT || 0) % 2;
        var sp2 = S.get(o.sprite, fr, o.face < 0, false);
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        ctx.beginPath();
        ctx.ellipse(o.x, o.y + 1, 5.5, 2.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.drawImage(sp2, Math.round(o.x - 8), Math.round(o.y - 15));
        // Quest markers (! gold = available, ? green = ready to turn in)
        if (item.kind === 'npc' && G.save) {
          var mReady = false;
          var mAvail = false;
          if (o.id === 'quest') {
            var cur = currentQuestDef();
            mReady = (cur && questDone(cur, G.save.quest)) || (G.save.bounty && questDone(G.save.bounty.def, G.save.bounty));
            mAvail = !cur && (nextMainQuest() || !G.save.bounty);
          } else if (o.zoneNpc) {
            var zqM = zoneQuestState(o.zoneNpc);
            if (zqM && zqM.active) {
              var zDefM = zoneQuestDef(o.zoneNpc, zqM.active.id);
              mReady = !!(zDefM && questDone(zDefM, zqM.active));
            } else if (nextZoneQuest(o.zoneNpc)) {
              mAvail = true;
            }
          }
          if (mReady || mAvail) {
            var qy = Math.round(o.y - 23 + Math.sin(G.time * 5) * 2);
            var mx = Math.round(o.x);
            ctx.fillStyle = '#2B2233';
            ctx.fillRect(mx - 4, qy - 4, 8, 9);
            ctx.fillStyle = mReady ? '#7CFF8A' : '#FFD23F';
            ctx.fillRect(mx - 3, qy - 3, 6, 7);
            ctx.fillStyle = '#2B2233';
            if (mReady) {
              // Crisp '?' pixel glyph
              ctx.fillRect(mx - 2, qy - 2, 4, 1);
              ctx.fillRect(mx + 1, qy - 1, 1, 1);
              ctx.fillRect(mx - 1, qy, 2, 1);
              ctx.fillRect(mx - 1, qy + 2, 2, 1);
            } else {
              // Crisp '!' pixel glyph
              ctx.fillRect(mx - 1, qy - 2, 2, 3);
              ctx.fillRect(mx - 1, qy + 2, 2, 1);
            }
          }
        }
      } else {
        var scale = o.scale || 1;
        var w = 16 * scale;
        var hop = o.hop || (o.ai === 'hopper' && o.hopT > 0 ? Math.sin((o.hopT / 0.35) * Math.PI) * 5 : 0);
        var mfr = Math.floor(G.time * 5 + (o.bob || 0)) % 2;
        var sp3 = S.get(o.sprite, mfr, o.face < 0, o.flash > 0);
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.beginPath();
        ctx.ellipse(o.x, o.y + 1, o.r, o.r * 0.42, 0, 0, Math.PI * 2);
        ctx.fill();
        if (o.elite) {
          ctx.save();
          ctx.strokeStyle = '#FFD23F';
          ctx.lineWidth = 1.6;
          ctx.globalAlpha = 0.7 + 0.3 * Math.sin(G.time * 8 + o.x);
          ctx.beginPath();
          ctx.ellipse(o.x, o.y + 1, o.r + 3, (o.r + 3) * 0.48, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
        var showHp = o.kind === 'mon' && o.hp < o.maxHp;
        if (o.kind === 'mon' && o.ai === 'hopper' && o.st === 'wind') {
          var sw = w * 1.18;
          var sh = w * 0.78;
          ctx.drawImage(sp3, Math.round(o.x - sw / 2), Math.round(o.y - sh + 1), sw, sh);
        } else {
          ctx.drawImage(sp3, Math.round(o.x - w / 2), Math.round(o.y - w + 1 - hop), w, w);
        }
        if (o.elite) {
          var crx = Math.round(o.x);
          var cry = Math.round(o.y - w - 3 - hop - (showHp ? 5 : 0));
          ctx.fillStyle = '#2B2233';
          ctx.fillRect(crx - 4, cry - 2, 8, 4);
          ctx.fillStyle = '#FFD23F';
          ctx.fillRect(crx - 3, cry - 1, 6, 2);
          ctx.fillRect(crx - 3, cry - 2, 1, 1);
          ctx.fillRect(crx, cry - 2, 1, 1);
          ctx.fillRect(crx + 2, cry - 2, 1, 1);
        }
        if (o.slow > 0) {
          ctx.strokeStyle = '#7FE3F0';
          ctx.lineWidth = 1;
          ctx.strokeRect(Math.round(o.x - o.r), Math.round(o.y - w + 1), o.r * 2, w);
        }
        if (o.stun > 0) {
          ctx.fillStyle = '#FFD23F';
          ctx.fillRect(Math.round(o.x - 3 + Math.cos(G.time * 10) * 4), Math.round(o.y - w - 2), 2, 2);
          ctx.fillRect(Math.round(o.x + 1 - Math.cos(G.time * 10) * 4), Math.round(o.y - w - 2), 2, 2);
        }
        if (o.kind === 'mon' && (o.ai === 'charger' || o.ai === 'chaser') && o.st === 'wind') {
          var wy = Math.round(o.y - w - 8 - (showHp ? 4 : 0) - (o.elite ? 5 : 0) + Math.sin(G.time * 24) * 1.5);
          ctx.fillStyle = '#2B2233';
          ctx.fillRect(Math.round(o.x - 3), wy - 1, 6, 9);
          ctx.fillStyle = '#E6482E';
          ctx.fillRect(Math.round(o.x - 2), wy, 4, 7);
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(Math.round(o.x - 1), wy + 1, 2, 3);
          ctx.fillRect(Math.round(o.x - 1), wy + 5, 2, 1);
        }
        if (showHp) {
          var bw = 16;
          var barY = Math.round(o.y - w - 3);
          ctx.fillStyle = '#2B2233';
          ctx.fillRect(Math.round(o.x - bw / 2 - 1), barY, bw + 2, 4);
          ctx.fillStyle = '#E6482E';
          ctx.fillRect(Math.round(o.x - bw / 2), barY + 1, Math.ceil((o.hp / o.maxHp) * bw), 2);
        }
      }
    });

    // projectiles
    G.projectiles.forEach(function (pr) {
      ctx.save();
      if (pr.team === 'p') {
        if (pr.kind === 'arrow') {
          ctx.translate(pr.x, pr.y);
          ctx.rotate(pr.ang);
          if (pr.glow) {
            ctx.fillStyle = pr.trailColor || '#B4EB42';
            ctx.globalAlpha = 0.35;
            ctx.fillRect(-16, -2, 14, 4);
            ctx.globalAlpha = 0.75;
            ctx.fillRect(-11, -1, 10, 2);
            ctx.globalAlpha = 1;
          }
          ctx.fillStyle = '#2B2233';
          ctx.fillRect(-5, -1.5, 10, 3);
          ctx.fillStyle = pr.glow ? '#F3FFC4' : '#FFF6E0';
          ctx.fillRect(-4, -0.5, 8, 1);
          ctx.fillStyle = pr.glow ? '#52E06B' : '#9BCB3C';
          ctx.fillRect(3, -1.5, 2, 3);
        } else {
          ctx.fillStyle = '#2B2233';
          ctx.beginPath();
          ctx.arc(pr.x, pr.y, pr.r + 1, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = pr.kind === 'light' ? '#FFF6A8' : '#7FE3F0';
          ctx.beginPath();
          ctx.arc(pr.x, pr.y, pr.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(pr.x - 1, pr.y - 1, 2, 2);
        }
      } else {
        ctx.fillStyle = '#2B2233';
        ctx.beginPath();
        ctx.arc(pr.x, pr.y, pr.r + 1.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = pr.color;
        ctx.beginPath();
        ctx.arc(pr.x, pr.y, pr.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(pr.x - 1, pr.y - 1, 2, 2);
      }
      ctx.restore();
    });

    // effects
    G.effects.forEach(function (ef) {
      var p = ef.t / ef.life;
      ctx.save();
      ctx.globalAlpha = 1 - p;
      if (ef.type === 'afterimage') {
        ctx.globalAlpha = (1 - p) * 0.55;
        var gspr = S.get(ef.sprite, ef.frame, ef.flip, true);
        ctx.drawImage(gspr, Math.round(ef.x - 8), Math.round(ef.y - 15));
      } else if (ef.type === 'slash') {
        ctx.strokeStyle = ef.color;
        ctx.lineWidth = (ef.heavy ? 6 : 4) * (1 - p);
        ctx.beginPath();
        ctx.arc(ef.x, ef.y, ef.r * (0.75 + p * 0.25), ef.ang - ef.arc / 2, ef.ang + ef.arc / 2);
        ctx.stroke();
      } else if (ef.type === 'ring') {
        ctx.strokeStyle = ef.color;
        ctx.lineWidth = 3 * (1 - p);
        ctx.beginPath();
        ctx.arc(ef.x, ef.y, ef.r * (0.4 + p * 0.65), 0, Math.PI * 2);
        ctx.stroke();
      } else if (ef.type === 'boom') {
        ctx.fillStyle = ef.color;
        ctx.beginPath();
        ctx.arc(ef.x, ef.y, ef.r * (0.5 + p * 0.5), 0, Math.PI * 2);
        ctx.fill();
      } else if (ef.type === 'pillar') {
        var pw = ef.r * (1 - p * 0.55);
        ctx.globalAlpha = (1 - p) * 0.72;
        ctx.fillStyle = ef.color;
        ctx.fillRect(ef.x - pw / 2, ef.y - 130, pw, 130);
        ctx.globalAlpha = (1 - p) * 0.9;
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(ef.x - pw * 0.22, ef.y - 130, pw * 0.44, 130);
      } else if (ef.type === 'iceBurst') {
        ctx.strokeStyle = '#E8FEFF';
        ctx.lineWidth = 2.4 * (1 - p);
        for (var ii = 0; ii < 8; ii++) {
          var ia = (ii / 8) * Math.PI * 2 + 0.2;
          var r0 = ef.r * (0.18 + p * 0.28);
          var r1 = ef.r * (0.55 + p * 0.45);
          ctx.beginPath();
          ctx.moveTo(ef.x + Math.cos(ia) * r0, ef.y + Math.sin(ia) * r0);
          ctx.lineTo(ef.x + Math.cos(ia) * r1, ef.y + Math.sin(ia) * r1);
          ctx.stroke();
        }
      } else if (ef.type === 'comet') {
        var cx0 = ef.sx + (ef.x - ef.sx) * p;
        var cy0 = ef.sy + (ef.y - ef.sy) * p;
        ctx.globalAlpha = 0.9;
        ctx.strokeStyle = ef.color;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(cx0 + 12, cy0 - 38);
        ctx.lineTo(cx0, cy0);
        ctx.stroke();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx0 + 7, cy0 - 22);
        ctx.lineTo(cx0, cy0);
        ctx.stroke();
        ctx.fillStyle = '#FFE066';
        ctx.beginPath();
        ctx.arc(cx0, cy0, 4.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (ef.type === 'runeBurst') {
        ctx.strokeStyle = ef.color;
        ctx.lineWidth = 2.2 * (1 - p);
        var rr = ef.r * (0.35 + p * 0.65);
        ctx.beginPath();
        ctx.arc(ef.x, ef.y, rr, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#DCEEFF';
        ctx.beginPath();
        for (var ri = 0; ri < 4; ri++) {
          var ra = p * 2.2 + (ri * Math.PI) / 2;
          ctx.moveTo(ef.x + Math.cos(ra) * (rr - 5), ef.y + Math.sin(ra) * (rr - 5));
          ctx.lineTo(ef.x + Math.cos(ra) * (rr + 4), ef.y + Math.sin(ra) * (rr + 4));
        }
        ctx.stroke();
      } else if (ef.type === 'mark') {
        ctx.globalAlpha = 0.65;
        ctx.strokeStyle = ef.color;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(ef.x, ef.y, ef.r * (1 - p * 0.5), 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(ef.x, ef.y, ef.r * 0.35, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    });

    // particles
    G.particles.forEach(function (pt) {
      ctx.globalAlpha = clamp(pt.life / pt.max, 0, 1);
      ctx.fillStyle = pt.color;
      ctx.fillRect(Math.round(pt.x), Math.round(pt.y), pt.size, pt.size);
    });
    ctx.globalAlpha = 1;
    ctx.restore();

    // ---------- screen-space crisp labels & bubbles ----------
    if (G.mode !== 'play') return;
    function toScreen(wx, wy) {
      return { x: (wx - cx) * view.zoom, y: (wy - cy) * view.zoom };
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    var fs = Math.round(11 * view.dpr);
    ctx.font = '700 ' + fs + 'px Kanit, sans-serif';

    function drawTag(wx, wy, text, bg, fg) {
      var pt = toScreen(wx, wy);
      if (pt.x < -80 || pt.x > view.w + 80 || pt.y < -40 || pt.y > view.h + 40) return;
      var tw = ctx.measureText(text).width + 10 * view.dpr;
      var th = fs + 5 * view.dpr;
      ctx.fillStyle = bg;
      ctx.fillRect(pt.x - tw / 2, pt.y - th, tw, th);
      ctx.strokeStyle = '#2B2233';
      ctx.lineWidth = Math.max(1.5, view.dpr);
      ctx.strokeRect(pt.x - tw / 2, pt.y - th, tw, th);
      ctx.fillStyle = fg;
      ctx.fillText(text, pt.x, pt.y - 2 * view.dpr);
    }

    G.npcs.forEach(function (n) {
      drawTag(n.x, n.y - 18, n.name, '#FFF6E0', '#2B2233');
    });
    G.companions.forEach(function (c) {
      drawTag(c.x, c.y - 17, c.def.name, '#E8F7E0', '#2B2233');
    });
    G.wanderers.forEach(function (w) {
      drawTag(w.x, w.y - 17, w.name + ' ' + w.title, 'rgba(43,34,51,0.72)', '#FFF6E0');
      if (w.bubble) drawTag(w.x, w.y - 27, w.bubble.text, '#FFFFFF', '#2B2233');
    });
    (G.map.pads || []).forEach(function (pad) {
      drawTag(pad.x, pad.y - 14, pad.kind === 'return' ? 'กลับซันเฮเวน' : 'ประตูมิติ', '#7FE3F0', '#2B2233');
    });
    (G.shrines || []).forEach(function (sh) {
      var stxt = sh.cd > 0 ? sh.name + ' (' + Math.ceil(sh.cd) + 's)' : sh.name;
      var sbg = sh.cd > 0 ? 'rgba(28,34,48,0.85)' : sh.kind === 'spring' ? '#7CFF8A' : sh.kind === 'obelisk' ? '#7FE3F0' : '#FF9A3D';
      var sfg = sh.cd > 0 ? '#9AA0A6' : '#141926';
      drawTag(sh.x, sh.y - 32, stxt, sbg, sfg);
    });
    if (G.save) {
      var lfs = Math.round(9 * view.dpr);
      ctx.font = '700 ' + lfs + 'px "Pixelify Sans", Kanit, sans-serif';
      G.enemies.forEach(function (e) {
        if (e.dead || e.hidden) return;
        var elv = e.level || 1;
        var diff = elv - G.save.level;
        var lfg = diff >= 6 ? '#FF5A5A' : diff >= 3 ? '#FFD23F' : '#FFF6E0';
        var txt = 'Lv.' + elv + (diff >= 6 ? ' ☠' : '');
        var ew = 16 * (e.scale || 1);
        var showHp = e.kind === 'mon' && e.hp < e.maxHp;
        var warn = e.kind === 'mon' && (e.ai === 'charger' || e.ai === 'chaser') && e.st === 'wind';
        var ehop = e.hop || (e.ai === 'hopper' && e.hopT > 0 ? Math.sin((e.hopT / 0.35) * Math.PI) * 5 : 0);
        var wy = e.y - ew - 4 - (showHp ? 5 : 0) - (e.elite ? 6 : 0) - (warn ? 11 : 0) - ehop;
        var pt = toScreen(e.x, wy);
        if (pt.x < -60 || pt.x > view.w + 60 || pt.y < -30 || pt.y > view.h + 30) return;
        var tw = ctx.measureText(txt).width + 6 * view.dpr;
        var th = lfs + 3 * view.dpr;
        ctx.fillStyle = 'rgba(43,34,51,0.78)';
        ctx.fillRect(pt.x - tw / 2, pt.y - th, tw, th);
        ctx.strokeStyle = diff >= 6 ? '#FF5A5A' : '#2B2233';
        ctx.lineWidth = Math.max(1, view.dpr * 0.8);
        ctx.strokeRect(pt.x - tw / 2, pt.y - th, tw, th);
        ctx.fillStyle = lfg;
        ctx.fillText(txt, pt.x, pt.y - 1.5 * view.dpr);
      });
    }

    // floating damage / loot numbers
    G.floaters.forEach(function (fl) {
      var pt = toScreen(fl.x, fl.y);
      ctx.save();
      ctx.globalAlpha = clamp(1 - fl.t / 0.75, 0, 1);
      var fsz = Math.round((fl.big ? 17 : 13) * view.dpr);
      ctx.font = '700 ' + fsz + 'px "Pixelify Sans", Kanit, sans-serif';
      ctx.strokeStyle = '#2B2233';
      ctx.lineWidth = 3 * view.dpr;
      ctx.strokeText(fl.text, pt.x, pt.y);
      ctx.fillStyle = fl.color;
      ctx.fillText(fl.text, pt.x, pt.y);
      ctx.restore();
    });

    // off-screen waypoint indicators (Boss Altar & Return Portal)
    if (G.zoneId !== 'town') {
      var marginL = 32 * view.dpr;
      var marginR = 32 * view.dpr;
      var marginT = 84 * view.dpr;
      var marginB = (G.touch ? 116 : 86) * view.dpr;
      var midX = view.w / 2;
      var midY = view.h / 2;
      var halfW = Math.max(40, (view.w - marginL - marginR) / 2);
      var halfH = Math.max(40, (view.h - marginT - marginB) / 2);
      var boxCx = marginL + halfW;
      var boxCy = marginT + halfH;

      var drawWaypoint = function (wx, wy, label, bg, fg) {
        var pt = toScreen(wx, wy);
        if (pt.x >= 20 * view.dpr && pt.x <= view.w - 20 * view.dpr && pt.y >= 20 * view.dpr && pt.y <= view.h - 20 * view.dpr) {
          return;
        }
        var dx = pt.x - midX;
        var dy = pt.y - midY;
        var ang = Math.atan2(dy, dx);
        var sx = Math.abs(dx) > 0.001 ? halfW / Math.abs(dx) : 9999;
        var sy = Math.abs(dy) > 0.001 ? halfH / Math.abs(dy) : 9999;
        var t = Math.min(sx, sy);
        var ix = boxCx + dx * t;
        var iy = boxCy + dy * t;
        var r = 13 * view.dpr;

        ctx.save();
        // directional triangle
        ctx.translate(ix, iy);
        ctx.save();
        ctx.rotate(ang);
        ctx.fillStyle = '#2B2233';
        ctx.beginPath();
        ctx.moveTo(r + 7 * view.dpr, 0);
        ctx.lineTo(r - 2 * view.dpr, -6 * view.dpr);
        ctx.lineTo(r - 2 * view.dpr, 6 * view.dpr);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.moveTo(r + 4 * view.dpr, 0);
        ctx.lineTo(r - 1 * view.dpr, -3.5 * view.dpr);
        ctx.lineTo(r - 1 * view.dpr, 3.5 * view.dpr);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        // crisp pill badge
        ctx.font = '700 ' + Math.round(9 * view.dpr) + 'px "Pixelify Sans", Kanit, sans-serif';
        var tw = ctx.measureText(label).width + 8 * view.dpr;
        var th = 14 * view.dpr;
        ctx.fillStyle = bg;
        ctx.fillRect(-tw / 2, -th / 2, tw, th);
        ctx.strokeStyle = '#2B2233';
        ctx.lineWidth = Math.max(1.5, view.dpr);
        ctx.strokeRect(-tw / 2, -th / 2, tw, th);
        ctx.fillStyle = fg;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, 0, 0.5 * view.dpr);
        ctx.restore();
      };

      if (G.map.altar) {
        drawWaypoint(G.map.altar.x, G.map.altar.y, 'BOSS', '#E6482E', '#FFFFFF');
      }
      var retPad = (G.map.pads || []).filter(function (pd) { return pd.kind === 'return'; })[0];
      if (retPad) {
        drawWaypoint(retPad.x, retPad.y, 'TOWN', '#7FE3F0', '#2B2233');
      }

      // Compact Canvas Minimap (bottom-left; above joystick on touch)
      if (G.map && G.player) {
        if (!G.map._miniCanvas) {
          var mc = document.createElement('canvas');
          mc.width = G.map.w;
          mc.height = G.map.h;
          var mx = mc.getContext('2d');
          var isSpire = G.zoneId === 'spire';
          var isRuins = G.zoneId === 'ruins';
          for (var my = 0; my < G.map.h; my++) {
            for (var mx0 = 0; mx0 < G.map.w; mx0++) {
              var mt = G.map.tiles[my * G.map.w + mx0];
              mx.fillStyle =
                mt === 4 ? '#151926'
                : mt === 2 ? (isSpire ? '#FF6B2C' : '#3B82C4')
                : mt === 6 ? '#6E4B4B'
                : mt === 1 || mt === 3 ? (isSpire ? '#7A5442' : isRuins ? '#8C92AB' : '#B89B67')
                : (isSpire ? '#3D2824' : isRuins ? '#3D6351' : '#3F7A38');
              mx.fillRect(mx0, my, 1, 1);
            }
          }
          G.map._miniCanvas = mc;
        }
        var narrow = window.innerWidth < 560;
        var mw = (narrow ? 72 : 96) * view.dpr;
        var mh = (narrow ? 54 : 72) * view.dpr;
        var mmx = (narrow ? 10 : 12) * view.dpr;
        var mmy = G.touch
          ? view.h - (narrow ? 148 : 192) * view.dpr - mh
          : view.h - 14 * view.dpr - mh;
        if (mmy > 110 * view.dpr) {
          ctx.save();
          ctx.fillStyle = 'rgba(10,14,24,0.84)';
          ctx.fillRect(mmx - 2 * view.dpr, mmy - 2 * view.dpr, mw + 4 * view.dpr, mh + 4 * view.dpr);
          ctx.imageSmoothingEnabled = false;
          ctx.globalAlpha = 0.92;
          ctx.drawImage(G.map._miniCanvas, mmx, mmy, mw, mh);
          ctx.globalAlpha = 1;
          var sxm = mw / (G.map.w * T);
          var sym = mh / (G.map.h * T);
          var dot = Math.max(2, 2.4 * view.dpr);
          // Chest icons (yellow)
          (G.props || []).forEach(function (pr) {
            if (pr.opened || pr.kind !== 'chest') return;
            ctx.fillStyle = '#FFD23F';
            ctx.fillRect(mmx + pr.x * sxm - dot / 2, mmy + pr.y * sym - dot / 2, dot, dot);
          });
          // Shrine icons (cyan/gold)
          (G.shrines || []).forEach(function (sh) {
            ctx.fillStyle = sh.kind === 'brazier' ? '#FF9A3D' : '#6CE5F5';
            ctx.beginPath();
            ctx.arc(mmx + sh.x * sxm, mmy + sh.y * sym, dot * 0.7, 0, Math.PI * 2);
            ctx.fill();
          });
          // Zone Quest NPC dot (cyan ring + gold core)
          (G.npcs || []).forEach(function (npc) {
            ctx.fillStyle = '#70D7F4';
            ctx.beginPath();
            ctx.arc(mmx + npc.x * sxm, mmy + npc.y * sym, dot * 0.85, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#FFD23F';
            ctx.fillRect(mmx + npc.x * sxm - dot * 0.35, mmy + npc.y * sym - dot * 0.35, dot * 0.7, dot * 0.7);
          });
          // Boss altar icon (red)
          if (G.map.altar) {
            ctx.fillStyle = '#FF4A4A';
            ctx.beginPath();
            ctx.arc(mmx + G.map.altar.x * sxm, mmy + G.map.altar.y * sym, dot * 0.85, 0, Math.PI * 2);
            ctx.fill();
          }
          // Player dot (white with gold ring)
          ctx.fillStyle = '#FFD23F';
          ctx.beginPath();
          ctx.arc(mmx + G.player.x * sxm, mmy + G.player.y * sym, dot * 0.9, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(mmx + G.player.x * sxm, mmy + G.player.y * sym, dot * 0.5, 0, Math.PI * 2);
          ctx.fill();
          // Gold obsidian frame
          ctx.strokeStyle = '#C9A24B';
          ctx.lineWidth = Math.max(1.5, 1.5 * view.dpr);
          ctx.strokeRect(mmx - 1 * view.dpr, mmy - 1 * view.dpr, mw + 2 * view.dpr, mh + 2 * view.dpr);
          ctx.restore();
        }
      }
    }
  }

  // ---------- main loop ----------
  var lastT = performance.now();
  function loop(now) {
    requestAnimationFrame(loop);
    var dt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;
    try {
      step(dt);
      render();
    } catch (err) {
      console.error(err);
    }
  }
  requestAnimationFrame(loop);

  // ---------- SDK hooks ----------
  Object.assign(H, {
    toast: toast, chat: chat, onDeath: onDeath, onBossDefeated: onBossDefeated, questProgress: questProgress, zoneQuestProgress: zoneQuestProgress,
  });

  if (SDK) {
    SDK.onInit(function (init) {
      G.initPayload = init || {};
      if (init && init.muted) {
        G.muted = true;
        A.setMuted(true);
      }
      if (init && init.inputMode === 'touch') setTouch(true);
      if (G.mode === 'title') showTitle();
    });
    SDK.onPause(function () {
      G.portalPaused = true;
      H.persist();
      if (A.setPaused) A.setPaused(true);
    });
    SDK.onResume(function () {
      G.portalPaused = false;
      lastT = performance.now();
      if (!document.hidden && A.setPaused) A.setPaused(false);
    });
    SDK.onMuteChange(function (m) {
      G.muted = !!m;
      A.setMuted(G.muted);
    });
    SDK.onRestart(function () {
      // Safe restart for RPG: return to town with full HP/MP without wiping save!
      if (G.mode === 'play' && G.save) {
        closeModal();
        G.dead = false;
        el.death.classList.add('is-hidden');
        enterZone('town', false);
        toast('กลับสู่ซันเฮเวนพร้อมพลังเต็มเปี่ยม', '', 'quest');
      } else showTitle();
    });
    SDK.ready({ capabilities: ['score', 'save-state', 'achievements', 'pause', 'mute'] });
  }
  if ('ontouchstart' in window || navigator.maxTouchPoints > 0) setTouch(true);
  showTitle();
})();
