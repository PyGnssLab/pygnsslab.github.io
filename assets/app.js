(function () {
  "use strict";
  var data = window.PYGNSSLAB;
  if (!data) return;
  var NS = "http://www.w3.org/2000/svg";
  var words = document.documentElement.lang === "tr" ? {
    minutes: " dk", converging: "çözüm henüz yakınsıyor", justResolved: "tam sayı ambiguity'ler az önce çözüldü", resolved: "ambiguity'ler çözüldü",
    reading: function (t, seen, error, state) { return "Başlangıçtan " + t + " dk sonra, " + seen + " uyduyla: referanstan " + error + " uzakta, " + state + "."; },
    spoken: function (t, error) { return t + " dakika, referanstan " + error + " uzakta"; },
    play: "Oynat", pause: "Durdur", first: "Ocak 2023", last: "Kasım 2026", quake: "deprem", quakeLong: "17 Aralık 2024, büyüklük 7.3", copy: "Kopyala", copied: "Kopyalandı"
  } : {
    minutes: " min", converging: "still converging", justResolved: "integer ambiguities just resolved", resolved: "ambiguities resolved",
    reading: function (t, seen, error, state) { return "After " + t + " min with " + seen + " satellites: " + error + " from the reference, " + state + "."; },
    spoken: function (t, error) { return t + " minutes, " + error + " from the reference"; },
    play: "Play", pause: "Pause", first: "January 2023", last: "November 2026", quake: "earthquake", quakeLong: "17 December 2024, magnitude 7.3", copy: "Copy", copied: "Copied"
  };

  function node(parent, name, attributes, text) {
    var e = document.createElementNS(NS, name);
    for (var k in attributes) e.setAttribute(k, attributes[k]);
    if (text !== undefined) e.textContent = text;
    parent.appendChild(e);
    return e;
  }
  function canvas(box, height) {
    box.textContent = "";
    var width = Math.max(box.clientWidth, 200);
    return { svg: node(box, "svg", { viewBox: "0 0 " + width + " " + height, width: width, height: height, "aria-hidden": "true" }), width: width, height: height };
  }
  function onResize(box, draw) {
    var last = 0;
    new ResizeObserver(function () {
      if (box.clientWidth !== last) { last = box.clientWidth; draw(); }
    }).observe(box);
  }
  function path(points) {
    return points.map(function (p, i) { return (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1); }).join("");
  }

  /* ---- sky and error curve ---------------------------------------------- */
  var sky = data.sky, minutes = sky.minutes;
  var dial = document.getElementById("dial"), curve = document.getElementById("curve");
  var slider = document.getElementById("time"), reading = document.getElementById("reading"), play = document.getElementById("play");
  var C = 240, R = 212, moving, marker;

  function place(azimuth, elevation) {
    var r = R * (90 - elevation) / 90, a = azimuth * Math.PI / 180;
    return [C + r * Math.sin(a), C - r * Math.cos(a)];
  }
  (function face() {
    node(dial, "circle", { cx: C, cy: C, r: R, "class": "dial-face" });
    [0, 30, 60].forEach(function (e) { node(dial, "circle", { cx: C, cy: C, r: R * (90 - e) / 90, "class": "ring" }); });
    [["N", 0], ["E", 90], ["S", 180], ["W", 270]].forEach(function (d) {
      var p = place(d[1], -6.5);
      node(dial, "text", { x: p[0], y: p[1], "class": "dial-text" }, d[0]);
    });
    moving = node(dial, "g", {});
  })();

  function drawSky(t) {                       // one position every two minutes
    var k = Math.min(t / 2, minutes / 2), i = Math.floor(k), f = k - i, seen = 0;
    moving.textContent = "";
    var marks = [];
    Object.keys(sky.sats).forEach(function (name) {
      var s = sky.sats[name], a = s[i], b = s[Math.min(i + 1, s.length - 1)], trail = [];
      if (!a) return;
      seen += 1;
      for (var j = i; j >= 0 && s[j]; j--) trail.unshift(place(s[j][0], s[j][1]));
      var p = trail[trail.length - 1];
      if (b && f > 0) {
        var q = place(b[0], b[1]);
        p = [p[0] + f * (q[0] - p[0]), p[1] + f * (q[1] - p[1])];
        trail.push(p);
      }
      node(moving, "path", { d: path(trail), "class": "trail " + name[0] });
      marks.push([name, p]);
    });
    var taken = marks.map(function (m) { return [m[1][0] - 8, m[1][1] - 8, m[1][0] + 8, m[1][1] + 8]; });
    marks.forEach(function (m) { node(moving, "circle", { cx: m[1][0], cy: m[1][1], r: 7, "class": "sat " + m[0][0] }); });
    marks.forEach(function (m) {                // name beside, above or below the mark, where there is room
      var x = m[1][0], y = m[1][1];
      [[x + 11, y - 7], [x - 41, y - 7], [x - 15, y - 25], [x - 15, y + 10]].some(function (p) {
        var b = [p[0], p[1], p[0] + 30, p[1] + 14];
        if (taken.some(function (o) { return b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]; })) return false;
        taken.push(b);
        node(moving, "text", { x: p[0], y: p[1] + 12, "class": "sat-name" }, m[0]);
        return true;
      });
    });
    return seen;
  }

  var plot = {};
  function drawCurve() {
    var c = canvas(curve, 170), left = 44, right = 8, top = 8, bottom = 24;
    plot.x = function (t) { return left + (c.width - left - right) * t / minutes; };
    plot.y = function (e) { return top + (c.height - top - bottom) * (3 - Math.log10(Math.min(Math.max(e, 1), 1000))) / 3; };
    [[1000, "1 m"], [100, "10 cm"], [10, "1 cm"], [1, "1 mm"]].forEach(function (g) {
      node(c.svg, "line", { x1: left, x2: c.width - right, y1: plot.y(g[0]), y2: plot.y(g[0]), "class": "grid" });
      node(c.svg, "text", { x: left - 8, y: plot.y(g[0]) + 4, "text-anchor": "end", "class": "axis" }, g[1]);
    });
    [0, 30, 60, 90, 120].forEach(function (t) {
      node(c.svg, "text", { x: plot.x(t), y: c.height - 4, "text-anchor": t === 0 ? "start" : t === minutes ? "end" : "middle", "class": "axis" }, t + (t === 120 ? words.minutes : ""));
    });
    var line = sky.error.map(function (e, i) { return [plot.x(i / 2), plot.y(e)]; });
    node(c.svg, "path", { d: path(line), "class": "error" });
    plot.done = node(c.svg, "path", { "class": "error done" });
    plot.now = node(c.svg, "line", { y1: top, y2: c.height - bottom, "class": "now" });
    marker = node(c.svg, "circle", { r: 7, "class": "dot" });
    plot.line = line;
    slider.style.left = (left - 8) + "px";
    slider.style.width = (c.width - left - right + 16) + "px";
    show(Number(slider.value));
  }
  function length(mm) {
    return mm >= 100 ? Math.round(mm / 10) + " cm" : mm >= 10 ? (mm / 10).toFixed(1) + " cm" : mm.toFixed(0) + " mm";
  }
  function show(t) {
    var i = Math.min(Math.round(t * 2), sky.error.length - 1), e = sky.error[i], seen = drawSky(t);
    plot.done.setAttribute("d", path(plot.line.slice(0, i + 1)));
    plot.now.setAttribute("x1", plot.x(t)); plot.now.setAttribute("x2", plot.x(t));
    marker.setAttribute("cx", plot.x(t)); marker.setAttribute("cy", plot.y(e));
    var state = t < sky.fixedAt ? words.converging : t < sky.fixedAt + 6 ? words.justResolved : words.resolved;
    reading.textContent = words.reading(Math.floor(t), seen, length(e), state);
    slider.setAttribute("aria-valuetext", words.spoken(Math.floor(t), length(e)));
  }

  var running = 0, started, from;
  function stop() { cancelAnimationFrame(running); running = 0; play.textContent = words.play; }
  function step(now) {
    if (!started) started = now;
    var t = Math.min(from + (now - started) / 1000 * 11, minutes);
    slider.value = t;
    show(t);
    if (t < minutes) running = requestAnimationFrame(step); else stop();
  }
  function start() {
    from = Number(slider.value) >= minutes ? 0 : Number(slider.value);
    started = 0;
    play.textContent = words.pause;
    running = requestAnimationFrame(step);
  }
  slider.disabled = false;
  play.hidden = false;
  slider.addEventListener("input", function () { stop(); show(Number(slider.value)); });
  play.addEventListener("click", function () { if (running) stop(); else start(); });
  onResize(curve, drawCurve);
  drawCurve();
  if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches && !document.hidden) { slider.value = 0; show(0); setTimeout(start, 700); }

  /* ---- Port Vila --------------------------------------------------------- */
  var track = document.getElementById("track");
  function drawTrack() {
    var east = data.track.map(function (p) { return p[1]; }), north = data.track.map(function (p) { return p[2]; });
    var small = track.clientWidth < 620, side = 8, k = (track.clientWidth - 2 * side) / (Math.max.apply(0, east) - Math.min.apply(0, east));
    var high = (Math.max.apply(0, north) - Math.min.apply(0, north)) * k, top = small ? 46 : 40, c = canvas(track, high + top + (small ? 62 : 46));
    var x = function (e) { return side + (e - Math.min.apply(0, east)) * k; }, y = function (n) { return top + (Math.max.apply(0, north) - n) * k; };
    var points = data.track.map(function (p) { return [x(p[1]), y(p[2]), p[0]]; }), j = points.findIndex(function (p) { return p[2] > "2024-12-17"; });
    node(c.svg, "line", { x1: points[j - 1][0], y1: points[j - 1][1], x2: points[j][0], y2: points[j][1], "class": "jump" });
    points.forEach(function (p) { node(c.svg, "circle", { cx: p[0], cy: p[1], r: small ? 2.6 : 5, "class": "month" }); });
    var a = points[0], z = points[points.length - 1];
    node(c.svg, "text", { x: a[0] + side, y: a[1] + (small ? 18 : 26), "text-anchor": "end", "class": "axis" }, words.first);
    node(c.svg, "text", { x: z[0], y: z[1] - (small ? 12 : 16), "class": "axis" }, words.last);
    node(c.svg, "text", { x: points[j - 1][0], y: points[j - 1][1] - 16, "text-anchor": "middle", "class": "note" }, small ? words.quake : words.quakeLong);
    var s = 50 * k, b = c.height - 8;
    node(c.svg, "line", { x1: c.width - side - s, x2: c.width - side, y1: b, y2: b, "class": "scale" });
    node(c.svg, "text", { x: c.width - side - s / 2, y: b - 8, "text-anchor": "middle", "class": "axis" }, "50 mm");
  }
  onResize(track, drawTrack);
  drawTrack();

  /* ---- ionosphere --------------------------------------------------------- */
  var box = document.getElementById("roti");
  function drawRoti() {
    var c = canvas(box, box.clientWidth > 480 ? 440 : 280), left = 32, top = 10, bottom = 26, n = data.roti.length, w = (c.width - left) / n, most = 1.5;
    var y = function (v) { return top + (c.height - top - bottom) * (1 - v / most); };
    [0, 0.5, 1, 1.5].forEach(function (v) {
      node(c.svg, "line", { x1: left, x2: c.width, y1: y(v), y2: y(v), "class": "grid" });
      node(c.svg, "text", { x: left - 7, y: y(v) + 4, "text-anchor": "end", "class": "axis" }, v.toFixed(1));
    });
    data.roti.forEach(function (v, i) {
      if (v !== null) node(c.svg, "rect", { x: (left + i * w).toFixed(2), width: Math.max(w * 0.82, 0.8).toFixed(2), y: y(v).toFixed(1), height: (y(0) - y(v)).toFixed(1), "class": v > 0.3 ? "bar high" : "bar" });
    });
    [0, 6, 12, 18, 24].forEach(function (h) {
      node(c.svg, "text", { x: left + (c.width - left) * h / 24, y: c.height - 6, "text-anchor": h === 0 ? "start" : h === 24 ? "end" : "middle", "class": "axis" }, h + " h");
    });
  }
  onResize(box, drawRoti);
  drawRoti();

  /* ---- film: one large button instead of the small controls until it runs ----- */
  var movie = document.getElementById("movie"), roll = document.getElementById("roll");
  if (movie && roll) {
    movie.controls = false;
    roll.hidden = false;
    var start = function () {
      if (roll.hidden) return;
      roll.hidden = true;
      movie.controls = true;
      movie.focus();
      movie.play().catch(function () { /* the controls are there now */ });
    };
    roll.addEventListener("click", start);
    movie.addEventListener("click", start);
  }

  /* ---- copy ---------------------------------------------------------------- */
  document.querySelectorAll("[data-copy]").forEach(function (b) {
    b.addEventListener("click", function () {
      navigator.clipboard.writeText(document.getElementById(b.dataset.copy).textContent).then(function () {
        b.textContent = words.copied;
        setTimeout(function () { b.textContent = words.copy; }, 1800);
      });
    });
  });
})();
