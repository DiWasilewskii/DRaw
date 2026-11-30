/* Перетворення фото на контурну розмальовку (усе відбувається в браузері).
 * Алгоритм: розмиття → квантування кольорів (k-means) → згладжування меж
 * (мажоритарний фільтр) → злиття дрібних ділянок → контури між ділянками.
 * Так виходять замкнені області, які зручно заливати.
 */
window.FWPhoto = (function () {
  'use strict';
  const W = 1000, H = 1250, FRAME = 25;

  function blurChannel(src, w, h, r) {
    const tmp = new Float32Array(src.length);
    const k = 1 / (2 * r + 1);
    for (let y = 0; y < h; y++) {
      const row = y * w;
      let acc = 0;
      for (let x = -r; x <= r; x++) acc += src[row + Math.min(w - 1, Math.max(0, x))];
      for (let x = 0; x < w; x++) {
        tmp[row + x] = acc * k;
        acc += src[row + Math.min(w - 1, x + r + 1)] - src[row + Math.max(0, x - r)];
      }
    }
    for (let x = 0; x < w; x++) {
      let acc = 0;
      for (let y = -r; y <= r; y++) acc += tmp[Math.min(h - 1, Math.max(0, y)) * w + x];
      for (let y = 0; y < h; y++) {
        src[y * w + x] = acc * k;
        acc += tmp[Math.min(h - 1, y + r + 1) * w + x] - tmp[Math.max(0, y - r) * w + x];
      }
    }
  }

  function kmeans(R, G, B, idx, k) {
    const step = Math.max(1, Math.floor(idx.length / 40000));
    const samp = [];
    for (let s = 0; s < idx.length; s += step) samp.push(idx[s]);
    samp.sort((a, b) => (R[a] * 3 + G[a] * 6 + B[a]) - (R[b] * 3 + G[b] * 6 + B[b]));
    const c = [];
    for (let j = 0; j < k; j++) {
      const i = samp[Math.floor(((j + 0.5) / k) * samp.length)];
      c.push([R[i], G[i], B[i]]);
    }
    for (let it = 0; it < 10; it++) {
      const sum = c.map(() => [0, 0, 0, 0]);
      for (const i of samp) {
        let best = 0, bd = Infinity;
        for (let j = 0; j < k; j++) {
          const dr = R[i] - c[j][0], dg = G[i] - c[j][1], db = B[i] - c[j][2];
          const d = dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11;
          if (d < bd) { bd = d; best = j; }
        }
        const s = sum[best]; s[0] += R[i]; s[1] += G[i]; s[2] += B[i]; s[3]++;
      }
      for (let j = 0; j < k; j++) if (sum[j][3]) c[j] = [sum[j][0] / sum[j][3], sum[j][1] / sum[j][3], sum[j][2] / sum[j][3]];
    }
    return c;
  }

  function modeFilter(lab, w, h, K) {
    const out = new Uint8Array(lab);
    const cnt = new Uint8Array(256);
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const i = y * w + x;
        let best = lab[i], bc = 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const l = lab[i + dy * w + dx];
          if (++cnt[l] > bc) { bc = cnt[l]; best = l; }
        }
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) cnt[lab[i + dy * w + dx]] = 0;
        if (bc >= 5) out[i] = best;
      }
    }
    return out;
  }

  function components(lab, w, h) {
    const n = w * h, comp = new Int32Array(n).fill(-1), stack = new Int32Array(n);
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

  function mergeSmall(lab, w, h, minArea) {
    for (let iter = 0; iter < 4; iter++) {
      const { comp, sizes, count } = components(lab, w, h);
      const target = new Int16Array(count).fill(-1), tSize = new Int32Array(count);
      let any = false;
      const n = w * h;
      const look = (i, j) => {
        const a = comp[i], b = comp[j];
        if (a === b) return;
        if (lab[i] === 255 || lab[j] === 255) return; // поля навколо фото не зливаємо
        if (sizes[a] < minArea && sizes[b] > tSize[a]) { tSize[a] = sizes[b]; target[a] = lab[j]; }
        if (sizes[b] < minArea && sizes[a] > tSize[b]) { tSize[b] = sizes[a]; target[b] = lab[i]; }
      };
      for (let i = 0; i < n; i++) {
        if ((i % w) < w - 1) look(i, i + 1);
        if (i < n - w) look(i, i + w);
      }
      for (let i = 0; i < n; i++) {
        const t = target[comp[i]];
        if (t >= 0) { lab[i] = t; any = true; }
      }
      if (!any) break;
    }
  }

  /**
   * @param {CanvasImageSource} img
   * @param {{colors:number, smooth:number, detail:number, cover:boolean}} o
   * @returns {HTMLCanvasElement} контурне зображення W×H
   */
  function toLineArt(img, o) {
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d', { willReadFrequently: true });
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, W, H);

    const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
    const bw = W - FRAME * 2, bh = H - FRAME * 2;
    const sc = o.cover ? Math.max(bw / iw, bh / ih) : Math.min(bw / iw, bh / ih);
    const dw = Math.round(iw * sc), dh = Math.round(ih * sc);
    const ox = Math.round((W - dw) / 2), oy = Math.round((H - dh) / 2);
    ctx.save();
    ctx.beginPath();
    ctx.rect(FRAME, FRAME, bw, bh);
    ctx.clip();
    ctx.drawImage(img, ox, oy, dw, dh);
    ctx.restore();
    // видима частина фото (обрізана рамкою)
    const x0 = Math.max(ox, FRAME), y0 = Math.max(oy, FRAME);
    const x1 = Math.min(ox + dw, W - FRAME), y1 = Math.min(oy + dh, H - FRAME);

    const d = ctx.getImageData(0, 0, W, H).data;
    const n = W * H;
    const R = new Float32Array(n), G = new Float32Array(n), B = new Float32Array(n);
    for (let i = 0, p = 0; i < n; i++, p += 4) { R[i] = d[p]; G[i] = d[p + 1]; B[i] = d[p + 2]; }
    for (let pass = 0; pass < 2; pass++) [R, G, B].forEach((ch) => blurChannel(ch, W, H, o.smooth));

    const inside = new Uint8Array(n);
    const idx = [];
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { inside[y * W + x] = 1; idx.push(y * W + x); }

    const k = o.colors;
    const c = kmeans(R, G, B, idx, k);
    let lab = new Uint8Array(n).fill(255);
    for (const i of idx) {
      let best = 0, bd = Infinity;
      for (let j = 0; j < k; j++) {
        const dr = R[i] - c[j][0], dg = G[i] - c[j][1], db = B[i] - c[j][2];
        const dd = dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11;
        if (dd < bd) { bd = dd; best = j; }
      }
      lab[i] = best;
    }
    lab = modeFilter(lab, W, H, k);
    lab = modeFilter(lab, W, H, k);
    for (let i = 0; i < n; i++) if (!inside[i]) lab[i] = 255;       // поля навколо фото — окрема ділянка
    const minArea = [4000, 1800, 800, 350, 140][o.detail - 1] || 800;
    mergeSmall(lab, W, H, minArea);
    for (let i = 0; i < n; i++) if (!inside[i]) lab[i] = 255;

    // контури між ділянками, потовщені до ~4 px
    const edge = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      const x = i % W;
      if ((x < W - 1 && lab[i] !== lab[i + 1]) || (i < n - W && lab[i] !== lab[i + W])) edge[i] = 1;
    }
    const out = ctx.createImageData(W, H);
    const od = out.data;
    od.fill(255);
    for (let i = 0; i < n; i++) {
      if (!edge[i]) continue;
      const x = i % W, y = (i / W) | 0;
      for (let dy = -1; dy <= 2; dy++) for (let dx = -1; dx <= 2; dx++) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const p = (ny * W + nx) * 4;
        od[p] = od[p + 1] = od[p + 2] = 17;
      }
    }
    ctx.putImageData(out, 0, 0);
    ctx.strokeStyle = '#111';
    ctx.lineWidth = 5;
    ctx.strokeRect(FRAME, FRAME, W - FRAME * 2, H - FRAME * 2);
    return cv;
  }

  return { toLineArt, W, H };
})();
