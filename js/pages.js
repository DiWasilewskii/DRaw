/* Контурні малюнки для розмальовок.
 * Усі малюнки — оригінальні, намальовані кодом (SVG) за мотивами книги.
 * Формат сторінки: 800 x 1000. Замкнені фігури мають білу заливку, щоб
 * перекривати те, що позаду, — так розфарбовування заливкою працює коректно.
 */
(function () {
  const r1 = (n) => Math.round(n * 10) / 10;
  const rad = (d) => (d * Math.PI) / 180;

  function wrap(inner, defs = '') {
    return (
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 1000" width="800" height="1000">' +
      `<defs>${defs}</defs>` +
      '<rect width="800" height="1000" fill="#fff"/>' +
      '<g fill="#fff" stroke="#111" stroke-width="4" stroke-linejoin="round" stroke-linecap="round">' +
      '<rect x="20" y="20" width="760" height="960"/>' +
      inner +
      '</g></svg>'
    );
  }

  const line = (d) => `<path d="${d}" fill="none"/>`;
  const shape = (d) => `<path d="${d}"/>`;
  const circle = (x, y, r, extra = '') => `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}" ${extra}/>`;
  const pt = (cx, cy, r, deg) => [cx + r * Math.cos(rad(deg)), cy + r * Math.sin(rad(deg))];

  function star4(x, y, r) {
    return shape(
      `M${x},${y - r} Q${x},${y} ${x + r},${y} Q${x},${y} ${x},${y + r} Q${x},${y} ${x - r},${y} Q${x},${y} ${x},${y - r} Z`
    );
  }

  function cloud(x, y, w) {
    const h = w * 0.18;
    const p = (a, b) => `${r1(a)},${r1(b)}`;
    return shape(
      `M${p(x, y)} C${p(x - h, y)} ${p(x - h, y - h * 2)} ${p(x + h * 0.5, y - h * 1.7)} ` +
        `C${p(x + h * 0.8, y - h * 3.6)} ${p(x + w * 0.45, y - h * 3.8)} ${p(x + w * 0.5, y - h * 2.2)} ` +
        `C${p(x + w * 0.62, y - h * 3.2)} ${p(x + w * 0.95, y - h * 2.8)} ${p(x + w * 0.85, y - h * 1.3)} ` +
        `C${p(x + w + h * 0.7, y - h * 1.3)} ${p(x + w + h * 0.7, y)} ${p(x + w, y)} Z`
    );
  }

  // Листок / перо. Кут 0 — вгору, за годинниковою стрілкою.
  function leaf(x, y, ang, len, w, rib = 'full') {
    const L = len;
    let s = `<g transform="translate(${r1(x)},${r1(y)}) rotate(${r1(ang)})">`;
    s += `<path d="M0,0 C${w},${r1(-L * 0.3)} ${w},${r1(-L * 0.7)} 0,${-L} C${-w},${r1(-L * 0.7)} ${-w},${r1(-L * 0.3)} 0,0 Z"/>`;
    if (rib === 'full') s += line(`M0,0 L0,${-L}`);
    else if (rib) s += line(`M0,${r1(-L * 0.08)} L0,${r1(-L * 0.8)}`);
    return s + '</g>';
  }

  function flower(x, y, r, n = 6) {
    let s = '';
    for (let i = 0; i < n; i++) {
      s += `<ellipse cx="${x}" cy="${r1(y - r)}" rx="${r1(r * 0.45)}" ry="${r1(r * 0.75)}" transform="rotate(${r1((i * 360) / n)} ${x} ${y})"/>`;
    }
    return s + circle(x, y, r * 0.42);
  }

  function snowcap(px, py, s = 1) {
    const k = (v) => r1(v * s);
    return shape(
      `M${px - k(26)},${py + k(30)} L${px},${py} L${px + k(26)},${py + k(30)} L${px + k(13)},${py + k(22)} L${px},${py + k(34)} L${px - k(13)},${py + k(22)} Z`
    );
  }

  function sunRays(cx, cy, r, n, len) {
    let s = '';
    const half = 180 / n * 0.45;
    for (let i = 0; i < n; i++) {
      const a = (i * 360) / n;
      const [x1, y1] = pt(cx, cy, r + 4, a - half);
      const [x2, y2] = pt(cx, cy, r + len, a);
      const [x3, y3] = pt(cx, cy, r + 4, a + half);
      s += shape(`M${r1(x1)},${r1(y1)} L${r1(x2)},${r1(y2)} L${r1(x3)},${r1(y3)} Z`);
    }
    return s;
  }

  function archWin(x, y, w, h) {
    const r = w / 2;
    let s = shape(`M${x},${y + h} L${x},${y + r} A${r},${r} 0 0 1 ${x + w},${y + r} L${x + w},${y + h} Z`);
    s += line(`M${x + r},${y} L${x + r},${y + h}`);
    s += line(`M${x},${r1(y + h * 0.6)} L${x + w},${r1(y + h * 0.6)}`);
    return s;
  }

  function roofLines(ax, ay, bl, br, by, n) {
    let s = '';
    for (let k = 1; k <= n; k++) {
      const t = k / (n + 1);
      const yy = ay + (by - ay) * t;
      s += line(`M${r1(ax + (bl - ax) * t)},${r1(yy)} L${r1(ax + (br - ax) * t)},${r1(yy)}`);
    }
    return s;
  }

  function flyDragon(x, y, sc) {
    return (
      `<g transform="translate(${x},${y}) scale(${sc})" stroke-width="${r1(4 / sc)}">` +
      shape('M0,0 C-20,-25 -45,-30 -70,-20 C-50,-15 -35,-5 -25,5 C-15,2 -5,4 0,10 C5,4 15,2 25,5 C35,-5 50,-15 70,-20 C45,-30 20,-25 0,0 Z') +
      shape('M-5,2 L0,-14 L5,2 Z') +
      line('M0,10 C6,28 -6,42 10,54') +
      '</g>'
    );
  }

  function bird(x, y) {
    return line(`M${x - 12},${y - 6} Q${x - 6},${y - 10} ${x},${y} Q${x + 6},${y - 10} ${x + 12},${y - 6}`);
  }

  function cubic(p0, p1, p2, p3, t) {
    const u = 1 - t;
    return [
      u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
      u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1],
    ];
  }

  /* ---------- 1. Тейрн ---------- */
  function tairn() {
    let s = '';
    [[80, 90, 14], [150, 210, 10], [60, 340, 12], [110, 450, 9], [700, 90, 14], [745, 250, 10], [700, 430, 12], [250, 60, 9], [610, 56, 10]]
      .forEach(([x, y, r]) => (s += star4(x, y, r)));
    s += circle(430, 330, 230);
    s += circle(330, 240, 34) + circle(540, 200, 24) + circle(590, 320, 16) + circle(290, 360, 14);
    s += cloud(70, 560, 190);
    s += cloud(520, 150, 170);
    s += shape('M20,980 L20,700 L110,590 L170,650 L260,540 L360,690 L470,600 L560,700 L650,580 L780,700 L780,980 Z');
    s += snowcap(110, 590) + snowcap(260, 540) + snowcap(650, 580);
    // шипи на шиї
    [[628, 408, 700, 400, 672, 462], [678, 470, 760, 462, 705, 535], [706, 550, 768, 560, 722, 625], [722, 640, 768, 668, 730, 712]]
      .forEach(([a, b, tx, ty, c, d]) => (s += shape(`M${a},${b} L${tx},${ty} L${c},${d} Z`)));
    // роги
    s += shape('M500,374 C560,300 640,252 745,232 C672,282 622,330 585,390 Z');
    s += shape('M572,392 C640,360 700,354 765,368 C712,384 662,404 618,424 Z');
    // гребінь на носі
    [[252, 466], [295, 454], [337, 442]].forEach(([x, y]) => (s += shape(`M${x - 13},${y + 4} L${x},${y - 16} L${x + 13},${y - 3} Z`)));
    const head =
      'M150,520 C160,495 180,482 210,478 L380,430 C400,400 420,382 450,378 C500,365 560,370 610,400 ' +
      'C680,450 720,600 730,760 C735,840 722,920 705,980 L470,980 C480,880 470,760 440,660 ' +
      'C420,630 380,615 330,610 L200,588 C175,583 155,562 150,540 Z';
    s += shape(head);
    // луска на шиї
    let sc = '';
    for (let row = 0, y = 690; y < 1000; y += 26, row++) {
      for (let x = 420 + (row % 2 ? 18 : 0); x < 770; x += 36) {
        sc += `M${x - 18},${y} A18,18 0 0 0 ${x + 18},${y} `;
      }
    }
    s += `<g clip-path="url(#neck)">${line(sc)}</g>`;
    // морда
    s += shape('M360,432 C390,396 440,386 492,396 L470,407 C440,404 402,412 373,438 Z');
    s += shape('M380,447 C402,425 440,420 465,433 C445,455 410,460 380,447 Z');
    s += `<ellipse cx="424" cy="440" rx="5" ry="12" fill="#111"/>`;
    s += shape('M198,496 C208,486 222,488 226,497 C215,501 206,501 198,496 Z');
    s += line('M152,533 C210,543 260,552 300,558 C340,564 375,580 402,602');
    [175, 200, 225, 250, 275].forEach((x) => {
      const y = r1(535 + (x - 152) * 0.15);
      s += shape(`M${x},${y} L${x + 7},${y + 14} L${x + 14},${y + 1} Z`);
    });
    s += line('M312,606 C330,566 370,548 420,552 C455,556 476,590 482,640');
    s += line('M520,420 C560,440 590,470 600,520');
    return wrap(s, `<clipPath id="neck"><path d="${head}"/></clipPath>`);
  }

  /* ---------- 2. Андарна ---------- */
  function andarna() {
    let s = '';
    s += sunRays(150, 170, 70, 12, 48);
    s += circle(150, 170, 70);
    s += cloud(470, 210, 220);
    s += cloud(300, 120, 120);
    [[260, 300, 14], [560, 300, 12], [700, 420, 14], [90, 380, 11]].forEach(([x, y, r]) => (s += star4(x, y, r)));
    // квіти та трава
    s += line('M80,902 C76,930 84,955 80,980') + leaf(80, 960, -50, 40, 12, true) + flower(80, 880, 22);
    s += line('M730,882 C734,920 726,950 730,980') + leaf(730, 950, 55, 40, 12, true) + flower(730, 860, 20);
    s += line('M60,780 C64,800 58,815 62,830') + flower(60, 765, 14, 5);
    s += shape('M100,980 L112,920 L124,980 Z') + shape('M690,980 L700,930 L712,980 Z');
    // скеля
    s += shape('M150,980 C140,880 190,800 280,792 L580,792 C660,798 702,880 690,980 Z');
    s += line('M250,830 L290,870 L270,920') + line('M560,820 L520,880 L545,940') + line('M380,900 L430,930 L470,915');
    // хвіст із пір'ям
    [-70, -45, -20, 5, 30].forEach((a, i) => (s += leaf(676, 668, a, 112 - (i === 0 || i === 4 ? 12 : 0), 24)));
    s += shape('M520,740 C600,780 660,800 690,760 C710,730 700,690 670,680 L680,660 C730,680 745,740 715,790 C680,840 590,830 510,770 Z');
    // шия
    const neck = 'M395,482 C380,440 372,410 378,380 L440,375 C445,410 460,450 485,487 Z';
    s += shape(neck);
    s += `<g clip-path="url(#aneck)">${line('M360,420 L480,412 M360,450 L480,442')}</g>`;
    // тіло
    s += shape('M330,700 C300,600 330,500 420,470 C500,450 560,520 560,610 C560,700 520,760 440,770 C390,775 350,750 330,700 Z');
    s += line('M352,640 C380,690 420,712 470,716');
    // лапи
    s += shape('M455,690 C515,665 570,715 556,772 L562,792 L480,792 C492,768 475,735 455,690 Z');
    s += shape('M375,680 C365,730 355,760 335,790 L398,792 C406,760 415,730 425,700 Z');
    s += line('M355,792 L359,776 M376,792 L379,776') + line('M500,792 L503,776 M525,792 L527,776');
    // крило
    s += shape('M450,520 C520,440 620,400 700,420 C680,450 660,470 640,480 C660,500 650,520 620,530 C630,555 610,570 580,575 C580,600 560,615 530,610 C510,580 480,550 450,520 Z');
    s += line('M470,535 L640,480 M490,555 L620,530 M510,578 L580,575');
    // голова
    s += shape('M370,268 C365,235 375,215 395,200 C395,225 400,248 410,265 Z');
    s += shape('M420,272 C430,240 450,225 475,218 C465,240 458,262 450,285 Z');
    s += leaf(458, 312, 62, 62, 14) + leaf(455, 340, 100, 58, 14) + leaf(445, 290, 35, 56, 13);
    s += shape('M245,372 C245,350 270,340 300,338 C305,290 340,260 390,262 C440,264 470,300 465,340 C462,375 435,398 400,398 L290,398 C262,398 245,390 245,372 Z');
    s += circle(400, 325, 24);
    s += `<ellipse cx="405" cy="326" rx="8" ry="15" fill="#111"/>` + circle(397, 315, 5);
    s += `<ellipse cx="263" cy="362" rx="5" ry="3"/>`;
    s += line('M268,385 C298,392 328,390 350,383');
    s += line('M330,345 C340,330 355,322 372,320');
    return wrap(s, `<clipPath id="aneck"><path d="${neck}"/></clipPath>`);
  }

  /* ---------- 3. Басгіат ---------- */
  function basgiath() {
    let s = '';
    [[70, 80, 12], [180, 150, 9], [300, 70, 11], [470, 110, 10], [740, 260, 11], [60, 230, 9], [560, 60, 9]]
      .forEach(([x, y, r]) => (s += star4(x, y, r)));
    s += shape('M650,80 A60,60 0 0 0 650,200 A75,75 0 0 1 650,80 Z');
    s += cloud(60, 330, 160);
    s += cloud(560, 300, 150);
    s += shape('M20,700 L20,520 L120,380 L200,470 L300,330 L400,450 L500,340 L620,480 L700,380 L780,470 L780,700 Z');
    s += snowcap(120, 380) + snowcap(300, 330) + snowcap(500, 340) + snowcap(700, 380);
    s += flyDragon(160, 230, 0.8) + flyDragon(440, 190, 0.55) + flyDragon(690, 330, 0.45);
    // центральна вежа
    s += `<rect x="345" y="220" width="110" height="200"/>`;
    s += archWin(385, 255, 30, 50) + archWin(385, 335, 30, 50);
    s += shape('M335,222 L400,95 L465,222 Z') + roofLines(400, 95, 335, 465, 222, 3);
    s += line('M400,95 L400,48') + shape('M400,50 L442,61 L400,74 Z');
    // мури
    for (let i = 0; i < 8; i++) s += `<rect x="${220 + i * 45}" y="398" width="25" height="26"/>`;
    s += `<rect x="220" y="420" width="360" height="180"/>`;
    s += archWin(280, 450, 26, 44) + archWin(494, 450, 26, 44);
    s += line('M240,525 L340,525 M460,525 L560,525 M270,560 L350,560 M450,560 L530,560');
    s += shape('M360,600 L360,540 A40,40 0 0 1 440,540 L440,600 Z');
    s += line('M380,505.4 L380,600 M400,500 L400,600 M420,505.4 L420,600 M360,562 L440,562 M360,582 L440,582');
    // бічні вежі
    s += `<rect x="170" y="300" width="90" height="300"/>`;
    s += archWin(200, 340, 30, 50) + archWin(200, 450, 30, 50);
    s += shape('M160,302 L215,185 L270,302 Z') + roofLines(215, 185, 160, 270, 302, 3);
    s += line('M215,185 L215,148') + shape('M215,150 L250,159 L215,170 Z');
    s += `<rect x="545" y="280" width="90" height="320"/>`;
    s += archWin(575, 320, 30, 50) + archWin(575, 440, 30, 50);
    s += shape('M535,282 L590,160 L645,282 Z') + roofLines(590, 160, 535, 645, 282, 3);
    s += line('M590,160 L590,122') + shape('M590,124 L625,133 L590,144 Z');
    // скеля та дорога
    s += shape('M20,980 L20,700 C120,690 170,640 180,600 L640,600 C680,640 720,665 780,680 L780,980 Z');
    s += line('M60,760 L180,740 L240,770') + line('M600,690 L700,700') + line('M590,800 L700,780 L760,800');
    s += line('M60,880 L200,860 L230,890') + line('M640,900 L760,880');
    s += shape('M370,600 L430,600 L430,650 L560,720 L560,760 L300,860 L300,900 L540,980 L470,980 L240,900 L240,850 L490,750 L370,690 Z');
    return wrap(s);
  }

  /* ---------- 4. Парапет ---------- */
  function parapet() {
    let s = '';
    s += sunRays(640, 140, 55, 10, 40) + circle(640, 140, 55);
    s += cloud(70, 200, 170) + cloud(330, 140, 140);
    s += line('M80,320 C140,270 230,290 220,345 C212,385 160,375 172,345') + line('M440,300 C500,260 580,280 600,320');
    s += bird(300, 260) + bird(340, 280) + bird(520, 220);
    s += shape('M20,640 L20,560 L120,470 L210,560 L330,430 L450,560 L560,450 L660,540 L780,440 L780,640 Z');
    s += snowcap(330, 430) + snowcap(560, 450, 0.9);
    s += cloud(250, 790, 300) + cloud(300, 900, 210);
    s += shape('M240,980 C300,950 500,950 560,980 Z');
    s += line('M290,972 C340,962 400,962 450,972');
    // скелі
    s += shape('M20,980 L20,560 L250,560 L265,640 L235,720 L280,820 L245,900 L260,980 Z');
    s += line('M60,640 L150,620 L200,660') + line('M70,760 L180,740') + line('M50,880 L170,860 L220,880');
    s += shape('M780,980 L780,560 L550,560 L535,650 L570,730 L525,830 L560,900 L545,980 Z');
    s += line('M740,640 L650,620 L600,660') + line('M730,760 L620,740') + line('M750,880 L630,860 L580,880');
    // арка під мостом
    s += shape('M210,560 L590,560 L590,660 C520,600 280,600 210,660 Z');
    for (let k = 1; k < 10; k++) {
      const [bx, by] = cubic([590, 660], [520, 600], [280, 600], [210, 660], k / 10);
      s += line(`M${r1(bx)},560 L${r1(bx)},${r1(by)}`);
    }
    // парапет
    s += `<rect x="230" y="530" width="340" height="30"/>`;
    for (let x = 264; x < 570; x += 34) s += line(`M${x},530 L${x},560`);
    // вершниця на парапеті
    s += line('M393,508 L370,498 M407,508 L430,498');
    s += shape('M393,503 L407,503 L414,530 L386,530 Z');
    s += circle(400, 492, 9);
    s += line('M406,488 C416,496 414,508 420,516');
    // вежі
    [[110, 300], [560, 290]].forEach(([x, top]) => {
      for (let k = 0; k < 5; k++) s += `<rect x="${x + k * 28}" y="${top - 22}" width="18" height="24"/>`;
      s += `<rect x="${x}" y="${top}" width="130" height="${560 - top}"/>`;
      s += archWin(x + 50, top + 40, 30, 54);
      s += archWin(x + 50, top + 150, 30, 54);
      s += line(`M${x},${top + 120} L${x + 40},${top + 120} M${x + 90},${top + 120} L${x + 130},${top + 120}`);
    });
    s += line('M175,278 L175,230') + shape('M175,232 L210,242 L175,254 Z');
    s += line('M625,268 L625,220') + shape('M625,222 L590,232 L625,244 Z');
    return wrap(s);
  }

  /* ---------- 5. Кинджали ---------- */
  function daggers() {
    const cx = 400, cy = 560;
    let s = '';
    // стрічка з назвою
    s += shape('M150,92 L60,92 L96,124 L60,160 L150,160 Z');
    s += shape('M650,92 L740,92 L704,124 L740,160 L650,160 Z');
    s += shape('M150,76 L650,76 L650,150 L150,150 Z');
    s += `<text x="400" y="128" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="40" font-weight="bold" letter-spacing="3" stroke-width="2.5">ЧЕТВЕРТЕ КРИЛО</text>`;
    [[70, 240], [730, 240], [70, 920], [730, 920]].forEach(([x, y]) => (s += star4(x, y, 22)));
    s += flower(110, 935, 14, 5) + flower(690, 935, 14, 5);
    // коло з орнаментом
    s += circle(cx, cy, 350);
    for (let i = 0; i < 24; i++) {
      const a = i * 15;
      const [px, py] = pt(cx, cy, 335, a);
      const tx = -Math.sin(rad(a)), ty = Math.cos(rad(a));
      s += leaf(px - (tx * 26) / 2, py - (ty * 26) / 2, a + 180, 26, 9, false);
    }
    s += circle(cx, cy, 320);
    let rays = '';
    for (let i = 0; i < 24; i++) {
      const [x, y] = pt(cx, cy, 320, i * 15);
      rays += `M${cx},${cy} L${r1(x)},${r1(y)} `;
    }
    s += line(rays);
    s += circle(cx, cy, 240, 'fill="none"') + circle(cx, cy, 150, 'fill="none"');
    // кинджали
    const dagger = (a) => {
      let d = `<g transform="translate(400,880) rotate(${a}) translate(0,-170)">`;
      d += shape('M-18,0 L-18,-225 L0,-300 L18,-225 L18,0 Z');
      d += line('M0,0 L0,-300');
      d += shape('M-12,14 L12,14 L12,112 L-12,112 Z');
      for (let y = 24; y <= 94; y += 14) d += line(`M-12,${y} L12,${y + 10}`);
      d += shape('M-62,-8 L62,-8 C76,-8 76,14 62,14 L-62,14 C-76,14 -76,-8 -62,-8 Z');
      d += circle(-42, 3, 6) + circle(42, 3, 6) + circle(0, 3, 7);
      d += circle(0, 128, 18) + circle(0, 128, 8);
      return d + '</g>';
    };
    s += dagger(-32) + dagger(32) + dagger(0);
    return wrap(s);
  }

  /* ---------- 6. Мандала дракона ---------- */
  function mandala() {
    const cx = 400, cy = 520;
    let s = '';
    [[75, 75, 135], [725, 75, 225], [75, 945, 45], [725, 945, 315]].forEach(([x, y, a]) => {
      s += leaf(x, y, a - 25, 60, 15) + leaf(x, y, a + 25, 60, 15) + star4(x, y, 28);
    });
    s += circle(cx, cy, 365);
    for (let i = 0; i < 24; i++) {
      const [ax, ay] = pt(cx, cy, 300, i * 15);
      const [bx, by] = pt(cx, cy, 300, (i + 1) * 15);
      const [qx, qy] = pt(cx, cy, 412, i * 15 + 7.5);
      s += shape(`M${r1(ax)},${r1(ay)} Q${r1(qx)},${r1(qy)} ${r1(bx)},${r1(by)} Z`);
      const [dx, dy] = pt(cx, cy, 328, i * 15 + 7.5);
      s += circle(dx, dy, 9);
      const [ex, ey] = pt(cx, cy, 352, i * 15);
      s += circle(ex, ey, 5);
    }
    s += circle(cx, cy, 300);
    for (let i = 0; i < 12; i++) {
      const a = i * 30;
      const [x, y] = pt(cx, cy, 185, a);
      s += leaf(x, y, a + 90, 105, 32);
      const [sx, sy] = pt(cx, cy, 255, a + 15);
      s += circle(sx, sy, 16);
      const [tx, ty] = pt(cx, cy, 210, a + 15);
      s += circle(tx, ty, 7);
    }
    s += circle(cx, cy, 185);
    for (let i = 0; i < 12; i++) {
      const a = i * 30 + 15;
      const [x, y] = pt(cx, cy, 108, a);
      s += leaf(x, y, a + 90, 72, 22);
    }
    s += circle(cx, cy, 110);
    let zz = '';
    for (let i = 0; i < 32; i++) {
      const [x, y] = pt(cx, cy, i % 2 ? 86 : 110, i * 11.25);
      zz += (i ? 'L' : 'M') + `${r1(x)},${r1(y)} `;
    }
    s += shape(zz + 'Z');
    s += circle(cx, cy, 86);
    s += shape(`M${cx - 70},${cy} C${cx - 35},${cy - 45} ${cx + 35},${cy - 45} ${cx + 70},${cy} C${cx + 35},${cy + 45} ${cx - 35},${cy + 45} ${cx - 70},${cy} Z`);
    s += circle(cx, cy, 28);
    s += `<ellipse cx="${cx}" cy="${cy}" rx="7" ry="24" fill="#111"/>`;
    return wrap(s);
  }

  /* ---------- 7. Політ ---------- */
  function flight() {
    let s = '';
    [[90, 80, 12], [250, 60, 9], [530, 80, 11], [740, 230, 10], [60, 260, 10], [470, 140, 8], [300, 200, 9]]
      .forEach(([x, y, r]) => (s += star4(x, y, r)));
    s += circle(650, 120, 50) + circle(635, 105, 10) + circle(668, 135, 7);
    s += flyDragon(140, 170, 0.6) + flyDragon(540, 200, 0.45);
    s += shape('M20,980 L20,820 L130,700 L220,790 L330,680 L450,800 L560,690 L670,780 L780,700 L780,980 Z');
    s += snowcap(130, 700) + snowcap(330, 680) + snowcap(560, 690);
    s += line('M60,900 L160,880 M600,900 L720,880 M330,930 L440,915');
    s += cloud(60, 650, 180) + cloud(560, 640, 180);
    // крила
    const wing =
      shape('M380,430 C340,370 280,320 200,300 C150,290 100,305 60,340 C100,380 110,420 130,470 C160,470 190,490 210,520 C240,500 270,505 300,520 C320,495 345,480 375,480 Z') +
      line('M200,300 L130,470 M200,300 L210,520 M200,300 L300,520') +
      line('M378,455 C335,395 275,335 200,300');
    s += wing + `<g transform="translate(800,0) scale(-1,1)">${wing}</g>`;
    // хвіст
    s += shape('M388,600 C378,690 335,760 300,820 C285,845 295,870 320,872 C305,858 308,840 322,822 C365,760 410,690 414,602 Z');
    s += shape('M318,866 L286,914 L342,902 Z');
    s += shape('M370,560 L338,602 L356,606 L382,578 Z') + shape('M430,560 L462,602 L444,606 L418,578 Z');
    s += shape('M380,300 C368,350 358,420 364,500 C370,560 385,600 400,625 C415,600 430,560 436,500 C442,420 432,350 420,300 Z');
    [460, 500, 540, 580].forEach((y) => (s += shape(`M400,${y - 14} L408,${y} L400,${y + 14} L392,${y} Z`)));
    // вершниця
    s += line('M388,395 L370,415 M412,395 L430,415');
    s += shape('M386,386 L414,386 L420,432 L380,432 Z');
    s += circle(400, 372, 12);
    s += line('M408,363 C424,372 420,392 428,404');
    // голова
    s += shape('M383,215 L352,165 L395,200 Z') + shape('M417,215 L448,165 L405,200 Z');
    s += shape('M372,272 C370,232 385,202 400,190 C415,202 430,232 428,272 C428,296 417,312 400,318 C383,312 372,296 372,272 Z');
    s += `<ellipse cx="387" cy="250" rx="5" ry="9" fill="#111"/><ellipse cx="413" cy="250" rx="5" ry="9" fill="#111"/>`;
    s += circle(393, 300, 3, 'fill="#111"') + circle(407, 300, 3, 'fill="#111"');
    return wrap(s);
  }

  /* ---------- 8. Вітраж ---------- */
  function glass() {
    let s = '';
    const outer = 'M110,980 L110,420 C110,225 255,85 400,35 C545,85 690,225 690,420 L690,980 Z';
    const win = 'M140,970 L140,420 C140,240 270,110 400,60 C530,110 660,240 660,420 L660,970 Z';
    [[60, 70, 16], [740, 70, 16], [55, 200, 12], [745, 200, 12], [60, 330, 10], [740, 330, 10]].forEach(([x, y, r]) => (s += star4(x, y, r)));
    s += line('M65,980 C50,850 80,700 60,440') + line('M735,980 C750,850 720,700 740,440');
    [[62, 900, -40], [60, 800, 40], [68, 700, -40], [62, 600, 40], [60, 500, -35]].forEach(([x, y, a]) => {
      s += leaf(x, y, a, 34, 10, false) + leaf(800 - x, y, -a, 34, 10, false);
    });
    s += shape(outer);
    for (let k = 1; k < 8; k++) {
      const t = k / 8;
      const a = cubic([110, 420], [110, 225], [255, 85], [400, 35], t);
      const b = cubic([140, 420], [140, 240], [270, 110], [400, 60], t);
      s += line(`M${r1(a[0])},${r1(a[1])} L${r1(b[0])},${r1(b[1])}`);
      s += line(`M${r1(800 - a[0])},${r1(a[1])} L${r1(800 - b[0])},${r1(b[1])}`);
    }
    for (let y = 500; y < 980; y += 80) s += line(`M110,${y} L140,${y} M660,${y} L690,${y}`);
    s += line('M110,420 L140,420 M660,420 L690,420');
    s += shape(win);
    const lead =
      'M100,330 L700,560 M100,560 L700,330 M100,760 L700,640 M100,640 L700,780 M100,840 L700,800 ' +
      'M260,0 L260,1000 M540,0 L540,1000 M100,470 L700,470 M100,200 L700,200';
    s += `<g clip-path="url(#win)">${line(lead)}</g>`;
    // троянда
    s += circle(400, 290, 105);
    for (let i = 0; i < 8; i++) s += `<ellipse cx="400" cy="235" rx="18" ry="38" transform="rotate(${i * 45} 400 290)"/>`;
    s += circle(400, 290, 22);
    // крила та щит
    [[-60, 150], [-80, 130], [-100, 112], [-120, 92]].forEach(([a, l]) => {
      s += leaf(338, 625, a, l, 22);
      s += leaf(462, 625, -a, l, 22);
    });
    s += shape('M330,560 L470,560 L470,650 C470,700 435,730 400,752 C365,730 330,700 330,650 Z');
    s += `<text x="400" y="680" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="76" font-weight="bold" stroke-width="3">IV</text>`;
    // підвіконня
    s += `<rect x="140" y="880" width="520" height="90"/>`;
    for (let i = 0; i < 5; i++) {
      const x = 192 + i * 104;
      s += shape(`M${x},895 L${x + 26},925 L${x},955 L${x - 26},925 Z`);
    }
    return wrap(s, `<clipPath id="win"><path d="${win}"/></clipPath>`);
  }

  window.FW_PAGES = [
    { id: 'tairn', title: 'Тейрн', subtitle: 'Чорний дракон під повним місяцем', svg: tairn() },
    { id: 'andarna', title: 'Андарна', subtitle: 'Маленька драконка з пір’ястим хвостом', svg: andarna() },
    { id: 'basgiath', title: 'Басгіат', subtitle: 'Військовий коледж на скелі', svg: basgiath() },
    { id: 'parapet', title: 'Парапет', subtitle: 'Вузький міст над прірвою', svg: parapet() },
    { id: 'daggers', title: 'Кинджали', subtitle: 'Зброя вершниці та «Четверте крило»', svg: daggers() },
    { id: 'mandala', title: 'Око дракона', subtitle: 'Мандала з пір’ям і лускою', svg: mandala() },
    { id: 'flight', title: 'Політ', subtitle: 'Вершниця на драконі над горами', svg: flight() },
    { id: 'glass', title: 'Вітраж', subtitle: 'Емблема крила у стрілчастому вікні', svg: glass() },
  ];
})();
