/* Контурні малюнки для розмальовок.
 * Усі малюнки — оригінальні, намальовані кодом (SVG) за мотивами книги.
 * Формат сторінки: 800 x 1000. Замкнені фігури мають білу заливку, щоб
 * перекривати те, що позаду, — так розфарбовування заливкою працює коректно.
 * Текстури (луска, цегла, тріщини, хвилі) обрізаються clipPath'ами по фігурах.
 */
(function () {
  'use strict';
  const f = (n) => Math.round(n * 10) / 10;
  const fp = (p) => f(p[0]) + ',' + f(p[1]);
  const rad = (d) => (d * Math.PI) / 180;
  const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

  // детермінований генератор випадкових чисел — малюнки однакові щоразу
  let seedState = 1;
  function seed(s) { seedState = s; }
  function rand() {
    seedState |= 0; seedState = (seedState + 0x6d2b79f5) | 0;
    let t = Math.imul(seedState ^ (seedState >>> 15), 1 | seedState);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const rr = (a, b) => a + (b - a) * rand();

  /* ---------- сторінка ---------- */
  function Page(s) { this.defs = ''; this.n = 0; seed(s); }
  Page.prototype.clip = function (d, inner, evenodd) {
    const id = 'c' + ++this.n;
    this.defs += `<clipPath id="${id}"><path d="${d}"${evenodd ? ' clip-rule="evenodd"' : ''}/></clipPath>`;
    return `<g clip-path="url(#${id})">${inner}</g>`;
  };
  // bg — колір фону для зразка режиму «За номерами»
  Page.prototype.svg = function (inner, bg = '#ffffff') {
    return (
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 1000" width="800" height="1000">' +
      `<defs>${this.defs}</defs>` +
      '<rect width="800" height="1000" fill="#fff"/>' +
      '<g fill="#fff" stroke="#111" stroke-width="4" stroke-linejoin="round" stroke-linecap="round">' +
      `<rect x="20" y="20" width="760" height="960" data-c="${bg}"/>` + inner + '</g></svg>'
    );
  };

  const line = (d) => `<path d="${d}" fill="none"/>`;
  // Колір для зразка «За номерами». У контурі (svg) ігнорується — фігури лишаються
  // білими; у зразку (ref) data-c стає fill і успадковується вкладеними фігурами.
  const G = (c, s) => `<g data-c="${c}">${s}</g>`;
  // Лише для зразка (наприклад, різнокольорові шибки вітража)
  const refOnly = (s) => `<!--R-->${s}<!--/R-->`;
  const shape = (d) => `<path d="${d}"/>`;
  const thin = (s, wdt = 2.5) => `<g stroke-width="${wdt}">${s}</g>`;
  const circleD = (cx, cy, r) => `M${f(cx - r)},${f(cy)} a${f(r)},${f(r)} 0 1,0 ${f(2 * r)},0 a${f(r)},${f(r)} 0 1,0 ${f(-2 * r)},0 Z`;
  const circle = (cx, cy, r, extra = '') => `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r)}" ${extra}/>`;
  const pt = (cx, cy, r, deg) => [cx + r * Math.cos(rad(deg)), cy + r * Math.sin(rad(deg))];

  /* ---------- криві ---------- */
  // Catmull-Rom → кубічні Безьє через усі точки
  function smooth(pts, closed = true, k = 1) {
    const n = pts.length;
    const get = (i) => (closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
    let d = 'M' + fp(pts[0]);
    const segs = closed ? n : n - 1;
    for (let i = 0; i < segs; i++) {
      const p0 = get(i - 1), p1 = get(i), p2 = get(i + 1), p3 = get(i + 2);
      const c1 = [p1[0] + ((p2[0] - p0[0]) / 6) * k, p1[1] + ((p2[1] - p0[1]) / 6) * k];
      const c2 = [p2[0] - ((p3[0] - p1[0]) / 6) * k, p2[1] - ((p3[1] - p1[1]) / 6) * k];
      d += ` C${fp(c1)} ${fp(c2)} ${fp(p2)}`;
    }
    return d + (closed ? ' Z' : '');
  }
  const poly = (pts, closed = true) => 'M' + pts.map(fp).join(' L') + (closed ? ' Z' : '');

  function noisyCircle(cx, cy, r, amp = 0.12, n = 10) {
    const pts = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, rr2 = r * (1 + rr(-amp, amp));
      pts.push([cx + rr2 * Math.cos(a), cy + rr2 * Math.sin(a)]);
    }
    return smooth(pts);
  }

  // Стрічка вздовж осьової лінії (хвіст, шия) — замкнений контур
  function ribbon(center, widths) {
    const L = [], R = [];
    for (let i = 0; i < center.length; i++) {
      const a = center[Math.max(0, i - 1)], b = center[Math.min(center.length - 1, i + 1)];
      let dx = b[0] - a[0], dy = b[1] - a[1];
      const len = Math.hypot(dx, dy) || 1; dx /= len; dy /= len;
      const w = widths[i];
      L.push([center[i][0] - dy * w, center[i][1] + dx * w]);
      R.push([center[i][0] + dy * w, center[i][1] - dx * w]);
    }
    return smooth(L.concat(R.reverse()));
  }

  function spiralD(cx, cy, r, turns = 1.6, start = 0, dir = 1) {
    const pts = [];
    const N = Math.ceil(turns * 14);
    for (let i = 0; i <= N; i++) {
      const t = i / N, a = rad(start) + dir * t * turns * Math.PI * 2, rr2 = r * (1 - t * 0.82);
      pts.push([cx + rr2 * Math.cos(a), cy + rr2 * Math.sin(a)]);
    }
    return smooth(pts, false);
  }

  /* ---------- текстури (лише лінії; обрізаються clipPath'ом) ---------- */
  function scalesD(x0, y0, x1, y1, r) {
    let d = '';
    const rowH = r * 0.8;
    for (let y = y0, row = 0; y <= y1 + r; y += rowH, row++) {
      for (let x = x0 - 2 * r + (row % 2 ? r : 0); x <= x1 + 2 * r; x += 2 * r) {
        d += `M${f(x - r)},${f(y)} A${f(r)},${f(r)} 0 0 0 ${f(x + r)},${f(y)} `;
      }
    }
    return d;
  }
  function bricksD(x0, y0, x1, y1, bw, bh) {
    let d = '';
    for (let y = y0, row = 0; y <= y1; y += bh, row++) {
      d += `M${f(x0)},${f(y)} L${f(x1)},${f(y)} `;
      for (let x = x0 + (row % 2 ? bw / 2 : 0); x <= x1; x += bw) d += `M${f(x)},${f(y)} L${f(x)},${f(y + bh)} `;
    }
    return d;
  }
  function wavesD(x0, y0, x1, y1, step, amp, wl) {
    let d = '';
    for (let y = y0, row = 0; y <= y1 + amp; y += step, row++) {
      const sh = row % 2 ? wl / 2 : 0;
      d += `M${f(x0 - wl + sh)},${f(y)} `;
      for (let x = x0 - wl + sh, k = 0; x <= x1 + wl; x += wl / 2, k++) d += `Q${f(x + wl / 4)},${f(y + (k % 2 ? amp : -amp))} ${f(x + wl / 2)},${f(y)} `;
    }
    return d;
  }
  // нерегулярна сітка — камінь, бруківка, вітражні шибки
  function crackD(x0, y0, x1, y1, cell, jit = 0.35, skip = 0.25) {
    const nx = Math.ceil((x1 - x0) / cell) + 2, ny = Math.ceil((y1 - y0) / cell) + 2;
    const P = [];
    for (let j = 0; j < ny; j++) {
      P.push([]);
      for (let i = 0; i < nx; i++) P[j].push([x0 - cell / 2 + i * cell + rr(-jit, jit) * cell, y0 - cell / 2 + j * cell + rr(-jit, jit) * cell]);
    }
    let d = '';
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      if (i < nx - 1 && rand() > skip * 0.5) d += `M${fp(P[j][i])} L${fp(P[j][i + 1])} `;
      if (j < ny - 1 && rand() > skip) d += `M${fp(P[j][i])} L${fp(P[j + 1][i])} `;
    }
    return d;
  }
  function strataD(x0, y0, x1, y1, step, wob = 8) {
    let d = '';
    for (let y = y0; y <= y1; y += step * rr(0.7, 1.3)) {
      const pts = [];
      for (let x = x0; x <= x1 + 40; x += 40) pts.push([x, y + rr(-wob, wob)]);
      d += smooth(pts, false) + ' ';
    }
    return d;
  }

  /* ---------- елементи ---------- */
  function star4(x, y, r) {
    return G('#f2d16b', shape(`M${x},${y - r} Q${x},${y} ${x + r},${y} Q${x},${y} ${x},${y + r} Q${x},${y} ${x - r},${y} Q${x},${y} ${x},${y - r} Z`));
  }
  function stars(list) {
    return G('#f2d16b', list.map(([x, y, r]) => (r > 6 ? star4(x, y, r) : circle(x, y, r))).join(''));
  }

  // кучеряві хмари з завитками
  function cloud(x, y, w, h = w * 0.38, bumps = 4, c = '#e6edf6') {
    const P = [];
    for (let i = 0; i <= bumps; i++) {
      const t = i / bumps;
      P.push([x + w * t, y - Math.sin(Math.PI * t) * h * 0.55 - (i === 0 || i === bumps ? 0 : h * 0.12)]);
    }
    let d = `M${fp(P[0])} `;
    const curls = [];
    for (let i = 0; i < bumps; i++) {
      const a = P[i], b = P[i + 1];
      const r = Math.hypot(b[0] - a[0], b[1] - a[1]) * rr(0.52, 0.62);
      d += `A${f(r)},${f(r)} 0 0 1 ${fp(b)} `;
      const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
      if (i % 2 === 0 || bumps < 4) curls.push(spiralD(mx, my - r * 0.25, r * 0.55, 1.3, 200, 1));
    }
    d += 'Z';
    return G(c, shape(d)) + thin(curls.map(line).join('') + line(`M${f(x + w * 0.18)},${f(y - h * 0.08)} Q${f(x + w * 0.5)},${f(y - h * 0.22)} ${f(x + w * 0.8)},${f(y - h * 0.08)}`));
  }

  function snowcap(px, py, s = 1) {
    const k = (v) => f(v * s);
    return G('#ffffff', shape(`M${f(px - k(30))},${f(py + k(34))} L${px},${py} L${f(px + k(30))},${f(py + k(34))} L${f(px + k(18))},${f(py + k(26))} L${f(px + k(8))},${f(py + k(38))} L${f(px - k(4))},${f(py + k(27))} L${f(px - k(16))},${f(py + k(40))} Z`));
  }

  function mountains(P, peaks, base, opts = {}) {
    const pts = [[20, base]];
    peaks.forEach((p) => pts.push(p));
    pts.push([780, base]);
    const d = poly(pts.concat([[780, 980], [20, 980]]));
    let s = shape(d);
    // лінії схилів від вершин — тіні та гребені
    let slopes = '', crest = '';
    const all = [[20, base]].concat(peaks, [[780, base]]);
    peaks.forEach((p, i) => {
      const L = all[i], R = all[i + 2];
      for (let k = 1; k <= 3; k++) {
        const t = k / 4;
        [L, R].forEach((q, side) => {
          const start = lerp(p, q, t * 0.5);
          const len = (q[1] - p[1]) * rr(0.5, 0.9) + 20;
          const dir = side ? 1 : -1;
          slopes += smooth([start, [start[0] + dir * len * 0.18 + rr(-4, 4), start[1] + len * 0.45], [start[0] + dir * len * 0.3, start[1] + len]], false) + ' ';
        });
      }
      const pts2 = [p];
      let x = p[0], y = p[1];
      for (let k = 0; k < 4; k++) { x += rr(-12, 12); y += rr(28, 46); pts2.push([x, y]); }
      crest += smooth(pts2, false) + ' ';
    });
    s += P.clip(d, thin(line(slopes)) + line(crest));
    if (opts.snow) peaks.forEach((p, i) => { if (opts.snow.includes(i)) s += snowcap(p[0], p[1], opts.snowScale || 1); });
    return G(opts.color || '#7d8aa3', s);
  }

  function pine(x, y, h, w) {
    let s = G('#6b4a2b', shape(`M${f(x - w * 0.07)},${y} L${f(x - w * 0.07)},${f(y - h * 0.18)} L${f(x + w * 0.07)},${f(y - h * 0.18)} L${f(x + w * 0.07)},${y} Z`));
    const tiers = 4;
    for (let i = 0; i < tiers; i++) {
      const top = y - h + i * h * 0.19, bot = top + h * 0.4, ww = w * (0.32 + i * 0.2);
      const pts = [[x, top]];
      const steps = 3;
      for (let k = 1; k <= steps; k++) {
        const t = k / steps;
        pts.push([x + ww * t, top + (bot - top) * t]);
        if (k < steps) pts.push([x + ww * t * 0.72, top + (bot - top) * t + 4]);
      }
      pts.push([x + ww * 0.45, bot - 6], [x, bot - 2], [x - ww * 0.45, bot - 6]);
      for (let k = steps; k >= 1; k--) {
        const t = k / steps;
        if (k < steps) pts.push([x - ww * t * 0.72, top + (bot - top) * t + 4]);
        pts.push([x - ww * t, top + (bot - top) * t]);
      }
      s += G(i % 2 ? '#3f8048' : '#2f6b3a', shape(poly(pts)));
    }
    return s;
  }

  function grass(x, y, s = 1) {
    let o = '';
    [[-14, -38, -22], [-4, -52, -6], [6, -46, 12], [14, -32, 24]].forEach(([bx, hy, tx]) => {
      o += G('#5f9e45', shape(`M${f(x + (bx - 4) * s)},${y} Q${f(x + bx * s)},${f(y + hy * 0.5 * s)} ${f(x + tx * s)},${f(y + hy * s)} Q${f(x + (bx + 2) * s)},${f(y + hy * 0.45 * s)} ${f(x + (bx + 5) * s)},${y} Z`));
    });
    return o;
  }

  // листок / перо з прожилками; кут 0 — вгору, за годинниковою стрілкою
  function leafPath(len, w) {
    return `M0,0 C${f(w)},${f(-len * 0.3)} ${f(w)},${f(-len * 0.7)} 0,${f(-len)} C${f(-w)},${f(-len * 0.7)} ${f(-w)},${f(-len * 0.3)} 0,0 Z`;
  }
  function leaf(P, x, y, ang, len, w, veins = 3, c = '#5b9a4b') {
    const d = leafPath(len, w);
    let v = `M0,0 L0,${f(-len)} `;
    for (let k = 1; k <= veins; k++) {
      const t = k / (veins + 1);
      v += `M0,${f(-len * t)} L${f(w * 1.4)},${f(-len * (t + 0.2))} M0,${f(-len * t)} L${f(-w * 1.4)},${f(-len * (t + 0.2))} `;
    }
    return `<g data-c="${c}" transform="translate(${f(x)},${f(y)}) rotate(${f(ang)})">${shape(d)}${P.clip(d, thin(line(v)))}${line(d)}</g>`;
  }
  function feather(P, x, y, ang, len, w, barbs = 4, c = '#e8b923') {
    const d = leafPath(len, w);
    let v = `M0,${f(len * 0.05)} L0,${f(-len)} `;
    for (let k = 1; k <= barbs; k++) {
      const t = k / (barbs + 1);
      v += `M0,${f(-len * t)} Q${f(w * 0.6)},${f(-len * (t + 0.03))} ${f(w * 1.3)},${f(-len * (t + 0.14))} `;
      v += `M0,${f(-len * t)} Q${f(-w * 0.6)},${f(-len * (t + 0.03))} ${f(-w * 1.3)},${f(-len * (t + 0.14))} `;
    }
    return `<g data-c="${c}" transform="translate(${f(x)},${f(y)}) rotate(${f(ang)})">${shape(d)}${P.clip(d, thin(line(v)))}${line(d)}</g>`;
  }

  function flower(x, y, r, n = 6, c = '#e58fb0') {
    let s = '', veins = '';
    for (let i = 0; i < n; i++) {
      const a = (i * 360) / n;
      s += `<path d="M0,0 C${f(r * 0.55)},${f(-r * 0.45)} ${f(r * 0.5)},${f(-r * 1.4)} 0,${f(-r * 1.7)} C${f(-r * 0.5)},${f(-r * 1.4)} ${f(-r * 0.55)},${f(-r * 0.45)} 0,0 Z" transform="translate(${x},${y}) rotate(${f(a)})"/>`;
      veins += `<path d="M0,${f(-r * 0.5)} L0,${f(-r * 1.35)}" fill="none" transform="translate(${x},${y}) rotate(${f(a)})"/>`;
    }
    return G(c, s) + thin(veins) + G('#f2c14e', circle(x, y, r * 0.42) + thin(circle(x, y, r * 0.2)));
  }

  function bush(P, cx, cy, r) {
    const d = noisyCircle(cx, cy, r, 0.14, 11);
    let arcs = '';
    for (let i = 0; i < 5; i++) {
      const ax = cx + rr(-r * 0.5, r * 0.5), ay = cy + rr(-r * 0.4, r * 0.4), ar = r * rr(0.2, 0.32);
      arcs += `M${f(ax - ar)},${f(ay)} A${f(ar)},${f(ar)} 0 0 1 ${f(ax + ar)},${f(ay)} `;
    }
    return G('#4f8a3c', shape(d) + P.clip(d, thin(line(arcs))));
  }

  function moon(P, cx, cy, r) {
    const d = circleD(cx, cy, r);
    let s = G('#f1e6c0', shape(d));
    let cr = '';
    [[-0.35, -0.3, 0.16], [0.3, -0.42, 0.11], [0.38, 0.1, 0.08], [-0.15, 0.32, 0.13], [0.12, 0.05, 0.07], [-0.55, 0.15, 0.06], [0.05, -0.65, 0.06]].forEach(([dx, dy, k]) => {
      const c = noisyCircle(cx + dx * r, cy + dy * r, r * k, 0.15, 8);
      cr += G('#d6c79a', shape(c)) + thin(line(`M${f(cx + dx * r - r * k * 0.6)},${f(cy + dy * r + r * k * 0.2)} A${f(r * k * 0.7)},${f(r * k * 0.7)} 0 0 0 ${f(cx + dx * r + r * k * 0.6)},${f(cy + dy * r + r * k * 0.2)}`));
    });
    s += P.clip(d, cr);
    return s;
  }

  function sun(P, cx, cy, r, n = 16) {
    let s = '';
    for (let i = 0; i < n; i++) {
      const a = (i * 360) / n, long = i % 2 === 0, len = long ? r * 0.95 : r * 0.6, half = (180 / n) * 0.55;
      const p1 = pt(cx, cy, r + 4, a - half), p2 = pt(cx, cy, r + len, a), p3 = pt(cx, cy, r + 4, a + half);
      s += G('#f29e38', shape(`M${fp(p1)} Q${fp(pt(cx, cy, r + len * 0.55, a - half * 0.2))} ${fp(p2)} Q${fp(pt(cx, cy, r + len * 0.55, a + half * 0.2))} ${fp(p3)} Z`));
      if (long) s += thin(line(`M${fp(pt(cx, cy, r + 8, a))} L${fp(pt(cx, cy, r + len * 0.7, a))}`));
    }
    s += G('#f6c945', circle(cx, cy, r)) + G('#f9dc7a', circle(cx, cy, r * 0.72));
    for (let i = 0; i < 12; i++) s += G('#e07a1f', circle(...pt(cx, cy, r * 0.86, i * 30), r * 0.07));
    s += P.clip(circleD(cx, cy, r * 0.72), thin(line(spiralD(cx, cy, r * 0.6, 2.2, 0, 1))));
    return s;
  }

  function archWin(x, y, w, h, tracery = true, c = '#2e3a66') {
    const r = w / 2;
    let s = shape(`M${x},${y + h} L${x},${y + r} A${r},${r} 0 0 1 ${x + w},${y + r} L${x + w},${y + h} Z`);
    if (tracery) {
      s += thin(line(`M${x + r},${y} L${x + r},${y + h} M${x},${f(y + h * 0.55)} L${x + w},${f(y + h * 0.55)}`));
      s += thin(circle(x + r, y + r * 1.05, r * 0.38));
    }
    return G(c, s);
  }

  function flyDragon(x, y, sc, flip = 1, c = '#3b3b46') {
    return (
      `<g data-c="${c}" transform="translate(${x},${y}) scale(${f(sc * flip)},${f(sc)})" stroke-width="${f(3.4 / sc)}">` +
      shape('M0,0 C-20,-28 -48,-40 -86,-34 C-74,-24 -70,-14 -66,-4 C-58,-8 -50,-6 -44,2 C-38,-2 -30,0 -24,8 C-14,4 -6,6 0,12 C6,6 14,4 24,8 C30,0 38,-2 44,2 C50,-6 58,-8 66,-4 C70,-14 74,-24 86,-34 C48,-40 20,-28 0,0 Z') +
      line('M-30,-26 L-66,-4 M-30,-26 L-44,2 M-30,-26 L-24,8 M30,-26 L66,-4 M30,-26 L44,2 M30,-26 L24,8') +
      shape('M-6,4 C-8,-8 -4,-18 0,-22 C4,-18 8,-8 6,4 Z') +
      line('M0,12 C8,30 -8,44 6,58 C12,64 20,60 22,56') +
      '</g>'
    );
  }
  function bird(x, y, s = 1) {
    return line(`M${f(x - 14 * s)},${f(y - 6 * s)} Q${f(x - 7 * s)},${f(y - 12 * s)} ${x},${y} Q${f(x + 7 * s)},${f(y - 12 * s)} ${f(x + 14 * s)},${f(y - 6 * s)}`);
  }
  function cubic(p0, p1, p2, p3, t) {
    const u = 1 - t;
    return [
      u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
      u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1],
    ];
  }
  // смужки впоперек фігури (ребра рогів, пластини шиї)
  function ridges(a, b, n, half, bend = 0) {
    let d = '';
    const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy);
    const nx = -dy / len, ny = dx / len;
    for (let k = 1; k <= n; k++) {
      const c = lerp(a, b, k / (n + 1));
      d += `M${f(c[0] - nx * half)},${f(c[1] - ny * half)} Q${f(c[0] + (dx / len) * bend)},${f(c[1] + (dy / len) * bend)} ${f(c[0] + nx * half)},${f(c[1] + ny * half)} `;
    }
    return d;
  }

  /* =================== 1. Тейрн =================== */
  function tairn() {
    const P = new Page(11);
    let s = '';
    s += stars([[70, 80, 14], [140, 190, 9], [55, 300, 11], [100, 400, 8], [710, 80, 14], [748, 240, 9], [705, 440, 11], [250, 52, 8], [610, 50, 10], [180, 120, 4], [90, 240, 3], [680, 170, 4], [740, 380, 3], [40, 150, 3], [330, 40, 3]]);
    s += moon(P, 430, 330, 230);
    s += cloud(560, 190, 200, 80, 4, '#c9d3e6');
    s += mountains(P, [[90, 640], [160, 560], [230, 610], [300, 520], [380, 600], [460, 540], [540, 620], [640, 530], [720, 600]], 700, { snow: [1, 3, 5, 7], strata: 40, color: '#4b5878' });
    s += cloud(40, 600, 230, 90, 5, '#c9d3e6');
    // ліс на передньому плані зліва
    [[60, 980, 190, 80], [140, 985, 230, 96], [230, 985, 200, 86], [320, 990, 170, 74], [400, 995, 150, 64], [30, 990, 130, 56]].forEach(([x, y, h, w]) => (s += pine(x, y, h, w)));
    // шипи на шиї
    [[[606, 398], [648, 318], [656, 426]], [[660, 440], [742, 392], [692, 492]], [[700, 508], [772, 488], [717, 572]], [[718, 592], [774, 588], [727, 656]], [[728, 680], [774, 694], [732, 752]], [[731, 778], [772, 806], [730, 846]]]
      .forEach(([a, t, b]) => {
        s += G('#4a4a55', shape(`M${fp(a)} Q${fp(lerp(lerp(a, t, 0.5), [t[0] + 10, t[1] + 10], 0.1))} ${fp(t)} Q${fp(lerp(lerp(b, t, 0.5), [t[0], t[1] + 20], 0.1))} ${fp(b)} Z`));
        s += thin(line(`M${fp(lerp(a, b, 0.5))} L${fp(lerp(lerp(a, b, 0.5), t, 0.85))}`));
      });
    // роги
    const horn1 = smooth([[495, 382], [530, 330], [590, 278], [660, 240], [752, 214], [702, 250], [645, 296], [598, 350], [568, 394]]);
    const horn2 = smooth([[572, 398], [625, 364], [690, 348], [766, 352], [714, 374], [660, 398], [612, 428]]);
    s += G('#cfc6b0', shape(horn1) + P.clip(horn1, thin(line(ridges([520, 370], [735, 222], 7, 50, 8)))));
    s += G('#cfc6b0', shape(horn2) + P.clip(horn2, thin(line(ridges([590, 405], [755, 356], 5, 40, 6)))));
    // горбики на носі
    [[240, 470, 11], [276, 460, 11], [312, 450, 11], [348, 440, 11]].forEach(([x, y, r]) => (s += G('#3a3a44', shape(`M${x - r},${y + 4} Q${x},${y - r * 2} ${x + r},${y + 4} Z`))));
    // голова
    const head = smooth([[470, 980], [478, 900], [475, 800], [460, 710], [440, 660], [405, 632], [360, 618], [300, 606], [230, 594], [185, 585], [160, 565], [150, 528], [162, 500], [188, 484], [232, 472], [300, 452], [370, 432], [405, 405], [440, 385], [490, 372], [545, 372], [600, 392], [650, 430], [690, 490], [715, 570], [728, 660], [732, 760], [725, 860], [712, 980]], false) + ' Z';
    s += G('#2b2b33', shape(head));
    // дрібна луска на морді, велика — на шиї
    s += P.clip(head, thin(line(scalesD(140, 360, 760, 700, 10))));
    const neckZone = 'M430,668 C520,646 620,610 745,600 L760,1000 L420,1000 Z';
    s += G('#33333d', P.clip(head, shape(neckZone) + P.clip(neckZone, line(scalesD(430, 640, 760, 1000, 17)))));
    // черевні пластини
    const belly = smooth([[470, 990], [478, 900], [475, 800], [460, 710], [440, 660], [470, 668], [505, 690], [525, 760], [535, 850], [538, 990]], false) + ' Z';
    s += G('#55505e', P.clip(head, shape(belly) + P.clip(belly, line(strataD(400, 690, 560, 1000, 30, 3)))));
    // око
    const eye = smooth([[383, 452], [408, 430], [445, 422], [472, 432], [458, 453], [420, 462]]);
    s += G('#3a3a44', shape(smooth([[355, 440], [385, 410], [430, 395], [482, 396], [520, 410], [492, 420], [452, 414], [410, 425], [378, 448]])));
    s += G('#f6e7c8', shape(eye) + P.clip(eye, G('#e8b923', circle(430, 441, 15)) + thin(line(Array.from({ length: 12 }, (_, i) => `M${fp(pt(430, 441, 6, i * 30))} L${fp(pt(430, 441, 15, i * 30))}`).join(' '))) + `<ellipse cx="430" cy="441" rx="3.5" ry="12" fill="#111"/>`) + line(eye));
    // ніздря, паща, зуби
    s += G('#111111', shape('M196,498 C206,486 222,487 228,497 C216,503 205,503 196,498 Z'));
    s += line(smooth([[156, 540], [220, 552], [290, 562], [350, 574], [398, 596], [424, 622]], false));
    [178, 202, 226, 252, 278, 304, 330].forEach((x, i) => {
      const y = 541 + (x - 156) * 0.12 + (i > 4 ? (x - 300) * 0.1 : 0);
      s += G('#f6e7c8', shape(`M${x},${f(y)} L${x + 6},${f(y + 15)} L${x + 13},${f(y + 2)} Z`));
    });
    [210, 262].forEach((x) => { const y = 556 + (x - 156) * 0.12; s += G('#f6e7c8', shape(`M${x},${f(y + 4)} L${x + 6},${f(y - 9)} L${x + 12},${f(y + 5)} Z`)); });
    s += thin(line(smooth([[190, 584], [250, 576], [320, 584], [380, 606]], false)));
    // дим із ніздрі
    s += line(smooth([[196, 494], [165, 476], [140, 470], [118, 476]], false)) + line(spiralD(105, 440, 40, 1.5, 70, -1)) + line(spiralD(70, 360, 30, 1.5, 40, -1)) + line(spiralD(140, 330, 22, 1.4, 0, -1));
    return P.svg(s, '#1f2a4d');
  }

  /* =================== 2. Андарна =================== */
  function andarna() {
    const P = new Page(22);
    let s = '';
    s += sun(P, 150, 165, 62, 16);
    s += cloud(420, 215, 260, 100, 5);
    s += cloud(270, 112, 150, 60, 3);
    s += mountains(P, [[60, 660], [150, 590], [240, 640], [330, 570], [420, 640], [520, 580], [610, 650], [700, 590]], 720, { snow: [1, 3, 5, 7], snowScale: 0.8, strata: 34, color: '#9fb2cf' });
    s += stars([[600, 320, 12], [250, 300, 10], [700, 460, 12], [90, 420, 9], [520, 120, 4], [350, 260, 3], [740, 300, 4]]);
    // луг
    const meadow = 'M20,980 L20,760 C150,740 300,770 400,760 C520,750 650,740 780,770 L780,980 Z';
    s += G('#8fc06b', shape(meadow));
    [[40, 830], [110, 800], [70, 920], [720, 820], [760, 900], [680, 960], [120, 960]].forEach(([x, y]) => (s += grass(x, y, 1.1)));
    s += line('M80,895 C76,930 84,955 80,980') + leaf(P, 80, 950, -55, 46, 13) + flower(80, 878, 18, 6);
    s += line('M735,872 C740,920 728,950 734,980') + leaf(P, 735, 940, 55, 46, 13) + flower(735, 856, 17, 7);
    s += line('M45,770 C50,790 42,810 47,830') + flower(45, 758, 11, 5);
    s += line('M765,770 C760,790 768,805 764,820') + flower(765, 758, 10, 5);
    // скеля
    const rock = smooth([[130, 990], [138, 905], [172, 838], [240, 800], [330, 786], [450, 782], [560, 790], [640, 815], [688, 870], [705, 940], [702, 990]], false) + ' Z';
    s += G('#a39a8c', shape(rock) + P.clip(rock, line(crackD(130, 780, 710, 990, 62, 0.33, 0.35))));
    // хвіст і пір'яне віяло
    [[-78, 98], [-55, 112], [-32, 120], [-8, 122], [16, 118], [40, 106]].forEach(([a, l]) => (s += feather(P, 682, 668, a, l, 23, 5)));
    const tail = ribbon([[520, 742], [590, 785], [660, 795], [702, 758], [700, 712], [684, 676]], [20, 18, 16, 14, 11, 8]);
    s += G('#d9a62e', shape(tail) + P.clip(tail, thin(line(scalesD(500, 640, 730, 830, 8)))));
    // крило з пір'ям
    [[520, 478, -25, 100], [560, 444, -15, 122], [600, 414, -5, 138], [640, 386, 5, 142], [680, 358, 15, 132], [714, 332, 25, 112]].forEach(([x, y, a, l]) => (s += feather(P, x, y, a, l, 22, 5)));
    [[540, 466, -18, 76], [580, 434, -8, 86], [620, 404, 2, 90], [660, 376, 12, 86], [698, 348, 22, 74]].forEach(([x, y, a, l]) => (s += feather(P, x, y, a, l, 17, 3, '#f2d16b')));
    const arm = smooth([[448, 524], [490, 474], [545, 426], [610, 380], [680, 336], [735, 306], [726, 334], [672, 374], [612, 420], [556, 466], [506, 514], [482, 548]]);
    s += G('#d9a62e', shape(arm) + P.clip(arm, thin(line(scalesD(440, 300, 740, 560, 8)))));
    // шия
    const neck = smooth([[398, 492], [384, 450], [377, 412], [384, 370], [445, 366], [450, 410], [466, 452], [492, 490]]);
    s += G('#e3b448', shape(neck) + P.clip(neck, thin(line(ridges([420, 380], [430, 485], 5, 50, -4)))));
    // тіло
    const body = smooth([[335, 700], [318, 640], [330, 570], [370, 510], [425, 478], [490, 478], [540, 515], [565, 580], [562, 660], [535, 730], [480, 770], [410, 776], [360, 752]]);
    s += G('#e8b923', shape(body) + P.clip(body, thin(line(scalesD(310, 470, 580, 790, 11)))));
    const belly = 'M300,560 C380,560 400,650 400,800 L300,800 Z';
    s += G('#f6e7c8', P.clip(body, shape(smooth([[300, 520], [372, 520], [395, 600], [400, 690], [440, 790], [300, 790]])) + thin(line(ridges([360, 520], [400, 780], 8, 60, 0)))));
    void belly;
    // задня лапа
    const hind = smooth([[455, 690], [505, 668], [556, 696], [565, 745], [552, 780], [480, 790], [478, 755]]);
    s += G('#d9a62e', shape(hind) + P.clip(hind, thin(line(scalesD(450, 660, 570, 790, 9)))));
    s += G('#c9963b', shape('M478,790 C480,770 500,764 520,772 L560,776 C572,780 574,792 566,794 Z'));
    [[488, 792], [512, 794], [536, 794], [558, 794]].forEach(([x, y]) => (s += G('#f6e7c8', shape(`M${x},${y - 2} Q${x - 4},${y + 6} ${x - 10},${y + 8} Q${x - 2},${y + 10} ${x + 6},${y} Z`))));
    // передня лапа
    const front = smooth([[378, 680], [425, 690], [420, 735], [408, 770], [400, 792], [342, 792], [356, 760], [368, 725]]);
    s += G('#d9a62e', shape(front) + P.clip(front, thin(line(ridges([395, 690], [375, 785], 4, 40, 0)))));
    [[350, 792], [372, 794], [394, 794]].forEach(([x, y]) => (s += G('#f6e7c8', shape(`M${x},${y - 2} Q${x - 4},${y + 6} ${x - 10},${y + 8} Q${x - 2},${y + 10} ${x + 6},${y} Z`))));
    // голова
    [[458, 316, 64, 62], [462, 340, 92, 60], [446, 292, 38, 58], [452, 360, 116, 50], [430, 278, 18, 48]].forEach(([x, y, a, l]) => (s += feather(P, x, y, a, l, 13, 3, '#f2d16b')));
    const horn = (pts) => { const d = smooth(pts); return G('#f6e7c8', shape(d) + P.clip(d, thin(line(ridges(pts[0], pts[2], 3, 14))))); };
    s += horn([[370, 270], [362, 236], [372, 208], [394, 196], [393, 225], [402, 250], [410, 266]]);
    s += horn([[420, 274], [430, 242], [452, 224], [478, 216], [466, 240], [458, 262], [450, 286]]);
    const head = smooth([[245, 372], [252, 352], [280, 340], [302, 334], [312, 300], [340, 272], [385, 262], [430, 268], [462, 296], [468, 338], [452, 375], [420, 395], [380, 401], [300, 401], [262, 394]]);
    s += G('#e8b923', shape(head));
    s += P.clip(head, thin(line(scalesD(330, 255, 470, 300, 8))));
    s += thin(line(smooth([[312, 300], [336, 292], [362, 290]], false)));
    [[338, 282], [362, 272], [388, 268]].forEach(([x, y]) => (s += G('#c9963b', thin(shape(`M${x},${y - 7} L${x + 6},${y} L${x},${y + 7} L${x - 6},${y} Z`)))));
    s += G('#ffffff', circle(400, 326, 26)) + G('#5b8f3a', circle(402, 327, 18));
    s += P.clip(circleD(402, 327, 18), thin(line(Array.from({ length: 10 }, (_, i) => `M${fp(pt(402, 327, 8, i * 36))} L${fp(pt(402, 327, 18, i * 36))}`).join(' '))));
    s += `<ellipse cx="404" cy="327" rx="6" ry="13" fill="#111"/>` + G('#ffffff', circle(395, 316, 5) + circle(412, 337, 2.5));
    s += line('M368,310 C380,292 410,288 430,298');
    s += `<ellipse cx="263" cy="362" rx="6" ry="3.5"/>`;
    s += line('M266,385 C298,393 330,391 352,382');
    s += thin(line('M340,386 C346,380 352,380 356,385') + G('#e9a4a0', circle(330, 365, 9)) + line('M258,350 C262,346 268,344 274,345'));
    return P.svg(s, '#bfe3f2');
  }

  /* =================== 3. Басгіат =================== */
  function basgiath() {
    const P = new Page(33);
    let s = '';
    s += stars([[60, 70, 12], [175, 140, 9], [300, 62, 10], [470, 105, 9], [745, 250, 10], [55, 230, 8], [560, 58, 8], [120, 260, 3], [400, 40, 3], [520, 170, 3], [740, 140, 4]]);
    const cres = 'M650,72 A66,66 0 1 0 650,204 A80,80 0 0 1 650,72 Z';
    s += G('#f1e6c0', shape(cres) + P.clip(cres, thin(line(strataD(580, 80, 660, 200, 26, 6)) + circle(615, 120, 8) + circle(605, 160, 6))));
    s += cloud(40, 330, 190, 70, 4, '#8f9bb8');
    s += cloud(560, 300, 190, 70, 4, '#8f9bb8');
    s += mountains(P, [[110, 380], [200, 470], [300, 330], [400, 450], [500, 340], [620, 480], [700, 380]], 700, { snow: [0, 2, 4, 6], strata: 38, color: '#56607a' });
    s += flyDragon(170, 225, 0.85) + flyDragon(450, 185, 0.55, -1) + flyDragon(700, 320, 0.45);
    // бічні крила замку
    const wingL = 'M40,600 L40,500 L175,500 L175,600 Z', wingR = 'M625,600 L625,505 L760,505 L760,600 Z';
    s += G('#5e1f2a', shape('M30,502 L107,440 L185,502 Z') + P.clip('M30,502 L107,440 L185,502 Z', thin(line(scalesD(30, 440, 185, 505, 9)))));
    s += G('#5e1f2a', shape('M615,507 L692,445 L770,507 Z') + P.clip('M615,507 L692,445 L770,507 Z', thin(line(scalesD(615, 445, 770, 510, 9)))));
    s += G('#b9ad97', shape(wingL) + P.clip(wingL, thin(line(bricksD(40, 500, 175, 600, 34, 17)))));
    s += G('#b9ad97', shape(wingR) + P.clip(wingR, thin(line(bricksD(625, 505, 760, 600, 34, 17)))));
    [60, 100, 140].forEach((x) => (s += archWin(x, 525, 20, 44, false, '#f2c14e')));
    [645, 685, 725].forEach((x) => (s += archWin(x, 528, 20, 44, false, '#f2c14e')));
    // центральна вежа
    const ct = 'M345,220 L455,220 L455,420 L345,420 Z';
    s += G('#b9ad97', shape(ct) + P.clip(ct, thin(line(bricksD(345, 220, 455, 420, 28, 16)))));
    s += archWin(383, 250, 34, 56, true, '#f2c14e') + archWin(383, 330, 34, 56, true, '#f2c14e');
    const croof = 'M332,224 L400,92 L468,224 Z';
    s += G('#5e1f2a', shape(croof) + P.clip(croof, thin(line(scalesD(330, 92, 470, 226, 10)))));
    s += G('#b3261e', line('M400,92 L400,48') + shape('M400,50 C415,46 430,58 446,54 L440,64 L446,74 C430,78 415,66 400,72 Z'));
    // мури з зубцями
    for (let i = 0; i < 8; i++) s += G('#a89f8e', `<rect x="${220 + i * 45}" y="398" width="25" height="26"/>`);
    const wall = 'M220,420 L580,420 L580,600 L220,600 Z';
    s += G('#a89f8e', shape(wall) + P.clip(wall, thin(line(bricksD(220, 420, 580, 600, 36, 18)))));
    s += archWin(276, 446, 34, 54, true, '#f2c14e') + archWin(490, 446, 34, 54, true, '#f2c14e');
    // прапори на мурі
    [[316, 432], [454, 432]].forEach(([x, y]) => {
      const ban = `M${x},${y} L${x + 30},${y} L${x + 30},${y + 110} L${x + 15},${y + 96} L${x},${y + 110} Z`;
      s += G('#7b4fa0', shape(ban) + G('#e8b923', shape(`M${x + 15},${y + 30} L${x + 25},${y + 48} L${x + 15},${y + 66} L${x + 5},${y + 48} Z`)) + thin(line(`M${x},${y + 14} L${x + 30},${y + 14} M${x},${y + 82} L${x + 30},${y + 82}`)));
    });
    // брама
    const gate = 'M356,600 L356,536 A44,44 0 0 1 444,536 L444,600 Z';
    s += G('#8a8378', shape('M344,600 L344,532 A56,56 0 0 1 456,532 L456,600 Z') + P.clip('M344,600 L344,532 A56,56 0 0 1 456,532 L456,600 Z', thin(line(Array.from({ length: 9 }, (_, i) => { const a = 180 + i * 22.5; return `M${fp(pt(400, 532, 44, a))} L${fp(pt(400, 532, 60, a))}`; }).join(' ')))));
    s += G('#4a3b2a', shape(gate) + P.clip(gate, line('M378,480 L378,600 M400,480 L400,600 M422,480 L422,600 M340,556 L460,556 M340,580 L460,580')));
    // бічні вежі
    [[170, 300, 90, 215, 185], [545, 280, 90, 590, 160]].forEach(([x, y, w, ax, ay]) => {
      const t = `M${x},${y} L${x + w},${y} L${x + w},600 L${x},600 Z`;
      s += G('#b9ad97', shape(t) + P.clip(t, thin(line(bricksD(x, y, x + w, 600, 30, 16)))));
      s += archWin(x + 28, y + 40, 34, 56, true, '#f2c14e') + archWin(x + 28, y + 150, 34, 56, true, '#f2c14e');
      s += thin(line(`M${x},${y + 120} L${x + w},${y + 120}`) + line(`M${x},${y + 124} L${x + w},${y + 124}`));
      const roof = `M${x - 12},${y + 2} L${ax},${ay} L${x + w + 12},${y + 2} Z`;
      s += G('#5e1f2a', shape(roof) + P.clip(roof, thin(line(scalesD(x - 12, ay, x + w + 12, y + 4, 9)))));
      s += G('#b3261e', line(`M${ax},${ay} L${ax},${ay - 38}`) + shape(`M${ax},${ay - 36} C${ax + 14},${ay - 40} ${ax + 26},${ay - 30} ${ax + 40},${ay - 33} L${ax + 34},${ay - 24} L${ax + 40},${ay - 15} C${ax + 26},${ay - 12} ${ax + 14},${ay - 22} ${ax},${ay - 16} Z`));
    });
    // скеля
    const cliff = 'M20,980 L20,700 C120,690 170,640 180,600 L640,600 C680,640 720,665 780,680 L780,980 Z';
    s += G('#6f675c', shape(cliff) + P.clip(cliff, line(crackD(20, 600, 780, 990, 58, 0.33, 0.3))));
    // дорога
    const road = 'M372,600 L428,600 L428,650 L560,720 L560,760 L300,860 L300,900 L540,980 L466,980 L240,900 L240,850 L490,752 L372,690 Z';
    s += G('#c9b892', shape(road) + P.clip(road, thin(line(crackD(230, 600, 570, 990, 22, 0.3, 0.1)))));
    // ялинки
    [[60, 985, 170, 70], [110, 990, 140, 60], [700, 990, 180, 74], [750, 985, 130, 56], [645, 992, 120, 52]].forEach(([x, y, h, w]) => (s += pine(x, y, h, w)));
    s += bush(P, 200, 640, 26) + bush(P, 610, 645, 24);
    return P.svg(s, '#2a2f55');
  }

  /* =================== 4. Парапет =================== */
  function parapet() {
    const P = new Page(44);
    let s = '';
    s += sun(P, 640, 130, 50, 14);
    s += cloud(50, 210, 200, 80, 4) + cloud(320, 140, 150, 60, 3);
    s += thin(line(spiralD(130, 300, 40, 1.6, 180, 1)) + line('M90,300 C40,300 30,330 60,340') + line(spiralD(520, 290, 30, 1.4, 180, 1)) + line('M490,290 C450,288 440,310 420,300'));
    s += bird(300, 255) + bird(340, 275, 0.8) + bird(520, 215) + bird(470, 236, 0.7);
    s += mountains(P, [[110, 480], [210, 560], [330, 430], [450, 555], [560, 450], [660, 540], [740, 460]], 640, { snow: [0, 2, 4, 6], strata: 34, color: '#7d8aa3' });
    s += cloud(230, 800, 330, 110, 5) + cloud(290, 912, 230, 80, 4);
    const river = 'M230,990 C300,955 500,955 570,990 Z';
    s += G('#3d7fb5', shape(river) + P.clip(river, thin(line(wavesD(230, 965, 570, 990, 9, 3, 30)))));
    // скелі
    const cl = 'M20,980 L20,560 L250,560 L265,640 L235,720 L280,820 L245,900 L260,980 Z';
    const cr = 'M780,980 L780,560 L550,560 L535,650 L570,730 L525,830 L560,900 L545,980 Z';
    s += G('#8a7f70', shape(cl) + P.clip(cl, line(crackD(20, 560, 280, 990, 52, 0.33, 0.3))));
    s += G('#8a7f70', shape(cr) + P.clip(cr, line(crackD(520, 560, 780, 990, 52, 0.33, 0.3))));
    // арка з клинчастими каменями
    const arch = 'M210,560 L590,560 L590,664 C520,602 280,602 210,664 Z';
    s += G('#a89f8e', shape(arch));
    let vous = '';
    for (let k = 1; k < 14; k++) {
      const [bx, by] = cubic([590, 664], [520, 602], [280, 602], [210, 664], k / 14);
      vous += `M${f(bx)},560 L${f(bx)},${f(by)} `;
    }
    s += P.clip(arch, line(vous) + thin(line('M200,585 L600,585')));
    // парапет
    const deck = 'M230,528 L570,528 L570,560 L230,560 Z';
    s += G('#b9ad97', shape(deck) + P.clip(deck, thin(line(bricksD(230, 528, 570, 560, 30, 16)))));
    // вершниця з плащем
    s += G('#2b2b33', shape('M394,505 C386,512 376,524 366,530 L404,530 Z'));
    s += line('M394,509 L372,498 M406,509 L428,498');
    s += G('#4a3b2a', shape('M393,503 L407,503 L413,530 L387,530 Z'));
    s += G('#e9c9a8', circle(400, 492, 9));
    s += line('M406,487 C418,496 414,508 422,518');
    // вежі
    [[110, 300], [560, 290]].forEach(([x, top]) => {
      for (let k = 0; k < 5; k++) s += G('#a89f8e', `<rect x="${x + k * 28}" y="${top - 22}" width="18" height="24"/>`);
      const t = `M${x},${top} L${x + 130},${top} L${x + 130},560 L${x},560 Z`;
      s += G('#a89f8e', shape(t) + P.clip(t, thin(line(bricksD(x, top, x + 130, 560, 32, 17)))));
      s += archWin(x + 48, top + 40, 34, 58) + archWin(x + 48, top + 150, 34, 58);
      s += line(`M${x - 6},${top + 120} L${x + 136},${top + 120} L${x + 136},${top + 130} L${x - 6},${top + 130} Z`);
    });
    s += G('#2f4f8f', line('M175,278 L175,226') + shape('M175,228 C190,224 202,234 216,231 L210,240 L216,249 C202,252 190,242 175,248 Z'));
    s += G('#2f4f8f', line('M625,268 L625,216') + shape('M625,218 C610,214 598,224 584,221 L590,230 L584,239 C598,242 610,232 625,238 Z'));
    [[60, 562, 120, 50], [215, 562, 90, 38], [720, 562, 120, 50], [595, 562, 80, 34]].forEach(([x, y, h, w]) => (s += pine(x, y, h, w)));
    return P.svg(s, '#9fd0ee');
  }

  /* =================== 5. Кинджали =================== */
  function daggers() {
    const P = new Page(55);
    const cx = 400, cy = 560;
    let s = '';
    // стрічка
    s += G('#8f1f18', shape('M150,92 L56,92 L94,124 L56,160 L150,160 Z') + shape('M650,92 L744,92 L706,124 L744,160 L650,160 Z'));
    s += G('#5e1f2a', shape('M150,150 L150,166 L168,150 Z') + shape('M650,150 L650,166 L632,150 Z'));
    s += G('#b3261e', shape('M150,74 C300,64 500,64 650,74 L650,150 C500,140 300,140 150,150 Z'));
    s += `<text data-c="#e8b923" x="400" y="127" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="40" font-weight="bold" letter-spacing="3" stroke-width="2.5">ЧЕТВЕРТЕ КРИЛО</text>`;
    // кутові завитки
    [[70, 250, 1], [730, 250, -1], [70, 910, 1], [730, 910, -1]].forEach(([x, y, d]) => {
      s += star4(x, y, 18) + thin(line(spiralD(x + 34 * d, y + (y > 500 ? 30 : -26), 16, 1.5, 0, d)) + line(spiralD(x + 6 * d, y + (y > 500 ? -40 : 40), 12, 1.4, 90, -d)));
    });
    s += flower(118, 940, 11, 5) + flower(682, 940, 11, 5);
    // коло з орнаментом
    s += G('#2f4f8f', circle(cx, cy, 352));
    for (let i = 0; i < 24; i++) {
      const a = i * 15, [px, py] = pt(cx, cy, 336, a), tx = -Math.sin(rad(a)), ty = Math.cos(rad(a));
      s += leaf(P, px - tx * 14, py - ty * 14, a + 180, 28, 9, 1, '#e8b923');
    }
    s += G('#1f2a4d', circle(cx, cy, 320));
    // сектори з різними візерунками
    const fills = [scalesD(80, 240, 720, 880, 12), wavesD(80, 240, 720, 880, 14, 5, 36), crackD(80, 240, 720, 880, 26, 0.3, 0.1), bricksD(80, 240, 720, 880, 22, 14)];
    for (let i = 0; i < 16; i++) {
      const a0 = i * 22.5, a1 = a0 + 22.5;
      const sector = `M${fp(pt(cx, cy, 160, a0))} L${fp(pt(cx, cy, 320, a0))} A320,320 0 0 1 ${fp(pt(cx, cy, 320, a1))} L${fp(pt(cx, cy, 160, a1))} A160,160 0 0 0 ${fp(pt(cx, cy, 160, a0))} Z`;
      s += G(['#7b4fa0', '#2a9d8f', '#c9963b', '#5b6c8f'][i % 4], shape(sector) + P.clip(sector, thin(line(fills[i % 4]))));
    }
    s += G('#1f2a4d', circle(cx, cy, 160));
    for (let i = 0; i < 16; i++) s += leaf(P, ...pt(cx, cy, 160, i * 22.5 + 11.25), i * 22.5 + 11.25 - 90, 70, 18, 2, '#e8b923');
    s += G('#f6e7c8', circle(cx, cy, 82));
    for (let i = 0; i < 8; i++) s += thin(line(`M${fp(pt(cx, cy, 30, i * 45))} L${fp(pt(cx, cy, 82, i * 45))}`));
    s += G('#b3261e', circle(cx, cy, 30));
    // кинджали
    const dagger = (a) => {
      let d = `<g transform="translate(400,880) rotate(${a}) translate(0,-170)">`;
      const blade = 'M-20,0 L-20,-220 C-14,-250 -6,-280 0,-305 C6,-280 14,-250 20,-220 L20,0 Z';
      d += G('#b8bec7', shape(blade));
      let vine = '';
      for (let k = 0; k < 7; k++) {
        const y = -30 - k * 30, side = k % 2 ? 1 : -1;
        vine += `M0,${y} Q${side * 14},${y - 8} ${side * 20},${y - 22} `;
      }
      d += P.clip(blade, thin(line(`M0,0 L0,-305 ${vine}`)));
      const grip = 'M-13,14 L13,14 L13,112 L-13,112 Z';
      d += G('#4a3b2a', shape(grip) + P.clip(grip, thin(line(Array.from({ length: 8 }, (_, k) => `M-14,${16 + k * 13} L14,${28 + k * 13} M14,${16 + k * 13} L-14,${28 + k * 13}`).join(' ')))));
      d += G('#c9963b', shape('M-62,-8 L62,-8 C80,-8 82,16 64,16 L-64,16 C-82,16 -80,-8 -62,-8 Z'));
      d += thin(line(spiralD(-66, 4, 9, 1.3, 0, 1)) + line(spiralD(66, 4, 9, 1.3, 180, -1)));
      [[-38, 4], [38, 4]].forEach(([x, y]) => (d += G('#b3261e', shape(`M${x},${y - 8} L${x + 7},${y} L${x},${y + 8} L${x - 7},${y} Z`))));
      d += G('#2f4f8f', circle(0, 4, 9) + thin(circle(0, 4, 4)));
      d += G('#c9963b', circle(0, 130, 20));
      for (let k = 0; k < 6; k++) d += thin(line(`M${fp(pt(0, 130, 8, k * 60))} L${fp(pt(0, 130, 20, k * 60))}`));
      d += G('#b3261e', circle(0, 130, 8));
      return d + '</g>';
    };
    s += dagger(-32) + dagger(32) + dagger(0);
    return P.svg(s, '#f6e7c8');
  }

  /* =================== 6. Око дракона =================== */
  function mandala() {
    const P = new Page(66);
    const cx = 400, cy = 520;
    let s = '';
    [[70, 70, 1, 1], [730, 70, -1, 1], [70, 950, 1, -1], [730, 950, -1, -1]].forEach(([x, y, dx, dy]) => {
      s += leaf(P, x + 8 * dx, y + 8 * dy, dx > 0 ? (dy > 0 ? 112 : 68) : dy > 0 ? 248 : 292, 70, 17, 3);
      s += leaf(P, x + 8 * dx, y + 8 * dy, dx > 0 ? (dy > 0 ? 158 : 22) : dy > 0 ? 202 : 338, 70, 17, 3);
      s += star4(x, y, 26);
      s += thin(line(spiralD(x + 70 * dx, y + 14 * dy, 14, 1.5, 0, dx)) + line(spiralD(x + 14 * dx, y + 70 * dy, 14, 1.5, 90, dx)));
    });
    s += G('#1f2a4d', circle(cx, cy, 368));
    for (let i = 0; i < 24; i++) {
      const [ax, ay] = pt(cx, cy, 300, i * 15), [bx, by] = pt(cx, cy, 300, (i + 1) * 15), [qx, qy] = pt(cx, cy, 412, i * 15 + 7.5);
      const sc = `M${f(ax)},${f(ay)} Q${f(qx)},${f(qy)} ${f(bx)},${f(by)} Z`;
      s += G('#7b4fa0', shape(sc));
      const [ix, iy] = pt(cx, cy, 300, i * 15 + 3), [jx, jy] = pt(cx, cy, 300, i * 15 + 12), [kx, ky] = pt(cx, cy, 372, i * 15 + 7.5);
      s += thin(line(`M${f(ix)},${f(iy)} Q${f(kx)},${f(ky)} ${f(jx)},${f(jy)}`));
      s += G('#e8b923', circle(...pt(cx, cy, 322, i * 15 + 7.5), 7));
      s += G('#e8b923', circle(...pt(cx, cy, 356, i * 15), 5));
    }
    const ring1 = circleD(cx, cy, 300) + ' ' + circleD(cx, cy, 185);
    s += G('#2a9d8f', circle(cx, cy, 300) + P.clip(ring1, thin(line(scalesD(cx - 300, cy - 300, cx + 300, cy + 300, 13))), true));
    for (let i = 0; i < 12; i++) {
      const a = i * 30;
      s += feather(P, ...pt(cx, cy, 182, a), a + 90, 112, 32, 5);
      const [sx, sy] = pt(cx, cy, 258, a + 15);
      s += flower(sx, sy, 11, 6);
    }
    s += G('#2f4f8f', circle(cx, cy, 185));
    const ring2 = circleD(cx, cy, 185) + ' ' + circleD(cx, cy, 110);
    s += P.clip(ring2, thin(line(wavesD(cx - 185, cy - 185, cx + 185, cy + 185, 14, 5, 30))), true);
    for (let i = 0; i < 12; i++) {
      const a = i * 30 + 15;
      s += leaf(P, ...pt(cx, cy, 108, a), a + 90, 74, 22, 2, '#8fc06b');
    }
    s += G('#b3261e', circle(cx, cy, 110));
    let zz = '';
    for (let i = 0; i < 32; i++) zz += (i ? 'L' : 'M') + fp(pt(cx, cy, i % 2 ? 86 : 110, i * 11.25)) + ' ';
    s += G('#e07a1f', shape(zz + 'Z')) + G('#f2d16b', circle(cx, cy, 86));
    const eye = `M${cx - 72},${cy} C${cx - 36},${cy - 48} ${cx + 36},${cy - 48} ${cx + 72},${cy} C${cx + 36},${cy + 48} ${cx - 36},${cy + 48} ${cx - 72},${cy} Z`;
    s += shape(eye) + P.clip(eye, G('#3f7d3a', circle(cx, cy, 34)) + G('#e8b923', circle(cx, cy, 22)) + thin(line(Array.from({ length: 16 }, (_, i) => `M${fp(pt(cx, cy, 22, i * 22.5))} L${fp(pt(cx, cy, 34, i * 22.5))}`).join(' '))) + `<ellipse cx="${cx}" cy="${cy}" rx="6" ry="20" fill="#111"/>` + G('#ffffff', circle(cx - 12, cy - 12, 5))) + line(eye);
    return P.svg(s, '#f6e7c8');
  }

  /* =================== 7. Політ =================== */
  function flight() {
    const P = new Page(77);
    let s = '';
    s += stars([[80, 80, 12], [250, 56, 9], [530, 74, 10], [745, 230, 9], [55, 250, 9], [470, 140, 7], [300, 190, 8], [160, 150, 3], [380, 90, 3], [600, 200, 3], [700, 60, 3]]);
    s += moon(P, 650, 120, 54);
    s += flyDragon(140, 170, 0.6) + flyDragon(545, 215, 0.45, -1);
    s += mountains(P, [[80, 700], [170, 640], [260, 700], [350, 620], [440, 690], [540, 630], [640, 700], [730, 650]], 760, { snow: [1, 3, 5, 7], snowScale: 0.8, strata: 30, color: '#5b6c8f' });
    s += mountains(P, [[110, 780], [220, 720], [330, 800], [450, 730], [560, 810], [680, 740]], 840, { snow: [1, 3, 5], snowScale: 0.8, strata: 34, color: '#3f4d6e' });
    const river = smooth([[300, 990], [340, 940], [420, 900], [470, 860], [520, 850], [540, 860], [500, 880], [450, 920], [400, 960], [380, 990]], false) + ' Z';
    s += G('#3d7fb5', shape(river) + P.clip(river, thin(line(wavesD(290, 840, 560, 990, 11, 3, 26)))));
    [[40, 990, 120, 50], [80, 995, 150, 60], [130, 990, 110, 46], [180, 995, 140, 56], [230, 992, 100, 42], [560, 995, 120, 50], [610, 990, 150, 60], [665, 995, 120, 50], [720, 990, 140, 56], [760, 995, 100, 42]].forEach(([x, y, h, w]) => (s += pine(x, y, h, w)));
    s += cloud(40, 640, 200, 80, 4, '#8f9bb8') + cloud(560, 630, 200, 80, 4, '#8f9bb8');
    // крила
    const wingD = 'M380,440 C340,380 270,320 210,300 C160,285 100,300 60,330 Q130,390 95,470 Q165,465 170,530 Q225,480 270,535 Q330,480 372,492 Z';
    const veins = (() => {
      const mids = [[[60, 330], [130, 390], [95, 470]], [[95, 470], [165, 465], [170, 530]], [[170, 530], [225, 480], [270, 535]], [[270, 535], [330, 480], [372, 492]]];
      let d = '';
      mids.forEach(([a, c, b], i) => {
        const m = [0.25 * a[0] + 0.5 * c[0] + 0.25 * b[0], 0.25 * a[1] + 0.5 * c[1] + 0.25 * b[1]];
        const from = i === 3 ? [330, 400] : lerp([210, 300], i === 0 ? [60, 330] : [[95, 470], [170, 530], [270, 535]][i - 1], 0.45);
        d += smooth([from, lerp(from, m, 0.5).map((v, k) => v + (k ? 6 : -6)), m], false) + ' ';
      });
      return d;
    })();
    const wing = G('#b3261e', shape(wingD) + P.clip(wingD, thin(line(veins))) +
      line('M210,300 L95,470 M210,300 L170,530 M210,300 L270,535') + line('M378,462 C335,400 275,338 210,300') +
      G('#e8b923', circle(210, 300, 8)));
    s += wing + `<g transform="translate(800,0) scale(-1,1)">${wing}</g>`;
    // хвіст
    const tail = ribbon([[400, 600], [396, 680], [378, 750], [345, 812], [318, 860], [316, 895]], [18, 16, 13, 10, 7, 4]);
    s += G('#8f1f18', shape(tail) + P.clip(tail, thin(line(scalesD(290, 590, 420, 910, 7)))));
    s += G('#5e1f2a', shape('M316,886 C300,900 290,915 286,932 C300,926 318,926 334,930 C330,914 326,900 316,886 Z'));
    s += G('#5e1f2a', shape('M368,560 C352,575 340,590 334,606 L344,610 L350,600 L356,612 L364,604 C370,590 378,578 384,572 Z'));
    s += G('#5e1f2a', shape('M432,560 C448,575 460,590 466,606 L456,610 L450,600 L444,612 L436,604 C430,590 422,578 416,572 Z'));
    // тіло
    const body = smooth([[385, 300], [372, 350], [362, 420], [362, 500], [372, 560], [388, 610], [400, 632], [412, 610], [428, 560], [438, 500], [438, 420], [428, 350], [415, 300]]);
    s += G('#8f1f18', shape(body) + P.clip(body, thin(line(scalesD(350, 290, 450, 640, 9)))));
    [460, 495, 530, 565, 598].forEach((y) => (s += G('#e8b923', shape(`M400,${y - 15} L409,${y} L400,${y + 15} L391,${y} Z`))));
    // вершниця з плащем
    s += G('#2b2b33', shape(smooth([[386, 392], [414, 392], [426, 430], [434, 476], [412, 466], [400, 482], [388, 466], [366, 476], [374, 430]])));
    s += thin(line('M400,400 L400,474 M390,420 L380,470 M410,420 L420,470'));
    s += line('M388,395 L370,418 M412,395 L430,418');
    s += G('#4a3b2a', shape('M388,384 L412,384 L416,404 L384,404 Z'));
    s += G('#e9c9a8', circle(400, 372, 12));
    s += line('M406,364 C424,372 418,392 428,404 C432,410 430,418 426,422');
    // голова
    const horn = (pts) => { const d = smooth(pts); return G('#f6e7c8', shape(d) + P.clip(d, thin(line(ridges(pts[0], pts[3], 3, 12))))); };
    s += horn([[384, 216], [366, 196], [346, 168], [334, 140], [356, 162], [378, 188], [394, 204]]);
    s += horn([[416, 216], [434, 196], [454, 168], [466, 140], [444, 162], [422, 188], [406, 204]]);
    const head = smooth([[400, 180], [418, 194], [430, 225], [432, 265], [426, 296], [412, 316], [400, 322], [388, 316], [374, 296], [368, 265], [370, 225], [382, 194]]);
    s += G('#8f1f18', shape(head) + P.clip(head, thin(line(scalesD(360, 190, 440, 260, 7)))));
    s += G('#e8b923', shape(smooth([[376, 248], [388, 240], [398, 248], [388, 256]])) + shape(smooth([[424, 248], [412, 240], [402, 248], [412, 256]])));
    s += `<ellipse cx="388" cy="248" rx="2.5" ry="6" fill="#111"/><ellipse cx="412" cy="248" rx="2.5" ry="6" fill="#111"/>`;
    s += circle(393, 304, 3, 'fill="#111"') + circle(407, 304, 3, 'fill="#111"');
    s += thin(line('M400,196 L400,236 M372,276 C380,282 386,284 392,284 M428,276 C420,282 414,284 408,284'));
    return P.svg(s, '#28325a');
  }

  /* =================== 8. Вітраж =================== */
  function glass() {
    const P = new Page(88);
    let s = '';
    const outer = 'M110,980 L110,420 C110,225 255,85 400,35 C545,85 690,225 690,420 L690,980 Z';
    const win = 'M140,970 L140,420 C140,240 270,110 400,60 C530,110 660,240 660,420 L660,970 Z';
    s += stars([[60, 70, 15], [740, 70, 15], [55, 200, 11], [745, 200, 11], [60, 320, 9], [740, 320, 9], [140, 60, 3], [660, 60, 3]]);
    // лози з листям
    s += line(smooth([[65, 980], [50, 860], [78, 740], [52, 620], [70, 470]], false)) + line(smooth([[735, 980], [750, 860], [722, 740], [748, 620], [730, 470]], false));
    [[60, 920, -40], [62, 840, 40], [66, 760, -40], [62, 680, 40], [58, 600, -40], [66, 520, 40]].forEach(([x, y, a]) => {
      s += leaf(P, x, y, a, 40, 12, 2) + leaf(P, 800 - x, y, -a, 40, 12, 2);
    });
    s += flower(70, 462, 12, 5) + flower(730, 462, 12, 5);
    s += G('#8a8378', shape(outer));
    for (let k = 1; k < 10; k++) {
      const t = k / 10;
      const a = cubic([110, 420], [110, 225], [255, 85], [400, 35], t), b = cubic([140, 420], [140, 240], [270, 110], [400, 60], t);
      s += line(`M${fp(a)} L${fp(b)}`) + line(`M${f(800 - a[0])},${f(a[1])} L${f(800 - b[0])},${f(b[1])}`);
    }
    for (let y = 480; y < 980; y += 60) s += line(`M110,${y} L140,${y} M660,${y} L690,${y}`);
    s += line('M110,420 L140,420 M660,420 L690,420');
    s += G('#b8bec7', shape('M384,40 L416,40 L410,70 L390,70 Z'));
    // вікно з неправильними шибками
    s += G('#2f4f8f', shape(win) + P.clip(win, line(crackD(140, 60, 660, 970, 50, 0.3, 0.12))));
    // різнокольорові плями лише для зразка: кожна шибка бере колір плями під нею
    let blobs = '';
    const GC = ['#b3261e', '#2f4f8f', '#e8b923', '#3f7d3a', '#7b4fa0', '#2a9d8f', '#e07a1f'];
    for (let k = 0; k < 70; k++) blobs += `<circle cx="${f(rr(140, 660))}" cy="${f(rr(60, 970))}" r="${f(rr(35, 80))}" fill="${GC[k % GC.length]}" stroke="none"/>`;
    s += refOnly(P.clip(win, blobs));
    // роза з ажуром
    s += G('#1f2a4d', circle(400, 290, 112));
    for (let i = 0; i < 12; i++) s += G('#e8b923', circle(...pt(400, 290, 92, i * 30), 18));
    s += G('#2a9d8f', circle(400, 290, 74));
    for (let i = 0; i < 8; i++) s += G('#b3261e', `<path d="M400,290 C414,270 414,240 400,222 C386,240 386,270 400,290 Z" transform="rotate(${i * 45} 400 290)"/>`);
    s += thin(Array.from({ length: 8 }, (_, i) => `<path d="M400,280 L400,232" fill="none" transform="rotate(${i * 45} 400 290)"/>`).join(''));
    s += G('#e8b923', circle(400, 290, 20) + thin(circle(400, 290, 10)));
    // крила з пір'ям
    const wingRow = (x, dir) => {
      let o = '';
      [[-58, 160], [-74, 148], [-90, 136], [-106, 122], [-122, 104], [-138, 86]].forEach(([a, l]) => (o += feather(P, x, 632, a * dir, l, 22, 5, '#d9c49a')));
      [[-64, 100], [-86, 92], [-108, 84], [-130, 70]].forEach(([a, l]) => (o += feather(P, x, 626, a * dir, l, 18, 3, '#b8bec7')));
      return o;
    };
    s += wingRow(342, 1) + wingRow(458, -1);
    // щит
    const shield = 'M326,556 L474,556 L474,650 C474,702 438,732 400,756 C362,732 326,702 326,650 Z';
    s += G('#2f4f8f', shape(shield)) + G('#b3261e', shape('M340,570 L460,570 L460,648 C460,692 430,718 400,738 C370,718 340,692 340,648 Z'));
    s += `<text data-c="#e8b923" x="400" y="680" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="74" font-weight="bold" stroke-width="3">IV</text>`;
    s += star4(400, 590, 10);
    // підвіконня
    s += G('#8a8378', `<rect x="140" y="880" width="520" height="90"/>`);
    for (let i = 0; i < 5; i++) {
      const x = 192 + i * 104;
      s += G('#7b4fa0', shape(`M${x},893 C${x + 10},905 ${x + 18},915 ${x + 28},925 C${x + 18},935 ${x + 10},945 ${x},957 C${x - 10},945 ${x - 18},935 ${x - 28},925 C${x - 18},915 ${x - 10},905 ${x},893 Z`)) + G('#e8b923', circle(x, 925, 7));
    }
    s += thin(line('M140,890 L660,890 M140,960 L660,960'));
    return P.svg(s, '#3b3045');
  }

  // контур: прибираємо фрагменти «лише для зразка»; зразок: data-c → fill
  const lineArt = (svg) => svg.replace(/<!--R-->[\s\S]*?<!--\/R-->/g, '');
  const refArt = (svg) => svg.replace(/<!--\/?R-->/g, '').replace(/ data-c="/g, ' fill="');
  const page = (id, title, subtitle, fn) => { const raw = fn(); return { id, v: 2, title, subtitle, svg: lineArt(raw), ref: refArt(raw) }; };

  window.FW_PAGES = [
    // растрові сторінки, згенеровані в Canva (лише вільний режим — без кольорового зразка)
    { id: 'dragons', v: 1, title: 'Дракон і маля', subtitle: 'Чорний дракон оберігає маленького дракончика', src: 'img/pages/dragons.png' },
    { id: 'art-tairn', v: 1, title: 'Чорний дракон', subtitle: 'Голова дракона під місяцем', src: 'img/pages/art-tairn.png' },
    { id: 'art-andarna', v: 1, title: 'Золота драконка', subtitle: 'Маля з пір’ястим хвостом на лузі', src: 'img/pages/art-andarna.png' },
    { id: 'art-basgiath', v: 1, title: 'Фортеця на скелі', subtitle: 'Військовий коледж і дракони в небі', src: 'img/pages/art-basgiath.png' },
    { id: 'art-parapet', v: 1, title: 'Міст над прірвою', subtitle: 'Вузький парапет під вітром і дощем', src: 'img/pages/art-parapet.png' },
    { id: 'art-flight', v: 1, title: 'Політ вершниці', subtitle: 'Дракон із вершницею над горами', src: 'img/pages/art-flight.png' },
    { id: 'art-daggers', v: 1, title: 'Три кинджали', subtitle: 'Гравійовані клинки в орнаменті', src: 'img/pages/art-daggers.png' },
    { id: 'art-mandala', v: 1, title: 'Мандала ока', subtitle: 'Око дракона в колі з пір’я та луски', src: 'img/pages/art-mandala.png' },
    { id: 'art-glass', v: 1, title: 'Готичний вітраж', subtitle: 'Щит IV з крилами у стрілчастому вікні', src: 'img/pages/art-glass.png' },
    page('tairn', 'Тейрн', 'Чорний дракон під повним місяцем', tairn),
    page('andarna', 'Андарна', 'Маленька драконка з пір’ястим хвостом', andarna),
    page('basgiath', 'Басгіат', 'Військовий коледж на скелі', basgiath),
    page('parapet', 'Парапет', 'Вузький міст над прірвою', parapet),
    page('daggers', 'Кинджали', 'Зброя вершниці та «Четверте крило»', daggers),
    page('mandala', 'Око дракона', 'Мандала з пір’ям і лускою', mandala),
    page('flight', 'Політ', 'Вершниця на драконі над горами', flight),
    page('glass', 'Вітраж', 'Емблема крила у стрілчастому вікні', glass),
  ];
})();
