(function () {
  'use strict';

  var TABS = [
    {id: 'simspace', title: 'Representing Spatial Relations in SimSpace', parts: [
      {text: 'A scene state specifies object and camera positions, sizes, and poses for a room based on the input views. SimSpace poses questions about this geometry and computes their reference answers (GT) from the same state.', flow: 'tidy_F1_simspace'}
    ]},
    {id: 'revisions', title: 'Refining a Workflow through Geometric Comparison', parts: [
      {text: 'On a MindCube validation query, Candidate 1 adds a measurement of the window in the specified camera frame. Candidate 2 builds on Candidate 1 and measures each option for comparison, yielding the correct answer. The agent adopts the combined changes in a single empirical validation decision.', flow: 'tidy_F2d_two_revisions'}
    ]},
    {id: 'listing', title: 'Workflow Before and After Revision', parts: [
      {label: 'Workflow before and after revision', text: 'For the schema of multiple views, direction and relative position, and the camera frame, plus signs mark the lines that the revision adds and ellipses mark rows left out.', flow: 'listings'},
      {label: 'One complete run of the adopted workflow', flow: 'run_fig6'}
    ]},
    {id: 'remove-replace', title: 'Step Removal and Step Replacement', parts: [
      {text: 'On SPAR-Bench, the revision removes the step that levels the scene and keeps the same distance with one tool call fewer.', flow: 'tidy_F2b_remove_replace', cards: [0, 3]},
      {text: 'On SPBench, the revision has the solver locate the radiator in each view, so it measures the distance to the radiator and answers correctly.', flow: 'tidy_F2b_remove_replace', cards: [3, 6]}
    ]},
    {id: 'errors', title: 'Residual Error Analysis', parts: [
      {text: 'The remaining errors arise when the located table stops at a pillar (Perception Error, Omni3D-Bench), when a recount drops instances seen in one view (Program Error, VSI-U), and when the answer departs from the measured offsets (Response Error, MindCube).', flow: 'tidy_F2c_failure'},
      {text: 'The box below presents the complete code of the Perception Error case.', flow: 'box_F2c_failure'}
    ]},
    {id: 'comparison', title: 'Comparison with Spatial Agents', parts: [
      {text: 'pySpatial answers from a rendered view and SpatialClaw asks a VLM about image 4. On the same MindCube query, Spatial-RSI uses a workflow revised with geometric feedback to measure each option\'s offset in the camera frame of image 4 and answers correctly.', img: {src: 'img/design-options/case-three-methods.png', w: 2063, h: 1380, alt: 'One MindCube query answered by pySpatial, by SpatialClaw and by Spatial-RSI, side by side.'}}
    ]}
  ];

  function el(tag, cls, inner) {
    var e = document.createElement(tag);
    if (cls) { e.className = cls; }
    if (inner != null) { e.innerHTML = inner; }
    return e;
  }

  function marks(h) {
    return String(h).replace(/\u2713/g, '<b class="af-y">\u2713</b>').replace(/\u2717/g, '<b class="af-n">\u2717</b>');
  }

  function tone(ok) {
    return ok === true ? ' af-ok' : (ok === false ? ' af-bad' : '');
  }

  function row(label, node) {
    var r = el('div', 'af-row' + (label ? '' : ' af-row-bare'));
    r.appendChild(el('span', 'af-label', label || ''));
    r.appendChild(node);
    return r;
  }

  function renderBlocks(blocks) {
    var frag = document.createDocumentFragment();
    var i = 0;
    var b, node, label, cont, r, s;
    while (i < blocks.length) {
      b = blocks[i];
      if (b.k === 'code') {
        node = el('pre', 'af-code');
        label = b.label;
        do {
          node.appendChild(el('span', 'af-l' + (b.key ? ' af-' + b.key : ''), b.h || ' '));
          i += 1;
          b = blocks[i];
        } while (b && b.k === 'code' && !b.label);
        frag.appendChild(row(label, node));
        continue;
      }
      if (b.k === 'lrow' || b.k === 'lsub') {
        node = el('div', 'af-listing');
        while (b && (b.k === 'lrow' || b.k === 'lsub')) {
          if (b.k === 'lsub') {
            node.appendChild(el('div', 'af-lsub', b.t));
          } else {
            cont = /^\s/.test(b.h);
            r = el('div', 'af-lrow af-' + b.kind + (cont ? ' af-cont' : ''));
            r.appendChild(el('span', 'af-ln', b.n));
            r.appendChild(el('span', 'af-mk', b.kind === 'add' && !cont ? '+' : ''));
            r.appendChild(el('span', 'af-lt', b.h));
            node.appendChild(r);
          }
          i += 1;
          b = blocks[i];
        }
        frag.appendChild(node);
        continue;
      }
      if (b.k === 'step') {
        s = el('div', 'af-step' + (/^\+/.test(b.n) ? ' af-step-add' : (/^\u21c4/.test(b.n) ? ' af-step-swap' : '')));
        if (b.n) { s.appendChild(el('span', 'af-step-n', b.n)); }
        s.appendChild(el('span', 'af-step-t', b.t));
        frag.appendChild(s);
      } else if (b.k === 'reason') {
        frag.appendChild(row(b.label, el('p', 'af-reason', b.h)));
      } else if (b.k === 'plain') {
        frag.appendChild(row(b.label, el('p', 'af-plain', b.h)));
      } else if (b.k === 'evo') {
        frag.appendChild(row(b.label, el('p', 'af-evo', b.h)));
      } else if (b.k === 'ans') {
        frag.appendChild(el('div', 'af-ans' + tone(b.ok), marks(b.h)));
      } else if (b.k === 'out') {
        node = el('div', 'af-out');
        b.lines.forEach(function (x) { node.appendChild(el('span', 'af-l', x || ' ')); });
        frag.appendChild(row(b.label, node));
      } else if (b.k === 'sim') {
        node = el('div', 'af-sim');
        b.lines.forEach(function (x) { node.appendChild(el('span', 'af-l' + tone(x.ok), marks(x.h))); });
        frag.appendChild(row(b.label, node));
      } else if (b.k === 'gap') {
        frag.appendChild(el('div', 'af-gap'));
      }
      i += 1;
    }
    return frag;
  }

  function renderFlow(key, range) {
    var flow = (window.CASE_FLOWS || {})[key];
    var wrap = el('div', 'af-flow');
    if (!flow) { return wrap; }
    var cards = range ? flow.cards.slice(range[0], range[1]) : flow.cards;
    cards.forEach(function (c) {
      var card = el('section', 'af-card af-' + (c.tone || 'open'));
      if (c.t) { card.appendChild(el('h4', 'af-card-t', c.t)); }
      card.appendChild(renderBlocks(c.blocks));
      wrap.appendChild(card);
    });
    return wrap;
  }

  function mount(root) {
    if (!root || root.getAttribute('data-af-ready')) { return; }
    root.setAttribute('data-af-ready', '1');
    root.classList.add('af');
    var tabs = el('div', 'af-tabs');
    var panel = el('div', 'af-panel');
    tabs.setAttribute('role', 'tablist');
    tabs.setAttribute('aria-label', 'Case Studies of Workflow Evolution');
    panel.setAttribute('role', 'tabpanel');
    panel.id = 'af-panel';
    var buttons = [];
    function show(i) {
      buttons.forEach(function (b, j) {
        b.setAttribute('aria-selected', j === i ? 'true' : 'false');
        b.tabIndex = j === i ? 0 : -1;
      });
      panel.innerHTML = '';
      panel.setAttribute('aria-labelledby', buttons[i].id);
      TABS[i].parts.forEach(function (p) {
        if (p.label) { panel.appendChild(el('h4', 'af-part', p.label)); }
        if (p.text) { panel.appendChild(el('p', 'af-cap', p.text)); }
        if (p.flow) { panel.appendChild(renderFlow(p.flow, p.cards)); }
        if (p.img) {
          var fig = el('figure', 'af-fig');
          var im = el('img');
          im.src = p.img.src; im.alt = p.img.alt; im.width = p.img.w; im.height = p.img.h; im.loading = 'lazy'; im.decoding = 'async';
          fig.appendChild(im);
          panel.appendChild(fig);
        }
      });
      root.setAttribute('data-af-tab', TABS[i].id);
    }
    TABS.forEach(function (t, i) {
      var b = el('button', 'af-tab');
      b.type = 'button';
      b.id = 'af-tab-' + t.id;
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-controls', 'af-panel');
      b.textContent = t.title;
      b.addEventListener('click', function () { show(i); });
      b.addEventListener('keydown', function (e) {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') { return; }
        e.preventDefault();
        e.stopPropagation();
        var j = (i + (e.key === 'ArrowRight' ? 1 : TABS.length - 1)) % TABS.length;
        show(j);
        buttons[j].focus();
      });
      buttons.push(b);
      tabs.appendChild(b);
    });
    root.appendChild(tabs);
    root.appendChild(panel);
    show(0);
  }

  function auto() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-appendix-flows]'), mount);
  }

  window.AppendixFlows = {tabs: TABS, mount: mount, renderFlow: renderFlow};
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', auto);
  } else {
    auto();
  }
})();
