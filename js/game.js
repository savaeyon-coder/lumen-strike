// Lumen Strike - original HTML5 arcade game. Graphics drawn in code. (c) SAVAELYON - all rights reserved.
(function () {
  "use strict";

  var canvas = document.getElementById("game");
  var ctx = canvas.getContext("2d");
  var W = 0, H = 0, DPR = 1, S = 1; // S = scale factor relative to 900px short side baseline

  var LS_BEST = "lumenStrike.best", LS_SOUND = "lumenStrike.sound", LS_LANG = "lumenStrike.lang";
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

  var $ = function (id) { return document.getElementById(id); };
  var el = {
    hud: $("hud"), score: $("score"), best: $("best"), wave: $("wave"), lives: $("lives"), combo: $("combo"), comboBox: $("comboBox"),
    start: $("screenStart"), pause: $("screenPause"), over: $("screenOver"), support: $("screenSupport"),
    bestStart: $("bestStart"), finalScore: $("finalScore"), finalWave: $("finalWave"), finalBest: $("finalBest"), newBest: $("newBest"),
    touch: $("touch"), stickBase: $("stickBase"), stickKnob: $("stickKnob"), dash: $("btnDash"), dashCd: $("dashCd"),
    btnSound: $("btnSound"), rotate: $("rotate")
  };

  var isTouch = ("ontouchstart" in window) || navigator.maxTouchPoints > 0;
  var lang = lsGet(LS_LANG) || ((navigator.language || "it").toLowerCase().indexOf("it") === 0 ? "it" : "en");
  function applyLang() { document.body.classList.toggle("en", lang === "en"); document.documentElement.lang = lang; }
  applyLang();
  var soundOn = lsGet(LS_SOUND) !== "0";
  function applySound() {
    SFX.setEnabled(soundOn);
    el.btnSound.classList.toggle("off", !soundOn);
    var st = document.querySelectorAll(".soundState");
    for (var i = 0; i < st.length; i++) st[i].textContent = soundOn ? "ON" : "OFF";
  }
  function toggleSound() { soundOn = !soundOn; lsSet(LS_SOUND, soundOn ? "1" : "0"); applySound(); if (soundOn) SFX.click(); }
  applySound();

  // ---------- state ----------
  var STATE_MENU = 0, STATE_PLAY = 1, STATE_PAUSE = 2, STATE_OVER = 3;
  var state = STATE_MENU;
  var supportOpen = false, supportReturn = null;

  var player, bullets, enemies, ebullets, particles, pickups, floats, stars, rings;
  var score = 0, best = parseInt(lsGet(LS_BEST) || "0", 10) || 0;
  var wave = 1, waveTimer = 0, spawnQueue = [], spawnTimer = 0, waveAnnounce = 0, waveCleared = false, betweenWaves = 0;
  var combo = 0, comboTimer = 0, mult = 1;
  var shake = 0, flash = 0, flashColor = "255,80,120", timeScale = 1, hitStop = 0;
  var time = 0, corePulse = 0;
  var keys = {};
  var mouse = { x: 0, y: 0, down: false, active: false };
  var stick = { id: null, ox: 0, oy: 0, dx: 0, dy: 0 };
  var touchMode = false;

  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    canvas.width = Math.floor(W * DPR); canvas.height = Math.floor(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    S = Math.max(0.62, Math.min(1.25, Math.min(W, H) / 620));
    if (!stars) initStars();
    el.rotate.classList.toggle("hidden", !(isTouch && H > W && state === STATE_PLAY));
  }

  function initStars() {
    stars = [[], [], []];
    for (var l = 0; l < 3; l++) {
      var n = Math.floor((W * H) / (9000 - l * 2000));
      for (var i = 0; i < n; i++) stars[l].push({ x: Math.random() * W, y: Math.random() * H, r: (0.6 + Math.random() * (0.6 + l * 0.5)), a: 0.3 + Math.random() * 0.6, tw: Math.random() * 6.28 });
    }
  }

  function rnd(a, b) { return a + Math.random() * (b - a); }
  function dist(ax, ay, bx, by) { var dx = ax - bx, dy = ay - by; return Math.sqrt(dx * dx + dy * dy); }

  // ---------- entities ----------
  function resetGame() {
    player = { x: W / 2, y: H / 2, vx: 0, vy: 0, r: 15 * S, angle: -Math.PI / 2, lives: 3, inv: 2, fireCd: 0, dashCd: 0, dashT: 0, dashDx: 0, dashDy: 0, shield: 0, triple: 0, rapid: 0, trail: [] };
    bullets = []; enemies = []; ebullets = []; particles = []; pickups = []; floats = []; rings = [];
    score = 0; wave = 0; combo = 0; comboTimer = 0; mult = 1; shake = 0; flash = 0; hitStop = 0;
    nextWave();
    updateHud();
  }

  function wavePlan(w) {
    var q = [];
    var i;
    var moths = 7 + Math.floor(w * 2.4);
    for (i = 0; i < moths; i++) q.push("moth");
    if (w >= 2) for (i = 0; i < Math.floor(w * 0.8); i++) q.push("shard");
    if (w >= 3) for (i = 0; i < Math.floor((w - 1) * 0.6); i++) q.push("splitter");
    if (w >= 4) for (i = 0; i < Math.floor((w - 2) * 0.5); i++) q.push("spitter");
    if (w >= 5 && w % 5 === 0) q.push("warden");
    for (i = q.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = q[i]; q[i] = q[j]; q[j] = t; }
    return q;
  }

  function nextWave() {
    wave++;
    spawnQueue = wavePlan(wave);
    spawnTimer = 0.5;
    waveAnnounce = 2.2;
    betweenWaves = 0;
    SFX.wave();
    SFX.setIntensity(Math.min(1, (wave - 1) / 10));
    updateHud();
  }

  function spawnEnemy(type) {
    var side = Math.floor(Math.random() * 4), x, y, m = 40 * S;
    if (side === 0) { x = rnd(0, W); y = -m; }
    else if (side === 1) { x = W + m; y = rnd(0, H); }
    else if (side === 2) { x = rnd(0, W); y = H + m; }
    else { x = -m; y = rnd(0, H); }
    var diff = 1 + (wave - 1) * 0.07;
    var e = { type: type, x: x, y: y, vx: 0, vy: 0, rot: Math.random() * 6.28, spin: rnd(-2, 2), t: 0, flash: 0, seed: Math.random() * 6.28 };
    if (type === "moth") { e.r = 16 * S; e.hp = 1; e.speed = rnd(70, 95) * S * diff; e.val = 10; }
    else if (type === "shard") { e.r = 14 * S; e.hp = 1; e.speed = 260 * S * Math.min(diff, 1.6); e.val = 20; var a = Math.atan2(player.y - y, player.x - x); e.vx = Math.cos(a) * e.speed; e.vy = Math.sin(a) * e.speed; e.rot = a; }
    else if (type === "splitter") { e.r = 22 * S; e.hp = 3; e.speed = 55 * S * diff; e.val = 30; }
    else if (type === "mini") { e.r = 10 * S; e.hp = 1; e.speed = 120 * S * diff; e.val = 8; }
    else if (type === "spitter") { e.r = 17 * S; e.hp = 2; e.speed = 60 * S * diff; e.val = 35; e.shootCd = rnd(1.5, 2.5); }
    else if (type === "warden") { e.r = 40 * S; e.hp = 30 + wave * 4; e.maxhp = e.hp; e.speed = 38 * S; e.val = 300; e.shootCd = 2.2; }
    enemies.push(e);
  }

  function burst(x, y, color, n, speed, size) {
    for (var i = 0; i < n; i++) {
      var a = Math.random() * 6.283, s = rnd(0.3, 1) * speed;
      particles.push({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rnd(0.35, 0.8), max: 0.8, color: color, size: rnd(0.5, 1) * (size || 3) * S, kind: Math.random() < 0.3 ? "star" : "dot" });
    }
  }

  function addFloat(x, y, text, color) { floats.push({ x: x, y: y, text: text, color: color || "#fff", life: 0.9 }); }

  function killEnemy(e, idx) {
    enemies.splice(idx, 1);
    combo++; comboTimer = 3.0;
    mult = Math.min(8, 1 + Math.floor(combo / 4));
    var pts = e.val * mult;
    score += pts;
    var col = enemyColor(e.type);
    burst(e.x, e.y, col, e.type === "warden" ? 60 : 14, e.type === "warden" ? 420 * S : 220 * S, e.type === "warden" ? 5 : 3);
    rings.push({ x: e.x, y: e.y, r: e.r, max: e.r * 3.2, life: 0.35, color: col });
    addFloat(e.x, e.y - e.r, "+" + pts, mult > 1 ? "#ffd86b" : "#ffffff");
    SFX.explode(e.type === "warden" || e.type === "splitter");
    shake = Math.max(shake, e.type === "warden" ? 18 : 5);
    hitStop = e.type === "warden" ? 0.12 : 0.025;
    if (e.type === "splitter") { for (var k = 0; k < 3; k++) { spawnEnemy("mini"); var m = enemies[enemies.length - 1]; m.x = e.x + rnd(-10, 10); m.y = e.y + rnd(-10, 10); } }
    var dropChance = e.type === "warden" ? 1 : 0.09;
    if (Math.random() < dropChance) {
      var kinds = ["shield", "triple", "rapid", "life"];
      var kind = e.type === "warden" ? kinds[Math.floor(Math.random() * 3)] : kinds[Math.random() < 0.08 ? 3 : Math.floor(Math.random() * 3)];
      pickups.push({ x: e.x, y: e.y, kind: kind, life: 9, r: 13 * S, t: 0 });
    }
    updateHud();
  }

  function enemyColor(t) {
    if (t === "moth") return "#c46bff";
    if (t === "shard") return "#ff5a7a";
    if (t === "splitter" || t === "mini") return "#ff9a3c";
    if (t === "spitter") return "#4dff9a";
    return "#ff3cf0";
  }

  function hurtPlayer() {
    if (player.inv > 0 || player.dashT > 0) return;
    if (player.shield > 0) {
      player.shield = 0; player.inv = 1.2;
      rings.push({ x: player.x, y: player.y, r: player.r, max: player.r * 4, life: 0.4, color: "#5ef2ff" });
      SFX.hit(); shake = 8; updateHud(); return;
    }
    player.lives--;
    player.inv = 2.2;
    combo = 0; mult = 1; comboTimer = 0;
    shake = 20; flash = 0.45; flashColor = "255,60,110"; hitStop = 0.1;
    burst(player.x, player.y, "#5ef2ff", 30, 300 * S, 4);
    SFX.hurt();
    updateHud();
    if (player.lives <= 0) gameOver();
  }

  function gameOver() {
    state = STATE_OVER;
    SFX.explode(true); SFX.over(); SFX.stopMusic();
    burst(player.x, player.y, "#ffffff", 80, 500 * S, 5);
    var nb = score > best;
    if (nb) { best = score; lsSet(LS_BEST, String(best)); }
    el.finalScore.textContent = score; el.finalWave.textContent = wave; el.finalBest.textContent = best;
    el.newBest.classList.toggle("hidden", !nb);
    setTimeout(function () { if (state === STATE_OVER) show(el.over); }, 900);
    el.hud.classList.add("hidden"); el.touch.classList.add("hidden");
    el.rotate.classList.add("hidden");
  }

  function updateHud() {
    el.score.textContent = score; el.best.textContent = best; el.wave.textContent = Math.max(1, wave);
    el.bestStart.textContent = best;
    var h = "";
    var maxL = Math.max(3, player ? player.lives : 3);
    for (var i = 0; i < maxL; i++) h += '<i class="' + (player && i < player.lives ? "" : "off") + '"></i>';
    if (player && player.shield > 0) h += '<i style="background:#fff;border-radius:50%;clip-path:none"></i>';
    el.lives.innerHTML = h;
    el.combo.textContent = "x" + mult;
    el.comboBox.classList.toggle("on", mult > 1);
  }

  // ---------- input ----------
  window.addEventListener("keydown", function (ev) {
    var k = ev.key.toLowerCase();
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", " ", "shift"].indexOf(k) >= 0) ev.preventDefault();
    keys[k] = true;
    if (ev.repeat) return;
    if (supportOpen) { if (k === "escape") closeSupport(); return; }
    if (k === "m") toggleSound();
    if (state === STATE_PLAY && (k === "p" || k === "escape")) pauseGame();
    else if (state === STATE_PAUSE && (k === "p" || k === "escape")) resumeGame();
    else if (state === STATE_MENU && (k === "enter" || k === " ")) startGame();
    else if (state === STATE_OVER && (k === "enter" || k === " ")) startGame();
  });
  window.addEventListener("keyup", function (ev) { keys[ev.key.toLowerCase()] = false; });

  canvas.addEventListener("mousemove", function (ev) { mouse.x = ev.clientX; mouse.y = ev.clientY; mouse.active = true; });
  canvas.addEventListener("mousedown", function (ev) { if (ev.button === 0) { mouse.down = true; mouse.x = ev.clientX; mouse.y = ev.clientY; mouse.active = true; } });
  window.addEventListener("mouseup", function () { mouse.down = false; });

  function setStickVisual() {
    if (stick.id === null) { el.stickBase.style.display = "none"; return; }
    el.stickBase.style.display = "block";
    el.stickBase.style.left = stick.ox + "px"; el.stickBase.style.top = stick.oy + "px";
    el.stickKnob.style.transform = "translate(calc(-50% + " + stick.dx * 40 + "px), calc(-50% + " + stick.dy * 40 + "px))";
  }

  canvas.addEventListener("touchstart", function (ev) {
    touchMode = true;
    if (state !== STATE_PLAY) return;
    for (var i = 0; i < ev.changedTouches.length; i++) {
      var t = ev.changedTouches[i];
      if (stick.id === null && t.clientX < W * 0.55) {
        stick.id = t.identifier; stick.ox = t.clientX; stick.oy = t.clientY; stick.dx = 0; stick.dy = 0; setStickVisual();
      }
    }
    ev.preventDefault();
  }, { passive: false });
  canvas.addEventListener("touchmove", function (ev) {
    for (var i = 0; i < ev.changedTouches.length; i++) {
      var t = ev.changedTouches[i];
      if (t.identifier === stick.id) {
        var dx = t.clientX - stick.ox, dy = t.clientY - stick.oy;
        var d = Math.sqrt(dx * dx + dy * dy), max = 50;
        if (d > max) { dx = dx / d * max; dy = dy / d * max; d = max; }
        stick.dx = dx / max; stick.dy = dy / max;
        setStickVisual();
      }
    }
    ev.preventDefault();
  }, { passive: false });
  function touchEnd(ev) {
    for (var i = 0; i < ev.changedTouches.length; i++) if (ev.changedTouches[i].identifier === stick.id) { stick.id = null; stick.dx = 0; stick.dy = 0; setStickVisual(); }
  }
  canvas.addEventListener("touchend", touchEnd); canvas.addEventListener("touchcancel", touchEnd);
  el.dash.addEventListener("touchstart", function (ev) { ev.preventDefault(); ev.stopPropagation(); touchMode = true; tryDash(); }, { passive: false });
  el.dash.addEventListener("mousedown", function (ev) { ev.preventDefault(); tryDash(); });

  function tryDash() {
    if (state !== STATE_PLAY || player.dashCd > 0) return;
    var mv = moveVector();
    var dx = mv.x, dy = mv.y;
    if (dx === 0 && dy === 0) { dx = Math.cos(player.angle); dy = Math.sin(player.angle); }
    var d = Math.sqrt(dx * dx + dy * dy) || 1;
    player.dashDx = dx / d; player.dashDy = dy / d; player.dashT = 0.18; player.dashCd = 1.6;
    SFX.dash();
    burst(player.x, player.y, "#5ef2ff", 12, 160 * S, 3);
  }

  function moveVector() {
    var x = 0, y = 0;
    if (keys["a"] || keys["arrowleft"]) x -= 1;
    if (keys["d"] || keys["arrowright"]) x += 1;
    if (keys["w"] || keys["arrowup"]) y -= 1;
    if (keys["s"] || keys["arrowdown"]) y += 1;
    if (stick.id !== null) { x += stick.dx; y += stick.dy; }
    var d = Math.sqrt(x * x + y * y);
    if (d > 1) { x /= d; y /= d; }
    return { x: x, y: y };
  }

  // ---------- update ----------
  function nearestEnemy() {
    var best = null, bd = Infinity;
    for (var i = 0; i < enemies.length; i++) { var e = enemies[i]; var d = dist(e.x, e.y, player.x, player.y); if (d < bd) { bd = d; best = e; } }
    return best;
  }

  function fire(angle) {
    var spread = player.triple > 0 ? [-0.22, 0, 0.22] : [0];
    for (var i = 0; i < spread.length; i++) {
      var a = angle + spread[i];
      bullets.push({ x: player.x + Math.cos(a) * player.r, y: player.y + Math.sin(a) * player.r, vx: Math.cos(a) * 620 * S, vy: Math.sin(a) * 620 * S, life: 1.3, a: a });
    }
    player.fireCd = player.rapid > 0 ? 0.08 : 0.17;
    SFX.shoot();
  }

  function update(dt) {
    time += dt;
    if (state !== STATE_PLAY) { updateParticles(dt); return; }
    if (hitStop > 0) { hitStop -= dt; dt *= 0.15; }

    var p = player;
    // movement
    var mv = moveVector();
    if (keys["shift"]) tryDash();
    var acc = 2600 * S, maxSp = 300 * S;
    if (p.dashT > 0) {
      p.dashT -= dt;
      p.vx = p.dashDx * 950 * S; p.vy = p.dashDy * 950 * S;
      p.trail.push({ x: p.x, y: p.y, a: p.angle, life: 0.22, max: 0.22 });
    } else {
      p.vx += mv.x * acc * dt; p.vy += mv.y * acc * dt;
      var sp = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
      if (sp > maxSp) { p.vx *= maxSp / sp; p.vy *= maxSp / sp; }
      var fr = Math.pow(0.0008, dt);
      p.vx *= fr; p.vy *= fr;
    }
    p.x += p.vx * dt; p.y += p.vy * dt;
    var pad = p.r;
    if (p.x < pad) { p.x = pad; p.vx = 0; } if (p.x > W - pad) { p.x = W - pad; p.vx = 0; }
    if (p.y < pad) { p.y = pad; p.vy = 0; } if (p.y > H - pad) { p.y = H - pad; p.vy = 0; }
    p.trailT = (p.trailT || 0) - dt;
    if (Math.abs(p.vx) + Math.abs(p.vy) > 40 && p.trailT <= 0) { p.trail.push({ x: p.x, y: p.y, a: p.angle, life: 0.28, max: 0.28 }); p.trailT = 0.035; }
    for (var ti = p.trail.length - 1; ti >= 0; ti--) { p.trail[ti].life -= dt; if (p.trail[ti].life <= 0) p.trail.splice(ti, 1); }

    p.inv = Math.max(0, p.inv - dt);
    p.dashCd = Math.max(0, p.dashCd - dt);
    p.fireCd -= dt;
    p.triple = Math.max(0, p.triple - dt); p.rapid = Math.max(0, p.rapid - dt);
    el.dashCd.style.height = (p.dashCd / 1.6 * 100) + "%";

    // aim
    var target = null;
    if (!touchMode && mouse.active) { p.angle = Math.atan2(mouse.y - p.y, mouse.x - p.x); target = "mouse"; }
    else { var ne = nearestEnemy(); if (ne) { var lead = dist(ne.x, ne.y, p.x, p.y) / (620 * S); p.angle = Math.atan2(ne.y + ne.vy * lead - p.y, ne.x + ne.vx * lead - p.x); target = ne; } else if (mv.x || mv.y) p.angle = Math.atan2(mv.y, mv.x); }
    var wantFire = touchMode ? !!target : (mouse.down || keys[" "] || (touchMode === false && false));
    if (touchMode && !target) wantFire = false;
    if (wantFire && p.fireCd <= 0) fire(p.angle);

    // waves
    if (waveAnnounce > 0) waveAnnounce -= dt;
    if (spawnQueue.length) {
      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        var batch = 1 + Math.floor(wave / 4);
        for (var b = 0; b < batch && spawnQueue.length; b++) spawnEnemy(spawnQueue.shift());
        spawnTimer = Math.max(0.3, 1.0 - wave * 0.05);
      }
    } else if (!enemies.length) {
      betweenWaves += dt;
      if (betweenWaves > 1.6) { var bonus = 50 * wave; score += bonus; addFloat(W / 2, H / 2 - 60 * S, (lang === "it" ? "Bonus ondata +" : "Wave bonus +") + bonus, "#5ef2ff"); nextWave(); }
    }

    // bullets
    for (var i = bullets.length - 1; i >= 0; i--) {
      var bl = bullets[i];
      bl.x += bl.vx * dt; bl.y += bl.vy * dt; bl.life -= dt;
      if (bl.life <= 0 || bl.x < -20 || bl.x > W + 20 || bl.y < -20 || bl.y > H + 20) { bullets.splice(i, 1); continue; }
      for (var j = enemies.length - 1; j >= 0; j--) {
        var e = enemies[j];
        if (dist(bl.x, bl.y, e.x, e.y) < e.r + 4 * S) {
          bullets.splice(i, 1);
          e.hp--; e.flash = 0.08;
          burst(bl.x, bl.y, "#ffffff", 3, 120 * S, 2);
          if (e.hp <= 0) killEnemy(e, j); else SFX.hit();
          break;
        }
      }
    }

    // enemies
    for (var k = enemies.length - 1; k >= 0; k--) {
      var en = enemies[k];
      en.t += dt; en.flash = Math.max(0, en.flash - dt);
      var ang = Math.atan2(p.y - en.y, p.x - en.x);
      if (en.type === "shard") {
        en.rot = Math.atan2(en.vy, en.vx);
        // shards fly straight; wrap-around removal
        if (en.t > 1.2 && (en.x < -80 || en.x > W + 80 || en.y < -80 || en.y > H + 80)) { enemies.splice(k, 1); continue; }
      } else if (en.type === "spitter") {
        var dd = dist(en.x, en.y, p.x, p.y);
        var dir = dd > 260 * S ? 1 : (dd < 180 * S ? -1 : 0);
        en.vx = Math.cos(ang) * en.speed * dir + Math.cos(ang + Math.PI / 2) * en.speed * 0.6;
        en.vy = Math.sin(ang) * en.speed * dir + Math.sin(ang + Math.PI / 2) * en.speed * 0.6;
        en.rot += en.spin * dt;
        en.shootCd -= dt;
        if (en.shootCd <= 0 && dd < 600 * S) {
          en.shootCd = Math.max(1.2, 2.6 - wave * 0.08);
          ebullets.push({ x: en.x, y: en.y, vx: Math.cos(ang) * 190 * S, vy: Math.sin(ang) * 190 * S, r: 6 * S });
        }
      } else if (en.type === "warden") {
        en.vx = Math.cos(ang) * en.speed; en.vy = Math.sin(ang) * en.speed;
        en.rot += 0.6 * dt;
        en.shootCd -= dt;
        if (en.shootCd <= 0) {
          en.shootCd = Math.max(1.1, 2.4 - wave * 0.05);
          var n = 10 + Math.min(8, wave);
          for (var q = 0; q < n; q++) { var aa = en.rot + q / n * 6.283; ebullets.push({ x: en.x, y: en.y, vx: Math.cos(aa) * 150 * S, vy: Math.sin(aa) * 150 * S, r: 7 * S }); }
          rings.push({ x: en.x, y: en.y, r: en.r, max: en.r * 2, life: 0.3, color: "#ff3cf0" });
        }
      } else {
        var wob = Math.sin(en.t * 4 + en.seed) * 0.6;
        en.vx = Math.cos(ang + wob) * en.speed; en.vy = Math.sin(ang + wob) * en.speed;
        en.rot += en.spin * dt;
      }
      en.x += en.vx * dt; en.y += en.vy * dt;
      if (dist(en.x, en.y, p.x, p.y) < en.r + p.r * 0.75) {
        if (p.dashT > 0) { en.hp -= 2; if (en.hp <= 0) { killEnemy(en, k); continue; } }
        else hurtPlayer();
        if (state !== STATE_PLAY) return;
      }
    }

    // enemy bullets
    for (var m = ebullets.length - 1; m >= 0; m--) {
      var eb = ebullets[m];
      eb.x += eb.vx * dt; eb.y += eb.vy * dt;
      if (eb.x < -30 || eb.x > W + 30 || eb.y < -30 || eb.y > H + 30) { ebullets.splice(m, 1); continue; }
      if (dist(eb.x, eb.y, p.x, p.y) < eb.r + p.r * 0.7) {
        ebullets.splice(m, 1);
        if (p.dashT <= 0) hurtPlayer();
        if (state !== STATE_PLAY) return;
      }
    }

    // pickups
    for (var u = pickups.length - 1; u >= 0; u--) {
      var pk = pickups[u];
      pk.life -= dt; pk.t += dt;
      if (pk.life <= 0) { pickups.splice(u, 1); continue; }
      var pd = dist(pk.x, pk.y, p.x, p.y);
      if (pd < 120 * S) { pk.x += (p.x - pk.x) * dt * 3; pk.y += (p.y - pk.y) * dt * 3; }
      if (pd < pk.r + p.r) {
        pickups.splice(u, 1);
        var label = "";
        if (pk.kind === "shield") { p.shield = 1; label = lang === "it" ? "SCUDO" : "SHIELD"; }
        if (pk.kind === "triple") { p.triple = 10; label = lang === "it" ? "TRIPLO COLPO" : "TRIPLE SHOT"; }
        if (pk.kind === "rapid") { p.rapid = 10; label = lang === "it" ? "FUOCO RAPIDO" : "RAPID FIRE"; }
        if (pk.kind === "life") { p.lives = Math.min(5, p.lives + 1); label = lang === "it" ? "+1 VITA" : "+1 LIFE"; }
        score += 25;
        addFloat(p.x, p.y - 30 * S, label, "#5ef2ff");
        burst(p.x, p.y, "#5ef2ff", 16, 200 * S, 3);
        SFX.pickup(); updateHud();
      }
    }

    if (comboTimer > 0) { comboTimer -= dt; if (comboTimer <= 0) { combo = 0; mult = 1; updateHud(); } }
    corePulse += dt;
    updateParticles(dt);
    shake = Math.max(0, shake - dt * 40);
    flash = Math.max(0, flash - dt);
  }

  function updateParticles(dt) {
    for (var i = particles.length - 1; i >= 0; i--) {
      var pt = particles[i];
      pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vx *= 0.96; pt.vy *= 0.96; pt.life -= dt;
      if (pt.life <= 0) particles.splice(i, 1);
    }
    for (var r = rings.length - 1; r >= 0; r--) { rings[r].life -= dt; if (rings[r].life <= 0) rings.splice(r, 1); }
    for (var f = floats.length - 1; f >= 0; f--) { floats[f].life -= dt; floats[f].y -= 40 * dt; if (floats[f].life <= 0) floats.splice(f, 1); }
    for (var l = 0; l < 3; l++) for (var s = 0; s < stars[l].length; s++) { var st = stars[l][s]; st.y += (4 + l * 6) * dt; if (st.y > H) { st.y = 0; st.x = Math.random() * W; } }
  }

  // ---------- draw ----------
  function glow(color, blur) { ctx.shadowColor = color; ctx.shadowBlur = blur * S; }

  function drawBackground() {
    var g = ctx.createRadialGradient(W / 2, H / 2, 10, W / 2, H / 2, Math.max(W, H) * 0.75);
    g.addColorStop(0, "#15103a"); g.addColorStop(0.6, "#0b0826"); g.addColorStop(1, "#05040f");
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // faint nebula clouds
    ctx.globalCompositeOperation = "lighter";
    var nb = [[0.2, 0.3, "#3a1d7a"], [0.8, 0.7, "#0f3a6a"], [0.65, 0.2, "#5a1a5a"]];
    for (var n = 0; n < nb.length; n++) {
      var cx = nb[n][0] * W + Math.sin(time * 0.1 + n) * 30, cy = nb[n][1] * H;
      var rg = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(W, H) * 0.35);
      rg.addColorStop(0, nb[n][2]); rg.addColorStop(1, "rgba(0,0,0,0)");
      ctx.globalAlpha = 0.25; ctx.fillStyle = rg; ctx.fillRect(0, 0, W, H);
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
    for (var l = 0; l < 3; l++) {
      for (var s = 0; s < stars[l].length; s++) {
        var st = stars[l][s];
        ctx.globalAlpha = st.a * (0.7 + 0.3 * Math.sin(time * 2 + st.tw));
        ctx.fillStyle = l === 2 ? "#cfe8ff" : "#8f9fd6";
        ctx.beginPath(); ctx.arc(st.x, st.y, st.r, 0, 6.283); ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    // arena grid rings around center
    ctx.strokeStyle = "rgba(94,242,255,0.05)"; ctx.lineWidth = 1;
    for (var rr = 1; rr <= 4; rr++) { ctx.beginPath(); ctx.arc(W / 2, H / 2, rr * 110 * S, 0, 6.283); ctx.stroke(); }
  }

  function drawCore() {
    // decorative core of light in the center (the thing being defended thematically)
    var pulse = 1 + Math.sin(corePulse * 2) * 0.06;
    ctx.save(); ctx.translate(W / 2, H / 2);
    ctx.globalCompositeOperation = "lighter";
    var rg = ctx.createRadialGradient(0, 0, 0, 0, 0, 90 * S * pulse);
    rg.addColorStop(0, "rgba(94,242,255,0.22)"); rg.addColorStop(1, "rgba(94,242,255,0)");
    ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(0, 0, 90 * S * pulse, 0, 6.283); ctx.fill();
    ctx.rotate(time * 0.3);
    ctx.strokeStyle = "rgba(94,242,255,0.25)"; ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (var i = 0; i < 8; i++) { var a = i / 8 * 6.283; var r = (i % 2 ? 26 : 40) * S * pulse; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    ctx.closePath(); ctx.stroke();
    ctx.restore();
    ctx.globalCompositeOperation = "source-over";
  }

  function star(x, y, r, points, rot) {
    ctx.beginPath();
    for (var i = 0; i < points * 2; i++) {
      var a = rot + i / (points * 2) * 6.283; var rr = i % 2 ? r * 0.48 : r;
      ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    ctx.closePath();
  }

  function drawPlayer() {
    var p = player;
    if (state === STATE_OVER) return;
    for (var i = 0; i < p.trail.length; i++) {
      var t = p.trail[i];
      ctx.globalAlpha = 0.32 * (t.life / t.max);
      ctx.save(); ctx.translate(t.x, t.y); ctx.rotate(t.a);
      ctx.fillStyle = "#5ef2ff"; ctx.beginPath(); ctx.moveTo(p.r * 1.2, 0); ctx.lineTo(-p.r * 0.9, p.r * 0.8); ctx.lineTo(-p.r * 0.4, 0); ctx.lineTo(-p.r * 0.9, -p.r * 0.8); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    if (p.inv > 0 && Math.floor(p.inv * 12) % 2 === 0 && p.dashT <= 0) ctx.globalAlpha = 0.35;
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.angle);
    // engine flame
    ctx.globalCompositeOperation = "lighter";
    var fl = (0.6 + Math.random() * 0.5) * p.r;
    ctx.fillStyle = "rgba(255,180,90,0.8)"; ctx.beginPath(); ctx.moveTo(-p.r * 0.5, -p.r * 0.3); ctx.lineTo(-p.r * 0.5 - fl, 0); ctx.lineTo(-p.r * 0.5, p.r * 0.3); ctx.closePath(); ctx.fill();
    ctx.globalCompositeOperation = "source-over";
    glow("#5ef2ff", 18);
    var grd = ctx.createLinearGradient(-p.r, 0, p.r * 1.3, 0);
    grd.addColorStop(0, "#2a7fd4"); grd.addColorStop(1, "#d8fbff");
    ctx.fillStyle = grd;
    ctx.beginPath(); ctx.moveTo(p.r * 1.35, 0); ctx.lineTo(-p.r * 0.8, p.r * 0.85); ctx.lineTo(-p.r * 0.35, 0); ctx.lineTo(-p.r * 0.8, -p.r * 0.85); ctx.closePath(); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(p.r * 0.15, 0, p.r * 0.28, 0, 6.283); ctx.fill();
    ctx.restore();
    if (p.shield > 0) {
      ctx.strokeStyle = "rgba(160,240,255,0.8)"; ctx.lineWidth = 2.5; glow("#5ef2ff", 14);
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 1.8 + Math.sin(time * 6) * 1.5, 0, 6.283); ctx.stroke(); ctx.shadowBlur = 0;
    }
    if (p.triple > 0 || p.rapid > 0) {
      ctx.strokeStyle = p.triple > 0 ? "rgba(255,216,107,0.7)" : "rgba(255,122,224,0.7)"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 2.2, -Math.PI / 2, -Math.PI / 2 + 6.283 * Math.max(p.triple, p.rapid) / 10); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function drawEnemies() {
    for (var i = 0; i < enemies.length; i++) {
      var e = enemies[i];
      var col = e.flash > 0 ? "#ffffff" : enemyColor(e.type);
      ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(e.rot);
      glow(enemyColor(e.type), 14);
      ctx.fillStyle = col;
      if (e.type === "moth") {
        // shadow moth: body + flapping wings
        var flap = Math.sin(e.t * 14 + e.seed) * 0.5;
        ctx.fillStyle = e.flash > 0 ? "#fff" : "#8d4bd6";
        for (var s = -1; s <= 1; s += 2) { ctx.save(); ctx.scale(1, s); ctx.rotate(flap * 0.4); ctx.beginPath(); ctx.ellipse(-e.r * 0.1, -e.r * 0.7, e.r * 0.9, e.r * 0.55, -0.5, 0, 6.283); ctx.fill(); ctx.restore(); }
        ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(0, 0, e.r * 0.9, e.r * 0.45, 0, 0, 6.283); ctx.fill();
        ctx.shadowBlur = 0; ctx.fillStyle = "#ffd6ff"; ctx.beginPath(); ctx.arc(e.r * 0.45, -e.r * 0.12, e.r * 0.12, 0, 6.283); ctx.arc(e.r * 0.45, e.r * 0.12, e.r * 0.12, 0, 6.283); ctx.fill();
      } else if (e.type === "shard") {
        ctx.beginPath(); ctx.moveTo(e.r * 1.8, 0); ctx.lineTo(-e.r, e.r * 0.6); ctx.lineTo(-e.r * 0.4, 0); ctx.lineTo(-e.r, -e.r * 0.6); ctx.closePath(); ctx.fill();
      } else if (e.type === "splitter") {
        ctx.beginPath(); for (var h = 0; h < 6; h++) { var a = h / 6 * 6.283; ctx.lineTo(Math.cos(a) * e.r, Math.sin(a) * e.r); } ctx.closePath(); ctx.fill();
        ctx.shadowBlur = 0; ctx.fillStyle = "rgba(60,20,0,0.55)"; ctx.beginPath(); ctx.arc(0, 0, e.r * 0.5, 0, 6.283); ctx.fill();
        ctx.fillStyle = "#fff3d6"; ctx.beginPath(); ctx.arc(e.r * 0.2, 0, e.r * 0.18, 0, 6.283); ctx.fill();
      } else if (e.type === "mini") {
        ctx.beginPath(); for (var h2 = 0; h2 < 3; h2++) { var a2 = h2 / 3 * 6.283; ctx.lineTo(Math.cos(a2) * e.r * 1.2, Math.sin(a2) * e.r * 1.2); } ctx.closePath(); ctx.fill();
      } else if (e.type === "spitter") {
        star(0, 0, e.r * 1.25, 5, 0); ctx.fill();
        ctx.shadowBlur = 0; ctx.fillStyle = "#06301a"; ctx.beginPath(); ctx.arc(0, 0, e.r * 0.45, 0, 6.283); ctx.fill();
        ctx.fillStyle = "#d6ffe8"; ctx.beginPath(); ctx.arc(0, 0, e.r * 0.2, 0, 6.283); ctx.fill();
      } else if (e.type === "warden") {
        star(0, 0, e.r * 1.2, 8, 0); ctx.fill();
        ctx.shadowBlur = 0; ctx.fillStyle = "#2a0530"; ctx.beginPath(); ctx.arc(0, 0, e.r * 0.62, 0, 6.283); ctx.fill();
        ctx.fillStyle = "#ffd6fb"; ctx.beginPath(); ctx.ellipse(0, 0, e.r * 0.4, e.r * 0.22, 0, 0, 6.283); ctx.fill();
        ctx.fillStyle = "#2a0530"; ctx.beginPath(); ctx.arc(0, 0, e.r * 0.12, 0, 6.283); ctx.fill();
      }
      ctx.restore();
      ctx.shadowBlur = 0;
      if (e.type === "warden") {
        ctx.fillStyle = "rgba(255,255,255,0.15)"; ctx.fillRect(e.x - e.r, e.y - e.r * 1.6, e.r * 2, 5);
        ctx.fillStyle = "#ff3cf0"; ctx.fillRect(e.x - e.r, e.y - e.r * 1.6, e.r * 2 * Math.max(0, e.hp / e.maxhp), 5);
      }
    }
  }

  function draw() {
    ctx.save();
    if (shake > 0) ctx.translate(rnd(-shake, shake) * 0.5, rnd(-shake, shake) * 0.5);
    drawBackground();
    drawCore();

    // pickups
    for (var u = 0; u < pickups.length; u++) {
      var pk = pickups[u];
      if (pk.life < 2.5 && Math.floor(pk.life * 8) % 2 === 0) continue;
      var pc = pk.kind === "shield" ? "#5ef2ff" : pk.kind === "triple" ? "#ffd86b" : pk.kind === "rapid" ? "#ff7ae0" : "#ffffff";
      ctx.save(); ctx.translate(pk.x, pk.y); ctx.rotate(pk.t * 2);
      glow(pc, 16); ctx.strokeStyle = pc; ctx.lineWidth = 2.5;
      ctx.beginPath(); for (var q = 0; q < 4; q++) { var a = q / 4 * 6.283; ctx.lineTo(Math.cos(a) * pk.r, Math.sin(a) * pk.r); } ctx.closePath(); ctx.stroke();
      ctx.fillStyle = pc; ctx.font = "bold " + Math.round(12 * S) + "px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.rotate(-pk.t * 2);
      ctx.fillText(pk.kind === "shield" ? "S" : pk.kind === "triple" ? "3" : pk.kind === "rapid" ? "R" : "+", 0, 1);
      ctx.restore(); ctx.shadowBlur = 0;
    }

    // bullets
    ctx.globalCompositeOperation = "lighter";
    for (var i = 0; i < bullets.length; i++) {
      var b = bullets[i];
      ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.a);
      glow("#9ff6ff", 10); ctx.fillStyle = "#e6feff";
      ctx.beginPath(); ctx.ellipse(0, 0, 9 * S, 2.6 * S, 0, 0, 6.283); ctx.fill();
      ctx.restore();
    }
    for (var m = 0; m < ebullets.length; m++) {
      var eb = ebullets[m];
      glow("#ff5a7a", 12); ctx.fillStyle = "#ff8aa0";
      ctx.beginPath(); ctx.arc(eb.x, eb.y, eb.r, 0, 6.283); ctx.fill();
      ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(eb.x, eb.y, eb.r * 0.4, 0, 6.283); ctx.fill();
    }
    ctx.shadowBlur = 0;
    ctx.globalCompositeOperation = "source-over";

    if (state !== STATE_MENU) drawEnemies();
    if (state !== STATE_MENU) drawPlayer();

    // particles
    ctx.globalCompositeOperation = "lighter";
    for (var pi = 0; pi < particles.length; pi++) {
      var pt = particles[pi];
      ctx.globalAlpha = Math.max(0, pt.life / pt.max);
      ctx.fillStyle = pt.color;
      if (pt.kind === "star") star(pt.x, pt.y, pt.size * 1.6, 4, pt.life * 5), ctx.fill();
      else { ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size, 0, 6.283); ctx.fill(); }
    }
    ctx.globalAlpha = 1;
    for (var r = 0; r < rings.length; r++) {
      var rg = rings[r];
      var pr = 1 - rg.life / 0.35;
      ctx.globalAlpha = 1 - pr; ctx.strokeStyle = rg.color; ctx.lineWidth = 3 * S;
      ctx.beginPath(); ctx.arc(rg.x, rg.y, rg.r + (rg.max - rg.r) * pr, 0, 6.283); ctx.stroke();
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";

    for (var f = 0; f < floats.length; f++) {
      var fl = floats[f];
      ctx.globalAlpha = Math.min(1, fl.life * 2);
      ctx.fillStyle = fl.color; ctx.font = "bold " + Math.round(16 * S) + "px sans-serif"; ctx.textAlign = "center";
      ctx.fillText(fl.text, fl.x, fl.y);
    }
    ctx.globalAlpha = 1;

    if (state === STATE_PLAY && waveAnnounce > 0) {
      ctx.globalAlpha = Math.min(1, waveAnnounce);
      ctx.textAlign = "center"; ctx.fillStyle = "#ffffff"; glow("#5ef2ff", 20);
      ctx.font = "800 " + Math.round(44 * S) + "px sans-serif";
      var label = (lang === "it" ? "ONDATA " : "WAVE ") + wave;
      ctx.fillText(label, W / 2, H * 0.28);
      if (wave % 5 === 0) { ctx.fillStyle = "#ff7ae0"; ctx.font = "700 " + Math.round(20 * S) + "px sans-serif"; ctx.fillText(lang === "it" ? "IL GUARDIANO SI AVVICINA" : "THE WARDEN APPROACHES", W / 2, H * 0.28 + 36 * S); }
      ctx.shadowBlur = 0; ctx.globalAlpha = 1;
    }
    ctx.restore();

    if (flash > 0) { ctx.fillStyle = "rgba(" + flashColor + "," + flash * 0.8 + ")"; ctx.fillRect(0, 0, W, H); }

    // menu ambience: drifting enemies silhouettes not needed
  }

  // ---------- flow ----------
  function show(elm) { elm.classList.remove("hidden"); }
  function hide(elm) { elm.classList.add("hidden"); }

  function startGame() {
    SFX.unlock(); SFX.click(); SFX.startMusic();
    hide(el.start); hide(el.over); hide(el.pause);
    resetGame();
    state = STATE_PLAY;
    show(el.hud);
    if (isTouch || touchMode) show(el.touch);
    el.rotate.classList.toggle("hidden", !(isTouch && H > W));
  }
  function pauseGame() {
    if (state !== STATE_PLAY) return;
    state = STATE_PAUSE; show(el.pause); SFX.stopMusic(); el.touch.classList.add("hidden");
  }
  function resumeGame() {
    if (state !== STATE_PAUSE) return;
    hide(el.pause); state = STATE_PLAY; SFX.startMusic(); if (isTouch || touchMode) show(el.touch);
  }
  function toMenu() {
    hide(el.pause); hide(el.over); show(el.start); hide(el.hud); hide(el.touch);
    state = STATE_MENU; enemies = []; bullets = []; ebullets = []; pickups = [];
    el.bestStart.textContent = best; SFX.stopMusic();
  }

  $("btnPlay").addEventListener("click", startGame);
  $("btnRetry").addEventListener("click", startGame);
  $("btnResume").addEventListener("click", resumeGame);
  $("btnRestartP").addEventListener("click", startGame);
  $("btnMenuP").addEventListener("click", toMenu);
  $("btnMenuO").addEventListener("click", toMenu);
  $("btnPause").addEventListener("click", function () { if (state === STATE_PLAY) pauseGame(); else if (state === STATE_PAUSE) resumeGame(); });
  el.btnSound.addEventListener("click", toggleSound);
  $("btnSoundStart").addEventListener("click", function () { SFX.unlock(); toggleSound(); });
  var langBtns = document.querySelectorAll(".langBtn");
  for (var li = 0; li < langBtns.length; li++) langBtns[li].addEventListener("click", function () { lang = lang === "it" ? "en" : "it"; lsSet(LS_LANG, lang); applyLang(); });

  // support panel: only reachable from menu / pause / game over, never interrupts play
  function openSupport() {
    if (state === STATE_PLAY) return;
    supportOpen = true; supportReturn = state;
    show(el.support);
  }
  function closeSupport() { supportOpen = false; hide(el.support); }
  var sbs = document.querySelectorAll(".supportBtn");
  for (var si = 0; si < sbs.length; si++) sbs[si].addEventListener("click", openSupport);
  $("btnCloseSupport").addEventListener("click", closeSupport);
  var copies = document.querySelectorAll(".copy");
  for (var ci = 0; ci < copies.length; ci++) copies[ci].addEventListener("click", function () {
    var btn = this, text = $(btn.getAttribute("data-copy")).textContent.trim();
    function done() { var old = btn.innerHTML; btn.textContent = lang === "it" ? "Copiato!" : "Copied!"; setTimeout(function () { btn.innerHTML = old; }, 1400); }
    function fallback() {
      var ta = document.createElement("textarea"); ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select();
      try { document.execCommand("copy"); done(); } catch (e) {}
      document.body.removeChild(ta);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, fallback); else fallback();
  });

  document.addEventListener("visibilitychange", function () { if (document.hidden && state === STATE_PLAY) pauseGame(); });
  window.addEventListener("resize", resize);
  window.addEventListener("orientationchange", function () { setTimeout(resize, 200); });

  // attract mode on menu
  function menuAmbience(dt) {
    if (state !== STATE_MENU) return;
    if (Math.random() < dt * 3) particles.push({ x: rnd(0, W), y: H + 10, vx: rnd(-10, 10), vy: rnd(-60, -20), life: 3, max: 3, color: Math.random() < 0.5 ? "#5ef2ff" : "#ff7ae0", size: rnd(1, 2.5) * S, kind: "dot" });
  }

  var last = performance.now();
  function frame(now) {
    var dt = Math.min(0.05, (now - last) / 1000); last = now;
    menuAmbience(dt);
    update(dt);
    draw();
    requestAnimationFrame(frame);
  }

  resize();
  updateHud();
  enemies = []; bullets = []; ebullets = []; particles = []; pickups = []; floats = []; rings = [];
  requestAnimationFrame(frame);

  // Debug/testing hook (read-only state inspection)
  window.LumenStrike = {
    get state() { return ["menu", "play", "pause", "over"][state]; },
    get score() { return score; }, get wave() { return wave; }, get lives() { return player ? player.lives : 0; },
    get enemies() { return enemies.length; },
    playerPos: function () { return player ? { x: player.x, y: player.y } : null; }
  };
})();
