/* Перетворення фото на контурну розмальовку (усе відбувається в браузері).
 *
 * Конвеєр (робоча роздільність — половина сторінки, 500×625):
 *  1. Фільтр Кувахари (2 проходи) — згладжує текстури, але зберігає межі об'єктів.
 *  2. Сегментація за графом у просторі Lab: межі там, де локальний контраст
 *     різкий (зіниця на оці), а плавні переходи (тіні на хутрі) зливаються.
 *  3. Злиття дрібних і вузьких ділянок (прибирає «шум» та подвійні лінії).
 *  4. Згладжування меж: маска кожної ділянки розмивається та масштабується до
 *     повної роздільності, перемагає найсильніша — виходять плавні криві.
 *  5. Контури однакової товщини зі згладженими краями.
 *  6. (За бажанням) художні лінії дрібних рис — різниця гаусіанів.
 */
window.FWPhoto = (function () {
  'use strict';
  const W = 1000, H = 1250, FRAME = 25;
  const S = 2;                       // коефіцієнт зменшення для обробки
  const w = W / S, h = H / S, n = w * h;

  /* ---------- допоміжні ---------- */
  function boxBlur(src, bw, bh, r, passes) {
    if (r < 1) return src;
    const tmp = new Float32Array(src.length);
    const k = 1 / (2 * r + 1);
    for (let p = 0; p < passes; p++) {
      for (let y = 0; y < bh; y++) {
        const row = y * bw;
        let acc = 0;
        for (let x = -r; x <= r; x++) acc += src[row + Math.min(bw - 1, Math.max(0, x))];
        for (let x = 0; x < bw; x++) {
          tmp[row + x] = acc * k;
          acc += src[row + Math.min(bw - 1, x + r + 1)] - src[row + Math.max(0, x - r)];
        }
      }
      for (let x = 0; x < bw; x++) {
        let acc = 0;
        for (let y = -r; y <= r; y++) acc += tmp[Math.min(bh - 1, Math.max(0, y)) * bw + x];
        for (let y = 0; y < bh; y++) {
          src[y * bw + x] = acc * k;
          acc += tmp[Math.min(bh - 1, y + r + 1) * bw + x] - tmp[Math.max(0, y - r) * bw + x];
        }
      }
    }
    return src;
  }

  function sat(a) {
    const W1 = w + 1, s = new Float64Array(W1 * (h + 1));
    for (let y = 0; y < h; y++) {
      let row = 0;
      for (let x = 0; x < w; x++) {
        row += a[y * w + x];
        s[(y + 1) * W1 + x + 1] = s[y * W1 + x + 1] + row;
      }
    }
    return s;
  }

  // Фільтр Кувахари: для кожного пікселя береться середній колір того з
  // чотирьох квадрантів, де яскравість найрівномірніша.
  function kuwahara(R, G, B, r) {
    const L = new Float32Array(n), L2 = new Float32Array(n);
    for (let i = 0; i < n; i++) { L[i] = R[i] * 0.299 + G[i] * 0.587 + B[i] * 0.114; L2[i] = L[i] * L[i]; }
    const sL = sat(L), sL2 = sat(L2), sR = sat(R), sG = sat(G), sB = sat(B);
    const W1 = w + 1;
    const box = (s, x0, y0, x1, y1) => s[(y1 + 1) * W1 + x1 + 1] - s[y0 * W1 + x1 + 1] - s[(y1 + 1) * W1 + x0] + s[y0 * W1 + x0];
    const oR = new Float32Array(n), oG = new Float32Array(n), oB = new Float32Array(n);
    for (let y = 0; y < h; y++) {
      const ya = Math.max(0, y - r), yb = Math.min(h - 1, y + r);
      for (let x = 0; x < w; x++) {
        const xa = Math.max(0, x - r), xb = Math.min(w - 1, x + r);
        let bv = Infinity, bx0 = 0, by0 = 0, bx1 = 0, by1 = 0;
        for (let j = 0; j < 4; j++) {
          const x0 = j & 1 ? x : xa, x1 = j & 1 ? xb : x;
          const y0 = j & 2 ? y : ya, y1 = j & 2 ? yb : y;
          const cnt = (x1 - x0 + 1) * (y1 - y0 + 1);
          const m = box(sL, x0, y0, x1, y1) / cnt;
          const v = box(sL2, x0, y0, x1, y1) / cnt - m * m;
          if (v < bv) { bv = v; bx0 = x0; by0 = y0; bx1 = x1; by1 = y1; }
        }
        const cnt = (bx1 - bx0 + 1) * (by1 - by0 + 1);
        const i = y * w + x;
        oR[i] = box(sR, bx0, by0, bx1, by1) / cnt;
        oG[i] = box(sG, bx0, by0, bx1, by1) / cnt;
        oB[i] = box(sB, bx0, by0, bx1, by1) / cnt;
      }
    }
    R.set(oR); G.set(oG); B.set(oB);
  }

  function toLab(R, G, B) {
    const lin = new Float32Array(256);
    for (let i = 0; i < 256; i++) { const c = i / 255; lin[i] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
    const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
    const cl = (v) => lin[Math.max(0, Math.min(255, Math.round(v)))];
    const Lc = new Float32Array(n), Ac = new Float32Array(n), Bc = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const r = cl(R[i]), g = cl(G[i]), b = cl(B[i]);
      const X = (r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.95047;
      const Y = r * 0.2126 + g * 0.7152 + b * 0.0722;
      const Z = (r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.08883;
      const fx = f(X), fy = f(Y), fz = f(Z);
      Lc[i] = 116 * fy - 16; Ac[i] = 500 * (fx - fy); Bc[i] = 200 * (fy - fz);
    }
    return [Lc, Ac, Bc];
  }

  // Сегментація за графом (Felzenszwalb–Huttenlocher): сусідні пікселі
  // об'єднуються, доки різниця між ними менша за внутрішню мінливість ділянки.
  function segment(C, inside, k, minSize) {
    const [A, B, Cc] = C;
    const BINS = 4096, SCALE = 20;            // відстані Lab 0..~200 → кошики
    const eA = new Int32Array(n * 4), eB = new Int32Array(n * 4), eW = new Uint16Array(n * 4);
    let m = 0;
    const add = (i, j) => {
      if (inside[i] !== inside[j]) return;
      let wv = 0;
      if (inside[i]) {
        const a = A[i] - A[j], b = B[i] - B[j], c = Cc[i] - Cc[j];
        wv = Math.min(BINS - 1, Math.round(Math.sqrt(a * a * 1.5 + b * b + c * c) * SCALE));
      }
      eA[m] = i; eB[m] = j; eW[m] = wv; m++;
    };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (x < w - 1) add(i, i + 1);
      if (y < h - 1) {
        add(i, i + w);
        if (x < w - 1) add(i, i + w + 1);
        if (x > 0) add(i, i + w - 1);
      }
    }
    // сортування підрахунком
    const cnt = new Int32Array(BINS + 1);
    for (let e = 0; e < m; e++) cnt[eW[e] + 1]++;
    for (let b = 0; b < BINS; b++) cnt[b + 1] += cnt[b];
    const order = new Int32Array(m);
    for (let e = 0; e < m; e++) order[cnt[eW[e]]++] = e;

    const parent = new Int32Array(n), size = new Int32Array(n).fill(1), intD = new Float32Array(n);
    for (let i = 0; i < n; i++) parent[i] = i;
    const find = (x) => { while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; } return x; };
    const union = (a, b, wv) => {
      if (size[a] < size[b]) { const t = a; a = b; b = t; }
      parent[b] = a; size[a] += size[b]; intD[a] = wv;
      return a;
    };
    for (let t = 0; t < m; t++) {
      const e = order[t];
      const a = find(eA[e]), b = find(eB[e]);
      if (a === b) continue;
      const wv = eW[e] / SCALE;
      if (wv <= Math.min(intD[a] + k / size[a], intD[b] + k / size[b])) union(a, b, wv);
    }
    for (let t = 0; t < m; t++) {                 // дрібні ділянки — до сусіда
      const e = order[t];
      const a = find(eA[e]), b = find(eB[e]);
      if (a !== b && (size[a] < minSize || size[b] < minSize)) union(a, b, eW[e] / SCALE);
    }
    const id = new Int32Array(n).fill(-1), lab = new Int32Array(n);
    let next = 0;
    for (let i = 0; i < n; i++) {
      const r = find(i);
      if (id[r] < 0) id[r] = next++;
      lab[i] = id[r];
    }
    return lab;
  }

  // Художні лінії дрібних рис (очі, ніс, рот): різниця гаусіанів яскравості.
  // Темні вузькі риси дають від'ємний відгук — їх і малюємо.
  function dogLines(R, G, B, inside, level) {
    const L1 = new Float32Array(n);
    for (let i = 0; i < n; i++) L1[i] = R[i] * 0.299 + G[i] * 0.587 + B[i] * 0.114;
    const L2 = new Float32Array(L1);
    boxBlur(L1, w, h, 1, 2);
    boxBlur(L2, w, h, 3, 3);
    const thr = [0, 14, 9, 6][level];
    const mask = new Uint8Array(n);
    const E = 6;                              // не біля краю фото — там хибні лінії
    for (let y = E; y < h - E; y++) for (let x = E; x < w - E; x++) {
      const i = y * w + x;
      if (inside[i] && inside[i - E] && inside[i + E] && inside[i - E * w] && inside[i + E * w] && L1[i] - L2[i] < -thr) mask[i] = 1;
    }
    // прибираємо крапки та короткі риски
    const minLen = [0, 60, 40, 25][level];
    const seen = new Uint8Array(n), stack = new Int32Array(n), buf = new Int32Array(n);
    for (let s0 = 0; s0 < n; s0++) {
      if (!mask[s0] || seen[s0]) continue;
      let sp = 0, cnt = 0;
      stack[sp++] = s0; seen[s0] = 1;
      while (sp) {
        const i = stack[--sp]; buf[cnt++] = i;
        const x = i % w;
        for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) {
          if (j >= 0 && j < n && mask[j] && !seen[j]) { seen[j] = 1; stack[sp++] = j; }
        }
      }
      if (cnt < minLen) for (let k = 0; k < cnt; k++) mask[buf[k]] = 0;
    }
    return mask;
  }

  function components(lab) {
    const comp = new Int32Array(n).fill(-1), stack = new Int32Array(n);
    const sizes = [];
    let count = 0;
    for (let s = 0; s < n; s++) {
      if (comp[s] >= 0) continue;
      const L = lab[s];
      let sp = 0, size = 0;
      stack[sp++] = s; comp[s] = count;
      while (sp) {
        const i = stack[--sp]; size++;
        const x = i % w;
        if (x > 0 && comp[i - 1] < 0 && lab[i - 1] === L) { comp[i - 1] = count; stack[sp++] = i - 1; }
        if (x < w - 1 && comp[i + 1] < 0 && lab[i + 1] === L) { comp[i + 1] = count; stack[sp++] = i + 1; }
        if (i >= w && comp[i - w] < 0 && lab[i - w] === L) { comp[i - w] = count; stack[sp++] = i - w; }
        if (i < n - w && comp[i + w] < 0 && lab[i + w] === L) { comp[i + w] = count; stack[sp++] = i + w; }
      }
      sizes.push(size); count++;
    }
    return { comp, sizes, count };
  }

  // Зливає дрібні та вузькі (смужки → подвійні лінії) ділянки з найбільшим сусідом.
  function mergeRegions(lab, inside, minArea, thin) {
    for (let iter = 0; iter < 6; iter++) {
      const { comp, sizes, count } = components(lab);
      const perim = new Int32Array(count);
      for (let i = 0; i < n; i++) {
        const x = i % w;
        if (x < w - 1 && comp[i] !== comp[i + 1]) { perim[comp[i]]++; perim[comp[i + 1]]++; }
        if (i < n - w && comp[i] !== comp[i + w]) { perim[comp[i]]++; perim[comp[i + w]]++; }
      }
      const bad = new Uint8Array(count);
      for (let c = 0; c < count; c++) bad[c] = sizes[c] < minArea || sizes[c] < perim[c] * thin ? 1 : 0;
      const target = new Int32Array(count).fill(-1), tSize = new Int32Array(count);
      const look = (i, j) => {
        const a = comp[i], b = comp[j];
        if (a === b || !inside[i] || !inside[j]) return;
        if (bad[a] && sizes[b] > tSize[a]) { tSize[a] = sizes[b]; target[a] = lab[j]; }
        if (bad[b] && sizes[a] > tSize[b]) { tSize[b] = sizes[a]; target[b] = lab[i]; }
      };
      for (let i = 0; i < n; i++) {
        if ((i % w) < w - 1) look(i, i + 1);
        if (i < n - w) look(i, i + w);
      }
      let any = false;
      for (let i = 0; i < n; i++) {
        const t = target[comp[i]];
        if (t >= 0 && lab[i] !== t) { lab[i] = t; any = true; }
      }
      if (!any) break;
    }
  }

  // Плавні межі: розмита маска кожної ділянки (у межах її рамки), білінійно
  // збільшена до повної роздільності; у кожному пікселі перемагає найсильніша.
  function smoothUpscale(lab, r) {
    let count = 0;
    for (let i = 0; i < n; i++) if (lab[i] >= count) count = lab[i] + 1;
    const bx0 = new Int32Array(count).fill(w), by0 = new Int32Array(count).fill(h), bx1 = new Int32Array(count), by1 = new Int32Array(count);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const L = lab[y * w + x];
      if (x < bx0[L]) bx0[L] = x; if (x > bx1[L]) bx1[L] = x;
      if (y < by0[L]) by0[L] = y; if (y > by1[L]) by1[L] = y;
    }
    const bestV = new Float32Array(W * H).fill(-1);
    const out = new Int32Array(W * H);
    const pad = r * 2 + 2;
    for (let L = 0; L < count; L++) {
      const ax = Math.max(0, bx0[L] - pad), ay = Math.max(0, by0[L] - pad);
      const bxe = Math.min(w - 1, bx1[L] + pad), bye = Math.min(h - 1, by1[L] + pad);
      const lw = bxe - ax + 1, lh = bye - ay + 1;
      if (lw <= 0 || lh <= 0) continue;
      const m = new Float32Array(lw * lh);
      for (let y = 0; y < lh; y++) for (let x = 0; x < lw; x++) m[y * lw + x] = lab[(y + ay) * w + x + ax] === L ? 1 : 0;
      boxBlur(m, lw, lh, r, 2);
      const X0 = ax * S, Y0 = ay * S, X1 = (bxe + 1) * S, Y1 = (bye + 1) * S;
      for (let Y = Y0; Y < Y1; Y++) {
        const fy = Math.min(lh - 1, Math.max(0, (Y + 0.5) / S - 0.5 - ay));
        const yy = fy | 0, r0 = yy * lw, r1 = Math.min(lh - 1, yy + 1) * lw, ty = fy - yy;
        for (let X = X0; X < X1; X++) {
          const fx = Math.min(lw - 1, Math.max(0, (X + 0.5) / S - 0.5 - ax));
          const xx = fx | 0, x2 = Math.min(lw - 1, xx + 1), tx = fx - xx;
          const a = m[r0 + xx] + (m[r0 + x2] - m[r0 + xx]) * tx;
          const b = m[r1 + xx] + (m[r1 + x2] - m[r1 + xx]) * tx;
          const v = a + (b - a) * ty;
          const I = Y * W + X;
          if (v > bestV[I]) { bestV[I] = v; out[I] = L; }
        }
      }
    }
    return out;
  }

  /**
   * @param {CanvasImageSource} img
   * @param {{detail:number, smooth:number, thickness:number, lines:number, cover:boolean}} o
   * @returns {HTMLCanvasElement} контурне зображення W×H
   */
  function toLineArt(img, o) {
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    const ctx = cv.getContext('2d', { willReadFrequently: true });
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, w, h);

    const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
    const F = FRAME / S, bw = w - F * 2, bh = h - F * 2;
    const sc = o.cover ? Math.max(bw / iw, bh / ih) : Math.min(bw / iw, bh / ih);
    const dw = iw * sc, dh = ih * sc;
    const ox = (w - dw) / 2, oy = (h - dh) / 2;
    ctx.save();
    ctx.beginPath(); ctx.rect(F, F, bw, bh); ctx.clip();
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, ox, oy, dw, dh);
    ctx.restore();
    const x0 = Math.ceil(Math.max(ox, F)), y0 = Math.ceil(Math.max(oy, F));
    const x1 = Math.floor(Math.min(ox + dw, w - F)), y1 = Math.floor(Math.min(oy + dh, h - F));

    const d = ctx.getImageData(0, 0, w, h).data;
    const R = new Float32Array(n), G = new Float32Array(n), B = new Float32Array(n);
    for (let i = 0, p = 0; i < n; i++, p += 4) { R[i] = d[p]; G[i] = d[p + 1]; B[i] = d[p + 2]; }

    // 1. згладжування зі збереженням меж
    const kr = 1 + o.smooth;               // 2..9
    kuwahara(R, G, B, kr);
    kuwahara(R, G, B, Math.max(2, kr >> 1));

    // 2. сегментація в Lab
    const lab3 = toLab(R, G, B);
    const inside = new Uint8Array(n);
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) inside[y * w + x] = 1;
    const lvl = Math.min(5, Math.max(1, o.detail | 0)) - 1;
    const kParam = [2600, 1500, 850, 480, 260][lvl];
    const minSize = [700, 420, 240, 130, 70][lvl];
    const lab = segment(lab3, inside, kParam, minSize);

    // 3. прибираємо вузькі смужки (вони дають подвійні лінії)
    mergeRegions(lab, inside, minSize, 1.7);
    const lines = o.lines ? dogLines(R, G, B, inside, Math.min(3, o.lines)) : null;

    // 4. плавні межі на повній роздільності
    const full = smoothUpscale(lab, 2);

    // 5. контури
    const N = W * H;
    const edge = new Uint8Array(N);
    for (let i = 0; i < N; i++) {
      const x = i % W;
      if ((x < W - 1 && full[i] !== full[i + 1]) || (i < N - W && full[i] !== full[i + W])) edge[i] = 1;
    }
    const rad = [1.1, 1.7, 2.4][(o.thickness || 2) - 1];
    const offs = [];
    const R2 = Math.ceil(rad);
    for (let dy = -R2; dy <= R2 + 1; dy++) for (let dx = -R2; dx <= R2 + 1; dx++) {
      if ((dx - 0.5) * (dx - 0.5) + (dy - 0.5) * (dy - 0.5) <= rad * rad) offs.push(dy * W + dx);
    }
    const ink = new Float32Array(N);
    for (let y = R2; y < H - R2 - 1; y++) {
      for (let x = R2; x < W - R2 - 1; x++) {
        const i = y * W + x;
        if (edge[i]) for (const o2 of offs) ink[i + o2] = 1;
      }
    }
    if (lines) {
      // додаткові лінії: розмиваємо маску та збільшуємо — краї виходять плавними
      const lm = new Float32Array(n);
      for (let i = 0; i < n; i++) lm[i] = lines[i];
      boxBlur(lm, w, h, 1, 1);
      for (let Y = 0; Y < H; Y++) {
        const fy = Math.min(h - 1, Math.max(0, (Y + 0.5) / S - 0.5));
        const yy = fy | 0, r0 = yy * w, r1 = Math.min(h - 1, yy + 1) * w, ty = fy - yy;
        for (let X = 0; X < W; X++) {
          const fx = Math.min(w - 1, Math.max(0, (X + 0.5) / S - 0.5));
          const xx = fx | 0, x2 = Math.min(w - 1, xx + 1), tx = fx - xx;
          const a = lm[r0 + xx] + (lm[r0 + x2] - lm[r0 + xx]) * tx;
          const b = lm[r1 + xx] + (lm[r1 + x2] - lm[r1 + xx]) * tx;
          if (a + (b - a) * ty > 0.42) ink[Y * W + X] = 1;
        }
      }
    }
    boxBlur(ink, W, H, 1, 1);             // згладжені краї ліній

    const outCv = document.createElement('canvas');
    outCv.width = W; outCv.height = H;
    const octx = outCv.getContext('2d');
    const out = octx.createImageData(W, H);
    const od = out.data;
    for (let i = 0, p = 0; i < N; i++, p += 4) {
      const v = Math.min(1, ink[i] * 1.25);
      od[p] = od[p + 1] = od[p + 2] = Math.round(255 - 238 * v);
      od[p + 3] = 255;
    }
    octx.putImageData(out, 0, 0);
    octx.strokeStyle = '#111';
    octx.lineWidth = 5;
    octx.strokeRect(FRAME, FRAME, W - FRAME * 2, H - FRAME * 2);

    // 6. кольоровий зразок для режиму «За номерами»: середній колір кожної ділянки
    let cnt = 0;
    for (let i = 0; i < n; i++) if (lab[i] >= cnt) cnt = lab[i] + 1;
    const sum = new Float64Array(cnt * 4);
    for (let i = 0; i < n; i++) { const k = lab[i] * 4; sum[k] += R[i]; sum[k + 1] += G[i]; sum[k + 2] += B[i]; sum[k + 3]++; }
    const refCv = document.createElement('canvas');
    refCv.width = W; refCv.height = H;
    const rctx = refCv.getContext('2d');
    const rimg = rctx.createImageData(W, H), rd = rimg.data;
    for (let i = 0, p = 0; i < N; i++, p += 4) {
      const k = full[i] * 4, c = sum[k + 3] || 1;
      rd[p] = sum[k] / c; rd[p + 1] = sum[k + 1] / c; rd[p + 2] = sum[k + 2] / c; rd[p + 3] = 255;
    }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (x < FRAME || y < FRAME || x >= W - FRAME || y >= H - FRAME) { const p = (y * W + x) * 4; rd[p] = rd[p + 1] = rd[p + 2] = 255; }
    }
    rctx.putImageData(rimg, 0, 0);
    outCv.ref = refCv;
    return outCv;
  }

  return { toLineArt, W, H };
})();
