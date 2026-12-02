/* Nightjar Lagoon (Babylon.js) - bird behaviour: paths, steering, dives, hunting, perching. No rendering in here. */
(function () {
  'use strict';
  var NL = window.NL = window.NL || {};
  NL.fx = NL.fx || {};
  ['splash', 'dust', 'ripple', 'changed', 'followed'].forEach(function (k) { if (!NL.fx[k]) NL.fx[k] = function () {}; });
  var S = NL.S = NL.S || {};
  S.hour = 18.6; S.auto = false; S.wind = 0.3; S.time = 0; S.mode = 2; S.yawOff = 0; S.pitchOff = 0; S.dist = 11; S.count = 6; S.paused = false;
  var baits = NL.baits = [];
var cl = function (v, a, b) { return v < a ? a : v > b ? b : v; };
var lerp = function (a, b, t) { return a + (b - a) * t; };
var sm = function (t) { return t * t * (3 - 2 * t); };
function V(x, y, z) { return { x: x, y: y, z: z }; }
function add(a, b) { return V(a.x + b.x, a.y + b.y, a.z + b.z); }
function sub(a, b) { return V(a.x - b.x, a.y - b.y, a.z - b.z); }
function mul(a, s) { return V(a.x * s, a.y * s, a.z * s); }
function dot(a, b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
function crs(a, b) { return V(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x); }
function len(a) { return Math.sqrt(dot(a, a)); }
function nrm(a) { return mul(a, 1 / (len(a) || 1)); }
function mixV(a, b, t) { return V(lerp(a.x, b.x, t), lerp(a.y, b.y, t), lerp(a.z, b.z, t)); }
/* ---- Catmull-Rom loop ---- */
function cat(p0, p1, p2, p3, t) {
  var t2 = t * t, t3 = t2 * t;
  function f(a, b, c, d) { return 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3); }
  return V(f(p0.x, p1.x, p2.x, p3.x), f(p0.y, p1.y, p2.y, p3.y), f(p0.z, p1.z, p2.z, p3.z));
}
function buildPath(c) {
  var n = c.length, pts = [], i, s, tot = 0;
  for (i = 0; i < n; i++) for (s = 0; s < 12; s++) pts.push(cat(c[(i + n - 1) % n], c[i], c[(i + 1) % n], c[(i + 2) % n], s / 12));
  for (i = 0; i < pts.length; i++) tot += len(sub(pts[(i + 1) % pts.length], pts[i]));
  return { pts: pts, step: tot / pts.length };
}
function samp(pa, d) {
  var n = pa.pts.length; d = ((d % n) + n) % n;
  var i = d | 0;
  return mixV(pa.pts[i], pa.pts[(i + 1) % n], d - i);
}

var SP = [
  { n: 'Barn Owl', b: '#ded3c0', w: '#9c8f7c', a: '#c9bda9', sc: 1.1, sp: 9.5, fh: 2.3, st: 's', bk: [0.05, '#cfc3a8', 0.02] },
  { n: 'Swallow', b: '#2c3d5c', w: '#1b2740', a: '#c25b46', sc: 0.7, sp: 17, fh: 5.4, st: 'd', bk: [0.06, '#111111', 0] },
  { n: 'Grey Heron', b: '#b7c3cc', w: '#66757f', a: '#2b2f36', sc: 1.45, sp: 8.5, fh: 1.7, st: 's', bk: [0.34, '#d9b04a', 0], nk: 0.3, ll: 1 },
  { n: 'Golden Eagle', b: '#6b4a2f', w: '#452f1d', a: '#d9b271', sc: 1.55, sp: 10.5, fh: 1.5, st: 's', bk: [0.13, '#e6c14a', 0.05], nk: 0.05 },
  { n: 'Kingfisher', b: '#2f83b8', w: '#1d5c8a', a: '#f0a24a', sc: 0.6, sp: 15, fh: 5.8, st: 'd', bk: [0.26, '#141414', 0] },
  { n: 'Cardinal', b: '#bb332c', w: '#8c231f', a: '#2a2320', sc: 0.66, sp: 12.5, fh: 4.5, st: 'd', bk: [0.08, '#e0a040', 0.01] },
  { n: 'Raven', b: '#1b1c22', w: '#101116', a: '#3a3f4d', sc: 1.05, sp: 13.5, fh: 3.4, st: 'd', bk: [0.15, '#0a0a0c', 0.03] },
  { n: 'Flamingo', b: '#ef9aa8', w: '#e07b8c', a: '#f6d3d8', sc: 1.2, sp: 8.5, fh: 2.0, st: 's', bk: [0.17, '#f3d0d4', 0.03], nk: 0.36, ll: 1 },
  { n: 'Osprey', b: '#d9d3c6', w: '#6d5b45', a: '#2b3a4a', sc: 1.15, sp: 11.5, fh: 2.1, st: 's', bk: [0.11, '#222222', 0.04], nk: 0.05 },
  { n: 'Nightjar', b: '#8a7566', w: '#5b4b40', a: '#e8d9c4', sc: 0.8, sp: 12, fh: 3.2, st: 'd', bk: [0.07, '#3a2e26', 0] }
];
var birds = [], followIdx = -1;
var KIND = { 'Barn Owl': 'spiral', 'Swallow': 'figure8', 'Grey Heron': 'skim', 'Golden Eagle': 'soar', 'Kingfisher': 'skim',
             'Cardinal': 'wander', 'Raven': 'wander', 'Flamingo': 'sweep', 'Osprey': 'dive', 'Nightjar': 'figure8' };
function genCtrl(kind) {
  var c = [], n = 16, i, t, a, x, y, z, q, rr, xr, dir = Math.random() < .5 ? -1 : 1;
  var ox = (Math.random() - .5) * 16, oz = (Math.random() - .5) * 16, p0 = Math.random() * 6.283;
  var rx = 14 + Math.random() * 10, rz = 9 + Math.random() * 8, R = 24 + Math.random() * 10, ca = Math.cos(p0), sa = Math.sin(p0);
  for (i = 0; i < n; i++) {
    t = i / n; a = dir * t * 6.2832 + p0;
    if (kind === 'soar') { x = Math.cos(a) * R; z = Math.sin(a) * R; y = 17 + Math.sin(t * 12.57) * 3 + Math.random() * 2; }
    else if (kind === 'figure8') { x = Math.sin(a) * R * .85; z = Math.sin(2 * a) * R * .45; y = 10 + Math.sin(a * 2) * 3 + Math.random() * 2; }
    else if (kind === 'skim') { x = Math.cos(a) * rx; z = Math.sin(a) * rz; y = 3 + Math.random() * 2.5; }
    else if (kind === 'sweep') { x = Math.cos(a) * R * 1.1; z = Math.sin(a) * rz * .8; y = 12 + Math.sin(t * 6.283 + p0) * 3; }
    else if (kind === 'dive') { x = Math.cos(a) * R * .8; z = Math.sin(a) * R * .6; y = 11 + Math.sin(t * 18.85) * 8; }
    else if (kind === 'spiral') { rr = 10 + (Math.sin(t * 6.283) * .5 + .5) * 22; x = Math.cos(a) * rr; z = Math.sin(a) * rr; y = 8 + (Math.sin(t * 6.283 + 1) * .5 + .5) * 12; }
    else { q = 10 + Math.random() * 26; x = Math.cos(a + Math.random()) * q; z = Math.sin(a + Math.random()) * q; y = 7 + Math.random() * 14; }
    if (kind === 'skim' || kind === 'sweep' || kind === 'figure8') { xr = x * ca - z * sa; z = x * sa + z * ca; x = xr; }
    c.push(V(ox + x, Math.max(2.5, y), oz + z));
  }
  return c;
}
function makeBird(sp, i) {
  var p = NL.PERCH[i % NL.PERCH.length], ctrl = [V(0, 20, 0), V(18, 15, -8), V(25, 13, 10), V(10, 18, 21), V(p.x, 17, p.z), V(-14, 15, 17), V(-24, 14, -2), V(-12, 16, -18)], k;
  for (k = 0; k < ctrl.length; k++) { ctrl[k].x += (Math.random() - .5) * 3; ctrl[k].y += (Math.random() - .5) * 2.5; ctrl[k].z += (Math.random() - .5) * 3; }
  var rs = 0.72 + Math.random() * 0.5, dy = (Math.random() - .5) * 5;
  for (k = 0; k < ctrl.length; k++) { ctrl[k].x *= rs; ctrl[k].z *= rs; ctrl[k].y += dy; }
  var perch = V(p.x, p.y + NL.POST_H + (sp.ll ? 0.5 : 0.2) * sp.sc * 1.9, p.z); /* feet rest on the post top */
  return { sp: sp, idx: i, name: sp.n + ' ' + (i + 1), idleT: 1 + Math.random() * 4, idle: null, actCD: 4 + Math.random() * 6, act: null, carry: null, carryT: 0, dip: 0, tuck: 0, spin: 0, stretch: 0, pos: perch, perch: perch, vel: V(0, 0, 0), fwd: V(0, 0, 1),
    yaw: Math.atan2(p.x, p.z) + (Math.random() - .5), bank: 0, kind: KIND[sp.n] || 'wander', path: buildPath(genCtrl(KIND[sp.n] || 'wander')), nextRe: 35 + Math.random() * 35, pd: ((i * 0.61803) % 1) * 96,
    state: 'perched', t: 0, ph: Math.random() * 6.28, amp: -1, rate: sp.fh, glide: false, gt: 0, fold: 1,
    speed: sp.sp * (0.9 + Math.random() * .25), dist: 0, trail: [], tt: 0 };
}
function buildFlock(n) {
  birds = []; followIdx = -1; bugs.length = 0;
  for (var i = 0; i < n; i++) birds.push(makeBird(SP[i % SP.length], i));
  NL.birds = birds; NL.fx.changed();
}
function launchBird(b, delay) {
  if (b.state !== 'perched') return;
  if (delay > 0) { setTimeout(function () { launchBird(b, 0); }, delay * 1000); return; }
  b.state = 'takeoff'; b.t = 0; b.idle = null; b.dip = 0; b.stretch = 0; b.actCD = 4 + Math.random() * 6; b.from = mixV(b.pos, b.pos, 0);
  b.to = samp(b.path, b.pd); b.to.y = 14; b.vel = V(0, 0, 0); NL.fx.changed();
}
function returnBird(b) {
  if (b.state !== 'flight' && b.state !== 'takeoff') return;
  cancelAct(b); b.state = 'return'; b.t = 0; b.rt = V(b.perch.x, b.perch.y + 7, b.perch.z);
}
function launchAll() { birds.forEach(function (b, i) { launchBird(b, i * 0.24); }); }
function returnAll() { birds.forEach(returnBird); }
function followBird(b) {
  followIdx = b.idx; if (b.state === 'perched') launchBird(b, 0);
  S.mode = 0; S.yawOff = 0; S.pitchOff = 0; NL.fx.followed(b);
}

/* ================= ACTIONS ================= */
var bugs = [];
var ACTS = { 'Kingfisher': ['plunge', 'plunge', 'hunt'], 'Osprey': ['plunge', 'skim'], 'Swallow': ['hunt', 'hunt', 'roll'], 'Nightjar': ['hunt', 'hover'],
  'Cardinal': ['hover', 'hunt'], 'Raven': ['roll', 'tumble', 'hover'], 'Golden Eagle': ['stoop', 'stoop', 'roll'], 'Barn Owl': ['pounce', 'hover'],
  'Grey Heron': ['skim', 'plunge'], 'Flamingo': ['skim'] };
var LABEL = { plunge: 'diving for fish', stoop: 'stooping on prey', pounce: 'pouncing', hunt: 'hunting insects', roll: 'barrel roll',
  tumble: 'tumbling', hover: 'hovering', skim: 'skimming the lake' };
function cp(v) { return V(v.x, v.y, v.z); }
function actText(b) { return b.act ? ' · ' + b.act.label : (b.idle ? ' · ' + b.idle.label : (b.carry ? ' · carrying ' + b.carry : '')); }
function addRipple(x, z, age) { NL.fx.ripple(x, z, age || 0); }
function splash(x, z, big) { NL.fx.splash(x, z, !!big); }
function dust(T) { NL.fx.dust(T); }
function nearestPd(b) { var bi = 0, bd = 1e9, q, d; for (q = 0; q < b.path.pts.length; q++) { d = len(sub(b.path.pts[q], b.pos)); if (d < bd) { bd = d; bi = q; } } return bi; }
function bez(a, c, b, u) { return c ? mixV(mixV(a, c, u), mixV(c, b, u), u) : mixV(a, b, u); }
function lakePt(r0, r1) { var a = Math.random() * 6.283, r = r0 + Math.random() * (r1 - r0); return V(Math.cos(a) * r, 0, Math.sin(a) * r); }
function killBug(a) { if (a.bug) { var i = bugs.indexOf(a.bug); if (i >= 0) bugs.splice(i, 1); a.bug = null; } }
function cancelAct(b) { if (b.act) { killBug(b.act); b.act = null; } b.hide = false; b.spin = 0; b.tuck = 0; }
function endAct(b) { killBug(b.act); b.act = null; b.hide = false; b.spin = 0; b.tuck = 0; b.pd = nearestPd(b); }
function spawnBug(a, b) {
  var f = nrm(V(b.fwd.x, 0, b.fwd.z));
  var p = V(b.pos.x + f.x * 12 + (Math.random() - .5) * 6, cl(b.pos.y + (Math.random() - .5) * 6, 2.5, 16), b.pos.z + f.z * 12 + (Math.random() - .5) * 6);
  a.bug = { pos: p, h: Math.random() * 6.28, ht: 0, y: p.y }; bugs.push(a.bug);
}
function startAct(b) {
  var list = ACTS[b.sp.n]; if (!list) return;
  var kind = list[Math.floor(Math.random() * list.length)], sp = b.sp, p0 = cp(b.pos), fw = nrm(V(b.fwd.x, 0, b.fwd.z));
  var segs = [], act = { kind: kind, label: LABEL[kind], segs: segs, i: 0, t: 0, rt: 0 }, T, E, dir, dist;
  if (kind === 'plunge' || kind === 'stoop' || kind === 'pounce') {
    var water = kind === 'plunge', ang = Math.random() * 6.283;
    T = water ? lakePt(3, 20) : V(Math.cos(ang) * 29, NL.height(Math.cos(ang) * 29, Math.sin(ang) * 29) + 0.2, Math.sin(ang) * 29);
    dist = len(sub(T, p0)); dir = nrm(V(T.x - p0.x, 0, T.z - p0.z));
    var spd = sp.sp * (kind === 'stoop' ? 2.6 : kind === 'pounce' ? 1.4 : 2.0);
    var tk = kind === 'stoop' ? 1 : kind === 'pounce' ? 0.3 : sp.n === 'Kingfisher' ? 0.9 : sp.n === 'Osprey' ? 0.5 : 0.25;
    segs.push({ a: p0, c: V((p0.x + T.x) / 2, Math.max(p0.y, 8) * 0.85 + 2, (p0.z + T.z) / 2), b: T, d: Math.max(1.2, dist / spd), e: 'in', tuck: tk, dip: water && sp.n !== 'Osprey' ? 1 : 0.4, amp: 0.1 });
    segs.push({ a: T, b: T, d: water ? (sp.n === 'Kingfisher' ? 0.35 : 0.2) : 0.3, hide: water && sp.n === 'Kingfisher', tuck: 0.3,
      on: function () { if (water) splash(T.x, T.z, sp.n === 'Osprey'); else dust(T); },
      off: function (bb) { if (Math.random() < 0.85) { bb.carry = water ? 'fish' : 'mouse'; bb.carryT = 7; } } });
    E = V(T.x + dir.x * 14, Math.max(p0.y, 10), T.z + dir.z * 14);
    segs.push({ a: T, c: V(T.x + dir.x * 4, T.y + 4, T.z + dir.z * 4), b: E, d: 1.9, e: 'out', amp: 0.95, rate: 1.7 });
  } else if (kind === 'skim') {
    var a1 = Math.atan2(p0.z, p0.x), a2 = a1 + Math.PI + (Math.random() - .5) * .7;
    var A = V(Math.cos(a1) * 21, 1.1, Math.sin(a1) * 21), Bp = V(Math.cos(a2) * 19, 1.1, Math.sin(a2) * 19), dB = nrm(sub(Bp, A));
    segs.push({ a: p0, c: V((p0.x + A.x) / 2, Math.max(2.5, p0.y * 0.4), (p0.z + A.z) / 2), b: A, d: Math.max(1.4, len(sub(A, p0)) / (sp.sp * 1.3)), e: 'io', dip: 0.2, amp: 0.3 });
    segs.push({ a: A, b: Bp, d: len(sub(Bp, A)) / (sp.sp * 0.85), e: 'lin', dip: 1, amp: 0.12, rate: 0.6, ripple: 0.28 });
    segs.push({ a: Bp, c: V(Bp.x + dB.x * 5, 4, Bp.z + dB.z * 5), b: V(Bp.x + dB.x * 14, 12, Bp.z + dB.z * 14), d: 2, e: 'out', amp: 0.9, rate: 1.5 });
  } else if (kind === 'hunt') {
    act.hunt = true; act.left = 1 + Math.floor(Math.random() * 3); act.state = 'chase'; spawnBug(act, b);
  } else if (kind === 'roll') {
    var L = sp.sp * (sp.sc > 1 ? 1.8 : 1.4), turns = sp.n === 'Swallow' ? 2 : 1;
    segs.push({ a: p0, b: V(p0.x + b.fwd.x * L, Math.max(4, p0.y + b.fwd.y * L), p0.z + b.fwd.z * L), d: 1.3 + turns * 0.3, e: 'lin', roll: turns, amp: 0.7 });
  } else if (kind === 'tumble') {
    var dn = V(p0.x + fw.x * 8, Math.max(3.5, p0.y - 5), p0.z + fw.z * 8);
    segs.push({ a: p0, c: V(p0.x + fw.x * 5, p0.y, p0.z + fw.z * 5), b: dn, d: 1.5, e: 'in', tuck: 0.7, roll: 1.5, amp: 0.1 });
    segs.push({ a: dn, c: V(dn.x + fw.x * 4, dn.y - 0.5, dn.z + fw.z * 4), b: V(dn.x + fw.x * 12, Math.min(p0.y, dn.y + 4), dn.z + fw.z * 12), d: 1.6, e: 'out', amp: 0.9, rate: 1.4 });
  } else if (kind === 'hover') {
    var br = V(p0.x + fw.x * 4, p0.y, p0.z + fw.z * 4);
    segs.push({ a: p0, b: br, d: 0.9, e: 'out', amp: 0.8, rate: 1.6 });
    segs.push({ a: br, b: br, d: 2.5 + Math.random() * 2.5, hov: true, peck: sp.n === 'Cardinal', amp: 0.8, rate: 2.4 });
    segs.push({ a: br, b: V(br.x + fw.x * 8, br.y, br.z + fw.z * 8), d: 1.1, e: 'in', amp: 0.9, rate: 1.6 });
  }
  b.act = act;
}
function huntStep(b, a, dt) {
  var bug = a.bug, sp = b.sp, pf;
  a.t += dt;
  if (a.state === 'eat') { /* gulp */
    a.et -= dt; b.dip = Math.max(0, Math.sin(a.et * 18)) * 0.8;
    if (b.pos.y < 2.2 && b.vel.y < 0) b.vel.y = 0;
    b.pos = add(b.pos, mul(b.vel, dt)); b.vel = mul(b.vel, 1 - cl(dt * 0.5, 0, 1));
    b.amp = 0.6; b.ph += dt * sp.fh * 6.283;
    if (a.et <= 0) { if (a.left > 0) { a.state = 'chase'; a.t = 0; spawnBug(a, b); } else endAct(b); }
    return;
  }
  bug.ht -= dt;
  if (bug.ht <= 0) { bug.ht = 0.25 + Math.random() * 0.4; bug.h += (Math.random() - .5) * 3.2; bug.y += (Math.random() - .5) * 2.5; }
  bug.y = cl(bug.y, 2, 17);
  bug.pos.x += Math.cos(bug.h) * 5 * dt; bug.pos.z += Math.sin(bug.h) * 5 * dt; bug.pos.y = lerp(bug.pos.y, bug.y, cl(dt * 3, 0, 1));
  if (bug.pos.x * bug.pos.x + bug.pos.z * bug.pos.z > 1764) bug.h = Math.atan2(-bug.pos.z, -bug.pos.x);
  var to = sub(bug.pos, b.pos), dd = len(to);
  b.vel = mixV(b.vel, mul(nrm(to), b.speed * 1.25), cl(dt * 3.5, 0, 1));
  pf = b.fwd; b.pos = add(b.pos, mul(b.vel, dt)); if (b.pos.y < 2) b.pos.y = 2;
  b.fwd = nrm(mixV(b.fwd, nrm(b.vel), cl(dt * 6, 0, 1)));
  bankTo(b, pf, dt, 0.9);
  b.amp = lerp(b.amp < 0 ? 0.8 : b.amp, 0.8, 1 - Math.exp(-dt * 8)); b.glide = false; b.tuck = 0; b.dip = lerp(b.dip || 0, 0, cl(dt * 6, 0, 1)); b.ph += dt * sp.fh * 1.3 * 6.283;
  if (dd < 1.4) { killBug(a); a.left--; a.state = 'eat'; a.et = 0.7; }
  else if (a.t > 7) endAct(b);
}
function runAct(b, dt) {
  var a = b.act, sg, u, ue, np;
  if (a.hunt) { huntStep(b, a, dt); return; }
  sg = a.segs[a.i];
  if (!sg) { endAct(b); return; }
  if (!sg.began) { sg.began = 1; a.t = 0; a.rt = 0; if (sg.on) sg.on(b); }
  a.t += dt; u = cl(a.t / sg.d, 0, 1);
  ue = sg.e === 'in' ? Math.pow(u, 1.6) : sg.e === 'out' ? 1 - Math.pow(1 - u, 1.8) : sg.e === 'io' ? sm(u) : u;
  np = bez(sg.a, sg.c || null, sg.b, ue);
  if (sg.hov) np = V(np.x + Math.sin(a.t * 2.3) * 0.25, np.y + Math.sin(a.t * 3.1) * 0.18, np.z + Math.cos(a.t * 1.9) * 0.25);
  if (dt > 0) b.vel = mul(sub(np, b.pos), 1 / dt);
  b.pos = np;
  if (len(b.vel) > 1) b.fwd = nrm(mixV(b.fwd, nrm(b.vel), cl(dt * 6, 0, 1)));
  b.tuck = sg.tuck || 0;
  b.dip = lerp(b.dip || 0, sg.peck ? Math.max(0, Math.sin(a.t * 8)) * 0.9 : (sg.dip || 0), cl(dt * 8, 0, 1));
  b.hide = !!sg.hide; b.spin = sg.roll ? sg.roll * 6.2832 * ue : 0;
  b.bank = lerp(b.bank, 0, cl(dt * 4, 0, 1));
  var aT2 = sg.amp != null ? sg.amp : 0.9; b.amp = lerp(b.amp < 0 ? aT2 : b.amp, aT2, 1 - Math.exp(-dt * 8)); b.glide = aT2 < 0.2;
  b.ph += dt * (sg.rate || 1.5) * b.sp.fh * 6.283;
  if (sg.ripple) { a.rt -= dt; if (a.rt <= 0) { a.rt = sg.ripple; addRipple(b.pos.x, b.pos.z, 0); } }
  if (u >= 1) { if (sg.off) sg.off(b); a.i++; }
}

function bankTo(b, pf, dt, g) { /* lean into turns; uses angle per second, so uneven frame times do not matter */
  if (dt <= 0) return;
  var rate = dot(crs(pf, b.fwd), V(0, 1, 0)) / dt;
  b.tr = lerp(b.tr || 0, rate, 1 - Math.exp(-dt * 6));
  b.bank = lerp(b.bank, cl(b.tr * g, -0.7, 0.7), 1 - Math.exp(-dt * 3));
}
function updateBird(b, dt) {
  var sp = b.sp, i;
  if (b.state === 'perched') {
    b.idleT -= dt;
    if (!b.idle && b.idleT <= 0) { /* little perch behaviours */
      b.idleT = 3 + Math.random() * 6; var rr = Math.random();
      b.idle = rr < 0.4 ? { label: 'looking around', d: 2.2, dy: (Math.random() - .5) * 2.2 } : rr < 0.72 ? { label: 'preening', d: 2.0, dy: 0 } : { label: 'stretching wings', d: 2.4, dy: 0 };
      b.idle.t = 0; b.idle.y0 = b.yaw;
    }
    if (b.idle) {
      var I = b.idle, pu = Math.sin(cl((I.t += dt) / I.d, 0, 1) * Math.PI);
      b.yaw = I.y0 + I.dy * pu;
      b.dip = I.label === 'preening' ? pu * (0.6 + 0.4 * Math.sin(I.t * 14)) : 0;
      b.stretch = I.label === 'stretching wings' ? pu : 0;
      if (I.t >= I.d) { b.yaw = I.y0; b.idle = null; b.dip = 0; b.stretch = 0; }
    }
    b.pos = V(b.perch.x, b.perch.y + Math.sin(S.time * 1.4 + b.ph) * 0.02, b.perch.z);
    b.fwd = V(Math.sin(b.yaw), 0, Math.cos(b.yaw)); b.bank = 0;
    b.amp = b.stretch > 0.1 ? 0.35 : -1; b.ph += dt * (b.stretch > 0.1 ? 6 : 1.4); return;
  }
  if (b.state === 'takeoff') {
    b.t += dt; var u = cl(b.t / 2.1, 0, 1);
    b.pos = mixV(b.from, b.to, sm(u)); b.pos.y += Math.sin(Math.PI * u) * 5.5;
    b.fwd = nrm(sub(b.to, b.from)); b.amp = lerp(b.amp < 0 ? 0.1 : b.amp, 0.9, 1 - Math.exp(-dt * 10)); b.ph += dt * 8.5 * 6.283;
    if (u >= 1) { b.state = 'flight'; b.vel = mul(b.fwd, b.speed); }
    return;
  }
  if (b.state === 'flight' && b.act) { runAct(b, dt); }
  else if (b.state === 'flight') {
    b.actCD -= dt; if (b.actCD <= 0) { b.actCD = 9 + Math.random() * 14; startAct(b); }
    if (len(sub(samp(b.path, b.pd), b.pos)) < 10) b.pd += b.speed * dt / b.path.step * 1.1;
    b.nextRe -= dt;
    if (b.nextRe <= 0) { /* new pattern every so often, join it at the nearest point */
      b.nextRe = 35 + Math.random() * 40; b.path = buildPath(genCtrl(b.kind));
      var bi = 0, bd0 = 1e9, q;
      for (q = 0; q < b.path.pts.length; q++) { var dd = len(sub(b.path.pts[q], b.pos)); if (dd < bd0) { bd0 = dd; bi = q; } }
      b.pd = bi;
    }
    var gd = 0; while (len(sub(samp(b.path, b.pd), b.pos)) < 5 && gd++ < 12) b.pd += 0.5; /* target always a few units ahead: stable heading */
    var tgt = samp(b.path, b.pd);
    tgt = add(tgt, mul(V(Math.cos(S.wind * 1.2 + .4), 0, Math.sin(S.wind * 1.2 + .4)), S.wind * 2.4));
    var bait = null, bd = 1e9;
    for (i = 0; i < baits.length; i++) { var d = len(sub(b.pos, baits[i].pos)); if (d < bd) { bd = d; bait = baits[i]; } }
    if (bait) tgt = mixV(tgt, V(bait.pos.x, 2.5, bait.pos.z), 0.55 * Math.exp(-bait.age / 11) * cl(1 - bd / 90, 0, 1));
    var want = mul(nrm(sub(tgt, b.pos)), b.speed);
    b.vel = mixV(b.vel, want, cl(dt * 1.7, 0, 1));
    b.pos = add(b.pos, mul(b.vel, dt));
    var pf = b.fwd; b.fwd = nrm(mixV(b.fwd, nrm(b.vel), cl(dt * 4, 0, 1)));
    bankTo(b, pf, dt, 0.9);
    b.gt -= dt;
    if (b.gt <= 0) { b.glide = !b.glide; b.gt = b.glide ? (sp.st === 's' ? 3 + Math.random() * 6 : 1.2 + Math.random() * 2.4) : 1.4 + Math.random() * 2.6; }
    var aT = b.glide ? 0.08 : (sp.st === 'd' ? 0.75 : 0.55), rT = b.glide ? 0.5 : sp.fh;
    b.amp = lerp(b.amp < 0 ? aT : b.amp, aT, 1 - Math.exp(-dt * 5)); b.rate = lerp(b.rate || rT, rT, 1 - Math.exp(-dt * 5));
    b.ph += dt * b.rate * 6.283;
  } else if (b.state === 'return') {
    var w = sub(b.rt, b.pos);
    b.vel = mixV(b.vel, mul(nrm(w), b.speed * .9), cl(dt * 2, 0, 1));
    b.pos = add(b.pos, mul(b.vel, dt));
    b.fwd = nrm(mixV(b.fwd, nrm(b.vel), cl(dt * 4, 0, 1))); b.bank = lerp(b.bank, 0, cl(dt * 3, 0, 1));
    b.amp = lerp(b.amp < 0 ? 0.5 : b.amp, 0.5, 1 - Math.exp(-dt * 8)); b.ph += dt * sp.fh * 1.3 * 6.283;
    if (len(w) < 4) { b.state = 'landing'; b.t = 0; b.from = b.pos; }
  } else if (b.state === 'landing') {
    b.t += dt; var lu = cl(b.t / 2.4, 0, 1);
    b.pos = mixV(b.from, b.perch, sm(lu)); b.fwd = nrm(V(b.perch.x - b.from.x, (b.perch.y - b.from.y) * .3, b.perch.z - b.from.z));
    b.amp = lerp(b.amp < 0 ? 0.2 : b.amp, lu > 0.65 ? 0.22 : 0.7, 1 - Math.exp(-dt * 6)); b.ph += dt * 3.6 * 6.283; b.bank = lerp(b.bank, 0, cl(dt * 3, 0, 1));
    if (lu >= 1) { b.state = 'perched'; b.trail = []; NL.fx.changed(); }
  }
  if (b.state === 'flight') { var gmin = Math.max(0.3, NL.height(b.pos.x, b.pos.z) + 0.8); if (b.pos.y < gmin && !b.hide) { b.pos.y = gmin; if (b.vel.y < 0) b.vel.y = 0; } } /* never below the water or into the ground */
  if (!b.act) { b.dip = lerp(b.dip || 0, 0, cl(dt * 5, 0, 1)); b.tuck = lerp(b.tuck || 0, 0, cl(dt * 4, 0, 1)); b.spin = 0; }
  if (b.carry) { b.carryT -= dt; if (b.carryT <= 0) b.carry = null; }
  b.dist += len(b.vel) * dt;
  b.tt -= dt;
  if (b.tt <= 0) { b.tt = 0.06; b.trail.push(V(b.pos.x, b.pos.y, b.pos.z)); if (b.trail.length > 46) b.trail.shift(); }
}

  NL.sim = {
    buildFlock: buildFlock, launchAll: launchAll, returnAll: returnAll, launchBird: launchBird, returnBird: returnBird, followBird: followBird,
    update: function (dt) { for (var i = 0; i < birds.length; i++) updateBird(birds[i], dt); },
    birds: function () { return birds; }, bugs: bugs, getFollow: function () { return followIdx; }, setFollow: function (i) { followIdx = i; },
    actText: actText, SP: SP, lakePt: lakePt
  };
})();
