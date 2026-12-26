'use strict';
/* Spatial-RSI project page, draft C5 (draft C with the hero in several forms).
   Data: window.SUPPLEMENT (content.js) and window.SUPPLEMENT_EXTRA (extra-cases.js). The two highlight clips are drawn
   by clips.js. Every box is in pixels of its figure. */
(() => {
  const root = document.documentElement;
  const supplement = window.SUPPLEMENT || {};
  const extra = window.SUPPLEMENT_EXTRA || {};
  const still = window.matchMedia('(prefers-reduced-motion: reduce)');
  const phone = window.matchMedia('(max-width: 720px)');
  /* A small screen, upright or on its side, reads a case as one column (see the case viewer). hero.css names the
     same condition. */
  const oneColumn = window.matchMedia('(max-width: 720px), (max-height: 520px) and (max-width: 960px)');
  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];
  const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

  /* The web fonts are linked for print, so they never hold back the first paint. */
  const fonts = $('#web-fonts');
  if (fonts) fonts.media = 'all';

  /* ---------- small builders ---------- */
  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }
  function button(className, text) {
    const node = el('button', className, text);
    node.type = 'button';
    return node;
  }
  const ICONS = {
    check: 'M5 12.5l4.5 4.5L19 7.5',
    cross: 'M6.5 6.5l11 11M17.5 6.5l-11 11',
    dot: 'M12 12h.01',
    right: 'M9.5 5.5L16 12l-6.5 6.5',
  };
  function icon(name) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('class', 'icon');
    path.setAttribute('d', ICONS[name]);
    svg.append(path);
    return svg;
  }
  /* The mark of a result: a check, a cross, or a dot when the data gives no verdict. */
  function stamp(ok) {
    const node = el('span', 'stamp ' + (ok === true ? 'is-ok' : ok === false ? 'is-bad' : 'is-none'));
    node.append(icon(ok === true ? 'check' : ok === false ? 'cross' : 'dot'));
    if (ok !== undefined) {
      node.setAttribute('role', 'img');
      node.setAttribute('aria-label', ok ? 'Correct' : 'Incorrect');
    }
    return node;
  }
  function resultLine(result, className = 'result', tag = 'p') {
    const line = el(tag, className + (result.ok === true ? ' is-ok' : result.ok === false ? ' is-bad' : ''));
    line.append(stamp(result.ok), el('span', '', result.text));
    return line;
  }

  /* ---------- crops of a figure ---------- */
  /* Show the part `box` of a figure as the background of a node that has the shape of the box. */
  function crop(node, figure, box) {
    const [x0, y0, x1, y1] = box, w = x1 - x0, h = y1 - y0;
    node.style.backgroundImage = `url("${figure.src}")`;
    node.style.backgroundSize = `${(figure.width / w * 100).toFixed(3)}% ${(figure.height / h * 100).toFixed(3)}%`;
    node.style.backgroundPosition = `${(x0 / Math.max(1, figure.width - w) * 100).toFixed(3)}% ${(y0 / Math.max(1, figure.height - h) * 100).toFixed(3)}%`;
  }
  /* Run a task once a node comes near the viewport: a figure further down the page is not loaded before that. */
  const waiting = new WeakMap();
  const nearby = 'IntersectionObserver' in window ? new IntersectionObserver((entries, observer) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      observer.unobserve(entry.target);
      waiting.get(entry.target)();
    }
  }, {rootMargin: '900px 0px'}) : null;
  function whenNear(node, task) {
    if (!nearby) { task(); return; }
    waiting.set(node, task);
    nearby.observe(node);
  }
  const cropLater = (node, figure, box) => whenNear(node, () => crop(node, figure, box));
  /* The part `box` of a figure as a picture of its own, in the shape of the box. Its style gives it a size. */
  function figurePart(figure, box, label) {
    const node = el('div', 'v-crop');
    node.style.setProperty('--bw', box[2] - box[0]);
    node.style.setProperty('--bh', box[3] - box[1]);
    node.setAttribute('role', 'img');
    node.setAttribute('aria-label', label);
    cropLater(node, figure, box);
    return node;
  }
  /* The largest part of `box` that has the shape `aspect` (width / height); fx and fy place it inside the box. */
  function fit(box, aspect, fx = 0.5, fy = 0.5) {
    const [x0, y0, x1, y1] = box, w = x1 - x0, h = y1 - y0;
    if (w / h > aspect) {
      const part = h * aspect, left = x0 + (w - part) * fx;
      return [left, y0, left + part, y1];
    }
    const part = w / aspect, top = y0 + (h - part) * fy;
    return [x0, top, x1, top + part];
  }
  const union = boxes => [Math.min(...boxes.map(box => box[0])), Math.min(...boxes.map(box => box[1])),
                          Math.max(...boxes.map(box => box[2])), Math.max(...boxes.map(box => box[3]))];
  const boxOf = step => (step.boxes ? union(step.boxes) : step.box) || null;

  /* The single input pictures inside the question boxes of the figures, cut by eye without their number badges. They
     make the wall behind the title and the thumbnails of the cards. focus places the crop of a thumbnail, area is the
     part of the figure shown for the question when the box of the data holds more than the pictures, and light marks
     the figures that the wall uses on a phone. */
  const INPUTS = {
    'direction': {tiles: [[13, 755, 197, 1037], [229, 755, 413, 1037], [13, 1070, 197, 1352], [229, 1070, 413, 1352]]},
    'room-area': {tiles: [[13, 65, 197, 342], [229, 65, 413, 342], [13, 375, 197, 652], [229, 375, 413, 652]]},
    'two-revisions': {tiles: [[13, 100, 169, 280], [13, 355, 169, 535], [13, 610, 169, 790], [13, 865, 169, 1045]], light: true},
    'object-motion': {tiles: [[13, 140, 325, 293], [13, 326, 325, 524], [13, 557, 325, 755], [13, 830, 325, 986]]},
    'step-removed': {tiles: [[13, 98, 317, 535]], focus: [0.5, 0.22]},
    'step-replaced': {tiles: [[13, 669, 317, 977], [13, 1009, 317, 1317]]},
    'three-agents': {tiles: [[68, 30, 269, 149], [337, 30, 446, 149], [513, 30, 714, 149], [782, 30, 982, 149]], area: [10, 10, 1002, 168], light: true},
    'perception': {tiles: [[32, 187, 420, 430]], light: true},
    'program': {tiles: [[32, 618, 210, 860], [241, 618, 420, 860]], light: true},
    'response': {tiles: [[32, 1090, 210, 1290], [241, 1090, 420, 1290]], light: true},
  };

  /* ---------- the library: revision cases, the comparison, the residual errors ---------- */
  const KIND = {
    revision: {label: 'Revision Case', plural: 'Revision Cases'},
    comparison: {label: 'Comparison', plural: 'Comparison'},
    error: {label: 'Residual Error', plural: 'Residual Errors'},
  };
  const slug = text => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  const library = [
    ...(supplement.cases || []).map(item => [item, 'revision']),
    ...(extra.cases || []).map(item => [item, 'comparison']),
    ...(supplement.errors || []).map(item => [item, 'error']),
  ].map(([item, kind], index) => {
    const steps = item.steps || [];
    const last = steps[steps.length - 1];
    const lead = (item.overview || '').split('. ')[0];
    const bench = item.meta || (/^\S+$/.test(lead) ? lead : '');   // an error names its benchmark first in its overview
    return {...item, kind: KIND[item.kind] ? item.kind : kind, steps, bench, benchKey: slug(bench), number: index + 1,
            outcome: (last && last.result) || item.result || null};
  });
  const benchKeys = new Set(library.map(item => item.benchKey).filter(Boolean));
  const rowOf = item => item.row || [0, 0, item.figure.width, item.figure.height];
  const inputBox = item => (INPUTS[item.id] && INPUTS[item.id].area)
    || (item.questionBoxes && item.questionBoxes[item.questionBoxes.length - 1]) || rowOf(item);
  const numberOf = item => String(item.number).padStart(2, '0');

  const state = {bench: '', kind: '', id: '', step: 0};
  const matches = (item, filter) => (!filter.bench || item.benchKey === filter.bench) && (!filter.kind || item.kind === filter.kind);
  let refresh = () => {};
  let openCase = () => {};
  let closeCase = () => {};

  /* ---------- navigation: the bar leaves on the way down; mark the link of the section in view ---------- */
  function navigation() {
    const bar = $('.nav');
    if (bar) {
      // the bar returns when the page scrolls up, at the top of the page, when the pointer comes to the upper edge
      // of the window, and when one of its links takes the keyboard focus
      let last = window.scrollY;
      window.addEventListener('scroll', () => {
        const y = window.scrollY, step = y - last;
        if (y < 120) bar.classList.remove('is-away');
        else if (step > 4) bar.classList.add('is-away');
        else if (step < -4) bar.classList.remove('is-away');
        if (Math.abs(step) > 4) last = y;
      }, {passive: true});
      window.addEventListener('mousemove', event => { if (event.clientY < 70) bar.classList.remove('is-away'); }, {passive: true});
      bar.addEventListener('focusin', () => bar.classList.remove('is-away'));
    }
    const strip = $('.nav-links');
    if (!strip || !('IntersectionObserver' in window)) return;
    const links = new Map($$('a', strip).map(link => [link.getAttribute('href').slice(1), link]));
    let current = null;
    const mark = id => {
      const link = links.get(id) || null;
      if (link === current) return;
      if (current) current.removeAttribute('aria-current');
      current = link;
      if (link) link.setAttribute('aria-current', 'true');
      // on a narrow screen the links scroll in their capsule: keep the current one in the middle
      strip.scrollLeft = link ? link.offsetLeft - (strip.clientWidth - link.offsetWidth) / 2 : 0;
    };
    const watch = new IntersectionObserver(entries => {
      for (const entry of entries) if (entry.isIntersecting) mark(entry.target.id);
    }, {rootMargin: '-42% 0px -56% 0px'});
    $$('main > section[id]').forEach(section => watch.observe(section));
  }

  /* ---------- hero: pictures that mean something ----------
     The address picks the form (?hero=duo, cards, stage, reel, scene or wall) and the switch at the lower edge of the
     window changes it. Without a choice the page shows duo: a SimSpace scene, the views of such scenes, and one case
     at a time in front of them. cards: every card is a case with its question and its answer. stage: one case at a
     time with the answers of its workflows. reel: SimSpace scenes under the transformations and short loops of the
     overview video. scene: a SimSpace scene with the views of such scenes under it. wall: the picture wall of
     draft C. */
  /* The page has one form, trio: the scene and the case stand in the hero, and under the hero the SimSpace question
     runs at full size. */
  const FIRST = 'trio';
  const HEROES = [{key: 'trio'}];
  const CHECKS = ['Scene', 'Scaling', 'Reflection', 'Permutation'];
  const SCENES = (window.SIMSPACE_SCENES || []).filter(scene => scene.states && scene.states.length === CHECKS.length);
  /* What each state does to a scene, in the words of the paper for the three transformations. */
  const RULES = ['Reference answers are computed from the scene geometry.', 'Scaling multiplies distances and keeps directions.', 'Reflection exchanges left and right.', 'Permutation exchanges target and reference.'];
  const REEL = [
    ['Problem', 26.667], ['Key idea', 41.042], ['Abstraction', 56.708], ['Revision', 68.417], ['Geometric test', 79.75],
    ['Empirical test', 91.292], ['Recursion', 108.75], ['Case study', 125], ['Results', 162.667],
  ].map(([name, t], index) => ({name, t, src: `img/design-c5/reel_${index}.gif`}));
  const clock = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

  /* Play the overview video from a chapter. */
  function playFrom(t) {
    const chapter = $$('#chapters button').find(node => Number(node.dataset.t) === t), board = $('#video');
    if (board) board.scrollIntoView({behavior: still.matches ? 'auto' : 'smooth'});
    if (chapter) chapter.click();
  }
  /* The input pictures of a case in one frame of the shape `shape`: one picture when the first is wide. */
  function pictures(item, most, shape) {
    const input = INPUTS[item.id], boxes = input.tiles, first = boxes[0];
    const wide = (first[2] - first[0]) / (first[3] - first[1]) >= 1.3;
    const shown = wide ? boxes.slice(0, 1) : boxes.slice(0, most);
    const [fx, fy] = input.focus || [0.5, 0.5];
    const frame = el('span', 'pics');
    frame.style.setProperty('--n', shown.length);
    frame.style.aspectRatio = String(shape);
    for (const box of shown) {
      const tile = el('i');
      crop(tile, item.figure, fit(box, shape / shown.length, fx, fy));
      frame.append(tile);
    }
    return frame;
  }
  function caseCard(item) {
    const card = el('span', 'wcard'), body = el('span', 'wcard-body'), tags = el('span', 'wcard-tags');
    card.dataset.id = item.id;
    if (item.bench) tags.append(el('b', 'tag tag--bench', item.bench));
    tags.append(el('em', '', KIND[item.kind].label));
    body.append(tags, el('span', 'wcard-q', item.question || item.title || item.tab));
    if (item.outcome) body.append(resultLine(item.outcome, 'result', 'span'));
    card.append(pictures(item, 2, 1.6), body);
    return card;
  }
  function reelTile(clip) {
    const tile = el('span', 'wreel'), image = el('img'), plate = el('span', 'wreel-plate');
    tile.dataset.t = clip.t;
    image.src = clip.src;
    image.alt = '';
    image.width = 360;
    image.height = 202;
    plate.append(el('b', '', clip.name), el('em', '', clock(clip.t)));
    tile.append(image, plate);
    return tile;
  }
  /* A SimSpace scene: its view, its question and its reference answer, as built and under each transformation.
     The hero shows the state that its data-check names. The views are the frames of the release script, rendered again
     with furniture; with `card` the view carries its corner card (the plan of the scene: ring = reference, dot = target). */
  function sceneViews(scene, frame, card) {
    scene.states.forEach((state, k) => {
      const image = el('img');
      image.src = `img/design-c6/${card ? 'simc' : 'sim'}_${scene.slug}_${state.check}.png`;
      image.alt = '';
      image.width = 592;
      image.height = 444;
      image.dataset.t = k;
      frame.append(image);
    });
  }
  function sceneTile(scene) {
    const tile = el('span', 'wscene'), view = el('span', 'wscene-view'), body = el('span', 'wscene-body'), tags = el('span', 'wcard-tags');
    sceneViews(scene, view, true);
    tags.append(el('b', 'tag tag--bench', 'SimSpace'), el('em', '', scene.name));
    body.append(tags);
    scene.states.forEach((state, k) => {
      const check = el('b', 'wscene-check', CHECKS[k]), question = el('span', 'wscene-q', state.question), answer = el('span', 'wscene-a');
      answer.append(el('small', '', 'Reference answer'), el('b', '', state.answer));
      for (const part of [check, question, answer]) part.dataset.t = k;
      view.append(check);
      body.append(question, answer);
    });
    tile.append(view, body);
    return tile;
  }
  function sceneMini(scene) {
    const tile = el('a', 'wmini');
    tile.href = '#simspace';
    tile.title = scene.name;
    tile.setAttribute('aria-label', `SimSpace scene: ${scene.name}`);
    sceneViews(scene, tile);
    return tile;
  }

  /* One case at a time: its pictures, its question, and the answer of each workflow, one row after the other.
     `block` names the box that holds the card, `shape` is the width over the height of its pictures, and `most` is
     the largest count of answers a case may have to be shown. */
  function stage(inner, block = 'show show--stage', shape = 2.6, most = Infinity) {
    const list = library.filter(item => INPUTS[item.id] && item.steps.filter(step => step.result).length <= most);
    if (!list.length) return;
    const HOLD = 7600;
    const show = el('div', block), wrap = el('div', 'stage-wrap'), card = el('article', 'stage'), rail = el('div', 'stage-rail');
    wrap.append(el('i', 'stage-back'), card);
    show.append(wrap, rail);
    let at = 0, timer = 0, held = false, away = false;
    function arm() {
      window.clearTimeout(timer);
      if (still.matches || held || away || document.hidden) return;
      timer = window.setTimeout(() => { paint(at + 1); arm(); }, HOLD);
    }
    function paint(index) {
      at = (index + list.length) % list.length;
      const item = list[at], head = el('p', 'stage-head'), rows = el('ol', 'stage-rows'), open = button('stage-open', 'Open case');
      if (item.bench) head.append(el('span', 'tag tag--bench', item.bench));
      head.append(el('span', `tag tag--${item.kind}`, KIND[item.kind].label),
        el('span', 'stage-count', `${String(at + 1).padStart(2, '0')} / ${String(list.length).padStart(2, '0')}`));
      item.steps.filter(step => step.result).forEach((step, k) => {
        const row = el('li', 'stage-row');
        row.style.setProperty('--k', k);
        row.append(el('span', 'stage-step', step.label || ''), resultLine(step.result, 'result', 'span'));
        rows.append(row);
      });
      open.append(icon('right'));
      card.replaceChildren(head, pictures(item, 4, shape), el('h2', 'stage-q', item.question || item.title || item.tab), rows, open, el('i', 'stage-bar'));
      $$('button', rail).forEach((dot, k) => dot.setAttribute('aria-current', String(k === at)));
      card.classList.remove('is-in');
      void card.offsetWidth;
      card.classList.add('is-in');
    }
    list.forEach((item, k) => {
      const dot = button('stage-dot', ''), input = INPUTS[item.id], [fx, fy] = input.focus || [0.5, 0.5];
      dot.setAttribute('aria-label', `Case ${k + 1}: ${item.question || item.title || item.tab}`);
      crop(dot, item.figure, fit(input.tiles[0], 1, fx, fy));
      dot.addEventListener('click', () => { paint(k); arm(); });
      rail.append(dot);
    });
    card.addEventListener('click', () => openCase(list[at], 0));
    show.addEventListener('pointerenter', () => { held = true; show.classList.add('is-held'); window.clearTimeout(timer); });
    show.addEventListener('pointerleave', () => { held = false; show.classList.remove('is-held'); arm(); });
    document.addEventListener('visibilitychange', arm);
    inner.append(show);
    /* Where the block stands in the flow of the page (the hero in one column), it keeps the height of its tallest
       case, so that a new case moves nothing below it. Off the screen the cases stop taking turns. */
    let span = -1;
    function level() {
      span = show.offsetWidth;
      show.style.minHeight = '';
      if (window.getComputedStyle(show).position === 'absolute') return;
      const now = at;
      let tall = 0;
      list.forEach((item, k) => { paint(k); tall = Math.max(tall, show.offsetHeight); });
      paint(now);
      if (tall) show.style.minHeight = `${tall}px`;
    }
    if ('IntersectionObserver' in window) new IntersectionObserver(entries => { away = !entries[entries.length - 1].isIntersecting; if (span < 0) level(); arm(); }).observe(show);
    window.addEventListener('resize', () => { if (show.offsetWidth !== span) level(); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(level);
    paint(0);
    level();
    arm();
  }

  /* A SimSpace scene as an inked 3D model, with the link to its section. hero-ink.js mounts the model on the box. In
     the forms duo and trio the room stays in its plain state and plays the example question; where the hero has a
     clock of the states (stateClock), the model acts out the state on show. */
  function sceneFigure() {
    const figure = el('figure', 'scene scene--ink'), box = el('div', 'ink-room'), caption = el('figcaption'), link = el('a', '', 'A SimSpace Scene');
    box.dataset.inkHero = '';
    link.href = '#simspace';
    caption.append(link);
    figure.append(box, caption);
    return figure;
  }
  /* The state on show (Scene, Scaling, Reflection, Permutation): ONE clock for the block of scene prints, which
     follows data-check of the hero, and for the inked scene, which reads window.HeroClock in every frame. A state
     lasts `step` milliseconds of drawn time: the count moves on with each drawn frame (by 100 ms at most), so a
     state never changes while the page is not being drawn, and after a halt the block and the scene go on together.
     With `wait` the count begins when the scene says that it stands (begin), otherwise with the first drawn frame.
     A click on a chip of the block shows that state at once; the turns go on from it. Under reduced motion nothing
     takes turns, and a chosen state is held. */
  function stateClock(hero, step, wait) {
    let run = !wait, time = 0, last = null, fixed = null;
    const heard = [];
    /* The state at the frame with the time stamp `now`; without a time stamp, the state as it was last counted. */
    const at = now => {
      if (now > last || (last === null && now >= 0)) {
        if (last !== null && run && fixed === null && !still.matches) time += Math.min(100, now - last);
        last = now;
      }
      if (fixed !== null) return {check: fixed, u: step / 2, held: true};
      if (still.matches || !run) return {check: 0, u: 0, idle: true};
      return {check: Math.floor(time / step) % CHECKS.length, u: time % step};
    };
    const show = now => {
      const check = String(at(now).check);
      if (hero.dataset.check !== check) hero.dataset.check = check;
    };
    const turn = now => {
      show(now);
      requestAnimationFrame(turn);
    };
    if (!still.matches) requestAnimationFrame(turn);
    return {
      step, at,
      begin() { run = true; },
      choose(k) {
        if (still.matches) fixed = k;
        else { fixed = null; run = true; time = k * step; }
        show();
        heard.forEach(call => call(k));
      },
      listen(call) { heard.push(call); },
    };
  }
  /* The views of the SimSpace scenes in one row, and the names of the four states with the one on show marked. */
  function sceneStrip() {
    const row = el('div', 'scene-minis'), checks = el('p', 'scene-checks');
    for (const scene of SCENES) row.append(sceneMini(scene));
    CHECKS.forEach((name, k) => {
      const chip = el('span', '', name);
      chip.dataset.c = k;
      checks.append(chip);
    });
    return [row, checks];
  }
  /* What SimSpace does, shown with the room of the hero. The room is the scene state of the figure "SimSpace scene
     construction" of the paper. Its five input views stand in a row in the order of that figure, each with its
     number, and an arrow named SimSpace leads from the row to the abstract scene. The views are one group: no view
     is tied to one camera of the scene. */
  function inputViews() {
    const block = el('div', 'sim-in'), row = el('div', 'sim-views'), arrow = el('div', 'sim-arrow');
    for (let n = 1; n <= 5; n++) {
      const view = el('span', 'sim-view'), image = el('img'), number = el('i', '', String(n));
      image.src = `img/design-c6/input-view-${n}.jpg`;
      image.alt = `Input view ${n} of the bedroom`;
      image.width = 634;
      image.height = 476;
      image.loading = 'eager';
      number.setAttribute('aria-hidden', 'true');
      view.append(image, number);
      row.append(view);
    }
    arrow.append(el('i'), el('b', '', 'SimSpace'));
    block.append(el('b', 'sim-label', 'Input Views'), row, arrow);
    return block;
  }
  /* One question that the scene answers, as an example, with its reference answer. The text is the Object Frame
     question of that figure. hero-ink.js reads the question and the answer from the data of "Ask the scene" and
     writes them here, so the two parts of the page cannot differ, and it marks the question in the room. The text
     below stands when that script is missing. */
  const ASK = {question: 'If I am standing by the bed and facing the wardrobe, is the window to the left or the right of the wardrobe?', answer: 'Left'};
  function exampleQuestion() {
    const card = el('div', 'sim-ask'), question = el('p', 'sim-q'), answer = el('p', 'sim-a');
    question.append(el('span', 'sim-q-on', ASK.question), el('span', 'sim-q-off'));
    answer.append(el('small', '', 'Reference Answer'), el('b', '', ASK.answer), stamp(true));
    card.append(el('b', 'sim-kicker', 'Example Question'), question, answer, el('p', 'sim-rule', RULES[0]));
    return card;
  }
  /* The scene and the case in one picture: the input views in a row at the top, the arrow, the scene under it, the
     question with its reference answer under the scene, and the case beside them (no part covers another). A round
     of the picture (the views light up, the arrow is drawn, the question is asked and marked in the room, the
     answer comes) is played by hero-ink.js. Until then, and whenever nothing moves, every part is on show. */
  function duo(inner) {
    const show = el('div', 'show show--duo'), room = sceneFigure(), sticker = $('.sticker', inner);
    room.classList.add('duo-room');
    show.append(inputViews(), room, exampleQuestion());
    if (!still.matches) {
      show.classList.add('is-run');   // the parts wait for their turn in the round
      window.addEventListener('load', () => { if (!window.HeroInk) show.classList.remove('is-run'); });   // no script of the scene: the finished picture
    }
    inner.append(show);
    stage(show, 'duo-case', 3.2, 3);
    if (sticker) show.append(sticker);
  }
  /* A live part of the page: the page of that part in its embed form, mounted as a frame by live.js. `design` is the
     width in pixels at which the frame is drawn before it is scaled to its box (0: the frame takes the width of the box). */
  function liveBox(key, design, form) {
    const box = el('div', 'live');
    box.dataset.live = key;
    box.dataset.eager = 1;
    if (design) { box.dataset.designWidth = design; box.dataset.designAbove = form === 'mini' ? 900 : 1160; }
    if (form) box.dataset.form = form;
    return box;
  }
  /* The live question at the place of the turning scene: the row of input views with the arrow named SimSpace at
     the top right, and under it, across the box, the SimSpace question as a window with its name on a tab. The
     window asks the questions of the scene itself, so no example question stands beside it. */
  function askShow(inner) {
    const show = el('div', 'show show--duo show--ask'), win = el('div', 'ask-win'), tab = el('p', 'ask-tab'), open = el('a', '', 'Full size');
    const box = liveBox('ask', 1000, 'hero'), wide = window.matchMedia('(min-width: 1160px)');
    show.append(inputViews());
    open.href = '#simspace';
    tab.append(el('b', '', 'Live'), el('strong', '', 'Ask the Scene'), open);
    win.append(tab, box);
    show.append(win);
    inner.append(show);
    /* The window never stands on the title. Its width is the largest at which it clears both lines of the title (to
       the right of a line, or under it) and stays under the row of views and its arrow; measured on the page, in steps of 10 px.
       The box is scaled as a whole, so widths are counted in the pixels of the box and compared on the screen. */
    const inked = node => {
      const walk = document.createTreeWalker(node, NodeFilter.SHOW_TEXT), found = [];
      for (let text = walk.nextNode(); text; text = walk.nextNode()) {
        if (!text.nodeValue.trim()) continue;
        const range = document.createRange();
        range.selectNodeContents(text);
        for (const rect of range.getClientRects()) if (rect.width > 0 && rect.height > 0) found.push(rect);
      }
      return found.length ? {right: Math.max(...found.map(rect => rect.right)), bottom: Math.max(...found.map(rect => rect.bottom))} : null;
    };
    const LEAST = 380;
    function place() {
      const refit = () => { if (window.LiveFrames) window.LiveFrames.fit(box); };
      if (!wide.matches || !show.offsetWidth) { win.style.left = ''; refit(); return; }
      const area = show.getBoundingClientRect(), scale = area.width / show.offsetWidth;
      const lines = [$('.title-name', inner), $('.title-sub', inner)].map(node => node && inked(node)).filter(Boolean);
      const strip = $('.sim-in', show), under = strip ? strip.getBoundingClientRect().bottom + 12 : -Infinity;
      const frame = Number(box.dataset.h) || 640, head = tab.offsetHeight + 10;
      let width = show.offsetWidth;
      for (; width > LEAST; width -= 10) {
        const left = area.right - width * scale, top = area.bottom - (head + frame * width / 1000) * scale;
        if (top >= under && lines.every(line => left >= line.right + 18 || top >= line.bottom + 14)) break;
      }
      win.style.left = `${show.offsetWidth - width}px`;
      refit();
    }
    place();
    box.addEventListener('liveheight', place);
    window.addEventListener('resize', place);
    window.addEventListener('load', place);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(place);
    if (window.LiveFrames) window.LiveFrames.mount(box);
  }
  /* Under the hero the SimSpace question runs at full size: it comes up from its section together with its caption.
     The method loop and the case replay run once, in their sections. */
  function trio(hero) {
    if (window.matchMedia('(max-width: 899px)').matches) return;   // a narrow window keeps the question in its section
    const full = $('#simspace .live[data-live="ask"]');
    if (!full) return;
    const band = el('section', 'trio'), wrap = el('div', 'wrap'), open = el('div', 'trio-open'), cap = full.previousElementSibling;
    band.setAttribute('aria-label', 'Ask the Scene');
    open.id = 'ask-live';
    if (cap && cap.classList.contains('live-cap')) { cap.classList.remove('reveal'); open.append(cap); }
    full.classList.remove('reveal');
    full.dataset.eager = 1;
    open.append(full);
    wrap.append(open);
    band.append(wrap);
    hero.after(band);
    if (window.LiveFrames) window.LiveFrames.mount(full);
  }
  /* A SimSpace scene with the views of SimSpace scenes under it; without the scene data, four loops of the method. */
  function sceneShow(inner) {
    const show = el('div', 'show show--scene');
    show.append(sceneFigure());
    if (SCENES.length) {
      show.append(...sceneStrip());
    } else {
      const row = el('div', 'scene-loops');
      for (const clip of REEL) if (['Abstraction', 'Geometric test', 'Empirical test', 'Recursion'].includes(clip.name)) row.append(reelTile(clip));
      row.addEventListener('click', event => { const loop = event.target.closest('.wreel'); if (loop) playFrom(Number(loop.dataset.t)); });
      show.append(row);
    }
    inner.append(show);
  }

  function wall() {
    const node = $('#wall'), hero = $('.hero'), inner = $('.hero-inner');
    if (!node || !hero || !inner) return;
    const asked = new URLSearchParams(location.search).get('hero') || new URLSearchParams(location.hash.slice(1)).get('hero');
    const mode = (HEROES.find(entry => entry.key === asked) || HEROES.find(entry => entry.key === FIRST)).key;
    hero.dataset.hero = mode === 'trio' ? 'duo' : mode;   // trio is the duo form with the SimSpace question under the hero
    if (mode === 'trio') hero.dataset.row = 'trio';
    hero.dataset.check = 0;
    if (['reel', 'scene'].includes(mode) && SCENES.length) {   // the transformation on show; the forms duo, trio and ask show the room in its plain state
      /* A form with the inked scene gives each state the 3.2 s that the scene needs to act it out, and the turns
         begin when the scene stands. If the script of the scene is missing, they begin with the load of the page. */
      const inked = mode === 'scene', clock = stateClock(hero, inked ? 3200 : 2400, inked);
      const choose = event => {
        const chip = event.target.closest ? event.target.closest('.scene-checks [data-c]') : null;
        if (!chip || (event.type === 'keydown' && event.key !== 'Enter' && event.key !== ' ')) return;
        event.preventDefault();
        clock.choose(Number(chip.dataset.c));
      };
      hero.addEventListener('click', choose);
      hero.addEventListener('keydown', choose);
      if (inked) {
        window.HeroClock = clock;
        window.addEventListener('load', () => { if (!window.HeroInk) clock.begin(); });
      }
    }
    const chips = () => $$('.scene-checks [data-c]', hero).forEach(chip => { chip.tabIndex = 0; chip.setAttribute('role', 'button'); });   // the chips of the block choose a state
    if (mode === 'trio') { duo(inner); trio(hero); return; }
    if (mode === 'stage') { stage(inner); return; }
    if (mode === 'scene') { sceneShow(inner); chips(); return; }
    if (navigator.connection && navigator.connection.saveData) return;
    const plain = mode === 'wall';
    const SPEED = plain ? 15 : 11, SET = plain ? 7 : 3;   // pixels per second, tiles in one set of a column
    function makers() {
      if (mode === 'cards') return library.filter(item => INPUTS[item.id]).map(item => () => caseCard(item));
      if (mode === 'reel') {
        const list = [];
        for (let k = 0; k < Math.max(SCENES.length, REEL.length); k++) {   // a scene, then a loop
          if (SCENES[k]) list.push(() => sceneTile(SCENES[k]));
          if (REEL[k]) list.push(() => reelTile(REEL[k]));
        }
        return list;
      }
      const small = phone.matches;
      const sources = library.filter(item => INPUTS[item.id] && (!small || INPUTS[item.id].light));
      const list = [];
      for (let k = 0; k < 4; k++) {   // case by case, so that neighbours differ
        for (const item of sources) if (INPUTS[item.id].tiles[k]) list.push([item.figure, INPUTS[item.id].tiles[k]]);
      }
      return list.map(([figure, box]) => () => {
        const tile = el('i');
        tile.style.aspectRatio = `${box[2] - box[0]} / ${box[3] - box[1]}`;
        crop(tile, figure, box);
        return tile;
      });
    }
    function build() {
      node.replaceChildren();
      const make = makers();
      if (!make.length) return;
      const probe = el('div', 'wall-col');
      node.append(probe);
      const gap = parseFloat(getComputedStyle(node).columnGap) || 14;
      const count = clamp(Math.ceil(node.clientWidth / (probe.offsetWidth + gap)) + 1, 4, 14);
      probe.remove();
      const columns = [];
      for (let c = 0; c < count; c++) {
        const column = el('div', 'wall-col');
        for (let k = 0; k < SET; k++) column.append(make[(c * (plain ? SET : SET + 1) + k) % make.length]());
        node.append(column);
        columns.push(column);
      }
      // A drifting column repeats its set until it is longer than the wall by one set, so the drift loops without a
      // seam. A column at rest only has to reach the lower edge of the wall.
      const live = !phone.matches && !still.matches;
      const reach = node.clientHeight;
      const heights = columns.map(column => column.offsetHeight + gap);
      columns.forEach((column, c) => {
        const set = [...column.children], height = heights[c], phase = (c * 0.37) % 1;
        const sets = live ? Math.ceil(reach / height) + 1 : Math.ceil(reach / height + phase);
        for (let k = 1; k < sets; k++) set.forEach(tile => column.append(tile.cloneNode(true)));
        column.style.setProperty('--shift', -height + 'px');
        column.style.setProperty('--rest', -Math.round(height * phase) + 'px');
        column.style.setProperty('--dur', Math.round(height / SPEED) + 's');
        column.style.animationDelay = -Math.round(height / SPEED * phase) + 's';
      });
      node.classList.toggle('is-live', live);
    }
    build();
    node.addEventListener('click', event => {
      const card = event.target.closest('.wcard'), loop = event.target.closest('.wreel'), scene = event.target.closest('.wscene');
      const item = card && library.find(entry => entry.id === card.dataset.id), simspace = $('#simspace');
      if (item) openCase(item, 0);
      else if (loop) playFrom(Number(loop.dataset.t));
      else if (scene && simspace) simspace.scrollIntoView({behavior: still.matches ? 'auto' : 'smooth'});
    });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(entries => node.classList.toggle('is-paused', !entries[entries.length - 1].isIntersecting)).observe(hero);
    }
    let width = window.innerWidth, height = window.innerHeight, timer = 0;
    window.addEventListener('resize', () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (Math.abs(window.innerWidth - width) < 48 && window.innerHeight - height < 120) return;
        width = window.innerWidth;
        height = window.innerHeight;
        build();
      }, 220);
    });
    still.addEventListener('change', build);
    phone.addEventListener('change', build);
  }

  /* ---------- highlight clips: a button for the pause that clips.js gives to a click on the canvas ---------- */
  function clips() {
    $$('.clip').forEach(card => {
      const canvas = $('canvas.clip-canvas', card), toggle = $('.clip-toggle', card);
      if (!canvas || !toggle) return;
      if (!canvas.showAt) {   // clips.js did not run: show the still picture
        canvas.style.background = `url("${canvas.dataset.bg}") center / cover`;
        return;
      }
      let paused = false;
      const label = () => { toggle.textContent = paused ? 'Play' : 'Pause'; };
      canvas.addEventListener('click', () => { paused = !paused; label(); });
      toggle.addEventListener('click', () => canvas.click());
      if (still.matches) { canvas.showAt(13.5); paused = true; }   // the finished picture, at rest
      label();
      toggle.hidden = false;
    });
  }

  /* ---------- overview video: chapters ---------- */
  function video() {
    const player = $('#overview-video'), chapters = $$('#chapters button');
    if (!player || !chapters.length) return;
    chapters.forEach(chapter => chapter.addEventListener('click', () => {
      const jump = () => { player.currentTime = Number(chapter.dataset.t); };
      if (player.readyState > 0) jump(); else player.addEventListener('loadedmetadata', jump, {once: true});
      const started = player.play();
      if (started && started.catch) started.catch(() => {});
    }));
    /* The strip has six parts, and under two of them the steps they hold: the part that plays is marked, and inside it the step. */
    const parts = chapters.filter(chapter => chapter.classList.contains('part')), steps = chapters.filter(chapter => !chapter.classList.contains('part'));
    const reached = (list, now) => { let at = null; for (const chapter of list) if (now >= Number(chapter.dataset.t)) at = chapter; return at; };
    player.addEventListener('timeupdate', () => {
      const now = player.currentTime + 0.05, part = player.currentTime > 0 ? reached(parts, now) : null;
      const step = part ? reached(steps.filter(node => node.closest('ol > li') === part.parentElement), now) : null;
      chapters.forEach(chapter => { if (chapter === part || chapter === step) chapter.setAttribute('aria-current', 'true'); else chapter.removeAttribute('aria-current'); });
    });
  }

  /* ---------- a figure in a frame ---------- */
  /* show(box) keeps the box clear and fades the rest of the figure. When the figure is small in its frame, or when
     `near` is set, the frame also moves in on the box, and a button brings the whole figure back. row is the part of
     the figure that the frame shows. */
  function createStage(node, figure, row, near = false) {
    const [x0, y0, x1, y1] = row || [0, 0, figure.width, figure.height];
    const w = x1 - x0, h = y1 - y0;
    let image = $('img', node);
    if (!image) {
      image = el('img');
      image.alt = figure.alt || '';
      image.width = figure.width;
      image.height = figure.height;
      image.loading = 'lazy';
      image.decoding = 'async';
      image.src = figure.src;
    }
    const plane = el('div', 'plane'), spot = el('div', 'spot is-off'), toggle = button('stage-btn');
    plane.style.width = w + 'px';
    plane.style.height = h + 'px';
    Object.assign(image.style, {width: figure.width + 'px', height: figure.height + 'px', left: -x0 + 'px', top: -y0 + 'px'});
    plane.append(image, spot);
    toggle.hidden = true;
    node.replaceChildren(plane, toggle);
    node.classList.add('is-live');
    node.style.setProperty('--ratio', `${w} / ${h}`);
    let box = null, wide = false;

    function layout(glide) {
      const sw = node.clientWidth, sh = node.clientHeight;
      if (!sw || !sh) return;
      const whole = Math.min(sw / w, sh / h);
      const zooms = Boolean(box) && (near || whole < 0.5);
      // the clear part: the box with a little room, never over the edge of the figure
      const part = box
        ? [Math.max(box[0] - x0 - 5, 3), Math.max(box[1] - y0 - 5, 3), Math.min(box[2] - x0 + 5, w - 3), Math.min(box[3] - y0 + 5, h - 3)]
        : [0, 0, w, h];
      let scale = whole, cx = w / 2, cy = h / 2;
      if (zooms && !wide) {
        const margin = clamp(sw * 0.04, 12, 30);
        scale = Math.max(whole, Math.min((sw - 2 * margin) / (part[2] - part[0]), (sh - 2 * margin) / (part[3] - part[1]), 1.15));
        cx = (part[0] + part[2]) / 2;
        cy = (part[1] + part[3]) / 2;
      }
      // keep the figure in the frame: centred when it is smaller, edge to edge when it is larger
      const settle = (offset, size, view) => (size * scale <= view ? (view - size * scale) / 2 : clamp(offset, view - size * scale - 12, 12));
      const tx = settle(sw / 2 - scale * cx, w, sw), ty = settle(sh / 2 - scale * cy, h, sh);
      node.classList.toggle('is-still', !glide);
      plane.style.transform = `translate(${tx.toFixed(1)}px, ${ty.toFixed(1)}px) scale(${scale.toFixed(4)})`;
      plane.style.setProperty('--inv', (1 / scale).toFixed(3));
      Object.assign(spot.style, {left: part[0] + 'px', top: part[1] + 'px', width: part[2] - part[0] + 'px', height: part[3] - part[1] + 'px'});
      spot.classList.toggle('is-off', !box);
      node.classList.toggle('is-wide', zooms && wide);
      toggle.hidden = !zooms;
      toggle.textContent = wide ? 'Zoom in' : 'Whole figure';
      if (!glide) {
        void node.offsetWidth;
        node.classList.remove('is-still');
      }
    }
    toggle.addEventListener('click', () => { wide = !wide; layout(true); });
    const watcher = 'ResizeObserver' in window ? new ResizeObserver(() => layout(false)) : null;
    if (watcher) watcher.observe(node);
    return {
      show(next, glide = true) { box = next || null; layout(glide); },
      destroy() { if (watcher) watcher.disconnect(); },
    };
  }

  /* ---------- figures read part by part: method and SimSpace ---------- */
  /* A rail of steps, the figure with the part of the current step clear, and the text of the step under it.
     steps: [{label, title, text, box}]. With autoplay the walk plays once by itself while the figure is in view, one
     step every 4.5 seconds; a click or an arrow key hands the control to the reader for good. */
  function createWalk(host, {figure, row, steps, stageNode, autoplay}) {
    const rail = el('ol', 'walk-rail');
    const frame = stageNode ? stageNode.parentNode : el('figure', 'walk-figure');
    if (!stageNode) {
      stageNode = el('div', 'stage');
      frame.append(stageNode);
    }
    const count = el('p', 'walk-count'), title = el('h3'), text = el('p', 'walk-text');
    const words = el('div', 'walk-words'), nav = el('div', 'walk-nav'), note = el('div', 'walk-note');
    const prev = button('btn', 'Previous'), next = button('btn btn--primary', 'Next');
    const play = autoplay ? button('btn btn--quiet', 'Play') : null;
    words.append(count, title, text);
    nav.append(prev, next);
    note.append(words, nav);
    host.replaceChildren(rail, frame, note);
    const stage = createStage(stageNode, figure, row);
    const last = steps.length - 1;
    let index = 0, timer = 0, playing = false, seen = !play;
    let unplayed = Boolean(play) && !still.matches;   // the walk has not yet played by itself

    /* The timer runs while the walk plays and its figure is in view. */
    function pace() {
      const on = playing && seen;
      if (on && !timer) timer = window.setInterval(() => { if (index === last) halt(); else show(index + 1); }, 4500);
      if (!on && timer) {
        window.clearInterval(timer);
        timer = 0;
      }
      if (play) play.textContent = playing ? 'Pause' : 'Play';
      words.setAttribute('aria-live', playing ? 'off' : 'polite');
    }
    function halt() {
      playing = unplayed = false;
      pace();
    }
    const tabs = steps.map((step, i) => {
      const item = el('li'), tab = button('');
      tab.append(el('span', 'n', String(i + 1)), step.label);
      tab.addEventListener('click', () => { halt(); show(i); });
      item.append(tab);
      rail.append(item);
      return tab;
    });
    function show(i, glide = true) {
      index = clamp(i, 0, last);
      const step = steps[index];
      tabs.forEach((tab, k) => {
        if (k === index) tab.setAttribute('aria-current', 'step'); else tab.removeAttribute('aria-current');
        tab.classList.toggle('is-done', k < index);
      });
      rail.scrollLeft = tabs[index].parentNode.offsetLeft - (rail.clientWidth - tabs[index].offsetWidth) / 2;
      count.textContent = `Step ${index + 1} of ${steps.length}`;
      title.textContent = step.title || step.label;
      text.textContent = step.text;
      prev.disabled = index === 0;
      next.disabled = index === last;
      stage.show(boxOf(step), glide);
    }
    prev.addEventListener('click', () => { halt(); show(index - 1); });
    next.addEventListener('click', () => { halt(); show(index + 1); });
    if (play) {
      nav.append(play);
      play.addEventListener('click', () => {
        if (playing) { halt(); return; }
        unplayed = false;
        playing = true;
        show(index === last ? 0 : index + 1);
        pace();
      });
      if ('IntersectionObserver' in window) {
        new IntersectionObserver(entries => {
          const ratio = entries[entries.length - 1].intersectionRatio;
          seen = ratio >= 0.19;
          if (unplayed && ratio >= 0.59) {
            unplayed = false;
            playing = true;
          }
          pace();
        }, {threshold: [0.2, 0.6]}).observe(stageNode);
      } else {
        seen = true;
      }
    }
    show(0, false);
    pace();
    return {step(delta) { halt(); show(index + delta); }};
  }
  function walkKeys(host, walk) {
    host.addEventListener('keydown', event => {
      const delta = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
      if (!delta) return;
      event.preventDefault();
      walk.step(delta);
    });
  }
  function method() {
    const host = $('#method-walk');
    const image = host && $('.stage img', host);
    if (!image) return;
    const steps = $$('.walk-steps li', host).map(item => ({
      label: item.dataset.label,
      title: $('h3', item).textContent,
      text: $('p', item).textContent,
      box: item.dataset.box ? item.dataset.box.split(',').map(Number) : null,
    }));
    const figure = {src: image.getAttribute('src'), width: Number(image.getAttribute('width')), height: Number(image.getAttribute('height')), alt: image.alt};
    walkKeys(host, createWalk(host, {figure, steps, stageNode: image.parentNode, autoplay: true}));
  }
  function simspace() {
    const reader = $('#simspace-reader'), tabList = $('#simspace-tabs'), panels = $('#simspace-panels');
    const items = supplement.simspace || [];
    if (!reader || !items.length) return;
    const tabs = items.map((item, i) => {
      const tab = button('', item.tab), panel = el('div', 'walk');
      tab.id = 'simspace-tab-' + item.id;
      panel.id = 'simspace-panel-' + item.id;
      tab.setAttribute('role', 'tab');
      tab.setAttribute('aria-controls', panel.id);
      panel.setAttribute('role', 'tabpanel');
      panel.setAttribute('aria-labelledby', tab.id);
      panels.append(panel);
      walkKeys(panel, createWalk(panel, {figure: item.figure, row: item.row,
        steps: [{label: 'Overview', title: item.tab, text: item.overview}, ...(item.steps || [])]}));
      tab.addEventListener('click', () => pick(i));
      tabList.append(tab);
      return tab;
    });
    function pick(i) {
      tabs.forEach((tab, k) => {
        tab.setAttribute('aria-selected', String(k === i));
        tab.tabIndex = k === i ? 0 : -1;
        panels.children[k].hidden = k !== i;
      });
    }
    tabList.addEventListener('keydown', event => {
      const delta = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
      if (!delta) return;
      event.preventDefault();
      const i = (tabs.indexOf(document.activeElement) + delta + tabs.length) % tabs.length;
      pick(i);
      tabs[i].focus();
    });
    tabList.hidden = items.length < 2;
    pick(0);
    reader.hidden = false;
    // the figures of the other tabs load together with the open one, so a change of tab shows its figure at once
    whenNear(reader, () => $$('img', panels).forEach(image => { image.loading = 'eager'; }));
  }

  /* ---------- case library: cards, filters ---------- */
  const THUMB = 2;   // width / height of a card thumbnail
  function thumbnail(item) {
    const node = el('div', 'item-thumb');
    const input = INPUTS[item.id];
    const boxes = input ? input.tiles.slice(0, 4) : [inputBox(item)];
    const shape = boxes.reduce((sum, box) => sum + (box[2] - box[0]) / (box[3] - box[1]), 0) / boxes.length;
    // one row of pictures, or two rows of two: the layout whose cells are closest in shape to the pictures
    const layouts = boxes.length === 4 ? [[4, 1], [2, 2]] : [[boxes.length, 1]];
    const off = ([cols, rows]) => Math.abs(Math.log(THUMB * rows / cols / shape));
    const [cols, rows] = layouts.sort((a, b) => off(a) - off(b))[0];
    const [fx, fy] = (input && input.focus) || [0.5, 0.5];
    node.style.setProperty('--cols', cols);
    node.setAttribute('aria-hidden', 'true');
    boxes.forEach(box => {
      const tile = el('i');
      cropLater(tile, item.figure, fit(box, THUMB * rows / cols, fx, fy));
      node.append(tile);
    });
    return node;
  }
  function metaLine(item) {
    const line = el('p', 'item-meta');
    if (item.bench) line.append(el('span', 'tag tag--bench', item.bench));
    line.append(el('span', `tag tag--${item.kind}`, KIND[item.kind].label), el('span', 'item-name', item.tab));
    return line;
  }
  function questionLink(item) {
    const heading = el('h3', 'item-q'), link = el('a', '', item.question || item.title || item.tab);
    link.href = '#case=' + item.id;
    heading.append(link);
    return heading;
  }
  /* An exam item: the input pictures, the benchmark, the question, and the mark of the last step. */
  function card(item) {
    const node = el('article', `item item--${item.kind} reveal`), body = el('div', 'item-body');
    body.append(metaLine(item), questionLink(item));
    if (item.outcome) {
      const out = resultLine(item.outcome, 'result item-out');
      out.append(el('span', 'item-steps', `${item.steps.length} steps`));
      body.append(out);
    }
    node.append(thumbnail(item), el('span', 'item-num', numberOf(item)), body);
    return node;
  }
  /* The comparison: one question, and the agents side by side with their answers. */
  function pairCard(item) {
    const node = el('article', `item item--wide item--${item.kind} reveal`);
    const top = el('div', 'pair-top'), words = el('div', 'pair-words'), strip = el('div', 'pair-strip'), columns = el('div', 'pair-cols');
    const area = inputBox(item);
    strip.style.aspectRatio = `${area[2] - area[0]} / ${area[3] - area[1]}`;
    strip.setAttribute('aria-hidden', 'true');
    cropLater(strip, item.figure, area);
    words.append(metaLine(item), questionLink(item), el('p', 'pair-ref', `${item.referenceLabel || 'Reference'}: ${item.reference}`));
    top.append(words, strip);
    item.steps.forEach((step, i) => {
      const column = el('div', 'pair-col' + (step.result && step.result.ok ? ' is-ok' : ''));
      const name = el('h4', 'pair-agent'), link = el('a', '', step.label);
      link.href = `#case=${item.id}&step=${i + 1}`;
      name.append(link);
      column.append(name, el('p', 'pair-text', step.text));
      if (step.result) column.append(resultLine(step.result));
      columns.append(column);
    });
    node.append(el('span', 'item-num', numberOf(item)), top, columns);
    return node;
  }
  function filter(change) {
    Object.assign(state, change);
    refresh();
    writeHash();
  }
  function libraryUi() {
    const grid = $('#lib-grid'), panel = $('#filters'), count = $('#filter-count'), reset = $('#filter-reset');
    if (!grid || !panel || !library.length) return;
    const cards = new Map(library.map(item => [item, item.kind === 'comparison' ? pairCard(item) : card(item)]));
    cards.forEach((node, item) => {
      node.style.setProperty('--d', (item.number - 1) % 3 * 80 + 'ms');
      node.addEventListener('animationend', () => node.classList.remove('is-back'));
    });
    grid.append(...cards.values());

    const benches = [];
    library.forEach(item => {
      if (item.bench && !benches.some(option => option.key === item.benchKey)) benches.push({key: item.benchKey, label: item.bench});
    });
    const kinds = Object.keys(KIND).filter(key => library.some(item => item.kind === key)).map(key => ({key, label: KIND[key].plural}));
    const chips = [];
    for (const [name, options] of [['bench', benches], ['kind', kinds]]) {
      [{key: '', label: 'All'}, ...options].forEach(option => {
        const chip = button('chip', option.label), total = el('b');
        chip.append(total);
        chip.addEventListener('click', () => filter({[name]: state[name] === option.key ? '' : option.key}));
        $('#chips-' + name).append(chip);
        chips.push({name, key: option.key, chip, total});
      });
    }
    reset.addEventListener('click', () => filter({bench: '', kind: ''}));
    refresh = () => {
      chips.forEach(({name, key, chip, total}) => {
        const n = library.filter(item => matches(item, {...state, [name]: key})).length;   // what this chip would show
        total.textContent = n;
        chip.setAttribute('aria-pressed', String(state[name] === key));
        chip.disabled = n === 0 && state[name] !== key;
      });
      let shown = 0;
      cards.forEach((node, item) => {
        const show = matches(item, state);
        node.classList.toggle('is-back', show && node.hidden);   // a card that comes back pops in
        node.hidden = !show;
        if (show) shown++;
      });
      count.textContent = `${shown} of ${library.length}`;
      reset.hidden = !(state.bench || state.kind);
    };
    refresh();
    panel.hidden = false;
  }
  function tickets() {
    const host = $('#error-links');
    const errors = library.filter(item => item.kind === 'error');
    if (!host || !errors.length) return;
    errors.forEach(item => {
      const link = el('a', 'ticket'), thumb = el('i');
      link.href = '#case=' + item.id;
      cropLater(thumb, item.figure, fit(INPUTS[item.id] ? INPUTS[item.id].tiles[0] : inputBox(item), 1));
      link.append(thumb, el('span', '', item.tab), icon('right'));
      host.append(link);
    });
    host.hidden = false;
  }

  /* ---------- case viewer ---------- */
  /* Step 0 is the overview with the question; steps 1 to n are the steps of the data. A revision case or an error
     shows the figure beside the steps, and the frame moves in on the box of the step. The comparison shows the parts
     of its figure side by side, one per agent. */
  function viewer() {
    const dialog = $('#viewer');
    if (!dialog || !dialog.showModal) return;
    const tags = $('#viewer-tags'), title = $('#viewer-title'), count = $('#viewer-count'), body = $('#viewer-body');
    const dots = $('#viewer-dots'), label = $('#viewer-step'), prev = $('#viewer-prev'), next = $('#viewer-next');
    const casePrev = $('#viewer-case-prev'), caseNext = $('#viewer-case-next');
    const view = {item: null, steps: [], step: 0, stage: null, paint: null, track: null};
    const pool = () => {
      const shown = library.filter(item => matches(item, state));
      return shown.includes(view.item) ? shown : library;
    };

    /* On a small screen the body of the dialog is one column that scrolls, with every step open and its part of the
       figure at the width of the screen. The dialog brings a step to the top of the body, and a scroll by hand names
       the step that is being read. */
    let seeking = false, settle = 0, ticking = false;
    function seek(node, glide) {
      const top = node ? node.getBoundingClientRect().top - body.getBoundingClientRect().top + body.scrollTop - 8 : 0;
      seeking = true;
      clearTimeout(settle);
      settle = setTimeout(() => { seeking = false; }, 400);
      body.scrollTo({top, behavior: glide && !still.matches ? 'smooth' : 'auto'});
    }
    /* The last of the nodes whose top has passed a line in the upper part of the body, or -1; the last node at the end. */
    function reading(nodes) {
      const line = body.getBoundingClientRect().top + body.clientHeight * 0.3;
      let at = -1;
      nodes.forEach((node, i) => { if (node.getBoundingClientRect().top <= line) at = i; });
      return body.scrollTop + body.clientHeight >= body.scrollHeight - 4 ? nodes.length - 1 : at;
    }
    body.addEventListener('scroll', () => {
      if (seeking) {   // the scroll that the dialog started: wait until it rests
        clearTimeout(settle);
        settle = setTimeout(() => { seeking = false; }, 160);
        return;
      }
      if (ticking || !view.track || !oneColumn.matches) return;
      ticking = true;
      requestAnimationFrame(() => {
        ticking = false;
        if (seeking || !view.track || !oneColumn.matches) return;
        const step = view.track();
        if (step === view.step) return;
        view.step = state.step = step;
        paint(true, false);
        writeHash();
      });
    }, {passive: true});
    /* The pictures of the question side by side: the first picture of the one-column form. */
    function inputTiles(item) {
      const tiles = (INPUTS[item.id] && INPUTS[item.id].tiles) || [inputBox(item)];
      const strip = el('div', 'v-tiles');
      const lying = tiles.every(tile => tile[2] - tile[0] > (tile[3] - tile[1]) * 1.25);
      strip.style.setProperty('--n', Math.min(tiles.length, lying ? 2 : 4));
      tiles.forEach((tile, i) => strip.append(figurePart(item.figure, tile, `Input view ${i + 1}`)));
      return strip;
    }

    function questionBlock(item) {
      const block = el('div', 'v-question'), reference = el('p', 'v-ref');
      block.append(el('p', 'v-label', 'Question'), el('p', 'v-q', item.question));
      if (item.options) {
        const list = el('ul', 'v-options');
        item.options.forEach(option => {
          const entry = el('li'), cut = option.indexOf(' ');
          if (cut > 0) {
            entry.dataset.letter = option.slice(0, cut);
            entry.append(el('span', 'bubble', option.slice(0, cut)), el('span', '', option.slice(cut + 1)));
          } else {
            entry.textContent = option;
          }
          list.append(entry);
        });
        block.append(list);
      }
      reference.append(el('span', 'v-label', item.referenceLabel || 'Reference'), el('span', '', item.reference));
      block.append(reference);
      return block;
    }
    function buildSteps(item) {
      const frame = el('div', 'viewer-stage'), stageNode = el('div', 'stage'), panel = el('div', 'viewer-panel'), list = el('ol', 'v-steps');
      frame.append(stageNode);
      if (item.title) panel.append(el('p', 'v-title', item.title));
      if (item.question) panel.append(questionBlock(item));
      const rows = view.steps.map((step, i) => {
        const row = el('li', 'v-step'), head = button('v-step-head'), more = el('div', 'v-step-body');
        head.append(el('span', 'n', String(i)), el('span', 'l', step.label));
        if (step.result && step.result.ok !== undefined) head.append(stamp(step.result.ok));
        head.addEventListener('click', () => go(i));
        if (i === 0) more.append(inputTiles(item)); else if (boxOf(step)) more.append(figurePart(item.figure, boxOf(step), step.label));
        more.append(el('p', 'v-text', step.text));
        if (step.result) more.append(resultLine(step.result));
        if (step.stat) {
          const stat = el('p', 'stat');
          stat.append(el('strong', '', step.stat.value), step.stat.note);
          more.append(stat);
        }
        row.append(head, more);
        list.append(row);
        return row;
      });
      panel.append(list);
      body.append(frame, panel);
      view.stage = createStage(stageNode, item.figure, item.row, true);
      const options = $$('.v-options li', panel);
      view.track = () => Math.max(0, reading(rows));
      view.paint = (glide, follow = true) => {
        const step = view.steps[view.step], flat = oneColumn.matches;
        rows.forEach((row, i) => {
          row.classList.toggle('is-current', i === view.step);
          row.classList.toggle('is-done', i < view.step);
          row.firstChild.setAttribute('aria-expanded', String(flat || i === view.step));
          row.lastChild.hidden = !flat && i !== view.step;
        });
        // the answer of the step on the option list: crossed when wrong, filled when right
        const answer = step.result && /^Answer: ([A-Z])\b/.exec(step.result.text);
        options.forEach(option => {
          const hit = Boolean(answer) && option.dataset.letter === answer[1];
          option.classList.toggle('is-ok', hit && step.result.ok === true);
          option.classList.toggle('is-bad', hit && step.result.ok === false);
        });
        view.stage.show(boxOf(step), glide);
        if (flat) {
          if (follow) seek(view.step ? rows[view.step] : null, glide);
        } else if (view.step) rows[view.step].scrollIntoView({block: 'nearest'}); else panel.scrollTop = 0;
      };
    }
    function buildDuel(item) {
      const sheet = el('div', 'duel'), top = el('div', 'duel-top'), strip = el('div', 'duel-strip');
      const note = el('p', 'v-text duel-note'), agents = el('div', 'duel-agents');
      const area = inputBox(item), parts = item.steps.map(step => boxOf(step) || rowOf(item));
      strip.style.aspectRatio = `${area[2] - area[0]} / ${area[3] - area[1]}`;
      strip.setAttribute('role', 'img');
      strip.setAttribute('aria-label', item.figure.alt || '');
      crop(strip, item.figure, area);
      top.append(questionBlock(item), strip);
      note.setAttribute('aria-live', 'polite');
      agents.style.setProperty('--cols', parts.map(part => `minmax(0, ${part[2] - part[0]}fr)`).join(' '));
      const fits = () => agents.scrollWidth <= agents.clientWidth + 1;   // side by side, or a row that scrolls sideways
      const cards = item.steps.map((step, i) => {
        const agent = el('article', 'agent'), head = button('agent-head'), shot = el('div', 'agent-shot');
        head.append(el('span', 'n', String(i + 1)), el('span', 'l', step.label));
        if (step.result) head.append(resultLine(step.result, 'result', 'span'));
        head.addEventListener('click', () => go(view.step === i + 1 ? 0 : i + 1));
        shot.style.aspectRatio = `${parts[i][2] - parts[i][0]} / ${parts[i][3] - parts[i][1]}`;
        shot.style.setProperty('--bw', parts[i][2] - parts[i][0]);
        shot.style.setProperty('--bh', parts[i][3] - parts[i][1]);
        agent.style.setProperty('--w', parts[i][2] - parts[i][0]);
        shot.setAttribute('role', 'img');
        shot.setAttribute('aria-label', step.label);
        crop(shot, item.figure, parts[i]);
        agent.append(head, el('p', 'v-text agent-note', step.text), shot);   // the note is shown in the one-column form
        agents.append(agent);
        return agent;
      });
      sheet.append(top, note, agents);
      body.append(sheet);
      view.track = () => reading(cards) + 1;
      view.paint = (glide, follow = true) => {
        const flat = oneColumn.matches;
        note.textContent = view.steps[flat ? 0 : view.step].text;   // in one column each agent carries its own text
        agents.classList.toggle('has-current', view.step > 0);
        cards.forEach((agent, i) => agent.classList.toggle('is-current', i + 1 === view.step));
        if (flat) {
          if (follow) seek(view.step ? cards[view.step - 1] : null, glide);
          // in a row that scrolls sideways the current agent comes to the start of the row
        } else if (!fits()) agents.scrollLeft = view.step > 0 ? cards[view.step - 1].offsetLeft - parseFloat(getComputedStyle(agents).paddingLeft) : 0;
      };
    }
    function render() {
      const item = view.item;
      if (view.stage) view.stage.destroy();
      view.stage = null;
      view.steps = [{label: 'Overview', text: item.overview, result: item.result, box: inputBox(item)}, ...item.steps];
      tags.replaceChildren(el('span', 'tag tag--num', numberOf(item)));
      if (item.bench) tags.append(el('span', 'tag tag--bench', item.bench));
      tags.append(el('span', `tag tag--${item.kind}`, KIND[item.kind].label));
      title.textContent = item.tab;
      body.classList.toggle('viewer-body--pair', item.kind === 'comparison');
      body.replaceChildren();
      if (item.kind === 'comparison') buildDuel(item); else buildSteps(item);
      body.scrollTop = 0;
      dots.replaceChildren(...view.steps.map((step, i) => {
        const entry = el('li'), dot = button('');
        dot.setAttribute('aria-label', i ? `Step ${i}: ${step.label}` : step.label);
        dot.addEventListener('click', () => go(i));
        entry.append(dot);
        return entry;
      }));
    }
    function paint(glide, follow) {
      const last = view.steps.length - 1, list = pool();
      view.paint(glide, follow);
      $$('button', dots).forEach((dot, i) => { if (i === view.step) dot.setAttribute('aria-current', 'step'); else dot.removeAttribute('aria-current'); });
      label.textContent = view.step ? `Step ${view.step} of ${last}` : view.steps[0].label;
      prev.disabled = view.step === 0;
      next.disabled = view.step === last;
      count.textContent = `Case ${list.indexOf(view.item) + 1} of ${list.length}`;
      casePrev.disabled = caseNext.disabled = list.length < 2;
    }
    function go(step) {
      if (!view.item) return;
      view.step = state.step = clamp(step, 0, view.steps.length - 1);
      paint(true);
      writeHash();
    }
    function turn(delta) {
      const list = pool();
      openCase(list[(list.indexOf(view.item) + delta + list.length) % list.length], 0);
    }
    openCase = (item, step) => {
      const fresh = view.item !== item;
      view.item = item;
      state.id = item.id;
      if (fresh) render();
      view.step = state.step = clamp(step, 0, view.steps.length - 1);
      if (!dialog.open) {
        // the page behind stops scrolling; the room of its scrollbar is kept, so that nothing moves sideways
        root.style.setProperty('--lock-gap', window.innerWidth - root.clientWidth + 'px');
        dialog.showModal();
        dialog.focus();   // the arrow keys work at once, and Tab starts at the first control
        root.classList.add('is-locked');
      }
      paint(!fresh);
      writeHash();
    };
    closeCase = () => { if (dialog.open) dialog.close(); };

    prev.addEventListener('click', () => go(view.step - 1));
    next.addEventListener('click', () => go(view.step + 1));
    casePrev.addEventListener('click', () => turn(-1));
    caseNext.addEventListener('click', () => turn(1));
    $('#viewer-close').addEventListener('click', closeCase);
    dialog.addEventListener('click', event => { if (event.target === dialog) closeCase(); });   // a click on the backdrop
    dialog.addEventListener('keydown', event => {
      const delta = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
      if (!delta || event.altKey || event.ctrlKey || event.metaKey) return;
      event.preventDefault();
      go(view.step + delta);
    });
    dialog.addEventListener('close', () => {
      root.classList.remove('is-locked');
      if (view.stage) view.stage.destroy();
      Object.assign(view, {item: null, steps: [], step: 0, stage: null, paint: null, track: null});
      state.id = '';
      state.step = 0;
      body.replaceChildren();
      if (location.hash.includes('case=')) writeHash();
    });
    // the screen turns, or the window crosses the width of the one-column form: the open case is laid out again
    const relay = () => { if (view.item) paint(false); };
    if (oneColumn.addEventListener) oneColumn.addEventListener('change', relay); else if (oneColumn.addListener) oneColumn.addListener(relay);
  }

  /* ---------- the address: #case=<id>&step=<n>, and the filters as #bench=<name>&kind=<kind> ---------- */
  function writeHash() {
    const parts = [];
    if (state.id) parts.push('case=' + state.id, 'step=' + state.step);
    if (state.bench) parts.push('bench=' + state.bench);
    if (state.kind) parts.push('kind=' + state.kind);
    const hash = parts.length ? '#' + parts.join('&') : '';
    if (hash !== location.hash) history.replaceState(null, '', hash || location.pathname + location.search);
  }
  /* Follow the address. The filters change only when the address names one, so the link of a card (#case=<id>) and
     a plain anchor such as #method leave them as they are. Returns whether the address is about the library. */
  function readHash() {
    const params = new URLSearchParams(location.hash.slice(1));
    const filtered = params.has('bench') || params.has('kind');
    if (filtered) {
      const bench = benchKeys.has(params.get('bench')) ? params.get('bench') : '';
      const kind = KIND[params.get('kind')] ? params.get('kind') : '';
      if (bench !== state.bench || kind !== state.kind) {
        state.bench = bench;
        state.kind = kind;
        refresh();
      }
    }
    const item = library.find(entry => entry.id === params.get('case'));
    if (item) openCase(item, parseInt(params.get('step'), 10) || 0); else closeCase();
    return filtered || Boolean(item);
  }

  /* ---------- BibTeX: copy the entry ---------- */
  function bibtex() {
    const copy = $('#bibtex-copy'), entry = $('#bibtex-text');
    if (!copy || !entry) return;
    copy.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(entry.textContent);
        copy.textContent = 'Copied';
      } catch (error) {   // no clipboard access, for example a page opened from disk: select the entry instead
        const range = document.createRange();
        range.selectNodeContents(entry);
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        copy.textContent = 'Selected';
      }
      window.setTimeout(() => { copy.textContent = 'Copy'; }, 1600);
    });
  }

  /* ---------- motion that waits for the reader ---------- */
  /* Parts below the fold rise into place when they come into view, and the bars of a chart grow when the chart
     does. Both start under the class js on the html element, so the page is whole without this script. The effect
     plays for a part that the reader scrolls in over the lower edge. A part that a jump brings into view (a link, a
     reload in the middle of the page) is shown at once. */
  function motion() {
    $$('.bars').forEach(list => $$('li', list).forEach((line, i) => line.style.setProperty('--i', i)));
    if (!('IntersectionObserver' in window)) return;
    const once = (options, edge, enter) => new IntersectionObserver((entries, observer) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        observer.unobserve(entry.target);
        enter(entry.target, entry.boundingClientRect.top > window.innerHeight * edge);
      }
    }, options);
    const rise = once({rootMargin: '0px 0px -6% 0px'}, 0.78, (node, scrolled) => {
      if (!scrolled) { node.classList.remove('reveal'); return; }
      node.classList.add('is-in');
      window.setTimeout(() => node.classList.remove('reveal', 'is-in'), 1400);
    });
    const draw = once({threshold: 0.3}, 0.5, (chart, scrolled) => {
      chart.classList.toggle('is-still', !scrolled);
      chart.classList.add('is-drawn');
    });
    const fold = window.innerHeight;
    $$('.reveal').forEach(node => { if (node.getBoundingClientRect().top < fold) node.classList.remove('reveal'); else rise.observe(node); });
    $$('.chart').forEach(chart => draw.observe(chart));
    root.classList.add('js');
  }

  navigation();
  wall();
  clips();
  video();
  method();
  simspace();
  libraryUi();
  tickets();
  viewer();
  bibtex();
  window.addEventListener('hashchange', readHash);
  if (readHash()) {
    const cases = $('#cases');
    if (cases) cases.scrollIntoView({behavior: 'instant'});
  }
  motion();
})();
