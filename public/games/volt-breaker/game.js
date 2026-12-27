/**
 * VOLT BREAKER DX — Flagship KADE Arcade Cartridge
 * High-craft 60fps HTML5 Canvas Action-Roguelite Brick & Boss Breaker
 * Integrated 100% with KadeSDK v1.0
 */
(function runVoltBreaker(global) {
  'use strict';

  var SDK = global.KadeSDK;
  var Audio = global.VoltAudio;
  var Stages = global.VoltStages;

  // Logical playfield dimensions (consistent physics across Desktop, iPad, Mobile)
  var WORLD_W = 900;
  var WORLD_H = 620;
  var BALL_RADIUS = 9;
  var BASE_PADDLE_W = 136;
  var PADDLE_H = 20;
  var PADDLE_Y = WORLD_H - 46;
  var BASE_BALL_SPEED = 470;

  // DOM references
  var canvas = document.getElementById('game-canvas');
  var ctx = canvas.getContext('2d');
  var arenaWrap = document.getElementById('arena-wrap');

  var hudStage = document.getElementById('hud-stage');
  var hudScore = document.getElementById('hud-score');
  var hudCombo = document.getElementById('hud-combo');
  var hudComboWrap = document.getElementById('hud-combo-wrap');
  var hudLives = document.getElementById('hud-lives');
  var hudPerks = document.getElementById('hud-perks');
  var hudSeed = document.getElementById('hud-seed');

  var overlayMenu = document.getElementById('overlay-menu');
  var overlayDraft = document.getElementById('overlay-draft');
  var overlayEnd = document.getElementById('overlay-end');

  var menuBest = document.getElementById('menu-best');
  var menuBestStage = document.getElementById('menu-best-stage');
  var menuSeed = document.getElementById('menu-seed');
  var btnContinue = document.getElementById('btn-continue');
  var continueStageLabel = document.getElementById('continue-stage-label');
  var btnStart = document.getElementById('btn-start');
  var btnDailySeed = document.getElementById('btn-daily-seed');

  var draftTitle = document.getElementById('draft-title');
  var draftSub = document.getElementById('draft-sub');
  var draftCardsEl = document.getElementById('draft-cards');

  var endKicker = document.getElementById('end-kicker');
  var endTitle = document.getElementById('end-title');
  var endSub = document.getElementById('end-sub');
  var endScore = document.getElementById('end-score');
  var endStage = document.getElementById('end-stage');
  var endCombo = document.getElementById('end-combo');
  var endParries = document.getElementById('end-parries');
  var btnEndless = document.getElementById('btn-endless');
  var btnReplay = document.getElementById('btn-replay');
  var btnBackMenu = document.getElementById('btn-back-menu');

  var trackpad = document.getElementById('touch-trackpad');
  var trackpadThumb = document.getElementById('trackpad-thumb');
  var btnSnap = document.getElementById('btn-snap');
  var snapChargeLabel = document.getElementById('snap-charge-label');

  // Viewport transform cache
  var view = {
    dpr: 1,
    cw: WORLD_W,
    ch: WORLD_H,
    scale: 1,
    offsetX: 0,
    offsetY: 0,
  };

  // Game state
  var state = {
    mode: 'menu', // 'menu' | 'playing' | 'draft' | 'ended'
    paused: false,
    seed: Stages.generateRandomSeed(),
    highScore: 0,
    bestStage: 0,
    savedCheckpoint: null,
    unlockedAchievements: {},

    stageNum: 1,
    stageName: 'CIRCUIT ENTRY',
    score: 0,
    lives: 3,
    maxLives: 5,
    combo: 0,
    maxCombo: 0,
    parries: 0,
    stageLostLife: false,
    safetyBarrier: false,
    perks: {}, // { wide_chassis: count, overcharge: count, ... }

    paddle: {
      x: WORLD_W / 2,
      targetX: WORLD_W / 2,
      w: BASE_PADDLE_W,
      snapTimer: 0,
      snapCooldown: 0,
      recoil: 0,
      holdingSnap: false,
    },

    balls: [],
    bricks: [],
    boss: null,
    bossProjectiles: [],
    lasers: [],
    particles: [],
    popups: [],
    shockwaves: [],

    hitStop: 0,
    shakeTime: 0,
    shakeMag: 0,
    bannerText: '',
    bannerTimer: 0,
    lastScorePush: 0,
  };

  var keys = { left: false, right: false };
  var currentDraftChoices = [];

  // Brick palette matching Retro Modern Arcade theme
  var BRICK_STYLES = {
    C: { fill: '#2864E6', edge: '#5A8DFF', hp: 1, points: 100 },
    E: { fill: '#18A86B', edge: '#5AE0A4', hp: 1, points: 110 },
    M: { fill: '#F2B705', edge: '#FFE066', hp: 1, points: 130 },
    A: { fill: '#8C95A6', edge: '#D2D8E3', hp: 2, points: 220 },
    H: { fill: '#575E6E', edge: '#B0B8C9', hp: 3, points: 360 },
    T: { fill: '#E6482E', edge: '#FF9E8A', hp: 1, points: 180, explosive: true },
    P: { fill: '#F6F2E9', edge: '#6EE7B7', hp: 1, points: 200, prism: true },
  };

  function resizeCanvas() {
    var rect = arenaWrap.getBoundingClientRect();
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var cw = Math.max(320, Math.floor(rect.width));
    var ch = Math.max(220, Math.floor(rect.height));

    canvas.width = Math.floor(cw * dpr);
    canvas.height = Math.floor(ch * dpr);

    var scale = Math.min(cw / WORLD_W, ch / WORLD_H);
    view.dpr = dpr;
    view.cw = cw;
    view.ch = ch;
    view.scale = scale;
    view.offsetX = (cw - WORLD_W * scale) / 2;
    view.offsetY = (ch - WORLD_H * scale) / 2;
  }

  function unlockAchievement(id) {
    if (state.unlockedAchievements[id]) return;
    state.unlockedAchievements[id] = true;
    SDK.unlockAchievement(id);
  }

  function addPopup(x, y, text, color) {
    state.popups.push({
      x: x,
      y: y,
      vy: -55,
      text: text,
      color: color || '#FFFDF9',
      life: 0.78,
      maxLife: 0.78,
    });
  }

  function spawnParticles(x, y, color, count, speed) {
    for (var i = 0; i < count; i++) {
      var ang = Math.random() * Math.PI * 2;
      var spd = (speed || 190) * (0.35 + Math.random() * 0.85);
      state.particles.push({
        x: x,
        y: y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: 3 + Math.random() * 4.5,
        color: color,
        life: 0.35 + Math.random() * 0.35,
        maxLife: 0.7,
      });
    }
  }

  function addShockwave(x, y, maxR, color) {
    state.shockwaves.push({
      x: x,
      y: y,
      r: 8,
      maxR: maxR || 90,
      color: color || '#F2B705',
      life: 0.32,
      maxLife: 0.32,
    });
  }

  function triggerShake(mag, duration) {
    state.shakeMag = Math.max(state.shakeMag, mag);
    state.shakeTime = Math.max(state.shakeTime, duration);
  }

  function getPaddleWidth() {
    var bonus = state.perks.wide_chassis || 0;
    return Math.min(250, Math.round(BASE_PADDLE_W * Math.pow(1.22, bonus)));
  }

  function getScoreMultiplier() {
    var perkMult = Math.pow(1.35, state.perks.overcharge || 0);
    var comboMult = 1 + Math.min(state.combo, 25) * 0.08;
    return perkMult * comboMult;
  }

  function addScore(basePoints, x, y, label) {
    var gained = Math.round(basePoints * getScoreMultiplier());
    state.score += gained;
    if (state.score > state.highScore) {
      state.highScore = state.score;
    }
    if (state.score >= 15000) {
      unlockAchievement('score_15000');
    }
    if (x !== undefined && y !== undefined) {
      addPopup(x, y, label || '+' + gained, state.combo >= 8 ? '#F2B705' : '#FFFDF9');
    }
    var now = performance.now();
    if (now - state.lastScorePush > 300) {
      state.lastScorePush = now;
      SDK.submitScore({ score: state.score, stage: state.stageNum, isFinal: false });
    } else if (!state.scoreSyncTimer) {
      state.scoreSyncTimer = setTimeout(function () {
        state.scoreSyncTimer = null;
        state.lastScorePush = performance.now();
        SDK.submitScore({ score: state.score, stage: state.stageNum, isFinal: false });
      }, 320);
    }
  }

  function createBall(x, y, vx, vy, stuck) {
    return {
      x: x,
      y: y,
      vx: vx,
      vy: vy,
      r: BALL_RADIUS,
      stuck: Boolean(stuck),
      stuckOffset: 0,
      overdrive: 0,
      trail: [],
    };
  }

  function setupStage(stageNum) {
    var stageData = Stages.buildStageData(stageNum, state.seed);
    state.stageNum = stageNum;
    state.stageName = stageData.name;
    state.stageLostLife = false;
    state.safetyBarrier = Boolean(state.perks.extra_shield);
    state.bricks = [];
    state.boss = null;
    state.bossProjectiles = [];
    state.lasers = [];
    state.particles = [];
    state.popups = [];
    state.shockwaves = [];

    var cols = 12;
    var marginX = 52;
    var topY = 74;
    var gap = 8;
    var brickW = (WORLD_W - marginX * 2 - gap * (cols - 1)) / cols;
    var brickH = 28;

    for (var r = 0; r < stageData.rows.length; r++) {
      var rowStr = stageData.rows[r];
      for (var c = 0; c < cols; c++) {
        var ch = rowStr[c];
        if (!ch || ch === '.' || !BRICK_STYLES[ch]) continue;
        var style = BRICK_STYLES[ch];
        var scaleHp = stageNum > 5 && (ch === 'A' || ch === 'H') ? Math.floor((stageNum - 5) / 2) : 0;
        state.bricks.push({
          row: r,
          col: c,
          x: marginX + c * (brickW + gap),
          y: topY + r * (brickH + gap),
          w: brickW,
          h: brickH,
          type: ch,
          hp: style.hp + scaleHp,
          maxHp: style.hp + scaleHp,
          hitFlash: 0,
        });
      }
    }

    if (stageData.hasBoss) {
      var bossMaxHp = 18 + Math.max(0, stageNum - 5) * 6;
      state.boss = {
        x: WORLD_W / 2,
        y: 112,
        w: 168,
        h: 64,
        vx: 145 + Math.min(90, (stageNum - 5) * 14),
        hp: bossMaxHp,
        maxHp: bossMaxHp,
        fireTimer: 2.1,
        hitFlash: 0,
        phaseAngle: 0,
      };
    }

    state.paddle.w = getPaddleWidth();
    state.paddle.x = WORLD_W / 2;
    state.paddle.targetX = WORLD_W / 2;
    state.paddle.snapTimer = 0;
    state.paddle.snapCooldown = 0;

    state.balls = [createBall(state.paddle.x, PADDLE_Y - BALL_RADIUS - 2, 0, 0, true)];
    if (state.perks.twin_split) {
      var b2 = createBall(state.paddle.x + 24, PADDLE_Y - BALL_RADIUS - 2, 0, 0, true);
      b2.stuckOffset = 24;
      state.balls.push(b2);
    }

    state.bannerText = 'STAGE ' + String(stageNum).padStart(2, '0') + ' · ' + stageData.name;
    state.bannerTimer = 2.0;

    if (stageNum > state.bestStage) {
      state.bestStage = stageNum;
    }

    updateHud();
    saveCheckpoint();
  }

  function saveCheckpoint() {
    var payload = {
      seed: state.seed,
      stageNum: state.stageNum,
      score: state.score,
      lives: state.lives,
      perks: state.perks,
      maxCombo: state.maxCombo,
      parries: state.parries,
    };
    state.savedCheckpoint = payload;
    SDK.saveState(payload);
  }

  function clearCheckpoint() {
    state.savedCheckpoint = null;
    SDK.saveState(null);
  }

  function launchStuckBalls() {
    var launched = false;
    var speed = BASE_BALL_SPEED + Math.min(130, (state.stageNum - 1) * 18);
    for (var i = 0; i < state.balls.length; i++) {
      var b = state.balls[i];
      if (!b.stuck) continue;
      b.stuck = false;
      var angle = -Math.PI / 2 + (b.stuckOffset / 100) * 0.65 + (Math.random() - 0.5) * 0.16;
      b.vx = Math.cos(angle) * speed;
      b.vy = Math.sin(angle) * speed;
      launched = true;
    }
    if (launched) {
      Audio.paddleHit();
    }
    return launched;
  }

  function triggerSnapAction() {
    Audio.unlock();
    if (state.mode !== 'playing' || state.paused) return;

    // If any ball is docked on the paddle, release it cleanly
    if (launchStuckBalls()) {
      return;
    }

    if (state.paddle.snapCooldown > 0) return;

    var cd = state.perks.overcharge ? 0.32 : 0.48;
    state.paddle.snapTimer = 0.16;
    state.paddle.snapCooldown = cd;
    state.paddle.recoil = 1;

    // Laser Chassis fires twin pulse bolts
    if (state.perks.laser_chassis) {
      var lxOffset = state.paddle.w * 0.36;
      state.lasers.push({ x: state.paddle.x - lxOffset, y: PADDLE_Y - 12, vy: -760 });
      state.lasers.push({ x: state.paddle.x + lxOffset, y: PADDLE_Y - 12, vy: -760 });
      Audio.laser();
    }

    // Check immediate Snap-Parry window for nearby incoming balls or boss projectiles
    var parriedSomething = false;
    for (var i = 0; i < state.balls.length; i++) {
      var b = state.balls[i];
      var dx = Math.abs(b.x - state.paddle.x);
      var dy = PADDLE_Y - b.y;
      if (dx <= state.paddle.w * 0.62 && dy >= -16 && dy <= 54) {
        activateOverdriveParry(b);
        parriedSomething = true;
      }
    }

    // Parry boss disruption orbs back for bonus damage!
    for (var j = state.bossProjectiles.length - 1; j >= 0; j--) {
      var p = state.bossProjectiles[j];
      var pdx = Math.abs(p.x - state.paddle.x);
      var pdy = PADDLE_Y - p.y;
      if (!p.reflected && pdx <= state.paddle.w * 0.65 && pdy >= -20 && pdy <= 56) {
        p.reflected = true;
        p.vy = -560;
        p.vx = (p.x - state.paddle.x) * 2.2;
        parriedSomething = true;
        addPopup(p.x, p.y - 14, 'REFLECT!', '#6EE7B7');
      }
    }

    if (!parriedSomething) {
      Audio.wallHit();
    }
  }

  function activateOverdriveParry(ball) {
    var speed = Math.min(720, (BASE_BALL_SPEED + (state.stageNum - 1) * 18) * 1.28);
    var rel = (ball.x - state.paddle.x) / (state.paddle.w / 2);
    rel = Math.max(-0.85, Math.min(0.85, rel));
    var angle = -Math.PI / 2 + rel * 0.92;
    ball.vx = Math.cos(angle) * speed;
    ball.vy = Math.sin(angle) * speed;
    ball.y = Math.min(ball.y, PADDLE_Y - ball.r - 4);
    ball.overdrive = 3.6;

    state.parries += 1;
    state.hitStop = 0.045;
    triggerShake(7, 0.16);
    Audio.snapParry();
    spawnParticles(ball.x, ball.y, '#F2B705', 16, 260);
    addShockwave(ball.x, ball.y, 76, '#E6482E');
    addPopup(ball.x, ball.y - 20, 'OVERDRIVE!', '#F2B705');

    if (state.parries >= 5) {
      unlockAchievement('overdrive_master');
    }

    if (state.perks.twin_split && state.balls.length < 4) {
      var extra = createBall(ball.x, ball.y, -ball.vx * 0.9, ball.vy, false);
      extra.overdrive = 2.0;
      state.balls.push(extra);
    }
  }

  function damageBrick(brick, dmg, fromOverdrive) {
    if (brick.hp <= 0) return;
    brick.hp -= dmg;
    brick.hitFlash = 0.12;
    var style = BRICK_STYLES[brick.type];
    var cx = brick.x + brick.w / 2;
    var cy = brick.y + brick.h / 2;

    if (brick.hp <= 0) {
      state.combo += 1;
      if (state.combo > state.maxCombo) state.maxCombo = state.combo;
      if (state.combo >= 15) unlockAchievement('combo_15');

      addScore(style.points, cx, cy);
      spawnParticles(cx, cy, style.fill, 11, 210);
      Audio.brickBreak(state.combo);

      if (style.explosive) {
        Audio.explosion();
        triggerShake(9, 0.2);
        addShockwave(cx, cy, 130, '#E6482E');
        addPopup(cx, cy - 10, 'BOOM!', '#E6482E');
        // Splash damage to nearby bricks
        for (var i = 0; i < state.bricks.length; i++) {
          var other = state.bricks[i];
          if (other === brick || other.hp <= 0) continue;
          var dist = Math.hypot(other.x + other.w / 2 - cx, other.y + other.h / 2 - cy);
          if (dist < 125) {
            damageBrick(other, 2, false);
          }
        }
      }

      if (style.prism && state.balls.length < 5) {
        var speed = BASE_BALL_SPEED + Math.min(120, (state.stageNum - 1) * 16);
        var ang = -Math.PI / 2 + (Math.random() - 0.5) * 1.2;
        state.balls.push(createBall(cx, cy, Math.cos(ang) * speed, Math.sin(ang) * speed, false));
        addPopup(cx, cy - 14, 'SPLIT!', '#6EE7B7');
      }

      if (fromOverdrive && state.perks.shockwave) {
        addShockwave(cx, cy, 96, '#F2B705');
        for (var k = 0; k < state.bricks.length; k++) {
          var nb = state.bricks[k];
          if (nb === brick || nb.hp <= 0) continue;
          var d = Math.hypot(nb.x + nb.w / 2 - cx, nb.y + nb.h / 2 - cy);
          if (d < 92) {
            damageBrick(nb, 1, false);
          }
        }
      }
    } else {
      Audio.armorClank();
      spawnParticles(cx, cy, '#D2D8E3', 5, 130);
    }
  }

  function damageBoss(dmg, hitX, hitY) {
    var boss = state.boss;
    if (!boss || boss.hp <= 0) return;
    boss.hp -= dmg;
    boss.hitFlash = 0.14;
    state.combo += 1;
    if (state.combo > state.maxCombo) state.maxCombo = state.combo;
    addScore(180 * dmg, hitX, hitY, '-' + dmg + ' CORE');
    spawnParticles(hitX, hitY, '#F2B705', 10, 220);
    triggerShake(5, 0.12);

    if (boss.hp <= 0) {
      Audio.explosion();
      Audio.stageClear();
      triggerShake(14, 0.35);
      addShockwave(boss.x, boss.y, 220, '#E6482E');
      spawnParticles(boss.x, boss.y, '#F2B705', 36, 320);
      spawnParticles(boss.x, boss.y, '#E6482E', 28, 280);
      addScore(2500, boss.x, boss.y, 'CORE DESTROYED +2500');
      unlockAchievement('boss_slayer');
      state.boss = null;
      state.bossProjectiles = [];
    } else {
      Audio.armorClank();
    }
  }

  function checkStageCleared() {
    var aliveBricks = 0;
    for (var i = 0; i < state.bricks.length; i++) {
      if (state.bricks[i].hp > 0) aliveBricks++;
    }
    if (aliveBricks > 0 || state.boss) return;

    // Stage cleared!
    Audio.stageClear();
    if (state.stageNum === 1) unlockAchievement('first_clear');
    if (!state.stageLostLife) unlockAchievement('no_miss_stage');

    addScore(500 * state.stageNum);
    SDK.submitScore({ score: state.score, stage: state.stageNum, isFinal: false });

    if (state.stageNum === 5) {
      // Campaign Victory — offer Endless Overdrive continuation!
      showEndScreen(true);
      return;
    }

    openUpgradeDraft();
  }

  function openUpgradeDraft() {
    state.mode = 'draft';
    currentDraftChoices = Stages.pickDraftCards(state.seed, state.stageNum, state.perks);
    draftTitle.textContent = 'เคลียร์ด่าน ' + String(state.stageNum).padStart(2, '0') + ' สำเร็จ! เลือกการ์ดอัปเกรด';
    draftSub.textContent = 'Seed ' + state.seed + ' · เลือก 1 ใบเพื่อลุยด่าน ' + String(state.stageNum + 1).padStart(2, '0');
    draftCardsEl.innerHTML = '';

    currentDraftChoices.forEach(function (card, idx) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'vb-draft-card';
      btn.innerHTML =
        '<span class="vb-draft-badge">' + card.tag + '</span>' +
        '<h3>' + card.title + '</h3>' +
        '<p>' + card.desc + '</p>' +
        '<span class="vb-draft-key">กด [' + (idx + 1) + '] หรือแตะเพื่อเลือก</span>';
      btn.addEventListener('click', function () {
        applyUpgradeChoice(card);
      });
      draftCardsEl.appendChild(btn);
    });

    overlayDraft.hidden = false;
  }

  function applyUpgradeChoice(card) {
    Audio.upgradePick();
    state.perks[card.id] = (state.perks[card.id] || 0) + 1;
    if (card.id === 'extra_shield') {
      state.lives = Math.min(state.maxLives, state.lives + 1);
    }
    overlayDraft.hidden = true;
    state.mode = 'playing';
    setupStage(state.stageNum + 1);
  }

  function showEndScreen(isVictory) {
    state.mode = 'ended';
    if (!isVictory) {
      clearCheckpoint();
    }
    SDK.submitScore({ score: state.score, stage: state.stageNum, isFinal: true });

    endKicker.textContent = isVictory ? 'CAMPAIGN VICTORY · STAGE 05 CLEAR' : 'SYSTEM SHUTDOWN';
    endKicker.className = isVictory ? 'vb-kicker vb-kicker--emerald' : 'vb-kicker';
    endTitle.textContent = isVictory ? 'OVERLORD DEFEATED!' : 'GAME OVER';
    endSub.textContent = isVictory
      ? 'คุณปราบบอส Overlord Core ได้สำเร็จ! พร้อมลุยต่อโหมด Endless Overdrive หรือยัง?'
      : 'เกราะหมดลงที่ด่าน ' + String(state.stageNum).padStart(2, '0') + ' · Seed: ' + state.seed;

    endScore.textContent = state.score.toLocaleString();
    endStage.textContent = String(state.stageNum).padStart(2, '0');
    endCombo.textContent = 'x' + Math.max(1, state.maxCombo);
    endParries.textContent = String(state.parries);
    btnEndless.hidden = !isVictory;

    overlayEnd.hidden = false;
    updateHud();
  }

  function startNewRun(customSeed) {
    Audio.unlock();
    state.seed = customSeed || state.seed || Stages.generateRandomSeed();
    SDK.announceRoomCode(state.seed);
    state.score = 0;
    state.lives = 3;
    state.combo = 0;
    state.maxCombo = 0;
    state.parries = 0;
    state.perks = {};
    state.mode = 'playing';
    state.paused = false;

    overlayMenu.hidden = true;
    overlayDraft.hidden = true;
    overlayEnd.hidden = true;

    setupStage(1);
  }

  function resumeFromCheckpoint() {
    var cp = state.savedCheckpoint;
    if (!cp) {
      startNewRun();
      return;
    }
    Audio.unlock();
    state.seed = cp.seed || state.seed;
    SDK.announceRoomCode(state.seed);
    state.score = cp.score || 0;
    state.lives = Math.max(1, cp.lives || 3);
    state.perks = cp.perks || {};
    state.maxCombo = cp.maxCombo || 0;
    state.parries = cp.parries || 0;
    state.combo = 0;
    state.mode = 'playing';
    state.paused = false;

    overlayMenu.hidden = true;
    overlayDraft.hidden = true;
    overlayEnd.hidden = true;

    setupStage(Math.max(1, cp.stageNum || 1));
  }

  function showMenu() {
    state.mode = 'menu';
    overlayDraft.hidden = true;
    overlayEnd.hidden = true;
    overlayMenu.hidden = false;
    menuBest.textContent = state.highScore.toLocaleString();
    menuBestStage.textContent = state.bestStage > 0 ? 'ST-' + state.bestStage : 'ST-1';
    menuSeed.textContent = state.seed;

    if (state.savedCheckpoint && state.savedCheckpoint.stageNum > 1) {
      btnContinue.hidden = false;
      continueStageLabel.textContent = 'ST-' + state.savedCheckpoint.stageNum;
    } else {
      btnContinue.hidden = true;
    }
    updateHud();
  }

  function updateHud() {
    hudStage.textContent = String(state.stageNum).padStart(2, '0');
    hudScore.textContent = state.score.toLocaleString();
    hudCombo.textContent = 'x' + Math.max(1, state.combo);
    hudComboWrap.classList.toggle('is-hot', state.combo >= 6);
    hudSeed.textContent = state.seed;

    // Lives squares
    hudLives.innerHTML = '';
    for (var i = 0; i < state.maxLives; i++) {
      var dot = document.createElement('span');
      dot.className = 'vb-heart' + (i >= state.lives ? ' is-empty' : '');
      hudLives.appendChild(dot);
    }

    // Active perks chips
    hudPerks.innerHTML = '';
    Stages.UPGRADE_POOL.forEach(function (u) {
      var count = state.perks[u.id];
      if (!count) return;
      var chip = document.createElement('span');
      chip.className = 'vb-perk-chip';
      chip.textContent = count > 1 ? u.short + '×' + count : u.short;
      hudPerks.appendChild(chip);
    });

    // Snap cooldown indicator
    var cooling = state.paddle.snapCooldown > 0.05;
    btnSnap.classList.toggle('is-cooling', cooling);
    var hasStuck = state.balls.some(function (b) { return b.stuck; });
    snapChargeLabel.textContent = hasStuck ? 'TAP TO LAUNCH' : cooling ? 'RECHARGING' : 'PARRY BOOST';
  }

  // Physics Step
  function step(dt) {
    if (state.mode !== 'playing' || state.paused) return;

    if (state.bannerTimer > 0) state.bannerTimer = Math.max(0, state.bannerTimer - dt);
    if (state.shakeTime > 0) {
      state.shakeTime = Math.max(0, state.shakeTime - dt);
      if (state.shakeTime <= 0) state.shakeMag = 0;
    }
    if (state.hitStop > 0) {
      state.hitStop = Math.max(0, state.hitStop - dt);
      return;
    }

    // Keyboard paddle steering
    var keySpeed = 680;
    if (keys.left) state.paddle.targetX -= keySpeed * dt;
    if (keys.right) state.paddle.targetX += keySpeed * dt;

    var halfW = state.paddle.w / 2;
    state.paddle.targetX = Math.max(halfW + 10, Math.min(WORLD_W - halfW - 10, state.paddle.targetX));
    // Ultra-responsive interpolation so touch feels 1:1 while smoothing tiny jitter
    state.paddle.x += (state.paddle.targetX - state.paddle.x) * Math.min(1, dt * 32);

    // Sync bottom trackpad thumb position
    var normX = (state.paddle.x - halfW) / Math.max(1, WORLD_W - state.paddle.w);
    trackpadThumb.style.left = (12 + normX * 76) + '%';

    if (state.paddle.snapTimer > 0) state.paddle.snapTimer = Math.max(0, state.paddle.snapTimer - dt);
    if (state.paddle.snapCooldown > 0) state.paddle.snapCooldown = Math.max(0, state.paddle.snapCooldown - dt);
    if (state.paddle.recoil > 0) state.paddle.recoil = Math.max(0, state.paddle.recoil - dt * 5);

    // Update lasers
    for (var l = state.lasers.length - 1; l >= 0; l--) {
      var laser = state.lasers[l];
      laser.y += laser.vy * dt;
      if (laser.y < 10) {
        state.lasers.splice(l, 1);
        continue;
      }
      var laserHit = false;
      for (var bi = 0; bi < state.bricks.length; bi++) {
        var br = state.bricks[bi];
        if (br.hp <= 0) continue;
        if (laser.x >= br.x && laser.x <= br.x + br.w && laser.y <= br.y + br.h && laser.y >= br.y) {
          damageBrick(br, 1, false);
          laserHit = true;
          break;
        }
      }
      if (!laserHit && state.boss) {
        var bs = state.boss;
        if (
          laser.x >= bs.x - bs.w / 2 &&
          laser.x <= bs.x + bs.w / 2 &&
          laser.y <= bs.y + bs.h / 2 &&
          laser.y >= bs.y - bs.h / 2
        ) {
          damageBoss(1, laser.x, laser.y);
          laserHit = true;
        }
      }
      if (laserHit) state.lasers.splice(l, 1);
    }

    // Update Boss Core
    if (state.boss) {
      var boss = state.boss;
      boss.phaseAngle += dt * 2.6;
      boss.x += boss.vx * dt;
      if (boss.x < boss.w / 2 + 28) {
        boss.x = boss.w / 2 + 28;
        boss.vx = Math.abs(boss.vx);
      } else if (boss.x > WORLD_W - boss.w / 2 - 28) {
        boss.x = WORLD_W - boss.w / 2 - 28;
        boss.vx = -Math.abs(boss.vx);
      }
      if (boss.hitFlash > 0) boss.hitFlash = Math.max(0, boss.hitFlash - dt);

      boss.fireTimer -= dt;
      if (boss.fireTimer <= 0) {
        boss.fireTimer = Math.max(1.25, 2.2 - (state.stageNum - 5) * 0.12);
        state.bossProjectiles.push({
          x: boss.x,
          y: boss.y + boss.h / 2 + 6,
          vx: (state.paddle.x - boss.x) * 0.18,
          vy: 235,
          r: 8,
          reflected: false,
        });
      }
    }

    // Update Boss Projectiles
    for (var pi = state.bossProjectiles.length - 1; pi >= 0; pi--) {
      var proj = state.bossProjectiles[pi];
      proj.x += proj.vx * dt;
      proj.y += proj.vy * dt;

      if (proj.reflected && state.boss) {
        if (
          proj.x >= state.boss.x - state.boss.w / 2 &&
          proj.x <= state.boss.x + state.boss.w / 2 &&
          proj.y <= state.boss.y + state.boss.h / 2 &&
          proj.y >= state.boss.y - state.boss.h / 2
        ) {
          damageBoss(3, proj.x, proj.y);
          state.bossProjectiles.splice(pi, 1);
          continue;
        }
      } else if (
        !proj.reflected &&
        proj.y + proj.r >= PADDLE_Y &&
        proj.y - proj.r <= PADDLE_Y + PADDLE_H &&
        proj.x >= state.paddle.x - halfW &&
        proj.x <= state.paddle.x + halfW
      ) {
        // Hit paddle — break combo and stun briefly unless snapping
        if (state.paddle.snapTimer > 0) {
          proj.reflected = true;
          proj.vy = -560;
          addPopup(proj.x, proj.y - 12, 'REFLECT!', '#6EE7B7');
          Audio.snapParry();
        } else {
          state.combo = 0;
          triggerShake(7, 0.16);
          Audio.lifeLost();
          spawnParticles(proj.x, proj.y, '#E6482E', 14, 210);
          addPopup(state.paddle.x, PADDLE_Y - 16, 'DISRUPTED!', '#E6482E');
          state.bossProjectiles.splice(pi, 1);
          continue;
        }
      }

      if (proj.y > WORLD_H + 24 || proj.y < -24) {
        state.bossProjectiles.splice(pi, 1);
      }
    }

    // Update Balls (2 substeps to prevent fast Overdrive tunneling)
    var subSteps = 2;
    var subDt = dt / subSteps;

    for (var i = state.balls.length - 1; i >= 0; i--) {
      var ball = state.balls[i];
      if (ball.overdrive > 0) ball.overdrive = Math.max(0, ball.overdrive - dt);

      if (ball.stuck) {
        ball.x = state.paddle.x + (ball.stuckOffset || 0);
        ball.y = PADDLE_Y - ball.r - 2;
        continue;
      }

      ball.trail.push({ x: ball.x, y: ball.y, od: ball.overdrive > 0 });
      if (ball.trail.length > 9) ball.trail.shift();

      for (var s = 0; s < subSteps; s++) {
        ball.x += ball.vx * subDt;
        ball.y += ball.vy * subDt;

        // Wall collisions
        if (ball.x - ball.r < 10) {
          ball.x = 10 + ball.r;
          ball.vx = Math.abs(ball.vx);
          Audio.wallHit();
        } else if (ball.x + ball.r > WORLD_W - 10) {
          ball.x = WORLD_W - 10 - ball.r;
          ball.vx = -Math.abs(ball.vx);
          Audio.wallHit();
        }
        if (ball.y - ball.r < 10) {
          ball.y = 10 + ball.r;
          ball.vy = Math.abs(ball.vy);
          Audio.wallHit();
        }

        // Paddle collision
        var effectivePaddleY = PADDLE_Y - (state.paddle.snapTimer > 0 ? 10 : 0);
        if (
          ball.vy > 0 &&
          ball.y + ball.r >= effectivePaddleY &&
          ball.y - ball.r <= effectivePaddleY + PADDLE_H &&
          ball.x + ball.r >= state.paddle.x - halfW &&
          ball.x - ball.r <= state.paddle.x + halfW
        ) {
          if (state.paddle.snapTimer > 0) {
            activateOverdriveParry(ball);
          } else if (state.perks.magnet_clamp && state.paddle.holdingSnap) {
            ball.stuck = true;
            ball.stuckOffset = Math.max(-halfW + 14, Math.min(halfW - 14, ball.x - state.paddle.x));
            ball.vx = 0;
            ball.vy = 0;
            Audio.paddleHit();
            break;
          } else {
            var curSpeed = Math.hypot(ball.vx, ball.vy);
            var targetSpeed = Math.max(curSpeed, BASE_BALL_SPEED + Math.min(125, (state.stageNum - 1) * 16));
            var hitRatio = (ball.x - state.paddle.x) / halfW;
            hitRatio = Math.max(-0.88, Math.min(0.88, hitRatio));
            var bounceAngle = -Math.PI / 2 + hitRatio * 1.05;
            ball.vx = Math.cos(bounceAngle) * targetSpeed;
            ball.vy = Math.sin(bounceAngle) * targetSpeed;
            ball.y = effectivePaddleY - ball.r - 1;
            state.paddle.recoil = 0.65;
            Audio.paddleHit();
            spawnParticles(ball.x, effectivePaddleY, '#F6F2E9', 5, 110);
          }
        }

        // Brick collisions
        for (var bIdx = 0; bIdx < state.bricks.length; bIdx++) {
          var brick = state.bricks[bIdx];
          if (brick.hp <= 0) continue;

          var closestX = Math.max(brick.x, Math.min(ball.x, brick.x + brick.w));
          var closestY = Math.max(brick.y, Math.min(ball.y, brick.y + brick.h));
          var dx = ball.x - closestX;
          var dy = ball.y - closestY;

          if (dx * dx + dy * dy <= ball.r * ball.r) {
            var isOD = ball.overdrive > 0;
            var wasWeak = brick.hp <= (isOD ? 2 : 1);
            damageBrick(brick, isOD ? 2 : 1, isOD);

            // Overdrive pierces 1-2HP bricks cleanly without bouncing!
            if (!(isOD && wasWeak)) {
              if (Math.abs(dx) > Math.abs(dy)) {
                ball.vx = dx >= 0 ? Math.abs(ball.vx) : -Math.abs(ball.vx);
              } else {
                ball.vy = dy >= 0 ? Math.abs(ball.vy) : -Math.abs(ball.vy);
              }
            }
            break;
          }
        }

        // Boss collision
        if (state.boss) {
          var bss = state.boss;
          var bx1 = bss.x - bss.w / 2;
          var by1 = bss.y - bss.h / 2;
          var cx = Math.max(bx1, Math.min(ball.x, bx1 + bss.w));
          var cy = Math.max(by1, Math.min(ball.y, by1 + bss.h));
          var bdx = ball.x - cx;
          var bdy = ball.y - cy;
          if (bdx * bdx + bdy * bdy <= ball.r * ball.r) {
            var dmg = ball.overdrive > 0 ? 2 : 1;
            damageBoss(dmg, ball.x, ball.y);
            if (Math.abs(bdx) > Math.abs(bdy)) {
              ball.vx = bdx >= 0 ? Math.abs(ball.vx) : -Math.abs(ball.vx);
            } else {
              ball.vy = bdy >= 0 ? Math.abs(ball.vy) : -Math.abs(ball.vy);
            }
          }
        }

        // Anti-flat-angle guard
        if (Math.abs(ball.vy) < 120) {
          ball.vy = ball.vy >= 0 ? 150 : -150;
        }
      }

      // Bottom floor check
      if (ball.y - ball.r > WORLD_H) {
        if (state.safetyBarrier) {
          state.safetyBarrier = false;
          ball.y = WORLD_H - ball.r - 4;
          ball.vy = -Math.abs(ball.vy);
          Audio.snapParry();
          addPopup(ball.x, WORLD_H - 36, 'SHIELD SAVE!', '#6EE7B7');
          addShockwave(ball.x, WORLD_H - 8, 90, '#159A63');
        } else {
          state.balls.splice(i, 1);
        }
      }
    }

    // Check if all balls lost
    if (state.balls.length === 0) {
      state.lives -= 1;
      state.combo = 0;
      state.stageLostLife = true;
      triggerShake(10, 0.25);
      Audio.lifeLost();

      if (state.lives <= 0) {
        showEndScreen(false);
        return;
      }

      state.balls = [createBall(state.paddle.x, PADDLE_Y - BALL_RADIUS - 2, 0, 0, true)];
    }

    // Decay hit flashes, particles, shockwaves, popups
    for (var f = 0; f < state.bricks.length; f++) {
      if (state.bricks[f].hitFlash > 0) state.bricks[f].hitFlash = Math.max(0, state.bricks[f].hitFlash - dt);
    }
    for (var p = state.particles.length - 1; p >= 0; p--) {
      var pt = state.particles[p];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 320 * dt;
      pt.life -= dt;
      if (pt.life <= 0) state.particles.splice(p, 1);
    }
    for (var sw = state.shockwaves.length - 1; sw >= 0; sw--) {
      var w = state.shockwaves[sw];
      w.life -= dt;
      w.r = w.maxR * (1 - w.life / w.maxLife);
      if (w.life <= 0) state.shockwaves.splice(sw, 1);
    }
    for (var po = state.popups.length - 1; po >= 0; po--) {
      var pop = state.popups[po];
      pop.y += pop.vy * dt;
      pop.life -= dt;
      if (pop.life <= 0) state.popups.splice(po, 1);
    }

    checkStageCleared();
    updateHud();
  }

  function drawRoundedRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function render() {
    ctx.save();
    ctx.scale(view.dpr, view.dpr);

    // Outer cabinet dark charcoal
    ctx.fillStyle = '#101216';
    ctx.fillRect(0, 0, view.cw, view.ch);

    // Screen shake offset
    var sx = state.shakeTime > 0 ? (Math.random() - 0.5) * 2 * state.shakeMag : 0;
    var sy = state.shakeTime > 0 ? (Math.random() - 0.5) * 2 * state.shakeMag : 0;

    ctx.translate(view.offsetX + sx, view.offsetY + sy);
    ctx.scale(view.scale, view.scale);

    // Arena chassis surface
    ctx.fillStyle = '#171A21';
    drawRoundedRect(6, 6, WORLD_W - 12, WORLD_H - 12, 12);
    ctx.fill();

    // Crisp subtle cabinet corner brackets (retro drafting aesthetic)
    ctx.strokeStyle = 'rgba(246, 242, 233, 0.14)';
    ctx.lineWidth = 2;
    drawRoundedRect(10, 10, WORLD_W - 20, WORLD_H - 20, 10);
    ctx.stroke();

    // Subtle center arena emblem watermark
    ctx.strokeStyle = 'rgba(246, 242, 233, 0.04)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(WORLD_W / 2, WORLD_H * 0.54, 96, 0, Math.PI * 2);
    ctx.stroke();

    // Safety barrier if active
    if (state.safetyBarrier) {
      ctx.fillStyle = 'rgba(21, 154, 99, 0.45)';
      ctx.fillRect(14, WORLD_H - 12, WORLD_W - 28, 5);
    }

    // Bricks
    for (var i = 0; i < state.bricks.length; i++) {
      var br = state.bricks[i];
      if (br.hp <= 0) continue;
      var style = BRICK_STYLES[br.type];

      ctx.save();
      drawRoundedRect(br.x, br.y, br.w, br.h, 5);
      ctx.fillStyle = br.hitFlash > 0 ? '#FFFDF9' : style.fill;
      ctx.fill();

      // Top highlight strip
      ctx.fillStyle = br.hitFlash > 0 ? '#FFFDF9' : style.edge;
      ctx.fillRect(br.x + 4, br.y + 3, br.w - 8, 4);

      // Crisp dark outline
      ctx.strokeStyle = '#0D0E12';
      ctx.lineWidth = 2;
      drawRoundedRect(br.x, br.y, br.w, br.h, 5);
      ctx.stroke();

      // Special markings
      ctx.fillStyle = '#161616';
      ctx.font = '800 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (br.type === 'T') {
        ctx.fillStyle = '#FFFDF9';
        ctx.fillText('TNT', br.x + br.w / 2, br.y + br.h / 2 + 1);
      } else if (br.type === 'P') {
        ctx.fillStyle = '#161616';
        ctx.fillText('◆', br.x + br.w / 2, br.y + br.h / 2 + 1);
      } else if (br.maxHp > 1) {
        // Armor pips
        for (var pip = 0; pip < br.hp; pip++) {
          ctx.fillStyle = '#FFFDF9';
          ctx.fillRect(br.x + br.w / 2 - (br.hp * 6) + pip * 12 + 2, br.y + br.h / 2 + 1, 8, 4);
        }
      }
      ctx.restore();
    }

    // Boss Core
    if (state.boss) {
      var boss = state.boss;
      ctx.save();
      var bx = boss.x - boss.w / 2;
      var by = boss.y - boss.h / 2;

      // Outer armored hull
      drawRoundedRect(bx, by, boss.w, boss.h, 12);
      ctx.fillStyle = boss.hitFlash > 0 ? '#FFFDF9' : '#3C4352';
      ctx.fill();
      ctx.strokeStyle = '#0D0E12';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Side armor pods
      ctx.fillStyle = '#2864E6';
      ctx.fillRect(bx + 10, by + 10, 26, boss.h - 20);
      ctx.fillRect(bx + boss.w - 36, by + 10, 26, boss.h - 20);

      // Pulsing glowing reactor core
      var pulse = 0.85 + Math.sin(boss.phaseAngle * 3) * 0.15;
      ctx.beginPath();
      ctx.arc(boss.x, boss.y, 18 * pulse, 0, Math.PI * 2);
      ctx.fillStyle = '#E6482E';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(boss.x, boss.y, 9 * pulse, 0, Math.PI * 2);
      ctx.fillStyle = '#F2B705';
      ctx.fill();

      // Boss HP Bar
      var hpW = boss.w;
      ctx.fillStyle = '#0D0E12';
      ctx.fillRect(bx, by - 14, hpW, 8);
      ctx.fillStyle = '#E6482E';
      ctx.fillRect(bx + 1, by - 13, (hpW - 2) * Math.max(0, boss.hp / boss.maxHp), 6);
      ctx.restore();
    }

    // Boss Projectiles
    for (var pi = 0; pi < state.bossProjectiles.length; pi++) {
      var pr = state.bossProjectiles[pi];
      ctx.beginPath();
      ctx.arc(pr.x, pr.y, pr.r, 0, Math.PI * 2);
      ctx.fillStyle = pr.reflected ? '#6EE7B7' : '#E6482E';
      ctx.fill();
      ctx.strokeStyle = '#FFFDF9';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Lasers
    ctx.fillStyle = '#F2B705';
    for (var li = 0; li < state.lasers.length; li++) {
      var las = state.lasers[li];
      ctx.fillRect(las.x - 2.5, las.y - 12, 5, 22);
    }

    // Mechanical Retro-Arcade Paddle (Vermilion + Warm Cream matching Cover Art!)
    var p = state.paddle;
    var px = p.x - p.w / 2;
    var py = PADDLE_Y - (p.snapTimer > 0 ? 10 : 0) + p.recoil * 4;

    // Thruster flames underneath
    ctx.fillStyle = p.snapTimer > 0 ? '#F2B705' : 'rgba(230, 72, 46, 0.72)';
    var flameH = p.snapTimer > 0 ? 15 : 8 + Math.random() * 4;
    ctx.beginPath();
    ctx.moveTo(px + 18, py + PADDLE_H);
    ctx.lineTo(px + 30, py + PADDLE_H);
    ctx.lineTo(px + 24, py + PADDLE_H + flameH);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(px + p.w - 30, py + PADDLE_H);
    ctx.lineTo(px + p.w - 18, py + PADDLE_H);
    ctx.lineTo(px + p.w - 24, py + PADDLE_H + flameH);
    ctx.fill();

    // Paddle body (vermilion endcaps + warm cream center chassis)
    drawRoundedRect(px, py, p.w, PADDLE_H, 6);
    ctx.fillStyle = '#E6482E';
    ctx.fill();

    drawRoundedRect(px + 20, py + 2, p.w - 40, PADDLE_H - 4, 4);
    ctx.fillStyle = '#F6F2E9';
    ctx.fill();

    // Center parry bumper strip
    ctx.fillStyle = p.snapTimer > 0 ? '#F2B705' : '#161616';
    ctx.fillRect(p.x - 18, py + 4, 36, 5);

    ctx.strokeStyle = '#090A0C';
    ctx.lineWidth = 2.5;
    drawRoundedRect(px, py, p.w, PADDLE_H, 6);
    ctx.stroke();

    // Snap arc flash
    if (p.snapTimer > 0) {
      ctx.strokeStyle = '#F2B705';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, py + 6, p.w * 0.56, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    }

    // Shockwaves
    for (var sw = 0; sw < state.shockwaves.length; sw++) {
      var w = state.shockwaves[sw];
      ctx.save();
      ctx.globalAlpha = Math.max(0, w.life / w.maxLife);
      ctx.strokeStyle = w.color;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Balls + Motion Trails
    for (var bi = 0; bi < state.balls.length; bi++) {
      var ball = state.balls[bi];
      for (var t = 0; t < ball.trail.length; t++) {
        var tr = ball.trail[t];
        var alpha = ((t + 1) / ball.trail.length) * 0.35;
        ctx.fillStyle = tr.od ? 'rgba(242, 183, 5,' + alpha + ')' : 'rgba(246, 242, 233,' + alpha + ')';
        ctx.beginPath();
        ctx.arc(tr.x, tr.y, ball.r * (0.4 + 0.5 * (t / ball.trail.length)), 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.beginPath();
      ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
      ctx.fillStyle = ball.overdrive > 0 ? '#F2B705' : '#FFFDF9';
      ctx.fill();
      ctx.strokeStyle = ball.overdrive > 0 ? '#E6482E' : '#090A0C';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }

    // Particles
    for (var ptIdx = 0; ptIdx < state.particles.length; ptIdx++) {
      var pt = state.particles[ptIdx];
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
      ctx.restore();
    }

    // Floating score / callout popups
    ctx.font = '800 15px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    for (var poIdx = 0; poIdx < state.popups.length; poIdx++) {
      var pop = state.popups[poIdx];
      ctx.save();
      ctx.globalAlpha = Math.max(0, pop.life / pop.maxLife);
      ctx.fillStyle = '#090A0C';
      ctx.fillText(pop.text, pop.x + 1.5, pop.y + 1.5);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
      ctx.restore();
    }

    // Stage Banner Toast
    if (state.bannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, state.bannerTimer * 1.4);
      var bw = 380;
      var bh = 44;
      drawRoundedRect((WORLD_W - bw) / 2, WORLD_H * 0.52 - bh / 2, bw, bh, 8);
      ctx.fillStyle = '#F6F2E9';
      ctx.fill();
      ctx.strokeStyle = '#161616';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.fillStyle = '#161616';
      ctx.font = '800 16px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(state.bannerText, WORLD_W / 2, WORLD_H * 0.52 + 1);
      ctx.restore();
    }

    ctx.restore();
  }

  // Input handlers — iPad Touch Trackpad + Direct Canvas Pointer + Keyboard
  function mapClientXToWorld(clientX, rect) {
    var norm = (clientX - rect.left) / Math.max(1, rect.width);
    return Math.max(0, Math.min(1, norm)) * WORLD_W;
  }

  var activeTrackPointer = null;
  trackpad.addEventListener('pointerdown', function (e) {
    Audio.unlock();
    activeTrackPointer = e.pointerId;
    trackpad.setPointerCapture(e.pointerId);
    state.paddle.targetX = mapClientXToWorld(e.clientX, trackpad.getBoundingClientRect());
  });
  trackpad.addEventListener('pointermove', function (e) {
    if (activeTrackPointer !== e.pointerId) return;
    state.paddle.targetX = mapClientXToWorld(e.clientX, trackpad.getBoundingClientRect());
  });
  trackpad.addEventListener('pointerup', function (e) {
    if (activeTrackPointer === e.pointerId) activeTrackPointer = null;
  });
  trackpad.addEventListener('pointercancel', function () {
    activeTrackPointer = null;
  });

  // Direct mouse/touch drag on canvas also works naturally
  canvas.addEventListener('pointermove', function (e) {
    if (state.mode !== 'playing' || state.paused) return;
    if (e.pointerType === 'mouse' || e.buttons > 0) {
      var rect = canvas.getBoundingClientRect();
      var worldX = (e.clientX - rect.left - view.offsetX) / view.scale;
      state.paddle.targetX = worldX;
    }
  });

  canvas.addEventListener('pointerdown', function (e) {
    Audio.unlock();
    if (state.mode !== 'playing' || state.paused) return;
    var rect = canvas.getBoundingClientRect();
    state.paddle.targetX = (e.clientX - rect.left - view.offsetX) / view.scale;
    if (e.pointerType === 'mouse') {
      state.paddle.holdingSnap = true;
      triggerSnapAction();
    }
  });
  window.addEventListener('pointerup', function () {
    if (state.paddle.holdingSnap) {
      state.paddle.holdingSnap = false;
      if (state.mode === 'playing') launchStuckBalls();
    }
  });

  btnSnap.addEventListener('pointerdown', function (e) {
    e.preventDefault();
    btnSnap.classList.add('is-pressed');
    state.paddle.holdingSnap = true;
    triggerSnapAction();
  });
  btnSnap.addEventListener('pointerup', function () {
    btnSnap.classList.remove('is-pressed');
    state.paddle.holdingSnap = false;
    if (state.mode === 'playing') launchStuckBalls();
  });
  btnSnap.addEventListener('pointercancel', function () {
    btnSnap.classList.remove('is-pressed');
    state.paddle.holdingSnap = false;
  });

  window.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = true;
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = true;
    if (e.code === 'Space' || e.key === ' ') {
      e.preventDefault();
      if (!e.repeat) {
        state.paddle.holdingSnap = true;
        triggerSnapAction();
      }
    }
    if (state.mode === 'draft') {
      if (e.key === '1' && currentDraftChoices[0]) applyUpgradeChoice(currentDraftChoices[0]);
      if (e.key === '2' && currentDraftChoices[1]) applyUpgradeChoice(currentDraftChoices[1]);
      if (e.key === '3' && currentDraftChoices[2]) applyUpgradeChoice(currentDraftChoices[2]);
    }
  });

  window.addEventListener('keyup', function (e) {
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = false;
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = false;
    if (e.code === 'Space' || e.key === ' ') {
      state.paddle.holdingSnap = false;
      if (state.mode === 'playing') launchStuckBalls();
    }
  });

  // UI Button Bindings
  btnStart.addEventListener('click', function () {
    startNewRun(state.seed);
  });
  btnContinue.addEventListener('click', function () {
    resumeFromCheckpoint();
  });
  btnDailySeed.addEventListener('click', function () {
    startNewRun(Stages.getDailySeed());
  });
  btnReplay.addEventListener('click', function () {
    startNewRun(Stages.generateRandomSeed());
  });
  btnEndless.addEventListener('click', function () {
    overlayEnd.hidden = true;
    openUpgradeDraft();
  });
  btnBackMenu.addEventListener('click', function () {
    showMenu();
  });

  // Main Animation Loop
  var lastTime = performance.now();
  function loop(now) {
    var dt = Math.min(0.033, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;
    step(dt);
    render();
    requestAnimationFrame(loop);
  }

  // Wire up KadeSDK v1.0 lifecycle
  SDK.onInit(function (init) {
    Audio.setMuted(Boolean(init.muted));
    state.highScore = init.highScore || 0;
    state.bestStage = init.bestStage || 0;
    state.savedCheckpoint = init.savedState || null;
    state.unlockedAchievements = {};
    (init.unlockedAchievements || []).forEach(function (id) {
      state.unlockedAchievements[id] = true;
    });
    if (init.roomCode) {
      state.seed = String(init.roomCode).toUpperCase().slice(0, 20);
    }
    SDK.announceRoomCode(state.seed);
    showMenu();
  });

  SDK.onPause(function () {
    state.paused = true;
    if (state.score > 0) {
      SDK.submitScore({ score: state.score, stage: state.stageNum, isFinal: false });
    }
  });

  SDK.onResume(function () {
    state.paused = false;
    lastTime = performance.now();
  });

  SDK.onMuteChange(function (isMuted) {
    Audio.setMuted(isMuted);
  });

  SDK.onRestart(function () {
    startNewRun(state.seed);
  });

  window.addEventListener('resize', resizeCanvas);
  resizeCanvas();
  requestAnimationFrame(loop);

  // Signal to Portal Shell that Cartridge is ready
  SDK.ready({
    capabilities: ['score', 'save-state', 'achievements', 'seed-challenge', 'pause', 'mute'],
  });
})(window);
