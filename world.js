/* Nightjar Lagoon (Babylon.js) - the world: sky, terrain, lake, forest, shore, lighting */
(function () {
  'use strict';
  var NL = window.NL = window.NL || {}, B = window.BABYLON;
  var clamp = NL.clamp, ss = NL.ss, hash = NL.hash;
  function lerp(a, b, t) { return a + (b - a) * t; }
  function hex(h) { return [parseInt(h.substr(1, 2), 16) / 255, parseInt(h.substr(3, 2), 16) / 255, parseInt(h.substr(5, 2), 16) / 255]; }
  function mixC(a, b, t) { return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; }
  function c3(a, k) { k = k || 1; return new B.Color3(a[0] * k, a[1] * k, a[2] * k); }
  function rng(seed) { return function () { seed = (seed + 0x6D2B79F5) | 0; var t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  /* ---------- time of day ---------- */
  var SKY = [
    [0, '#05070f', '#0a1020', '#0b0f14', '#5870b0', 0.10], [4.6, '#0b1230', '#241733', '#141824', '#7a5a8a', 0.16],
    [6.3, '#1f2c5c', '#e07a3c', '#2a2420', '#ff8a44', 0.34], [8.5, '#3a72d0', '#b8c4de', '#3d4a42', '#fff2dc', 0.72],
    [12, '#4890f0', '#c8d6e8', '#46564a', '#fffaf0', 0.88], [16, '#3f74d0', '#d0d2e0', '#454f46', '#ffeed6', 0.74],
    [18, '#1e2a68', '#f07a3c', '#2a2420', '#ff7a38', 0.36], [19.4, '#0a0f30', '#7a3a48', '#161520', '#a05a54', 0.20],
    [21, '#05070f', '#0a1020', '#0b0f14', '#5870b0', 0.10], [24, '#05070f', '#0a1020', '#0b0f14', '#5870b0', 0.10]
  ];
  function skyAt(h) {
    h = ((h % 24) + 24) % 24; var i, a = SKY[0], b = SKY[1], t;
    for (i = 0; i < SKY.length - 1; i++) if (h >= SKY[i][0] && h <= SKY[i + 1][0]) { a = SKY[i]; b = SKY[i + 1]; break; }
    t = (h - a[0]) / Math.max(0.001, b[0] - a[0]);
    return { z: mixC(hex(a[1]), hex(b[1]), t), hz: mixC(hex(a[2]), hex(b[2]), t), gr: mixC(hex(a[3]), hex(b[3]), t), sun: mixC(hex(a[4]), hex(b[4]), t), amb: lerp(a[5], b[5], t) };
  }
  NL.skyAt = skyAt;
  NL.sunDirAt = function (hour) { var th = (hour - 6) / 12 * Math.PI, x = Math.cos(th) * 0.92, y = Math.sin(th), z = 0.34, l = Math.sqrt(x * x + y * y + z * z); return new B.Vector3(x / l, y / l, z / l); };

  /* ---------- sky shader ---------- */
  B.Effect.ShadersStore.nlskyVertexShader = 'precision highp float;attribute vec3 position;uniform mat4 worldViewProjection;varying vec3 vDir;void main(void){vDir=position;gl_Position=worldViewProjection*vec4(position,1.0);}';
  B.Effect.ShadersStore.nlskyFragmentShader = [
    '#ifdef GL_FRAGMENT_PRECISION_HIGH', 'precision highp float;', '#else', 'precision mediump float;', '#endif',
    'varying vec3 vDir;',
    'uniform vec3 zenith;uniform vec3 horizon;uniform vec3 ground;uniform vec3 sunDir;uniform vec3 sunColor;uniform vec3 moonDir;',
    'uniform vec3 cloudLit;uniform vec3 cloudShade;uniform float night;uniform float time;uniform float sunStrength;uniform float glare;uniform float cover;uniform vec2 wind;',
    'float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}',
    'float noise(vec2 p){vec2 i=floor(p);vec2 f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(hash(i),hash(i+vec2(1.0,0.0)),f.x),mix(hash(i+vec2(0.0,1.0)),hash(i+vec2(1.0,1.0)),f.x),f.y);}',
    'float fbm(vec2 p){float a=0.5;float t=0.0;for(int i=0;i<5;i++){t+=a*noise(p);p=p*2.03+vec2(1.7,9.2);a*=0.5;}return t;}',
    'void main(void){',
    ' vec3 d=normalize(vDir);float h=d.y;',
    ' vec3 col=mix(horizon,zenith,pow(clamp(h,0.0,1.0),0.5));',
    ' col=mix(col,ground,clamp(-h*4.0,0.0,1.0));',
    ' float sd=max(dot(d,sunDir),0.0);',
    ' col+=sunColor*(pow(sd,6.0)*0.16+pow(sd,90.0)*0.5)*glare*sunStrength;',
    ' col=mix(col,sunColor*1.6,smoothstep(0.99935,0.99975,sd)*sunStrength*step(-0.02,h));',
    ' float md=max(dot(d,moonDir),0.0);',
    ' col+=vec3(0.55,0.65,0.95)*pow(md,50.0)*0.22*night*glare;',
    ' col=mix(col,vec3(0.95,0.97,1.0),smoothstep(0.99955,0.99985,md)*night*step(-0.02,h));',
    ' if(night>0.04&&h>0.0){vec3 p=d*170.0;vec3 ip=floor(p);float rn=hash(ip.xy+vec2(ip.z*1.7,ip.z*0.3));float dd=length(fract(p)-0.5);float tw=0.6+0.4*sin(time*2.5+rn*40.0);',
    '  col+=vec3(1.0)*step(0.9965,rn)*smoothstep(0.38,0.0,dd)*night*tw*(0.35+0.65*rn)*smoothstep(0.0,0.15,h);}',
    ' if(h>0.015){vec2 uv=d.xz/(h+0.18)*0.9+wind*time*0.012;float c=fbm(uv*1.1);float c2=fbm(uv*1.1+sunDir.xz*0.07);',
    '  float dens=smoothstep(0.56-cover*0.18,0.82,c)*smoothstep(0.015,0.2,h);float lit=clamp((c-c2)*7.0+0.55,0.0,1.0);',
    '  vec3 cc=mix(cloudShade,cloudLit,lit);col=mix(col,cc,dens*0.88);}',
    ' gl_FragColor=vec4(col,1.0);}'
  ].join('\n');

  /* ---------- tiny mesh builder for low-poly plants and rocks ---------- */
  function MB() { return { p: [], i: [], c: [] }; }
  function addCone(m, cx, cy, cz, rb, rt, h, seg, c0, c1, jit, rnd) {
    var base = m.p.length / 3, s, k, a, r, j, col, i0, i1, j0, j1, v, cen;
    for (k = 0; k < 2; k++) for (s = 0; s < seg; s++) {
      a = s / seg * 6.2832; r = (k ? rt : rb) * (1 + (rnd() - 0.5) * jit); j = 0.92 + rnd() * 0.16; col = k ? c1 : c0;
      m.p.push(cx + Math.cos(a) * r, cy + k * h + (k ? (rnd() - 0.5) * jit * h * 0.2 : 0), cz + Math.sin(a) * r); m.c.push(col[0] * j, col[1] * j, col[2] * j, 1);
    }
    for (s = 0; s < seg; s++) { i0 = base + s; i1 = base + (s + 1) % seg; j0 = base + seg + s; j1 = base + seg + (s + 1) % seg; m.i.push(i0, j0, i1, i1, j0, j1); }
    cen = m.p.length / 3; m.p.push(cx, cy, cz); m.c.push(c0[0] * 0.6, c0[1] * 0.6, c0[2] * 0.6, 1); /* underside */
    for (s = 0; s < seg; s++) m.i.push(cen, base + (s + 1) % seg, base + s);
  }
  function addBlob(m, cx, cy, cz, rx, ry, rz, cDark, cLight, jit, rnd, L, M) {
    var base = m.p.length / 3, i, j, th, ph, d, x, y, z, t, col;
    L = L || 6; M = M || 10;
    for (i = 0; i <= L; i++) for (j = 0; j < M; j++) {
      th = i / L * Math.PI; ph = j / M * 6.2832; d = 1 + (rnd() - 0.5) * jit; x = Math.sin(th) * Math.cos(ph); y = Math.cos(th); z = Math.sin(th) * Math.sin(ph);
      t = clamp((y + 1) / 2 + (rnd() - 0.5) * 0.18, 0, 1); col = mixC(cDark, cLight, t);
      m.p.push(cx + x * rx * d, cy + y * ry * d, cz + z * rz * d); m.c.push(col[0], col[1], col[2], 1);
    }
    for (i = 0; i < L; i++) for (j = 0; j < M; j++) { var a = base + i * M + j, b = base + i * M + (j + 1) % M, c = base + (i + 1) * M + j, e = base + (i + 1) * M + (j + 1) % M; m.i.push(a, c, b, b, c, e); }
  }
  function finish(name, m, scene) { /* makes the mesh, with outward-facing triangles */
    var mesh = new B.Mesh(name, scene), vd = new B.VertexData(), nrm = [], k, sum = 0, cx = 0, cz = 0, n = m.p.length / 3;
    vd.positions = m.p.slice(); vd.indices = m.i.slice(); vd.colors = m.c.slice();
    B.VertexData.ComputeNormals(vd.positions, vd.indices, nrm);
    for (k = 0; k < n; k++) { cx += m.p[k * 3]; cz += m.p[k * 3 + 2]; } cx /= n; cz /= n;
    for (k = 0; k < n; k++) sum += nrm[k * 3] * (m.p[k * 3] - cx) + nrm[k * 3 + 2] * (m.p[k * 3 + 2] - cz);
    if (sum < 0) { for (k = 0; k < vd.indices.length; k += 3) { var t = vd.indices[k + 1]; vd.indices[k + 1] = vd.indices[k + 2]; vd.indices[k + 2] = t; } nrm = []; B.VertexData.ComputeNormals(vd.positions, vd.indices, nrm); }
    vd.normals = nrm; vd.applyToMesh(mesh); return mesh;
  }

  NL.mesh = { MB: MB, addCone: addCone, addBlob: addBlob, finish: finish, mixC: mixC, hex: hex, rng: rng };
  NL.buildWorld = function (scene, opts) {
    opts = opts || {};
    var W = { scene: scene, meshes: [], casters: [], mirrorList: [], q: opts.quality || 'high' };
    var rnd = rng(20260);

    /* ===== lights, fog, tone ===== */
    var hemi = new B.HemisphericLight('hemi', new B.Vector3(0, 1, 0), scene); hemi.specular = new B.Color3(0, 0, 0);
    var key = new B.DirectionalLight('key', new B.Vector3(-0.5, -1, 0.3).normalize(), scene);
    key.autoUpdateExtends = false; key.orthoLeft = -125; key.orthoRight = 125; key.orthoTop = 125; key.orthoBottom = -125; key.shadowMinZ = 5; key.shadowMaxZ = 700;
    scene.fogMode = B.Scene.FOGMODE_EXP2; scene.fogDensity = 0.0011; scene.fogColor = new B.Color3(0.4, 0.45, 0.6);
    var ip = scene.imageProcessingConfiguration;
    ip.toneMappingEnabled = true; ip.toneMappingType = B.ImageProcessingConfiguration.TONEMAPPING_ACES; ip.contrast = 1.12; ip.exposure = 1.0;
    ip.vignetteEnabled = true; ip.vignetteWeight = 1.4; ip.vignetteStretch = 0.4; ip.vignetteColor = new B.Color4(0, 0, 0, 0);
    W.hemi = hemi; W.key = key;
    var shadow = null;
    if (W.q !== 'low') {
      shadow = new B.ShadowGenerator(W.q === 'medium' ? 1024 : 2048, key); shadow.usePoissonSampling = true; shadow.bias = 0.0007; shadow.normalBias = 0.03; shadow.darkness = 0.28;
    }
    W.shadow = shadow;
    function cast(mesh) { if (shadow) shadow.addShadowCaster(mesh); W.casters.push(mesh); }
    NL.castShadow = cast;

    /* ===== sky ===== */
    var sky = B.MeshBuilder.CreateSphere('sky', { diameter: 6000, segments: 32, sideOrientation: B.Mesh.BACKSIDE }, scene);
    var skyMat = new B.ShaderMaterial('sky', scene, { vertex: 'nlsky', fragment: 'nlsky' }, { attributes: ['position'], uniforms: ['worldViewProjection', 'zenith', 'horizon', 'ground', 'sunDir', 'sunColor', 'moonDir', 'cloudLit', 'cloudShade', 'night', 'time', 'sunStrength', 'glare', 'cover', 'wind'] });
    skyMat.backFaceCulling = false; skyMat.disableDepthWrite = true; sky.material = skyMat; sky.infiniteDistance = true; sky.isPickable = false; sky.alwaysSelectAsActiveMesh = true;
    W.sky = sky; W.skyMat = skyMat;

    /* ===== terrain: a polar grid, fine near the lake and coarse toward the far mountains ===== */
    var RINGS = 150, SEG = 220, RMAX = 1500, rings = [], j, k, vcount = RINGS * SEG;
    for (k = 0; k < RINGS; k++) rings.push(RMAX * Math.pow(k / (RINGS - 1), 2.4));
    var pos = new Float32Array(vcount * 3), col = new Float32Array(vcount * 4), uv = new Float32Array(vcount * 2), idx = [], nrm = [];
    function terrainColor(x, z, h, r, out) {
      var sl = NL.slope(x, z), n1 = NL.fbm(x * 0.05, z * 0.05, 3, 11), n2 = NL.fbm(x * 0.4, z * 0.4, 2, 21), g, c;
      if (h < 0.05) { c = mixC([0.6, 0.55, 0.42], [0.10, 0.12, 0.13], clamp(-h / 2.2, 0, 1)); }
      else if (r < 38 && h < 1.5) { c = mixC([0.5, 0.45, 0.33], [0.78, 0.7, 0.52], clamp((h - 0.05) / 1.2, 0, 1)); c = mixC(c, [0.34, 0.4, 0.2], ss(30, 38, r) * 0.8); }
      else {
        g = mixC([0.17, 0.30, 0.1], [0.33, 0.43, 0.17], n1); g = mixC(g, [0.5, 0.45, 0.25], ss(0.55, 0.8, n2) * 0.4);
        g = mixC(g, [0.1, 0.2, 0.08], NL.fbm(x * 0.02, z * 0.02, 3, 5) > 0.55 ? 0.5 : 0); /* darker forest floor */
        c = g;
        if (h > 35) c = mixC(c, [0.45, 0.42, 0.36], ss(35, 80, h));
        if (sl > 0.5) c = mixC(c, [0.4, 0.38, 0.36], clamp((sl - 0.5) * 2.5, 0, 0.9));
        if (h > 95) c = mixC(c, [0.93, 0.95, 1.0], ss(95, 130, h) * clamp(1.4 - sl * 1.2, 0, 1));
      }
      var v = 0.93 + n2 * 0.14; out[0] = c[0] * v; out[1] = c[1] * v; out[2] = c[2] * v;
    }
    var tmp = [0, 0, 0];
    for (k = 0; k < RINGS; k++) for (j = 0; j < SEG; j++) {
      var a = j / SEG * 6.2832, x = Math.cos(a) * rings[k], z = Math.sin(a) * rings[k], h = NL.height(x, z), vi = k * SEG + j;
      pos[vi * 3] = x; pos[vi * 3 + 1] = h; pos[vi * 3 + 2] = z; uv[vi * 2] = x * 0.16; uv[vi * 2 + 1] = z * 0.16;
      terrainColor(x, z, h, rings[k], tmp); col[vi * 4] = tmp[0]; col[vi * 4 + 1] = tmp[1]; col[vi * 4 + 2] = tmp[2]; col[vi * 4 + 3] = 1;
    }
    for (k = 0; k < RINGS - 1; k++) for (j = 0; j < SEG; j++) { var a0 = k * SEG + j, a1 = k * SEG + (j + 1) % SEG, b0 = (k + 1) * SEG + j, b1 = (k + 1) * SEG + (j + 1) % SEG; idx.push(a0, b0, a1, a1, b0, b1); }
    B.VertexData.ComputeNormals(pos, idx, nrm);
    var up = 0; for (k = 20; k < 60; k++) up += nrm[(k * SEG + 5) * 3 + 1]; if (up < 0) { for (k = 0; k < idx.length; k += 3) { var tt = idx[k + 1]; idx[k + 1] = idx[k + 2]; idx[k + 2] = tt; } nrm = []; B.VertexData.ComputeNormals(pos, idx, nrm); }
    var terrain = new B.Mesh('terrain', scene), tvd = new B.VertexData();
    tvd.positions = pos; tvd.indices = idx; tvd.normals = nrm; tvd.colors = col; tvd.uvs = uv; tvd.applyToMesh(terrain);
    var tmat = new B.StandardMaterial('terrainMat', scene); tmat.specularColor = new B.Color3(0, 0, 0); tmat.diffuseColor = new B.Color3(1, 1, 1);
    var gtex = new B.DynamicTexture('grain', 128, scene, true), gctx = gtex.getContext(), gd = gctx.createImageData(128, 128), q;
    for (q = 0; q < 128 * 128; q++) { var gv = 200 + Math.floor(rnd() * 55); gd.data[q * 4] = gv; gd.data[q * 4 + 1] = gv; gd.data[q * 4 + 2] = gv; gd.data[q * 4 + 3] = 255; }
    gctx.putImageData(gd, 0, 0); gtex.update(); gtex.wrapU = gtex.wrapV = B.Texture.WRAP_ADDRESSMODE; tmat.diffuseTexture = gtex;
    terrain.material = tmat; terrain.receiveShadows = true; terrain.isPickable = false; terrain.freezeWorldMatrix();
    W.terrain = terrain; W.mirrorList.push(terrain, sky);

    /* ===== lake ===== */
    var water = B.MeshBuilder.CreateGround('water', { width: 64, height: 64, subdivisions: 1 }, scene);
    var wmat = new B.StandardMaterial('waterMat', scene);
    wmat.diffuseColor = new B.Color3(0.02, 0.06, 0.09); wmat.specularColor = new B.Color3(0.9, 0.9, 0.9); wmat.specularPower = 220; wmat.alpha = 0.9; wmat.backFaceCulling = false;
    var ntex = new B.DynamicTexture('waterNormal', 256, scene, true), nctx = ntex.getContext(), nd = nctx.createImageData(256, 256), uu, vv, hx, hz, f, tp = 6.2832 / 256;
    var wavesU = [[2, 3, 0.5], [3, 1, 0.4], [5, 4, 0.22], [7, 2, 0.15], [4, 9, 0.12], [11, 6, 0.08]];
    for (vv = 0; vv < 256; vv++) for (uu = 0; uu < 256; uu++) {
      hx = 0; hz = 0;
      for (f = 0; f < wavesU.length; f++) { var ph = (uu * wavesU[f][0] + vv * wavesU[f][1]) * tp + f * 1.3; hx += Math.cos(ph) * wavesU[f][0] * wavesU[f][2]; hz += Math.cos(ph) * wavesU[f][1] * wavesU[f][2]; }
      var nx = -hx * 0.06, nz = -hz * 0.06, nl = Math.sqrt(nx * nx + nz * nz + 1), o = (vv * 256 + uu) * 4;
      nd.data[o] = (nx / nl * 0.5 + 0.5) * 255; nd.data[o + 1] = (nz / nl * 0.5 + 0.5) * 255; nd.data[o + 2] = (1 / nl * 0.5 + 0.5) * 255; nd.data[o + 3] = 255;
    }
    nctx.putImageData(nd, 0, 0); ntex.update(); ntex.wrapU = ntex.wrapV = B.Texture.WRAP_ADDRESSMODE; ntex.uScale = ntex.vScale = 7; wmat.bumpTexture = ntex; wmat.bumpTexture.level = 0.35;
    water.material = wmat; water.position.y = 0; water.isPickable = true; water.receiveShadows = false;
    W.water = water; W.waterMat = wmat; W.ntex = ntex;
    if (W.q !== 'low') {
      var mirror = new B.MirrorTexture('mirror', W.q === 'medium' ? { ratio: 0.35 } : { ratio: 0.55 }, scene, true);
      mirror.mirrorPlane = new B.Plane(0, -1, 0, 0); mirror.level = 0.8; mirror.adaptiveBlurKernel = 0;
      wmat.reflectionTexture = mirror; W.mirror = mirror;
      wmat.reflectionFresnelParameters = new B.FresnelParameters(); wmat.reflectionFresnelParameters.bias = 0.12; wmat.reflectionFresnelParameters.power = 2.4; wmat.reflectionFresnelParameters.leftColor = new B.Color3(0.15, 0.15, 0.15); wmat.reflectionFresnelParameters.rightColor = new B.Color3(1, 1, 1);
    }

    /* ===== plants and rocks (thin instances: thousands for the price of a few) ===== */
    var T = [0.12, 0.08, 0.05], P = {}, m;
    function pine(tiers, R, H, spread, cA, cB) {
      var mb = MB(), t; addCone(mb, 0, 0, 0, 0.3, 0.17, 2.6, 7, [0.24, 0.15, 0.09], [0.3, 0.2, 0.12], 0.1, rnd);
      for (t = 0; t < tiers; t++) addCone(mb, 0, 1.5 + t * spread, 0, R * (1 - t * (0.95 / tiers)), 0.0, H * (1 - t * 0.03), 8, cA, cB, 0.14, rnd);
      return mb;
    }
    P.pineA = finish('pineA', pine(6, 2.3, 2.4, 1.2, [0.05, 0.16, 0.08], [0.16, 0.36, 0.15]), scene);
    P.spruce = finish('spruce', pine(8, 1.7, 2.1, 1.0, [0.04, 0.14, 0.09], [0.12, 0.3, 0.16]), scene);
    m = MB(); addCone(m, 0, 0, 0, 0.34, 0.2, 3.4, 7, [0.26, 0.17, 0.1], [0.34, 0.23, 0.14], 0.12, rnd);
    addBlob(m, 0, 5.2, 0, 2.9, 2.5, 2.9, [0.07, 0.2, 0.06], [0.3, 0.48, 0.13], 0.3, rnd, 6, 10);
    addBlob(m, 1.7, 4.2, 0.9, 1.9, 1.7, 1.9, [0.07, 0.2, 0.06], [0.26, 0.44, 0.12], 0.3, rnd, 5, 9);
    addBlob(m, -1.6, 4.4, -0.8, 1.9, 1.6, 2.0, [0.07, 0.19, 0.06], [0.27, 0.45, 0.13], 0.3, rnd, 5, 9);
    addBlob(m, 0.3, 6.6, -0.4, 1.7, 1.5, 1.8, [0.09, 0.22, 0.07], [0.34, 0.52, 0.15], 0.3, rnd, 5, 9);
    P.broad = finish('broad', m, scene);
    m = MB(); addBlob(m, 0, 0.45, 0, 0.9, 0.75, 0.9, [0.07, 0.17, 0.06], [0.24, 0.4, 0.12], 0.3, rnd, 4, 8); addBlob(m, 0.7, 0.35, 0.3, 0.6, 0.5, 0.6, [0.07, 0.17, 0.06], [0.22, 0.38, 0.11], 0.3, rnd, 4, 7);
    P.bush = finish('bush', m, scene);
    m = MB(); addBlob(m, 0, 0.3, 0, 1.0, 0.7, 0.9, [0.2, 0.2, 0.21], [0.52, 0.5, 0.48], 0.5, rnd, 5, 8); P.rock = finish('rock', m, scene);
    m = MB(); addCone(m, 0, 0, 0, 0.05, 0.0, 2.2, 3, [0.36, 0.33, 0.16], [0.7, 0.62, 0.34], 0.2, rnd); P.reed = finish('reed', m, scene);
    m = MB(); addCone(m, 0, 0, 0, 0.5, 0.45, 0.04, 10, [0.1, 0.3, 0.12], [0.16, 0.42, 0.16], 0.1, rnd); P.lily = finish('lily', m, scene);
    var pmat = new B.StandardMaterial('plantMat', scene); pmat.specularColor = new B.Color3(0, 0, 0); pmat.diffuseColor = new B.Color3(1, 1, 1); pmat.backFaceCulling = false;
    var rmat = new B.StandardMaterial('rockMat', scene); rmat.specularColor = new B.Color3(0.05, 0.05, 0.05);
    ['pineA', 'spruce', 'broad', 'bush', 'rock', 'reed', 'lily'].forEach(function (n) { P[n].material = (n === 'rock') ? rmat : pmat; P[n].receiveShadows = true; P[n].isPickable = false; P[n].alwaysSelectAsActiveMesh = true; });
    var lists = { pineA: [], spruce: [], broad: [], bush: [], rock: [], reed: [], lily: [] };
    function put(kind, x, y, z, sx, sy, yaw, tint) {
      lists[kind].push({ x: x, y: y, z: z, sx: sx, sy: sy, yaw: yaw, t: tint || [1, 1, 1] });
    }
    var counts = { pineA: W.q === 'low' ? 450 : 800, spruce: W.q === 'low' ? 200 : 380, broad: W.q === 'low' ? 160 : 320, bush: 420, rock: 150 }, tries = 0, n, r, a2, x, z, hh, dens, tint, sc;
    while (tries++ < 60000 && (lists.pineA.length < counts.pineA || lists.spruce.length < counts.spruce || lists.broad.length < counts.broad || lists.bush.length < counts.bush || lists.rock.length < counts.rock)) {
      r = 36 + Math.pow(rnd(), 0.62) * 330; a2 = rnd() * 6.2832; x = Math.cos(a2) * r; z = Math.sin(a2) * r; hh = NL.height(x, z);
      if (hh > 75 || NL.slope(x, z) > 0.75) continue;
      dens = NL.fbm(x * 0.017, z * 0.017, 3, 5); if (rnd() > ss(0.4, 0.62, dens) + 0.05) continue;
      tint = [0.85 + rnd() * 0.3, 0.88 + rnd() * 0.24, 0.85 + rnd() * 0.3]; sc = 0.7 + rnd() * 0.9;
      var lowland = 1 - ss(4, 40, hh), pick = rnd();
      if (pick < 0.12 && lists.bush.length < counts.bush) put('bush', x, hh - 0.05, z, sc * 0.9, sc * 0.9, rnd() * 6.28, tint);
      else if (pick < 0.16 && lists.rock.length < counts.rock) put('rock', x, hh - 0.1, z, sc * 1.4, sc * 1.1, rnd() * 6.28, [0.9 + rnd() * 0.2, 0.9 + rnd() * 0.2, 0.9 + rnd() * 0.2]);
      else if (rnd() < lowland * 0.8 && lists.broad.length < counts.broad) { var au = rnd() < 0.18; put('broad', x, hh - 0.1, z, sc, sc * (0.9 + rnd() * 0.3), rnd() * 6.28, au ? [1.7, 1.0, 0.45] : tint); }
      else if (rnd() < 0.5 && lists.spruce.length < counts.spruce) put('spruce', x, hh - 0.1, z, sc, sc * (0.9 + rnd() * 0.5), rnd() * 6.28, tint);
      else if (lists.pineA.length < counts.pineA) put('pineA', x, hh - 0.1, z, sc, sc * (0.9 + rnd() * 0.5), rnd() * 6.28, tint);
    }
    for (n = 0; n < 110; n++) { /* reed clusters on the shore */
      a2 = rnd() * 6.2832; r = 25.2 + rnd() * 3.6; x = Math.cos(a2) * r; z = Math.sin(a2) * r;
      for (k = 0; k < 5; k++) { var xx = x + (rnd() - 0.5) * 1.6, zz = z + (rnd() - 0.5) * 1.6, hy = NL.height(xx, zz); if (hy > -0.9) put('reed', xx, hy - 0.05, zz, 0.7 + rnd() * 0.6, 0.4 + rnd() * 0.5, rnd() * 6.28, [0.9 + rnd() * 0.25, 0.9 + rnd() * 0.2, 0.8 + rnd() * 0.2]); }
    }
    for (n = 0; n < 36; n++) { a2 = rnd() * 6.2832; r = 3 + Math.sqrt(rnd()) * 20; put('lily', Math.cos(a2) * r, 0.03, Math.sin(a2) * r, 0.6 + rnd() * 0.7, 1, rnd() * 6.28, [0.9 + rnd() * 0.2, 1, 0.9 + rnd() * 0.2]); }
    Object.keys(lists).forEach(function (kind) {
      var L = lists[kind], buf = new Float32Array(L.length * 16), cbuf = new Float32Array(L.length * 4), it, mat = new B.Matrix();
      for (it = 0; it < L.length; it++) {
        var e = L[it]; B.Matrix.ComposeToRef(new B.Vector3(e.sx, e.sy, e.sx), B.Quaternion.RotationAxis(B.Axis.Y, e.yaw), new B.Vector3(e.x, e.y, e.z), mat); mat.copyToArray(buf, it * 16);
        cbuf[it * 4] = e.t[0]; cbuf[it * 4 + 1] = e.t[1]; cbuf[it * 4 + 2] = e.t[2]; cbuf[it * 4 + 3] = 1;
      }
      if (!L.length) { P[kind].setEnabled(false); return; }
      P[kind].thinInstanceSetBuffer('matrix', buf, 16, true); P[kind].thinInstanceSetBuffer('color', cbuf, 4, true); P[kind].thinInstanceRefreshBoundingInfo(true);
      if (kind !== 'lily' && kind !== 'reed') cast(P[kind]);
      if (kind !== 'lily') W.mirrorList.push(P[kind]); else W.mirrorList.push();
    });
    W.plants = P; W.counts = { pine: lists.pineA.length, spruce: lists.spruce.length, broad: lists.broad.length, bush: lists.bush.length, rock: lists.rock.length, reed: lists.reed.length };

    /* ===== perch posts on rock mounds ===== */
    var wood = new B.StandardMaterial('wood', scene); wood.diffuseColor = new B.Color3(0.32, 0.22, 0.14); wood.specularColor = new B.Color3(0.04, 0.04, 0.04);
    var moundProto = (function () { var mb = MB(); addBlob(mb, 0, 0.1, 0, 1.9, 0.75, 1.9, [0.2, 0.2, 0.21], [0.5, 0.49, 0.47], 0.25, rnd, 6, 12); return finish('mound', mb, scene); })();
    moundProto.material = rmat; moundProto.setEnabled(false);
    W.posts = NL.PERCH.map(function (p, i) {
      var mound = moundProto.clone('mound' + i); mound.setEnabled(true); mound.position.set(p.x, p.y - 0.05, p.z); mound.rotation.y = i * 1.7; mound.receiveShadows = true; cast(mound); W.mirrorList.push(mound);
      var post = B.MeshBuilder.CreateCylinder('post' + i, { height: NL.POST_H + 0.1, diameterTop: 0.3, diameterBottom: 0.4, tessellation: 9 }, scene);
      post.material = wood; post.position.set(p.x, p.y + NL.POST_H / 2 + 0.2, p.z); post.receiveShadows = true; cast(post); W.mirrorList.push(post);
      return post;
    });
    if (W.mirror) W.mirror.renderList = W.mirrorList;

    /* ===== per-frame environment ===== */
    W.update = function (dt, hour, S) {
      var sk = skyAt(hour), sd = NL.sunDirAt(hour), md = sd.scale(-1), dayF = clamp(sd.y * 2 + 0.14, 0, 1), nightF = 1 - dayF, glare = (S.glare == null ? 0.35 : S.glare) * 2;
      var dusk = clamp(1 - Math.abs(sd.y) * 4, 0, 1); /* warm light near the horizon */
      var hz = mixC(sk.hz, sk.z, 0.08);
      scene.fogColor = c3(mixC(hz, [0.1, 0.12, 0.2], 0.1)); scene.fogDensity = 0.0010 + 0.0006 * nightF; scene.clearColor = new B.Color4(hz[0], hz[1], hz[2], 1);
      skyMat.setColor3('zenith', c3(sk.z)); skyMat.setColor3('horizon', c3(hz)); skyMat.setColor3('ground', c3(mixC(sk.gr, sk.hz, 0.3)));
      skyMat.setVector3('sunDir', sd); skyMat.setColor3('sunColor', c3(sk.sun)); skyMat.setVector3('moonDir', md);
      skyMat.setColor3('cloudLit', c3(mixC(mixC([0.96, 0.96, 0.98], sk.sun, dusk * 0.8), [0.12, 0.14, 0.22], nightF * 0.85)));
      skyMat.setColor3('cloudShade', c3(mixC(mixC([0.55, 0.6, 0.7], sk.hz, dusk * 0.6), [0.04, 0.05, 0.1], nightF * 0.9)));
      skyMat.setFloat('night', clamp(nightF * 1.2 - 0.1, 0, 1)); skyMat.setFloat('time', S.time); skyMat.setFloat('sunStrength', clamp(sd.y * 4 + 1.2, 0, 1) * (1 - nightF * 0.2));
      skyMat.setFloat('glare', glare); skyMat.setFloat('cover', 0.35 + 0.3 * Math.abs(S.wind)); skyMat.setVector2('wind', new B.Vector2(Math.cos(S.wind * 1.2 + 0.4) * 3, Math.sin(S.wind * 1.2 + 0.4) * 3));
      var twi = clamp(1 - Math.abs(sd.y + 0.04) * 5, 0, 1); /* twilight */
      hemi.diffuse = c3(mixC(mixC(sk.z, [0.45, 0.55, 0.9], nightF * 0.5), [1, 0.62, 0.42], twi * 0.55 + 0.35 * dayF)); hemi.groundColor = c3(mixC(sk.gr, sk.hz, 0.5)); hemi.intensity = 0.42 + 0.5 * sk.amb + 0.3 * twi;
      var sunI = 2.6 * ss(-0.14, 0.22, sd.y), moonI = 0.95 * ss(0.0, 0.3, md.y) * nightF, useSun = sd.y > -0.12;
      if (useSun) { key.direction = sd.scale(-1); key.diffuse = c3(mixC(sk.sun, [1, 0.97, 0.9], dayF * 0.5)); key.intensity = sunI; } else { key.direction = md.scale(-1); key.diffuse = new B.Color3(0.55, 0.66, 1.0); key.intensity = moonI; }
      key.specular = key.diffuse; var dir = key.direction; key.position = new B.Vector3(-dir.x * 220, -dir.y * 220, -dir.z * 220);
      ip.exposure = 0.95 + 0.35 * nightF; W.dayF = dayF;
      W.ntex.uOffset += dt * 0.012 * (1 + Math.abs(S.wind)); W.ntex.vOffset += dt * 0.008;
      var ws = W.waterMat; ws.diffuseColor = c3(mixC([0.02, 0.06, 0.09], sk.hz, 0.12)); ws.specularColor = c3([1, 1, 1], 0.9 * clamp(sd.y * 3 + 0.3, 0.1, 1));
    };
    return W;
  };
})();
