/* Case replay: the program of a workflow running against its picture.

   Mounts on every <div data-motion-replay></div> and builds everything inside. It reads two data files that the
   page loads before this one: window.SUPPLEMENT (content.js: the question, the steps of a case with their boxes in
   the figure, the results) and window.CASE_FLOWS (case-flows.js: the programs, outputs, geometric feedback and
   answers of the case boxes of the paper). Nothing is written here that is not in one of the two; this file only
   says which card of CASE_FLOWS belongs to which step of content.js (PLANS) and where a step prints its parts
   inside its box of the figure (CUES, cut by eye).

   data-cases="two-revisions,direction" on the mount limits and orders the cases. The page around the player can
   open a case from one of its own pictures: mount.motionReplay.show('direction') plays the case from its start,
   show('direction', 2) shows its third step as it ends.

   The state of the player is three numbers: the case, the beat (a group of program steps) and the time inside the
   beat. Everything on screen is computed from them, so pause, jump and the finished state are the same code. */
(() => {
  'use strict';

  const SUP = window.SUPPLEMENT || {};
  const FLOWS = window.CASE_FLOWS || {};

  /* The web fonts load without blocking: the link starts as a print style sheet and is switched on here. */
  const fonts = document.getElementById('web-fonts');
  if (fonts) fonts.media = 'all';

  /* ---------- tables ---------- */
  /* The single input pictures inside the figures, cut by eye without their number badges (the boxes of draft C1). */
  const INPUTS = {
    'direction': [[13, 755, 197, 1037], [229, 755, 413, 1037], [13, 1070, 197, 1352], [229, 1070, 413, 1352]],
    'two-revisions': [[13, 100, 169, 280], [13, 355, 169, 535], [13, 610, 169, 790], [13, 865, 169, 1045]],
    'step-removed': [[13, 98, 317, 535]],
    'step-replaced': [[13, 669, 317, 977], [13, 1009, 317, 1317]],
    'perception': [[32, 187, 420, 430]],
    'program': [[32, 618, 210, 860], [241, 618, 420, 860]],
    'response': [[32, 1090, 210, 1290], [241, 1090, 420, 1290]],
  };
  /* The image numbers that a figure prints on its input pictures. */
  const BADGES = {'two-revisions': [1, 2, 3, 4], 'response': [2, 3]};
  /* InputImages[k] of a program -> the input picture that shows this image, only where that is certain: the figure
     prints the number, the case has one picture, or (direction) the figure shows the same photo under the call. */
  const IMAGE_TILE = {
    'two-revisions': {0: 0, 1: 1, 2: 2, 3: 3},
    'direction': {1: 1},
    'step-removed': {0: 0},
    'perception': {0: 0},
    'response': {1: 0},
  };
  /* Where a step prints its parts inside its box of the figure, per case and step: top is the list of steps with the
     code, pic the picture with the answer, evo the note of the evolver, sim the SimSpace card, sims its scenes. */
  const CUES = {
    'two-revisions': [
      {top: [204, 42, 606, 432], pic: [204, 362, 606, 1060]},
      {evo: [633, 42, 902, 284], sim: [633, 284, 902, 1060]},
      {top: [930, 42, 1332, 432], pic: [930, 394, 1332, 1060]},
      {evo: [1359, 42, 1628, 284], sim: [1359, 284, 1628, 1060]},
      {top: [1655, 42, 2057, 432], pic: [1655, 394, 2057, 1060]},
    ],
    'direction': [
      {},
      {sim: [946, 932, 1760, 1356], sims: [[962, 1082, 1234, 1340], [1238, 1082, 1474, 1340], [1482, 1082, 1744, 1340]]},
      {top: [1791, 740, 2473, 934], pic: [1791, 930, 2473, 1367]},
    ],
    'step-removed': [
      {top: [353, 46, 898, 326], pic: [353, 322, 898, 602]},
      {evo: [925, 46, 1483, 262], sim: [925, 258, 1483, 602]},
      {top: [1510, 46, 2054, 326], pic: [1510, 322, 2054, 602]},
    ],
    'step-replaced': [
      {top: [353, 650, 898, 972], pic: [353, 968, 898, 1344]},
      {evo: [925, 650, 1483, 842], sim: [925, 842, 1483, 1344], sims: [[946, 942, 1462, 1122], [946, 1126, 1462, 1308]]},
      {top: [1510, 650, 2054, 972], pic: [1510, 968, 2054, 1344]},
    ],
  };

  const KIND = {revision: 'Revision Case', error: 'Residual Error'};
  const LISTING = 'Workflow before and after revision';
  const RUN = 'One complete run of the adopted workflow';
  const REV = 'tidy_F2d_two_revisions', DIST = 'tidy_F2b_remove_replace', ERR = 'tidy_F2c_failure';
  const WORKFLOW_STEPS = ['Previous Workflow', 'Revision', 'Adopted Workflow'];
  const ERROR_STEPS = ['Workflow', 'Measurement', 'Answer'];

  /* Which cards of CASE_FLOWS a step of content.js shows. labels are the step names that content.js must give and
     title is the title that the card must carry: a case whose data no longer matches is left out.
     An error is one card for three parts of its figure: the card is cut at the output that prints the measured
     value (measure) and at its step "Answer". */
  const PLANS = [
    {id: 'two-revisions', labels: ['Previous Workflow', 'Proposal 1', 'Candidate 1', 'Proposal 2', 'Candidate 2'], steps: [
      [{flow: REV, card: 0, title: 'Previous Workflow'}],
      [{flow: REV, card: 1, title: 'Evolver \u00b7 Propose Candidate 1'}],
      [{flow: REV, card: 2, title: 'Candidate 1'}],
      [{flow: REV, card: 3, title: 'Evolver \u00b7 Propose Candidate 2'}],
      [{flow: REV, card: 4, title: 'Candidate 2 \u00b7 Adopted'}],
    ]},
    {id: 'direction', labels: WORKFLOW_STEPS, steps: [
      [{flow: 'listings', card: 0, title: 'Previous Workflow', note: LISTING, cues: false}],
      [{flow: 'run_fig6', card: 1, title: 'Revision'}],
      [{flow: 'listings', card: 1, title: 'Adopted Workflow', note: LISTING, cues: false},
       {flow: 'run_fig6', card: 2, title: 'Adopted Workflow', note: RUN, lead: {flow: 'run_fig6', card: 0, title: '', only: 'plain'},
        top: ['Set the camera\'s frame', 'Measure each option\'s offset again']}],
    ]},
    {id: 'step-removed', labels: WORKFLOW_STEPS, steps: [
      [{flow: DIST, card: 0, title: 'Previous Workflow \u00b7 SPAR-Bench'}],
      [{flow: DIST, card: 1, title: 'Evolver \u00b7 Revision'}],
      [{flow: DIST, card: 2, title: 'Adopted Workflow'}],
    ]},
    {id: 'step-replaced', labels: WORKFLOW_STEPS, steps: [
      [{flow: DIST, card: 3, title: 'Previous Workflow \u00b7 SPBench'}],
      [{flow: DIST, card: 4, title: 'Evolver \u00b7 Revision'}],
      [{flow: DIST, card: 5, title: 'Adopted Workflow'}],
    ]},
    {id: 'perception', labels: ERROR_STEPS, split: {flow: ERR, card: 0, title: 'Perception Error \u00b7 Omni3D-Bench', measure: 'Table v2 size'}},
    {id: 'program', labels: ERROR_STEPS, split: {flow: ERR, card: 1, title: 'Program Error \u00b7 VSI-U', measure: 'Filtered count result'}},
    {id: 'response', labels: ERROR_STEPS, split: {flow: ERR, card: 2, title: 'Response Error \u00b7 MindCube', measure: 'Results (fwd, right)'}},
  ];

  /* Pace, in milliseconds. */
  const RATE = {code: 11, prose: 9, plain: 5, list: 2.2};
  const TYPE_CAP = 4800;      // the typing of one beat never takes longer
  const BEAT_MIN = 3200;
  const HOLD = 1300, HOLD_RESULT = 2100;
  const MOVE = 600;           // the camera
  const STICKY = 40;          // height of the title that stays at the top of the console
  const CLEAR = STICKY + 12;  // a line under that title stays clear of its fade
  const EDGE = 20;            // the fade of the picture where the box of the step runs past the stage

  /* ---------- small helpers ---------- */
  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }
  function html(tag, className, markup) {
    const node = el(tag, className);
    node.innerHTML = markup;      // markup of the two data files of the page
    return node;
  }
  const ICON = {
    ok: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    bad: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg>',
    none: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 12h.01"/></svg>',
  };
  /* The mark of a result: a check, a cross, or a dot when the data gives no verdict (as draft C1 marks it). */
  function mark(ok) {
    const key = ok === true ? 'ok' : ok === false ? 'bad' : 'none';
    const node = html('span', 'mrp-mark is-' + key, ICON[key]);
    if (key !== 'none') {
      node.setAttribute('role', 'img');
      node.setAttribute('aria-label', ok ? 'Correct' : 'Incorrect');
    }
    return node;
  }
  const tone = ok => (ok === true ? ' is-ok' : ok === false ? ' is-bad' : '');

  /* Show the part `box` of a figure as the background of a node (the crop of draft C1). */
  function crop(node, figure, box) {
    const w = box[2] - box[0], h = box[3] - box[1];
    node.style.backgroundImage = 'url("' + figure.src + '")';
    node.style.backgroundSize = (figure.width / w * 100).toFixed(3) + '% ' + (figure.height / h * 100).toFixed(3) + '%';
    node.style.backgroundPosition = (box[0] / Math.max(1, figure.width - w) * 100).toFixed(3) + '% ' +
      (box[1] / Math.max(1, figure.height - h) * 100).toFixed(3) + '%';
  }

  /* A line that types: its text is laid out in full from the start, split into a part that is on and a faint part
     that is still to come, so typing never moves anything. */
  function typedLine(node) {
    const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
    const texts = [];
    while (walker.nextNode()) texts.push(walker.currentNode);
    const pieces = [];
    let total = 0;
    for (const text of texts) {
      const value = text.nodeValue;
      if (!value) continue;
      const on = el('span', 'mrp-on'), off = el('span', 'mrp-off', value);
      const pair = document.createDocumentFragment();
      pair.append(on, off);
      text.parentNode.replaceChild(pair, text);
      pieces.push({on, off, value, from: total, k: 0});
      total += value.length;
    }
    let shown = 0, caretAt = null;
    return {
      length: total,
      set(count, caret) {
        const n = Math.max(0, Math.min(total, count));
        if (n !== shown) {
          for (const piece of pieces) {
            const k = Math.max(0, Math.min(piece.value.length, n - piece.from));
            if (k === piece.k) continue;
            piece.k = k;
            piece.on.textContent = piece.value.slice(0, k);
            piece.off.textContent = piece.value.slice(k);
          }
          shown = n;
        }
        let holder = null;
        if (caret && pieces.length) {
          holder = pieces[0].on;
          for (const piece of pieces) if (n > piece.from) holder = piece.on;
        }
        if (holder !== caretAt) {
          if (caretAt) caretAt.classList.remove('mrp-caret');
          if (holder) holder.classList.add('mrp-caret');
          caretAt = holder;
        }
      },
    };
  }

  /* "Answer: A  Window ✗" -> the text and its mark, both as the data gives them. */
  function splitMark(text) {
    const found = /^([\s\S]*?)\s*([\u2713\u2717])\s*$/.exec(text);
    return found ? {text: found[1], glyph: found[2]} : {text, glyph: ''};
  }

  /* ---------- a case: the steps of content.js with the cards of CASE_FLOWS ---------- */
  function cardOf(spec) {
    const flow = FLOWS[spec.flow];
    const card = flow && flow.cards && flow.cards[spec.card];
    return card && card.t === spec.title && Array.isArray(card.blocks) ? card : null;
  }

  /* The sections of each step, or null when the data does not match the plan. */
  function sectionsOf(plan) {
    if (plan.split) {
      const card = cardOf(plan.split);
      if (!card) return null;
      const blocks = card.blocks;
      const m = blocks.findIndex(b => b.k === 'out' && (b.lines || []).some(line => String(line).indexOf(plan.split.measure) === 0));
      let a = -1;
      blocks.forEach((b, i) => { if (b.k === 'step' && b.t === 'Answer') a = i; });
      if (m < 1 || a <= m) return null;
      const part = (from, to, cont) => ({tone: card.tone, title: card.t, note: '', cont, blocks: blocks.slice(from, to), cues: false, top: null});
      return [[part(0, m, false)], [part(m, a, true)], [part(a, blocks.length, true)]];
    }
    const steps = [];
    for (const specs of plan.steps) {
      const list = [];
      for (const spec of specs) {
        const card = cardOf(spec);
        if (!card) return null;
        let blocks = card.blocks;
        if (spec.lead) {
          const lead = cardOf(spec.lead);
          if (!lead) return null;
          blocks = lead.blocks.filter(b => b.k === spec.lead.only).concat(blocks);
        }
        if (!blocks.length) return null;
        list.push({tone: card.tone, title: card.t, note: spec.note || '', cont: false, blocks, cues: spec.cues !== false, top: spec.top || null});
      }
      steps.push(list);
    }
    return steps;
  }

  /* A beat is the group of blocks between two gaps of a card; a long listing also breaks at its sub-headings. */
  function groupsOf(blocks) {
    const groups = [];
    let current = [], rows = 0;
    const close = () => {
      if (current.length) {
        // an answer that stands alone after a gap ends the beat before it
        if (groups.length && current.every(b => b.k === 'ans')) groups[groups.length - 1].push(...current);
        else groups.push(current);
      }
      current = [];
      rows = 0;
    };
    for (const b of blocks) {
      if (b.k === 'gap') { close(); continue; }
      if (b.k === 'lsub' && rows >= 12) close();
      if (b.k === 'lrow') rows += 1;
      current.push(b);
    }
    close();
    return groups;
  }

  const KEY_MARK = {new: '+', old: '\u2212', fail: '!'};
  const badge = glyph => { const b = el('span', 'mrp-badge'); b.append(el('span', '', glyph)); return b; };

  /* The lines of one beat and the items that the clock drives: an item shows (kind show) or types (kind type). */
  function buildBeat(blocks, ctx) {
    const box = el('div', 'mrp-beat');
    const items = [];
    let title = '';
    const add = item => { items.push(item); return item; };
    const typed = (host, node, rate, cue, before, after) => {
      const line = typedLine(node);
      return add({kind: 'type', host, typed: line, len: line.length, rate, cue, before, after, tile: null});
    };
    const row = (className, label, sign, markup) => {
      const node = el('div', 'mrp-row' + (className ? ' ' + className : ''));
      const text = html('span', 'mrp-l', markup);
      node.append(el('span', 'mrp-lbl', label || ''), el('span', 'mrp-mk', sign || ''), text);
      box.append(node);
      return {node, text};
    };
    const isEllipsis = node => node.textContent.trim() === '\u2026';

    for (const b of blocks) {
      if (b.k === 'step') {
        title = b.t;
        const head = el('div', 'mrp-h' + (/^\+/.test(b.n) ? ' is-add' : /^\u21c4/.test(b.n) ? ' is-swap' : ''));
        if (b.n) head.append(el('span', 'mrp-n', b.n));
        head.append(html('span', '', b.t));
        box.append(head);
        add({kind: 'show', host: head, cue: ctx.cue('top', title), before: items.length ? 180 : 0, after: 240});
      } else if (b.k === 'code') {
        const r = row(b.key ? 'is-' + b.key : '', b.label, KEY_MARK[b.key], b.h);
        const item = typed(r.node, r.text, RATE.code, ctx.cue('top', title), 0, 70);
        const image = /InputImages\[(\d)\]/.exec(r.text.textContent);
        if (image && ctx.tiles[image[1]] != null) item.tile = ctx.tiles[image[1]];
        if (b.key && ctx.marks[b.key] != null) ctx.marks[b.key] = true;
        if (isEllipsis(r.text)) ctx.marks.ell = true;
      } else if (b.k === 'reason' || b.k === 'plain') {
        const r = row('mrp-row--' + b.k, b.label, '', b.h);
        typed(r.node, r.text, b.k === 'plain' ? RATE.plain : RATE.prose, b.k === 'plain' ? null : ctx.cue('top', title), 0, 160);
      } else if (b.k === 'out') {
        (b.lines || []).forEach((line, i) => {
          const r = row('mrp-row--out', i ? '' : b.label, '', line || ' ');
          add({kind: 'show', host: r.node, cue: ctx.cue('top', title), before: i ? 0 : 340, after: 190});
        });
      } else if (b.k === 'sim') {
        const strip = el('div', 'mrp-strip mrp-strip--sim');
        strip.append(el('span', 'mrp-k', b.label));
        box.append(strip);
        add({kind: 'show', host: strip, cue: ctx.cue('sim', title, 0), before: 380, after: 0});
        (b.lines || []).forEach((line, i) => {
          const parts = splitMark(line.h);
          const node = el('div', 'mrp-sim' + tone(line.ok));
          node.append(html('span', '', parts.text));
          if (parts.glyph) node.append(badge(parts.glyph));
          strip.append(node);
          add({kind: 'show', host: node, cue: ctx.cue('sim', title, i), before: i ? 520 : 140, after: 320, result: true});
        });
      } else if (b.k === 'evo') {
        const strip = el('div', 'mrp-strip mrp-strip--evo');
        const text = html('span', 'mrp-l', b.h);
        strip.append(el('span', 'mrp-k', b.label), text);
        box.append(strip);
        typed(strip, text, RATE.prose, ctx.cue('evo', title), 200, 260);
      } else if (b.k === 'ans') {
        const parts = splitMark(b.h);
        const node = el('div', 'mrp-ans' + tone(b.ok));
        node.append(html('span', '', parts.text));
        if (parts.glyph) node.append(badge(parts.glyph));
        box.append(node);
        add({kind: 'show', host: node, cue: ctx.cue('pic', title), before: 420, after: 300, result: true});
      } else if (b.k === 'lsub') {
        const node = el('div', 'mrp-sub', b.t);
        box.append(node);
        add({kind: 'show', host: node, cue: null, before: 120, after: 160});
      } else if (b.k === 'lrow') {
        const added = b.kind === 'add';
        const continued = /^\s/.test(b.h);
        const r = row('mrp-row--list ' + (added ? 'is-add' : 'is-del'), String(b.n || '').replace('--', '\u2013'), added && !continued ? '+' : '', b.h);
        typed(r.node, r.text, RATE.list, null, 0, 40);
        if (added) ctx.marks.new = true;
        if (isEllipsis(r.text)) ctx.marks.ell = true;
      }
    }
    return {el: box, items, step: 0, sec: 0, dur: 0, typedEnd: 0, resultAt: 0};
  }

  /* When each item of a beat starts and ends, and how long the beat lasts. */
  function timeBeat(beat, lead) {
    let typing = 0;
    for (const it of beat.items) if (it.kind === 'type') typing += it.len * it.rate;
    const squeeze = typing > TYPE_CAP ? TYPE_CAP / typing : 1;
    let t = lead, resultAt = -1;
    for (const it of beat.items) {
      t += it.before;
      it.start = t;
      if (it.kind === 'type') { it.rate *= squeeze; t += it.len * it.rate; }
      it.end = t;
      t += it.after;
      if (it.result) resultAt = it.start + 150;
    }
    beat.typedEnd = t;
    beat.resultAt = resultAt >= 0 ? resultAt : t + 200;
    beat.dur = Math.max(BEAT_MIN, t + (resultAt >= 0 ? HOLD_RESULT : HOLD));
  }

  /* One case, ready to play: its header texts, its steps, and its console document cut into beats. */
  function buildCase(plan, item, kind) {
    /* lit is the box of the step with 5 px around it, as draft C1 lights it */
    const grow = box => (box ? [box[0] - 5, box[1] - 5, box[2] + 5, box[3] + 5] : null);
    const steps = (item.steps || []).map(s => ({label: s.label, text: s.text || '', box: s.box || null, lit: grow(s.box), result: s.result || null,
                                                stat: s.stat || null, first: -1, last: -1, dur: 0}));
    if (steps.length !== plan.labels.length || steps.some((s, i) => s.label.toLowerCase() !== plan.labels[i].toLowerCase() || !s.box)) return null;
    const perStep = sectionsOf(plan);
    if (!perStep || perStep.length !== steps.length || !item.figure) return null;

    const cues = CUES[plan.id] || [];
    const marks = {new: false, old: false, fail: false, ell: false};
    const doc = el('div', 'mrp-doc');
    const sections = [], beats = [];
    perStep.forEach((list, si) => {
      const mine = cues[si] || {};
      for (const section of list) {
        const node = el('section', 'mrp-sec' + (section.tone ? ' tone-' + section.tone : '') + (section.cont ? ' is-cont' : ''));
        if (!section.cont) {
          const head = el('div', 'mrp-sec-t');
          head.append(el('span', 'mrp-dot'), html('span', '', section.title));
          if (section.note) head.append(el('span', 'mrp-part', section.note));
          node.append(head);
        }
        const ctx = {
          marks,
          tiles: IMAGE_TILE[plan.id] || {},
          cue(name, title, index) {
            if (!section.cues) return null;
            if (name === 'top') return mine.top && (!section.top || section.top.indexOf(title) >= 0) ? {view: mine.top, focus: null} : null;
            if (name === 'pic') return mine.pic ? {view: mine.pic, focus: null} : null;
            if (name === 'evo') return mine.evo ? {view: mine.evo, focus: null} : null;
            if (name === 'sim') return mine.sim ? {view: mine.sim, focus: (mine.sims && mine.sims[index]) || null} : null;
            return null;
          },
        };
        const record = {el: node, first: beats.length};
        for (const group of groupsOf(section.blocks)) {
          const beat = buildBeat(group, ctx);
          if (!beat.items.length) continue;
          beat.step = si;
          beat.sec = sections.length;
          timeBeat(beat, steps[si].first < 0 ? 450 : 300);
          if (steps[si].first < 0) steps[si].first = beats.length;
          steps[si].last = beats.length;
          steps[si].dur += beat.dur;
          node.append(beat.el);
          beats.push(beat);
        }
        doc.append(node);
        sections.push(record);
      }
    });
    if (steps.some(s => s.first < 0)) return null;

    const lead = (item.overview || '').split('. ')[0];
    const bench = item.meta || (/^\S+$/.test(lead) ? lead : '');   // an error names its benchmark first in its overview
    const title = item.title || (item.meta ? '' : (item.overview || '').slice(lead.length + 2));
    const rows = [...doc.querySelectorAll('.mrp-h, .mrp-row, .mrp-sub, .mrp-ans')];   // the lines, from top to bottom
    return {id: plan.id, item, kind, bench, title, steps, sections, beats, doc, rows, marks,
            figure: item.figure, tiles: INPUTS[plan.id] || [], badges: BADGES[plan.id] || null};
  }

  /* ---------- the camera over the figure ---------- */
  const ease = p => 1 - Math.pow(1 - p, 3.4);
  const mix = (a, b, p) => a + (b - a) * p;
  const mixBox = (a, b, p) => [mix(a[0], b[0], p), mix(a[1], b[1], p), mix(a[2], b[2], p), mix(a[3], b[3], p)];

  /* A canvas that shows a part of the figure: the box of the step stays clear, the rest is veiled. A target is
     {view, lit, focus, fa}: the part to frame, the box of the step, a part inside it to outline, and whether to. */
  function createCamera(stage, root, wake) {
    const canvas = el('canvas');
    canvas.setAttribute('role', 'img');
    stage.append(canvas);
    const ctx = canvas.getContext('2d');
    const images = new Map();
    let W = 0, H = 0, ratio = 1;
    let figure = null, image = null;
    let from = null, to = null, cur = null, key = '', t0 = 0, moving = false, dirty = true;
    let colors = {accent: '#ff5a1f', veil: 'rgba(250, 249, 246, .86)', soft: 'rgba(250, 249, 246, .5)'};

    function readColors() {
      const style = getComputedStyle(root);
      const pick = (name, fallback) => (style.getPropertyValue(name) || '').trim() || fallback;
      colors = {accent: pick('--mo-accent', '#ff5a1f'), veil: pick('--mo-veil', 'rgba(250, 249, 246, .86)'),
                soft: pick('--mo-veil-soft', 'rgba(250, 249, 246, .5)')};
    }
    function resize() {
      W = stage.clientWidth;
      H = stage.clientHeight;
      ratio = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.max(1, Math.round(W * ratio));
      canvas.height = Math.max(1, Math.round(H * ratio));
      dirty = true;
    }
    function rounded(x, y, w, h, r) {
      const k = Math.max(0, Math.min(r, w / 2, h / 2));
      ctx.moveTo(x + k, y);
      ctx.arcTo(x + w, y, x + w, y + h, k);
      ctx.arcTo(x + w, y + h, x, y + h, k);
      ctx.arcTo(x, y + h, x, y, k);
      ctx.arcTo(x, y, x + w, y, k);
      ctx.closePath();
    }
    function draw() {
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.clearRect(0, 0, W, H);
      if (!cur || !image || !image.complete || !image.naturalWidth || !W || !H) return;
      const v = cur.view, pad = 12;
      const s = Math.min((W - 2 * pad) / (v[2] - v[0]), (H - 2 * pad) / (v[3] - v[1]), 1.15);
      const ox = W / 2 - (v[0] + v[2]) / 2 * s, oy = H / 2 - (v[1] + v[3]) / 2 * s;
      const at = b => [ox + b[0] * s, oy + b[1] * s, (b[2] - b[0]) * s, (b[3] - b[1]) * s];
      /* only the part of the figure that the canvas shows is drawn; a move is drawn fast and its last frame well */
      const x0 = Math.max(0, Math.floor(-ox / s)), y0 = Math.max(0, Math.floor(-oy / s));
      const x1 = Math.min(figure.width, Math.ceil((W - ox) / s)), y1 = Math.min(figure.height, Math.ceil((H - oy) / s));
      const kx = image.naturalWidth / figure.width, ky = image.naturalHeight / figure.height;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = moving ? 'low' : 'high';
      if (x1 > x0 && y1 > y0) {
        ctx.drawImage(image, x0 * kx, y0 * ky, (x1 - x0) * kx, (y1 - y0) * ky, ox + x0 * s, oy + y0 * s, (x1 - x0) * s, (y1 - y0) * s);
      }
      const lit = at(cur.lit), f = at(cur.focus);
      ctx.fillStyle = colors.veil;
      ctx.beginPath();
      ctx.rect(0, 0, W, H);
      rounded(lit[0], lit[1], lit[2], lit[3], 10);
      ctx.fill('evenodd');
      if (cur.fa > 0.01) {
        ctx.globalAlpha = cur.fa;
        ctx.fillStyle = colors.soft;
        ctx.beginPath();
        rounded(lit[0], lit[1], lit[2], lit[3], 10);
        rounded(f[0], f[1], f[2], f[3], 8);
        ctx.fill('evenodd');
      }
      ctx.lineJoin = 'round';
      ctx.lineWidth = 3;
      ctx.strokeStyle = colors.accent;
      ctx.globalAlpha = 1 - 0.7 * cur.fa;
      ctx.beginPath();
      rounded(lit[0], lit[1], lit[2], lit[3], 10);
      ctx.stroke();
      if (cur.fa > 0.01) {
        ctx.globalAlpha = cur.fa;
        ctx.beginPath();
        rounded(f[0], f[1], f[2], f[3], 8);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      /* where the box of the step runs past the stage, the picture fades out instead of ending in a cut */
      ctx.globalCompositeOperation = 'destination-out';
      fade(-lit[1], 0, 0, 0, EDGE, 0, 0, W, EDGE);
      fade(lit[1] + lit[3] - H, 0, H, 0, H - EDGE, 0, H - EDGE, W, EDGE);
      fade(-lit[0], 0, 0, EDGE, 0, 0, 0, EDGE, H);
      fade(lit[0] + lit[2] - W, W, 0, W - EDGE, 0, W - EDGE, 0, EDGE, H);
      ctx.globalCompositeOperation = 'source-over';
    }
    /* Erase towards one edge, the more the further the box runs past it (the values are a mask, not a colour). */
    function fade(over, x0, y0, x1, y1, x, y, w, h) {
      const strength = Math.max(0, Math.min(1, over / 24));
      if (!strength) return;
      const gradient = ctx.createLinearGradient(x0, y0, x1, y1);
      gradient.addColorStop(0, 'rgba(0, 0, 0, ' + strength.toFixed(3) + ')');
      gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = gradient;
      ctx.fillRect(x, y, w, h);
    }

    if ('ResizeObserver' in window) new ResizeObserver(() => { resize(); wake(); }).observe(stage);
    else window.addEventListener('resize', () => { resize(); wake(); });
    resize();
    readColors();

    function load(next) {
      let found = images.get(next.src);
      if (!found) {
        found = new Image();
        found.decoding = 'async';
        found.addEventListener('load', () => { dirty = true; wake(); });
        found.src = next.src;
        images.set(next.src, found);
      }
      return found;
    }

    return {
      /* Fetch the figures of the other cases ahead, so that a change of case does not wait for its picture. */
      preload(figures) {
        for (const next of figures) {
          const found = load(next);
          if (found.decode) found.decode().catch(() => {});
        }
      },
      setFigure(next) {
        figure = next;
        image = load(next);
        canvas.setAttribute('aria-label', next.alt || '');
        readColors();
        cur = null;
        key = '';
        moving = false;
        dirty = true;
      },
      aim(target, instant) {
        const next = target.view.join() + '|' + target.lit.join() + '|' + target.focus.join() + '|' + target.fa;
        if (next === key) return;
        key = next;
        if (instant || !cur) { cur = target; to = target; moving = false; }
        else { from = cur; to = target; t0 = performance.now(); moving = true; }
        dirty = true;
      },
      /* Draw if something changed; true while a move is under way. */
      frame(now) {
        if (moving) {
          const p = Math.max(0, Math.min(1, (now - t0) / MOVE));
          if (p >= 1) { cur = to; moving = false; }
          else {
            const e = ease(p);
            cur = {view: mixBox(from.view, to.view, e), lit: mixBox(from.lit, to.lit, e), focus: mixBox(from.focus, to.focus, e), fa: mix(from.fa, to.fa, e)};
          }
          dirty = true;
        }
        if (dirty) { dirty = false; draw(); }
        return moving;
      },
    };
  }

  /* ---------- the player ---------- */
  function mount(root) {
    if (root.dataset.mrp) return;
    const library = new Map();
    (SUP.cases || []).forEach(item => library.set(item.id, [item, 'revision']));
    (SUP.errors || []).forEach(item => library.set(item.id, [item, 'error']));
    const wanted = (root.getAttribute('data-cases') || '').split(',').map(s => s.trim()).filter(Boolean);
    const plans = wanted.length ? wanted.map(id => PLANS.find(plan => plan.id === id)).filter(Boolean) : PLANS;
    const cases = [];
    for (const plan of plans) {
      const found = library.get(plan.id);
      const built = found ? buildCase(plan, found[0], found[1]) : null;
      if (built) cases.push(built);
    }
    if (!cases.length) return;
    root.dataset.mrp = '1';

    /* the parts of the page */
    root.classList.add('mrp');
    root.textContent = '';
    const chips = el('div', 'mrp-chips');
    chips.setAttribute('role', 'group');
    chips.setAttribute('aria-label', 'Case');
    const sheet = el('div', 'mrp-sheet');
    const head = el('div', 'mrp-head'), main = el('div', 'mrp-main'), side = el('div', 'mrp-side');
    const tags = el('div', 'mrp-tags'), question = el('h3', 'mrp-q');
    const reference = el('p', 'mrp-ref'), options = el('ul', 'mrp-options');
    main.append(tags, question);
    side.append(reference, options);
    head.append(main, side);
    const transport = el('div', 'mrp-transport'), rail = el('ol', 'mrp-rail');
    rail.setAttribute('aria-label', 'Steps');
    const toggle = el('button', 'mrp-toggle', 'Pause');
    toggle.type = 'button';
    transport.append(rail, toggle);
    const now = el('div', 'mrp-now'), note = el('p', 'mrp-note'), out = el('div', 'mrp-out');
    const result = el('p', 'mrp-result'), stat = el('p', 'mrp-stat');
    out.append(result, stat);
    now.append(note, out);
    const panes = el('div', 'mrp-panes');
    const pic = el('div', 'mrp-pic'), inputs = el('div', 'mrp-inputs'), stage = el('div', 'mrp-stage');
    pic.append(inputs, stage);
    const consoleBox = el('div', 'mrp-console'), body = el('div', 'mrp-body'), legend = el('div', 'mrp-legend');
    body.tabIndex = 0;
    body.setAttribute('role', 'region');
    body.setAttribute('aria-label', 'Program, output and answer of the current step');
    consoleBox.append(body, legend);
    panes.append(pic, consoleBox);
    sheet.append(head, transport, now, panes);
    root.append(chips, sheet);

    const chipNodes = cases.map((c, i) => {
      const chip = el('button', 'mrp-chip');
      chip.type = 'button';
      chip.setAttribute('aria-pressed', i === 0 ? 'true' : 'false');
      chip.append(el('small', '', c.bench), el('b', '', c.item.tab || c.id));
      chip.addEventListener('click', () => pickCase(i));
      chips.append(chip);
      return chip;
    });

    /* state: the case, the beat, the time inside the beat */
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    let reduced = media.matches;
    let ci = 0, bi = 0, t = 0;
    let playing = !reduced, tour = true, inView = !('IntersectionObserver' in window);
    let raf = 0, last = 0;
    let mounted = -1, fresh = false, instantScroll = false;
    let painted = {bi: -1, t: 0}, shownKey = '', activeKey = '', tileShown = -2;
    let aimed = -1, aimedAt = 0;      // where the console was last sent, and when
    let railButtons = [], railFills = [], tileNodes = [], optionNodes = [];

    const camera = createCamera(stage, root, () => { camera.frame(performance.now()); kick(); });

    function mountCase() {
      const c = cases[ci];
      mounted = ci;
      fresh = true;
      chipNodes.forEach((chip, i) => chip.setAttribute('aria-pressed', i === ci ? 'true' : 'false'));
      /* the chip of the case stays in sight when the row of chips scrolls (the page itself is not scrolled) */
      const chipBox = chipNodes[ci].getBoundingClientRect(), rowBox = chips.getBoundingClientRect();
      if (chipBox.left < rowBox.left + 4) chips.scrollLeft += chipBox.left - rowBox.left - 4;
      else if (chipBox.right > rowBox.right - 4) chips.scrollLeft += chipBox.right - rowBox.right + 4;

      tags.textContent = '';
      if (c.bench) tags.append(el('span', 'mrp-tag mrp-tag--bench', c.bench));
      tags.append(el('span', 'mrp-tag' + (c.kind === 'error' ? ' mrp-tag--error' : ''), KIND[c.kind]));
      if (c.title) tags.append(el('span', 'mrp-title', c.title));
      question.textContent = c.item.question || '';
      reference.textContent = '';
      if (c.item.reference) reference.append(el('span', '', c.item.referenceLabel || 'Reference'), el('b', '', c.item.reference));
      options.textContent = '';
      optionNodes = (c.item.options || []).map(text => {
        const li = el('li');
        li.dataset.key = text.charAt(0);
        li.append(el('span', 'mrp-key', text.charAt(0)), el('span', '', text.slice(1).trim()));
        options.append(li);
        return li;
      });
      options.hidden = !optionNodes.length;

      rail.textContent = '';
      railButtons = [];
      railFills = [];
      c.steps.forEach((step, i) => {
        const li = el('li'), button = el('button', 'mrp-step'), bar = el('span', 'mrp-bar');
        button.type = 'button';
        if (i === c.beats[bi].step) button.setAttribute('aria-current', 'step');   // set before the first layout: no flash
        button.append(el('span', 'mrp-n', String(i + 1)), el('span', 'mrp-name', step.label));
        if (step.result) {
          const sign = mark(step.result.ok);
          sign.classList.add('mrp-verdict');
          button.append(sign);
        }
        button.addEventListener('click', () => jumpToStep(i));
        /* the timer: one segment for each beat of the step, as wide as the beat is long */
        const fills = [];
        for (let k = step.first; k <= step.last; k++) {
          const cell = el('i'), fill = el('b');
          cell.style.flexGrow = String(Math.round(c.beats[k].dur));
          cell.append(fill);
          bar.append(cell);
          fills.push({node: fill, value: 0});
        }
        li.append(button, bar);
        rail.append(li);
        railButtons.push(button);
        railFills.push(fills);
      });

      inputs.textContent = '';
      inputs.append(el('span', 'mrp-cap', 'Input'));
      tileNodes = c.tiles.map((box, i) => {
        const tile = el('span', 'mrp-tile');
        tile.style.aspectRatio = (box[2] - box[0]) + ' / ' + (box[3] - box[1]);
        crop(tile, c.figure, box);
        if (c.badges && c.badges[i] != null) tile.append(el('i', '', String(c.badges[i])));
        inputs.append(tile);
        return tile;
      });

      legend.textContent = '';
      const entry = (className, sign, text) => {
        const node = el('span', className);
        node.append(el('b', '', sign), document.createTextNode(text));
        legend.append(node);
      };
      if (c.marks.new) entry('is-new', '+', 'added by the revision');
      if (c.marks.old) entry('', '\u2212', 'removed by the revision');
      if (c.marks.fail) entry('is-fail', '!', 'at fault');
      if (c.marks.ell) entry('', '\u2026', 'rows left out');

      body.textContent = '';
      body.append(c.doc);
      body.scrollTop = 0;
      aimed = -1;
      camera.setFigure(c.figure);
      painted = {bi: -1, t: 0};
      shownKey = '';
      activeKey = '';
      tileShown = -2;
      reserve();
    }

    /* Bring one beat to the state it has at `time`; returns the item that is under way. */
    function applyBeat(beat, time, caret) {
      const list = beat.items;
      let caretAt = -1, active = -1;
      if (caret) {
        for (let i = 0; i < list.length; i++) if (list[i].kind === 'type' && time >= list[i].start) caretAt = i;
        if (caretAt >= 0 && time >= list[caretAt].end + 500) caretAt = -1;
      }
      for (let i = 0; i < list.length; i++) {
        const it = list[i];
        const on = time >= it.start;
        if (on) active = i;
        if (it.on !== on) {
          it.on = on;
          it.host.classList.toggle('is-on', on);
        }
        if (it.kind === 'type') it.typed.set(on ? Math.min(it.len, Math.floor((time - it.start) / it.rate) + 1) : 0, i === caretAt);
      }
      return active;
    }

    /* Keep the lines that are being written inside the console and what came before above them: the console moves
       as little as it can, and a beat that is done ends at its bottom, so a jump never leaves it half empty. */
    function follow(c, beat, active) {
      const height = body.clientHeight;
      if (!height) return;
      const origin = body.getBoundingClientRect().top - body.scrollTop;
      const top = node => node.getBoundingClientRect().top - origin;
      const section = c.sections[beat.sec];
      const own = top(section.el);
      const start = bi === section.first ? own : top(beat.el) - CLEAR;
      const end = top(beat.el) + beat.el.offsetHeight + 16;
      const host = beat.items[Math.max(0, active)].host;
      const lineTop = top(host), line = lineTop + host.offsetHeight + 28;
      let target = body.scrollTop;
      if (active === beat.items.length - 1) {
        target = Math.max(0, end - height);                        // its last line: the end at the bottom, what came before above
        if (target > start && target - start <= 16) target = start;   // all but fits: from its top, with less room under it
      } else if (end - start <= height) {
        if (start < target) target = start;                        // the beat begins above what is shown
        else if (end > target + height) target = end - height;     // show all of it and keep what came before
      } else if (line > target + height) {
        target = Math.max(start, line - height * 0.5);
      } else if (lineTop < target + CLEAR) {
        target = Math.max(start, lineTop - CLEAR - 40);
      }
      /* the title at the top covers whole lines only: a line that it would cut in half goes under it */
      const edge = target + STICKY;
      for (const node of c.rows) {
        if (!node.offsetParent) continue;                 // a line of a beat that is still to come
        const boxTop = top(node);
        if (boxTop >= edge) break;
        const kind = node.classList;
        const isRow = kind.contains('mrp-row'), isAnswer = kind.contains('mrp-ans');
        const a = boxTop + (isRow ? 0 : isAnswer || kind.contains('mrp-sub') ? 8 : 4);   // where its text begins
        const b = boxTop + node.offsetHeight - (isAnswer ? 8 : 0);
        if (edge <= a + 1 || edge >= b - 1) continue;     // the edge of the title does not cross its text
        target = (isRow ? a + Math.ceil((edge - a) / 20) * 20 : boxTop + node.offsetHeight) - STICKY;   // lines are 20 px
        break;
      }
      if (own > target && own - target < STICKY + 24) target = own;   // no sliver of the card before above this title
      target = Math.max(0, Math.round(target));
      if (Math.abs(target - body.scrollTop) < 2) return;
      const stamp = performance.now();
      const smooth = !(instantScroll || reduced || !body.scrollTo);
      if (smooth && target === aimed && stamp - aimedAt < 500) return;   // the scroll to this place is under way
      aimed = target;
      aimedAt = stamp;
      if (smooth) body.scrollTo({top: target, behavior: 'smooth'});
      else body.scrollTop = target;
    }

    /* The sentence of a step with its result and its number. */
    function writeStep(step, resultOn) {
      note.textContent = step.text;
      result.textContent = '';
      result.className = 'mrp-result' + (step.result ? tone(step.result.ok) : '') + (step.result && resultOn ? ' is-on' : '');
      if (step.result) result.append(mark(step.result.ok), el('span', '', step.result.text));
      stat.textContent = '';
      stat.className = 'mrp-stat' + (step.stat && resultOn ? ' is-on' : '');
      if (step.stat) stat.append(el('b', '', step.stat.value), el('span', '', step.stat.note));
    }
    /* Keep the room that the longest sentence of the case needs, so that a change of step moves nothing below. */
    function reserve() {
      if (mounted < 0) return;
      now.style.minHeight = '';
      let need = 0;
      for (const step of cases[mounted].steps) {
        writeStep(step, true);
        need = Math.max(need, Math.ceil(now.getBoundingClientRect().height));
      }
      now.style.minHeight = need + 'px';
      shownKey = '';
    }

    function showStep(c, si, resultOn, atEnd) {
      const step = c.steps[si];
      railButtons.forEach((button, i) => {
        if (i === si) button.setAttribute('aria-current', 'step');
        else button.removeAttribute('aria-current');
        button.classList.toggle('is-done', i < si);
        button.classList.toggle('has-result', i < si || (i === si && resultOn));
      });
      writeStep(step, resultOn);
      const letter = step.result && resultOn ? /^Answer: ([A-Z])\b/.exec(step.result.text) : null;
      optionNodes.forEach(li => {
        const hit = !!letter && li.dataset.key === letter[1];
        li.classList.toggle('is-ok', hit && step.result.ok === true);
        li.classList.toggle('is-bad', hit && step.result.ok === false);
      });
      const cell = railButtons[si].parentNode.getBoundingClientRect(), track = rail.getBoundingClientRect();
      const left = cell.left - track.left + rail.scrollLeft - 8, right = left + cell.width + 16;
      if (left < rail.scrollLeft) rail.scrollLeft = left;
      else if (right > rail.scrollLeft + rail.clientWidth) rail.scrollLeft = right - rail.clientWidth;
      toggle.textContent = playing ? 'Pause' : atEnd ? 'Replay' : 'Play';
      toggle.dataset.state = playing ? 'playing' : 'paused';
      root.classList.toggle('is-playing', playing);
    }

    /* Everything on screen, from the three numbers of the state. */
    function paint() {
      if (mounted !== ci) mountCase();
      const c = cases[ci], beat = c.beats[bi];
      const time = t < beat.dur ? t : Infinity;
      let active = -1;
      if (painted.bi !== bi || t < painted.t) {
        c.sections.forEach(section => { section.el.hidden = section.first > bi; });
        c.beats.forEach((b, i) => {
          b.el.hidden = i > bi;
          if (i < bi) applyBeat(b, Infinity, false);
          else if (i === bi) active = applyBeat(b, time, playing);
        });
      } else active = applyBeat(beat, time, playing);
      painted = {bi, t};

      const aKey = bi + ':' + active;
      if (aKey !== activeKey) {
        activeKey = aKey;
        follow(c, beat, active);
      }

      const si = beat.step, step = c.steps[si];
      const resultOn = bi === step.last && t >= beat.resultAt;
      const atEnd = bi === c.beats.length - 1 && t >= beat.dur;
      const sKey = si + ':' + resultOn + ':' + playing + ':' + atEnd;
      if (sKey !== shownKey) {
        shownKey = sKey;
        showStep(c, si, resultOn, atEnd);
      }
      railFills[si].forEach((fill, k) => {
        const at = step.first + k;
        const value = at < bi ? 1 : at > bi ? 0 : Math.min(1, t / beat.dur);
        if (value === fill.value) return;
        fill.value = value;
        fill.node.style.transform = 'scaleX(' + value.toFixed(4) + ')';
      });

      let tile = -1;
      if (t < beat.typedEnd + 500) {
        for (let i = 0; i <= active; i++) if (beat.items[i].tile != null) tile = beat.items[i].tile;
      }
      if (tile !== tileShown) {
        tileShown = tile;
        inputs.classList.toggle('has-lit', tile >= 0);
        tileNodes.forEach((node, i) => node.classList.toggle('is-lit', i === tile));
      }

      /* the camera: the part of the figure that prints what is being written, else the box of the step */
      let cue = null;
      if (active >= 0) cue = beat.items[active].cue;
      else if (bi > step.first) {
        const before = c.beats[bi - 1].items;
        cue = before[before.length - 1].cue;
      } else cue = beat.items[0].cue;
      const lit = step.lit;
      camera.aim({view: cue ? cue.view : lit, lit, focus: cue && cue.focus ? cue.focus : lit, fa: cue && cue.focus ? 1 : 0}, fresh || reduced);
      fresh = false;
    }

    function advance(dt) {
      t += dt;
      for (let guard = 0; guard < 40; guard++) {
        const c = cases[ci], beat = c.beats[bi];
        if (t < beat.dur) break;
        if (bi < c.beats.length - 1) {
          t -= beat.dur;
          bi += 1;
        } else if (tour && cases.length > 1) {
          t = 0;
          bi = 0;
          ci = (ci + 1) % cases.length;
        } else {
          t = beat.dur;
          playing = false;
          break;
        }
      }
    }

    function loop(stamp) {
      raf = 0;
      if (!inView) { last = 0; return; }
      if (playing) {
        const dt = last ? Math.min(120, stamp - last) : 0;
        last = stamp;
        advance(dt);
        paint();
      } else last = 0;
      const moving = camera.frame(stamp);
      if (playing || moving) raf = requestAnimationFrame(loop);
    }
    function kick() {
      if (!raf && inView) raf = requestAnimationFrame(loop);
    }
    function refresh(instant) {
      instantScroll = !!instant;
      paint();
      instantScroll = false;
      camera.frame(performance.now());
      kick();
    }

    /* a click on a step shows the step as it ends and holds; a click on a case plays that case once and holds */
    function jumpToStep(i) {
      const c = cases[ci];
      tour = false;
      playing = false;
      bi = c.steps[i].last;
      t = c.beats[bi].dur;
      refresh(false);
    }
    function pickCase(i) {
      const c = cases[i];
      tour = false;
      ci = i;
      last = 0;
      if (reduced) {
        playing = false;
        bi = c.beats.length - 1;
        t = c.beats[bi].dur;
      } else {
        playing = true;
        bi = 0;
        t = 0;
      }
      refresh(true);
    }
    toggle.addEventListener('click', () => {
      const c = cases[ci];
      if (playing) playing = false;
      else {
        if (t >= c.beats[bi].dur) {
          bi = bi < c.beats.length - 1 ? bi + 1 : 0;
          t = 0;
        }
        playing = !reduced;
        last = 0;
      }
      refresh(false);
    });

    const settle = () => {
      body.style.setProperty('--mrp-tail', Math.round(body.clientHeight * 0.5) + 'px');   // room to scroll the last lines up
    };
    /* the layout follows the width of the component: when it changes, or when the web fonts arrive, measure again */
    const relayout = () => {
      settle();
      reserve();
      activeKey = '';
      refresh(true);
    };
    let width = root.clientWidth, queued = 0;
    const onResize = () => {
      if (root.clientWidth === width) { settle(); return; }
      width = root.clientWidth;
      /* in the next frame: the room kept for the sentence changes the height of the component that is observed */
      if (!queued) queued = requestAnimationFrame(() => { queued = 0; relayout(); });
    };
    if ('ResizeObserver' in window) new ResizeObserver(onResize).observe(root);
    else window.addEventListener('resize', onResize);
    if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', () => relayout());

    /* For the page around the player: root.motionReplay.show('direction') plays a case from its start,
       show('direction', 2) shows one of its steps as it ends. cases lists the ids, the step names and their length. */
    root.motionReplay = {
      cases: cases.map(c => ({id: c.id, steps: c.steps.map(s => ({label: s.label, parts: s.last - s.first + 1, seconds: Math.round(s.dur / 100) / 10}))})),
      show(id, step) {
        const i = cases.findIndex(c => c.id === id);
        if (i < 0) return false;
        pickCase(i);
        if (Number.isInteger(step) && step >= 0 && step < cases[i].steps.length) jumpToStep(step);
        return true;
      },
    };

    const onMotion = () => {
      reduced = media.matches;
      if (reduced) {
        const c = cases[ci];
        playing = false;
        bi = c.steps[c.beats[bi].step].last;
        t = c.beats[bi].dur;
      }
      refresh(true);
    };
    if (media.addEventListener) media.addEventListener('change', onMotion);

    if ('IntersectionObserver' in window) {
      let seen = false;
      new IntersectionObserver(entries => {
        for (const entry of entries) inView = entry.isIntersecting;
        last = 0;
        if (inView && !seen) {
          seen = true;
          camera.preload(cases.map(c => c.figure));
        }
        if (inView) kick();
      }, {threshold: 0.1}).observe(root);
    } else camera.preload(cases.map(c => c.figure));

    if (reduced) {
      bi = cases[0].beats.length - 1;
      t = cases[0].beats[bi].dur;
    }
    settle();
    refresh(true);
  }

  const start = () => document.querySelectorAll('[data-motion-replay]').forEach(mount);
  window.MotionReplay = {mount};
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
