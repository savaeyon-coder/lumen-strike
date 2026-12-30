// Lumen Strike - original procedural sound engine (WebAudio). (c) SAVAELYON
(function () {
  "use strict";
  var ctx = null, master = null, musicGain = null, sfxGain = null, noiseBuf = null;
  var enabled = true;
  var musicTimer = null, musicStep = 0, nextNoteTime = 0, intensity = 0;

  function init() {
    if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = enabled ? 0.8 : 0;
    master.connect(ctx.destination);
    sfxGain = ctx.createGain(); sfxGain.gain.value = 0.9; sfxGain.connect(master);
    musicGain = ctx.createGain(); musicGain.gain.value = 0.22; musicGain.connect(master);
    var len = ctx.sampleRate * 1.0;
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    var d = noiseBuf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  }

  function tone(o) {
    if (!ctx || !enabled) return;
    var t = ctx.currentTime + (o.delay || 0);
    var osc = ctx.createOscillator();
    var g = ctx.createGain();
    osc.type = o.type || "sine";
    osc.frequency.setValueAtTime(o.f, t);
    if (o.f2) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.f2), t + o.dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(o.vol || 0.2, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
    osc.connect(g); g.connect(o.music ? musicGain : sfxGain);
    osc.start(t); osc.stop(t + o.dur + 0.05);
  }

  function noise(o) {
    if (!ctx || !enabled) return;
    var t = ctx.currentTime + (o.delay || 0);
    var src = ctx.createBufferSource(); src.buffer = noiseBuf;
    var f = ctx.createBiquadFilter(); f.type = o.filter || "lowpass";
    f.frequency.setValueAtTime(o.f || 1200, t);
    if (o.f2) f.frequency.exponentialRampToValueAtTime(o.f2, t + o.dur);
    var g = ctx.createGain();
    g.gain.setValueAtTime(o.vol || 0.3, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
    src.connect(f); f.connect(g); g.connect(sfxGain);
    src.start(t); src.stop(t + o.dur + 0.05);
  }

  // Ambient synth loop: bass + arpeggio, generated live.
  var bass = [55, 55, 65.41, 49];
  var arp = [220, 261.63, 329.63, 392, 329.63, 261.63, 440, 392];
  function scheduleMusic() {
    if (!ctx) return;
    var stepDur = 0.16 - intensity * 0.03;
    while (nextNoteTime < ctx.currentTime + 0.25) {
      var s = musicStep % 16;
      var bar = Math.floor(musicStep / 16) % 4;
      if (enabled) {
        var t = Math.max(nextNoteTime, ctx.currentTime);
        var b = ctx.createOscillator(), bg = ctx.createGain();
        b.type = "triangle"; b.frequency.value = bass[bar];
        bg.gain.setValueAtTime(0.0001, t); bg.gain.exponentialRampToValueAtTime(0.5, t + 0.02); bg.gain.exponentialRampToValueAtTime(0.0001, t + stepDur * 1.8);
        b.connect(bg); bg.connect(musicGain); b.start(t); b.stop(t + stepDur * 2);
        var a = ctx.createOscillator(), ag = ctx.createGain();
        a.type = s % 4 === 0 ? "square" : "sawtooth";
        a.frequency.value = arp[(s + bar * 2) % arp.length] * (intensity > 0.6 ? 1.0 : 1.0);
        ag.gain.setValueAtTime(0.0001, t); ag.gain.exponentialRampToValueAtTime(0.12 + intensity * 0.08, t + 0.01); ag.gain.exponentialRampToValueAtTime(0.0001, t + stepDur * 0.9);
        a.connect(ag); ag.connect(musicGain); a.start(t); a.stop(t + stepDur);
        if (s % 4 === 2) {
          var h = ctx.createBufferSource(); h.buffer = noiseBuf;
          var hf = ctx.createBiquadFilter(); hf.type = "highpass"; hf.frequency.value = 6000;
          var hg = ctx.createGain(); hg.gain.setValueAtTime(0.08, t); hg.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
          h.connect(hf); hf.connect(hg); hg.connect(musicGain); h.start(t); h.stop(t + 0.06);
        }
      }
      nextNoteTime += stepDur;
      musicStep++;
    }
  }

  window.SFX = {
    unlock: function () { init(); },
    setEnabled: function (v) { enabled = v; if (master) master.gain.setTargetAtTime(v ? 0.8 : 0, ctx.currentTime, 0.02); },
    isEnabled: function () { return enabled; },
    shoot: function () { tone({ type: "square", f: 880, f2: 420, dur: 0.08, vol: 0.06 }); },
    hit: function () { tone({ type: "triangle", f: 300, f2: 180, dur: 0.06, vol: 0.12 }); noise({ f: 3000, dur: 0.05, vol: 0.08, filter: "bandpass" }); },
    explode: function (big) { noise({ f: big ? 1800 : 2600, f2: 120, dur: big ? 0.55 : 0.28, vol: big ? 0.5 : 0.3 }); tone({ type: "sine", f: big ? 140 : 200, f2: 40, dur: big ? 0.5 : 0.25, vol: 0.25 }); },
    pickup: function () { tone({ type: "sine", f: 660, dur: 0.09, vol: 0.18 }); tone({ type: "sine", f: 990, dur: 0.12, vol: 0.18, delay: 0.08 }); tone({ type: "sine", f: 1320, dur: 0.16, vol: 0.16, delay: 0.16 }); },
    dash: function () { noise({ f: 800, f2: 5000, dur: 0.22, vol: 0.22, filter: "bandpass" }); tone({ type: "sawtooth", f: 200, f2: 900, dur: 0.18, vol: 0.08 }); },
    hurt: function () { tone({ type: "sawtooth", f: 220, f2: 60, dur: 0.4, vol: 0.25 }); noise({ f: 900, f2: 100, dur: 0.35, vol: 0.3 }); },
    wave: function () { tone({ type: "triangle", f: 440, dur: 0.15, vol: 0.15 }); tone({ type: "triangle", f: 554, dur: 0.15, vol: 0.15, delay: 0.12 }); tone({ type: "triangle", f: 659, dur: 0.3, vol: 0.18, delay: 0.24 }); },
    click: function () { tone({ type: "sine", f: 700, f2: 1000, dur: 0.07, vol: 0.12 }); },
    over: function () { tone({ type: "triangle", f: 392, dur: 0.3, vol: 0.2 }); tone({ type: "triangle", f: 311, dur: 0.3, vol: 0.2, delay: 0.25 }); tone({ type: "triangle", f: 233, dur: 0.7, vol: 0.22, delay: 0.5 }); },
    startMusic: function () { init(); if (!ctx || musicTimer) return; nextNoteTime = ctx.currentTime + 0.05; musicTimer = setInterval(scheduleMusic, 60); },
    stopMusic: function () { if (musicTimer) { clearInterval(musicTimer); musicTimer = null; } },
    setIntensity: function (v) { intensity = Math.max(0, Math.min(1, v)); }
  };
})();
