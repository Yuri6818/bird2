/* Nightjar Lagoon (Babylon.js) - the birds: modelled body, articulated neck, wings with a hinged arm and hand */
(function () {
  'use strict';
  var NL = window.NL = window.NL || {}, B = window.BABYLON, M = NL.mesh, clamp = NL.clamp;
  function lerp(a, b, t) { return a + (b - a) * t; }
  var TR = { /* back, belly, head traits, beak [length, colour, hook] */
    'Barn Owl': { back: '#a89a80', belly: '#f1e8d8', hs: 1.45, disc: 1, tail: 0.7 },
    'Swallow': { back: '#243558', belly: '#e0b894', fork: 1, tail: 1.1 },
    'Grey Heron': { back: '#8c9aa4', belly: '#e6ebee', tuck: 1, hs: 0.9 },
    'Golden Eagle': { back: '#5a3d26', belly: '#7d5b3b', hs: 1.0 },
    'Kingfisher': { back: '#2a76ac', belly: '#f0a24a', hs: 1.5, tail: 0.55, crest: 0.6 },
    'Cardinal': { back: '#a82a25', belly: '#c9423a', crest: 1, mask: 1, hs: 1.1 },
    'Raven': { back: '#15161b', belly: '#26272e', wedge: 1, hs: 1.15 },
    'Flamingo': { back: '#ee90a0', belly: '#f6c8d0', blk: 1 },
    'Osprey': { back: '#5f4d3a', belly: '#f4f1ea', hs: 0.95, white: 1, mask: 1 },
    'Nightjar': { back: '#6c5a4b', belly: '#c7b49e', hs: 1.1, tail: 1.1 }
  };
  var UPSIGN = (function () { var n = []; B.VertexData.ComputeNormals([0, 0, 0, 1, 0, 0, 0, 0, 1], [0, 1, 2], n); return n[1] > 0 ? 1 : -1; })();
  function shade(c, k) { return [c[0] * k, c[1] * k, c[2] * k]; }
  function addPoly(m, pts, c, up) { /* a flat polygon whose normal points up (or down) whatever order the points are given in */
    var base = m.p.length / 3, i, area = 0, n = pts.length, flip, q, r;
    for (i = 0; i < n; i++) { q = pts[i]; r = pts[(i + 1) % n]; area += q[0] * r[2] - r[0] * q[2]; }
    flip = ((area > 0 ? 1 : -1) * UPSIGN > 0) !== up;
    pts.forEach(function (p) { m.p.push(p[0], p[1], p[2]); m.c.push(c[0], c[1], c[2], 1); });
    for (i = 1; i < n - 1; i++) { if (flip) m.i.push(base, base + i + 1, base + i); else m.i.push(base, base + i, base + i + 1); }
  }
  function layer(m, pts, top, under) { pts = pts.map(function (p) { return [p[0], p[1] - 0.55 * p[2] * p[2], p[2]]; }); addPoly(m, pts, top, true); addPoly(m, pts.map(function (p) { return [p[0], p[1] - 0.004, p[2]]; }), under, false); }
  function flat(name, m, scene) { var mesh = new B.Mesh(name, scene), vd = new B.VertexData(), nrm = []; vd.positions = m.p; vd.indices = m.i; vd.colors = m.c; B.VertexData.ComputeNormals(m.p, m.i, nrm); vd.normals = nrm; vd.applyToMesh(mesh); return mesh; }
  function beakMesh(m, len, w, hook, c) { /* four-sided pointed beak along +z */
    var base = m.p.length / 3, a = [[w, w * 0.7, 0], [-w, w * 0.7, 0], [-w, -w * 0.6, 0], [w, -w * 0.6, 0]], i;
    a.forEach(function (p) { m.p.push(p[0], p[1], p[2]); m.c.push(c[0], c[1], c[2], 1); });
    m.p.push(0, -hook, len); m.c.push(c[0] * 0.8, c[1] * 0.8, c[2] * 0.8, 1);
    for (i = 0; i < 4; i++) m.i.push(base + i, base + 4, base + (i + 1) % 4);
    m.i.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }


  function sstep(a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  function loft(m, st, N, colorFn) { /* a smooth solid made of elliptical rings along z */
    var base = m.p.length / 3, k, i, a, c, u, n = st.length;
    for (k = 0; k < n; k++) for (i = 0; i < N; i++) {
      a = i / N * 6.2832; u = k / (n - 1); c = colorFn(Math.sin(a), u, Math.cos(a));
      m.p.push(st[k].x0 === undefined ? Math.cos(a) * st[k].rx : st[k].x0 + Math.cos(a) * st[k].rx, st[k].y + Math.sin(a) * st[k].ry, st[k].z); m.c.push(c[0], c[1], c[2], 1);
    }
    for (k = 0; k < n - 1; k++) for (i = 0; i < N; i++) { var a0 = base + k * N + i, a1 = base + k * N + (i + 1) % N, b0 = base + (k + 1) * N + i, b1 = base + (k + 1) * N + (i + 1) % N; m.i.push(a0, b0, a1, a1, b0, b1); }
    for (var e = 0; e < 2; e++) { var cen = m.p.length / 3, ring = base + (e ? (n - 1) * N : 0), cc = colorFn(0, e ? 1 : 0, 0); m.p.push(st[e ? n - 1 : 0].x0 || 0, st[e ? n - 1 : 0].y, st[e ? n - 1 : 0].z); m.c.push(cc[0], cc[1], cc[2], 1); for (i = 0; i < N; i++) { if (e) m.i.push(cen, ring + (i + 1) % N, ring + i); else m.i.push(cen, ring + i, ring + (i + 1) % N); } }
  }
  function droopPts(pts, k) { return pts.map(function (p) { return [p[0], p[1] - k * p[2] * p[2], p[2]]; }); } /* feather tips curve gently downward */
  function scalePoly(m, x0, w, z0, len, top, under) { layer(m, droopPts([[x0, 0.012, z0], [x0 + w, 0.012, z0], [x0 + w * 0.92, 0.012, z0 - len * 0.78], [x0 + w * 0.5, 0.012, z0 - len], [x0 + w * 0.08, 0.012, z0 - len * 0.78]], 0.9), top, under); }

  NL.makeBird3D = function (sp, idx, scene, world) {
    var t = TR[sp.n] || {}, Sc = sp.sc * 1.7, soar = sp.st === 's', rnd = M.rng(1000 + idx * 7), hx = M.hex;
    var back = hx(t.back || sp.b), belly = hx(t.belly || sp.a), wingC = hx(sp.w), accC = hx(sp.a), headC = t.white ? [0.94, 0.94, 0.9] : M.mixC(back, belly, t.disc ? 0.8 : 0.3);
    var covC = M.mixC(wingC, back, 0.5), underC = M.mixC(wingC, belly, 0.6), spanK = soar ? 1.2 : 0.92, nF = soar ? 6 : 4;
    var parts = [], root = new B.TransformNode('bird' + idx, scene), body = new B.TransformNode('body' + idx, scene); body.parent = root; body.scaling.setAll(Sc);
    function reg(mesh, mat, cast) { mesh.parent = mesh.parent || body; mesh.material = mat; mesh.isPickable = false; parts.push(mesh); if (cast !== false && NL.castShadow) NL.castShadow(mesh); if (world.mirrorList) world.mirrorList.push(mesh); return mesh; }
    var solid = new B.StandardMaterial('bm' + idx, scene); solid.specularColor = new B.Color3(0.08, 0.08, 0.08); solid.diffuseColor = new B.Color3(1, 1, 1); solid.emissiveColor = new B.Color3(0.07, 0.07, 0.08);
    var cloth = solid.clone('wm' + idx); cloth.specularColor = new B.Color3(0.02, 0.02, 0.02); cloth.backFaceCulling = true; cloth.emissiveColor = new B.Color3(0.09, 0.09, 0.1);
    var o = { root: root, body: body, parts: parts, sp: sp, Sc: Sc, fold: 1, sit: 0, nkv: null };

    /* body: a streamlined teardrop with a dark back, pale belly and a lighter breast */
    var bm = M.MB(), br = M.mixC(belly, [1, 1, 1], 0.12);
    loft(bm, [{ z: -0.31, y: 0.045, rx: 0.018, ry: 0.022 }, { z: -0.24, y: 0.05, rx: 0.05, ry: 0.05 }, { z: -0.14, y: 0.05, rx: 0.095, ry: 0.1 }, { z: -0.02, y: 0.04, rx: 0.135, ry: 0.145 },
      { z: 0.1, y: 0.045, rx: 0.14, ry: 0.15 }, { z: 0.2, y: 0.06, rx: 0.115, ry: 0.125 }, { z: 0.27, y: 0.075, rx: 0.085, ry: 0.09 }], 16,
      function (sn, u) { var tt = sstep(-0.3, 0.5, sn), c = M.mixC(M.mixC(belly, br, sstep(0.45, 0.9, u)), back, tt), v = 0.95 + rnd() * 0.1; return [c[0] * v, c[1] * v, c[2] * v]; });
    var bodyMesh = reg(M.finish('bodyMesh' + idx, bm, scene), solid); bodyMesh.receiveShadows = false;
    /* tail: a fan of feathers, hinged at the rump */
    var tm = M.MB(), i, f, tl = (t.tail || 1);
    for (f = -3; f <= 3; f++) {
      var af = Math.abs(f), ln = (t.fork ? 0.2 + af * 0.08 : (t.wedge ? 0.32 - af * 0.04 : 0.3 - af * 0.012)) * tl, x = f * 0.06, c = shade(wingC, f % 2 ? 0.85 : 0.97);
      layer(tm, [[f * 0.012 - 0.016, 0.04, 0], [f * 0.012 + 0.016, 0.04, 0], [x + 0.022, 0.035, -ln + 0.015], [x, 0.035, -ln - 0.012], [x - 0.022, 0.035, -ln + 0.015]], c, shade(underC, 0.9));
    }
    var tail = reg(flat('tail' + idx, tm, scene), cloth); tail.position.set(0, 0, -0.2); o.tail = tail;
    /* wings: shoulder -> arm (flight feathers + coverts) -> wrist -> hand (primaries) */
    var a1 = 0.36 * spanK, a2 = 0.38 * spanK;
    function wingSet(side) {
      var mount = new B.TransformNode('wing' + side + idx, scene); mount.parent = body; mount.position.set(0.1 * side, 0.07, 0.1); if (side < 0) mount.scaling.x = -1;
      var shoulder = new B.TransformNode('sh' + side + idx, scene); shoulder.parent = mount;
      var am = M.MB(), k, base, end, dx = a1 / 7;
      for (k = 0; k < 7; k++) { /* secondaries */
        base = k * dx; var ln = 0.27 - 0.05 * k / 7;
        layer(am, [[base - dx * 0.15, 0, 0], [base + dx * 1.25, 0, 0], [base + dx * 1.05, 0, -ln + 0.03], [base + dx * 0.65, 0, -ln - 0.012], [base + dx * 0.3, 0, -ln - 0.012], [base + dx * 0.05, 0, -ln + 0.03]], shade(wingC, k % 2 ? 0.72 : 0.82), shade(underC, k % 2 ? 0.9 : 1));
      }
      var cv = [[0, 0.006, 0], [a1, 0.006, 0], [a1, 0.006, -0.1], [0, 0.006, -0.12]]; layer(am, cv, covC, shade(underC, 1.05));
      var nS2 = 9, ws = a1 / nS2;
      for (k = 0; k < nS2; k++) { scalePoly(am, k * ws - ws * 0.1, ws * 1.25, -0.045, 0.1, shade(covC, 0.92 + (k % 2) * 0.1), shade(underC, 1.05)); scalePoly(am, k * ws + ws * 0.35, ws * 1.2, -0.012, 0.075, shade(covC, 1.04 + (k % 2) * 0.06), shade(underC, 1.08)); }
      M.addBlob(am, a1 * 0.5, 0.012, -0.012, a1 * 0.52, 0.022, 0.034, shade(covC, 0.8), covC, 0, rnd, 4, 8); /* the arm itself: a thick, rounded leading edge */
      var arm = reg(flat('arm' + side + idx, am, scene), cloth); arm.parent = shoulder;
      var wrist = new B.TransformNode('wr' + side + idx, scene); wrist.parent = shoulder; wrist.position.set(a1, 0, 0);
      var hm = M.MB(), dp = a2 / nF, tt, kk = soar ? 0.14 : 0.3;
      for (k = 0; k < nF * 1 + 2; k++) { /* primaries: pointed on fast birds, spread fingers on soarers */
        tt = k / (nF + 2); base = tt * a2; var l2 = (soar ? 0.3 + 0.04 * Math.sin(tt * 3) : 0.2 + 0.16 * tt), ex = base + a2 * kk * tt, d2 = a2 / (nF + 2);
        layer(hm, [[base - d2 * 0.1, 0, 0], [base + d2 * 1.3, 0, 0], [ex + d2 * 0.95, 0, -l2 + 0.02], [ex + d2 * 0.55, 0, -l2 - 0.01], [ex + d2 * 0.15, 0, -l2 + 0.02]], t.blk ? [0.12, 0.1, 0.13] : shade(wingC, k % 2 ? 0.58 : 0.68), t.blk ? [0.2, 0.17, 0.2] : shade(underC, k % 2 ? 0.8 : 0.9));
      }
      layer(hm, [[0, 0.006, 0], [a2, 0.006, 0], [a2 * 0.96, 0.006, -0.06], [0, 0.006, -0.1]], covC, shade(underC, 1.05));
      for (k = 0; k < 6; k++) scalePoly(hm, k * a2 / 6.2, a2 / 5.4, -0.02, 0.085 - k * 0.004, shade(covC, 0.9 + (k % 2) * 0.1), shade(underC, 1.05));
      M.addBlob(hm, a2 * 0.48, 0.008, -0.008, a2 * 0.5, 0.014, 0.024, shade(covC, 0.8), covC, 0, rnd, 4, 8);
      var hand = reg(flat('hand' + side + idx, hm, scene), cloth); hand.parent = wrist;
      return { mount: mount, shoulder: shoulder, wrist: wrist };
    }
    o.wR = wingSet(1); o.wL = wingSet(-1);
    /* head: tapers into a proper beak; eyes with a coloured iris */
    var hs = t.hs || 1, hm2 = M.MB(), hr = M.mixC(headC, belly, 0.35), bk = sp.bk, bc = hx(bk[1]), hook = bk[2], bl = bk[0];
    loft(hm2, [{ z: -0.11 * hs, y: 0, rx: 0.05 * hs, ry: 0.055 * hs }, { z: -0.06 * hs, y: 0.006 * hs, rx: 0.088 * hs, ry: 0.092 * hs }, { z: 0, y: 0.006 * hs, rx: 0.098 * hs, ry: 0.098 * hs },
      { z: 0.06 * hs, y: -0.002 * hs, rx: 0.08 * hs, ry: 0.08 * hs }, { z: 0.105 * hs, y: -0.012 * hs, rx: 0.046 * hs, ry: 0.05 * hs }], 12,
      function (sn) { var c = M.mixC(hr, headC, sstep(-0.2, 0.6, sn)); return c; });
    var by = -0.014 * hs, bz = 0.095 * hs;
    loft(hm2, [{ z: bz, y: by, rx: 0.034, ry: 0.03 }, { z: bz + bl * 0.45, y: by - 0.004, rx: 0.024, ry: 0.022 }, { z: bz + bl * 0.85, y: by - hook * 0.55, rx: 0.01, ry: 0.012 }, { z: bz + bl, y: by - hook, rx: 0.002, ry: 0.003 }], 8,
      function (sn, u) { var d = 1 - 0.28 * u; return [bc[0] * d, bc[1] * d, bc[2] * d]; });
    loft(hm2, [{ z: bz, y: by - 0.022, rx: 0.026, ry: 0.012 }, { z: bz + bl * 0.6, y: by - 0.02, rx: 0.014, ry: 0.008 }, { z: bz + bl * 0.88, y: by - 0.016 - hook * 0.2, rx: 0.002, ry: 0.003 }], 6, function () { return [bc[0] * 0.78, bc[1] * 0.78, bc[2] * 0.78]; });
    var irisC = { 'Golden Eagle': [0.88, 0.62, 0.1], 'Osprey': [0.92, 0.82, 0.1], 'Grey Heron': [0.92, 0.86, 0.2], 'Flamingo': [0.9, 0.8, 0.2], 'Barn Owl': [0.06, 0.05, 0.05] }[sp.n] || [0.07, 0.06, 0.05], er = (sp.n === 'Barn Owl' ? 0.019 : 0.021) * hs, owl = sp.n === 'Barn Owl', ex = owl ? 0.05 : 0.082, ez = owl ? 0.068 : 0.035;
    [-1, 1].forEach(function (sd) {
      M.addBlob(hm2, ex * hs * sd, 0.022 * hs, ez * hs, er, er, er, irisC, irisC, 0, rnd, 5, 8);
      M.addBlob(hm2, (ex + 0.011) * hs * sd, 0.022 * hs, (ez + 0.004) * hs, er * 0.55, er * 0.55, er * 0.55, [0.02, 0.02, 0.02], [0.05, 0.05, 0.05], 0, rnd, 4, 7);
      M.addBlob(hm2, (ex + 0.016) * hs * sd, 0.03 * hs, (ez + 0.009) * hs, er * 0.22, er * 0.22, er * 0.22, [0.95, 0.95, 0.95], [1, 1, 1], 0, rnd, 3, 5);
    });
    if (t.disc) M.addBlob(hm2, 0, -0.005, 0.07 * hs, 0.085 * hs, 0.085 * hs, 0.03, [0.9, 0.86, 0.78], [0.97, 0.94, 0.88], 0, rnd, 5, 8);
    if (t.mask) M.addBlob(hm2, 0, -0.012, 0.085 * hs, 0.05, 0.04, 0.04, accC, accC, 0, rnd, 4, 7);
    if (t.crest) M.addCone(hm2, 0, 0.07 * hs, -0.05 * hs, 0.03, 0.0, 0.1 * t.crest + 0.03, 5, shade(back, 0.9), shade(back, 1.0), 0, rnd);
    var head = reg(M.finish('head' + idx, hm2, scene), solid); head.parent = body; o.head = head; o.headMat = solid;
    var neckMat = new B.StandardMaterial('nk' + idx, scene); neckMat.diffuseColor = new B.Color3(M.mixC(headC, belly, 0.45)[0], M.mixC(headC, belly, 0.45)[1], M.mixC(headC, belly, 0.45)[2]); neckMat.specularColor = new B.Color3(0.05, 0.05, 0.05); neckMat.emissiveColor = new B.Color3(0.07, 0.07, 0.08);
    o.neckRad = function (i, d) { return lerp(0.085, 0.048, i / 6); };
    var path0 = []; for (i = 0; i < 7; i++) path0.push(new B.Vector3(0, 0.06 + i * 0.01, 0.18 + i * 0.02));
    var neckTube = B.MeshBuilder.CreateTube('neck' + idx, { path: path0, radiusFunction: o.neckRad, tessellation: 9, cap: B.Mesh.CAP_ALL, updatable: true }, scene);
    neckTube.parent = body; reg(neckTube, neckMat); o.neckTube = neckTube;
    /* legs and feet */
    var legMat = new B.StandardMaterial('lg' + idx, scene); legMat.diffuseColor = new B.Color3(0.25, 0.21, 0.18); legMat.specularColor = new B.Color3(0, 0, 0);
    o.legs = [-1, 1].map(function (s) {
      var node = new B.TransformNode('leg' + idx, scene); node.parent = body; node.position.set(0.05 * s, -0.06, 0.02);
      var cyl = B.MeshBuilder.CreateCylinder('tarsus' + idx, { height: 1, diameter: 0.022, tessellation: 5 }, scene); cyl.parent = node; cyl.position.y = -0.5; reg(cyl, legMat, false);
      var fm = M.MB(), tc = [0.2, 0.17, 0.15], tk;
      for (tk = -1; tk <= 1; tk++) M.addBlob(fm, tk * 0.03, 0, 0.05, 0.011, 0.009, 0.06, tc, [0.3, 0.26, 0.22], 0.05, rnd, 3, 6); /* three toes forward */
      M.addBlob(fm, 0, 0, -0.03, 0.01, 0.009, 0.035, tc, [0.3, 0.26, 0.22], 0.05, rnd, 3, 6); /* and one back */
      var foot = M.finish('foot' + idx, fm, scene); foot.parent = node; reg(foot, solid, false); foot.position.z = 0.0;
      return { node: node, cyl: cyl, foot: foot };
    });
    var preyMat = new B.StandardMaterial('prey' + idx, scene); preyMat.specularColor = new B.Color3(0.3, 0.3, 0.3);
    var prey = B.MeshBuilder.CreateSphere('prey' + idx, { diameter: 1, segments: 6 }, scene); prey.parent = body; prey.scaling.set(0.05, 0.05, 0.16); reg(prey, preyMat, false); prey.setEnabled(false); o.prey = prey; o.preyMat = preyMat;
    o.tr = t; o.hs = hs;
    return o;
  };

  var BANK_SIGN = -1, SIT_SIGN = -1;
  NL.updateBird3D = function (o, b, dt) {
    var sp = o.sp, t = o.tr, S = NL.S, i;
    o.root.setEnabled(!b.hide);
    /* pose from heading, bank, barrel roll and the upright sitting posture */
    var sit = o.sit = lerp(o.sit, (b.state === 'perched' || (b.state === 'landing' && b.t > 1.7)) ? 1 : 0, 1 - Math.exp(-dt * 6));
    var fwd = new B.Vector3(b.fwd.x, b.fwd.y, b.fwd.z), q = B.Quaternion.FromLookDirectionLH(fwd, B.Axis.Y).multiply(B.Quaternion.RotationAxis(B.Axis.Y, Math.PI)); /* the model faces +z, so turn it to face the direction of travel */
    q = q.multiply(B.Quaternion.RotationAxis(B.Axis.Z, BANK_SIGN * (b.bank + (b.spin || 0))));
    if (sit > 0.001) q = q.multiply(B.Quaternion.RotationAxis(B.Axis.X, SIT_SIGN * 0.6 * sit));
    o.root.position.set(b.pos.x, b.pos.y, b.pos.z); o.root.rotationQuaternion = q;
    /* wings (same wing-beat model as the 2D version: arm and hand lag each other, sweep back on the up-stroke) */
    var tf = (b.state === 'perched' || (b.state === 'landing' && b.t > 1.7)) ? 1 : 0; tf = Math.max(tf * (1 - (b.stretch || 0)), b.tuck || 0);
    var fold = o.fold = lerp(o.fold, tf, 1 - Math.exp(-dt * 6)), ph = b.ph, A = clamp(b.amp < 0 ? 0.1 : b.amp * 1.2 + 0.1, 0.1, 1);
    var e1 = Math.sin(ph) * A * 0.7 + 0.08, e2 = Math.sin(ph - 0.9) * A * 1.1 + 0.04, sw = 0.08 + 0.32 * Math.max(0, -Math.cos(ph)) * A;
    var sh = lerp(e1, -0.12, fold), wr = lerp(e2 - e1, -0.05, fold), swA = lerp(0.15 + 0.6 * sw, 1.45, fold), swH = lerp(0.12 + 1.0 * sw, 2.6, fold);
    [o.wR, o.wL].forEach(function (w) { w.shoulder.rotation.z = sh; w.shoulder.rotation.y = swA; w.wrist.rotation.z = wr; w.wrist.rotation.y = swH; });
    /* tail spread */
    o.tail.scaling.x = (0.5 + 0.9 * ((b.glide || b.state === 'landing') ? 1 : 0.45)) * (1 - 0.6 * fold); o.tail.rotation.x = -0.05 * fold;
    /* neck and head (herons pull the neck in while flying; birds dip their heads to preen, peck and dive) */
    var nk0 = sp.nk || 0.05, fl = (b.state !== 'perched' && b.state !== 'landing') ? 1 : 0;
    o.nkv = o.nkv == null ? nk0 : lerp(o.nkv, nk0 * (1 - (t.tuck || 0) * 0.9 * fl), 1 - Math.exp(-dt * 4));
    var dip = b.dip || 0, nk = o.nkv, hz = 0.27 + nk + dip * 0.1, hy = 0.1 + nk * 0.35 - dip * 0.16;
    o.head.position.set(0, hy, hz); o.head.rotation.x = dip * 0.5;
    var p0 = [0, 0.06, 0.18], pc = [0, 0.04 + nk * 0.9, 0.18 + (hz - 0.18) * 0.35], p1 = [0, hy - 0.02, hz - 0.06], path = [];
    for (i = 0; i < 7; i++) {
      var u = i / 6, a = (1 - u) * (1 - u), bq = 2 * (1 - u) * u, c = u * u;
      path.push(new B.Vector3(a * p0[0] + bq * pc[0] + c * p1[0], a * p0[1] + bq * pc[1] + c * p1[1], a * p0[2] + bq * pc[2] + c * p1[2]));
    }
    o.neckTube = B.MeshBuilder.CreateTube(null, { path: path, radiusFunction: o.neckRad, tessellation: 9, cap: B.Mesh.CAP_ALL, instance: o.neckTube });
    /* legs: down when perching or landing, trailing back on long-legged birds, otherwise tucked away */
    var down = b.state === 'perched' || b.state === 'landing', ll = sp.ll ? 0.5 : 0.2;
    o.legs.forEach(function (L) {
      if (down) { L.node.rotation.x = 0; L.cyl.scaling.y = ll; L.cyl.position.y = -ll / 2; L.foot.position.y = -ll; L.foot.setEnabled(true); L.node.setEnabled(true); }
      else if (sp.ll) { L.node.rotation.x = -1.45; L.cyl.scaling.y = 0.7; L.cyl.position.y = -0.35; L.foot.position.y = -0.7; L.foot.setEnabled(false); L.node.setEnabled(true); }
      else L.node.setEnabled(false);
    });
    /* prey carried in the beak or talons */
    if (b.carry) {
      var tal = sp.n === 'Osprey' || sp.n === 'Golden Eagle' || sp.n === 'Barn Owl';
      o.prey.setEnabled(true); o.preyMat.diffuseColor = b.carry === 'fish' ? new B.Color3(0.78, 0.82, 0.88) : new B.Color3(0.43, 0.33, 0.24);
      if (tal) { o.prey.parent = o.body; o.prey.position.set(0, -0.15, 0.04); o.prey.rotation.x = 0; } else { o.prey.position.set(0, hy - 0.03, hz + 0.1); }
    } else o.prey.setEnabled(false);
  };
})();
