/* Nightjar Lagoon (Babylon.js) - shared terrain: one height function used by the scene, the birds and the effects */
(function () {
  'use strict';
  var NL = window.NL = window.NL || {};
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function ss(a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  function hash(ix, iz, s) {
    var h = Math.imul(ix, 374761393) ^ Math.imul(iz, 668265263) ^ Math.imul(s, 1442695041);
    h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296;
  }
  function vn(x, z, s) {
    var ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz, u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
    var a = hash(ix, iz, s), b = hash(ix + 1, iz, s), c = hash(ix, iz + 1, s), d = hash(ix + 1, iz + 1, s);
    var top = a + (b - a) * u, bot = c + (d - c) * u; return top + (bot - top) * v;
  }
  function fbm(x, z, oct, s) { var a = 0.5, f = 1, t = 0, n = 0, i; for (i = 0; i < oct; i++) { t += a * vn(x * f, z * f, s + i * 17); n += a; a *= 0.5; f *= 2.03; } return t / n; }
  function ridged(x, z, oct, s) { var a = 0.5, f = 1, t = 0, n = 0, i, r; for (i = 0; i < oct; i++) { r = 1 - Math.abs(2 * vn(x * f, z * f, s + i * 31) - 1); t += a * r * r; n += a; a *= 0.5; f *= 2.1; } return t / n; }
  NL.clamp = clamp; NL.ss = ss; NL.vn = vn; NL.fbm = fbm; NL.hash = hash;
  var LAKE_R = 26, SUNSET_AZ = 2.78;
  NL.LAKE_R = LAKE_R;
  NL.height = function (x, z) {
    var r = Math.sqrt(x * x + z * z), h, q, roll, amp, az, d, valley, m;
    if (r < LAKE_R) { q = r / LAKE_R; h = -2.8 * (1 - q * q); } else h = 1.0 * ss(LAKE_R, 34, r);
    roll = (fbm(x * 0.012, z * 0.012, 4, 3) - 0.5) * 2;
    amp = 1.2 + ss(40, 150, r) * 12;
    h += roll * amp * ss(30, 46, r);
    if (r > 100) { /* mountain ring with a wide valley toward the sunset */
      az = Math.atan2(z, x); d = Math.abs((((az - SUNSET_AZ + Math.PI) % 6.2832) + 6.2832) % 6.2832 - Math.PI);
      valley = 1 - 0.8 * Math.exp(-(d * d) / 0.3);
      m = ss(100, 520, r) * (35 + 190 * ridged(x * 0.0042, z * 0.0042, 5, 9)) * valley * (1 - 0.55 * ss(1000, 1450, r));
      h += m;
    }
    return h;
  };
  NL.slope = function (x, z) { var e = 2, hx = NL.height(x + e, z) - NL.height(x - e, z), hz = NL.height(x, z + e) - NL.height(x, z - e); return Math.sqrt(hx * hx + hz * hz) / (2 * e); };
  /* perch posts stand on the shore ring (angles in degrees) */
  NL.POST_H = 1.15;
  NL.PERCH = [21, 146, 70, 243, 339, 191, 105, 215, 290, 45, 167, 315].map(function (deg, i) {
    var a = deg * Math.PI / 180, r = 31 + (i % 3) * 0.7, x = Math.cos(a) * r, z = Math.sin(a) * r;
    return { x: x, y: NL.height(x, z), z: z };
  });
})();
