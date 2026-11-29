/* Tinker Trackers — dependency-free animated generation progress.
   Usage (script):  const t = Trackers.create(el, { type: "rubik" });
   Usage (module):  import Trackers from "./trackers.esm.js";
*/
(function (global) {
  "use strict";

  var VERSION = "1.1.0";
  var DEFAULT_TYPE = "rubik";
  var PHASES = {
    loading: "Loading model",
    thinking: "Thinking",
    writing: "Writing",
    done: "Done",
    stopped: "Stopped",
    error: "Error"
  };
  var TYPE_META = [
    { id: "rubik",       group: "classic", label: "Rubik's cube",   blurb: "A real 3x3 cube that scrambles with layer turns and solves itself when the job finishes." },
    { id: "pangaea",     group: "cosmic",  label: "Pangaea",        blurb: "A supercontinent on a spinning globe drifts apart into today's continents." },
    { id: "snowball",    group: "cosmic",  label: "Snowball Earth", blurb: "Ice caps creep from the poles until the planet is a gleaming ice ball." },
    { id: "mars",        group: "cosmic",  label: "Mars",           blurb: "A blue, cloudy, habitable Mars dries into the red planet we know." },
    { id: "pulsar",      group: "cosmic",  label: "Pulsar",         blurb: "A neutron star whose lighthouse beams spin faster as tokens stream." },
    { id: "blackhole",   group: "cosmic",  label: "Black hole",     blurb: "An accretion disk swells around a lensed starfield; jets fire at the end." },
    { id: "solar",       group: "cosmic",  label: "Solar system",   blurb: "A miniature orrery: planets lock into orbit as the system assembles." },
    { id: "dna",         group: "cosmic",  label: "DNA helix",      blurb: "A double helix whose base pairs assemble up the rungs as tokens stream." },
    { id: "reel",        group: "classic", label: "Clapperboard",   blurb: "A film slate and ticking reel — made for video prompt tools. Claps on done." },
    { id: "tetris",      group: "classic", label: "Tetris",         blurb: "Streamed words become falling tetrominoes; lines clear as you go." },
    { id: "hourglass",   group: "classic", label: "Hourglass",      blurb: "Sand falls from the upper bulb; the glass flips when the phase changes." },
    { id: "typewriter",  group: "classic", label: "Typewriter",     blurb: "A carriage types across the page and the bell dings when the job finishes." },
    { id: "flipclock",   group: "classic", label: "Flip-clock",     blurb: "Split-flap digits count percent; they land on 100 when the job finishes." },
    { id: "vinyl",       group: "classic", label: "Vinyl",          blurb: "A record spins while the tonearm tracks inward, then lifts at the end." },
    { id: "scope",       group: "playful", label: "Oscilloscope",   blurb: "A phosphor trace whose frequency and amplitude follow tok/s." },
    { id: "pacman",      group: "playful", label: "Pac-Man",        blurb: "Pac-Man eats a ring of pellets; the last bite clears the board." },
    { id: "coffee",      group: "playful", label: "Coffee cup",     blurb: "A cup fills with coffee and steam; a heart appears in the foam on done." },
    { id: "domino",      group: "playful", label: "Dominoes",       blurb: "A chain of dominoes tips over, tile by tile, as progress advances." },
    { id: "kaleido",     group: "playful", label: "Kaleidoscope",   blurb: "A six-fold pattern blooms and locks into a jewel when the job finishes." },
    { id: "origami",     group: "playful", label: "Origami crane",  blurb: "A square of paper folds, step by step, into a crane that takes off." }
  ];
  var TYPE_IDS = TYPE_META.map(function (t) { return t.id; });

  function prefersReduced() {
    return !!(global.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
  }
  function wordCount(t) {
    return ((String(t || "").trim().match(/\S+/g)) || []).length;
  }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function fmtTime(ms) {
    var t = Math.max(0, ms / 1000);
    var s = Math.floor(t);
    return pad(Math.floor(s / 60)) + ":" + pad(s % 60) + "." + Math.floor((t - s) * 10);
  }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function now() { return (global.performance && performance.now) ? performance.now() : Date.now(); }

  function resolveTheme(el, theme) {
    var raw = theme || "auto";
    if (raw === "auto") {
      var host = (el && el.closest && el.closest("[data-theme]")) || document.documentElement;
      raw = (host && host.getAttribute && host.getAttribute("data-theme")) || "nord-dark";
    }
    var s = String(raw);
    return {
      raw: s,
      palette: s.indexOf("lcars") === 0 ? "lcars" : "nord",
      scheme: /light/i.test(s) ? "light" : "dark"
    };
  }

  function cssNum(el, name, fallback) {
    var v = parseFloat(getComputedStyle(el).getPropertyValue(name));
    return isFinite(v) ? v : fallback;
  }
  function cssColor(el, name, fallback) {
    var v = getComputedStyle(el).getPropertyValue(name).trim();
    return v || fallback;
  }

  function makeCanvas(host, size) {
    var c = document.createElement("canvas");
    var ctx = c.getContext("2d");
    function resize(s) {
      s = s || size || host.clientWidth || 70;
      var dpr = Math.min(3, global.devicePixelRatio || 1);
      c.width = Math.max(1, Math.round(s * dpr));
      c.height = Math.max(1, Math.round(s * dpr));
      c.style.width = s + "px";
      c.style.height = s + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      c._css = s;
    }
    resize(size);
    host.appendChild(c);
    return { el: c, ctx: ctx, resize: resize, css: function () { return c._css || size || 70; } };
  }

  /* ------------------------------------------------------------------ */
  /* Rubik's cube (CSS 3D, half-size default, real layer turns)          */
  /* ------------------------------------------------------------------ */
  var RUBIK_FACES = ["U", "D", "F", "B", "L", "R"];
  function rotateCoords(x, y, z, face, dir) {
    var s = dir >= 0 ? 1 : -1;
    switch (face) {
      case "R": return [x, s * z, -s * y];
      case "L": return [x, -s * z, s * y];
      case "U": return [-s * z, y, s * x];
      case "D": return [s * z, y, -s * x];
      case "F": return [s * y, -s * x, z];
      case "B": return [-s * y, s * x, z];
      default: return [x, y, z];
    }
  }
  function layerAxis(face, dir) {
    var s = dir >= 0 ? 1 : -1;
    switch (face) {
      case "R": return "rotateX(" + (s * 90) + "deg)";
      case "L": return "rotateX(" + (-s * 90) + "deg)";
      case "U": return "rotateY(" + (-s * 90) + "deg)";
      case "D": return "rotateY(" + (s * 90) + "deg)";
      case "F": return "rotateZ(" + (s * 90) + "deg)";
      case "B": return "rotateZ(" + (-s * 90) + "deg)";
      default: return "none";
    }
  }
  function onLayer(cubie, face) {
    var x = +cubie.dataset.x, y = +cubie.dataset.y, z = +cubie.dataset.z;
    return (face === "R" && x === 1) || (face === "L" && x === -1)
      || (face === "U" && y === 1) || (face === "D" && y === -1)
      || (face === "F" && z === 1) || (face === "B" && z === -1);
  }
  function faceTransform(which, h) {
    switch (which) {
      case "U": return "rotateX(90deg) translateZ(" + h + "px)";
      case "D": return "rotateX(-90deg) translateZ(" + h + "px)";
      case "F": return "translateZ(" + h + "px)";
      case "B": return "rotateY(180deg) translateZ(" + h + "px)";
      case "R": return "rotateY(90deg) translateZ(" + h + "px)";
      case "L": return "rotateY(-90deg) translateZ(" + h + "px)";
      default: return "none";
    }
  }
  function stickerClass(x, y, z, face) {
    if (face === "U" && y === 1) return "is-u";
    if (face === "D" && y === -1) return "is-d";
    if (face === "F" && z === 1) return "is-f";
    if (face === "B" && z === -1) return "is-b";
    if (face === "R" && x === 1) return "is-r";
    if (face === "L" && x === -1) return "is-l";
    return "";
  }

  function visualRubik(stage, owner) {
    var reduced = owner.reduced;
    var orbit = document.createElement("div");
    orbit.className = "tk-orbit";
    var cube = document.createElement("div");
    cube.className = "tk-cube";
    orbit.appendChild(cube);
    stage.appendChild(orbit);
    var cubies = [];
    function step() {
      return (cssNum(owner.root, "--tk-cubie", 19) + cssNum(owner.root, "--tk-gap", 1.5));
    }
    function half() { return cssNum(owner.root, "--tk-cubie", 19) / 2; }
    function placeCubie(el, x, y, z) {
      var s = step();
      el.style.transform = "translate3d(" + (x * s) + "px," + (-y * s) + "px," + (z * s) + "px)";
    }
    (function build() {
      var h = half();
      var x, y, z, f;
      for (x = -1; x <= 1; x++) for (y = -1; y <= 1; y++) for (z = -1; z <= 1; z++) {
        var el = document.createElement("div");
        el.className = "tk-cubie";
        el.dataset.hx = el.dataset.x = String(x);
        el.dataset.hy = el.dataset.y = String(y);
        el.dataset.hz = el.dataset.z = String(z);
        placeCubie(el, x, y, z);
        ["U", "D", "F", "B", "R", "L"].forEach(function (face) {
          var d = document.createElement("div");
          var cls = stickerClass(x, y, z, face);
          d.className = "tk-face" + (cls ? " " + cls : "");
          d.style.transform = faceTransform(face, h);
          el.appendChild(d);
        });
        cube.appendChild(el);
        cubies.push(el);
      }
    })();

    var layer = null, turning = false, turnGen = 0, queue = [], history = [], turns = 0, lastFace = "";
    var scrambleTimer = null;
    function ensureLayer() {
      if (layer && layer.parentNode) return layer;
      layer = document.createElement("div");
      layer.className = "tk-layer";
      cube.appendChild(layer);
      return layer;
    }
    function resetCube() {
      cubies.forEach(function (el) {
        if (el.parentNode !== cube) cube.appendChild(el);
        el.dataset.x = el.dataset.hx;
        el.dataset.y = el.dataset.hy;
        el.dataset.z = el.dataset.hz;
        placeCubie(el, +el.dataset.x, +el.dataset.y, +el.dataset.z);
      });
      if (layer) { layer.style.transition = "none"; layer.style.transform = "none"; }
      turning = false;
      owner.root.removeAttribute("data-turning");
      owner.root.removeAttribute("data-solved");
    }
    function relayoutFaces() {
      var h = half();
      cubies.forEach(function (el) {
        var faces = el.querySelectorAll(".tk-face");
        ["U", "D", "F", "B", "R", "L"].forEach(function (face, i) {
          if (faces[i]) faces[i].style.transform = faceTransform(face, h);
        });
      });
    }
    function snapCubies() {
      cubies.forEach(function (el) {
        if (el.parentNode !== cube) cube.appendChild(el);
        placeCubie(el, +el.dataset.x, +el.dataset.y, +el.dataset.z);
      });
      if (layer) { layer.style.transition = "none"; layer.style.transform = "none"; }
    }
    function applyLogical(face, dir) {
      cubies.forEach(function (el) {
        if (!onLayer(el, face)) return;
        var next = rotateCoords(+el.dataset.x, +el.dataset.y, +el.dataset.z, face, dir);
        el.dataset.x = String(next[0]);
        el.dataset.y = String(next[1]);
        el.dataset.z = String(next[2]);
      });
    }
    function bakeLayer() {
      if (!layer) return;
      var kids = Array.from(layer.querySelectorAll(".tk-cubie"));
      var lmat = new DOMMatrix(getComputedStyle(layer).transform || "none");
      kids.forEach(function (el) {
        var cmat = new DOMMatrix(getComputedStyle(el).transform || "none");
        var baked = lmat.multiply(cmat);
        cube.appendChild(el);
        el.style.transform = baked.toString();
      });
      layer.style.transition = "none";
      layer.style.transform = "none";
    }
    function turn(face, dir, ms, record) {
      return new Promise(function (resolve) {
        if (reduced) {
          applyLogical(face, dir);
          if (record !== false) { history.push({ face: face, dir: dir }); turns += 1; owner.root.setAttribute("data-turns", String(turns)); }
          resolve();
          return;
        }
        if (turning) { queue.push({ face: face, dir: dir, ms: ms, record: record, done: resolve }); return; }
        turning = true;
        var myGen = ++turnGen;
        var lay = ensureLayer();
        cubies.filter(function (el) { return onLayer(el, face); }).forEach(function (el) { lay.appendChild(el); });
        owner.root.setAttribute("data-turning", face);
        lay.style.transition = "none";
        lay.style.transform = "none";
        void lay.offsetWidth;
        var duration = Math.max(40, ms || 260);
        lay.style.transition = "transform " + duration + "ms cubic-bezier(.2,.7,.2,1)";
        lay.style.transform = layerAxis(face, dir);
        var settled = false;
        function finish() {
          if (settled || myGen !== turnGen) return;
          settled = true;
          lay.removeEventListener("transitionend", onEnd);
          bakeLayer();
          applyLogical(face, dir);
          owner.root.removeAttribute("data-turning");
          turning = false;
          if (record !== false) { history.push({ face: face, dir: dir }); turns += 1; owner.root.setAttribute("data-turns", String(turns)); }
          resolve();
          pump();
        }
        function onEnd(ev) { if (ev.target === lay) finish(); }
        lay.addEventListener("transitionend", onEnd);
        setTimeout(finish, duration + 60);
      });
    }
    function pump() {
      if (turning || !queue.length || owner.state === "stopped" || owner.state === "error") return;
      var job = queue.shift();
      turn(job.face, job.dir, job.ms, job.record).then(function () { if (job.done) job.done(); });
    }
    function randomFace() {
      var pool = RUBIK_FACES.filter(function (f) { return f !== lastFace; });
      var f = pool[Math.floor(Math.random() * pool.length)] || RUBIK_FACES[0];
      lastFace = f;
      return f;
    }
    function scrambleOnce(ms) {
      if (owner.state !== "running" || reduced) return;
      turn(randomFace(), Math.random() < 0.5 ? 1 : -1, ms, true);
    }
    function startScramble(fast) {
      stopScramble();
      if (reduced) return;
      var every = fast ? 170 : 720;
      var ms = fast ? 130 : 280;
      scrambleOnce(ms);
      scrambleTimer = setInterval(function () { scrambleOnce(ms); }, every);
    }
    function stopScramble() {
      if (scrambleTimer) { clearInterval(scrambleTimer); scrambleTimer = null; }
    }
    function waitIdle() {
      return new Promise(function (resolve) {
        (function check() { if (!turning) resolve(); else setTimeout(check, 20); })();
      });
    }

    return {
      start: function () {
        history = []; turns = 0; lastFace = ""; queue = [];
        owner.root.setAttribute("data-turns", "0");
        resetCube();
        startScramble(true);
      },
      setPhase: function (p) {
        if (p === "writing") startScramble(false);
        else if (p === "loading" || p === "thinking") startScramble(true);
      },
      update: function () {},
      done: function () {
        stopScramble();
        queue = [];
        return waitIdle().then(function () {
          if (reduced) {
            history.slice().reverse().forEach(function (m) { applyLogical(m.face, -m.dir); });
            snapCubies();
            owner.root.setAttribute("data-solved", "1");
            return;
          }
          var moves = history.slice().reverse();
          var i = 0;
          function next() {
            if (i >= moves.length) { snapCubies(); owner.root.setAttribute("data-solved", "1"); return; }
            var m = moves[i++];
            return turn(m.face, -m.dir, 55, false).then(next);
          }
          return next();
        });
      },
      stop: function () { stopScramble(); queue = []; },
      error: function () { stopScramble(); queue = []; },
      setReduced: function (v) { reduced = v; if (v) stopScramble(); },
      destroy: function () { stopScramble(); queue = []; stage.innerHTML = ""; },
      resize: function () {
        turnGen += 1;
        queue = [];
        if (layer) {
          layer.style.transition = "none";
          layer.style.transform = "none";
        }
        turning = false;
        owner.root.removeAttribute("data-turning");
        cubies.forEach(function (el) {
          if (el.parentNode !== cube) cube.appendChild(el);
        });
        relayoutFaces();
        snapCubies();
      }
    };
  }

  /* MARK:VISUALS */

  /* ------------------------------------------------------------------ */
  /* Shared globe helpers (Pangaea, Snowball Earth, Mars)                */
  /* ------------------------------------------------------------------ */
  function rot3(x, y, z, yaw, pitch) {
    var cy = Math.cos(yaw), sy = Math.sin(yaw);
    var x1 = x * cy + z * sy;
    var z1 = -x * sy + z * cy;
    var cp = Math.cos(pitch), sp = Math.sin(pitch);
    var y2 = y * cp - z1 * sp;
    var z2 = y * sp + z1 * cp;
    return [x1, y2, z2];
  }
  function sph(lat, lon, yaw, pitch) {
    var la = lat * Math.PI / 180, lo = lon * Math.PI / 180;
    var x = Math.cos(la) * Math.sin(lo);
    var y = Math.sin(la);
    var z = Math.cos(la) * Math.cos(lo);
    return rot3(x, y, z, yaw, pitch);
  }
  function projectLand(poly, yaw, pitch, cx, cy, R, lonOff, latOff) {
    var pts = [], i, p, vis = 0;
    for (i = 0; i < poly.length; i++) {
      p = sph(poly[i][0] + (latOff || 0), poly[i][1] + (lonOff || 0), yaw, pitch);
      pts.push({ x: cx + p[0] * R, y: cy - p[1] * R, z: p[2], v: p[2] > -0.02 });
      if (p[2] > 0) vis++;
    }
    return vis ? pts : null;
  }
  function fillPoly(ctx, pts, color) {
    if (!pts || pts.length < 3) return;
    var any = false, i;
    ctx.beginPath();
    for (i = 0; i < pts.length; i++) {
      if (!pts[i].v) { any = any; continue; }
      if (!any) { ctx.moveTo(pts[i].x, pts[i].y); any = true; }
      else ctx.lineTo(pts[i].x, pts[i].y);
    }
    if (!any) return;
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  }
  function drawGlobeBody(ctx, cx, cy, R, ocean, atmos, light) {
    ctx.save();
    var g = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.4, R * 0.1, cx, cy, R);
    g.addColorStop(0, ocean.hi);
    g.addColorStop(0.55, ocean.mid);
    g.addColorStop(1, ocean.lo);
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.fillStyle = g;
    ctx.fill();
    // terminator / limb shade
    var sg = ctx.createRadialGradient(cx + R * 0.45, cy + R * 0.3, R * 0.2, cx, cy, R);
    sg.addColorStop(0, "rgba(0,0,0,0)");
    sg.addColorStop(1, "rgba(0,0,0," + (light || 0.42) + ")");
    ctx.fillStyle = sg;
    ctx.fill();
    if (atmos) {
      var ag = ctx.createRadialGradient(cx, cy, R * 0.92, cx, cy, R * atmos.scale);
      ag.addColorStop(0, "rgba(0,0,0,0)");
      ag.addColorStop(0.55, "rgba(0,0,0,0)");
      ag.addColorStop(0.82, atmos.col);
      ag.addColorStop(1, "rgba(0,0,0,0)");
      ctx.beginPath();
      ctx.arc(cx, cy, R * atmos.scale, 0, Math.PI * 2);
      ctx.fillStyle = ag;
      ctx.fill();
    }
    ctx.restore();
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(255,255,255,0.12)";
    ctx.lineWidth = Math.max(0.6, R * 0.02);
    ctx.stroke();
  }
  function clipGlobe(ctx, cx, cy, R) {
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.clip();
  }
  function starfield(ctx, w, h, stars, yaw) {
    var i, s, x;
    for (i = 0; i < stars.length; i++) {
      s = stars[i];
      x = (s.x + yaw * 8 / Math.PI) % 1;
      if (x < 0) x += 1;
      ctx.fillStyle = "rgba(255,255,255," + s.a + ")";
      ctx.fillRect(x * w, s.y * h, s.r, s.r);
    }
  }
  function makeStars(n) {
    var a = [], i;
    for (i = 0; i < n; i++) a.push({ x: Math.random(), y: Math.random(), r: Math.random() < 0.15 ? 1.6 : 1, a: 0.25 + Math.random() * 0.75 });
    return a;
  }
  function hexLerp(a, b, t) {
    function p(h) {
      h = h.replace("#", "");
      if (h.length === 3) h = h[0]+h[0]+h[1]+h[1]+h[2]+h[2];
      return [parseInt(h.slice(0,2),16), parseInt(h.slice(2,4),16), parseInt(h.slice(4,6),16)];
    }
    var A = p(a), B = p(b);
    return "rgb(" + Math.round(lerp(A[0],B[0],t)) + "," + Math.round(lerp(A[1],B[1],t)) + "," + Math.round(lerp(A[2],B[2],t)) + ")";
  }

  // Simplified continent outlines [lat, lon] in modern positions, plus Pangaea centroid drift.
  // drift is added at t=0 (Pangaea) and goes to 0 at t=1 (today).
  var CONTINENTS = [
    { name: "africa", color: "#6f9a4e", drift: [0, 0], poly: [
      [32, -6], [37, 10], [32, 32], [11, 51], [-5, 40], [-35, 26], [-34, 18],
      [-15, 12], [0, 9], [5, 3], [4, -7], [12, -17], [21, -17], [32, -6]
    ]},
    { name: "eurasia", color: "#7a9b5a", drift: [-8, 12], poly: [
      [36, -9], [43, -9], [58, 6], [71, 28], [75, 98], [62, 140], [50, 144],
      [35, 128], [22, 114], [8, 98], [25, 78], [22, 70], [8, 77], [22, 39],
      [28, 33], [36, 36], [38, 26], [36, -9]
    ]},
    { name: "india", color: "#8a9a55", drift: [-28, 18], poly: [
      [8, 77], [22, 70], [28, 77], [26, 90], [22, 88], [8, 77]
    ]},
    { name: "namerica", color: "#6e9458", drift: [12, 78], poly: [
      [70, -85], [68, -50], [50, -56], [47, -68], [30, -82], [15, -92],
      [17, -110], [32, -118], [50, -128], [60, -140], [70, -166], [72, -125], [70, -85]
    ]},
    { name: "samerica", color: "#628a4c", drift: [8, 42], poly: [
      [12, -72], [10, -62], [-5, -35], [-23, -42], [-55, -68], [-52, -74],
      [-20, -71], [0, -80], [12, -72]
    ]},
    { name: "australia", color: "#8a9a4a", drift: [-22, -42], poly: [
      [-11, 142], [-12, 153], [-28, 153], [-38, 148], [-35, 114], [-22, 114],
      [-16, 122], [-11, 142]
    ]},
    { name: "antarctica", color: "#c9d4dc", drift: [18, 20], poly: [
      [-70, -20], [-68, 40], [-70, 90], [-72, 160], [-75, -140], [-78, -80], [-70, -20]
    ]},
    { name: "greenland", color: "#9aab80", drift: [-8, 28], poly: [
      [83, -40], [70, -20], [60, -44], [72, -56], [83, -40]
    ]}
  ];


  function unproject(sx, sy, yaw, pitch, R, cx, cy) {
    var x = (sx - cx) / R, y = -(sy - cy) / R;
    var r2 = x * x + y * y;
    if (r2 > 1.0) return null;
    var z = Math.sqrt(Math.max(0, 1 - r2));
    var cp = Math.cos(pitch), sp = Math.sin(pitch);
    var y0 = y * cp + z * sp;
    var z1 = -y * sp + z * cp;
    var cy0 = Math.cos(yaw), sy0 = Math.sin(yaw);
    var x0 = x * cy0 - z1 * sy0;
    var z0 = x * sy0 + z1 * cy0;
    return [Math.asin(Math.max(-1, Math.min(1, y0))) * 180 / Math.PI,
            Math.atan2(x0, z0) * 180 / Math.PI];
  }
  function pointInPoly(lat, lon, poly) {
    var inside = false, i, j, yi, yj, xi, xj;
    for (i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      yi = poly[i][0]; xi = poly[i][1];
      yj = poly[j][0]; xj = poly[j][1];
      if (((yi > lat) !== (yj > lat)) && (lon < (xj - xi) * (lat - yi) / ((yj - yi) || 1e-6) + xi)) inside = !inside;
    }
    return inside;
  }
  function landColorAt(lat, lon, t, night) {
    t = clamp(t, 0, 1);
    var i, c, la, lo;
    for (i = 0; i < CONTINENTS.length; i++) {
      c = CONTINENTS[i];
      la = lat - c.drift[0] * (1 - t);
      lo = lon - c.drift[1] * (1 - t);
      if (pointInPoly(la, lo, c.poly)) return night ? hexLerp(c.color, "#0b1220", 0.62) : c.color;
    }
    return null;
  }
  function rasterGlobe(ctx, cx, cy, R, yaw, pitch, colorFn, step) {
    step = step || (R < 36 ? 2 : 1);
    var x, y, p, col, half = R + 1;
    for (y = Math.floor(cy - half); y <= cy + half; y += step) {
      for (x = Math.floor(cx - half); x <= cx + half; x += step) {
        p = unproject(x, y, yaw, pitch, R, cx, cy);
        if (!p) continue;
        col = colorFn(p[0], p[1]);
        if (!col) continue;
        ctx.fillStyle = col;
        ctx.fillRect(x, y, step, step);
      }
    }
  }

  function drawContinents(ctx, cx, cy, R, yaw, pitch, t, night) {
    rasterGlobe(ctx, cx, cy, R, yaw, pitch, function (lat, lon) {
      return landColorAt(lat, lon, t, night);
    });
    return;
    // legacy poly path kept below for reference
    t = clamp(t, 0, 1);
    CONTINENTS.forEach(function (c) {
      var latOff = c.drift[0] * (1 - t);
      var lonOff = c.drift[1] * (1 - t);
      var pts = projectLand(c.poly, yaw, pitch, cx, cy, R, lonOff, latOff);
      if (!pts) return;
      var col = night ? hexLerp(c.color, "#0b1220", 0.62) : c.color;
      fillPoly(ctx, pts, col);
    });
  }
  function drawCityLights(ctx, cx, cy, R, yaw, pitch, t) {
    // Coast-ish city dots, denser in the north mid-latitudes.
    var seeds = [
      [41, -74], [34, -118], [49, -123], [19, -99], [23, -43], [-35, -58],
      [51, -0], [48, 2], [52, 13], [41, 12], [40, 29], [55, 37], [19, 72],
      [28, 77], [31, 121], [35, 139], [1, 103], [-33, 151], [37, 127],
      [30, 31], [6, 3], [-26, 28], [39, -9], [45, -75], [43, -79]
    ];
    ctx.fillStyle = "rgba(255, 220, 140, 0.95)";
    seeds.forEach(function (s, i) {
      var p = sph(s[0], s[1], yaw, pitch);
      if (p[2] <= 0.12) return;
      // night side: where the terminator (light from +x,+y) is in shadow
      if (p[0] > 0.15) return;
      var r = (R < 40 ? 0.7 : 1.1) * (i % 3 === 0 ? 1.5 : 1);
      ctx.globalAlpha = 0.55 + 0.45 * t;
      ctx.beginPath();
      ctx.arc(cx + p[0] * R, cy - p[1] * R, r, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;
  }
  function drawIceCaps(ctx, cx, cy, R, yaw, pitch, edgeLat, color) {
    var col = color || "#f4f8fc";
    rasterGlobe(ctx, cx, cy, R, yaw, pitch, function (lat, lon) {
      return Math.abs(lat) >= edgeLat ? col : null;
    }, R < 36 ? 2 : 1);
  }
  function drawClouds(ctx, cx, cy, R, yaw, pitch, alpha, bands) {
    if (alpha <= 0.02) return;
    ctx.fillStyle = "rgba(255,255,255," + alpha + ")";
    (bands || []).forEach(function (b) {
      var pts = projectLand(b, yaw, pitch, cx, cy, R * 1.01, 0, 0);
      fillPoly(ctx, pts, "rgba(255,255,255," + alpha + ")");
    });
  }
  var CLOUD_BANDS = [
    [[8, -40], [12, -10], [6, 20], [10, 50], [4, 80], [9, 120], [5, 160], [8, -140], [8, -40]],
    [[-8, 20], [-4, 50], [-10, 90], [-6, 140], [-12, -170], [-8, -80], [-8, 20]]
  ];

  function canvasVisual(stage, owner, paint) {
    var reduced = owner.reduced;
    var size = owner.size || 70;
    var cv = makeCanvas(stage, size);
    var stars = makeStars(48);
    var running = false, raf = 0, t0 = now(), frozen = false;
    var phase = "idle", progress = 0, rate = 0, endKind = null, endT = 0;
    var yaw = -0.18, pitch = -0.12;
    function frame() {
      raf = 0;
      var t = now();
      var dt = Math.min(0.05, (t - t0) / 1000);
      t0 = t;
      if (!frozen && !reduced && running) yaw += dt * (phase === "loading" || phase === "thinking" ? 0.55 : 0.28);
      paint(cv.ctx, {
        w: cv.css(), h: cv.css(), cx: cv.css() / 2, cy: cv.css() / 2,
        R: cv.css() * 0.42, yaw: yaw, pitch: pitch, stars: stars,
        phase: phase, progress: progress, rate: rate,
        reduced: reduced, frozen: frozen, running: running,
        endKind: endKind, endT: endKind ? (t - endT) / 1000 : 0,
        dt: dt, elapsed: t
      });
      // dim on stop / red flare on error
      if (endKind === "stop") {
        cv.ctx.fillStyle = "rgba(0,0,0,0.38)";
        cv.ctx.fillRect(0, 0, cv.css(), cv.css());
      } else if (endKind === "error") {
        var k = Math.min(1, (t - endT) / 400);
        cv.ctx.fillStyle = "rgba(140, 20, 18, " + (0.25 + 0.35 * k) + ")";
        cv.ctx.fillRect(0, 0, cv.css(), cv.css());
        var flicker = 0.5 + 0.5 * Math.sin(t / 40);
        cv.ctx.strokeStyle = "rgba(255, 80, 60, " + (0.35 + 0.4 * flicker * (1 - k * 0.4)) + ")";
        cv.ctx.lineWidth = Math.max(1, cv.css() * 0.012);
        cv.ctx.beginPath();
        cv.ctx.arc(cv.css() / 2, cv.css() / 2, cv.css() * 0.46, 0, Math.PI * 2);
        cv.ctx.stroke();
      }
      if (!frozen || (endKind === "error" && (t - endT) < 900) || (endKind === "done" && (t - endT) < 2400)) {
        if (!reduced || endKind === "error" || endKind === "done") raf = requestAnimationFrame(frame);
      }
    }
    function kick() { if (!raf) { t0 = now(); raf = requestAnimationFrame(frame); } }
    return {
      start: function () { running = true; frozen = false; endKind = null; phase = "loading"; progress = 0; kick(); },
      setPhase: function (p) { phase = p; },
      update: function (info) {
        if (info && info.progress != null) progress = info.progress / 100;
        if (info && info.rate != null) rate = info.rate;
      },
      done: function () {
        running = false; frozen = false; endKind = "done"; endT = now(); progress = 1;
        kick();
        return new Promise(function (res) { setTimeout(res, reduced ? 60 : 900); });
      },
      stop: function () { running = false; frozen = true; endKind = "stop"; endT = now(); kick(); },
      error: function () { running = false; frozen = true; endKind = "error"; endT = now(); kick(); },
      setReduced: function (v) { reduced = v; },
      destroy: function () { if (raf) cancelAnimationFrame(raf); stage.innerHTML = ""; },
      resize: function (s) { cv.resize(s || owner.size); kick(); }
    };
  }

  function visualPangaea(stage, owner) {
    return canvasVisual(stage, owner, function (ctx, s) {
      ctx.clearRect(0, 0, s.w, s.h);
      starfield(ctx, s.w, s.h, s.stars, s.yaw);
      drawGlobeBody(ctx, s.cx, s.cy, s.R, {
        hi: "#7ec8e3", mid: "#2b6f9a", lo: "#12324a"
      }, { scale: 1.14, col: "rgba(120,190,230,0.28)" }, 0.4);
      ctx.save();
      clipGlobe(ctx, s.cx, s.cy, s.R);
      var t = s.endKind === "done" ? 1 : Math.pow(Math.max(0, s.progress), 1.65);
      drawContinents(ctx, s.cx, s.cy, s.R, s.yaw, s.pitch, t, s.endKind === "done");
      if (s.endKind === "done") {
        // night side + city lights glow
        var ng = ctx.createLinearGradient(s.cx - s.R, 0, s.cx + s.R, 0);
        ng.addColorStop(0, "rgba(4,8,18,0.72)");
        ng.addColorStop(0.48, "rgba(4,8,18,0.55)");
        ng.addColorStop(0.62, "rgba(4,8,18,0)");
        ng.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = ng;
        ctx.fillRect(s.cx - s.R, s.cy - s.R, s.R * 2, s.R * 2);
        drawCityLights(ctx, s.cx, s.cy, s.R, s.yaw, s.pitch, Math.min(1, s.endT / 0.6));
        // warm limb glow
        ctx.globalAlpha = Math.min(1, s.endT / 0.5) * 0.55;
        ctx.strokeStyle = "rgba(255, 200, 110, 0.7)";
        ctx.lineWidth = Math.max(2, s.R * 0.06);
        ctx.beginPath();
        ctx.arc(s.cx, s.cy, s.R + 1, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      ctx.restore();
    });
  }

  function visualSnowball(stage, owner) {
    var sparkles = [];
    var i;
    for (i = 0; i < 28; i++) sparkles.push({ a: Math.random() * Math.PI * 2, r: 0.2 + Math.random() * 0.9, ph: Math.random() * 6 });
    return canvasVisual(stage, owner, function (ctx, s) {
      ctx.clearRect(0, 0, s.w, s.h);
      starfield(ctx, s.w, s.h, s.stars, s.yaw * 0.6);
      var t = s.endKind === "done" ? 1 : s.progress;
      // Cooler ocean from the start so mid-progress never reads as a warm Earth twin of Pangaea.
      var chill = Math.max(0.22, t);
      var oceanFade = hexLerp("#2b6f9a", "#8aa4b8", chill);
      drawGlobeBody(ctx, s.cx, s.cy, s.R, {
        hi: hexLerp("#7ec8e3", "#dbe8f2", chill),
        mid: oceanFade,
        lo: hexLerp("#12324a", "#6a7d8c", chill)
      }, { scale: 1.13, col: "rgba(180,220,245," + (0.28 + 0.25 * t) + ")" }, 0.32);
      ctx.save();
      clipGlobe(ctx, s.cx, s.cy, s.R);
      drawContinents(ctx, s.cx, s.cy, s.R, s.yaw, s.pitch, 1, false);
      // ice latitude: 78° at start → 0° (whole planet) at the end
      var edge = lerp(60, 0, Math.pow(Math.max(0, t), 0.55));
      drawIceCaps(ctx, s.cx, s.cy, s.R, s.yaw, s.pitch, edge, t > 0.7 ? "#f7fbff" : "#e8f1f8");
      ctx.restore();
      if (s.endKind === "done") {
        sparkles.forEach(function (sp, n) {
          var tw = 0.4 + 0.6 * Math.abs(Math.sin(s.elapsed / 180 + sp.ph));
          var a = sp.a + (s.reduced ? 0 : s.endT * 0.4);
          var rr = s.R * sp.r;
          ctx.globalAlpha = Math.min(1, s.endT / 0.35) * tw;
          ctx.fillStyle = n % 2 ? "#fff" : "#cfe8ff";
          var spSz = Math.max(1, s.R * 0.035);
          ctx.fillRect(s.cx + Math.cos(a) * rr, s.cy + Math.sin(a) * rr, spSz, spSz);
        });
        ctx.globalAlpha = 1;
        ctx.strokeStyle = "rgba(200,230,255," + (0.55 * Math.min(1, s.endT / 0.4)) + ")";
        ctx.lineWidth = Math.max(1, s.R * 0.04);
        ctx.beginPath();
        ctx.arc(s.cx, s.cy, s.R + 1.5, 0, Math.PI * 2);
        ctx.stroke();
      }
    });
  }

  function visualMars(stage, owner) {
    var storm = 0;
    // Mars-ish highlands as a couple of blobs in lon/lat
    var highlands = [
      { lat: 5, lon: -115, rlat: 32, rlon: 44, color: "#b35a3a" },
      { lat: -28, lon: 55, rlat: 36, rlon: 56, color: "#c36a42" },
      { lat: 18, lon: -40, rlat: 22, rlon: 34, color: "#a24e32" },
      { lat: -8, lon: 145, rlat: 20, rlon: 30, color: "#b35a3a" }
    ];
    function lonDiff(a, b) {
      var d = (a - b + 540) % 360 - 180;
      return d;
    }
    function marsLandAt(lat, lon) {
      var i, h, u, v, best = 1e9;
      for (i = 0; i < highlands.length; i++) {
        h = highlands[i];
        u = (lat - h.lat) / h.rlat;
        v = lonDiff(lon, h.lon) / h.rlon;
        best = Math.min(best, u * u + v * v);
      }
      if (best >= 1) return null;
      var edge = Math.max(0, 1 - Math.sqrt(best));
      return edge;
    }
    return canvasVisual(stage, owner, function (ctx, s) {
      ctx.clearRect(0, 0, s.w, s.h);
      starfield(ctx, s.w, s.h, s.stars, s.yaw * 0.5);
      var t = s.endKind === "done" ? 1 : s.progress;
      var ocean = {
        hi: hexLerp("#6ec4e6", "#c48a62", t),
        mid: hexLerp("#2a6d8c", "#a05638", t),
        lo: hexLerp("#143044", "#6a2e1e", t)
      };
      var haze = 1.18 - t * 0.08;
      var hazeCol = t < 0.5
        ? "rgba(140,200,230," + (0.32 * (1 - t * 2)) + ")"
        : "rgba(210,140,90," + (0.16 * t) + ")";
      drawGlobeBody(ctx, s.cx, s.cy, s.R, ocean, { scale: haze, col: hazeCol }, 0.32);
      ctx.save();
      clipGlobe(ctx, s.cx, s.cy, s.R);
      var shore = lerp(42, 74, t);
      var water = hexLerp("#2a7ca4", "#3a2018", t);
      var wetLand = hexLerp("#5a7a48", "#b35a3a", t);
      var dryLand = hexLerp("#6a8a50", "#c36a42", t);
      // Offset yaw so the main highlands sit on the near side.
      var myaw = s.yaw + 0.95;
      var dust = hexLerp("#3d5c44", "#8a4a32", t);
      rasterGlobe(ctx, s.cx, s.cy, s.R, myaw, s.pitch, function (lat, lon) {
        var e = marsLandAt(lat, lon);
        if (e != null) {
          return hexLerp(dust, e > 0.18 ? hexLerp(wetLand, dryLand, 1 - e) : hexLerp(wetLand, dryLand, 0.35), Math.min(1, e * 1.6));
        }
        if (t < 0.92 && lat >= shore) return water;
        return dust;
      });
      // Soft terminator over the full surface so gaps never read as holes.
      var shade = ctx.createRadialGradient(s.cx + s.R * 0.45, s.cy + s.R * 0.3, s.R * 0.2, s.cx, s.cy, s.R);
      shade.addColorStop(0, "rgba(0,0,0,0)");
      shade.addColorStop(1, "rgba(0,0,0,0.32)");
      ctx.fillStyle = shade;
      ctx.beginPath();
      ctx.arc(s.cx, s.cy, s.R, 0, Math.PI * 2);
      ctx.fill();
      // polar ice always a little, smaller as the air thins
      drawIceCaps(ctx, s.cx, s.cy, s.R, myaw, s.pitch, lerp(68, 82, t), "#f0f4f8");
      drawClouds(ctx, s.cx, s.cy, s.R, myaw + 0.3, s.pitch, 0.28 * (1 - t), CLOUD_BANDS);
      if (s.endKind === "done") {
        // dust storm sweep
        storm = Math.min(1, s.endT / 0.8);
        var ang = s.yaw * 2 + storm * 4;
        var dg = ctx.createLinearGradient(
          s.cx + Math.cos(ang) * s.R, s.cy,
          s.cx - Math.cos(ang) * s.R, s.cy
        );
        dg.addColorStop(0, "rgba(190,110,60,0)");
        dg.addColorStop(0.4, "rgba(190,110,60," + (0.55 * storm) + ")");
        dg.addColorStop(0.6, "rgba(150,80,40," + (0.35 * storm) + ")");
        dg.addColorStop(1, "rgba(190,110,60,0)");
        ctx.fillStyle = dg;
        ctx.fillRect(s.cx - s.R, s.cy - s.R, s.R * 2, s.R * 2);
      }
      ctx.restore();
    });
  }

  function visualPulsar(stage, owner) {
    return canvasVisual(stage, owner, function (ctx, s) {
      ctx.clearRect(0, 0, s.w, s.h);
      starfield(ctx, s.w, s.h, s.stars, 0);
      var t = s.endKind === "done" ? 1 : s.progress;
      var spin = s.reduced ? 0.8 : (s.elapsed / 1000) * (0.9 + Math.min(8, s.rate / 12) + (s.phase === "loading" ? 1.6 : 0));
      var tilt = 0.55;
      var cx = s.cx, cy = s.cy, R = s.R * 0.22;
      // faint magnetosphere
      ctx.strokeStyle = "rgba(140,190,255,0.18)";
      ctx.lineWidth = Math.max(0.5, s.R * 0.015);
      ctx.beginPath();
      ctx.ellipse(cx, cy, s.R * 0.72, s.R * 0.28, -0.4, 0, Math.PI * 2);
      ctx.stroke();
      function beam(side) {
        var a = spin + (side ? Math.PI : 0);
        var dx = Math.cos(a) * Math.cos(tilt);
        var dy = Math.sin(a);
        var len = s.R * 1.15;
        var g = ctx.createLinearGradient(cx, cy, cx + dx * len, cy + dy * len);
        g.addColorStop(0, "rgba(200,230,255,0.85)");
        g.addColorStop(0.25, "rgba(120,180,255,0.35)");
        g.addColorStop(1, "rgba(120,180,255,0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        var px = -dy, py = dx;
        var w = s.R * (0.08 + t * 0.07);
        ctx.moveTo(cx + px * 2, cy + py * 2);
        ctx.lineTo(cx + dx * len + px * w, cy + dy * len + py * w);
        ctx.lineTo(cx + dx * len - px * w, cy + dy * len - py * w);
        ctx.closePath();
        ctx.fill();
      }
      beam(0); beam(1);
      // core
      var core = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 2.2);
      core.addColorStop(0, "#fff");
      core.addColorStop(0.35, "#cfe4ff");
      core.addColorStop(0.7, "#6aa0e8");
      core.addColorStop(1, "rgba(40,60,120,0)");
      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.arc(cx, cy, R * 2.2, 0, Math.PI * 2);
      ctx.fill();
      if (s.endKind === "done") {
        var flash = Math.abs(Math.sin(s.endT * 14)) * Math.max(0, 1 - s.endT / 1.1);
        ctx.globalAlpha = 0.35 + 0.65 * flash;
        ctx.fillStyle = "rgba(220,240,255,0.8)";
        ctx.beginPath();
        ctx.arc(cx, cy, R * (2.4 + flash * 4), 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.strokeStyle = "rgba(180,220,255," + (0.6 * flash) + ")";
        ctx.lineWidth = Math.max(1, s.R * 0.03);
        ctx.beginPath();
        ctx.arc(cx, cy, s.R * (0.6 + flash * 0.5), 0, Math.PI * 2);
        ctx.stroke();
      }
    });
  }

  function visualBlackhole(stage, owner) {
    var dust = [];
    var i;
    for (i = 0; i < 90; i++) {
      dust.push({ a: Math.random() * Math.PI * 2, r: 0.42 + Math.random() * 0.7, w: 0.6 + Math.random() * 1.4, dop: Math.random() });
    }
    var farStars = [];
    for (i = 0; i < 70; i++) {
      farStars.push({ a: Math.random() * Math.PI * 2, r: 0.55 + Math.random() * 0.9, m: 0.4 + Math.random() });
    }
    return canvasVisual(stage, owner, function (ctx, s) {
      ctx.clearRect(0, 0, s.w, s.h);
      var t = s.endKind === "done" ? 1 : s.progress;
      var cx = s.cx, cy = s.cy;
      // gravitational lensing of a starfield: stars near the hole are pushed onto an Einstein ring
      farStars.forEach(function (st) {
        var x = Math.cos(st.a) * st.r, y = Math.sin(st.a) * st.r * 0.72;
        var b = Math.sqrt(x * x + y * y) + 0.001;
        var defl = 0.12 / b;
        var nx = x * (1 + defl), ny = y * (1 + defl);
        ctx.fillStyle = "rgba(255,255,255," + (0.35 + 0.5 * st.m) + ")";
        ctx.fillRect(cx + nx * s.R * 1.15, cy + ny * s.R * 1.15, st.m > 0.85 ? 1.6 : 1, st.m > 0.85 ? 1.6 : 1);
      });
      var swell = 0.85 + 0.35 * t;
      var spin = s.reduced ? 0 : s.elapsed / 700;
      // accretion disk
      dust.forEach(function (d) {
        var a = d.a + spin * (1.4 / (0.4 + d.r));
        var x = Math.cos(a) * d.r * swell, y = Math.sin(a) * d.r * 0.32 * swell;
        var doppler = 0.5 + 0.5 * Math.cos(a); // approaching side brighter
        var hot = doppler * (0.45 + 0.55 * t);
        ctx.fillStyle = hot > 0.7 ? "rgb(255,230,200)" : hot > 0.45 ? "rgb(255,160,70)" : "rgb(180,60,20)";
        ctx.globalAlpha = 0.45 + 0.55 * doppler;
        var dw = Math.max(0.8, d.w * s.R / 30);
        ctx.fillRect(cx + x * s.R, cy + y * s.R, dw, dw);
      });
      ctx.globalAlpha = 1;
      // photon ring
      ctx.strokeStyle = "rgba(255, 210, 140, " + (0.45 + 0.5 * t) + ")";
      ctx.lineWidth = Math.max(0.6, (1.4 + t) * s.R / 30);
      ctx.beginPath();
      ctx.ellipse(cx, cy, s.R * 0.34 * swell, s.R * 0.12 * swell, 0, 0, Math.PI * 2);
      ctx.stroke();
      // event horizon
      var hole = ctx.createRadialGradient(cx, cy, s.R * 0.02, cx, cy, s.R * 0.22);
      hole.addColorStop(0, "#000");
      hole.addColorStop(0.7, "#050308");
      hole.addColorStop(1, "rgba(0,0,0,0.15)");
      ctx.fillStyle = hole;
      ctx.beginPath();
      ctx.arc(cx, cy, s.R * 0.2, 0, Math.PI * 2);
      ctx.fill();
      if (s.endKind === "done") {
        var jet = Math.min(1, s.endT / 0.45);
        function fire(dir) {
          var g = ctx.createLinearGradient(cx, cy, cx, cy + dir * s.R * 1.25);
          g.addColorStop(0, "rgba(180,220,255," + (0.85 * jet) + ")");
          g.addColorStop(0.3, "rgba(80,140,255," + (0.4 * jet) + ")");
          g.addColorStop(1, "rgba(80,140,255,0)");
          ctx.fillStyle = g;
          ctx.beginPath();
          var jw = Math.max(1.2, s.R * 0.03);
          ctx.moveTo(cx - jw, cy);
          ctx.lineTo(cx + jw, cy);
          ctx.lineTo(cx + Math.max(3, s.R * 0.08) * jet, cy + dir * s.R * 1.25);
          ctx.lineTo(cx - Math.max(3, s.R * 0.08) * jet, cy + dir * s.R * 1.25);
          ctx.closePath();
          ctx.fill();
        }
        fire(-1); fire(1);
      }
    });
  }


  /* ------------------------------------------------------------------ */
  /* Tetris                                                              */
  /* ------------------------------------------------------------------ */
  var TETRO = {
    I: [[0,0],[1,0],[2,0],[3,0]],
    O: [[0,0],[1,0],[0,1],[1,1]],
    T: [[0,0],[1,0],[2,0],[1,1]],
    S: [[1,0],[2,0],[0,1],[1,1]],
    Z: [[0,0],[1,0],[1,1],[2,1]],
    J: [[0,0],[0,1],[1,1],[2,1]],
    L: [[2,0],[0,1],[1,1],[2,1]]
  };
  var TETRO_COLS = { I: "#88C0D0", O: "#EBCB8B", T: "#B48EAD", S: "#A3BE8C", Z: "#BF616A", J: "#5E81AC", L: "#D08770" };
  var TETRO_KEYS = Object.keys(TETRO);

  function visualTetris(stage, owner) {
    var reduced = owner.reduced;
    var size = owner.size || 70;
    var cv = makeCanvas(stage, size);
    var COLS = 8, ROWS = 12;
    var grid, piece, px, py, kind, dropAcc, lastUnits, lines, frozen, endKind, endT, raf, t0, running, phase;
    function empty() {
      grid = [];
      var r, c;
      for (r = 0; r < ROWS; r++) { grid[r] = []; for (c = 0; c < COLS; c++) grid[r][c] = null; }
    }
    function spawn() {
      kind = TETRO_KEYS[Math.floor(Math.random() * TETRO_KEYS.length)];
      piece = TETRO[kind].map(function (c) { return [c[0], c[1]]; });
      px = 3; py = 0;
      if (collides(px, py, piece)) { py = 0; }
    }
    function cells(x, y, p) {
      return p.map(function (c) { return [c[0] + x, c[1] + y]; });
    }
    function collides(x, y, p) {
      return cells(x, y, p).some(function (c) {
        return c[0] < 0 || c[0] >= COLS || c[1] >= ROWS || (c[1] >= 0 && grid[c[1]][c[0]]);
      });
    }
    function lock() {
      cells(px, py, piece).forEach(function (c) {
        if (c[1] >= 0 && c[1] < ROWS) grid[c[1]][c[0]] = TETRO_COLS[kind];
      });
      var r, c, full, keep = [];
      for (r = 0; r < ROWS; r++) {
        full = true;
        for (c = 0; c < COLS; c++) if (!grid[r][c]) { full = false; break; }
        if (full) lines += 1;
        else keep.push(grid[r]);
      }
      while (keep.length < ROWS) keep.unshift((function () { var row = []; for (c = 0; c < COLS; c++) row[c] = null; return row; })());
      grid = keep;
      spawn();
    }
    function rotate() {
      if (kind === "O") return;
      var rot = piece.map(function (c) { return [c[1], -c[0]]; });
      var minx = 0, miny = 0, i;
      for (i = 0; i < rot.length; i++) { if (rot[i][0] < minx) minx = rot[i][0]; if (rot[i][1] < miny) miny = rot[i][1]; }
      rot = rot.map(function (c) { return [c[0] - minx, c[1] - miny]; });
      if (!collides(px, py, rot)) piece = rot;
    }
    function tickDrop() {
      if (!collides(px, 1 + py, piece)) py += 1;
      else lock();
    }
    function clearAll() {
      var r = ROWS - 1;
      function step() {
        if (r < 0) return;
        var c;
        for (c = 0; c < COLS; c++) grid[r][c] = null;
        r -= 1;
      }
      return step;
    }
    empty(); spawn();
    lines = 0; dropAcc = 0; lastUnits = 0; frozen = false; endKind = null; running = false; phase = "idle"; t0 = now();
    var clearFn = null;
    function paint() {
      var w = cv.css(), h = cv.css();
      var ctx = cv.ctx;
      var pad = w * 0.08;
      var bw = w - pad * 2, bh = h - pad * 2;
      var cw = bw / COLS, ch = bh / ROWS;
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = "rgba(0,0,0,0.28)";
      ctx.fillRect(pad - 1, pad - 1, bw + 2, bh + 2);
      var r, c;
      function cell(x, y, col) {
        ctx.fillStyle = col;
        ctx.fillRect(pad + x * cw + 0.5, pad + y * ch + 0.5, cw - 1, ch - 1);
      }
      for (r = 0; r < ROWS; r++) for (c = 0; c < COLS; c++) if (grid[r][c]) cell(c, r, grid[r][c]);
      if (piece && endKind !== "done") {
        cells(px, py, piece).forEach(function (c) {
          if (c[1] >= 0) cell(c[0], c[1], TETRO_COLS[kind]);
        });
      }
      if (endKind === "done") {
        ctx.strokeStyle = "rgba(163,190,140,0.9)";
        ctx.lineWidth = Math.max(1, w * 0.015);
        ctx.strokeRect(pad - 1, pad - 1, bw + 2, bh + 2);
      }
      if (endKind === "stop") {
        ctx.fillStyle = "rgba(0,0,0,0.38)";
        ctx.fillRect(0, 0, w, h);
      }
      if (endKind === "error") {
        ctx.fillStyle = "rgba(140,20,18,0.45)";
        ctx.fillRect(0, 0, w, h);
      }
    }
    var raf = 0;
    function frame() {
      raf = 0;
      var t = now();
      var dt = Math.min(0.05, (t - t0) / 1000);
      t0 = t;
      if (running && !frozen && !reduced) {
        var speed = (phase === "loading" || phase === "thinking") ? 8 : 3.2;
        dropAcc += dt * speed;
        while (dropAcc > 1) { dropAcc -= 1; tickDrop(); if (Math.random() < 0.18) rotate(); }
      }
      if (endKind === "done" && clearFn) clearFn();
      paint();
      if (!frozen || endKind === "done" || endKind === "error") raf = requestAnimationFrame(frame);
    }
    function kick() { if (!raf) { t0 = now(); raf = requestAnimationFrame(frame); } }
    return {
      start: function () { empty(); spawn(); lines = 0; running = true; frozen = false; endKind = null; phase = "loading"; kick(); },
      setPhase: function (p) { phase = p; },
      update: function (info) {
        if (info && info.units != null && info.units > lastUnits + 8) { lastUnits = info.units; if (!frozen && running) tickDrop(); }
      },
      done: function () {
        running = false; frozen = false; endKind = "done"; endT = now();
        var stepper = clearAll();
        var n = 0;
        clearFn = function () { if (n++ % 2 === 0) stepper(); };
        kick();
        return new Promise(function (res) { setTimeout(res, reduced ? 60 : 700); });
      },
      stop: function () { running = false; frozen = true; endKind = "stop"; kick(); },
      error: function () { running = false; frozen = true; endKind = "error"; kick(); },
      setReduced: function (v) { reduced = v; },
      destroy: function () { if (raf) cancelAnimationFrame(raf); stage.innerHTML = ""; },
      resize: function (s) { cv.resize(s || owner.size); kick(); }
    };
  }

  /* ------------------------------------------------------------------ */
  /* Clapperboard / film reel                                            */
  /* ------------------------------------------------------------------ */
  function visualReel(stage, owner) {
    var reduced = owner.reduced;
    var size = owner.size || 70;
    var cv = makeCanvas(stage, size);
    var running = false, frozen = false, endKind = null, endT = 0, phase = "idle";
    var frameN = 0, spin = 0, clap = 0, raf = 0, t0 = now(), rate = 0;
    function paint() {
      var w = cv.css(), h = cv.css(), ctx = cv.ctx;
      ctx.clearRect(0, 0, w, h);
      var inset = Math.max(1, w * 0.07);
      var stickH = Math.max(3, w * 0.11);
      var filmH = Math.max(3, h * 0.07);
      var reelR = Math.max(3, h * 0.07);
      var reelY = h - reelR - Math.max(1, h * 0.02);
      var filmTop = reelY - reelR - Math.max(1, h * 0.025) - filmH;
      var bx = inset;
      var by = inset + stickH;
      var bw = w - inset * 2;
      var bh = filmTop - Math.max(1, w * 0.02) - by;
      if (bh < w * 0.22) {
        bh = w * 0.22;
        filmTop = by + bh + Math.max(1, w * 0.02);
      }

      function reel(x, y, ang) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(ang);
        ctx.beginPath();
        ctx.arc(0, 0, reelR, 0, Math.PI * 2);
        ctx.fillStyle = "#3B4252";
        ctx.fill();
        ctx.strokeStyle = "#D8DEE9";
        ctx.lineWidth = Math.max(1, w * 0.008);
        ctx.stroke();
        var i;
        ctx.strokeStyle = "#88C0D0";
        for (i = 0; i < 6; i++) {
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(i * Math.PI / 3) * reelR * 0.82, Math.sin(i * Math.PI / 3) * reelR * 0.82);
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.arc(0, 0, reelR * 0.22, 0, Math.PI * 2);
        ctx.fillStyle = "#EBCB8B";
        ctx.fill();
        ctx.restore();
      }

      // Film strip, then reels — both sit fully below the slate.
      ctx.fillStyle = "#2E3440";
      ctx.fillRect(inset, filmTop, w - inset * 2, filmH);
      var hole = Math.max(2, filmH * 0.22);
      var gap = hole * 2.1;
      var offset = (spin * gap) % gap;
      var i, fx;
      ctx.fillStyle = "#ECEFF4";
      for (i = -1; i < 16; i++) {
        fx = inset + 5 + i * gap + offset;
        if (fx < inset + 2 || fx + hole > w - inset - 2) continue;
        ctx.fillRect(fx, filmTop + filmH * 0.16, hole, hole);
        ctx.fillRect(fx, filmTop + filmH - filmH * 0.16 - hole, hole, hole);
      }
      reel(inset + reelR + 2, reelY, spin);
      reel(w - inset - reelR - 2, reelY, -spin);

      // Slate body
      ctx.fillStyle = "#2E3440";
      ctx.strokeStyle = "#D8DEE9";
      ctx.lineWidth = Math.max(1, w * 0.008);
      ctx.beginPath();
      ctx.rect(bx, by, bw, bh);
      ctx.fill();
      ctx.stroke();

      // Clapper stick hinged at the top edge of the slate
      ctx.save();
      ctx.translate(bx, by);
      var angle = endKind === "done"
        ? (-0.02 + (1 - Math.min(1, (now() - endT) / 180)) * -0.55)
        : (running && !frozen && !reduced ? -0.28 : -0.08);
      if (endKind === "done" && (now() - endT) > 180) angle = 0;
      ctx.rotate(angle);
      var stripes = ["#2E3440", "#ECEFF4", "#BF616A", "#ECEFF4", "#2E3440", "#EBCB8B", "#ECEFF4"];
      var sw = bw / stripes.length;
      stripes.forEach(function (col, n) {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(n * sw, -stickH);
        ctx.lineTo((n + 1) * sw, -stickH);
        ctx.lineTo((n + 1) * sw + stickH * 0.45, 0);
        ctx.lineTo(n * sw + stickH * 0.45, 0);
        ctx.closePath();
        ctx.fill();
      });
      ctx.restore();

      // Slate text is clipped inside the body so it can never hit the film or reels.
      ctx.save();
      ctx.beginPath();
      ctx.rect(bx + 1, by + 1, bw - 2, bh - 2);
      ctx.clip();
      var font = Math.max(5, Math.min(bh * 0.22, bw * 0.14));
      ctx.font = "600 " + font + "px ui-monospace, Menlo, monospace";
      ctx.fillStyle = "#ECEFF4";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      var tx = bx + bw * 0.08;
      var row = bh / 4;
      var tk = endKind === "done" ? "OK" : endKind === "error" ? "NG" : endKind === "stop" ? "CUT" : "1";
      var fr = pad(Math.floor(frameN) % 24) + ":" + pad(Math.floor(frameN / 24) % 100);
      var tiny = w < 64;
      if (tiny) {
        ctx.fillText("S  1", tx, by + row);
        ctx.fillText("T  " + tk, tx, by + row * 2);
        ctx.fillText(fr, tx, by + row * 3);
      } else {
        ctx.fillText("SCN  1", tx, by + row);
        ctx.fillText("TK   " + tk, tx, by + row * 2);
        ctx.fillText("FR   " + fr, tx, by + row * 3);
      }
      ctx.restore();

      if (endKind === "stop") { ctx.fillStyle = "rgba(0,0,0,0.38)"; ctx.fillRect(0, 0, w, h); }
      if (endKind === "error") { ctx.fillStyle = "rgba(140,20,18,0.45)"; ctx.fillRect(0, 0, w, h); }
    }
    function frame() {
      raf = 0;
      var t = now();
      var dt = Math.min(0.05, (t - t0) / 1000);
      t0 = t;
      if (running && !frozen && !reduced) {
        var spd = (phase === "loading" || phase === "thinking") ? 3.2 : 1.2 + Math.min(6, rate / 20);
        spin += dt * spd;
        frameN += dt * spd * 12;
      }
      paint();
      if (!frozen || endKind === "done" || endKind === "error") raf = requestAnimationFrame(frame);
    }
    function kick() { if (!raf) { t0 = now(); raf = requestAnimationFrame(frame); } }
    return {
      start: function () { running = true; frozen = false; endKind = null; frameN = 0; spin = 0; phase = "loading"; kick(); },
      setPhase: function (p) { phase = p; },
      update: function (info) { if (info && info.rate != null) rate = info.rate; if (info && info.units) frameN = info.units; },
      done: function () {
        running = false; frozen = false; endKind = "done"; endT = now(); kick();
        return new Promise(function (res) { setTimeout(res, reduced ? 60 : 500); });
      },
      stop: function () { running = false; frozen = true; endKind = "stop"; kick(); },
      error: function () { running = false; frozen = true; endKind = "error"; kick(); },
      setReduced: function (v) { reduced = v; },
      destroy: function () { if (raf) cancelAnimationFrame(raf); stage.innerHTML = ""; },
      resize: function (s) { cv.resize(s || owner.size); kick(); }
    };
  }


  function tkCols(root) {
    root = root || document.documentElement;
    return {
      accent: cssColor(root, "--tk-accent", "#88C0D0"),
      ok: cssColor(root, "--tk-ok", "#A3BE8C"),
      warn: cssColor(root, "--tk-warn", "#EBCB8B"),
      danger: cssColor(root, "--tk-danger", "#BF616A"),
      text: cssColor(root, "--tk-text", "#ECEFF4"),
      muted: cssColor(root, "--tk-muted", "#81A1C1"),
      bg: cssColor(root, "--tk-bg", "#2E3440"),
      surface: cssColor(root, "--tk-surface", "#3B4252"),
      border: cssColor(root, "--tk-border", "#4C566A")
    };
  }
  function lerpPts(a, b, t) {
    var i, out = [];
    for (i = 0; i < a.length; i++) out.push([lerp(a[i][0], b[i][0], t), lerp(a[i][1], b[i][1], t)]);
    return out;
  }
  function fillPath(ctx, pts, color, close) {
    if (!pts || !pts.length) return;
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    var i;
    for (i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    if (close !== false) ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  }

  /* ----- Hourglass: sand falls; the glass flips on a phase change. ----- */

  function visualHourglass(stage, owner) {
    var lastPhase = null, flip = 0, flipFrom = 0, flipT = 1;
    var grains = [];
    var i;
    for (i = 0; i < 14; i++) grains.push({ x: (Math.random() - 0.5), y: Math.random(), v: 0.6 + Math.random() * 0.8 });
    return canvasVisual(stage, owner, function (ctx, s) {
      var C = tkCols(owner.root);
      var t = s.endKind === "done" ? 1 : s.progress;
      if (lastPhase == null) lastPhase = s.phase;
      if (s.phase !== lastPhase && (s.phase === "thinking" || s.phase === "writing")) {
        lastPhase = s.phase;
        if (!s.reduced && s.endKind !== "done") { flipFrom = 0; flipT = 0; }
      }
      if (s.endKind === "done") {
        // Finish any in-flight flip, then stand upright — the glass is 180°-symmetric.
        flipT = Math.min(1, flipT + s.dt * 3);
        var eDone = flipT * flipT * (3 - 2 * flipT);
        flip = flipFrom + Math.PI * (1 - eDone);
        if (flipT >= 1) flip = 0;
      } else if (flipT < 1) {
        flipT = Math.min(1, flipT + s.dt * 2.2);
        var e = flipT * flipT * (3 - 2 * flipT);
        flip = flipFrom + Math.PI * e;
        if (flipT >= 1) flip = 0;
      } else {
        flip = 0;
      }
      var cx = s.cx, cy = s.cy, R = s.R * 0.95;
      ctx.clearRect(0, 0, s.w, s.h);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(flip);
      ctx.strokeStyle = C.border;
      ctx.lineWidth = Math.max(1.2, R * 0.06);
      ctx.strokeRect(-R * 0.58, -R * 0.88, R * 1.16, Math.max(1.2, R * 0.08));
      ctx.strokeRect(-R * 0.58, R * 0.80, R * 1.16, Math.max(1.2, R * 0.08));
      ctx.beginPath();
      ctx.moveTo(-R * 0.48, -R * 0.80);
      ctx.lineTo(R * 0.48, -R * 0.80);
      ctx.lineTo(R * 0.08, 0);
      ctx.lineTo(R * 0.48, R * 0.80);
      ctx.lineTo(-R * 0.48, R * 0.80);
      ctx.lineTo(-R * 0.08, 0);
      ctx.closePath();
      ctx.fillStyle = "rgba(136,192,208,0.12)";
      ctx.fill();
      ctx.strokeStyle = C.accent;
      ctx.lineWidth = Math.max(1, R * 0.045);
      ctx.stroke();
      ctx.save();
      ctx.clip();
      var sand = C.warn;
      var topH = (1 - t) * R * 0.58;
      if (topH > 1) {
        ctx.beginPath();
        ctx.moveTo(-R * 0.44, -R * 0.80);
        ctx.lineTo(R * 0.44, -R * 0.80);
        var tw = lerp(0.1, 0.44, topH / (R * 0.58));
        ctx.lineTo(R * tw, -R * 0.80 + topH);
        ctx.lineTo(-R * tw, -R * 0.80 + topH);
        ctx.closePath();
        ctx.fillStyle = sand;
        ctx.fill();
      }
      var botH = t * R * 0.58;
      if (botH > 1) {
        var bw = lerp(0.1, 0.44, botH / (R * 0.58));
        ctx.beginPath();
        ctx.moveTo(-R * 0.44, R * 0.80);
        ctx.lineTo(R * 0.44, R * 0.80);
        ctx.lineTo(R * bw, R * 0.80 - botH);
        ctx.lineTo(-R * bw, R * 0.80 - botH);
        ctx.closePath();
        ctx.fillStyle = sand;
        ctx.fill();
      }
      if (s.running && !s.frozen && !s.reduced && t < 0.99 && t > 0.02) {
        grains.forEach(function (g) {
          g.y += g.v * s.dt * 1.8;
          if (g.y > 1) { g.y = 0; g.x = (Math.random() - 0.5) * 0.6; }
          ctx.globalAlpha = 0.9;
          ctx.fillStyle = sand;
          var gy = (g.y - 0.5) * R * 1.4;
          ctx.fillRect(g.x * R * 0.12 - R * 0.03, gy, Math.max(1.2, R * 0.055), Math.max(1.2, R * 0.055));
        });
        ctx.globalAlpha = 1;
        ctx.fillStyle = sand;
        ctx.fillRect(-R * 0.045, -R * 0.12, R * 0.09, R * 0.24);
      }
      ctx.restore();
      ctx.restore();
      if (s.endKind === "done") {
        var glow = Math.min(1, s.endT / 0.35);
        ctx.strokeStyle = "rgba(235,203,139," + (0.7 * glow) + ")";
        ctx.lineWidth = Math.max(1.5, R * 0.06);
        ctx.beginPath();
        ctx.arc(cx, cy, Math.min(s.w, s.h) * 0.46, 0, Math.PI * 2);
        ctx.stroke();
      }
    });
  }

  function visualScope(stage, owner) {
    var trace = [];
    return canvasVisual(stage, owner, function (ctx, s) {
      var C = tkCols(owner.root);
      var t = s.endKind === "done" ? 1 : s.progress;
      var w = s.w, h = s.h, m = Math.max(3, w * 0.08);
      ctx.clearRect(0, 0, w, h);
      // Bezel
      ctx.fillStyle = C.bg;
      ctx.strokeStyle = C.border;
      ctx.lineWidth = Math.max(1, w * 0.025);
      ctx.beginPath();
      ctx.rect(m * 0.4, m * 0.4, w - m * 0.8, h - m * 0.8);
      ctx.fill();
      ctx.stroke();
      var x0 = m, y0 = m, bw = w - 2 * m, bh = h - 2 * m;
      ctx.fillStyle = "#0b1410";
      ctx.fillRect(x0, y0, bw, bh);
      // Grid
      ctx.save();
      ctx.beginPath();
      ctx.rect(x0, y0, bw, bh);
      ctx.clip();
      ctx.strokeStyle = "rgba(80,160,90,0.28)";
      ctx.lineWidth = Math.max(0.5, w * 0.008);
      var g, i;
      for (g = 1; g < 4; g++) {
        ctx.beginPath();
        ctx.moveTo(x0, y0 + bh * g / 4);
        ctx.lineTo(x0 + bw, y0 + bh * g / 4);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(x0 + bw * g / 4, y0);
        ctx.lineTo(x0 + bw * g / 4, y0 + bh);
        ctx.stroke();
      }
      var rate = Math.max(0, s.rate || 0);
      var freq = (s.phase === "loading" || s.phase === "thinking")
        ? 5 + Math.sin(s.elapsed / 200) * 2
        : 3 + Math.min(14, rate / 8);
      var amp = (s.phase === "loading" || s.phase === "thinking")
        ? 0.22 + 0.08 * Math.sin(s.elapsed / 140)
        : 0.18 + Math.min(0.28, rate / 180);
      if (s.endKind === "done") { freq = 4; amp = lerp(amp, 0.08, Math.min(1, s.endT / 0.5)); }
      if (s.reduced) freq = 4;
      var mid = y0 + bh / 2;
      var reveal = Math.max(0.04, t) * bw;
      ctx.beginPath();
      var steps = Math.max(24, Math.floor(bw));
      for (i = 0; i <= steps; i++) {
        var u = i / steps;
        if (u * bw > reveal + 1) break;
        var x = x0 + u * bw;
        var noise = (s.phase === "loading" || s.phase === "thinking") && !s.reduced
          ? (Math.sin(u * 40 + s.elapsed / 30) * 0.08)
          : 0;
        var y = mid - Math.sin(u * freq * Math.PI * 2 + (s.reduced ? 0 : s.elapsed / 180 * freq)) * amp * bh - noise * bh;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = C.ok;
      ctx.shadowColor = C.ok;
      ctx.shadowBlur = Math.max(2, w * 0.04);
      ctx.lineWidth = Math.max(1.2, w * 0.025);
      ctx.stroke();
      ctx.shadowBlur = 0;
      // Scan head
      if (t < 1 || (s.endKind === "done" && s.endT < 0.4)) {
        var sx = x0 + reveal;
        ctx.fillStyle = "#ECFFD0";
        ctx.beginPath();
        ctx.arc(sx, mid - Math.sin(t * freq * Math.PI * 2 + (s.reduced ? 0 : s.elapsed / 180 * freq)) * amp * bh, Math.max(1.4, w * 0.03), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      if (s.endKind === "done") {
        var k = Math.min(1, s.endT / 0.35);
        ctx.strokeStyle = "rgba(163,190,140," + (0.85 * k) + ")";
        ctx.lineWidth = Math.max(1.5, w * 0.03);
        ctx.strokeRect(m * 0.4, m * 0.4, w - m * 0.8, h - m * 0.8);
      }
    });
  }

  /* ----- Typewriter: carriage advances; a bell dings on done. ----- */
  function visualTypewriter(stage, owner) {
    var chars = 0;
    return canvasVisual(stage, owner, function (ctx, s) {
      var C = tkCols(owner.root);
      var t = s.endKind === "done" ? 1 : s.progress;
      var w = s.w, h = s.h;
      ctx.clearRect(0, 0, w, h);
      if (s.running && !s.frozen) chars = Math.max(chars, Math.floor(t * 48));
      if (s.endKind === "done") chars = 48;
      var bodyY = h * 0.52, bodyH = h * 0.36, bodyX = w * 0.08, bodyW = w * 0.84;
      // Paper
      var paperX = w * 0.14, paperY = h * 0.1, paperW = w * 0.72, paperH = h * 0.48;
      ctx.fillStyle = "#ECEFF4";
      ctx.fillRect(paperX, paperY, paperW, paperH);
      ctx.strokeStyle = C.border;
      ctx.lineWidth = Math.max(0.8, w * 0.012);
      ctx.strokeRect(paperX, paperY, paperW, paperH);
      // Typed "text" as small blocks in rows
      var cols = 8, rows = 4, i, r, c;
      var cellW = paperW * 0.8 / cols, cellH = paperH * 0.7 / rows;
      var ox = paperX + paperW * 0.1, oy = paperY + paperH * 0.12;
      ctx.fillStyle = "#2E3440";
      var show = chars;
      for (i = 0; i < show && i < cols * rows; i++) {
        r = Math.floor(i / cols); c = i % cols;
        var cw = cellW * (0.45 + ((i * 17) % 5) * 0.1);
        ctx.fillRect(ox + c * cellW, oy + r * cellH, cw, Math.max(1.2, cellH * 0.35));
      }
      // Carriage
      var line = Math.min(rows - 1, Math.floor(Math.max(0, chars - 1) / cols));
      var col = chars % cols;
      var carX = ox + col * cellW;
      var carY = oy + line * cellH;
      if (s.endKind === "done") { carX = ox; carY = oy + (rows - 1) * cellH; }
      ctx.fillStyle = C.accent;
      ctx.fillRect(carX - 1, carY - Math.max(1, h * 0.015), Math.max(3, w * 0.07), Math.max(2, h * 0.04));
      // Body
      ctx.fillStyle = C.surface;
      ctx.strokeStyle = C.border;
      ctx.lineWidth = Math.max(1, w * 0.02);
      ctx.beginPath();
      ctx.rect(bodyX, bodyY, bodyW, bodyH);
      ctx.fill();
      ctx.stroke();
      // Keys
      var k, kx, ky;
      ctx.fillStyle = C.warn;
      for (k = 0; k < 9; k++) {
        kx = bodyX + bodyW * 0.12 + (k % 5) * bodyW * 0.14;
        ky = bodyY + bodyH * 0.28 + Math.floor(k / 5) * bodyH * 0.32;
        ctx.beginPath();
        ctx.arc(kx, ky, Math.max(1.4, w * 0.028), 0, Math.PI * 2);
        ctx.fill();
      }
      // Bell — rings on done
      var bx = bodyX + bodyW * 0.88, by = bodyY + bodyH * 0.28, br = Math.max(3, w * 0.055);
      ctx.fillStyle = C.warn;
      ctx.beginPath();
      ctx.arc(bx, by, br, Math.PI, 0);
      ctx.fill();
      ctx.fillRect(bx - br * 0.15, by, br * 0.3, br * 0.55);
      if (s.endKind === "done") {
        var ding = Math.max(0.25, 1 - Math.min(1, s.endT / 1.3));
        var wave;
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, w, h);
        ctx.clip();
        for (wave = 1; wave <= 3; wave++) {
          ctx.strokeStyle = "rgba(235,203,139," + (0.75 * ding / wave) + ")";
          ctx.lineWidth = Math.max(0.8, w * 0.015);
          ctx.beginPath();
          ctx.arc(bx, by - br * 0.1, br + wave * w * 0.045 * (0.5 + Math.min(0.8, s.endT)), -Math.PI * 0.95, -Math.PI * 0.05);
          ctx.stroke();
        }
        ctx.restore();
        ctx.fillStyle = "rgba(235,203,139,0.55)";
        ctx.beginPath();
        ctx.arc(bx, by - br * 0.35, Math.max(1.2, br * 0.35), 0, Math.PI * 2);
        ctx.fill();
      }
    });
  }

  /* ----- DNA helix: base pairs assemble up the rungs as progress grows. ----- */
  function visualDna(stage, owner) {
    return canvasVisual(stage, owner, function (ctx, s) {
      var C = tkCols(owner.root);
      var t = s.endKind === "done" ? 1 : s.progress;
      var w = s.w, h = s.h, cx = s.cx;
      ctx.clearRect(0, 0, w, h);
      var turns = 2.2;
      var rot = s.reduced ? 0.4 : (s.elapsed / 900);
      if (s.endKind === "done") rot += Math.min(1, s.endT) * 0.8;
      var y0 = h * 0.1, y1 = h * 0.9, amp = w * 0.28;
      var n = 28, i, p, y, a, x1, x2, z1, z2;
      var assembled = Math.floor(t * n);
      var pulse = s.endKind === "done" ? (0.5 + 0.5 * Math.sin(s.endT * 10)) : 0;
      function pos(i, strand, rotOff) {
        p = i / (n - 1);
        y = y0 + p * (y1 - y0);
        a = p * turns * Math.PI * 2 + rot + rotOff + strand * Math.PI;
        return { x: cx + Math.cos(a) * amp, y: y, z: Math.sin(a) };
      }
      // Back rungs first, then strands, then front rungs — simple z sort per pair
      for (i = 0; i < n; i++) {
        var A = pos(i, 0, 0), B = pos(i, 1, 0);
        if (i >= assembled && s.endKind !== "done") continue;
        var alpha = 0.35 + 0.65 * (0.5 + 0.5 * ((A.z + B.z) * 0.5));
        if (i === assembled - 1 && t < 1) alpha *= 0.7 + 0.3 * Math.sin(s.elapsed / 80);
        ctx.strokeStyle = i % 2 === 0 ? C.accent : C.danger;
        ctx.globalAlpha = alpha;
        ctx.lineWidth = Math.max(1.2, w * 0.028);
        ctx.beginPath();
        ctx.moveTo(A.x, A.y);
        ctx.lineTo(B.x, B.y);
        ctx.stroke();
        ctx.fillStyle = i % 2 === 0 ? C.accent : C.danger;
        ctx.beginPath(); ctx.arc(A.x, A.y, Math.max(1.2, w * 0.028), 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(B.x, B.y, Math.max(1.2, w * 0.028), 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
      // Strands
      function drawStrand(strand, color) {
        ctx.beginPath();
        for (i = 0; i < n; i++) {
          var P = pos(i, strand, 0);
          if (i === 0) ctx.moveTo(P.x, P.y); else ctx.lineTo(P.x, P.y);
        }
        ctx.strokeStyle = color;
        ctx.lineWidth = Math.max(1.4, w * 0.035);
        ctx.stroke();
      }
      drawStrand(0, C.ok);
      drawStrand(1, C.warn);
      if (s.endKind === "done") {
        var py = y0 + Math.min(1, s.endT / 0.7) * (y1 - y0);
        ctx.strokeStyle = "rgba(236,239,244," + (0.7 * (1 - Math.min(1, s.endT / 0.7))) + ")";
        ctx.lineWidth = Math.max(1.5, w * 0.04);
        ctx.beginPath();
        ctx.moveTo(cx - amp * 1.15, py);
        ctx.lineTo(cx + amp * 1.15, py);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    });
  }

  /* ----- Pac-Man eats a ring of pellets as progress advances. ----- */

  function visualPacman(stage, owner) {
    return canvasVisual(stage, owner, function (ctx, s) {
      var C = tkCols(owner.root);
      var t = s.endKind === "done" ? 1 : s.progress;
      var w = s.w, cx = s.cx, cy = s.cy;
      ctx.clearRect(0, 0, s.w, s.h);
      var pr = Math.max(4, w * 0.105);
      var margin = Math.max(2, w * 0.04);
      var R = Math.max(8, w * 0.5 - pr - margin);
      var n = 18, i, eaten = Math.floor(t * n);
      var chomp = s.reduced || s.frozen ? 0.35 : (0.15 + 0.35 * Math.abs(Math.sin(s.elapsed / 70)));
      if (s.endKind === "done") chomp = 0.05;
      for (i = 0; i < n; i++) {
        var a = -Math.PI / 2 + (i / n) * Math.PI * 2;
        var dx = cx + Math.cos(a) * R, dy = cy + Math.sin(a) * R;
        if (i < eaten) continue;
        ctx.fillStyle = i === eaten ? C.warn : "#ECEFF4";
        ctx.beginPath();
        ctx.arc(dx, dy, Math.max(1.3, w * (i % 5 === 0 ? 0.032 : 0.02)), 0, Math.PI * 2);
        ctx.fill();
      }
      var pacA = -Math.PI / 2 + t * Math.PI * 2;
      if (t < 0.98 && s.endKind !== "done") {
        var gA = pacA + (2 * Math.PI / n) * 2.2;
        var gx = cx + Math.cos(gA) * R, gy = cy + Math.sin(gA) * R;
        var gR = Math.min(pr * 0.7, Math.max(3, w * 0.065));
        ctx.fillStyle = "#B48EAD";
        ctx.beginPath();
        ctx.arc(gx, gy - gR * 0.15, gR * 0.85, Math.PI, 0);
        ctx.lineTo(gx + gR * 0.85, gy + gR * 0.7);
        ctx.lineTo(gx + gR * 0.4, gy + gR * 0.45);
        ctx.lineTo(gx, gy + gR * 0.7);
        ctx.lineTo(gx - gR * 0.4, gy + gR * 0.45);
        ctx.lineTo(gx - gR * 0.85, gy + gR * 0.7);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#ECEFF4";
        ctx.beginPath(); ctx.arc(gx - gR * 0.3, gy - gR * 0.15, gR * 0.22, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(gx + gR * 0.3, gy - gR * 0.15, gR * 0.22, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#2E3440";
        ctx.beginPath(); ctx.arc(gx - gR * 0.25, gy - gR * 0.15, gR * 0.1, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(gx + gR * 0.35, gy - gR * 0.15, gR * 0.1, 0, Math.PI * 2); ctx.fill();
      }
      var px, py, face;
      if (s.endKind === "done" && s.endT > 0.25) {
        px = cx; py = cy; pr = pr * (1.15 + 0.08 * Math.sin(Math.min(1, s.endT) * Math.PI));
        face = 0;
        chomp = 0.12;
      } else {
        px = cx + Math.cos(pacA) * R;
        py = cy + Math.sin(pacA) * R;
        face = pacA + Math.PI / 2;
      }
      ctx.fillStyle = C.warn;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.arc(px, py, pr, face + chomp, face + Math.PI * 2 - chomp);
      ctx.closePath();
      ctx.fill();
      var ex = px + Math.cos(face - 0.8) * pr * 0.45;
      var ey = py + Math.sin(face - 0.8) * pr * 0.45;
      ctx.fillStyle = "#2E3440";
      ctx.beginPath();
      ctx.arc(ex, ey, Math.max(0.8, pr * 0.13), 0, Math.PI * 2);
      ctx.fill();
      if (s.endKind === "done") {
        var spark = Math.max(0, 1 - s.endT / 0.7);
        if (spark > 0) {
          ctx.strokeStyle = "rgba(235,203,139," + (0.7 * spark) + ")";
          ctx.lineWidth = Math.max(1.2, w * 0.025);
          ctx.beginPath();
          ctx.arc(cx, cy, pr * 1.45, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    });
  }

  function visualCoffee(stage, owner) {
    return canvasVisual(stage, owner, function (ctx, s) {
      var C = tkCols(owner.root);
      var t = s.endKind === "done" ? 1 : s.progress;
      var w = s.w, h = s.h, cx = s.cx;
      ctx.clearRect(0, 0, w, h);
      var cupW = w * 0.55, cupH = h * 0.5, cupY = h * 0.32, cupX = cx - cupW / 2;
      // Saucer
      ctx.strokeStyle = C.text;
      ctx.lineWidth = Math.max(1.2, w * 0.02);
      ctx.beginPath();
      ctx.ellipse(cx, cupY + cupH + h * 0.04, cupW * 0.62, h * 0.05, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(cx, cupY + cupH + h * 0.04, cupW * 0.42, h * 0.028, 0, 0, Math.PI * 2);
      ctx.stroke();
      // Handle
      ctx.beginPath();
      ctx.arc(cupX + cupW + w * 0.01, cupY + cupH * 0.45, cupH * 0.28, -Math.PI * 0.55, Math.PI * 0.55, false);
      ctx.lineWidth = Math.max(2, w * 0.04);
      ctx.strokeStyle = C.text;
      ctx.stroke();
      // Cup body
      ctx.beginPath();
      ctx.moveTo(cupX + cupW * 0.06, cupY);
      ctx.lineTo(cupX + cupW * 0.18, cupY + cupH);
      ctx.quadraticCurveTo(cx, cupY + cupH + h * 0.04, cupX + cupW * 0.82, cupY + cupH);
      ctx.lineTo(cupX + cupW * 0.94, cupY);
      ctx.closePath();
      ctx.fillStyle = C.surface;
      ctx.fill();
      ctx.strokeStyle = C.text;
      ctx.lineWidth = Math.max(1.2, w * 0.02);
      ctx.stroke();
      // Coffee clip
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(cupX + cupW * 0.10, cupY + cupH * 0.08);
      ctx.lineTo(cupX + cupW * 0.20, cupY + cupH * 0.92);
      ctx.quadraticCurveTo(cx, cupY + cupH + h * 0.02, cupX + cupW * 0.80, cupY + cupH * 0.92);
      ctx.lineTo(cupX + cupW * 0.90, cupY + cupH * 0.08);
      ctx.closePath();
      ctx.clip();
      var fillTop = cupY + cupH * (0.92 - 0.78 * t);
      ctx.fillStyle = "#3b2216";
      ctx.fillRect(cupX, fillTop, cupW, cupY + cupH);
      // Foam oval on the surface (room for latte art)
      if (t > 0.12) {
        var foamH = Math.max(3, h * 0.08);
        ctx.fillStyle = s.endKind === "done" ? "#f3e6c8" : "#c9a36a";
        ctx.beginPath();
        ctx.ellipse(cx, fillTop + foamH * 0.45, cupW * 0.34, foamH, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      if (s.endKind === "done") {
        var hx = cx, hy = fillTop + h * 0.07;
        var hr = w * 0.085 * Math.min(1, Math.max(0.55, s.endT / 0.2));
        ctx.fillStyle = "#6b3a28";
        ctx.beginPath();
        ctx.moveTo(hx, hy + hr * 0.65);
        ctx.bezierCurveTo(hx - hr * 1.15, hy - hr * 0.05, hx - hr * 0.55, hy - hr * 1.05, hx, hy - hr * 0.2);
        ctx.bezierCurveTo(hx + hr * 0.55, hy - hr * 1.05, hx + hr * 1.15, hy - hr * 0.05, hx, hy + hr * 0.65);
        ctx.fill();
      }
      ctx.restore();
      // Steam
      if (t > 0.2 && !s.reduced) {
        var k, sy;
        ctx.strokeStyle = "rgba(236,239,244,0.45)";
        ctx.lineWidth = Math.max(1, w * 0.015);
        for (k = 0; k < 3; k++) {
          ctx.beginPath();
          var sx0 = cx + (k - 1) * w * 0.08;
          for (sy = 0; sy < 8; sy++) {
            var yy = cupY - sy * h * 0.03;
            var xx = sx0 + Math.sin(sy * 0.8 + s.elapsed / 200 + k) * w * 0.025;
            if (sy === 0) ctx.moveTo(xx, cupY - 2); else ctx.lineTo(xx, yy);
          }
          ctx.globalAlpha = 0.35 + 0.35 * t;
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
    });
  }

  /* ----- Domino chain: tiles tip over in sequence as progress advances. ----- */

  function visualDomino(stage, owner) {
    return canvasVisual(stage, owner, function (ctx, s) {
      var C = tkCols(owner.root);
      var t = s.endKind === "done" ? 1 : s.progress;
      var w = s.w, h = s.h, n = 7, i;
      ctx.clearRect(0, 0, w, h);
      var tileH = h * 0.34, tileW = w * 0.07;
      var x0 = w * 0.10;
      // Leave room for the last tile to lie flat: xLast + tileH < w - margin
      var spanX = w * 0.52;
      for (i = 0; i < n; i++) {
        var u = i / (n - 1);
        var x = x0 + u * spanX;
        var y = h * 0.68;
        var start = i / n, span = 1 / n * 1.15;
        var local = clamp((t - start) / span, 0, 1);
        local = local * local * (3 - 2 * local);
        var ang = local * Math.PI * 0.5;
        if (s.endKind === "done" && s.endT > 0.2) {
          ang = Math.PI * 0.5 + Math.sin((s.endT - 0.2) * 12) * 0.04 * Math.max(0, 1 - (s.endT - 0.2));
        }
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(ang);
        ctx.fillStyle = i % 2 ? C.surface : "#2E3440";
        ctx.strokeStyle = C.text;
        ctx.lineWidth = Math.max(0.8, w * 0.012);
        ctx.beginPath();
        ctx.rect(-tileW / 2, -tileH, tileW, tileH);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = C.text;
        var pip = Math.max(0.8, tileW * 0.15);
        ctx.beginPath(); ctx.arc(0, -tileH * 0.72, pip, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(0, -tileH * 0.22, pip, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = C.muted;
        ctx.beginPath();
        ctx.moveTo(-tileW * 0.32, -tileH * 0.48);
        ctx.lineTo(tileW * 0.32, -tileH * 0.48);
        ctx.stroke();
        ctx.restore();
      }
      if (s.endKind === "done") {
        var spark = Math.max(0, 1 - s.endT / 0.7);
        ctx.fillStyle = "rgba(235,203,139," + (0.85 * (0.25 + 0.75 * spark)) + ")";
        ctx.beginPath();
        var ex = x0 + spanX + tileH + w * 0.02, ey = h * 0.68;
        ex = Math.min(ex, w * 0.96);
        ctx.arc(ex, ey, w * 0.045 * (0.5 + spark), 0, Math.PI * 2);
        ctx.fill();
      }
    });
  }


  function visualSolar(stage, owner) {
    var planets = [
      { r: 0.28, size: 0.055, speed: 2.1, color: "#D08770", at: 0.00 },
      { r: 0.42, size: 0.08,  speed: 1.3, color: "#88C0D0", at: 0.12 },
      { r: 0.56, size: 0.065, speed: 0.9, color: "#A3BE8C", at: 0.30 },
      { r: 0.70, size: 0.10,  speed: 0.55, color: "#BF616A", at: 0.50 },
      { r: 0.84, size: 0.07,  speed: 0.35, color: "#EBCB8B", at: 0.70 }
    ];
    return canvasVisual(stage, owner, function (ctx, s) {
      var C = tkCols(owner.root);
      var t = s.endKind === "done" ? 1 : s.progress;
      var w = s.w, cx = s.cx, cy = s.cy, R = Math.min(s.w, s.h) * 0.42;
      ctx.clearRect(0, 0, s.w, s.h);
      starfield(ctx, s.w, s.h, s.stars, s.reduced ? 0 : s.yaw);
      var sunR = R * 0.16;
      var sun = ctx.createRadialGradient(cx, cy, 0, cx, cy, sunR * 2.1);
      sun.addColorStop(0, "#fff6d0");
      sun.addColorStop(0.35, "#EBCB8B");
      sun.addColorStop(0.7, "#D08770");
      sun.addColorStop(1, "rgba(208,135,112,0)");
      ctx.fillStyle = sun;
      ctx.beginPath();
      ctx.arc(cx, cy, sunR * 2.1, 0, Math.PI * 2);
      ctx.fill();
      planets.forEach(function (p, i) {
        var appear = clamp((t - p.at) / 0.14, 0, 1);
        ctx.globalAlpha = 0.28 + 0.5 * appear;
        ctx.strokeStyle = "rgba(236,239,244,0.55)";
        ctx.lineWidth = Math.max(0.7, w * 0.01);
        ctx.beginPath();
        ctx.arc(cx, cy, p.r * R, 0, Math.PI * 2);
        ctx.stroke();
        if (appear > 0) {
          var ang = (s.reduced ? i * 0.9 : s.elapsed / 700 * p.speed) + i;
          var px = cx + Math.cos(ang) * p.r * R;
          var py = cy + Math.sin(ang) * p.r * R;
          ctx.globalAlpha = appear;
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(px, py, Math.max(1.6, p.size * R), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      });
      if (s.endKind === "done") {
        var flare = Math.max(0, 1 - s.endT / 0.7);
        ctx.strokeStyle = "rgba(235,203,139," + (0.7 * (0.35 + 0.65 * flare)) + ")";
        ctx.lineWidth = Math.max(1, w * 0.02);
        var k;
        for (k = 0; k < 8; k++) {
          var a = k * Math.PI / 4 + s.endT;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(a) * sunR * 1.2, cy + Math.sin(a) * sunR * 1.2);
          ctx.lineTo(cx + Math.cos(a) * sunR * (1.8 + flare), cy + Math.sin(a) * sunR * (1.8 + flare));
          ctx.stroke();
        }
      }
    });
  }


  function visualVinyl(stage, owner) {
    return canvasVisual(stage, owner, function (ctx, s) {
      var C = tkCols(owner.root);
      var t = s.endKind === "done" ? 1 : s.progress;
      var w = s.w, h = s.h, cx = s.cx, cy = s.cy, R = s.R * 0.92;
      ctx.clearRect(0, 0, s.w, s.h);
      var spin = s.reduced || s.frozen ? 0.4 : s.elapsed / 400;
      if (s.endKind === "done") spin = s.endT < 0.25 ? spin : 0.4;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(spin);
      ctx.fillStyle = "#1a1d24";
      ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "rgba(236,239,244,0.16)";
      ctx.lineWidth = Math.max(0.6, w * 0.008);
      var g;
      for (g = 0.22; g < 0.95; g += 0.08) {
        ctx.beginPath(); ctx.arc(0, 0, R * g, 0.2, Math.PI * 1.6); ctx.stroke();
      }
      ctx.fillStyle = C.danger;
      ctx.beginPath(); ctx.arc(0, 0, R * 0.28, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = C.warn;
      ctx.beginPath(); ctx.arc(0, 0, R * 0.07, 0, Math.PI * 2); ctx.fill();
      if (w >= 64) {
        ctx.fillStyle = "#2E3440";
        ctx.font = "600 " + Math.max(5, w * 0.07) + "px ui-sans-serif, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("TK", 0, 0);
      }
      ctx.restore();
      // Tonearm pivots from just inside the top-right; lifts clearly on done.
      var pivotX = w * 0.88, pivotY = h * 0.14;
      var inner = R * 0.34, outer = R * 0.90;
      var rad = lerp(outer, inner, t);
      var lift = s.endKind === "done" ? Math.min(1, s.endT / 0.4) : 0;
      var park = -0.4 - lift * 0.7;
      var targetX = cx + Math.cos(park) * rad;
      var targetY = cy + Math.sin(park) * rad - lift * h * 0.10;
      ctx.strokeStyle = C.text;
      ctx.lineWidth = Math.max(1.6, w * 0.03);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(pivotX, pivotY);
      ctx.lineTo(targetX, targetY);
      ctx.stroke();
      ctx.fillStyle = C.accent;
      ctx.beginPath(); ctx.arc(pivotX, pivotY, Math.max(2, w * 0.035), 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = C.warn;
      ctx.beginPath(); ctx.arc(targetX, targetY, Math.max(1.6, w * 0.028), 0, Math.PI * 2); ctx.fill();
      if (s.endKind === "done") {
        var glint = 0.45 + 0.55 * Math.sin(s.endT * 8);
        ctx.fillStyle = "rgba(236,239,244," + (0.4 * glint) + ")";
        ctx.beginPath(); ctx.arc(cx, cy, R * 0.28, -0.6, 0.4); ctx.fill();
      }
    });
  }

  function visualFlipclock(stage, owner) {
    var shown = [0, 0, 0], flipping = [0, 0, 0], from = [0, 0, 0];
    function digits(n) {
      n = Math.max(0, Math.min(100, Math.round(n)));
      return [Math.floor(n / 100) % 10, Math.floor(n / 10) % 10, n % 10];
    }
    return canvasVisual(stage, owner, function (ctx, s) {
      var C = tkCols(owner.root);
      var t = s.endKind === "done" ? 1 : s.progress;
      var w = s.w, h = s.h;
      ctx.clearRect(0, 0, w, h);
      var target = digits(t * 100);
      if (s.phase === "loading" || s.phase === "thinking") {
        if (!s.reduced && s.running && !s.frozen && Math.floor(s.elapsed / 180) !== Math.floor((s.elapsed - s.dt * 1000) / 180)) {
          target = [0, Math.floor(Math.random() * 10), Math.floor(Math.random() * 10)];
        }
      }
      var i;
      for (i = 0; i < 3; i++) {
        if (target[i] !== shown[i] && flipping[i] <= 0) {
          from[i] = shown[i];
          shown[i] = target[i];
          flipping[i] = s.reduced ? 0 : 1;
        }
        if (flipping[i] > 0) flipping[i] = Math.max(0, flipping[i] - s.dt * 6);
      }
      var gap = w * 0.04, mw = (w * 0.84 - 2 * gap) / 3, mh = h * 0.7, mx = w * 0.08, my = h * 0.15;
      function module(x, y, mw, mh, cur, prev, flip) {
        var r = Math.max(1, w * 0.02);
        ctx.fillStyle = "#2E3440";
        ctx.strokeStyle = C.border;
        ctx.lineWidth = Math.max(0.8, w * 0.012);
        ctx.beginPath();
        ctx.rect(x, y, mw, mh);
        ctx.fill(); ctx.stroke();
        var font = "700 " + Math.max(10, mh * 0.55) + "px ui-monospace, Menlo, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        var cx = x + mw / 2;
        // Bottom half: new digit
        ctx.save();
        ctx.beginPath(); ctx.rect(x, y + mh / 2, mw, mh / 2); ctx.clip();
        ctx.fillStyle = C.text;
        ctx.font = font;
        ctx.fillText(String(cur), cx, y + mh / 2);
        ctx.restore();
        // Top half: old or new depending on flip
        var topDigit = flip > 0.5 ? prev : cur;
        ctx.save();
        ctx.beginPath(); ctx.rect(x, y, mw, mh / 2); ctx.clip();
        if (flip > 0.5) {
          ctx.translate(cx, y + mh / 2);
          ctx.scale(1, (flip - 0.5) * 2);
          ctx.translate(-cx, -(y + mh / 2));
        }
        ctx.fillStyle = C.text;
        ctx.font = font;
        ctx.fillText(String(topDigit === undefined ? cur : topDigit), cx, y + mh / 2);
        ctx.restore();
        // Hinge
        ctx.strokeStyle = "rgba(0,0,0,0.45)";
        ctx.lineWidth = Math.max(0.8, w * 0.01);
        ctx.beginPath();
        ctx.moveTo(x + 1, y + mh / 2);
        ctx.lineTo(x + mw - 1, y + mh / 2);
        ctx.stroke();
      }
      for (i = 0; i < 3; i++) {
        module(mx + i * (mw + gap), my, mw, mh, shown[i], from[i], flipping[i]);
      }
      if (s.w >= 64) {
        ctx.fillStyle = C.muted;
        ctx.font = "600 " + Math.max(7, w * 0.08) + "px ui-sans-serif, sans-serif";
        ctx.textAlign = "right";
        ctx.textBaseline = "bottom";
        ctx.fillText("%", w * 0.96, h * 0.14);
      }
      if (s.endKind === "done") {
        ctx.strokeStyle = "rgba(163,190,140," + (0.85 * Math.min(1, s.endT / 0.3)) + ")";
        ctx.lineWidth = Math.max(1.5, w * 0.025);
        ctx.strokeRect(w * 0.05, h * 0.08, w * 0.9, h * 0.84);
      }
    });
  }

  /* ----- Kaleidoscope: a six-fold pattern blooms with progress. ----- */
  function visualKaleido(stage, owner) {
    return canvasVisual(stage, owner, function (ctx, s) {
      var C = tkCols(owner.root);
      var t = s.endKind === "done" ? 1 : s.progress;
      var w = s.w, cx = s.cx, cy = s.cy, R = s.R * 1.02;
      ctx.clearRect(0, 0, s.w, s.h);
      var rot = s.reduced ? 0.2 : s.elapsed / 1400;
      if (s.endKind === "done") rot += Math.min(0.6, s.endT) * 0.4;
      var shards = 4 + Math.floor(t * 4);
      var cols = [C.accent, C.warn, C.danger, C.ok, C.text];
      ctx.save();
      ctx.translate(cx, cy);
      ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.clip();
      var k, i;
      for (k = 0; k < 6; k++) {
        ctx.save();
        ctx.rotate(k * Math.PI / 3 + rot);
        if (k % 2) ctx.scale(-1, 1);
        for (i = 0; i < shards; i++) {
          var a = (i / 8) * Math.PI / 3 + t * 0.4;
          var r0 = R * (0.1 + i * 0.12 * (0.4 + t));
          var r1 = r0 + R * 0.18;
          ctx.fillStyle = cols[i % cols.length];
          ctx.globalAlpha = 0.45 + 0.45 * t;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.arc(0, 0, r1, a, a + 0.28 + t * 0.12);
          ctx.closePath();
          ctx.fill();
          ctx.beginPath();
          ctx.arc(Math.cos(a + 0.2) * r0, Math.sin(a + 0.2) * r0, R * (0.06 + 0.04 * t), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      ctx.globalAlpha = 1;
      ctx.restore();
      ctx.strokeStyle = C.border;
      ctx.lineWidth = Math.max(1, w * 0.02);
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();
      if (s.endKind === "done") {
        var bloom = 0.3 + 0.7 * Math.min(1, s.endT / 0.35);
        ctx.strokeStyle = "rgba(236,239,244," + (0.6 * bloom) + ")";
        ctx.lineWidth = Math.max(2, w * 0.03);
        ctx.beginPath(); ctx.arc(cx, cy, R * (0.96 + 0.06 * Math.sin(s.endT * 8)), 0, Math.PI * 2); ctx.stroke();
      }
    });
  }

  /* ----- Origami crane: a square folds, step by step, into a crane that takes off. ----- */

  function visualOrigami(stage, owner) {
    // Discrete fold stages, then a multi-polygon crane that reads at 70px.
    var square = [[-0.36,-0.36],[0.36,-0.36],[0.36,0.36],[-0.36,0.36]];
    var kite   = [[0,-0.44],[0.40,0],[0,0.44],[-0.40,0]];
    var base   = [[0,-0.46],[0.18,-0.02],[0.40,0.22],[0,0.36],[-0.40,0.22],[-0.18,-0.02]];
    // Crane parts in unit space (beak left-up, tail right, wings up and down).
    var crane = {
      body: [[-0.06,0.05],[0.16,0.00],[0.26,0.15],[0.02,0.24]],
      wingU: [[0.00,0.02],[0.06,-0.48],[0.28,-0.02]],
      wingD: [[0.06,0.12],[0.22,0.14],[0.10,0.40]],
      tail:  [[0.18,0.10],[0.50,0.22],[0.22,0.20]],
      neck:  [[-0.06,0.05],[-0.24,-0.10],[-0.34,-0.20],[-0.14,0.10]],
      head:  [[-0.34,-0.20],[-0.40,-0.36],[-0.52,-0.22],[-0.36,-0.10]]
    };
    return canvasVisual(stage, owner, function (ctx, s) {
      var C = tkCols(owner.root);
      var t = s.endKind === "done" ? 1 : s.progress;
      var w = s.w, cx = s.cx, cy = s.cy, sc = s.R * 1.65;
      ctx.clearRect(0, 0, s.w, s.h);
      var flap = 0, lift = 0;
      if (s.endKind === "done") {
        flap = Math.sin(s.endT * 10) * 0.10 * Math.max(0, 1 - s.endT / 1.1);
        lift = Math.min(0.16, s.endT * 0.32);
      }
      ctx.save();
      ctx.translate(cx, cy - lift * sc);
      function scalePts(pts, dyMap) {
        var out = [], j, px, py;
        for (j = 0; j < pts.length; j++) {
          px = pts[j][0]; py = pts[j][1] + (dyMap && dyMap[j] ? dyMap[j] : 0);
          out.push([px * sc, py * sc]);
        }
        return out;
      }
      function paper(pts, fill, crease) {
        var path = scalePts(pts);
        ctx.fillStyle = "rgba(0,0,0,0.18)";
        fillPath(ctx, path.map(function (p) { return [p[0] + sc * 0.03, p[1] + sc * 0.05]; }), "rgba(0,0,0,0.18)");
        ctx.fillStyle = fill || "#ECEFF4";
        fillPath(ctx, path, fill || "#ECEFF4");
        ctx.strokeStyle = C.border;
        ctx.lineWidth = Math.max(0.8, w * 0.016);
        ctx.stroke();
        if (crease) {
          ctx.strokeStyle = "rgba(76,86,106,0.55)";
          ctx.lineWidth = Math.max(0.6, w * 0.01);
          ctx.beginPath();
          ctx.moveTo(path[crease[0]][0], path[crease[0]][1]);
          ctx.lineTo(path[crease[1]][0], path[crease[1]][1]);
          ctx.stroke();
        }
      }
      // Square → kite (0–22%), bird base (22–40%), crane assembles (40–85%).
      if (t < 0.22) {
        var lt = t / 0.22;
        lt = lt * lt * (3 - 2 * lt);
        paper(lerpPts(square, kite, lt), "#ECEFF4", [0, 2]);
      } else if (t < 0.40) {
        var lt = (t - 0.22) / 0.18;
        lt = lt * lt * (3 - 2 * lt);
        var mid = lerpPts(
          [[0,-0.44],[0.40,0],[0,0.44],[-0.40,0],[0,0],[0,0]],
          base, lt
        );
        paper(mid, "#ECEFF4", [0, 3]);
      } else {
        var fromT = Math.max(0, Math.min(1, (t - 0.40) / 0.45));
        fromT = fromT * fromT * (3 - 2 * fromT);
        function grow(dest, origin) {
          var k, pts = [];
          for (k = 0; k < dest.length; k++) {
            var o = origin[k % origin.length];
            pts.push([lerp(o[0], dest[k][0], fromT), lerp(o[1], dest[k][1], fromT)]);
          }
          return pts;
        }
        var diamond = [[0,-0.2],[0.2,0],[0,0.2],[-0.2,0]];
        var wingU = grow(crane.wingU, diamond);
        wingU[1][1] -= flap;
        paper(wingU, "#E5E9F0");
        paper(grow(crane.wingD, diamond), "#D8DEE9");
        paper(grow(crane.tail, diamond), "#ECEFF4");
        paper(grow(crane.body, diamond), "#ECEFF4");
        paper(grow(crane.neck, diamond), "#E5E9F0");
        paper(grow(crane.head, diamond), "#ECEFF4");
        // Beak tip accent once the head has mostly formed
        if (fromT > 0.7) {
          ctx.fillStyle = C.warn;
          var tip = scalePts(grow(crane.head, diamond))[2];
          ctx.beginPath();
          ctx.arc(tip[0], tip[1], Math.max(1, w * 0.018), 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    });
  }

  var VISUALS = {
    rubik: visualRubik,
    pangaea: visualPangaea,
    snowball: visualSnowball,
    mars: visualMars,
    pulsar: visualPulsar,
    blackhole: visualBlackhole,
    solar: visualSolar,
    dna: visualDna,
    reel: visualReel,
    tetris: visualTetris,
    hourglass: visualHourglass,
    typewriter: visualTypewriter,
    flipclock: visualFlipclock,
    vinyl: visualVinyl,
    scope: visualScope,
    pacman: visualPacman,
    coffee: visualCoffee,
    domino: visualDomino,
    kaleido: visualKaleido,
    origami: visualOrigami
  };

  /* ------------------------------------------------------------------ */
  /* Public API                                                          */
  /* ------------------------------------------------------------------ */
  function clampSize(size, fallback) {
    size = Number(size);
    if (!isFinite(size) || size <= 0) size = fallback || 70;
    if (size < 16) size = 16;
    if (size > 2048) size = 2048;
    return Math.round(size);
  }

  function applySize(root, size) {
    size = clampSize(size, 70);
    // Size the cube so its bounding sphere (side * sqrt(3)/2), orbit tilt,
    // mid-turn swing and a little perspective enlargement stay inside the stage.
    // Do not use a CSS scale() on the 3D orbit — preserve-3d + scale inflates
    // layer turns and getBoundingClientRect, which is what overflowed the stage.
    var side = size * 0.94 / (Math.sqrt(3) * 1.16);
    var cubie = side * 19 / 60;
    var gap = Math.max(0.5, side * 1.5 / 60);
    root.style.setProperty("--tk-size", size + "px");
    root.style.setProperty("--tk-cubie", cubie.toFixed(2) + "px");
    root.style.setProperty("--tk-gap", gap.toFixed(2) + "px");
    root.style.setProperty("--tk-fit", "1");
    return size;
  }

  function create(el, opts) {
    if (!el) throw new Error("Trackers.create: missing element");
    opts = opts || {};
    var reduced = opts.reducedMotion != null ? !!opts.reducedMotion : prefersReduced();
    var type = TYPE_IDS.indexOf(opts.type) >= 0 ? opts.type : DEFAULT_TYPE;
    var theme = resolveTheme(el, opts.theme || "auto");
    var expected = Math.max(40, Number(opts.expectedUnits || opts.expectedWords) || 200);
    var unitsLabel = opts.unitsLabel || "words";
    var showPicker = !!opts.picker;
    var size = clampSize(opts.size, 70);

    el.innerHTML = "";
    var root = document.createElement("div");
    root.className = "tk" + (reduced ? " is-reduced" : "");
    root.setAttribute("data-state", "idle");
    root.setAttribute("data-phase", "idle");
    root.setAttribute("data-progress", "0");
    root.setAttribute("data-type", type);
    root.setAttribute("data-palette", theme.palette);
    root.setAttribute("data-scheme", theme.scheme);
    size = applySize(root, size);
    root.innerHTML = [
      '<div class="tk-stage" aria-hidden="true"></div>',
      '<div class="tk-track">',
      '  <div class="tk-phase">',
      showPicker ? '<select class="tk-picker" aria-label="Tracker type"></select>' : '<span class="tk-phase-name">Ready</span>',
      showPicker ? '<span class="tk-phase-name">Ready</span>' : '',
      '    <span class="tk-elapsed">00:00.0</span>',
      '  </div>',
      '  <div class="tk-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">',
      '    <span class="tk-cell"><i></i></span>'.repeat(9),
      '  </div>',
      '  <div class="tk-meta"><span class="tk-counts">0 ' + unitsLabel + ' · 0 tok</span><span class="tk-rate">0 tok/s</span><span class="tk-pct">0%</span></div>',
      '</div>'
    ].join("");
    el.appendChild(root);

    var stage = root.querySelector(".tk-stage");
    var bar = root.querySelector(".tk-bar");
    var phaseEl = root.querySelector(".tk-phase-name");
    var elapsedEl = root.querySelector(".tk-elapsed");
    var countsEl = root.querySelector(".tk-counts");
    var rateEl = root.querySelector(".tk-rate");
    var pctEl = root.querySelector(".tk-pct");
    var cells = Array.from(root.querySelectorAll(".tk-cell > i"));
    var picker = root.querySelector(".tk-picker");
    if (picker) {
      TYPE_META.forEach(function (t) {
        var o = document.createElement("option");
        o.value = t.id; o.textContent = t.label;
        if (t.id === type) o.selected = true;
        picker.appendChild(o);
      });
    }

    var state = "idle", phase = "idle", visual = null;
    var words = 0, tokens = 0, progress = 0, writeT0 = 0, t0 = 0, tickTimer = 0;
    var owner = { root: root, reduced: reduced, size: size, state: "idle" };

    function setState(s) {
      state = s; owner.state = s;
      root.setAttribute("data-state", s);
      root.classList.toggle("is-frozen", s === "stopped" || s === "error" || s === "done");
      root.classList.toggle("is-done", s === "done");
    }
    function setPhaseLabel(p) {
      phase = p;
      root.setAttribute("data-phase", p);
      phaseEl.textContent = PHASES[p] || p;
      bar.setAttribute("aria-valuetext", (PHASES[p] || p) + (p === "writing" || p === "done" ? ", " + Math.round(progress) + " percent" : ""));
    }
    function setIndeterminate(on) { root.classList.toggle("is-indeterminate", !!on); }
    function paintBar(pct) {
      progress = clamp(pct, 0, 100);
      root.setAttribute("data-progress", String(Math.round(progress)));
      bar.setAttribute("aria-valuenow", String(Math.round(progress)));
      var total = progress / 100 * 9;
      cells.forEach(function (el, i) {
        el.style.width = (Math.max(0, Math.min(1, total - i)) * 100).toFixed(1) + "%";
      });
      pctEl.textContent = Math.round(progress) + "%";
    }
    function paintCounts() {
      var unitWord = words === 1 ? unitsLabel.replace(/s$/, "") : (unitsLabel || "words");
      if (unitsLabel === "words") unitWord = words === 1 ? "word" : "words";
      countsEl.textContent = words + " " + unitWord + " · " + tokens + " tok";
      var secs = writeT0 ? Math.max(0.2, (Date.now() - writeT0) / 1000) : 0;
      var rate = writeT0 && tokens ? (tokens / secs) : 0;
      rateEl.textContent = rate ? (rate.toFixed(rate >= 10 ? 0 : 1) + " tok/s") : "0 tok/s";
      return rate;
    }
    function tickClock() { elapsedEl.textContent = fmtTime(Date.now() - t0); }
    function startClock() {
      stopClock(); t0 = Date.now(); tickClock(); tickTimer = setInterval(tickClock, 200);
    }
    function stopClock() { if (tickTimer) { clearInterval(tickTimer); tickTimer = null; } }

    function mountVisual(id) {
      if (visual && visual.destroy) visual.destroy();
      stage.innerHTML = "";
      type = TYPE_IDS.indexOf(id) >= 0 ? id : DEFAULT_TYPE;
      root.setAttribute("data-type", type);
      owner.size = size;
      owner.reduced = reduced;
      var factory = VISUALS[type] || VISUALS[DEFAULT_TYPE];
      visual = factory(stage, owner);
      if (picker) picker.value = type;
    }

    function rateNow() {
      var secs = writeT0 ? Math.max(0.2, (Date.now() - writeT0) / 1000) : 0;
      return writeT0 && tokens ? (tokens / secs) : 0;
    }

    var api = {
      el: root,
      start: function (options) {
        options = options || {};
        expected = Math.max(40, Number(options.expectedUnits || options.expectedWords) || expected);
        words = 0; tokens = 0; writeT0 = 0;
        setState("running");
        setPhaseLabel("loading");
        setIndeterminate(true);
        paintBar(0); paintCounts();
        startClock();
        if (visual && visual.start) visual.start();
        return api;
      },
      phase: function (p) {
        if (state !== "running") return api;
        if (p === "thinking" && phase === "loading") {
          setPhaseLabel("thinking");
          if (visual && visual.setPhase) visual.setPhase("thinking");
        } else if (p === "writing") {
          if (!writeT0) writeT0 = Date.now();
          setPhaseLabel("writing");
          setIndeterminate(false);
          if (visual && visual.setPhase) visual.setPhase("writing");
        } else if (PHASES[p]) {
          setPhaseLabel(p);
          if (visual && visual.setPhase) visual.setPhase(p);
        }
        return api;
      },
      update: function (info) {
        if (state !== "running") return api;
        info = info || {};
        if (phase === "loading" || phase === "thinking" || phase === "idle") api.phase("writing");
        if (info.text != null && info.units == null) info.units = wordCount(info.text);
        if (info.units != null) words = info.units;
        if (info.tokens != null) tokens = info.tokens;
        else tokens = Math.max(words, Math.round(String(info.text || "").length / 4) || words);
        var rate = paintCounts();
        if (info.rate != null) {
          rate = info.rate;
          rateEl.textContent = rate ? (rate.toFixed(rate >= 10 ? 0 : 1) + " tok/s") : "0 tok/s";
        }
        var pct = Math.min(95, (words / expected) * 95);
        paintBar(pct);
        if (visual && visual.update) visual.update({ units: words, tokens: tokens, rate: rate, progress: pct, text: info.text });
        return api;
      },
      done: function () {
        if (state === "stopped" || state === "error") return Promise.resolve(api);
        setIndeterminate(false);
        setPhaseLabel("done");
        setState("done");
        paintBar(100);
        stopClock(); tickClock();
        var fin = (visual && visual.done) ? visual.done() : Promise.resolve();
        return Promise.resolve(fin).then(function () { return api; });
      },
      stop: function (kind) {
        if (kind === "error") return api.error();
        if (visual && visual.stop) visual.stop();
        setIndeterminate(false);
        setPhaseLabel("stopped");
        setState("stopped");
        stopClock(); tickClock();
        return api;
      },
      error: function (msg) {
        if (visual && visual.error) visual.error(msg);
        setIndeterminate(false);
        setPhaseLabel("error");
        setState("error");
        stopClock(); tickClock();
        return api;
      },
      setType: function (id) {
        var was = state;
        mountVisual(id);
        if (was === "running") {
          setState("running");
          if (visual && visual.start) visual.start();
          if (phase && visual && visual.setPhase) visual.setPhase(phase);
          if (visual && visual.update) visual.update({ units: words, tokens: tokens, rate: rateNow(), progress: progress });
        } else if (was === "done" && visual && visual.done) {
          visual.done();
          setState("done"); paintBar(100);
        }
        if (typeof opts.onTypeChange === "function") opts.onTypeChange(type);
        return api;
      },
      setTheme: function (t) {
        theme = resolveTheme(el, t || "auto");
        root.setAttribute("data-palette", theme.palette);
        root.setAttribute("data-scheme", theme.scheme);
        return api;
      },
      setSize: function (s) {
        size = applySize(root, s);
        owner.size = size;
        if (visual && visual.resize) visual.resize(size);
        return api;
      },
      destroy: function () {
        stopClock();
        if (visual && visual.destroy) visual.destroy();
        if (el.contains(root)) el.removeChild(root);
      },
      // aliases for the earlier RubikProgress API
      setPhase: function (p) { return api.phase(p); },
      setStreamed: function (text) { return api.update({ text: text }); },
      complete: function () { return api.done(); }
    };

    if (picker) {
      picker.addEventListener("change", function () { api.setType(picker.value); });
    }

    mountVisual(type);
    return api;
  }

  var Trackers = {
    version: VERSION,
    defaultType: DEFAULT_TYPE,
    types: TYPE_META,
    typeIds: TYPE_IDS,
    create: create
  };

  if (typeof module === "object" && module.exports) module.exports = Trackers;
  global.Trackers = Trackers;
})(typeof globalThis !== "undefined" ? globalThis : this);
