'use strict';
/* Spatial-RSI, motion prototype "The method as a running loop".
   The method figure of the paper as a live diagram. The script finds every <div data-motion-method> and builds the
   component inside it: a rail of the steps with a Pause / Play control, the diagram, and the sentence of the current
   step. The loop starts when the diagram comes into view and stops when it leaves. A click on a step, or on a card of
   the diagram, jumps there, plays that step once and holds. Under prefers-reduced-motion nothing moves: the finished
   figure shows and a click changes the step.

   Every label, entry and answer is the one that the figure prints. The small pictures (input photos, rendered scenes,
   icons) are parts of the figure itself, cut by the pixel boxes in CROPS and shown as CSS backgrounds.

   Options on the mount: data-figure="address of the figure" (default: img/release-preview/overview.png). If the mount
   holds seven <li data-label> with an <h3> and a <p>, their texts are the labels, titles and sentences of the steps.
   The mount gets a small handle: mount.motionMethod = {jump(step), seek(step, ms), play(), pause()}. */
(() => {
  const FIGURE = {src: 'img/release-preview/overview.png', width: 1700, height: 762};
  /* [x0, y0, x1, y1] in pixels of the figure */
  const CROPS = {
    photo1: [41, 124, 238, 280],
    photo2: [251, 124, 448, 280],
    sceneNew: [710, 332, 862, 437],
    sceneStored: [965, 218, 1065, 287],
    evolver: [568, 78, 617, 125],
    cube: [1064, 80, 1106, 126],
    memory: [561, 524, 607, 570],
    solver: [38, 665, 90, 721],
    clipboard: [984, 572, 1027, 629],
    multiview: [302, 464, 330, 492],
    direction: [316, 508, 344, 536],
    camera: [254, 553, 282, 581],
    workflow: [532, 585, 560, 613],
    scenes: [533, 630, 561, 658],
    cache: [532, 675, 560, 703],
  };
  /* The steps, with sentences of the method section of the paper. dur: how long the step plays, in milliseconds. */
  const STEPS = [
    {label: 'Overview', title: 'Overview', dur: 5600,
     text: 'Spatial-RSI evolves a spatial agent\'s harness through geometric feedback from SimSpace. We organize this process into abstraction, conjecture, and recursion: represent the problem, evaluate a workflow revision, and retain experience for subsequent revisions.'},
    {label: 'Abstraction', title: 'Abstraction', dur: 5600,
     text: 'Abstraction captures this spatial problem so that SimSpace can evaluate the workflow on a simpler scene. Queries with this schema share a workflow across different objects and layouts.'},
    {label: 'Solver', title: 'Solver', dur: 5600,
     text: 'The workflow specifies which tools to call and how to interpret their outputs, including coordinate and unit conventions.'},
    {label: 'Revision', title: 'Conjecture, Step 1. Revision', dur: 7000,
     text: 'A workflow revision is a conjecture about how to solve a spatial problem better. The evolver proposes W′ by editing the current instructions, for example adding a step or changing a coordinate convention.'},
    {label: 'Geometric Feedback', title: 'Conjecture, Step 2. Geometric Feedback', dur: 7400,
     text: 'To examine how a workflow handles changes to a spatial problem, SimSpace varies geometry and object roles. The harness evaluates W′ on selected scenes from the retained collection, the proposed scene, and their transformed versions.'},
    {label: 'Adoption', title: 'Conjecture, Step 3. Adoption', dur: 6800,
     text: 'To evaluate how the workflow handles estimated geometry, we use labeled validation queries from the same benchmark or datasets with compatible question templates, held apart from evaluation queries.'},
    {label: 'Recursion', title: 'Recursion', dur: 7000,
     text: 'Recursion retains workflows and scenes so that later revisions can build on earlier solutions and evaluations. A valid new scene can remain even when we keep the current workflow: its reference answer comes from geometry and can evaluate later revisions.'},
  ];
  /* The texts that type: [text, strong]. */
  const QUESTION = [['From '], ['camera 1', 1], [', is the '], ['piano', 1], [' left or right of the '], ['fireplace', 1], ['?']];
  const ADDED = [['Reconstruct in 3D']];
  /* The marks of the six validation questions, as the figure prints them: W 3/6, W' 5/6. */
  const VALID = {w: [1, 0, 1, 0, 0, 1], p: [1, 1, 1, 0, 1, 1]};
  const PLANE = 1280;   // width of the plane of the diagram
  const WIDE = 1000;    // from this width of the component on, the whole diagram shows
  /* Below that width one step shows at a time: the parts of the diagram that each step shows. */
  const GROUPS = [['map'], ['input', 'schema'], ['memory', 'solver'], ['revision'], ['feedback'], ['adoption'], ['recur', 'memory', 'solver']];
  const NS = 'http://www.w3.org/2000/svg';
  const still = window.matchMedia('(prefers-reduced-motion: reduce)');
  let mounts = 0;       // mounts so far, for the names that a document may hold only once

  /* The web fonts are linked for print, so they never hold back the first paint. */
  const fonts = document.getElementById('web-fonts');
  if (fonts) fonts.media = 'all';

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }
  function svg(tag, attributes) {
    const node = document.createElementNS(NS, tag);
    for (const name in attributes) node.setAttribute(name, attributes[name]);
    return node;
  }
  const fix = value => (Math.round(value * 10) / 10).toString();
  const smooth = p => (p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2);

  const CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  const CROSS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg>';
  const mark = ok => `<span class="mo-mark mo-mark--${ok ? 'ok' : 'bad'}" role="img" aria-label="${ok ? 'Correct' : 'Incorrect'}">${ok ? CHECK : CROSS}</span>`;
  const cell = (key, text, ok) => `<td><span class="mo-slot mo-cell" data-k="${key}"><i class="g"></i><span class="v">${text}${ok === undefined ? '' : mark(ok)}</span></span></td>`;
  const marks = (key, list) => list.map((ok, i) => `<span class="mo-slot mo-m" data-k="${key}${i}"><i class="g"></i><span class="v">${mark(Boolean(ok))}</span></span>`).join('');

  /* The diagram. data-k names a part for the script, data-go is the step that a click goes to, data-crop a picture. */
  const STAGE = `
<svg class="mo-wires" aria-hidden="true" focusable="false"></svg>
<div class="mo-col">
  <section class="mo-group mo-group--abs">
    <h3 class="mo-gtitle" data-k="g-abs">Abstraction</h3>
    <article class="mo-card mo-card--input" data-k="input" data-go="1" style="--mo-i:0">
      <h4 class="mo-title">Input Question</h4>
      <div class="mo-photos">
        <div class="mo-photo"><div class="mo-pic mo-pop" data-k="photo1" data-crop="photo1" role="img" aria-label="Input picture from camera 1"><b class="mo-cam" aria-hidden="true">1</b></div></div>
        <div class="mo-photo"><div class="mo-pic mo-pop" data-k="photo2" data-crop="photo2" role="img" aria-label="Input picture from camera 2"><b class="mo-cam" aria-hidden="true">2</b></div></div>
      </div>
      <p class="mo-q mo-typed" data-k="q"></p>
    </article>
    <article class="mo-card mo-card--schema" data-k="schema" data-go="1" style="--mo-i:1">
      <h4 class="mo-title">Schema</h4>
      <ul class="mo-rows">
        <li class="mo-row"><span>Input Modality</span><span class="mo-slot" data-k="s1"><i class="g"></i><span class="v"><i class="mo-chip mo-chip--grey" data-crop="multiview"></i>Multi-View</span></span></li>
        <li class="mo-row"><span>Capability</span><span class="mo-slot" data-k="s2"><i class="g"></i><span class="v"><i class="mo-chip mo-chip--grey" data-crop="direction"></i>Direction</span></span></li>
        <li class="mo-row"><span>Reference Frame</span><span class="mo-slot" data-k="s3"><i class="g"></i><span class="v"><i class="mo-chip mo-chip--grey" data-crop="camera"></i>Camera Frame</span></span></li>
      </ul>
    </article>
  </section>
  <section class="mo-group mo-group--solver">
    <article class="mo-card mo-card--solver" data-k="solver" data-go="2" style="--mo-i:2">
      <header class="mo-head mo-head--solver">
        <i class="mo-icon" data-crop="solver"></i>
        <div><h4 class="mo-title">Solver</h4><p class="mo-sub">Workflow <var>W</var></p></div>
        <div class="mo-answers">
          <span class="mo-slot mo-ans" data-k="ans-left"><i class="g"></i><span class="v">Left</span></span>
          <span class="mo-ans mo-ans--ok mo-pop" data-k="ans-right">${mark(true)}Right</span>
        </div>
      </header>
      <div class="mo-console" data-k="solver-console">
        <ol class="mo-lines">
          <li class="mo-line" data-k="sl1"><span class="n">1</span><span class="x">Find Objects</span></li>
          <li class="mo-line mo-line--add" data-k="sla"><span class="n">+</span><span class="x">Reconstruct in 3D</span></li>
          <li class="mo-line" data-k="sl2"><span class="n">2</span><span class="x">Label Left or Right</span></li>
        </ol>
      </div>
    </article>
  </section>
</div>
<section class="mo-group mo-group--conj">
  <h3 class="mo-gtitle" data-k="g-conj">Conjecture</h3>
  <article class="mo-card mo-card--revision" data-k="revision" data-go="3" style="--mo-i:3">
    <header class="mo-head"><b class="mo-n">1</b><i class="mo-icon" data-crop="evolver"></i><h4 class="mo-title">Revision</h4><span class="mo-tag">Evolver</span></header>
    <div class="mo-console" data-k="rev-console">
      <p class="mo-console-t"><span class="a">Workflow <var>W</var></span><span class="b">Revised Workflow <var>W′</var></span></p>
      <ol class="mo-lines">
        <li class="mo-line" data-k="rl1"><span class="n">1</span><span class="x">Find Objects</span></li>
        <li class="mo-line mo-line--add" data-k="rla"><span class="n">+</span><span class="x mo-typed" data-k="rla-x"></span><em class="mo-added mo-pop" data-k="added">Added</em></li>
        <li class="mo-line" data-k="rl2"><span class="n">2</span><span class="x">Label Left or Right</span></li>
      </ol>
    </div>
    <div class="mo-newscene">
      <p class="mo-newscene-l">New Scene<var>S′</var></p>
      <div class="mo-tile mo-tile--big mo-slot" data-k="tile-new"><i class="g"></i><div class="v mo-pic" data-crop="sceneNew" role="img" aria-label="Rendered view of the new scene"></div></div>
    </div>
  </article>
  <article class="mo-card mo-card--feedback" data-k="feedback" data-go="4" style="--mo-i:4">
    <header class="mo-head"><b class="mo-n">2</b><i class="mo-icon" data-crop="cube"></i><h4 class="mo-title">Geometric Feedback <span>in</span> SimSpace</h4></header>
    <div class="mo-split">
      <div class="mo-sub-card mo-scenes">
        <p class="mo-sub-t">Scenes <var>S</var> ∪ <var>S′</var></p>
        <div class="mo-scene" data-k="scene-a">
          <div class="mo-tile mo-tile--stored"><div class="mo-pic" data-crop="sceneStored" role="img" aria-label="Rendered view of a stored scene"></div></div>
          <p>From <b>camera 2</b>, is the <b>brown box</b> left or right of the <b>green box</b>?</p>
        </div>
        <div class="mo-scene mo-slot" data-k="scene-b">
          <div class="mo-tile mo-tile--new" data-k="scene-b-tile"><i class="g"></i><div class="v mo-pic" data-crop="sceneNew" role="img" aria-label="Rendered view of the new scene"></div></div>
          <p class="v">From <b>camera 1</b>, is the <b>piano</b> left or right of the <b>fireplace</b>?</p>
          <i class="g"></i>
        </div>
      </div>
      <div class="mo-sub-card mo-table" data-k="table">
        <table class="mo-tbl">
          <colgroup><col style="width:24%"><col style="width:20%"><col style="width:28%"><col style="width:28%"></colgroup>
          <thead><tr><th scope="col">Scene</th><th scope="col">GT</th><th scope="col"><var>W</var></th><th scope="col"><var>W′</var></th></tr></thead>
          <tbody>
            <tr data-k="row-a">${cell('a0', 'Stored')}${cell('a1', 'Left')}${cell('a2', 'Left', true)}${cell('a3', 'Left', true)}</tr>
            <tr data-k="row-b">${cell('b0', 'New')}${cell('b1', 'Right')}${cell('b2', 'Left', false)}${cell('b3', 'Right', true)}</tr>
            <tr class="mo-dots mo-fade" data-k="row-c" aria-hidden="true"><td><i></i></td><td><i></i></td><td><i></i></td><td><i></i></td></tr>
          </tbody>
        </table>
        <div class="mo-rules">
          <p class="mo-rule" data-k="rule-pass"><span>No Regression</span><span aria-hidden="true">→</span><b class="mo-n mo-n--sm">3</b><strong>Validate</strong></p>
          <p class="mo-rule" data-k="rule-else"><span>Otherwise</span><span aria-hidden="true">→</span><strong>Not Adopted</strong></p>
        </div>
      </div>
    </div>
  </article>
  <p class="mo-recur" data-k="recur"><b>Recursion:</b> Next Attempt</p>
  <article class="mo-card mo-card--memory" data-k="memory" data-go="6" style="--mo-i:5">
    <header class="mo-head"><i class="mo-icon" data-crop="memory"></i><h4 class="mo-title">Schema Memory</h4></header>
    <ul class="mo-rows mo-rows--mem">
      <li class="mo-row" data-k="mem-w"><i class="mo-chip" data-crop="workflow"></i><span>Workflow</span><span class="mo-row-r"><span class="mo-pop mo-pop--mark" data-k="mem-ok">${mark(true)}</span><var>W</var></span></li>
      <li class="mo-row"><i class="mo-chip" data-crop="scenes"></i><span>Scenes</span><span class="mo-row-r"><var>S</var></span></li>
      <li class="mo-row"><i class="mo-chip" data-crop="cache"></i><span>Validation Cache</span></li>
    </ul>
  </article>
  <article class="mo-card mo-card--adoption" data-k="adoption" data-go="5" style="--mo-i:6">
    <header class="mo-head"><b class="mo-n">3</b><i class="mo-icon" data-crop="clipboard"></i><h4 class="mo-title">Adoption</h4></header>
    <div class="mo-split mo-split--adopt">
      <div class="mo-sub-card mo-valid">
        <p class="mo-sub-t mo-sub-t--pair"><b>Validation Questions</b><span>Real Images and Videos</span></p>
        <div class="mo-vrow"><var>W</var><span class="mo-marks">${marks('mw', VALID.w)}</span><span class="mo-count mo-pop" data-k="count-w">3/6</span></div>
        <div class="mo-vrow"><var>W′</var><span class="mo-marks">${marks('mp', VALID.p)}</span><span class="mo-count mo-pop" data-k="count-p">5/6</span></div>
      </div>
      <div class="mo-decide">
        <div class="mo-choice" data-k="choice-adopt"><p><var>W′</var> More Correct</p><strong>Adopt <var>W</var> ← <var>W′</var></strong></div>
        <div class="mo-choice" data-k="choice-keep"><p>Otherwise</p><strong>Keep <var>W</var></strong></div>
      </div>
    </div>
  </article>
</section>
<article class="mo-card mo-map" data-k="map">
  <div class="mo-map-box" data-k="map-abs">
    <p class="mo-map-t">Abstraction</p>
    <div class="mo-map-grid">
      <button type="button" class="mo-map-chip" data-go="1">Input Question</button>
      <i class="mo-map-ar" aria-hidden="true">→</i>
      <button type="button" class="mo-map-chip" data-go="1">Schema</button>
    </div>
  </div>
  <div class="mo-map-box">
    <button type="button" class="mo-map-chip" data-go="2">Solver</button>
  </div>
  <div class="mo-map-box" data-k="map-conj">
    <p class="mo-map-t">Conjecture</p>
    <div class="mo-map-grid">
      <button type="button" class="mo-map-chip" data-go="3"><b>1</b>Revision</button>
      <i class="mo-map-ar" aria-hidden="true">→</i>
      <button type="button" class="mo-map-chip" data-go="4"><b>2</b>Geometric Feedback</button>
      <p class="mo-map-recur" data-k="map-recur"><i class="mo-map-ar" aria-hidden="true">↑</i><span><b>Recursion:</b> Next Attempt</span><i class="mo-map-ar" aria-hidden="true">↓</i></p>
      <button type="button" class="mo-map-chip" data-go="6">Schema Memory</button>
      <i class="mo-map-ar" aria-hidden="true">←</i>
      <button type="button" class="mo-map-chip" data-go="5"><b>3</b>Adoption</button>
    </div>
  </div>
</article>`;

  /* Text that types itself. The whole text is in the page from the start and keeps its room; set(n) shows the first
     n characters. */
  function typed(node, parts) {
    const segments = parts.map(([text, strong]) => {
      const segment = el(strong ? 'b' : 'span'), shown = el('span', 'a'), caret = el('i', 'mo-caret'), rest = el('span', 'b', text);
      caret.setAttribute('aria-hidden', 'true');
      segment.append(shown, caret, rest);
      node.append(segment);
      return {text, segment, shown, rest};
    });
    const total = parts.reduce((sum, part) => sum + part[0].length, 0);
    function set(count) {
      let left = Math.max(0, Math.min(total, count)), head = null;
      segments.forEach((item, i) => {
        const here = Math.min(item.text.length, left);
        item.shown.textContent = item.text.slice(0, here);
        item.rest.textContent = item.text.slice(here);
        left -= here;
        if (!head && (here < item.text.length || i === segments.length - 1)) head = item;
      });
      segments.forEach(item => item.segment.classList.toggle('is-head', item === head));
    }
    set(0);
    return {total, set};
  }

  function mount(host) {
    if (host.dataset.moReady) return;
    host.dataset.moReady = '1';
    const source = host.dataset.figure || FIGURE.src;
    const given = [...host.querySelectorAll('li[data-label]')];
    const steps = STEPS.map((step, i) => {
      const item = given.length === STEPS.length ? given[i] : null;
      const heading = item && item.querySelector('h3'), words = item && item.querySelector('p');
      return {dur: step.dur, label: item ? item.dataset.label : step.label, title: heading ? heading.textContent : step.title, text: words ? words.textContent : step.text};
    });
    const LAST = steps.length - 1;

    /* ---------- build ---------- */
    const root = el('div', 'mo');
    root.dataset.step = '0';
    root.dataset.mode = 'wide';
    const bar = el('div', 'mo-bar'), rail = el('ol', 'mo-rail'), toggle = el('button', 'mo-toggle');
    toggle.type = 'button';
    rail.setAttribute('aria-label', 'Steps of the method');
    const tabs = [], fills = [];
    steps.forEach((step, i) => {
      const item = el('li'), tab = el('button', 'mo-step'), time = el('i', 'mo-time'), fill = el('b');
      tab.type = 'button';
      time.setAttribute('aria-hidden', 'true');
      time.append(fill);
      tab.append(el('span', '', step.label), time);
      tab.addEventListener('click', () => jump(i));
      item.append(tab);
      rail.append(item);
      tabs.push(tab);
      fills.push(fill);
    });
    bar.append(rail, toggle);

    const view = el('div', 'mo-view'), stage = el('div', 'mo-stage');
    stage.setAttribute('role', 'group');
    stage.setAttribute('aria-label', 'The method as a diagram');
    stage.innerHTML = STAGE;
    view.append(stage);

    const note = el('div', 'mo-note');
    const notes = steps.map(step => {
      const item = el('div', 'mo-note-item');
      item.append(el('h3', '', step.title), el('p', '', step.text));
      note.append(item);
      return item;
    });
    root.append(bar, view, note);

    const K = {};
    stage.querySelectorAll('[data-k]').forEach(node => { K[node.dataset.k] = node; });
    const preload = new Image();
    preload.src = source;
    stage.querySelectorAll('[data-crop]').forEach(node => {
      const [x0, y0, x1, y1] = CROPS[node.dataset.crop], w = x1 - x0, h = y1 - y0;
      node.style.backgroundImage = `url("${source}")`;
      node.style.backgroundSize = `${(FIGURE.width / w * 100).toFixed(3)}% ${(FIGURE.height / h * 100).toFixed(3)}%`;
      node.style.backgroundPosition = `${(x0 / (FIGURE.width - w) * 100).toFixed(3)}% ${(y0 / (FIGURE.height - h) * 100).toFixed(3)}%`;
      if (node.classList.contains('mo-icon')) node.style.aspectRatio = `${w} / ${h}`;
    });
    const question = typed(K.q, QUESTION), added = typed(K['rla-x'], ADDED);
    const typedTexts = [question, added];

    /* The drawings of the figure carry some blue, and the page has none. This filter takes it out of them: a pixel
       turns grey as far as it is blue, and every other colour stays. The page can set --mo-icon-filter itself. */
    const noBlue = svg('filter', {id: `mo-no-blue-${mounts += 1}`, 'color-interpolation-filters': 'sRGB'});
    noBlue.append(
      svg('feColorMatrix', {type: 'matrix', values: '.3 .59 .11 0 0  .3 .59 .11 0 0  .3 .59 .11 0 0  -2 -2 4 0 0', result: 'grey'}),
      svg('feComposite', {in: 'grey', in2: 'SourceGraphic', operator: 'over'}));
    const defs = svg('svg', {class: 'mo-defs', width: 0, height: 0, 'aria-hidden': 'true', focusable: 'false'});
    defs.append(noBlue);
    root.append(defs);

    /* ---------- wires ---------- */
    const wires = stage.querySelector('.mo-wires');
    const W = {};
    ['w1', 'w2', 'w3', 'w4', 'w5', 'w6', 'w7', 'w8'].forEach(name => {
      const group = svg('g', {class: 'mo-wire' + (name === 'w5' ? ' mo-wire--dash' : '')});
      const wire = {group, base: svg('path', {class: 'b'}), baseHead: svg('path', {class: 'b h'}), lit: svg('path', {class: 'l'}), litHead: svg('path', {class: 'l h'}), length: 0};
      group.append(wire.base, wire.baseHead, wire.lit, wire.litHead);
      wires.append(group);
      W[name] = wire;
    });
    /* The box of a part on the plane, from the layout: it does not depend on the scale or on a part in motion. */
    function box(node) {
      let x = 0, y = 0;
      for (let n = node; n && n !== stage; n = n.offsetParent) { x += n.offsetLeft; y += n.offsetTop; }
      const w = node.offsetWidth, h = node.offsetHeight;
      return {x, y, w, h, r: x + w, b: y + h, cx: x + w / 2, cy: y + h / 2};
    }
    /* A wire: its path, and an arrow head at `tip` that points along `dir`. */
    function setWire(name, d, tip, dir) {
      const wire = W[name], size = Math.hypot(dir[0], dir[1]) || 1, ux = dir[0] / size, uy = dir[1] / size;
      const bx = tip[0] - ux * 7, by = tip[1] - uy * 7;
      const head = `M${fix(bx - uy * 4.5)} ${fix(by + ux * 4.5)}L${fix(tip[0])} ${fix(tip[1])}L${fix(bx + uy * 4.5)} ${fix(by - ux * 4.5)}`;
      wire.base.setAttribute('d', d);
      wire.lit.setAttribute('d', d);
      wire.baseHead.setAttribute('d', head);
      wire.litHead.setAttribute('d', head);
      wire.length = wire.lit.getTotalLength();
    }
    const straight = (a, b) => `M${fix(a[0])} ${fix(a[1])}L${fix(b[0])} ${fix(b[1])}`;
    function drawWires() {
      const input = box(K.input), schema = box(K.schema), solver = box(K.solver), revision = box(K.revision), feedback = box(K.feedback);
      const memory = box(K.memory), adoption = box(K.adoption), table = box(K.table), row = box(K['mem-w']);
      const tile = box(K['tile-new']), target = box(K['scene-b-tile']);
      let a, b;
      // question to schema
      a = [input.cx, input.b + 4]; b = [input.cx, schema.y - 6];
      setWire('w1', straight(a, b), b, [0, 1]);
      // schema to memory: out to the right, down between the panels, in from the left
      a = [schema.r + 4, schema.b - 34]; b = [memory.x - 6, memory.y + 28];
      const mid = (schema.r + memory.x) / 2, turn = 8, down = b[1] > a[1] ? 1 : -1;
      if (Math.abs(b[1] - a[1]) >= 2 * turn) {
        setWire('w2', `M${fix(a[0])} ${fix(a[1])}L${fix(mid - turn)} ${fix(a[1])}Q${fix(mid)} ${fix(a[1])} ${fix(mid)} ${fix(a[1] + down * turn)}L${fix(mid)} ${fix(b[1] - down * turn)}Q${fix(mid)} ${fix(b[1])} ${fix(mid + turn)} ${fix(b[1])}L${fix(b[0])} ${fix(b[1])}`, b, [1, 0]);
      } else {
        setWire('w2', straight(a, b), b, [b[0] - a[0], b[1] - a[1]]);
      }
      // memory to solver, and adoption to memory: both at the height of the workflow in the memory
      const level = Math.max(solver.y + 16, Math.min(solver.b - 16, row.cy));
      a = [memory.x - 4, level]; b = [solver.r + 6, level];
      setWire('w3', straight(a, b), b, [-1, 0]);
      a = [adoption.x - 4, row.cy]; b = [memory.r + 6, row.cy];
      setWire('w7', straight(a, b), b, [-1, 0]);
      // revision to geometric feedback
      a = [revision.r + 4, revision.b - 44]; b = [feedback.x - 6, revision.b - 44];
      setWire('w4', straight(a, b), b, [1, 0]);
      // the new scene joins the scenes
      a = [tile.r + 6, tile.cy]; b = [target.x - 8, target.cy];
      setWire('w5', `M${fix(a[0])} ${fix(a[1])}C${fix(a[0] + 18)} ${fix(a[1] - 26)} ${fix(b[0] - 22)} ${fix(b[1] - 26)} ${fix(b[0])} ${fix(b[1])}`, b, [22, 26]);
      // no regression: down to adoption
      a = [table.cx, feedback.b + 4]; b = [table.cx, adoption.y - 6];
      setWire('w6', straight(a, b), b, [0, 1]);
      // the next attempt: up from the memory to the revision
      a = [memory.cx, memory.y - 4]; b = [memory.cx, revision.b + 6];
      setWire('w8', straight(a, b), b, [0, -1]);
    }
    /* Wide: the plane is scaled to the width, and the wires are drawn between the cards.
       Narrow: the stage keeps the height of its tallest step, so nothing under the component moves. `spans` holds,
       for each step, how far its cards lie from the top of the stage and how much shorter than the stage they are:
       the stage is moved up by the first and the sentence by the second, so both sit close under the rail. */
    function arrange(shape, width) {
      if (shape !== 'wide') root.style.setProperty('--mo-mem', String(K.memory.offsetHeight));
      const height = stage.offsetHeight;
      if (shape === 'wide') {
        root.style.setProperty('--mo-k', (width / PLANE).toFixed(4));
        root.style.setProperty('--mo-h', String(height));
        wires.setAttribute('width', PLANE);
        wires.setAttribute('height', height);
        wires.setAttribute('viewBox', `0 0 ${PLANE} ${height}`);
        drawWires();
        spans = null;
      } else {
        spans = GROUPS.map(keys => {
          const boxes = keys.map(key => box(K[key]));
          const top = Math.min(...boxes.map(item => item.y)), bottom = Math.max(...boxes.map(item => item.b));
          return {up: top, cut: height - (bottom - top)};
        });
      }
      place();
    }
    function place() {
      const span = spans ? spans[step] : null;
      root.style.setProperty('--mo-up', span ? fix(span.up) : '0');
      root.style.setProperty('--mo-cut', span ? fix(span.cut) : '0');
    }
    function layout() {
      const width = host.clientWidth;
      if (!width) return;
      const shape = width >= WIDE ? 'wide' : 'narrow';
      if (laid && root.dataset.mode === shape) { arrange(shape, width); return; }
      laid = true;
      instantly(() => {
        root.dataset.mode = shape;
        arrange(shape, width);
      });
    }

    /* ---------- the clock of the loop ---------- */
    let step = 0, time = 0, next = 0, cueTime = 0, instant = false;
    let mode = 'play';   // play: the loop runs. pause: the clock is stopped. hold: the step plays to its end and stays.
    let seen = false, started = false, request = 0, last = 0;
    let spans = null, laid = false, quiet = 0;
    const tweens = [], applied = [];

    /* Do something with every transition off: what it changes is there at once. */
    function instantly(change) {
      quiet += 1;
      root.classList.add('is-instant');
      try {
        change();
      } finally {
        quiet -= 1;
        if (!quiet) {
          void root.offsetWidth;
          root.classList.remove('is-instant');
        }
      }
    }

    const wide = () => root.dataset.mode === 'wide';
    function on(node, name = 'is-on') { node.classList.add(name); applied.push(node, name); }
    function off(node, name = 'is-on') { node.classList.remove(name); }
    /* A change over `length` milliseconds of the step: run(p) with p from 0 to 1, then end(). */
    function tween(length, run, end) {
      if (instant) { run(1); if (end) end(); return; }
      tweens.push({start: cueTime, length, run, end});
    }
    const type = (text, each) => tween(text.total * each, p => text.set(Math.round(p * text.total)));
    /* A part is lit for a while: a title, a row, a wire. */
    function glow(node, length) {
      if (instant) return;
      node.classList.add('is-lit');
      tween(length, () => {}, () => node.classList.remove('is-lit'));
    }
    /* A dot runs along a wire, which is lit while it runs. */
    function fly(name, length = 460) {
      if (instant || !wide()) return;
      const wire = W[name];
      if (!wire.length) return;
      const dot = svg('g', {class: 'mo-token'});
      dot.append(svg('circle', {class: 'h', r: 10}), svg('circle', {class: 'c', r: 4.5}));
      dot.style.opacity = '0';
      wires.append(dot);
      glow(wire.group, length + 420);
      tween(length, p => {
        const point = wire.lit.getPointAtLength(wire.length * smooth(p));
        dot.setAttribute('transform', `translate(${fix(point.x)} ${fix(point.y)})`);
        dot.style.opacity = Math.min(1, p * 8, (1 - p) * 8).toFixed(2);
      }, () => dot.remove());
    }
    const clearTyped = () => typedTexts.forEach(text => text.set(0));

    /* What happens in each step: [milliseconds from the start of the step, action]. An action only adds or removes
       states, so the steps before a step can be applied at once when the reader jumps.
       The overview shows the finished figure, as the loop leaves it, and lights its three parts in turn. The loop
       then starts again: Abstraction clears the diagram and the question enters. */
    const CUES = [
      // Overview: the three parts light up in turn
      [
        [150, () => { glow(K['g-abs'], 1250); glow(K['map-abs'], 1250); fly('w1', 400); }],
        [480, () => fly('w2', 520)],
        [900, () => fly('w3', 400)],
        [1500, () => { glow(K['g-conj'], 1250); glow(K['map-conj'], 1250); fly('w4', 360); }],
        [1850, () => fly('w6', 400)],
        [2850, () => { glow(K.recur, 1250); glow(K['map-recur'], 1250); fly('w7', 360); }],
        [3200, () => fly('w8', 400)],
      ],
      // Abstraction: the question enters and becomes the schema
      [
        [0, () => reset(true)],
        [360, clearTyped],
        [450, () => on(K.photo1)],
        [630, () => on(K.photo2)],
        [950, () => { on(K.q); on(K.q, 'is-typing'); type(question, 14); }],
        [2000, () => off(K.q, 'is-typing')],
        [2050, () => fly('w1', 460)],
        [2500, () => on(K.s1)],
        [2950, () => on(K.s2)],
        [3400, () => on(K.s3)],
      ],
      // Solver: the workflow of the schema runs and answers
      [
        [0, () => fly('w2', 520)],
        [450, () => glow(K['mem-w'], 1100)],
        [800, () => fly('w3', 440)],
        [1300, () => on(K.sl1, 'is-run')],
        [2150, () => { off(K.sl1, 'is-run'); on(K.sl2, 'is-run'); }],
        [3000, () => off(K.sl2, 'is-run')],
        [3200, () => on(K['ans-left'])],
      ],
      // Revision: the evolver adds a step and asks for a new scene
      [
        [0, () => fly('w8', 460)],
        [500, () => on(K['rev-console'], 'is-revised')],
        [750, () => on(K['rev-console'], 'is-open')],
        [1100, () => { on(K.rla); on(K.rla, 'is-typing'); }],
        [1250, () => type(added, 14)],
        [2050, () => { off(K.rla, 'is-typing'); on(K.rla, 'is-marked'); on(K.added); }],
        [2900, () => on(K['tile-new'])],
        [4200, () => fly('w5', 620)],
        [4800, () => on(K['scene-b'])],
      ],
      // Geometric feedback: both workflows answer the scenes, each answer is marked against GT
      [
        [0, () => fly('w4', 400)],
        [400, () => { on(K['scene-a'], 'is-active'); on(K['row-a'], 'is-active'); on(K.a0); }],
        [750, () => on(K.a1)],
        [1150, () => on(K.a2)],
        [1550, () => on(K.a3)],
        [2200, () => { off(K['scene-a'], 'is-active'); off(K['row-a'], 'is-active'); on(K['scene-b'], 'is-active'); on(K['row-b'], 'is-active'); on(K.b0); }],
        [2550, () => on(K.b1)],
        [2950, () => on(K.b2)],
        [3350, () => on(K.b3)],
        [4000, () => { off(K['scene-b'], 'is-active'); off(K['row-b'], 'is-active'); on(K['row-c']); }],
        [4500, () => on(K['rule-pass'], 'is-lit')],
      ],
      // Adoption: the validation questions, one after the other
      [
        [0, () => fly('w6', 440)],
        ...VALID.w.map((_, i) => [500 + i * 330, () => { on(K['mw' + i]); }]),
        ...VALID.p.map((_, i) => [610 + i * 330, () => { on(K['mp' + i]); }]),
        [2650, () => on(K['count-w'])],
        [2850, () => on(K['count-p'])],
        [3500, () => on(K['choice-adopt'], 'is-lit')],
      ].sort((a, b) => a[0] - b[0]),
      // Recursion: the adopted workflow enters the memory, the solver uses it, the next attempt starts
      [
        [0, () => fly('w7', 440)],
        [450, () => { on(K['mem-w'], 'is-adopted'); on(K['mem-ok']); }],
        [1300, () => fly('w3', 440)],
        [1750, () => on(K['solver-console'], 'is-open')],
        [2050, () => on(K.sla)],
        [2500, () => on(K.sl1, 'is-run')],
        [3000, () => { off(K.sl1, 'is-run'); on(K.sla, 'is-run'); }],
        [3500, () => { off(K.sla, 'is-run'); on(K.sl2, 'is-run'); }],
        [4000, () => { off(K.sl2, 'is-run'); on(K['ans-left'], 'is-old'); on(K['ans-right']); }],
        [4700, () => fly('w8', 460)],
      ],
    ];

    function finishTweens() {
      while (tweens.length) {
        const item = tweens.pop();
        item.run(1);
        if (item.end) item.end();
      }
    }
    /* Back to the empty diagram. A soft reset lets the parts fade; the typed texts are cleared when they have faded. */
    function reset(soft) {
      for (let i = 0; i < applied.length; i += 2) applied[i].classList.remove(applied[i + 1]);
      applied.length = 0;
      if (!soft) clearTyped();
    }
    function show(i) {
      root.dataset.step = String(i);
      tabs.forEach((tab, k) => { if (k === i) tab.setAttribute('aria-current', 'step'); else tab.removeAttribute('aria-current'); });
      notes.forEach((item, k) => item.classList.toggle('is-current', k === i));
      fills.forEach(fill => { fill.style.transform = 'scaleX(0)'; });
      place();
      if (rail.scrollWidth > rail.clientWidth + 1) {
        const frame = rail.getBoundingClientRect(), tab = tabs[i].getBoundingClientRect();
        const left = rail.scrollLeft + (tab.left + tab.width / 2) - (frame.left + frame.width / 2);
        if (still.matches || !rail.scrollTo) rail.scrollLeft = left; else rail.scrollTo({left, behavior: 'smooth'});
      }
    }
    function enter(i) {
      finishTweens();
      step = i;
      time = 0;
      next = 0;
      show(i);
    }
    /* Bring the diagram to the time of the clock. */
    function tick() {
      const cues = CUES[step];
      while (next < cues.length && cues[next][0] <= time) {
        cueTime = cues[next][0];
        cues[next][1]();
        next += 1;
      }
      for (let i = tweens.length - 1; i >= 0; i -= 1) {
        const item = tweens[i], p = (time - item.start) / item.length;
        if (p >= 1) {
          tweens.splice(i, 1);
          item.run(1);
          if (item.end) item.end();
        } else if (p > 0) {
          item.run(p);
        }
      }
      fills[step].style.transform = `scaleX(${Math.max(0, Math.min(1, time / steps[step].dur)).toFixed(4)})`;
    }
    const ended = () => time >= steps[step].dur;
    const running = () => started && seen && !still.matches && mode !== 'pause' && !(mode === 'hold' && ended());
    const forward = () => enter(step === LAST ? 0 : step + 1);
    function frame(now) {
      request = 0;
      if (!running()) return;
      time += Math.min(64, Math.max(0, now - last));
      last = now;
      tick();
      if (ended()) {
        if (mode !== 'play') return;
        forward();
      }
      request = requestAnimationFrame(frame);
    }
    function kick() {
      if (request || !running()) return;
      last = performance.now();
      request = requestAnimationFrame(frame);
    }
    function sync() {
      const playing = mode === 'play' && !still.matches;
      root.classList.toggle('is-playing', playing);
      root.classList.toggle('is-paused', mode === 'pause');
      toggle.textContent = playing ? 'Pause' : 'Play';
      toggle.dataset.state = playing ? 'playing' : 'paused';
      toggle.setAttribute('aria-label', playing ? 'Pause the loop' : 'Play the loop');
      note.setAttribute('aria-live', playing ? 'off' : 'polite');
    }
    /* Put the diagram, at once and without motion, in the state in which step `i` starts: what the steps before it
       have done. The overview starts from the finished figure. */
    function rebuild(i) {
      const count = i === 0 ? steps.length : i;
      finishTweens();
      instantly(() => {
        reset(false);
        instant = true;
        for (let s = 1; s < count; s += 1) for (const cue of CUES[s]) cue[1]();
        instant = false;
      });
    }
    function begin() {
      if (started) return;
      started = true;
      if (root.classList.contains('is-wait')) {
        root.classList.remove('is-wait');
        root.classList.add('is-in');
        window.setTimeout(() => root.classList.remove('is-in'), 1800);
        time = -700;   // the cards rise first
      }
    }
    /* Go to a step: the diagram shows what the steps before it have done, the step plays once and holds. */
    function jump(i) {
      const target = Math.max(0, Math.min(LAST, i));
      if (still.matches) {
        step = target;
        show(target);
        return;
      }
      root.classList.remove('is-wait', 'is-in');
      started = true;
      rebuild(target);
      enter(target);
      mode = 'hold';
      sync();
      kick();
    }
    /* Reduced motion: the finished figure, at rest. */
    function settle() {
      if (request) cancelAnimationFrame(request);
      request = 0;
      root.classList.remove('is-wait', 'is-in');
      root.classList.add('is-still');
      rebuild(0);
      show(step);
      sync();
    }

    toggle.addEventListener('click', () => {
      if (mode === 'play') {
        mode = 'pause';
      } else {
        const over = ended();
        mode = 'play';
        if (over) forward();
      }
      sync();
      kick();
    });
    stage.addEventListener('click', event => {
      const target = event.target.closest('[data-go]');
      if (!target || !stage.contains(target)) return;
      if (target.classList.contains('mo-card') && !wide()) return;
      if (window.getSelection && String(window.getSelection())) return;   // the reader is selecting text
      const byKey = event.detail === 0 && target.classList.contains('mo-map-chip');
      jump(Number(target.dataset.go));
      if (byKey) tabs[step].focus({preventScroll: true});   // the map leaves with its step: a keyboard focus goes to the rail
    });
    root.addEventListener('keydown', event => {
      const delta = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
      if (!delta) return;
      event.preventDefault();
      jump((step + delta + steps.length) % steps.length);
      if (rail.contains(document.activeElement)) tabs[step].focus({preventScroll: true});
    });

    /* ---------- start ---------- */
    host.replaceChildren(root);
    if (!getComputedStyle(root).getPropertyValue('--mo-icon-filter').trim()) root.style.setProperty('--mo-icon-filter', `url(#${noBlue.id}) brightness(1.1)`);
    layout();
    let asked = 0;
    const ask = () => { if (!asked) asked = requestAnimationFrame(() => { asked = 0; layout(); }); };
    if ('ResizeObserver' in window) {
      const watcher = new ResizeObserver(ask);
      watcher.observe(host);
      watcher.observe(stage);
    } else {
      window.addEventListener('resize', ask);
    }
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(ask);

    show(0);
    if (still.matches) {
      settle();
    } else {
      rebuild(0);   // the first thing to see is the finished figure
      if ('IntersectionObserver' in window) root.classList.add('is-wait');
    }
    sync();
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(entries => {
        const entry = entries[entries.length - 1];
        seen = entry.isIntersecting && entry.intersectionRatio >= 0.2;
        if (seen && !still.matches) begin();
        kick();
      }, {threshold: [0, 0.2, 0.5]}).observe(view);
    } else {
      seen = true;
      if (!still.matches) begin();
      kick();
    }
    const turned = () => {
      if (still.matches) { settle(); return; }
      root.classList.remove('is-still');
      started = true;
      rebuild(step);
      enter(step);
      mode = 'play';
      sync();
      kick();
    };
    if (still.addEventListener) still.addEventListener('change', turned); else if (still.addListener) still.addListener(turned);

    host.motionMethod = {
      jump,
      play() { if (mode !== 'play') toggle.click(); },
      pause() { if (mode === 'play') toggle.click(); },
      /* Show the diagram as it is `ms` milliseconds into a step, with the clock stopped. */
      seek(i, ms) {
        if (still.matches) { jump(i); return; }
        instantly(() => {
          jump(i);
          mode = 'pause';
          time = Math.max(0, Math.min(steps[step].dur, ms));
          tick();
          sync();
        });
      },
    };
  }

  const boot = () => document.querySelectorAll('[data-motion-method]').forEach(mount);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
