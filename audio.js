/* Nightjar Lagoon (Babylon.js) - sound made in the browser: wind, water, bird calls, slow generative music. No audio files. */
(function () {
  'use strict';
  var NL = window.NL = window.NL || {};
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
var Snd = {
  c: null, nat: null, mus: null, master: null, nb: null, wind: null, water: null, natOn: false, musOn: false, vol: 0.6,
  ct: 3, pt: 0, mt: 5, deg: 0, root: 261.63, sc: [0, 2, 4, 7, 9],
  init: function () {
    if (this.c) return;
    var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    try {
      var c = new AC(), sr = c.sampleRate, n = sr * 2, buf = c.createBuffer(1, n, sr), d = buf.getChannelData(0), last = 0, i, j, ch;
      for (i = 0; i < n; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.5; }
      var master = c.createGain(); master.gain.value = this.vol * 1.7;
      var comp = c.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 3;
      master.connect(comp); comp.connect(c.destination);
      var rl = Math.floor(sr * 3), ir = c.createBuffer(2, rl, sr); /* soft hall reverb */
      for (ch = 0; ch < 2; ch++) { var dd = ir.getChannelData(ch); for (j = 0; j < rl; j++) dd[j] = (Math.random() * 2 - 1) * Math.pow(1 - j / rl, 2.4); }
      var conv = c.createConvolver(); conv.buffer = ir; var rv = c.createGain(); rv.gain.value = 0.55; conv.connect(rv); rv.connect(master);
      var dl = c.createDelay(2), fb = c.createGain(), lp = c.createBiquadFilter(); /* gentle echo for the music */
      dl.delayTime.value = 0.47; fb.gain.value = 0.32; lp.type = 'lowpass'; lp.frequency.value = 2000;
      dl.connect(lp); lp.connect(fb); fb.connect(dl); lp.connect(master);
      var nat = c.createGain(), mus = c.createGain(), s1 = c.createGain(), s2 = c.createGain(), s3 = c.createGain();
      nat.gain.value = 0; mus.gain.value = 0; s1.gain.value = 0.3; s2.gain.value = 0.6; s3.gain.value = 0.28;
      nat.connect(master); nat.connect(s1); s1.connect(conv);
      mus.connect(master); mus.connect(s2); s2.connect(conv); mus.connect(s3); s3.connect(dl);
      var loop = function (freq) { var s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = buf; s.loop = true; f.type = 'lowpass'; f.frequency.value = freq; g.gain.value = 0; s.connect(f); f.connect(g); g.connect(nat); s.start(); return g; };
      this.wind = loop(380); this.water = loop(700);
      this.nb = buf; this.master = master; this.nat = nat; this.mus = mus; this.c = c;
    } catch (e) { this.c = null; }
  },
  fade: function (g, v) { try { g.gain.setTargetAtTime(v, this.c.currentTime, 0.4); if (v && this.c.state === 'suspended') this.c.resume(); } catch (e) {} },
  setNature: function (on) { this.init(); if (!this.c) return; this.natOn = on; this.fade(this.nat, on ? 1 : 0); },
  setMusic: function (on) { this.init(); if (!this.c) return; this.musOn = on; this.fade(this.mus, on ? 1 : 0); },
  setVol: function (v) { this.vol = v; if (this.c) try { this.master.gain.setTargetAtTime(v * 1.7, this.c.currentTime, 0.1); } catch (e) {} },
  start: function () { this.setNature(true); this.setMusic(true); },
  /* pentatonic scales: the day/dusk ones share the same notes, so changes of mood are smooth */
  setMode: function (night) {
    if (night < 0.35) { this.root = 261.63; this.sc = [0, 2, 4, 7, 9]; }
    else if (night < 0.7) { this.root = 220; this.sc = [0, 3, 5, 7, 10]; }
    else { this.root = 174.61; this.sc = [0, 2, 5, 7, 9]; }
  },
  fr: function (deg) { var L = this.sc.length, oct = Math.floor(deg / L), k = ((deg % L) + L) % L; return this.root * Math.pow(2, (this.sc[k] + 12 * oct) / 12); },
  tick: function (dt, night) {
    if (!this.c || (!this.natOn && !this.musOn)) return;
    var t = this.c.currentTime;
    this.setMode(night);
    try {
      if (this.natOn) {
        this.wind.gain.setTargetAtTime(0.014 + Math.abs(NL.S.wind) * 0.035, t, 0.6);
        this.water.gain.setTargetAtTime(0.010 + 0.006 * Math.sin(NL.S.time * 0.7), t, 0.6);
        this.ct -= dt; if (this.ct <= 0) { this.ct = 5 + Math.random() * 8; this.call(night); } /* a call every 5-13 s */
      }
      if (this.musOn) {
        this.pt -= dt; if (this.pt <= 0) { this.pt = 15 + Math.random() * 9; this.pad(); } /* slow chords with quiet gaps */
        this.mt -= dt; if (this.mt <= 0) { this.mt = 6 + Math.random() * 10; this.melody(); } /* short phrases, long silences */
      }
    } catch (e) {}
  },
  padNote: function (f, t, dur, gain) {
    var c = this.c, i, o, g = c.createGain(), lp = c.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 700;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 3.5); g.gain.linearRampToValueAtTime(gain, t + dur - 5); g.gain.linearRampToValueAtTime(0, t + dur);
    lp.connect(g); g.connect(this.mus);
    for (i = 0; i < 2; i++) { o = c.createOscillator(); o.type = 'triangle'; o.frequency.value = f; o.detune.value = i ? 7 : -7; o.connect(lp); o.start(t); o.stop(t + dur + 0.1); }
  },
  pad: function () {
    var t = this.c.currentTime + 0.05, d = [0, 2, 3, 1][this.deg++ % 4];
    this.padNote(this.fr(d) * 0.5, t, 13, 0.016); this.padNote(this.fr(d + 2) * 0.5, t, 13, 0.016); this.padNote(this.fr(d + 4), t, 13, 0.012);
  },
  pluck: function (f, t, gain) { /* soft bell / kalimba-like note */
    var c = this.c, g = c.createGain(), g2 = c.createGain(), o = c.createOscillator(), o2 = c.createOscillator();
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0008, t + 2.8);
    o.type = 'sine'; o.frequency.value = f; o2.type = 'sine'; o2.frequency.value = f * 2.001; g2.gain.value = 0.22;
    o.connect(g); o2.connect(g2); g2.connect(g); g.connect(this.mus); o.start(t); o2.start(t); o.stop(t + 3); o2.stop(t + 3);
  },
  melody: function () {
    var t = this.c.currentTime + 0.05, n = 1 + (Math.random() < 0.55 ? 1 + Math.floor(Math.random() * 2) : 0), deg = 5 + Math.floor(Math.random() * 6), st = Math.random() < 0.5 ? 1 : -1, i;
    for (i = 0; i < n; i++) this.pluck(this.fr(deg + i * st * (Math.random() < 0.6 ? 1 : 2)), t + i * 0.55, 0.05);
  },
  note: function (f0, f1, t, dur, gain, pan, vib) { /* one smooth whistled note with a little vibrato */
    var c = this.c, o = c.createOscillator(), g = c.createGain(), p = c.createStereoPanner ? c.createStereoPanner() : null, l, lg;
    o.type = 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    if (vib) { l = c.createOscillator(); lg = c.createGain(); l.frequency.value = 6 + Math.random() * 3; lg.gain.value = vib; l.connect(lg); lg.connect(o.frequency); l.start(t); l.stop(t + dur + 0.05); }
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + Math.min(0.03, dur * 0.3)); g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    o.connect(g); if (p) { p.pan.value = pan; g.connect(p); p.connect(this.nat); } else g.connect(this.nat);
    o.start(t); o.stop(t + dur + 0.03);
  },
  call: function (night) {
    var t = this.c.currentTime + 0.05, r = Math.random(), pan = Math.random() * 1.6 - 0.8, f = 2300 + Math.random() * 900, dir = Math.random() < 0.5 ? 1 : -1, i;
    if (night > 0.65 || (night > 0.35 && r < 0.3)) { /* owl */
      if (r < 0.75) { this.note(310, 270, t, 0.4, 0.06, pan, 3); this.note(310, 260, t + 0.75, 0.3, 0.05, pan, 3); this.note(295, 235, t + 1.15, 0.45, 0.05, pan, 3); }
      return;
    }
    if (r < 0.4) { for (i = 0; i < 3; i++) this.note(f * (1 + 0.14 * i * dir), f * (1 + 0.14 * (i + 0.8) * dir), t + i * 0.27, 0.19, 0.028, pan, 25); }
    else if (r < 0.75) { for (i = 0; i < 9; i++) this.note(i % 2 ? f * 1.12 : f, i % 2 ? f : f * 1.12, t + i * 0.085, 0.06, 0.017, pan, 0); }
    else { this.note(f, f * 1.25, t, 0.09, 0.028, pan, 0); this.note(f * 1.1, f * 1.4, t + 0.14, 0.1, 0.028, pan, 0); }
  },
  splash: function () { /* soft plop */
    if (!this.c || !this.natOn) return;
    try {
      var c = this.c, t = c.currentTime, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), o = c.createOscillator(), og = c.createGain();
      s.buffer = this.nb; f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 0.7; g.gain.setValueAtTime(0.07, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
      s.connect(f); f.connect(g); g.connect(this.nat); s.start(t); s.stop(t + 0.4);
      o.type = 'sine'; o.frequency.setValueAtTime(520, t); o.frequency.exponentialRampToValueAtTime(180, t + 0.18); og.gain.setValueAtTime(0.04, t); og.gain.exponentialRampToValueAtTime(0.0005, t + 0.2);
      o.connect(og); og.connect(this.nat); o.start(t); o.stop(t + 0.22);
    } catch (e) {}
  }
};
  NL.Snd = Snd;
})();
