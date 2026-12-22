/* Редактор розмальовок: заливка, пензель, гумка, скасування, автозбереження. */
(function () {
  'use strict';

  const W = 1000, H = 1250;           // внутрішня роздільність полотна (4:5)
  const LS = 2.5;                      // контур і номери малюються у 2,5 раза детальніше — чіткі при наближенні
  const LW = W * LS, LH = H * LS;
  const WALL_LUMA = 170;               // пікселі, темніші за це, вважаються контуром
  const MAX_HISTORY = 12;
  const STORE = 'fw4:';

  const PALETTE = [
    ['#ffffff', 'Білий'], ['#d9dde3', 'Перламутр'], ['#b8bec7', 'Срібний'], ['#8b919c', 'Сталь'],
    ['#5a5e6b', 'Графіт'], ['#2b2b33', 'Чорний, як Тейрн'], ['#2f3a54', 'Синьо-чорний'], ['#42374f', 'Фіолетово-чорний'],
    ['#5e1f2a', 'Вино'], ['#b3261e', 'Багряний'], ['#e53935', 'Червоний'], ['#f26b5b', 'Кораловий'],
    ['#e9a4a0', 'Рожевий'], ['#f7c6d0', 'Пелюстка'], ['#ec6f9e', 'Яскраво-рожевий'], ['#c2347a', 'Малиновий'],
    ['#8e2a6b', 'Сливовий'], ['#7b4fa0', 'Фіолетовий'], ['#5b3fa8', 'Аметист'], ['#9a7fe0', 'Бузковий'],
    ['#b9a3d6', 'Лавандовий'], ['#1f2a4d', 'Нічне небо'], ['#2f4f8f', 'Темно-синій'], ['#2f6fdb', 'Сапфір'],
    ['#5b6c8f', 'Сутінки'], ['#4fa8e8', 'Блакитний'], ['#8ec5e8', 'Небесний'], ['#c9e6f5', 'Крига'],
    ['#1f6f7a', 'Морська глибина'], ['#2a9d8f', 'Бірюзовий'], ['#6fd3c0', 'М’ятний'], ['#1f4d33', 'Ялиновий'],
    ['#3f7d3a', 'Зелений'], ['#5fae3c', 'Трав’яний'], ['#8fc06b', 'Світло-зелений'], ['#c5d94a', 'Лайм'],
    ['#7d7a35', 'Оливковий'], ['#fff0a0', 'Лимонний'], ['#f2d16b', 'Сонячний'], ['#e8b923', 'Золото Андарни'],
    ['#f5a623', 'Бурштин'], ['#e07a1f', 'Помаранчевий'], ['#c4511d', 'Іржа'], ['#c9963b', 'Бронза'],
    ['#f6e7c8', 'Пергамент'], ['#f0c8a0', 'Персиковий'], ['#d9c49a', 'Пісок'], ['#b08a5e', 'Дерево'],
    ['#7a4b2a', 'Коричневий'], ['#4a3b2a', 'Шкіра'], ['#8a8378', 'Камінь'], ['#5c5650', 'Скеля'],
  ];

  const PAGES = window.FW_PAGES || [];
  const $ = (s) => document.querySelector(s);

  const galleryView = $('#gallery-view'), editorView = $('#editor-view'), photoView = $('#photo-view');
  const galleryEl = $('#gallery'), myGalleryEl = $('#my-gallery');
  const wrap = $('#canvas-wrap'), stage = $('#stage');
  const colorCv = $('#color-layer'), lineCv = $('#line-layer'), numCv = $('#num-layer');
  const nctx = numCv.getContext('2d');
  numCv.width = LW; numCv.height = LH;
  nctx.scale(LS, LS);                  // далі номери ставимо в координатах W×H
  const cctx = colorCv.getContext('2d', { willReadFrequently: true });
  const lctx = lineCv.getContext('2d');
  colorCv.width = W; colorCv.height = H;
  lineCv.width = LW; lineCv.height = LH;
  lctx.imageSmoothingQuality = 'high';

  const state = {
    page: null, tool: 'fill', color: '#e8b923', size: 20, zoom: 1,
    undo: [], redo: [], wall: null, drawing: false, last: null, pan: null, saveTimer: 0,
    mode: 'free', pbn: null, num: 0, doneShown: false,
  };

  /* ---------- утиліти ---------- */
  const svgUrl = (svg) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  const loadImg = (src) => new Promise((res, rej) => {
    const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src;
  });
  const store = {
    get(k) { try { return localStorage.getItem(STORE + k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(STORE + k, v); return true; } catch (e) { return false; } },
    del(k) { try { localStorage.removeItem(STORE + k); } catch (e) { /* ignore */ } },
  };
  function hexToRgb(hex) {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  /* ---------- власні розмальовки з фото ---------- */
  function loadCustom() {
    try { return JSON.parse(store.get('custom') || '[]'); } catch (e) { return []; }
  }
  function saveCustom(list) { return store.set('custom', JSON.stringify(list)); }
  // ключ збереження прогресу; v — версія малюнка (нова версія → чистий аркуш)
  const saveKey = (p) => (p.v ? p.id + '@' + p.v : p.id);
  const lineSrc = (p) => (p.svg ? svgUrl(p.svg) : p.src);
  const findPage = (id) => PAGES.find((p) => p.id === id) || loadCustom().find((p) => p.id === id);
  const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ---------- галерея ---------- */
  function card(p, custom) {
    const saved = store.get(saveKey(p));
    const a = document.createElement('a');
    a.className = 'card';
    a.href = '#/p/' + p.id;
    a.innerHTML =
      '<div class="thumb">' +
      (saved ? `<img class="fill" alt="" src="${saved}">` : '') +
      `<img class="lines" alt="Розмальовка «${esc(p.title)}»" loading="lazy" src="${lineSrc(p)}">` +
      (saved ? '<span class="badge">Розпочато</span>' : '') +
      '</div>' +
      `<div class="card-body"><h3 class="card-title">${esc(p.title)}</h3><p class="card-sub">${esc(p.subtitle || '')}</p></div>` +
      (custom ? '<button class="del" type="button" title="Видалити" aria-label="Видалити розмальовку">✕</button>' : '');
    if (custom) {
      a.querySelector('.del').addEventListener('click', (e) => {
        e.preventDefault(); e.stopPropagation();
        if (!confirm(`Видалити розмальовку «${p.title}»?`)) return;
        saveCustom(loadCustom().filter((x) => x.id !== p.id));
        store.del(saveKey(p));
        renderGallery();
      });
    }
    return a;
  }

  function renderGallery() {
    myGalleryEl.innerHTML = '';
    const add = document.createElement('a');
    add.className = 'card add-card';
    add.href = '#/new';
    add.innerHTML = '<span class="plus">+</span><h3 class="card-title">Розмальовка з фото</h3><p class="card-sub">Завантажте своє фото — і отримайте контур для розфарбовування</p>';
    myGalleryEl.appendChild(add);
    loadCustom().forEach((p) => myGalleryEl.appendChild(card(p, true)));
    galleryEl.innerHTML = '';
    PAGES.forEach((p) => galleryEl.appendChild(card(p, false)));
  }

  /* ---------- маршрутизація ---------- */
  function route() {
    if (location.hash === '#/new') return showPhoto();
    const m = location.hash.match(/^#\/p\/([\w-]+)/);
    const page = m && findPage(m[1]);
    if (page) openPage(page);
    else showGallery();
  }

  function leaveEditor() {
    document.body.classList.remove('editing');
    if (isFS()) toggleFullscreen(false);
  }

  function showGallery() {
    flushSave();
    leaveEditor();
    state.page = null;
    editorView.hidden = true;
    photoView.hidden = true;
    galleryView.hidden = false;
    document.title = 'Четверте крило — розмальовки';
    renderGallery();
    window.scrollTo(0, 0);
  }

  async function openPage(page) {
    flushSave();
    state.page = page;
    galleryView.hidden = true;
    photoView.hidden = true;
    editorView.hidden = false;
    document.body.classList.add('editing');
    setMenu(false);
    $('#page-title').textContent = page.title;
    document.title = page.title + ' — Четверте крило, розмальовка';
    $('#loading').hidden = false;
    state.undo = []; state.redo = [];
    updateHistoryButtons();
    setZoom(1);

    const lines = await loadImg(lineSrc(page));
    if (state.page !== page) return;
    lctx.fillStyle = '#fff';
    lctx.fillRect(0, 0, LW, LH);
    lctx.drawImage(lines, 0, 0, LW, LH);
    computeWall(lines);

    cctx.globalCompositeOperation = 'source-over';
    cctx.fillStyle = '#fff';
    cctx.fillRect(0, 0, W, H);
    const saved = store.get(saveKey(page));
    if (saved) {
      try {
        const img = await loadImg(saved);
        if (state.page !== page) return;
        cctx.drawImage(img, 0, 0, W, H);
      } catch (e) { /* пошкоджене збереження — починаємо з чистого */ }
    }
    state.pbn = null;
    state.doneShown = false;
    nctx.clearRect(0, 0, W, H);
    $('#mode-numbers').disabled = !page.ref;
    $('#mode-numbers').title = page.ref ? '' : 'Для цієї сторінки немає кольорового зразка';
    if (state.mode === 'numbers' && page.ref) await enterNumbers();
    else applyMode('free', true);
    if (state.page !== page) return;
    $('#loading').hidden = true;
    window.scrollTo(0, 0);
  }

  // межі для заливки рахуємо в роздільності кольорового шару
  function computeWall(lines) {
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const x = cv.getContext('2d', { willReadFrequently: true });
    x.fillStyle = '#fff';
    x.fillRect(0, 0, W, H);
    x.drawImage(lines, 0, 0, W, H);
    const d = x.getImageData(0, 0, W, H).data;
    const wall = new Uint8Array(W * H);
    for (let i = 0, o = 0; i < wall.length; i++, o += 4) {
      wall[i] = (d[o] * 3 + d[o + 1] * 6 + d[o + 2]) / 10 < WALL_LUMA ? 1 : 0;
    }
    state.wall = wall;
  }

  /* ---------- історія ---------- */
  function snapshot() {
    state.undo.push(cctx.getImageData(0, 0, W, H));
    if (state.undo.length > MAX_HISTORY) state.undo.shift();
    state.redo = [];
    updateHistoryButtons();
  }
  function undo() {
    if (!state.undo.length) return;
    state.redo.push(cctx.getImageData(0, 0, W, H));
    cctx.putImageData(state.undo.pop(), 0, 0);
    updateHistoryButtons(); scheduleSave(); refreshNumbers();
  }
  function redo() {
    if (!state.redo.length) return;
    state.undo.push(cctx.getImageData(0, 0, W, H));
    cctx.putImageData(state.redo.pop(), 0, 0);
    updateHistoryButtons(); scheduleSave(); refreshNumbers();
  }
  function updateHistoryButtons() {
    $('#undo').disabled = !state.undo.length;
    $('#redo').disabled = !state.redo.length;
  }

  /* ---------- збереження ---------- */
  function scheduleSave() {
    clearTimeout(state.saveTimer);
    state.saveTimer = setTimeout(save, 500);
  }
  function save() {
    state.saveTimer = 0;
    if (!state.page) return;
    store.set(saveKey(state.page), colorCv.toDataURL('image/png'));
  }
  function flushSave() {
    if (state.saveTimer) { clearTimeout(state.saveTimer); save(); }
  }

  /* ---------- заливка ---------- */
  function floodFill(x, y, hex) {
    const wall = state.wall;
    if (!wall || x < 0 || y < 0 || x >= W || y >= H) return;
    let start = y * W + x;
    if (wall[start]) {
      // натиснули на лінію — шукаємо найближчий вільний піксель поруч
      start = -1;
      for (let r = 1; r <= 4 && start < 0; r++) {
        for (let dy = -r; dy <= r && start < 0; dy++) {
          for (let dx = -r; dx <= r; dx++) {
            const nx = x + dx, ny = y + dy;
            if (nx >= 0 && ny >= 0 && nx < W && ny < H && !wall[ny * W + nx]) { start = ny * W + nx; break; }
          }
        }
      }
      if (start < 0) return;
    }

    const before = cctx.getImageData(0, 0, W, H);
    const [r, g, b] = hexToRgb(hex);
    const o0 = start * 4;
    if (before.data[o0] === r && before.data[o0 + 1] === g && before.data[o0 + 2] === b) return;

    const img = new ImageData(new Uint8ClampedArray(before.data), W, H);
    const d = img.data;
    const mark = new Uint8Array(W * H);
    const list = new Int32Array(W * H);
    let n = 0, sp = 0;
    const stack = new Int32Array(W * H);
    stack[sp++] = start; mark[start] = 1;
    while (sp) {
      const i = stack[--sp];
      list[n++] = i;
      const px = i % W;
      if (px > 0 && !mark[i - 1] && !wall[i - 1]) { mark[i - 1] = 1; stack[sp++] = i - 1; }
      if (px < W - 1 && !mark[i + 1] && !wall[i + 1]) { mark[i + 1] = 1; stack[sp++] = i + 1; }
      if (i >= W && !mark[i - W] && !wall[i - W]) { mark[i - W] = 1; stack[sp++] = i - W; }
      if (i < W * (H - 1) && !mark[i + W] && !wall[i + W]) { mark[i + W] = 1; stack[sp++] = i + W; }
    }
    // розширюємо заливку на 2 px під лінії, щоб не було білих ореолів
    let from = 0, to = n;
    for (let pass = 0; pass < 2; pass++) {
      for (let k = from; k < to; k++) {
        const i = list[k], px = i % W;
        const nb = [px > 0 ? i - 1 : -1, px < W - 1 ? i + 1 : -1, i >= W ? i - W : -1, i < W * (H - 1) ? i + W : -1];
        for (const j of nb) if (j >= 0 && !mark[j] && wall[j]) { mark[j] = 1; list[n++] = j; }
      }
      from = to; to = n;
    }
    for (let k = 0; k < n; k++) {
      const o = list[k] * 4;
      d[o] = r; d[o + 1] = g; d[o + 2] = b; d[o + 3] = 255;
    }
    state.undo.push(before);
    if (state.undo.length > MAX_HISTORY) state.undo.shift();
    state.redo = [];
    updateHistoryButtons();
    cctx.putImageData(img, 0, 0);
    scheduleSave();
  }

  /* ---------- режим «За номерами» ----------
   * Ділянки — зв'язні області між лініями. Колір кожної береться з кольорового
   * зразка сторінки (найчастіший колір усередині ділянки), кольори зводяться до
   * палітри з номерами. Номер ставиться в найглибшій точці ділянки.
   */
  const lum = (c) => c[0] * 0.299 + c[1] * 0.587 + c[2] * 0.114;
  const dist2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
  const toHex = (c) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');

  async function buildPbn(page) {
    const img = await loadImg(page.svg ? svgUrl(page.ref) : page.ref);
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const x = cv.getContext('2d', { willReadFrequently: true });
    x.fillStyle = '#fff'; x.fillRect(0, 0, W, H);
    x.drawImage(img, 0, 0, W, H);
    const ref = x.getImageData(0, 0, W, H).data;
    const wall = state.wall, N = W * H;

    // відстань до найближчої лінії (чамферна) — де ставити номер і якого розміру
    const dt = new Float32Array(N);
    for (let i = 0; i < N; i++) dt[i] = wall[i] ? 0 : 1e6;
    for (let y = 0; y < H; y++) for (let x2 = 0; x2 < W; x2++) {
      const i = y * W + x2;
      if (!dt[i]) continue;
      if (x2 === 0 || y === 0 || x2 === W - 1 || y === H - 1) { dt[i] = 1; continue; }
      dt[i] = Math.min(dt[i], dt[i - 1] + 1, dt[i - W] + 1, dt[i - W - 1] + 1.41, dt[i - W + 1] + 1.41);
    }
    for (let y = H - 2; y > 0; y--) for (let x2 = W - 2; x2 > 0; x2--) {
      const i = y * W + x2;
      if (!dt[i]) continue;
      dt[i] = Math.min(dt[i], dt[i + 1] + 1, dt[i + W] + 1, dt[i + W + 1] + 1.41, dt[i + W - 1] + 1.41);
    }

    // зв'язні ділянки
    const lab = new Int32Array(N).fill(-1), stack = new Int32Array(N);
    const regions = [];
    for (let s0 = 0; s0 < N; s0++) {
      if (wall[s0] || lab[s0] >= 0) continue;
      const id = regions.length, hist = new Map();
      let sp = 0, size = 0, best = s0, bd = -1;
      stack[sp++] = s0; lab[s0] = id;
      while (sp) {
        const i = stack[--sp]; size++;
        if (dt[i] > bd) { bd = dt[i]; best = i; }
        if (dt[i] >= 3) {                      // лише «серцевина» — без згладжених країв
          const o = i * 4, key = ((ref[o] >> 3) << 10) | ((ref[o + 1] >> 3) << 5) | (ref[o + 2] >> 3);
          const h = hist.get(key);
          if (h) { h[0]++; h[1] += ref[o]; h[2] += ref[o + 1]; h[3] += ref[o + 2]; } else hist.set(key, [1, ref[o], ref[o + 1], ref[o + 2]]);
        }
        const px = i % W;
        if (px > 0 && lab[i - 1] < 0 && !wall[i - 1]) { lab[i - 1] = id; stack[sp++] = i - 1; }
        if (px < W - 1 && lab[i + 1] < 0 && !wall[i + 1]) { lab[i + 1] = id; stack[sp++] = i + 1; }
        if (i >= W && lab[i - W] < 0 && !wall[i - W]) { lab[i - W] = id; stack[sp++] = i - W; }
        if (i < N - W && lab[i + W] < 0 && !wall[i + W]) { lab[i + W] = id; stack[sp++] = i + W; }
      }
      let top = null;
      for (const h of hist.values()) if (!top || h[0] > top[0]) top = h;
      const o = best * 4;
      const color = top ? [top[1] / top[0], top[2] / top[0], top[3] / top[0]] : [ref[o], ref[o + 1], ref[o + 2]];
      regions.push({ size, color, lx: best % W, ly: (best / W) | 0, dist: bd, ci: -1 });
    }

    // палітра: білі ділянки не нумеруються; схожі кольори зливаються
    const numbered = regions.filter((r) => !(r.color[0] > 240 && r.color[1] > 240 && r.color[2] > 240));
    let pal = [];
    if (page.pal) {
      // готова палітра сторінки: зразок уже зведений рівно до цих кольорів
      pal = page.pal.split(' ').map((h) => [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)));
    } else if (page.svg) {
      // палітру будуємо лише з помітних ділянок: крихітні на згладжених краях
      // мають проміжні відтінки й лише засмічували б палітру
      [...numbered].filter((r) => r.size >= 150 && r.dist >= 3).sort((a, b) => b.size - a.size).forEach((r) => {
        let k = pal.findIndex((p) => dist2(p.c, r.color) < 500);
        if (k < 0) { pal.push({ c: r.color, area: 0 }); k = pal.length - 1; }
        pal[k].area += r.size;
      });
      pal = pal.map((p) => p.c);
    } else {
      // фото: k-means за кольорами ділянок, зважений площею
      const K = Math.min(page.colors || 12, numbered.length);
      const cent = [numbered.reduce((a, b) => (b.size > a.size ? b : a)).color.slice()];
      while (cent.length < K) {
        let far = null, fd = -1;
        numbered.forEach((r) => { const d = Math.min(...cent.map((c) => dist2(c, r.color))) * Math.sqrt(r.size); if (d > fd) { fd = d; far = r; } });
        cent.push(far.color.slice());
      }
      for (let it = 0; it < 12; it++) {
        const acc = cent.map(() => [0, 0, 0, 0]);
        numbered.forEach((r) => {
          let k = 0, bd2 = Infinity;
          cent.forEach((c, j) => { const d = dist2(c, r.color); if (d < bd2) { bd2 = d; k = j; } });
          const a = acc[k]; a[0] += r.color[0] * r.size; a[1] += r.color[1] * r.size; a[2] += r.color[2] * r.size; a[3] += r.size;
        });
        acc.forEach((a, j) => { if (a[3]) cent[j] = [a[0] / a[3], a[1] / a[3], a[2] / a[3]]; });
      }
      pal = cent;
    }
    pal = pal.map((c) => c.map(Math.round)).sort((a, b) => lum(b) - lum(a));
    numbered.forEach((r) => {
      let k = 0, bd2 = Infinity;
      pal.forEach((c, j) => { const d = dist2(c, r.color); if (d < bd2) { bd2 = d; k = j; } });
      r.ci = k;
      r.auto = r.size < 40 || r.dist < 2.6;   // крихітні ділянки зафарбовуються самі
    });
    if (page.pal) {
      // номери, які трапляються лише на крихітних ділянках, не показуємо
      const used = new Set(numbered.filter((r) => !r.auto).map((r) => r.ci));
      const kept = pal.filter((c, j) => used.has(j));
      numbered.forEach((r) => {
        let bd2 = Infinity;
        kept.forEach((c, j) => { const d = dist2(c, pal[r.ci]); if (d < bd2) { bd2 = d; r.next = j; } });
      });
      numbered.forEach((r) => { r.ci = r.next; });
      pal = kept;
    }
    return { lab, regions, pal, hex: pal.map(toHex), total: numbered.filter((r) => !r.auto).length };
  }

  function regionDone(r, d) {
    const o = (r.ly * W + r.lx) * 4, c = state.pbn.pal[r.ci];
    return Math.abs(d[o] - c[0]) < 8 && Math.abs(d[o + 1] - c[1]) < 8 && Math.abs(d[o + 2] - c[2]) < 8;
  }

  // крихітні ділянки зафарбовуються самі — лише для кольорів, які вже завершено
  function autoFill(only) {
    const { lab, regions, pal } = state.pbn;
    const img = cctx.getImageData(0, 0, W, H), d = img.data;
    const wall = state.wall;
    let any = false;
    for (let i = 0; i < W * H; i++) {
      const r = lab[i] >= 0 ? regions[lab[i]] : null;
      if (!r || !r.auto || r.ci < 0 || !only || !only.has(r.ci)) continue;
      const o = i * 4;
      if (d[o] < 250 || d[o + 1] < 250 || d[o + 2] < 250) continue;   // уже розфарбовано
      const c = pal[r.ci];
      d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; any = true;
      for (const j of [i - 1, i + 1, i - W, i + W]) {
        if (j >= 0 && j < W * H && wall[j]) { const q = j * 4; d[q] = c[0]; d[q + 1] = c[1]; d[q + 2] = c[2]; }
      }
    }
    if (any) { cctx.putImageData(img, 0, 0); scheduleSave(); }
  }

  function refreshNumbers() {
    if (state.mode !== 'numbers' || !state.pbn) return;
    const { regions, pal } = state.pbn;
    const d = cctx.getImageData(0, 0, W, H).data;
    nctx.clearRect(0, 0, W, H);
    nctx.textAlign = 'center';
    nctx.textBaseline = 'middle';
    let done = 0, total = 0;
    const left = new Array(pal.length).fill(0), has = new Array(pal.length).fill(0);
    for (const r of regions) {
      if (r.ci < 0 || r.auto) continue;
      total++;
      has[r.ci]++;
      if (regionDone(r, d)) { done++; continue; }
      left[r.ci]++;
      const sel = r.ci === state.num;
      const fs = Math.max(8, Math.min(30, r.dist * 1.15));
      nctx.font = `${sel ? 800 : 600} ${fs.toFixed(1)}px Manrope, system-ui, sans-serif`;
      nctx.fillStyle = sel ? '#c0392b' : '#8b8794';
      nctx.fillText(String(r.ci + 1), r.lx, r.ly + 0.5);
    }
    $('#pbn-bar').style.width = total ? (done / total) * 100 + '%' : '0';
    $('#pbn-text').textContent = `Зафарбовано ${done} з ${total}`;
    document.querySelectorAll('.num-swatch').forEach((b) => b.classList.toggle('complete', !left[+b.dataset.ci]));
    const finished = new Set();
    left.forEach((n, ci) => { if (!n && (has[ci] || total === done)) finished.add(ci); });
    if (finished.size && !state.autoBusy) { state.autoBusy = true; autoFill(finished); state.autoBusy = false; }
    if (total && done === total && !state.doneShown) { state.doneShown = true; toast('Готово! Малюнок завершено 🎉', 4000); }
  }

  function renderNumberPalette() {
    const el = $('#pbn-palette');
    el.innerHTML = '';
    state.pbn.hex.forEach((hex, i) => {
      const b = document.createElement('button');
      b.className = 'num-swatch' + (i === state.num ? ' active' : '');
      b.style.background = hex;
      b.style.color = lum(state.pbn.pal[i]) > 150 ? '#1b1409' : '#fff';
      b.dataset.ci = i;
      b.textContent = i + 1;
      b.title = `Колір № ${i + 1}`;
      b.addEventListener('click', () => selectNumber(i));
      el.appendChild(b);
    });
  }

  function selectNumber(i) {
    state.num = i;
    state.color = state.pbn.hex[i];
    $('#current-swatch').style.background = state.color;
    document.querySelectorAll('.num-swatch').forEach((b) => b.classList.toggle('active', +b.dataset.ci === i));
    if (state.tool !== 'fill' && state.tool !== 'pan') setTool('fill');
    refreshNumbers();
  }

  async function enterNumbers() {
    const page = state.page;
    if (!page || !page.ref) { toast('Для цієї сторінки немає кольорового зразка. Створіть розмальовку з фото заново.'); return; }
    $('#loading').textContent = 'Готую номери…';
    $('#loading').hidden = false;
    await new Promise((r) => setTimeout(r, 30));
    if (!state.pbn) state.pbn = await buildPbn(page);
    if (state.page !== page) return;
    $('#loading').hidden = true;
    $('#loading').textContent = 'Завантаження…';
    applyMode('numbers');
    renderNumberPalette();
    selectNumber(Math.min(state.num, state.pbn.pal.length - 1));
  }

  function applyMode(m, silent) {
    state.mode = m;
    if (!silent) store.set('mode', m);
    editorView.classList.toggle('numbers', m === 'numbers');
    document.querySelectorAll('.seg-btn').forEach((b) => {
      const on = b.dataset.mode === m;
      b.classList.toggle('active', on);
      b.setAttribute('aria-checked', on);
    });
    $('#pbn-info').hidden = m !== 'numbers';
    if (m === 'free') {
      nctx.clearRect(0, 0, W, H);
      setColor(state.freeColor || state.color);
    } else {
      state.freeColor = state.color;
      if (state.tool !== 'fill' && state.tool !== 'pan') setTool('fill');
    }
  }

  function numberAt(x, y) {
    const { lab, regions } = state.pbn;
    for (let r = 0; r <= 4; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const l = lab[ny * W + nx];
      if (l >= 0) return regions[l];
    }
    return null;
  }

  // підсвічує ділянки вибраного номера, які ще не зафарбовані
  function hint() {
    if (!state.pbn) return;
    const { lab, regions, pal } = state.pbn;
    const d = cctx.getImageData(0, 0, W, H).data;
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const x = cv.getContext('2d');
    const img = x.createImageData(W, H), o = img.data;
    const c = pal[state.num];
    const want = new Uint8Array(regions.length);
    let any = 0;
    regions.forEach((r, i) => { if (r.ci === state.num && !r.auto && !regionDone(r, d)) { want[i] = 1; any++; } });
    if (!any) { toast(`Усі ділянки № ${state.num + 1} вже зафарбовані`); return; }
    for (let i = 0; i < W * H; i++) {
      if (lab[i] >= 0 && want[lab[i]]) { const q = i * 4; o[q] = c[0]; o[q + 1] = c[1]; o[q + 2] = c[2]; o[q + 3] = 110; }
    }
    x.putImageData(img, 0, 0);
    nctx.drawImage(cv, 0, 0);
    setTimeout(refreshNumbers, 1400);
  }

  let toastTimer = 0;
  function toast(msg, ms = 2200) {
    const t = $('#toast');
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (t.hidden = true), ms);
  }

  /* ---------- пензель ---------- */
  function strokeTo(p) {
    cctx.strokeStyle = state.tool === 'eraser' ? '#ffffff' : state.color;
    cctx.lineWidth = state.size;
    cctx.lineCap = 'round';
    cctx.lineJoin = 'round';
    cctx.beginPath();
    cctx.moveTo(state.last.x, state.last.y);
    cctx.lineTo(p.x + 0.01, p.y);
    cctx.stroke();
    state.last = p;
  }

  function toCanvas(e) {
    const r = lineCv.getBoundingClientRect();
    return { x: ((e.clientX - r.left) * W) / r.width, y: ((e.clientY - r.top) * H) / r.height };
  }

  /* ---------- дотики й жести ----------
   * Один палець / миша: тап — дія інструмента, рух із заливкою — пересування.
   * Два пальці: зум щипком і пересування. Колесо з Ctrl (або щипок тачпада) — зум.
   */
  const ptrs = new Map();
  let act = null;            // поточна дія: { type: 'tap'|'stroke'|'pan'|'pinch', ... }
  const TAP_SLOP = 10;

  function doFillAt(p) {
    const x = Math.floor(p.x), y = Math.floor(p.y);
    if (state.mode === 'numbers' && state.pbn) {
      const r = numberAt(x, y);
      if (!r || r.ci < 0) return;
      if (r.ci !== state.num) { toast(`Це ділянка № ${r.ci + 1}`); return; }
      floodFill(x, y, state.pbn.hex[r.ci]);
      refreshNumbers();
      return;
    }
    floodFill(x, y, state.color);
  }

  function cancelStroke() {
    if (act && act.type === 'stroke' && state.drawing) {
      // другий палець прийшов під час мазка — це жест, мазок скасовуємо
      cctx.putImageData(state.undo.pop(), 0, 0);
      updateHistoryButtons();
    }
    state.drawing = false; state.last = null;
  }

  function startPan(x, y) {
    act = { type: 'pan', x, y, sl: wrap.scrollLeft, st: wrap.scrollTop };
    stage.classList.add('panning');
  }

  function pinchInfo() {
    const [a, b] = [...ptrs.values()];
    return { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
  }

  lineCv.addEventListener('pointerdown', (e) => {
    if (!state.page || !state.wall) return;
    if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 1) return;
    e.preventDefault();
    lineCv.setPointerCapture(e.pointerId);
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ptrs.size === 2) {
      cancelStroke();
      const i = pinchInfo();
      act = { type: 'pinch', d0: i.d, z0: state.zoom, mx: i.mx, my: i.my };
      return;
    }
    if (ptrs.size > 2) return;
    if (state.tool === 'pan' || e.button === 1 || spaceDown) { startPan(e.clientX, e.clientY); return; }
    const p = toCanvas(e);
    if (state.tool === 'fill') { act = { type: 'tap', x: e.clientX, y: e.clientY, p }; return; }
    act = { type: 'stroke' };
    snapshot();
    state.drawing = true;
    state.last = p;
    strokeTo(p);
  });

  lineCv.addEventListener('pointermove', (e) => {
    if (!ptrs.has(e.pointerId)) return;
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (!act) return;
    if (act.type === 'pinch' && ptrs.size >= 2) {
      const i = pinchInfo();
      setZoomAt(act.z0 * (i.d / act.d0), i.mx, i.my);
      wrap.scrollLeft -= i.mx - act.mx;
      wrap.scrollTop -= i.my - act.my;
      act.mx = i.mx; act.my = i.my;
    } else if (act.type === 'tap') {
      if (Math.hypot(e.clientX - act.x, e.clientY - act.y) > TAP_SLOP) startPan(act.x, act.y);
    } else if (act.type === 'pan') {
      wrap.scrollLeft = act.sl - (e.clientX - act.x);
      wrap.scrollTop = act.st - (e.clientY - act.y);
    } else if (act.type === 'stroke' && state.drawing) {
      const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
      for (const ev of evs) strokeTo(toCanvas(ev));
    }
  });

  function endPointer(e) {
    if (!ptrs.has(e.pointerId)) return;
    ptrs.delete(e.pointerId);
    if (act && act.type === 'tap' && e.type === 'pointerup') doFillAt(act.p);
    if (act && act.type === 'stroke' && state.drawing) scheduleSave();
    if (ptrs.size === 0 || (act && act.type !== 'pinch')) {
      state.drawing = false; state.last = null;
      stage.classList.remove('panning');
      act = ptrs.size ? { type: 'idle' } : null;
    } else if (act && act.type === 'pinch' && ptrs.size === 1) {
      act = { type: 'idle' };                       // після щипка лишився один палець — нічого не робимо
    }
  }
  lineCv.addEventListener('pointerup', endPointer);
  lineCv.addEventListener('pointercancel', endPointer);

  // Ctrl + колесо / щипок тачпада — зум навколо курсора
  wrap.addEventListener('wheel', (e) => {
    if (!state.page || !(e.ctrlKey || e.metaKey)) return;
    e.preventDefault();
    setZoomAt(state.zoom * Math.exp(-e.deltaY * 0.01), e.clientX, e.clientY);
  }, { passive: false });

  let spaceDown = false;   // утримання пробілу — тимчасова «рука» (як у графічних редакторах)
  document.addEventListener('keyup', (e) => { if (e.code === 'Space') spaceDown = false; });

  /* ---------- масштаб ---------- */
  const ZMAX = 8;
  function fitWidth() {
    const cs = getComputedStyle(wrap);
    const w = wrap.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const h = wrap.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    return Math.max(120, Math.min(w, h * (W / H)));
  }
  function updateZoomUI() {
    $('#zoom-val').textContent = Math.round(state.zoom * 100) + '%';
    $('#zoom-out').disabled = state.zoom <= 1;
    $('#zoom-in').disabled = state.zoom >= ZMAX;
  }
  // змінює масштаб так, щоб точка під (cx, cy) лишилася на місці
  function setZoomAt(z, cx, cy) {
    z = Math.min(ZMAX, Math.max(1, z));
    const r0 = stage.getBoundingClientRect();
    const fx = (cx - r0.left) / r0.width, fy = (cy - r0.top) / r0.height;
    state.zoom = z;
    stage.style.width = Math.round(fitWidth() * z) + 'px';
    const r1 = stage.getBoundingClientRect();
    wrap.scrollLeft += r1.left + fx * r1.width - cx;
    wrap.scrollTop += r1.top + fy * r1.height - cy;
    updateZoomUI();
  }
  function setZoom(z) {
    const r = wrap.getBoundingClientRect();
    setZoomAt(z, r.left + r.width / 2, r.top + r.height / 2);
  }
  $('#zoom-in').addEventListener('click', () => setZoom(state.zoom * 1.5));
  $('#zoom-out').addEventListener('click', () => setZoom(state.zoom / 1.5));
  $('#zoom-val').addEventListener('click', () => setZoom(1));
  window.addEventListener('resize', () => { if (state.page) setZoom(state.zoom); });

  /* ---------- повний екран ---------- */
  const canFS = !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen);
  const isFS = () => !!(document.fullscreenElement || document.webkitFullscreenElement) || editorView.classList.contains('immersive');
  function setFSIcon() {
    const on = isFS();
    $('#fullscreen').setAttribute('aria-label', on ? 'Вийти з повного екрана' : 'На весь екран');
    $('#fullscreen').innerHTML = on
      ? '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="m14 10 7-7M20 10h-6V4M3 21l7-7M4 14h6v6"/></svg>'
      : '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg>';
  }
  async function toggleFullscreen(force) {
    const want = force === undefined ? !isFS() : force;
    if (want) {
      if (canFS) {
        try { await (editorView.requestFullscreen || editorView.webkitRequestFullscreen).call(editorView); }
        catch (err) { editorView.classList.add('immersive'); }
      } else editorView.classList.add('immersive');   // iPhone: ховаємо верхню панель
    } else {
      editorView.classList.remove('immersive');
      if (document.fullscreenElement || document.webkitFullscreenElement) {
        try { await (document.exitFullscreen || document.webkitExitFullscreen).call(document); } catch (err) { /* ignore */ }
      }
    }
    setFSIcon();
    requestAnimationFrame(() => setZoom(state.zoom));
  }
  $('#fullscreen').addEventListener('click', () => toggleFullscreen());
  $('#exit-immersive').addEventListener('click', () => toggleFullscreen(false));
  ['fullscreenchange', 'webkitfullscreenchange'].forEach((ev) => document.addEventListener(ev, () => { setFSIcon(); setZoom(state.zoom); }));

  /* ---------- меню «Ще» ---------- */
  const menu = $('#menu'), menuBtn = $('#menu-btn');
  function setMenu(open) {
    menu.hidden = !open;
    menuBtn.setAttribute('aria-expanded', open);
    if (open) menu.querySelector('button').focus();
  }
  menuBtn.addEventListener('click', (e) => { e.stopPropagation(); setMenu(menu.hidden); });
  document.addEventListener('click', (e) => { if (!menu.hidden && !menu.contains(e.target)) setMenu(false); });
  menu.addEventListener('click', () => setMenu(false));

  /* ---------- панель ---------- */
  function setTool(t) {
    state.tool = t;
    stage.dataset.tool = t;
    document.querySelectorAll('.tool').forEach((b) => {
      const on = b.dataset.tool === t;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on);
    });
    $('#size-row').hidden = !(t === 'brush' || t === 'eraser');
    updateSizeDot();
  }
  function updateSizeDot() {
    const dot = $('#size-dot');
    dot.style.setProperty('--d', Math.max(4, state.size * 0.35) + 'px');
    dot.style.setProperty('--c', state.tool === 'eraser' ? '#fff' : state.color);
  }
  document.querySelectorAll('.tool').forEach((b) => b.addEventListener('click', () => setTool(b.dataset.tool)));
  $('#size').addEventListener('input', (e) => { state.size = +e.target.value; updateSizeDot(); });

  const paletteEl = $('#palette');
  // коліщатко миші гортає стрічки кольорів убік
  [paletteEl, $('#pbn-palette')].forEach((el) => el.addEventListener('wheel', (e) => {
    if (Math.abs(e.deltaY) <= Math.abs(e.deltaX) || el.scrollWidth <= el.clientWidth) return;
    e.preventDefault(); el.scrollLeft += e.deltaY;
  }, { passive: false }));
  function setColor(c) {
    state.color = c;
    $('#current-swatch').style.background = c;
    paletteEl.querySelectorAll('.swatch').forEach((s) => s.classList.toggle('active', s.dataset.color === c));
    if (state.tool === 'eraser' || state.tool === 'pan') setTool('fill');
    updateSizeDot();
  }
  PALETTE.forEach(([c, name]) => {
    const b = document.createElement('button');
    b.className = 'swatch';
    b.style.background = c;
    b.dataset.color = c;
    b.title = name;
    b.setAttribute('aria-label', name);
    b.addEventListener('click', () => setColor(c));
    paletteEl.appendChild(b);
  });
  $('#custom-color').addEventListener('input', (e) => setColor(e.target.value));

  $('#undo').addEventListener('click', undo);
  $('#redo').addEventListener('click', redo);

  $('#clear').addEventListener('click', () => {
    if (!state.page || !confirm('Очистити всю сторінку? Це можна скасувати кнопкою «Скасувати».')) return;
    snapshot();
    cctx.fillStyle = '#fff';
    cctx.fillRect(0, 0, W, H);
    clearTimeout(state.saveTimer); state.saveTimer = 0;
    store.del(saveKey(state.page));
    state.doneShown = false;
    if (state.mode === 'numbers' && state.pbn) refreshNumbers();
  });

  document.querySelectorAll('.seg-btn').forEach((b) => b.addEventListener('click', () => {
    if (!state.page) return;
    if (b.dataset.mode === 'numbers') enterNumbers();
    else applyMode('free');
  }));
  $('#pbn-hint').addEventListener('click', hint);

  $('#download').addEventListener('click', () => {
    if (!state.page) return;
    const out = document.createElement('canvas');
    out.width = LW; out.height = LH;
    const o = out.getContext('2d');
    o.imageSmoothingQuality = 'high';
    o.drawImage(colorCv, 0, 0, LW, LH);
    o.globalCompositeOperation = 'multiply';
    o.drawImage(lineCv, 0, 0);
    out.toBlob((blob) => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `chetverte-krylo-${state.page.id}.png`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    }, 'image/png');
  });

  $('#print').addEventListener('click', () => {
    if (!state.page) return;
    const w = window.open('', '_blank');
    if (!w) { alert('Дозвольте спливні вікна, щоб надрукувати сторінку.'); return; }
    if (state.mode === 'numbers' && state.pbn) {
      // друк контуру з номерами та легендою кольорів
      const out = document.createElement('canvas');
      out.width = LW; out.height = LH;
      const o = out.getContext('2d');
      o.fillStyle = '#fff'; o.fillRect(0, 0, LW, LH);
      const keep = state.num; state.num = -1; refreshNumbers(); state.num = keep;
      o.drawImage(numCv, 0, 0);
      o.globalCompositeOperation = 'multiply';
      o.drawImage(lineCv, 0, 0);
      refreshNumbers();
      const legend = state.pbn.hex.map((h, i) => `<span style="display:inline-flex;align-items:center;gap:4px;margin:3px 8px 3px 0;font:600 13px sans-serif"><i style="width:16px;height:16px;border:1px solid #999;background:${h};display:inline-block"></i>${i + 1}</span>`).join('');
      w.document.write(
        `<!doctype html><html lang="uk"><head><meta charset="utf-8"><title>${state.page.title} — за номерами</title>` +
        '<style>@page{size:A4;margin:8mm}html,body{margin:0}img{display:block;width:100%;max-height:255mm;object-fit:contain}</style>' +
        `</head><body><img src="${out.toDataURL('image/png')}"><div>${legend}</div><script>window.onload=function(){window.print()}<\/script></body></html>`
      );
      w.document.close();
      return;
    }
    w.document.write(
      `<!doctype html><html lang="uk"><head><meta charset="utf-8"><title>${state.page.title} — розмальовка</title>` +
      '<style>@page{size:A4;margin:10mm}html,body{margin:0}svg{display:block;width:100%;height:auto;max-height:277mm}</style>' +
      `</head><body>${state.page.svg || `<img src="${state.page.src}" style="display:block;width:100%">`}<script>window.onload=function(){window.print()}<\/script></body></html>`
    );
    w.document.close();
  });

  document.addEventListener('keydown', (e) => {
    if (!state.page || e.target.matches('input')) return;
    const k = e.key.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && k === 'z' && !e.shiftKey) { e.preventDefault(); undo(); }
    else if ((e.ctrlKey || e.metaKey) && (k === 'y' || (k === 'z' && e.shiftKey))) { e.preventDefault(); redo(); }
    else if (!e.ctrlKey && !e.metaKey && !e.altKey) {
      if (state.mode === 'numbers' && state.pbn && /^[1-9]$/.test(k) && +k <= state.pbn.pal.length) { selectNumber(+k - 1); return; }
      const map = state.mode === 'numbers' ? { f: 'fill', h: 'pan' } : { f: 'fill', b: 'brush', e: 'eraser', h: 'pan' };
      if (map[k]) setTool(map[k]);
      if (k === '+' || k === '=') setZoom(state.zoom * 1.5);
      if (k === '-') setZoom(state.zoom / 1.5);
      if (k === '0') setZoom(1);
      if (e.code === 'Space') { spaceDown = true; e.preventDefault(); }
      if (k === 'escape') { if (!menu.hidden) setMenu(false); else if (editorView.classList.contains('immersive')) toggleFullscreen(false); }
    }
  });
  window.addEventListener('pagehide', flushSave);

  /* ---------- розмальовка з фото ---------- */
  const photo = { img: null, url: '', timer: 0, result: null, autoName: '' };
  const resultCv = $('#photo-result');
  resultCv.width = W; resultCv.height = H;
  const opts = { detail: $('#opt-detail'), lines: $('#opt-lines'), smooth: $('#opt-smooth'), thickness: $('#opt-thickness') };

  function showPhoto() {
    flushSave();
    leaveEditor();
    state.page = null;
    galleryView.hidden = true;
    editorView.hidden = true;
    photoView.hidden = false;
    document.title = 'Розмальовка з фото — Четверте крило';
    window.scrollTo(0, 0);
  }

  function resetPhoto() {
    if (photo.url) URL.revokeObjectURL(photo.url);
    Object.assign(photo, { img: null, url: '', result: null, autoName: photo.autoName });
    $('#dropzone').hidden = false;
    $('#photo-result-wrap').hidden = true;
    $('#photo-source-group').hidden = true;
    $('#photo-create').disabled = true;
    $('#photo-input').value = '';
  }

  async function usePhoto(file) {
    if (!file || !file.type.startsWith('image/')) { alert('Це не схоже на зображення. Оберіть фото у форматі JPG, PNG чи WEBP.'); return; }
    resetPhoto();
    photo.url = URL.createObjectURL(file);
    try { photo.img = await loadImg(photo.url); } catch (e) { alert('Не вдалося відкрити це зображення.'); resetPhoto(); return; }
    $('#photo-source').src = photo.url;
    $('#photo-source-group').hidden = false;
    $('#dropzone').hidden = true;
    $('#photo-result-wrap').hidden = false;
    const base = file.name.replace(/\.[^.]+$/, '').slice(0, 40);
    const nameEl = $('#photo-name');
    if (!nameEl.value || nameEl.value === photo.autoName) nameEl.value = base;
    photo.autoName = base;
    processPhoto();
  }

  function processPhoto() {
    if (!photo.img) return;
    clearTimeout(photo.timer);
    $('#photo-busy').hidden = false;
    $('#photo-create').disabled = true;
    // невелика пауза, щоб встиг з’явитися напис «Обробка…»
    photo.timer = setTimeout(() => {
      const o = { detail: +opts.detail.value, lines: +opts.lines.value, smooth: +opts.smooth.value, thickness: +opts.thickness.value, cover: $('#opt-cover').checked };
      photo.result = window.FWPhoto.toLineArt(photo.img, o);
      resultCv.getContext('2d').drawImage(photo.result, 0, 0);
      $('#photo-busy').hidden = true;
      $('#photo-create').disabled = false;
    }, 60);
  }

  Object.entries(opts).forEach(([k, el]) => el.addEventListener('input', () => {
    $('#v-' + k).textContent = el.value;
    processPhoto();
  }));
  $('#opt-cover').addEventListener('change', processPhoto);
  $('#photo-input').addEventListener('change', (e) => usePhoto(e.target.files[0]));
  $('#photo-change').addEventListener('click', () => $('#photo-input').click());
  const dz = $('#dropzone');
  ['dragenter', 'dragover'].forEach((t) => dz.addEventListener(t, (e) => { e.preventDefault(); dz.classList.add('over'); }));
  ['dragleave', 'drop'].forEach((t) => dz.addEventListener(t, () => dz.classList.remove('over')));
  dz.addEventListener('drop', (e) => { e.preventDefault(); usePhoto(e.dataTransfer.files[0]); });

  $('#photo-create').addEventListener('click', () => {
    if (!photo.result) return;
    const page = {
      id: 'u' + Date.now().toString(36),
      title: $('#photo-name').value.trim() || 'Моя розмальовка',
      subtitle: 'З мого фото',
      src: photo.result.toDataURL('image/png'),
      ref: photo.result.ref ? photo.result.ref.toDataURL('image/png') : undefined,
    };
    const list = loadCustom();
    list.unshift(page);
    if (!saveCustom(list)) {
      alert('Не вистачає місця в сховищі браузера. Видаліть кілька власних розмальовок і спробуйте ще раз.');
      return;
    }
    resetPhoto();
    $('#photo-name').value = '';
    photo.autoName = '';
    location.hash = '#/p/' + page.id;
  });

  setTool('fill');
  setColor(state.color);
  if (store.get('mode') === 'numbers') state.mode = 'numbers';
  window.addEventListener('hashchange', route);
  route();
})();
