/* Nightjar Lagoon (Babylon.js) - the app: camera, effects, controls, interface, frame loop */
(function () {
  'use strict';
  var NL = window.NL, B = window.BABYLON, S = NL.S, sim = NL.sim, Snd = NL.Snd, clamp = NL.clamp;
  function $(id) { return document.getElementById(id); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function V3(x, y, z) { return new B.Vector3(x, y, z); }
  S.modes = ['Follow', 'Orbit', 'Wide', 'Director']; S.mode = 2; S.labels = true; S.trails = true; S.glare = 0.35; S.vol = 0.6; S.hour = 17.7;
  var engine, canvas, scene, camera, world, pipeline, b3 = [], MAXB = 12, tagEls = [], chips = [], ring, hoverIdx = -1, baseScale = 1, scaleLevel = 1, fpsGood = 0, fpsBad = 0;
  var cam = { x: 36, y: 5.5, z: -5, yaw: -1.43, pitch: -0.03, fov: 0.95 }, camHead = null, camLead = null, dirS = { i: -1, t: 0, ang: 0, d: 10, h: 2 }, orbitA = 0;
  var fx = NL.fx, ripples = [], rippleI = 0, fishes = [], fishT = 3, bugMeshes = [], baitMeshes = [], splashPS, dustPS, fireflies, dts = 0;

  /* ================= effects ================= */
  function dotTexture(name, soft) {
    var t = new B.DynamicTexture(name, 64, scene, true), c = t.getContext(), g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(soft ? 0.4 : 0.7, 'rgba(255,255,255,0.8)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); t.hasAlpha = true; t.update(); return t;
  }
  function buildFx() {
    var rt = new B.DynamicTexture('ringTex', 128, scene, true), rc = rt.getContext(); rc.clearRect(0, 0, 128, 128); rc.strokeStyle = 'rgba(255,255,255,0.95)'; rc.lineWidth = 4; rc.beginPath(); rc.arc(64, 64, 56, 0, 6.2832); rc.stroke();
    rc.strokeStyle = 'rgba(255,255,255,0.35)'; rc.lineWidth = 10; rc.beginPath(); rc.arc(64, 64, 50, 0, 6.2832); rc.stroke(); rt.hasAlpha = true; rt.update();
    var rm = new B.StandardMaterial('ripMat', scene); rm.diffuseTexture = rt; rm.useAlphaFromDiffuseTexture = true; rm.emissiveColor = new B.Color3(0.85, 0.93, 1); rm.disableLighting = true; rm.backFaceCulling = false; rm.specularColor = new B.Color3(0, 0, 0);
    var i, m;
    for (i = 0; i < 28; i++) { m = B.MeshBuilder.CreateGround('rip' + i, { width: 2, height: 2 }, scene); m.material = rm; m.position.y = 0.04; m.isPickable = false; m.visibility = 0; m.setEnabled(false); m.metadata = { age: 99 }; ripples.push(m); }
    var fm = new B.StandardMaterial('fishMat', scene); fm.diffuseColor = new B.Color3(0.8, 0.85, 0.9); fm.emissiveColor = new B.Color3(0.25, 0.27, 0.3);
    for (i = 0; i < 4; i++) { m = B.MeshBuilder.CreateSphere('fish' + i, { diameter: 1, segments: 6 }, scene); m.scaling.set(0.12, 0.12, 0.42); m.material = fm; m.setEnabled(false); m.isPickable = false; fishes.push({ mesh: m, on: false, t: 0, x: 0, z: 0, dx: 0, dz: 0 }); }
    var bm = new B.StandardMaterial('bugMat', scene); bm.diffuseColor = new B.Color3(0.05, 0.05, 0.06); bm.emissiveColor = new B.Color3(0.25, 0.22, 0.12);
    for (i = 0; i < 6; i++) { m = B.MeshBuilder.CreateSphere('bug' + i, { diameter: 0.16, segments: 4 }, scene); m.material = bm; m.setEnabled(false); m.isPickable = false; bugMeshes.push(m); }
    var am = new B.StandardMaterial('baitMat', scene); am.diffuseColor = new B.Color3(1, 0.75, 0.3); am.emissiveColor = new B.Color3(0.9, 0.55, 0.15);
    for (i = 0; i < 6; i++) { m = B.MeshBuilder.CreateSphere('bait' + i, { diameter: 0.4, segments: 6 }, scene); m.material = am; m.setEnabled(false); m.isPickable = false; baitMeshes.push(m); }
    var dot = dotTexture('dot', true);
    splashPS = new B.ParticleSystem('splash', 260, scene); splashPS.particleTexture = dot; splashPS.emitter = V3(0, 0.1, 0);
    splashPS.minEmitBox = V3(-0.2, 0, -0.2); splashPS.maxEmitBox = V3(0.2, 0, 0.2); splashPS.direction1 = V3(-1.2, 5, -1.2); splashPS.direction2 = V3(1.2, 8, 1.2);
    splashPS.color1 = new B.Color4(0.85, 0.93, 1, 0.9); splashPS.color2 = new B.Color4(0.7, 0.85, 1, 0.7); splashPS.colorDead = new B.Color4(1, 1, 1, 0);
    splashPS.minSize = 0.06; splashPS.maxSize = 0.17; splashPS.minLifeTime = 0.5; splashPS.maxLifeTime = 1.1; splashPS.emitRate = 0; splashPS.manualEmitCount = 0; splashPS.minEmitPower = 0.6; splashPS.maxEmitPower = 1.3;
    splashPS.gravity = V3(0, -9.8, 0); splashPS.blendMode = B.ParticleSystem.BLENDMODE_STANDARD; splashPS.start();
    dustPS = new B.ParticleSystem('dust', 120, scene); dustPS.particleTexture = dot; dustPS.emitter = V3(0, 0.3, 0); dustPS.minEmitBox = V3(-0.3, 0, -0.3); dustPS.maxEmitBox = V3(0.3, 0, 0.3);
    dustPS.direction1 = V3(-1, 1.5, -1); dustPS.direction2 = V3(1, 3, 1); dustPS.color1 = new B.Color4(0.7, 0.6, 0.45, 0.7); dustPS.color2 = new B.Color4(0.6, 0.5, 0.38, 0.5); dustPS.colorDead = new B.Color4(0.6, 0.5, 0.4, 0);
    dustPS.minSize = 0.2; dustPS.maxSize = 0.5; dustPS.minLifeTime = 0.6; dustPS.maxLifeTime = 1.3; dustPS.emitRate = 0; dustPS.manualEmitCount = 0; dustPS.gravity = V3(0, -1.5, 0); dustPS.minEmitPower = 0.5; dustPS.maxEmitPower = 1.2; dustPS.start();
    fireflies = new B.ParticleSystem('fireflies', 320, scene); fireflies.particleTexture = dot; fireflies.emitter = V3(0, 1.2, 0);
    fireflies.createBoxEmitter(V3(-0.15, 0.05, -0.15), V3(0.15, 0.2, 0.15), V3(-55, 0, -55), V3(55, 5, 55));
    fireflies.addColorGradient(0, new B.Color4(1, 0.9, 0.4, 0)); fireflies.addColorGradient(0.2, new B.Color4(1, 0.92, 0.45, 0.9)); fireflies.addColorGradient(0.8, new B.Color4(1, 0.85, 0.35, 0.8)); fireflies.addColorGradient(1, new B.Color4(1, 0.8, 0.3, 0));
    fireflies.minSize = 0.07; fireflies.maxSize = 0.15; fireflies.minLifeTime = 5; fireflies.maxLifeTime = 9; fireflies.emitRate = 0; fireflies.blendMode = B.ParticleSystem.BLENDMODE_ADD; fireflies.minEmitPower = 0.05; fireflies.maxEmitPower = 0.3; fireflies.gravity = V3(0, 0, 0); fireflies.start();
    var st = new B.DynamicTexture('selTex', 128, scene, true), sc = st.getContext(); sc.clearRect(0, 0, 128, 128); sc.strokeStyle = 'rgba(127,215,255,0.95)'; sc.lineWidth = 5;
    for (i = 0; i < 4; i++) { sc.beginPath(); sc.arc(64, 64, 54, i * 1.5708 + 0.15, i * 1.5708 + 1.1); sc.stroke(); } st.hasAlpha = true; st.update();
    var sm = new B.StandardMaterial('selMat', scene); sm.diffuseTexture = st; sm.useAlphaFromDiffuseTexture = true; sm.emissiveColor = new B.Color3(0.5, 0.85, 1); sm.disableLighting = true; sm.backFaceCulling = false; sm.disableDepthWrite = true;
    ring = B.MeshBuilder.CreatePlane('selRing', { size: 1 }, scene); ring.material = sm; ring.billboardMode = B.Mesh.BILLBOARDMODE_ALL; ring.renderingGroupId = 1; ring.isPickable = false; ring.setEnabled(false);
    scene.setRenderingAutoClearDepthStencil(1, true, true, true);
    fx.ripple = function (x, z, age) { var m = ripples[rippleI++ % ripples.length]; m.position.x = x; m.position.z = z; m.metadata.age = age; m.setEnabled(true); };
    fx.splash = function (x, z, big) { fx.ripple(x, z, 0); fx.ripple(x, z, -0.3); splashPS.emitter.set(x, 0.1, z); splashPS.manualEmitCount += big ? 36 : 20; Snd.splash(); };
    fx.dust = function (T) { dustPS.emitter.set(T.x, T.y + 0.1, T.z); dustPS.manualEmitCount += 16; };
    fx.changed = function () { syncLaunch(); };
    fx.followed = function (b) { syncRoster(); syncBtns(); };
  }
  function updateFx(dt, nightF) {
    var i, m, f, u, bl = sim.bugs, bt = NL.baits;
    for (i = 0; i < ripples.length; i++) { m = ripples[i]; if (!m.isEnabled()) continue; m.metadata.age += dt; u = m.metadata.age; if (u > 9.5) { m.setEnabled(false); continue; } m.scaling.setAll(Math.max(0.05, 1 + u * 3.2)); m.visibility = clamp(0.6 - u * 0.062, 0, 1) * (u < 0 ? 0 : 1); }
    for (i = 0; i < bugMeshes.length; i++) { m = bugMeshes[i]; if (i < bl.length) { m.setEnabled(true); m.position.set(bl[i].pos.x, bl[i].pos.y, bl[i].pos.z); } else m.setEnabled(false); }
    for (i = bt.length - 1; i >= 0; i--) { bt[i].age += dt; if (bt[i].age > 30) bt.splice(i, 1); }
    for (i = 0; i < baitMeshes.length; i++) { m = baitMeshes[i]; if (i < bt.length) { m.setEnabled(true); m.position.set(bt[i].pos.x, 0.12 + Math.sin(S.time * 2 + i) * 0.05, bt[i].pos.z); m.visibility = clamp(1 - bt[i].age / 30, 0.2, 1); } else m.setEnabled(false); }
    fishT -= dt; if (fishT <= 0) { fishT = 3 + Math.random() * 6; for (i = 0; i < fishes.length; i++) if (!fishes[i].on) { var p = sim.lakePt(5, 21), a = Math.random() * 6.28; f = fishes[i]; f.on = true; f.t = 0; f.x = p.x; f.z = p.z; f.dx = Math.cos(a) * 3.2; f.dz = Math.sin(a) * 3.2; f.mesh.setEnabled(true); fx.splash(p.x, p.z, false); break; } }
    for (i = 0; i < fishes.length; i++) { f = fishes[i]; if (!f.on) continue; f.t += dt; u = Math.min(1, f.t / 0.85); f.mesh.position.set(f.x + f.dx * u, 2.4 * Math.sin(Math.PI * u) + 0.1, f.z + f.dz * u); f.mesh.rotation.y = Math.atan2(f.dx, f.dz); f.mesh.rotation.x = -Math.cos(Math.PI * u) * 0.9; if (f.t >= 0.85) { f.on = false; f.mesh.setEnabled(false); fx.splash(f.x + f.dx, f.z + f.dz, false); } }
    fireflies.emitRate = 55 * clamp((nightF - 0.25) * 2, 0, 1) * (S.glare > 0 ? 1 : 0); fireflies.emitter.set(camera.position.x * 0.5, 1.2, camera.position.z * 0.5);
  }
  function addBait(x, z) { var bt = NL.baits; bt.push({ pos: { x: x, y: 0, z: z }, age: 0 }); if (bt.length > 5) bt.shift(); fx.ripple(x, z, 0); fx.ripple(x, z, -0.4); Snd.splash(); }

  /* ================= birds ================= */
  function buildBirds() {
    var i, o, tm;
    for (i = 0; i < MAXB; i++) {
      o = NL.makeBird3D(sim.SP[i % sim.SP.length], i, scene, world); o.root.setEnabled(false); b3.push(o);
      o.trailPts = []; o.trailT = 0; var ac = NL.mesh.hex(sim.SP[i % sim.SP.length].a), cols = [], k;
      for (k = 0; k < 14; k++) { o.trailPts.push(V3(0, -60, 0)); cols.push(new B.Color4(ac[0], ac[1], ac[2], Math.pow(k / 13, 1.6) * 0.8)); } /* a short wake, about half a second long */
      o.trail = B.MeshBuilder.CreateLines('trail' + i, { points: o.trailPts, colors: cols, updatable: true }, scene); o.trail.isPickable = false; o.trail.alwaysSelectAsActiveMesh = true; o.trail.hasVertexAlpha = true; o.trail.alpha = 0.55; o.trail.setEnabled(false);
    }
  }
  function actText(b) { return sim.actText(b); }

  /* ================= camera ================= */
  function leadBird() {
    var bs = sim.birds(), fi = sim.getFollow(), i;
    if (fi >= 0 && bs[fi]) return bs[fi];
    return null;
  }
  function dirBird(dt) {
    var bs = sim.birds(), cur = bs[dirS.i], i, pool = [];
    dirS.t -= dt;
    if (!cur || dirS.t <= 0 || (cur.state === 'perched' && bs.some(function (x) { return x.state !== 'perched'; }))) {
      for (i = 0; i < bs.length; i++) if (bs[i].state !== 'perched' && i !== dirS.i) { pool.push(i); if (bs[i].act) { pool.push(i); pool.push(i); } }
      if (!pool.length) for (i = 0; i < bs.length; i++) pool.push(i);
      dirS.i = pool[Math.floor(Math.random() * pool.length)]; var shots = [0, 0, 0.9, -0.9, 2.2, -2.2, 3.14];
      dirS.ang = shots[Math.floor(Math.random() * shots.length)]; dirS.d = 6 + Math.random() * 9; dirS.h = 0.4 + Math.random() * 3.5; dirS.t = 6 + Math.random() * 5; cur = bs[dirS.i];
    }
    return cur || null;
  }
  function updateCamera(dt) {
    var mode = S.modes[S.mode], b = mode === 'Director' ? dirBird(dt) : (mode === 'Wide' ? null : (leadBird() || dirBird(dt))), wp, wt, k = 1 - Math.exp(-dt * 3.6), hf, hl;
    if (b) {
      hf = V3(b.fwd.x, 0, b.fwd.z); hl = hf.length(); hf = hl > 0.001 ? hf.scale(1 / hl) : V3(0, 0, 1);
      if (camLead !== b || !camHead) { camHead = hf; camLead = b; } else if (hl > 0.3) { camHead = camHead.scale(1 - (1 - Math.exp(-dt * 2.2))).add(hf.scale(1 - Math.exp(-dt * 2.2))); var cl = camHead.length() || 1; camHead = camHead.scale(1 / cl); }
    }
    if (mode === 'Wide' || !b) {
      var bx = 36 + Math.sin(S.time * 0.05) * 1.2, bz = -5 + Math.cos(S.time * 0.06) * 1.2, by = NL.height(bx, bz) + 2.6, yaw = -1.43 + S.yawOff, pitch = -0.02 - S.pitchOff * 0.6;
      wp = V3(bx, by, bz); wt = V3(bx + Math.sin(yaw) * Math.cos(pitch) * 50, by + Math.sin(pitch) * 50, bz + Math.cos(yaw) * Math.cos(pitch) * 50); k = 1 - Math.exp(-dt * 6);
    } else if (mode === 'Follow') {
      var yw = Math.atan2(camHead.x, camHead.z) + Math.PI + S.yawOff;
      wp = V3(b.pos.x + Math.sin(yw) * S.dist, b.pos.y + 2.2 + S.pitchOff * 3, b.pos.z + Math.cos(yw) * S.dist); wt = V3(b.pos.x, b.pos.y + 0.6, b.pos.z);
    } else if (mode === 'Orbit') {
      orbitA += dt * 0.2; var oa = orbitA + S.yawOff; wp = V3(b.pos.x + Math.cos(oa) * 22, b.pos.y + 7 + S.pitchOff * 4, b.pos.z + Math.sin(oa) * 22); wt = V3(b.pos.x, b.pos.y + 1, b.pos.z);
    } else {
      var dy = Math.atan2(camHead.x, camHead.z) + Math.PI + dirS.ang + S.yawOff;
      wp = V3(b.pos.x + Math.sin(dy) * dirS.d, b.pos.y + dirS.h, b.pos.z + Math.cos(dy) * dirS.d); wt = V3(b.pos.x + camHead.x * 2, b.pos.y + 0.5, b.pos.z + camHead.z * 2);
    }
    wp.y = Math.max(wp.y, Math.max(NL.height(wp.x, wp.z), 0) + 0.9);
    cam.x = lerp(cam.x, wp.x, k); cam.y = lerp(cam.y, wp.y, k); cam.z = lerp(cam.z, wp.z, k);
    var dx = wt.x - cam.x, dy2 = wt.y - cam.y, dz = wt.z - cam.z, dl = Math.sqrt(dx * dx + dy2 * dy2 + dz * dz) || 1, wy = Math.atan2(dx, dz), dyaw = wy - cam.yaw;
    while (dyaw > Math.PI) dyaw -= 6.2832; while (dyaw < -Math.PI) dyaw += 6.2832;
    cam.yaw += dyaw * k; cam.pitch = clamp(lerp(cam.pitch, Math.asin(clamp(dy2 / dl, -1, 1)), k), -1.2, 1.2);
    var spd = b ? Math.sqrt(b.vel.x * b.vel.x + b.vel.y * b.vel.y + b.vel.z * b.vel.z) : 0, fovT = (mode === 'Wide' ? 0.95 * S.zoom : 0.95) + clamp(spd - 9, 0, 10) * 0.012 + (b && b.state === 'takeoff' ? 0.08 : 0);
    cam.fov = lerp(cam.fov, fovT, clamp(dt * 2, 0, 1));
    camera.position.set(cam.x, cam.y, cam.z); camera.rotation.set(-cam.pitch, cam.yaw, 0); camera.fov = cam.fov;
  }
  S.zoom = 1;

  /* ================= interface ================= */
  var hv = {};
  function sl(id, lab, min, max, step, val) { return '<div class="row"><label>' + lab + '</label><input type="range" id="' + id + '" min="' + min + '" max="' + max + '" step="' + step + '" value="' + val + '"></div>'; }
  function hourText(h) { var hh = Math.floor(h), mm = Math.floor((h - hh) * 60); return hh + ':' + (mm < 10 ? '0' : '') + mm; }
  function setH(k, v) { if (hv[k]) hv[k].textContent = v; }
  function qualityName() { var q = 'high'; try { q = new URLSearchParams(location.search).get('q') || localStorage.getItem('nl-quality') || (/Mobi|Android/i.test(navigator.userAgent) ? 'medium' : 'high'); } catch (e) {} return q; }
  function buildUI() {
    var hud = $('hud'), panel = $('panel'), tags = $('tags'), i, r = $('roster');
    hud.innerHTML = ['air:Aloft', 'alt:Altitude', 'spd:Speed', 'time:Time', 'mode:Camera', 'fps:FPS', 'q:Quality'].map(function (s) { var p = s.split(':'); return '<div>' + p[1] + '<span data-h="' + p[0] + '"></span></div>'; }).join('');
    [].forEach.call(hud.querySelectorAll('[data-h]'), function (e) { hv[e.getAttribute('data-h')] = e; });
    panel.innerHTML = sl('r_count', 'Birds', 1, 12, 1, 6) + sl('r_hour', 'Hour', 0, 24, 0.05, S.hour) + sl('r_wind', 'Wind', -1, 1, 0.05, 0.3) + sl('r_dist', 'Follow', 4, 40, 1, 11) + sl('r_glare', 'Glare', 0, 1, 0.05, S.glare) + sl('r_vol', 'Volume', 0, 1, 0.05, S.vol) +
      '<div class="btns"><button id="b_bait">Drop bait</button><button id="b_cam">Camera</button><button id="b_free">Release</button><button id="b_trails" class="on">Trails</button><button id="b_labels" class="on">Labels</button><button id="b_auto">Auto day</button><button id="b_sound">Sound</button><button id="b_music">Music</button><button id="b_photo">Photo</button><button id="b_quality">Quality</button></div>';
    $('b_quality').textContent = 'Quality: ' + qualityName();
    for (i = 0; i < MAXB; i++) { var t = document.createElement('div'); t.className = 'tag'; t.style.display = 'none'; tags.appendChild(t); tagEls.push(t); }
    function rng(id, fn) { $(id).addEventListener('input', function (e) { fn(parseFloat(e.target.value)); }); }
    rng('r_count', function (v) { S.count = Math.round(v); sim.buildFlock(S.count); applyCount(); });
    rng('r_hour', function (v) { S.hour = v; }); rng('r_wind', function (v) { S.wind = v; }); rng('r_dist', function (v) { S.dist = v; });
    rng('r_glare', function (v) { S.glare = v; applyGlare(); }); rng('r_vol', function (v) { S.vol = v; Snd.setVol(v); });
    $('b_bait').addEventListener('click', function () { var p = sim.lakePt(4, 20); addBait(p.x, p.z); });
    $('b_cam').addEventListener('click', cycleCam); $('b_free').addEventListener('click', release);
    $('b_trails').addEventListener('click', function (e) { S.trails = !S.trails; e.currentTarget.classList.toggle('on', S.trails); });
    $('b_labels').addEventListener('click', function (e) { S.labels = !S.labels; e.currentTarget.classList.toggle('on', S.labels); });
    $('b_auto').addEventListener('click', function (e) { S.auto = !S.auto; e.currentTarget.classList.toggle('on', S.auto); });
    $('b_sound').addEventListener('click', function () { Snd.setNature(!Snd.natOn); syncSnd(); });
    $('b_music').addEventListener('click', function () { Snd.setMusic(!Snd.musOn); syncSnd(); });
    $('b_photo').addEventListener('click', photo);
    $('b_quality').addEventListener('click', function () { var o = ['low', 'medium', 'high'], n = o[(o.indexOf(qualityName()) + 1) % 3]; try { localStorage.setItem('nl-quality', n); } catch (e) {} location.reload(); });
    $('launch').addEventListener('click', function () { if (sim.birds().some(function (b) { return b.state === 'perched'; })) sim.launchAll(); else sim.returnAll(); });
    $('enter').addEventListener('click', function () {
      $('intro').classList.add('gone'); setTimeout(function () { $('intro').style.display = 'none'; }, 800);
      Snd.start(); syncSnd(); S.mode = 2; S.yawOff = 0; S.pitchOff = 0; syncBtns(); setTimeout(sim.launchAll, 1500);
    });
  }
  function syncSnd() { $('b_sound').classList.toggle('on', Snd.natOn); $('b_music').classList.toggle('on', Snd.musOn); }
  function syncBtns() { $('b_cam').textContent = 'Camera: ' + S.modes[S.mode]; }
  function syncLaunch() { var any = sim.birds().some(function (b) { return b.state === 'perched'; }), l = $('launch'); l.textContent = any ? 'LIFT OFF' : 'RETURN'; l.classList.toggle('back', !any); buildRosterIfNeeded(); }
  function buildRosterIfNeeded() {
    var bs = sim.birds(), r = $('roster'); if (chips.length === bs.length) return; r.innerHTML = ''; chips = bs.map(function (b) {
      var c = document.createElement('button'); c.className = 'chip'; c.innerHTML = '<i style="background:' + b.sp.b + ';box-shadow:0 0 0 2px ' + b.sp.a + '"></i><b>' + (b.idx + 1) + '</b> ' + b.sp.n;
      c.addEventListener('click', function () { sim.followBird(b); }); r.appendChild(c); return c;
    });
  }
  function syncRoster() { var bs = sim.birds(), fi = sim.getFollow(); chips.forEach(function (c, i) { c.classList.toggle('on', i === fi); c.classList.toggle('air', !!bs[i] && bs[i].state !== 'perched'); }); }
  function cycleCam() { S.mode = (S.mode + 1) % S.modes.length; syncBtns(); }
  function release() { sim.setFollow(-1); S.mode = 2; S.yawOff = 0; S.pitchOff = 0; syncBtns(); syncRoster(); }
  function stepFollow(d) { var bs = sim.birds(), n = bs.length, fi = sim.getFollow(); if (n) sim.followBird(bs[fi < 0 ? (d > 0 ? 0 : n - 1) : (fi + d + n) % n]); }
  function applyCount() { var bs = sim.birds(); for (var i = 0; i < MAXB; i++) { b3[i].root.setEnabled(i < bs.length); } chips = []; buildRosterIfNeeded(); syncRoster(); }
  function applyGlare() { if (pipeline) pipeline.bloomWeight = 0.04 + S.glare * 0.45; }
  function photo() { try { B.Tools.CreateScreenshotUsingRenderTargetAsync(engine, camera, { width: engine.getRenderWidth(), height: engine.getRenderHeight() }).then(function (data) { var a = document.createElement('a'); a.href = data; a.download = 'nightjar-lagoon.png'; a.click(); }); } catch (e) {} }

  /* ================= input ================= */
  var drag = { on: false, x: 0, y: 0, mv: 0 };
  function screenOf(p) {
    var v = B.Vector3.TransformCoordinates(V3(p.x, p.y, p.z), camera.getViewMatrix()); if (v.z < 0.3) return null;
    var h = engine.getRenderHeight(), f = 1 / Math.tan(camera.fov / 2), sx = engine.getRenderWidth() / 2 + (v.x / v.z) * f * h / 2, sy = h / 2 - (v.y / v.z) * f * h / 2, k = (canvas.clientWidth || engine.getRenderWidth()) / engine.getRenderWidth();
    return { x: sx * k, y: sy * k, z: v.z, pxu: f * h / 2 / v.z * k };
  }
  function pickBird(px, py) {
    var bs = sim.birds(), best = null, bd = 1e9;
    bs.forEach(function (b) { var s = screenOf(b.pos); if (!s) return; var d = Math.hypot(s.x - px, s.y - py), reach = Math.max(56, 1.5 * b3[b.idx].Sc * s.pxu); if (d / reach < bd && d < reach) { bd = d / reach; best = b; } });
    return best;
  }
  function pickLake(px, py) {
    var k = engine.getRenderWidth() / (canvas.clientWidth || engine.getRenderWidth()), r = scene.pick(px * k, py * k, function (m) { return m === world.water; });
    if (r && r.hit && r.pickedPoint && Math.hypot(r.pickedPoint.x, r.pickedPoint.z) < 26) return r.pickedPoint; return null;
  }
  function wireInput() {
    canvas.addEventListener('pointerdown', function (e) { drag.on = true; drag.x = e.clientX; drag.y = e.clientY; drag.mv = 0; });
    canvas.addEventListener('pointermove', function (e) {
      if (!drag.on) { var hb = pickBird(e.clientX, e.clientY); hoverIdx = hb ? hb.idx : -1; canvas.style.cursor = hb ? 'pointer' : 'crosshair'; return; }
      var dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; drag.mv += Math.abs(dx) + Math.abs(dy);
      S.yawOff -= dx * 0.004; S.pitchOff = clamp(S.pitchOff + dy * 0.01, -1.5, 2.5);
    });
    canvas.addEventListener('pointerup', function (e) {
      drag.on = false; if (drag.mv >= 10) return; var best = pickBird(e.clientX, e.clientY);
      if (best) sim.followBird(best); else { var p = pickLake(e.clientX, e.clientY); if (p) addBait(p.x, p.z); }
    });
    canvas.addEventListener('pointerleave', function () { hoverIdx = -1; drag.on = false; });
    canvas.addEventListener('wheel', function (e) { e.preventDefault(); if (S.modes[S.mode] === 'Wide') S.zoom = clamp(S.zoom + e.deltaY * 0.0008, 0.45, 1.3); else { S.dist = clamp(S.dist + e.deltaY * 0.02, 4, 40); $('r_dist').value = S.dist; } }, { passive: false });
    window.addEventListener('click', function (e) { if (e.target && e.target.tagName === 'BUTTON') e.target.blur(); });
    window.addEventListener('keydown', function (e) {
      var k = (e.key || '').toLowerCase(), inp = e.target && e.target.tagName === 'INPUT';
      if (k === ' ') { e.preventDefault(); $('launch').click(); } else if (k === 'c') cycleCam(); else if (k === 't') $('b_trails').click(); else if (k === 'd') $('b_auto').click();
      else if (k === 'b') $('b_bait').click(); else if (k === 'l') $('b_labels').click(); else if (k === 'p') S.paused = !S.paused; else if (k === 'h') document.body.classList.toggle('hideui');
      else if (k === 'm') { var any = Snd.natOn || Snd.musOn; Snd.setNature(!any); Snd.setMusic(!any); syncSnd(); } else if (k === 'escape') release();
      else if (k === 'f' || k === ']' || (k === 'arrowright' && !inp)) stepFollow(1); else if (k === '[' || (k === 'arrowleft' && !inp)) stepFollow(-1);
      else if (k.length === 1 && k >= '0' && k <= '9') { var n = k === '0' ? 9 : +k - 1, bs = sim.birds(); if (bs[n]) sim.followBird(bs[n]); }
    });
    window.addEventListener('resize', function () { engine.resize(); });
    if (document.addEventListener) document.addEventListener('visibilitychange', function () { if (!Snd.c) return; try { if (document.hidden) Snd.c.suspend(); else if (Snd.natOn || Snd.musOn) Snd.c.resume(); } catch (e) {} });
  }

  /* ================= frame ================= */
  var hudT = 0;
  NL.frame = function (dtRaw) {
    var dt = Math.min(dtRaw || 0.016, 0.05), i, bs = sim.birds(), o, b, nightF;
    dts = dts ? dts + (dt - dts) * 0.15 : dt; dt = dts; if (S.paused) dt = 0; S.time += dt;
    if (S.auto) { S.hour = (S.hour + dt * 0.25) % 24; if ($('r_hour')) $('r_hour').value = S.hour; }
    sim.update(dt);
    world.update(dt, S.hour, S); nightF = 1 - world.dayF;
    for (i = 0; i < bs.length; i++) { b = bs[i]; o = b3[i]; NL.updateBird3D(o, b, dt); updateTrail(o, b, dt); }
    updateFx(dt, nightF); updateCamera(dt);
    updateOverlay(bs); Snd.tick(dt, nightF);
    hudT -= dt;
    if (hudT <= 0) { hudT = 0.2; updateHud(bs); }
    if (S.shadowFollow !== false && world.key) { /* keep the shadow window centred on the lake */ }
  };
  function updateTrail(o, b, dt) { /* a fading ribbon behind each bird in flight */
    var pts = o.trailPts, k, on = S.trails && b.state !== 'perched' && !b.hide;
    if (!on) { if (o.trail.isEnabled()) { for (k = 0; k < pts.length; k++) pts[k].set(b.pos.x, b.pos.y, b.pos.z); o.trail.setEnabled(false); } return; }
    if (!o.trail.isEnabled()) { for (k = 0; k < pts.length; k++) pts[k].set(b.pos.x, b.pos.y, b.pos.z); o.trail.setEnabled(true); }
    o.trailT -= dt;
    if (o.trailT <= 0) { o.trailT = 0.04; for (k = 0; k < pts.length - 1; k++) pts[k].copyFrom(pts[k + 1]); }
    pts[pts.length - 1].set(b.pos.x, b.pos.y, b.pos.z);
    B.MeshBuilder.CreateLines(null, { points: pts, instance: o.trail });
  }
  function updateOverlay(bs) {
    var fi = sim.getFollow(), i, s, t, b, ob;
    for (i = 0; i < MAXB; i++) {
      t = tagEls[i]; if (!t) continue; if (i >= bs.length || !(S.labels || i === fi || i === hoverIdx)) { t.style.display = 'none'; continue; }
      b = bs[i]; s = screenOf({ x: b.pos.x, y: b.pos.y + 1.1 * b3[i].Sc, z: b.pos.z }); if (!s) { t.style.display = 'none'; continue; }
      t.style.display = 'block'; t.style.left = s.x + 'px'; t.style.top = (s.y - 6) + 'px'; t.textContent = (i + 1) + ' ' + b.sp.n; t.className = 'tag' + (i === fi ? ' on' : (i === hoverIdx ? ' hov' : ''));
    }
    if (fi >= 0 && bs[fi]) { b = bs[fi]; ring.setEnabled(true); ring.position.set(b.pos.x, b.pos.y + 0.15, b.pos.z); var d = B.Vector3.Distance(camera.position, ring.position); ring.scaling.setAll(Math.max(1.5, d * 0.1)); } else ring.setEnabled(false);
  }
  function updateHud(bs) {
    var air = bs.filter(function (b) { return b.state !== 'perched'; }), fi = sim.getFollow(), lead = bs[fi >= 0 ? fi : (air[0] ? air[0].idx : 0)], mode = S.modes[S.mode];
    setH('air', air.length + ' / ' + bs.length); setH('alt', (lead ? Math.max(0, lead.pos.y) : 0).toFixed(1) + ' m'); setH('spd', (lead ? Math.sqrt(lead.vel.x * lead.vel.x + lead.vel.y * lead.vel.y + lead.vel.z * lead.vel.z) : 0).toFixed(1) + ' m/s');
    setH('time', hourText(S.hour)); setH('mode', mode); setH('fps', Math.round(engine.getFps())); setH('q', qualityName() + (scaleLevel > 1 ? ' · ' + Math.round(100 / scaleLevel) + '%' : ''));
    if ($('status')) $('status').textContent = (mode === 'Director' && bs[dirS.i]) ? 'director · ' + bs[dirS.i].name.toLowerCase() + actText(bs[dirS.i]) : (fi >= 0 && bs[fi]) ? 'following · ' + bs[fi].name.toLowerCase() + actText(bs[fi]) + ' · esc to release' : (air.length ? air.length + ' aloft' : 'perched · press lift off');
    syncRoster();
    var f = engine.getFps(); /* automatic quality: render fewer pixels if the frame rate drops, more again when it recovers */
    if (f > 5) { if (f < 38) { fpsBad++; fpsGood = 0; } else if (f > 56) { fpsGood++; fpsBad = 0; } else { fpsBad = 0; fpsGood = 0; }
      if (fpsBad >= 3 && scaleLevel < 2) { scaleLevel += 0.25; engine.setHardwareScalingLevel(baseScale * scaleLevel); fpsBad = 0; } else if (fpsGood >= 14 && scaleLevel > 1) { scaleLevel -= 0.25; engine.setHardwareScalingLevel(baseScale * scaleLevel); fpsGood = 0; } }
  }

  /* ================= start ================= */
  NL.start = function (eng, cv) {
    engine = eng; canvas = cv; NL.engine = engine;
    var dpr = (window.devicePixelRatio || 1); baseScale = 1 / Math.min(dpr, 1.5); engine.setHardwareScalingLevel(baseScale);
    scene = new B.Scene(engine); NL.scene = scene; scene.skipPointerMovePicking = true;
    camera = new B.FreeCamera('cam', V3(cam.x, cam.y, cam.z), scene); camera.minZ = 0.1; camera.maxZ = 4500; camera.fov = cam.fov; camera.inputs.clear(); NL.camera = camera;
    var q = qualityName(); world = NL.buildWorld(scene, { quality: q }); NL.world = world;
    buildFx(); buildBirds();
    if (q !== 'low') { try { pipeline = new B.DefaultRenderingPipeline('pipe', false, scene, [camera]); pipeline.fxaaEnabled = true; pipeline.bloomEnabled = true; pipeline.bloomThreshold = 0.82; pipeline.bloomKernel = 48; pipeline.bloomScale = 0.5; applyGlare(); } catch (e) { pipeline = null; } }
    buildUI(); wireInput(); Snd.setVol(S.vol);
    sim.buildFlock(S.count); applyCount(); syncBtns(); syncSnd(); syncLaunch();
    for (var k = 0; k < 8; k++) NL.frame(0.016);
    var ld = $('loading'); if (ld) ld.style.display = 'none';
    return scene;
  };
  NL.render = function () { scene.render(); };
  if (!window.__NL_TEST__) {
    var go = function () {
      var cv = $('view'), eng;
      try { eng = new B.Engine(cv, true, { preserveDrawingBuffer: true, stencil: true, antialias: true }, false); } catch (e) { var er = $('err'); if (er) { er.style.display = 'block'; er.textContent = 'This needs WebGL, which your browser or device does not seem to support.'; } return; }
      NL.start(eng, cv); eng.runRenderLoop(function () { NL.frame(eng.getDeltaTime() / 1000); scene.render(); });
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
  }
})();
