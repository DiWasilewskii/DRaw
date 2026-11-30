/* Редактор розмальовок: заливка, пензель, гумка, скасування, автозбереження. */
(function () {
  'use strict';

  const W = 1000, H = 1250;           // внутрішня роздільність полотна (4:5)
  const WALL_LUMA = 170;               // пікселі, темніші за це, вважаються контуром
  const MAX_HISTORY = 12;
  const STORE = 'fw4:';

  const PALETTE = [
    ['#2b2b33', 'Чорний, як Тейрн'], ['#e8b923', 'Золото Андарни'], ['#2f4f8f', 'Темно-синій'],
    ['#7b4fa0', 'Фіолетовий'], ['#b9a3d6', 'Лавандовий'], ['#b3261e', 'Багряний'],
    ['#e07a1f', 'Помаранчевий'], ['#f2d16b', 'Сонячний'], ['#3f7d3a', 'Зелений'],
    ['#8fc06b', 'Світло-зелений'], ['#2a9d8f', 'Бірюзовий'], ['#8ec5e8', 'Небесний'],
    ['#1f2a4d', 'Нічне небо'], ['#5b6c8f', 'Сутінки'], ['#b8bec7', 'Срібний'],
    ['#8a8378', 'Камінь'], ['#d9c49a', 'Пісок'], ['#7a4b2a', 'Коричневий'],
    ['#e9a4a0', 'Рожевий'], ['#f6e7c8', 'Пергамент'], ['#ffffff', 'Білий'],
    ['#4a3b2a', 'Шкіра'], ['#c9963b', 'Бронза'], ['#5e1f2a', 'Вино'],
  ];

  const PAGES = window.FW_PAGES || [];
  const $ = (s) => document.querySelector(s);

  const galleryView = $('#gallery-view'), editorView = $('#editor-view'), photoView = $('#photo-view');
  const galleryEl = $('#gallery'), myGalleryEl = $('#my-gallery');
  const wrap = $('#canvas-wrap'), stage = $('#stage');
  const colorCv = $('#color-layer'), lineCv = $('#line-layer');
  const cctx = colorCv.getContext('2d', { willReadFrequently: true });
  const lctx = lineCv.getContext('2d', { willReadFrequently: true });
  colorCv.width = lineCv.width = W;
  colorCv.height = lineCv.height = H;

  const state = {
    page: null, tool: 'fill', color: '#e8b923', size: 20, zoom: 1,
    undo: [], redo: [], wall: null, drawing: false, last: null, pan: null, saveTimer: 0,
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

  function showGallery() {
    flushSave();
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
    $('#page-title').textContent = page.title;
    document.title = page.title + ' — Четверте крило, розмальовка';
    $('#loading').hidden = false;
    state.undo = []; state.redo = [];
    updateHistoryButtons();
    setZoom(1);

    const lines = await loadImg(lineSrc(page));
    if (state.page !== page) return;
    lctx.fillStyle = '#fff';
    lctx.fillRect(0, 0, W, H);
    lctx.drawImage(lines, 0, 0, W, H);
    computeWall();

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
    $('#loading').hidden = true;
    window.scrollTo(0, 0);
  }

  function computeWall() {
    const d = lctx.getImageData(0, 0, W, H).data;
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
    updateHistoryButtons(); scheduleSave();
  }
  function redo() {
    if (!state.redo.length) return;
    state.undo.push(cctx.getImageData(0, 0, W, H));
    cctx.putImageData(state.redo.pop(), 0, 0);
    updateHistoryButtons(); scheduleSave();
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
    // розширюємо заливку на 3 px під лінії, щоб не було білих ореолів
    let from = 0, to = n;
    for (let pass = 0; pass < 3; pass++) {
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

  lineCv.addEventListener('pointerdown', (e) => {
    if (!state.page || !state.wall) return;
    if (e.button !== undefined && e.button !== 0) return;
    e.preventDefault();
    const p = toCanvas(e);
    if (state.tool === 'fill') {
      floodFill(Math.floor(p.x), Math.floor(p.y), state.color);
      return;
    }
    lineCv.setPointerCapture(e.pointerId);
    if (state.tool === 'pan') {
      state.pan = { x: e.clientX, y: e.clientY, sl: wrap.scrollLeft, st: wrap.scrollTop };
      return;
    }
    snapshot();
    state.drawing = true;
    state.last = p;
    strokeTo(p);
  });
  lineCv.addEventListener('pointermove', (e) => {
    if (state.pan) {
      wrap.scrollLeft = state.pan.sl - (e.clientX - state.pan.x);
      wrap.scrollTop = state.pan.st - (e.clientY - state.pan.y);
      return;
    }
    if (!state.drawing) return;
    const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    for (const ev of evs) strokeTo(toCanvas(ev));
  });
  const endStroke = () => {
    if (state.drawing) scheduleSave();
    state.drawing = false; state.pan = null; state.last = null;
  };
  lineCv.addEventListener('pointerup', endStroke);
  lineCv.addEventListener('pointercancel', endStroke);

  /* ---------- масштаб ---------- */
  function fitWidth() {
    const narrow = window.matchMedia('(max-width: 880px)').matches;
    const ww = wrap.clientWidth - (narrow ? 16 : 24);
    if (narrow) return ww;
    return Math.max(200, Math.min(ww, (wrap.clientHeight - 24) * (W / H)));
  }
  function setZoom(z) {
    const cx = wrap.scrollLeft + wrap.clientWidth / 2, cy = wrap.scrollTop + wrap.clientHeight / 2;
    const old = stage.offsetWidth || 1;
    state.zoom = Math.min(5, Math.max(1, z));
    stage.style.width = Math.round(fitWidth() * state.zoom) + 'px';
    const k = stage.offsetWidth / old;
    wrap.scrollLeft = cx * k - wrap.clientWidth / 2;
    wrap.scrollTop = cy * k - wrap.clientHeight / 2;
    $('#zoom-val').textContent = Math.round(state.zoom * 100) + '%';
    $('#zoom-out').disabled = state.zoom <= 1;
    $('#zoom-in').disabled = state.zoom >= 5;
  }
  $('#zoom-in').addEventListener('click', () => setZoom(state.zoom * 1.5));
  $('#zoom-out').addEventListener('click', () => setZoom(state.zoom / 1.5));
  window.addEventListener('resize', () => { if (state.page) setZoom(state.zoom); });

  /* ---------- панель ---------- */
  function setTool(t) {
    state.tool = t;
    stage.dataset.tool = t;
    document.querySelectorAll('.tool').forEach((b) => {
      const on = b.dataset.tool === t;
      b.classList.toggle('active', on);
      b.setAttribute('aria-checked', on);
    });
    $('#size-row').hidden = !(t === 'brush' || t === 'eraser');
  }
  document.querySelectorAll('.tool').forEach((b) => b.addEventListener('click', () => setTool(b.dataset.tool)));
  $('#size').addEventListener('input', (e) => (state.size = +e.target.value));

  const paletteEl = $('#palette');
  function setColor(c) {
    state.color = c;
    $('#current-swatch').style.background = c;
    paletteEl.querySelectorAll('.swatch').forEach((s) => s.classList.toggle('active', s.dataset.color === c));
    if (state.tool === 'eraser' || state.tool === 'pan') setTool('fill');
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
  });

  $('#download').addEventListener('click', () => {
    if (!state.page) return;
    const out = document.createElement('canvas');
    out.width = W; out.height = H;
    const o = out.getContext('2d');
    o.drawImage(colorCv, 0, 0);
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
      const map = { f: 'fill', b: 'brush', e: 'eraser', h: 'pan' };
      if (map[k]) setTool(map[k]);
      if (k === '+' || k === '=') setZoom(state.zoom * 1.5);
      if (k === '-') setZoom(state.zoom / 1.5);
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
  window.addEventListener('hashchange', route);
  route();
})();
