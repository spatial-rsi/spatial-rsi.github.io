'use strict';
/* The two short animations under the title.
 *
 * They are drawn on <canvas> while the page is open, so they start on their own in every
 * browser. A <video> does not: Safari refuses to start one in low power mode or when
 * auto-play is switched off. Each animation is drawn over a still picture (data-bg, the first
 * frame made by release/src/clips/): the radar grid with its labels, or the question with its
 * three views. Sizes, positions, colours and timings are the ones of release/src/clips/*.py,
 * which make the same animations as mp4 files. Change both together.
 *
 * An animation runs only while it is visible. A click pauses or resumes it.
 */
(() => {
  const W = 1280, H = 720, LOOP_FADE = 0.4;
  const SECONDS = 15; // both clips: drawn by about 10.5 s, then the finished picture stays until the loop
  const T_HEAD = 44, T_BODY = 34, T_NOTE = 26; // the only type sizes
  const INK = [32, 42, 55], MUTED = [98, 112, 128], FAINT = [152, 161, 171], LINE = [220, 227, 231];
  const OURS = [181, 74, 36], WRONG = [192, 57, 43], RIGHT = [47, 125, 87], WHITE = [255, 255, 255];
  const FONT = 'Arial, Helvetica, "Liberation Sans", sans-serif';

  const clamp = x => Math.max(0, Math.min(1, x));
  const ease = x => { x = clamp(x); return x * x * (3 - 2 * x); };
  const prog = (t, start, dur) => ease((t - start) / dur);
  const rgba = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${clamp(a)})`;
  const mix = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k));

  function setFont(ctx, size, bold) { ctx.font = `${bold ? '700' : '400'} ${size}px ${FONT}`; }
  function textWidth(ctx, str, size, bold = false) { setFont(ctx, size, bold); return ctx.measureText(str).width; }
  function text(ctx, x, y, str, size, colour = INK, alpha = 1, bold = false, align = 'left') {
    if (alpha <= 0) return;
    setFont(ctx, size, bold);
    ctx.textAlign = align;
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = rgba(colour, alpha);
    ctx.fillText(str, x, y);
  }
  function polyline(ctx, pts, colour, width, alpha = 1, dash = null) {
    if (alpha <= 0 || pts.length < 2) return;
    ctx.save();
    ctx.beginPath();
    pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
    ctx.strokeStyle = rgba(colour, alpha);
    ctx.lineWidth = width;
    ctx.lineJoin = 'round';
    ctx.lineCap = dash ? 'butt' : 'round';
    if (dash) ctx.setLineDash(dash);
    ctx.stroke();
    ctx.restore();
  }
  function polygon(ctx, pts, colour, alpha, edge) {
    ctx.beginPath();
    pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
    ctx.closePath();
    ctx.lineJoin = 'miter';
    ctx.lineWidth = edge * 2.4;
    ctx.strokeStyle = rgba(WHITE, alpha);
    ctx.stroke();
    ctx.fillStyle = rgba(colour, alpha);
    ctx.fill();
  }
  /* A data marker with a white edge. Shapes: o, s (square), D (diamond), ^, v, +. */
  function marker(ctx, shape, x, y, size, colour, alpha = 1, edge = 1.5) {
    if (alpha <= 0) return;
    ctx.save();
    if (shape === 'o') {
      [[size + edge, WHITE], [size, colour]].forEach(([r, c]) => {
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = rgba(c, alpha); ctx.fill();
      });
    } else if (shape === '+') {
      const arm = size * 1.25;
      [[size * 0.62 + 2 * edge, WHITE, edge], [size * 0.62, colour, 0]].forEach(([w, c, extra]) => {
        ctx.beginPath();
        ctx.moveTo(x - arm - extra, y); ctx.lineTo(x + arm + extra, y);
        ctx.moveTo(x, y - arm - extra); ctx.lineTo(x, y + arm + extra);
        ctx.lineWidth = w; ctx.lineCap = 'butt'; ctx.strokeStyle = rgba(c, alpha); ctx.stroke();
      });
    } else if (shape === 's') {
      polygon(ctx, [[x - size, y - size], [x + size, y - size], [x + size, y + size], [x - size, y + size]], colour, alpha, edge);
    } else if (shape === 'D') {
      const r = size * 1.35;
      polygon(ctx, [[x, y - r], [x + r, y], [x, y + r], [x - r, y]], colour, alpha, edge);
    } else {
      const r = size * 1.3, sign = shape === '^' ? -1 : 1;
      polygon(ctx, [[x, y + sign * r], [x + r * 0.95, y - sign * r * 0.62], [x - r * 0.95, y - sign * r * 0.62]], colour, alpha, edge);
    }
    ctx.restore();
  }
  /* The first `frac` of a polyline by length, and how many of its points are reached. */
  function partialPath(pts, frac) {
    frac = clamp(frac);
    if (frac <= 0) return [[], 0];
    const lengths = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]));
    let goal = frac * lengths.reduce((a, b) => a + b, 0), reached = 1;
    const out = [pts[0]];
    for (let i = 0; i < lengths.length; i++) {
      if (goal >= lengths[i] - 1e-9) { out.push(pts[i + 1]); reached++; goal -= lengths[i]; continue; }
      const k = goal / lengths[i];
      out.push([pts[i][0] + (pts[i + 1][0] - pts[i][0]) * k, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * k]);
      break;
    }
    return [out, reached];
  }
  function checkMark(ctx, x, y, size, alpha = 1) {
    polyline(ctx, [[x, y + size * 0.05], [x + size * 0.36, y + size * 0.40], [x + size, y - size * 0.42]], RIGHT, size * 0.17, alpha);
  }
  function crossMark(ctx, x, y, size, alpha = 1) {
    const h = size * 0.40;
    polyline(ctx, [[x, y - h], [x + 2 * h, y + h]], WRONG, size * 0.17, alpha);
    polyline(ctx, [[x, y + h], [x + 2 * h, y - h]], WRONG, size * 0.17, alpha);
  }
  function roundedPath(ctx, x0, y0, x1, y1, r) {
    ctx.beginPath();
    ctx.moveTo(x0 + r, y0);
    ctx.arcTo(x1, y0, x1, y1, r); ctx.arcTo(x1, y1, x0, y1, r);
    ctx.arcTo(x0, y1, x0, y0, r); ctx.arcTo(x0, y0, x1, y0, r);
    ctx.closePath();
  }
  function box(ctx, rect, fill, alpha = 1, radius = 10, border = null, borderW = 1.5) {
    if (alpha <= 0) return;
    roundedPath(ctx, rect[0], rect[1], rect[2], rect[3], radius);
    ctx.fillStyle = rgba(fill, alpha);
    ctx.fill();
    if (border) outline(ctx, rect, border, alpha, borderW, radius);
  }
  function outline(ctx, rect, colour, alpha = 1, width = 3, radius = 9) {
    if (alpha <= 0) return;
    const h = width / 2; // keep the line inside the rectangle
    roundedPath(ctx, rect[0] + h, rect[1] + h, rect[2] - h, rect[3] - h, Math.max(0, radius - h));
    ctx.strokeStyle = rgba(colour, alpha);
    ctx.lineWidth = width;
    ctx.stroke();
  }
  /* A straight arrow; frac < 1 draws only its first part (the head travels with the tip). */
  function arrow(ctx, start, end, colour, alpha = 1, frac = 1, width = 4, head = 11) {
    if (alpha <= 0 || frac <= 0) return;
    const length = Math.hypot(end[0] - start[0], end[1] - start[1]) || 1;
    const ux = (end[0] - start[0]) / length, uy = (end[1] - start[1]) / length;
    const tip = [start[0] + (end[0] - start[0]) * frac, start[1] + (end[1] - start[1]) * frac];
    const base = [tip[0] - ux * head, tip[1] - uy * head];
    ctx.save();
    if (Math.hypot(tip[0] - start[0], tip[1] - start[1]) > head) {
      ctx.beginPath(); ctx.moveTo(start[0], start[1]); ctx.lineTo(base[0], base[1]);
      ctx.lineCap = 'butt'; ctx.lineWidth = width; ctx.strokeStyle = rgba(colour, alpha); ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(tip[0], tip[1]);
    ctx.lineTo(base[0] - uy * head * 0.62, base[1] + ux * head * 0.62);
    ctx.lineTo(base[0] + uy * head * 0.62, base[1] - ux * head * 0.62);
    ctx.closePath();
    ctx.fillStyle = rgba(colour, alpha);
    ctx.fill();
    ctx.restore();
  }

  /* ---------- clip 1: the radar chart of Figure 1, one method at a time ---------- */
  const radar = (() => {
    // Table 1 of the paper: nine benchmarks, then the average (release/src/clips/data.json).
    const ROWS = {
      'MLLM-4D': [50.0, 38.3, 33.3, 32.8, 26.9, 40.7, 38.5, 52.6, 35.9, 38.8],
      'Cosmos': [45.8, 44.2, 37.2, 37.9, 26.1, 38.5, 37.1, 51.3, 38.2, 39.6],
      'Gemma-4-31B': [55.5, 51.5, 50.3, 58.3, 37.3, 56.0, 49.1, 57.2, 43.6, 51.0],
      'pySpatial': [54.0, 52.3, 49.3, 66.5, 37.4, 53.8, 50.9, 59.8, 47.3, 52.4],
      'SpatialClaw': [67.8, 59.7, 52.6, 70.6, 51.7, 65.6, 51.3, 78.1, 63.2, 62.3],
      'Spatial-RSI': [73.0, 69.4, 59.6, 79.4, 54.6, 67.3, 53.2, 84.5, 65.7, 67.4],
    };
    const LOW = 40, CX = 332, CY = 360, R = 212;
    // name, colour, marker, dashed, line width, marker size, start (s), drawing time (s)
    const SERIES = [
      ['MLLM-4D', [141, 0, 80], '+', false, 3.2, 5.0, 0.6, 0.9],
      ['Cosmos', [217, 189, 91], 'v', false, 3.2, 5.0, 1.8, 0.9],
      ['Gemma-4-31B', [96, 105, 118], 'D', false, 3.2, 5.0, 3.0, 0.9],
      ['pySpatial', [12, 124, 31], '^', true, 3.2, 5.0, 4.2, 0.9],
      ['SpatialClaw', [46, 103, 160], 's', false, 4.2, 5.6, 5.5, 1.2],
      ['Spatial-RSI', [175, 58, 17], 'o', false, 8.0, 5.2, 7.3, 1.8],
    ];
    const NOTE_AT = 9.6; // everything is drawn by about 10 s; the rest holds the finished chart
    const LX = 690, LX_NAME = 772, LX_VALUE = 1110, ROW_Y0 = 196, ROW_STEP = 60;
    const ORDER = SERIES.map(s => s[0]).sort((a, b) => ROWS[b][9] - ROWS[a][9]); // best on top
    // each axis: 100 x score / Spatial-RSI score, drawn from 40 (centre) to 100 (outer ring)
    const point = (i, rel) => {
      const r = R * (rel - LOW) / (100 - LOW), a = (90 - 40 * (i % 9)) * Math.PI / 180;
      return [CX + r * Math.cos(a), CY - r * Math.sin(a)];
    };
    const draw = (ctx, t) => {
      for (const [name, colour, shape, dashed, width, size, start, dur] of SERIES) {
        const k = prog(t, start, dur);
        if (k <= 0) continue;
        const ours = name === 'Spatial-RSI';
        const pts = ROWS[name].slice(0, 9).map((v, i) => point(i, 100 * v / ROWS['Spatial-RSI'][i]));
        const [path, reached] = partialPath([...pts, pts[0]], k);
        polyline(ctx, path, colour, width, 1, dashed ? [13, 7] : null);
        pts.slice(0, Math.min(reached, 9)).forEach(p => marker(ctx, shape, p[0], p[1], size, colour));
        // the row of this method in the legend, with its average
        const y = ROW_Y0 + ORDER.indexOf(name) * ROW_STEP, a = prog(t, start, 0.35);
        polyline(ctx, [[LX, y], [LX + 62, y]], colour, width, a, dashed ? [14, 10] : null);
        marker(ctx, shape, LX + 31, y, size, colour, a);
        text(ctx, LX_NAME, y + 12, name, T_BODY, ours ? colour : INK, a, ours);
        text(ctx, LX_VALUE, y + 12, ROWS[name][9].toFixed(1), T_BODY, ours ? colour : INK, prog(t, start + dur, 0.3), ours, 'right');
      }
      const a = prog(t, NOTE_AT, 0.5);
      text(ctx, LX, 584, 'Highest score among spatial', T_BODY, INK, a);
      text(ctx, LX, 628, 'agents on all nine benchmarks', T_BODY, INK, a);
    };
    return {seconds: SECONDS, draw};
  })();

  /* ---------- clip 2: interactive tool use, then Spatial-RSI beside it ---------- */
  const comparison = (() => {
    const CARD_BG = [244, 246, 248], TINT = [251, 233, 222];
    const CARD_Y0 = 154, CARD_Y1 = 700, PAD = 22;
    const CARDS = {a: [40, 626], b: [654, 1240]};
    const Y_TITLE = CARD_Y0 + 52, FEED = [CARD_Y0 + 72, CARD_Y0 + 130], Y_REV = CARD_Y0 + 170;
    const FLOW = [CARD_Y0 + 190, CARD_Y0 + 400], STEP0 = FLOW[0] + 48, STEP = 46;
    const Y_ANS = CARD_Y0 + 460, Y_NOTE = CARD_Y0 + 508;
    const STEPS = ['Build a 3D scene', 'Locate the objects', 'Face the shoes'];
    const BAD_STEP = 'Mix up left and right', GOOD_STEP = 'Measure where the TV is';
    // times (s)
    const A_CARD = 0.3, A_STEP = [0.9, 1.4, 1.9, 2.4], A_FEED = 3.0, A_REV = 3.6, A_ANS = 4.3;
    const B_CARD = 5.1, B_FLOW = 5.6, B_FEED = 6.4, B_REV = 7.2, B_STEP = 8.0, B_ANS = 9.1, DIM = 9.9;

    const centred = (ctx, card, y, str, size, colour, alpha, bold = false, mark = null) => {
      const [x0, x1] = CARDS[card], w = textWidth(ctx, str, size, bold);
      const x = (x0 + x1 - w - (mark ? 46 : 0)) / 2;
      text(ctx, x, y, str, size, colour, alpha, bold);
      if (mark === 'x') crossMark(ctx, x + w + 16, y - 15, 32, alpha);
      if (mark === 'ok') checkMark(ctx, x + w + 14, y - 15, 34, alpha);
    };
    const stepLine = (ctx, card, row, number, str, colour, alpha, mark = null, markAlpha = 1, dx = 0) => {
      const [x0, x1] = CARDS[card], x = x0 + PAD + 20 + dx, y = STEP0 + row * STEP;
      text(ctx, x, y, `${number}.`, T_BODY, mix(colour, WHITE, 0.4), alpha);
      text(ctx, x + 44, y, str, T_BODY, colour, alpha);
      if (mark === 'x') crossMark(ctx, x1 - PAD - 52, y - 11, 26, alpha * markAlpha);
      if (mark === 'ok') checkMark(ctx, x1 - PAD - 54, y - 11, 28, alpha * markAlpha);
    };
    const shell = (ctx, card, title, colour, alpha) => {
      const [x0, x1] = CARDS[card];
      box(ctx, [x0, CARD_Y0, x1, CARD_Y1], CARD_BG, alpha, 16);
      centred(ctx, card, Y_TITLE, title, T_HEAD, colour, alpha, true);
      box(ctx, [x0 + PAD, FLOW[0], x1 - PAD, FLOW[1]], WHITE, alpha, 10, LINE);
    };
    const feedback = (ctx, card, str, alpha, ours = false) => {
      const [x0, x1] = CARDS[card];
      box(ctx, [x0 + PAD, FEED[0], x1 - PAD, FEED[1]], ours ? TINT : WHITE, alpha, 10, ours ? OURS : LINE, ours ? 2.5 : 1.5);
      centred(ctx, card, FEED[1] - 17, str, T_BODY, INK, alpha);
    };
    // the loop between feedback and workflow: an arrow up on the left, the revision, an arrow down on the right
    const revision = (ctx, card, str, t, start, ours = false) => {
      const [x0, x1] = CARDS[card], colour = ours ? OURS : MUTED;
      arrow(ctx, [x0 + PAD + 34, FLOW[0] - 6], [x0 + PAD + 34, FEED[1] + 6], colour, prog(t, start, 0.3), prog(t, start, 0.4));
      centred(ctx, card, Y_REV, str, T_BODY, colour, prog(t, start + 0.2, 0.35), ours);
      arrow(ctx, [x1 - PAD - 34, FEED[1] + 6], [x1 - PAD - 34, FLOW[0] - 6], colour, prog(t, start + 0.35, 0.3), prog(t, start + 0.35, 0.4));
    };
    const draw = (ctx, t) => {
      const same = mix(INK, FAINT, prog(t, DIM, 0.6)); // the steps both methods share fade at the end
      // left card: interactive tool use (the clip opens with the question alone)
      const shellA = prog(t, A_CARD, 0.45);
      if (shellA > 0) {
        shell(ctx, 'a', 'Interactive tool use', INK, shellA);
        const wrong = prog(t, A_ANS, 0.4);
        STEPS.forEach((str, i) => stepLine(ctx, 'a', i, i + 1, str, same, prog(t, A_STEP[i], 0.35)));
        stepLine(ctx, 'a', 3, 4, BAD_STEP, mix(INK, WRONG, wrong), prog(t, A_STEP[3], 0.35), 'x', wrong);
        feedback(ctx, 'a', 'Execution feedback', prog(t, A_FEED, 0.4));
        revision(ctx, 'a', 'Fix code', t, A_REV);
        centred(ctx, 'a', Y_ANS, 'Left-back', T_HEAD, INK, wrong, true, 'x');
        centred(ctx, 'a', Y_NOTE, 'Only a code bug was flagged', T_NOTE, MUTED, wrong);
      }
      // right card: Spatial-RSI, from the same workflow
      const shellB = prog(t, B_CARD, 0.45);
      if (shellB > 0) {
        shell(ctx, 'b', 'Spatial-RSI', OURS, shellB);
        const k = prog(t, B_FLOW, 0.5);
        STEPS.forEach((str, i) => stepLine(ctx, 'b', i, i + 1, str, same, k, null, 1, -24 * (1 - k)));
        // step 4 is replaced: the frame appears, the old step fades out, then the new one fades in
        const [x0, x1] = CARDS.b, y = STEP0 + 3 * STEP;
        outline(ctx, [x0 + PAD + 8, y - 35, x1 - PAD - 8, y + 13], OURS, prog(t, B_STEP, 0.3), 2.5, 8);
        const gone = prog(t, B_STEP + 0.4, 0.3);
        if (gone < 1) stepLine(ctx, 'b', 3, 4, BAD_STEP, WRONG, k * (1 - gone), 'x', 1, -24 * (1 - k));
        stepLine(ctx, 'b', 3, 4, GOOD_STEP, INK, prog(t, B_STEP + 0.75, 0.35), 'ok');
        feedback(ctx, 'b', 'Geometric feedback', prog(t, B_FEED, 0.4), true);
        revision(ctx, 'b', 'Evolve workflow', t, B_REV, true);
        const right = prog(t, B_ANS, 0.4);
        centred(ctx, 'b', Y_ANS, 'Right-back', T_HEAD, INK, right, true, 'ok');
        centred(ctx, 'b', Y_NOTE, 'TV 2.36 m right, 0.68 m back', T_NOTE, MUTED, right);
      }
    };
    return {seconds: SECONDS, draw};
  })();

  /* ---------- playback ---------- */
  function mount(canvas, clip) {
    const ctx = canvas.getContext('2d');
    const background = new Image();
    let time = 0, last = null, visible = true, paused = false, ready = false, request = 0;
    const paint = () => {
      const fade = ease((time - (clip.seconds - LOOP_FADE)) / LOOP_FADE); // fade into the first frame, then loop
      ctx.globalAlpha = 1;
      ctx.clearRect(0, 0, W, H);
      ctx.drawImage(background, 0, 0, W, H);
      ctx.globalAlpha = 1 - fade;
      clip.draw(ctx, time);
      ctx.globalAlpha = 1;
    };
    const tick = now => {
      request = 0;
      if (last !== null) time = (time + Math.min(0.1, (now - last) / 1000)) % clip.seconds;
      last = now;
      paint();
      schedule();
    };
    const schedule = () => {
      if (ready && visible && !paused) { if (!request) request = requestAnimationFrame(tick); }
      else { last = null; }
    };
    background.addEventListener('load', () => { ready = true; paint(); schedule(); });
    background.src = canvas.dataset.bg;
    canvas.addEventListener('click', () => { paused = !paused; schedule(); });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(entries => { visible = entries[entries.length - 1].isIntersecting; schedule(); }).observe(canvas);
    }
    canvas.showAt = seconds => { paused = true; time = seconds; if (ready) paint(); }; // for checking single frames
  }
  const CLIPS = {results: radar, comparison};
  document.querySelectorAll('canvas.clip-canvas').forEach(canvas => {
    if (CLIPS[canvas.dataset.clip]) mount(canvas, CLIPS[canvas.dataset.clip]);
  });
})();
