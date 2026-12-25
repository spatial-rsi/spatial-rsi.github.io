'use strict';
/* The hero scene of the homepage draft: a SimSpace scene as the ink diorama of design option B (fx-room.js), made
   from the hero block of that option (fx-hero.js). The model turns slowly and without a pause. Dragging turns it by
   hand, and the turning takes over again after the release. Pointing at an object lights it and shows its line of
   the scene state. When the figure comes into view the slab, the walls and the objects settle one after the other.
   Mounts on every <div data-ink-hero></div> that the page script (app.js) builds.

   The state on show (Scene, Scaling, Reflection, Permutation) is not kept here. The page has ONE clock for it,
   window.HeroClock (app.js), which also sets the block "SimSpace Scenes" of the hero. This script reads the clock in
   every frame and acts the state out: the model is scaled uniformly, it is mirrored, and the target and the
   reference of one question exchange their roles. The figure has no chips and no caption of its own.

   In the forms of the hero that the page shows (duo, trio) there is no such clock: the room stays in its plain state
   and plays ONE example question in rounds, together with the parts that app.js builds around it. A round, in
   drawn time (FLOW): the five input views light up one after the other, the arrow named SimSpace is drawn, the
   question is typed while it is marked in the room (the object by which I stand, a dashed arrow to the object that
   I face, the object that is asked about), then the reference answer comes, at the card and at the asked object,
   and holds. The question, its answer and the objects are read from the data of "Ask the scene" (window.FXAsk:
   the scene with the class Object Frame), so the hero and that part cannot differ. The marks are placed by the
   projection of every frame, so they follow the turning room. Rounds begin when the entrance of the room is done
   and pause while no part of the picture is in view. Under reduced motion and without WebGL the end of a round
   stands: views, arrow, question, marks and answer.

   Needs window.FXRoom (fx-room.js), window.FXAsk (ask-fx.js, for the scene state) and window.THREE. Without WebGL
   the room is one still painting; under reduced motion it stands still until it is dragged. Rendering pauses out
   of view and in a hidden tab, and the pixel ratio is capped at 2. */
(() => {
  const FX = window.FXRoom, source = window.FXAsk;
  if (!FX || !source) return;
  const CHECKS = ['Scene', 'Scaling', 'Reflection', 'Permutation'];
  /* A round of the example question, in milliseconds of drawn time: view k lights up at k * view, then the arrow,
     the question (typed in `type`), the marks in the room, the answer, which holds until `leave`; the parts fade
     and the next round begins at `total`. */
  const FLOW = {view: 300, arrow: 1500, ask: 2100, type: 1500, stand: 2300, path: 2600, face: 3150, target: 3500, answer: 4300, leave: 13000, total: 14000};
  const ACT = 3200;                      // the acting of a state is timed for 3200 ms and stretched to the step of the clock
  const CRUISE = 2 * Math.PI / 30;       // the turning: one turn in 30 s
  /* With the example question the room turns to and fro instead, over the views in which the picture agrees with the
     answer: the eye is behind the place where I stand, and the object asked about lies on the side of the faced
     object that the answer names. `pad` keeps the turning away from both ends of that arc, where the two objects
     line up. `turn=full` in the address keeps the full turn. */
  const SWAY = {pad: 0.4, period: 24000, gain: 1.2, settle: 400};
  const TURN = (/[?&#]turn=([a-z]+)/.exec(location.search + location.hash) || [])[1] || '';
  const SHRINK = 0.3;                    // the scene on show under Scaling is 30 % smaller
  const clamp = FX.clamp, ease = FX.ease, PAL = FX.PAL;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const figures = [];
  /* The state on show, as the clock of the page gives it, with how far its acting has come. */
  function stateAt(now) {
    const clock = window.HeroClock, c = clock ? clock.at(now) : null;
    if (!c || c.idle) return {check: 0, u: 0, a: 0, show: 0, swap: 0};
    if (c.held) return {check: c.check, u: ACT / 2, a: 1, show: 1, swap: 1};
    const u = c.u * ACT / clock.step;
    return {check: c.check, u, a: Math.min(ease((u - 450) / 700), 1 - ease((u - 2600) / 450)), show: Math.min(ease(u / 300), 1 - ease((u - 2850) / 300)), swap: ease((u - 950) / 900)};
  }
  /* What a round shows at the time t. Before the first round (t < 0) nothing is lit; without a time, the end of a
     round: every part on show. */
  function flowAt(t) {
    if (t === null) return {t: null, views: 5, arrow: true, asked: true, typed: 1, out: 1, lit: 1, stand: 1, path: 1, face: 1, target: 1, answer: true, turn: 1};
    const live = t >= 0 && t < FLOW.leave, out = 1 - ease((t - FLOW.leave) / 500), on = (from, span) => ease((t - from) / span) * out;
    return {
      t, views: live ? clamp(Math.floor(t / FLOW.view) + 1, 0, 5) : 0, arrow: live && t >= FLOW.arrow, asked: live && t >= FLOW.ask, typed: clamp((t - FLOW.ask) / FLOW.type, 0, 1), out,
      lit: on(FLOW.stand, 400), stand: on(FLOW.stand, 300), path: ease((t - FLOW.path) / 650), face: on(FLOW.face, 300), target: on(FLOW.target, 300),
      answer: live && t >= FLOW.answer, turn: ease((t - FLOW.answer) / 260),
    };
  }
  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function mount(box) {
    if (box.inkHero) return;
    box.inkHero = true;
    const M = source.model(), R = M.room, things = M.objects.concat(M.views);
    /* The example question: the scene of the class Object Frame, with the object that is asked about (target), the
       object by which I stand and the object that I face (extra). Its parts on the page are built by app.js. */
    const host = box.closest('.show'), card = host ? host.querySelector('.sim-ask') : null;
    const posed = card ? M.scenes.find(scene => scene.cls === 'Object Frame' && scene.question && scene.gt) : null;
    const thing = name => M.objects.find(o => o.name === name) || null;
    const pair = posed ? (String(posed.f.extra || '').match(/"[^"]*"/g) || []).map(name => thing(name.replace(/"/g, ''))) : [];
    const asks = posed && pair.length === 2 && pair[0] && pair[1] ? {stand: pair[0], face: pair[1], target: thing(String(posed.f.target || '').replace(/"/g, ''))} : null;
    const marks = asks && asks.target ? asks : null, namedInQuestion = marks ? [marks.stand, marks.face, marks.target] : [];
    const flow = card ? {
      views: [...host.querySelectorAll('.sim-view')], arrow: host.querySelector('.sim-arrow'), on: card.querySelector('.sim-q-on'), off: card.querySelector('.sim-q-off'), answer: card.querySelector('.sim-a b'),
      parts: [host.querySelector('.sim-in'), card].filter(Boolean), question: '', gt: '', was: {},
    } : null;
    if (flow && flow.on && flow.off) {
      if (posed) {   // the text of "Ask the scene"; otherwise the text that app.js wrote stays
        flow.on.textContent = posed.question;
        flow.off.textContent = '';
        if (flow.answer) flow.answer.textContent = posed.gt;
        card.dataset.from = source.source;
      }
      flow.question = flow.on.textContent + flow.off.textContent;
      flow.gt = flow.answer ? flow.answer.textContent : '';
    }
    /* The parts of the page at a state of the round. Only what changed is written. */
    function showFlow(fl) {
      if (!flow || !flow.on || !flow.off) return;
      const was = flow.was, typed = Math.round(fl.typed * flow.question.length);
      if (was.views !== fl.views) { flow.views.forEach((node, k) => node.classList.toggle('is-on', k < fl.views)); was.views = fl.views; }
      if (was.arrow !== fl.arrow) { if (flow.arrow) flow.arrow.classList.toggle('is-on', fl.arrow); was.arrow = fl.arrow; }
      if (was.typed !== typed) { flow.on.textContent = flow.question.slice(0, typed); flow.off.textContent = flow.question.slice(typed); was.typed = typed; }
      if (was.asked !== fl.asked) { card.classList.toggle('is-asked', fl.asked); was.asked = fl.asked; }
      if (was.answer !== fl.answer) { card.classList.toggle('is-answered', fl.answer); was.answer = fl.answer; }
    }
    /* the question of the tab Camera Frame names the target and the reference that exchange their roles */
    const asked = M.scenes.find(scene => scene.cls === 'Camera Frame') || M.scenes.find(scene => scene.f.target && scene.f.reference);
    const named = key => (asked ? M.objects.find(o => o.name === String(asked.f[key] || '').replace(/"/g, '')) : null);
    const target = named('target'), reference = named('reference');

    const glc = el('canvas', 'fxh-gl'), ov = el('canvas', 'fxh-ov'), layer = el('div', 'fxh-tags');
    const note = el('span', 'fxh-note'), tip = el('span', 'fxh-tip'), tipName = el('b'), tipLine = el('span'), dimX = el('span', 'fxh-tag fxh-dim'), dimZ = el('span', 'fxh-tag fxh-dim');
    const roleT = el('span', 'fxh-tag fxh-role fxh-role--t', 'target'), roleR = el('span', 'fxh-tag fxh-role fxh-role--r', 'reference');
    const ctx = ov.getContext('2d');
    glc.setAttribute('aria-hidden', 'true');
    ov.setAttribute('role', 'img');
    ov.setAttribute('aria-label', 'A SimSpace scene: a room as an inked 3D model that turns slowly, with ' + M.objects.map(o => o.name).join(', ') + ' and the cameras of the scene state.');
    layer.setAttribute('aria-hidden', 'true');
    tip.append(tipName, tipLine);
    /* the marks of the example question: at most three short tags */
    const markS = el('span', 'fxh-tag fxh-mark', 'I stand'), markF = el('span', 'fxh-tag fxh-mark', 'I face'), markT = el('span', 'fxh-tag fxh-mark fxh-mark--t');
    layer.append(note, dimX, dimZ, roleT, roleR);
    if (marks) layer.append(markS, markF, markT);
    layer.append(tip);
    box.replaceChildren(glc, ov, layer);
    const tags = [note, tip, dimX, dimZ, roleT, roleR].concat(marks ? [markS, markF, markT] : []);

    /* With the example question the things on a wall stay up when their wall goes down for the eye, as in "Ask the
       scene": the object that is asked about hangs on a wall and has to be seen from every side. */
    const room = FX.create(glc, M, {speed: 1, fold: !marks});
    const view = {az: 0.84, el: 0.5, dist: 11.2, target: [0, 0.55, 0]};
    let W = 0, H = 0, ratio = 1, focal = 1, visible = false, raf = 0, last = 0, entered = null, built = false, vel = 0, drag = null, pointer = null, hover = null;
    let mirror = [1, 0, 0], lastCheck = 0, sideX = 1, sideZ = 1, frames = 0, wake = 0, shown = 0, age = 0;
    let round = -1, inRoom = false, state = flowAt(-1);   // round: the time in the round of the example question, -1 before the first one
    const inFlow = new Set();
    const sway = marks && TURN !== 'full' ? (() => {
      const S = marks.stand.centre, F = marks.face.centre, T = marks.target.centre, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
      const d = [F[0] - S[0], F[2] - S[2]], v = [T[0] - F[0], T[2] - F[2]];
      const onLeft = (T[0] - S[0]) * -d[1] + (T[2] - S[2]) * d[0] < 0;   // the side of the target for the one who stands and faces
      const behind = Math.atan2(-d[1], -d[0]);                          // the eye behind the place where I stand, looking the way I face
      const shown = onLeft ? Math.atan2(-v[0], v[1]) : Math.atan2(v[0], -v[1]);   // the middle of the views that show the target on that side of the faced object
      const apart = wrap(shown - behind), mid = behind + apart / 2, half = Math.max(0.12, Math.PI / 2 - Math.abs(apart) / 2 - SWAY.pad);
      return {mid, half, wrap, t: 0, phase: Math.asin(clamp(wrap(view.az - mid) / half, -1, 1))};   // it begins near the view that the room is built in
    })() : null;
    const begin = () => { if (window.HeroClock) window.HeroClock.begin(); };
    /* The round stands at its end when nothing moves by itself: reduced motion, or one still painting. */
    const atRest = () => reduce.matches || !room;
    function rest() {
      if (!flow) return;
      if (host) host.classList.toggle('is-run', !atRest());
      state = flowAt(atRest() ? null : round);
      showFlow(state);
    }
    /* Where the level line from the object by which I stand to the object that I face enters the box of that
       object: the dashed arrow ends there, at the height of its start, as the tab Object Frame draws it. */
    const reach = marks ? (() => {
      const S = marks.stand, F = marks.face, a = [S.centre[0], S.y1, S.centre[2]], d = [F.centre[0] - S.centre[0], F.centre[2] - S.centre[2]];
      const hx = F.size[0] / 2, hz = F.size[2] / 2, rel = [S.centre[0] - F.centre[0], S.centre[2] - F.centre[2]];
      const p = [rel[0] * F.ex[0] + rel[1] * F.ex[2], rel[0] * F.ez[0] + rel[1] * F.ez[2]], q = [d[0] * F.ex[0] + d[1] * F.ex[2], d[0] * F.ez[0] + d[1] * F.ez[2]];
      let enter = 0;
      [[p[0], q[0], hx], [p[1], q[1], hz]].forEach(([from, by, half]) => { if (Math.abs(by) > 1e-6) enter = Math.max(enter, Math.min((-half - from) / by, (half - from) / by)); });
      const k = clamp(enter, 0, 1) || 1;
      return {a, b: [a[0] + d[0] * k, a[1], a[2] + d[1] * k]};
    })() : null;

    /* ---------- the tags ---------- */
    function measure() { tags.forEach(node => { node.w = node.offsetWidth; node.h = node.offsetHeight; }); }
    const hide = node => { if (node.on) { node.on = false; node.style.opacity = '0'; } };
    /* A tag at a place. It steps up or down until it covers none of the tags that are placed already. */
    function put(node, x, y, alpha, taken) {
      const w = node.w || 60, h = node.h || 20;
      x = clamp(x, w / 2 + 5, W - w / 2 - 5);
      y = clamp(y, h / 2 + 5, H - h / 2 - 5);
      const free = yy => !taken.some(o => Math.abs(o.x - x) < (o.w + w) / 2 + 4 && Math.abs(o.y - yy) < (o.h + h) / 2 + 4);
      if (!free(y)) {
        for (let step = 4; step <= 160; step += 4) {
          if (y + step <= H - h / 2 - 5 && free(y + step)) { y += step; break; }
          if (y - step >= h / 2 + 5 && free(y - step)) { y -= step; break; }
        }
      }
      taken.push({x, y, w, h});
      node.on = true;
      node.style.transform = `translate(${(x - w / 2).toFixed(1)}px,${(y - h / 2).toFixed(1)}px)`;
      node.style.opacity = alpha.toFixed(2);
      return [x, y];
    }
    const stroke = (points, colour, line, dash) => {
      ctx.beginPath();
      points.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
      ctx.setLineDash(dash || []);
      ctx.strokeStyle = colour;
      ctx.lineWidth = line;
      ctx.stroke();
      ctx.setLineDash([]);
    };
    function arrow(a, b, colour) {
      const dx = b[0] - a[0], dy = b[1] - a[1], size = Math.hypot(dx, dy) || 1, ux = dx / size, uy = dy / size;
      stroke([a, [b[0] - ux * 6, b[1] - uy * 6]], colour, 2);
      ctx.beginPath();
      ctx.moveTo(b[0], b[1]);
      ctx.lineTo(b[0] - ux * 10 - uy * 4.5, b[1] - uy * 10 + ux * 4.5);
      ctx.lineTo(b[0] - ux * 10 + uy * 4.5, b[1] - uy * 10 - ux * 4.5);
      ctx.closePath();
      ctx.fillStyle = colour;
      ctx.fill();
    }
    /* A dimension line between two places of the model, with the length that it has now. */
    function dimension(A, B, from, node, text, alpha, centre, taken) {
      const P = p => room.project(room.toWorld(p)), a = P(A), b = P(B), dx = b[0] - a[0], dy = b[1] - a[1], size = Math.hypot(dx, dy) || 1, ux = dx / size, uy = dy / size;
      ctx.globalAlpha = alpha;
      from.forEach((p, i) => stroke([P(p), i ? b : a], 'rgba(15,20,26,.45)', 1));
      stroke([a, b], PAL.ink, 1.6);
      for (const q of [a, b]) stroke([[q[0] - uy * 5 - ux * 3, q[1] + ux * 5 - uy * 3], [q[0] + uy * 5 + ux * 3, q[1] - ux * 5 + uy * 3]], PAL.accent, 2.2);
      ctx.globalAlpha = 1;
      const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, out = (mx - centre[0]) * -uy + (my - centre[1]) * ux >= 0 ? 1 : -1;
      if (node.textContent !== text) node.textContent = text;
      const reach = 9 + Math.abs(uy) * (node.w || 60) / 2 + Math.abs(ux) * (node.h || 20) / 2;
      put(node, mx - uy * out * reach, my + ux * out * reach, alpha, taken);
    }

    /* The example question in the room, at the state fl of its round, drawn with the projection P of this frame: a
       dashed arrow from the object by which I stand to the object that I face, a tag at each of the two, and a tag
       at the object that is asked about, which reads the reference answer once it is given. */
    function drawMarks(P, fl, taken) {
      const tagAt = (node, ref, alpha) => {   // a tag above its object, with a hairline down to it
        if (alpha <= 0.01) { hide(node); return; }
        const top = P(ref.top), at = put(node, top[0], top[1] - 15 - (node.h || 20) / 2, alpha, taken);
        ctx.globalAlpha = alpha;
        stroke([[at[0], at[1] + (node.h || 20) / 2], [top[0], top[1]]], PAL.ink, 1.2);
        ctx.globalAlpha = 1;
      };
      const start = P(reach.a), end = P(reach.b), wide = Math.hypot(end[0] - start[0], end[1] - start[1]) || 1, back = [(start[0] - end[0]) / wide, (start[1] - end[1]) / wide];
      const said = fl.answer && fl.turn >= 0.5, text = said ? flow.gt : marks.target.name + ' ?';
      if (markT.textContent !== text) { markT.textContent = text; markT.classList.toggle('is-answer', said); markT.w = markT.offsetWidth; markT.h = markT.offsetHeight; }
      tagAt(markT, marks.target, fl.target * (fl.answer ? 0.25 + 0.75 * Math.abs(2 * fl.turn - 1) : 1));   // the tag dips while its text turns into the answer
      tagAt(markF, marks.face, fl.face);
      if (fl.path > 0.01 && fl.out > 0.01) {
        const a = start, b = [a[0] + (end[0] - a[0]) * fl.path, a[1] + (end[1] - a[1]) * fl.path];
        const dx = b[0] - a[0], dy = b[1] - a[1], size = Math.hypot(dx, dy) || 1, ux = dx / size, uy = dy / size;
        ctx.globalAlpha = fl.out;
        stroke([a, b], PAL.card, 4.5);
        stroke([a, [b[0] - ux * 7, b[1] - uy * 7]], PAL.ink, 2, [6, 5]);
        if (size > 14) {
          ctx.beginPath();
          ctx.moveTo(b[0], b[1]);
          ctx.lineTo(b[0] - ux * 11 - uy * 5, b[1] - uy * 11 + ux * 5);
          ctx.lineTo(b[0] - ux * 11 + uy * 5, b[1] - uy * 11 - ux * 5);
          ctx.closePath();
          ctx.fillStyle = PAL.accent;
          ctx.fill();
        }
        ctx.beginPath();
        ctx.arc(a[0], a[1], 4.5, 0, Math.PI * 2);
        ctx.fillStyle = PAL.card;
        ctx.fill();
        ctx.strokeStyle = PAL.accent;
        ctx.lineWidth = 2.2;
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      /* the tag of the standpoint lies behind the start of the arrow, so it never covers the arrow */
      if (fl.stand > 0.01) put(markS, start[0] + back[0] * (12 + Math.abs(back[0]) * (markS.w || 60) / 2 + Math.abs(back[1]) * (markS.h || 20) / 2), start[1] + back[1] * (12 + Math.abs(back[0]) * (markS.w || 60) / 2 + Math.abs(back[1]) * (markS.h || 20) / 2), fl.stand, taken);
      else hide(markS);
    }

    function overlay(st, scale) {
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.lineCap = 'round';
      const P = p => room.project(room.toWorld(p)), taken = [];
      if (marks) drawMarks(P, state, taken);
      // the line of the scene state of the thing under the pointer
      if (hover) {
        if (tip.ref !== hover) { tip.ref = hover; tipName.textContent = hover.line[0]; tipLine.textContent = hover.line[1]; tip.w = tip.offsetWidth; tip.h = tip.offsetHeight; }
        const a = P(hover.corners ? hover.top : hover.pos);
        let y = a[1] - 14 - tip.h / 2;
        if (y < tip.h / 2 + 5) y = P(hover.corners ? [hover.centre[0], hover.y0, hover.centre[2]] : hover.foot)[1] + 16 + tip.h / 2;
        put(tip, a[0], y, 1, taken);
      } else hide(tip);
      // what the state on show does to the scene
      const text = st.check === 1 ? 'scale \u00d7 ' + scale.toFixed(2) : st.check === 2 ? 'left \u21c4 right' : st.check === 3 ? 'target \u21c4 reference' : '';
      if (text && st.show > 0.01) {
        if (note.textContent !== text) { const same = note.textContent.length === text.length; note.textContent = text; if (!same) { note.w = note.offsetWidth; note.h = note.offsetHeight; } }
        put(note, 10 + note.w / 2, 10 + note.h / 2, st.show, taken);
      } else hide(note);
      if (st.check === 1 && st.show > 0.01) {
        const e = room.eyeModel(), gap = 0.5, centre = P([0, 0, 0]);
        sideX = e[2] > 0.5 ? 1 : e[2] < -0.5 ? -1 : sideX;
        sideZ = e[0] > 0.5 ? 1 : e[0] < -0.5 ? -1 : sideZ;
        const zx = sideX * (R.z + gap), xz = sideZ * (R.x + gap);
        dimension([-R.x, 0, zx], [R.x, 0, zx], [[-R.x, 0, sideX * R.z], [R.x, 0, sideX * R.z]], dimX, (2 * R.x * scale).toFixed(2) + ' m', st.show, centre, taken);
        dimension([xz, 0, -R.z], [xz, 0, R.z], [[sideZ * R.x, 0, -R.z], [sideZ * R.x, 0, R.z]], dimZ, (2 * R.z * scale).toFixed(2) + ' m', st.show, centre, taken);
      } else { hide(dimX); hide(dimZ); }
      if (st.check === 2 && st.show > 0.01) {
        /* the mirror plane stands upright through the middle of the room; its trace on the floor does not move */
        const n = mirror, d = [-n[2], 0, n[0]], reach = Math.min((R.x + 0.16) / Math.max(1e-6, Math.abs(d[0])), (R.z + 0.16) / Math.max(1e-6, Math.abs(d[2])));
        const ends = [-1, 1].map(s => room.project([d[0] * reach * s, 0.01, d[2] * reach * s]));
        const front = ends[0][1] > ends[1][1] ? -1 : 1, E = [d[0] * (reach + 0.42) * front, 0.01, d[2] * (reach + 0.42) * front];
        ctx.globalAlpha = st.show;
        stroke(ends, PAL.accent, 2, [7, 6]);
        for (const s of [-1, 1]) arrow(room.project([E[0] + n[0] * 0.12 * s, E[1], E[2] + n[2] * 0.12 * s]), room.project([E[0] + n[0] * 0.62 * s, E[1], E[2] + n[2] * 0.62 * s]), PAL.accent);
        ctx.globalAlpha = 1;
      }
      if (st.check === 3 && st.show > 0.01 && target && reference) {
        /* the two role tags change places */
        const A = P(target.top), B = P(reference.top), w = st.swap, arc = Math.sin(Math.PI * w) * 26, busy = clamp(Math.sin(Math.PI * w) * 5, 0, 1);
        const at = (from, to, lift) => [from[0] + (to[0] - from[0]) * w, from[1] + (to[1] - from[1]) * w - 22 + lift];
        const t = at(A, B, -arc), r = at(B, A, arc);
        const pt = put(roleT, t[0], t[1], st.show, taken), pr = put(roleR, r[0], r[1], st.show, taken);
        ctx.globalAlpha = st.show * (1 - busy);
        stroke([pt, w < 0.5 ? A : B], PAL.ink, 1.2);
        stroke([pr, w < 0.5 ? B : A], PAL.ink, 1.2);
        ctx.globalAlpha = 1;
      } else { hide(roleT); hide(roleR); }
    }

    /* ---------- a frame ---------- */
    function draw(now, dt, seconds) {
      const st = stateAt(now);
      let scale = 1, k = 1;
      if (st.check === 1) scale = 1 - SHRINK * st.a;
      if (st.check === 2) {
        if (lastCheck !== 2) mirror = [Math.sin(view.az), 0, -Math.cos(view.az)];   // left and right as the viewer sees them now
        k = 1 - 2 * st.a;
      }
      lastCheck = shown = st.check;
      room.setTransform(scale, k, mirror, [0, 0, 0]);
      room.enter(seconds);
      room.setView(view, focal);
      room.walls(frames && !(reduce.matches && !drag && Math.abs(vel) <= 0.004) ? dt : 0);   // the first frame and a still frame show each wall where it belongs
      hover = pointer && !(drag && drag.moved > 6) ? room.pick(pointer.x, pointer.y) : null;
      const lit = st.check === 3 ? st.show : 0;
      if (flow) {   // the round of the example question at this frame: its parts on the page, and what it names in the room
        state = flowAt(atRest() ? null : round);
        showFlow(state);
      }
      const glow = marks ? state.lit : 0;   // what the question names is lit in orange ink, the rest stands back a little
      things.forEach(ref => {
        const named = namedInQuestion.includes(ref);
        room.look(ref, {hover: ref === hover ? 1 : 0, lit: Math.max(ref === target || ref === reference ? lit : 0, named ? 0.78 * glow : 0), calm: named ? 0 : 0.5 * glow});
      });
      room.render();
      overlay(st, scale);
      frames++;
    }
    const moving = () => visible && !document.hidden && (!reduce.matches || !!drag || Math.abs(vel) > 0.004 || performance.now() < wake);
    function request() { if (room && !raf && W) raf = requestAnimationFrame(frame); }
    function frame(now) {
      raf = 0;
      const dt = last ? Math.min(100, now - last) : 16, still = reduce.matches;
      last = now;
      if (!drag) {
        if (sway && !still) {   // the room follows a view that swings between the two ends; after a drag it comes back to it
          sway.t += dt;
          const off = sway.wrap(sway.mid + sway.half * Math.sin(sway.phase + 2 * Math.PI * sway.t / SWAY.period) - view.az);
          vel += (clamp(off * SWAY.gain, -0.5, 0.5) - vel) * (1 - Math.exp(-dt / SWAY.settle));
        } else vel += ((still ? 0 : CRUISE) - vel) * (1 - Math.exp(-dt / 650));
        view.az += vel * dt / 1000;
        if (!still) view.el += (0.5 - view.el) * (1 - Math.exp(-dt / 2200));
      }
      let seconds = Infinity;
      if (!still && !built) {   // the entrance is counted in drawn time, so a halt of the page never skips it
        if (entered !== null) age += dt;
        seconds = age / 1000;
        if (seconds >= room.enterTime) { built = true; seconds = Infinity; begin(); }
      } else if (!still && flow) round = round < 0 ? 0 : (round + dt) % FLOW.total;   // the rounds are counted in drawn time, from the end of the entrance
      draw(now, dt, seconds);
      if (moving()) request();
      else last = 0;
    }

    /* ---------- the pointer ---------- */
    const local = event => { const b = ov.getBoundingClientRect(); return {x: event.clientX - b.left, y: event.clientY - b.top}; };
    ov.addEventListener('pointerdown', event => {
      if (!room || (event.pointerType === 'mouse' && event.button !== 0)) return;
      drag = {id: event.pointerId, x: event.clientX, y: event.clientY, t: event.timeStamp, moved: 0, touch: event.pointerType === 'touch'};
      pointer = local(event);
      try { ov.setPointerCapture(event.pointerId); } catch (error) { /* the pointer is gone already */ }
      box.classList.add('is-drag');
      request();
    });
    ov.addEventListener('pointermove', event => {
      if (drag && event.pointerId === drag.id) {
        const dx = event.clientX - drag.x, dy = event.clientY - drag.y, ms = Math.max(4, event.timeStamp - drag.t);
        view.az += dx * 0.009;
        if (!drag.touch) view.el = clamp(view.el + dy * 0.005, 0.16, 1.02);   // a touch turns the scene; up and down it scrolls the page
        vel = clamp(vel * 0.6 + dx * 0.009 / ms * 1000 * 0.4, -3.2, 3.2);   // a flick lets the scene coast, never spin
        Object.assign(drag, {x: event.clientX, y: event.clientY, t: event.timeStamp, moved: drag.moved + Math.abs(dx) + Math.abs(dy)});
      }
      if (event.pointerType !== 'touch' || drag) pointer = local(event);
      request();
    });
    const release = event => {
      if (!drag || event.pointerId !== drag.id) return;
      if (event.timeStamp - drag.t > 120) vel = 0;   // the hand stood still before it let go
      if (drag.touch && (drag.moved > 6 || event.type === 'pointercancel')) pointer = null;
      drag = null;
      box.classList.remove('is-drag');
      wake = performance.now() + 900;
      request();
    };
    ov.addEventListener('pointerup', release);
    ov.addEventListener('pointercancel', release);
    ov.addEventListener('pointerleave', event => { if (event.pointerType !== 'touch' && !drag) { pointer = null; wake = performance.now() + 300; request(); } });

    /* ---------- the size, coming into view ---------- */
    function still2d() {   // without WebGL: one painting of the room
      const ca = Math.cos(view.az), sa = Math.sin(view.az), ce = Math.cos(view.el), se = Math.sin(view.el);
      const right = [sa, 0, -ca], up = [-ca * se, ce, -sa * se], forward = [-ce * ca, -se, -ce * sa], eye = [0, 1, 2].map(i => view.target[i] - forward[i] * view.dist);
      const project = p => {
        const d = [p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]], along = v => d[0] * v[0] + d[1] * v[1] + d[2] * v[2], depth = Math.max(0.5, along(forward));
        return [W / 2 + along(right) * focal / depth, H / 2 - along(up) * focal / depth, depth];
      };
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.clearRect(0, 0, W, H);
      FX.paint2d(ctx, M, project, eye);
      if (marks) { ctx.lineCap = 'round'; drawMarks(project, flowAt(null), []); }   // the painting carries the end of a round
    }
    function resize() {
      const b = box.getBoundingClientRect();
      if (!b.width || !b.height) return;
      /* The hero scales the box that holds the figure as a whole. The canvases are sized in the pixels of the screen,
         and the layer of the tags is scaled back, so a tag keeps its size and lies where the drawing puts it. */
      const laid = parseFloat(getComputedStyle(box).width) || b.width, zoom = b.width / laid;
      if (Math.abs(b.width - W) < 0.01 && Math.abs(b.height - H) < 0.01 && ratio === Math.min(2, window.devicePixelRatio || 1)) return;
      W = b.width;
      H = b.height;
      ratio = Math.min(2, window.devicePixelRatio || 1);
      focal = Math.min(W * 1.34, H * 1.62);   // the turning model with its standing walls stays inside a box of 6 : 5, about 3 % of the width from each side
      ov.width = Math.round(W * ratio);
      ov.height = Math.round(H * ratio);
      layer.style.width = W.toFixed(2) + 'px';
      layer.style.height = H.toFixed(2) + 'px';
      layer.style.transform = Math.abs(zoom - 1) < 0.002 ? '' : `scale(${(1 / zoom).toFixed(5)})`;
      measure();
      if (!room) { still2d(); return; }
      room.setSize(W, H, ratio);
      wake = performance.now() + 200;
      if (visible) { last = 0; draw(performance.now(), 0, built || reduce.matches ? Infinity : age / 1000); }
      request();
    }
    box.classList.toggle('is-still', !room);
    rest();
    if ('ResizeObserver' in window) new ResizeObserver(resize).observe(box);
    window.addEventListener('resize', resize);   // the scale of the hero changes with the window, the laid-out size of the box does not
    resize();
    const seen = (now, enough) => {
      inRoom = now;
      visible = inRoom || inFlow.size > 0;   // the round goes on while the views or the question are in view, and the room is drawn with it
      if (now && enough && entered === null) {
        entered = performance.now();
        if (reduce.matches) built = true;
        if (!room || reduce.matches) begin();   // one still painting: the block takes its turns alone
      }
      /* The states take turns from the moment the scene stands (frame). A scene that leaves the view before it
         stands lets them begin all the same, so the block never waits for a scene that is not looked at. */
      if (!now && entered !== null && !built) begin();
      if (now) { last = 0; wake = performance.now() + 300; request(); }
    };
    /* Drawn while any strip of it is in view: a scene that shows must show the state that the block shows. The
       entrance waits until more of the box is in view. */
    if ('IntersectionObserver' in window) new IntersectionObserver(entries => { const entry = entries[entries.length - 1]; seen(entry.isIntersecting && entry.intersectionRatio >= 0.02, entry.intersectionRatio >= 0.15); }, {threshold: [0.02, 0.15]}).observe(box);
    else seen(true, true);
    if (flow && 'IntersectionObserver' in window) {
      const near = new IntersectionObserver(entries => {
        entries.forEach(entry => { if (entry.isIntersecting) inFlow.add(entry.target); else inFlow.delete(entry.target); });
        visible = inRoom || inFlow.size > 0;
        if (visible) { last = 0; request(); }
      });
      flow.parts.forEach(part => near.observe(part));
    }
    document.addEventListener('visibilitychange', () => { if (!document.hidden) { last = 0; request(); } });
    reduce.addEventListener('change', () => { built = true; rest(); wake = performance.now() + 300; request(); });
    if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', () => { tip.ref = null; note.textContent = ''; markT.textContent = ''; measure(); if (!room && W) still2d(); request(); });
    figures.push({
      request: () => { wake = performance.now() + 400; request(); }, frames: () => frames, webgl: !!room, shown: () => shown, size: () => [Math.round(W), Math.round(H)], turn: az => { view.az = az; vel = 0; wake = performance.now() + 400; request(); }, point: (x, y) => { pointer = x === null ? null : {x, y}; wake = performance.now() + 400; request(); }, hover: () => (hover ? hover.name : ''), az: () => view.az.toFixed(3) + '/' + view.el.toFixed(3), canvas: ov,
      /* the example question: the round set to a time (the entrance ends), and what is on show */
      seek: ms => { if (!flow || atRest()) return false; built = true; round = clamp(ms, 0, FLOW.total - 1); last = 0; wake = performance.now() + 400; request(); return true; },
      flow: () => (flow ? {ms: state.t === null ? 'end' : Math.round(state.t), views: flow.views.filter(node => !host.classList.contains('is-run') || node.classList.contains('is-on')).length, arrow: state.arrow, typed: flow.on.textContent.length + '/' + flow.question.length, question: flow.question, answer: state.answer ? flow.gt : '', from: card.dataset.from || 'page text', marks: [markS, markF, markT].filter(node => node.on).map(node => node.textContent)} : null),
    });
  }

  const start = () => {
    document.querySelectorAll('[data-ink-hero]').forEach(mount);
    if (window.HeroClock && !window.HeroClock.heard) { window.HeroClock.heard = true; window.HeroClock.listen(() => figures.forEach(figure => figure.request())); }   // a chip of the block was chosen
  };
  window.HeroInk = {mount: box => { mount(box); start(); }};
  start();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);

  /* For a check of the page: the scene turned to a direction, the pointer at a place, a drag, what is on show, and
     the boxes of the parts of the hero with every pair of them that intersects. */
  window.heroInk = {
    turn: az => { figures.forEach(figure => figure.turn(az)); return 'az ' + az; },
    point: (x, y) => { figures.forEach(figure => figure.point(x, y)); return 'pointer ' + x + ',' + y; },
    hover: () => figures.map(figure => figure.hover()).join('|'),
    az: () => figures.map(figure => figure.az()).join(' | '),
    /* the round of the example question set to a time in milliseconds (FLOW), and what it has on show */
    seek: ms => 'round at ' + ms + ' ms: ' + figures.map(figure => figure.seek(ms)).join('|'),
    flow: () => JSON.stringify(figures.map(figure => figure.flow())),
    /* a drag of the first figure by pointer events: from (x, y) of its canvas by (dx, dy) */
    drag: (x, y, dx, dy) => {
      const canvas = figures[0].canvas, box = canvas.getBoundingClientRect(), before = figures[0].az();
      const fire = (type, px, py) => canvas.dispatchEvent(new PointerEvent(type, {pointerId: 7, pointerType: 'mouse', button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: box.left + px, clientY: box.top + py, bubbles: true}));
      fire('pointerdown', x, y);
      for (let k = 1; k <= 4; k++) fire('pointermove', x + dx * k / 4, y + dy * k / 4);
      fire('pointerup', x + dx, y + dy);
      return 'az/el ' + before + ' -> ' + figures[0].az();
    },
    state: () => {
      const hero = document.querySelector('.hero');
      return JSON.stringify({
        webgl: FX.gl() && figures.length > 0 && figures.every(figure => figure.webgl), figures: figures.length, frames: figures.reduce((sum, figure) => sum + figure.frames(), 0),
        scene: figures.map(figure => CHECKS[figure.shown()]).join('|'), block: hero ? CHECKS[Number(hero.dataset.check)] : '', size: figures.map(figure => figure.size().join('x')).join('|'),
        source: source.source, errors: FX.errors,
      });
    },
    boxes: () => {
      const all = (selector, scope) => [...(scope || document).querySelectorAll(selector)];
      const union = rects => (rects.length ? [Math.min(...rects.map(r => r.left)), Math.min(...rects.map(r => r.top)), Math.max(...rects.map(r => r.right)), Math.max(...rects.map(r => r.bottom))].map(Math.round) : null);
      const rectsOf = (selector, inner) => all(selector).flatMap(node => [node].concat(inner ? all(inner, node) : []).map(part => part.getBoundingClientRect())).filter(r => r.width > 0 && r.height > 0);
      const inked = selector => all(selector).flatMap(node => {   // the lines of the text itself, not the box of its block
        const walk = document.createTreeWalker(node, NodeFilter.SHOW_TEXT), found = [];
        for (let text = walk.nextNode(); text; text = walk.nextNode()) {
          if (!text.nodeValue.trim()) continue;
          const range = document.createRange();
          range.selectNodeContents(text);
          found.push(...range.getClientRects());
        }
        return found.filter(r => r.width > 0 && r.height > 0);
      });
      const y = Math.round(window.scrollY), boxes = {
        title_name: union(inked('.hero .title-name').concat(rectsOf('.hero .title-logo'))), title_sub: union(inked('.hero .title-sub')), lead: union(rectsOf('.hero .hero-lead')),
        authors: union(rectsOf('.hero .authors, .hero .affiliations, .hero .author-note')), buttons: union(rectsOf('.hero .pills')), note: union(rectsOf('.hero .hero-note')),
        views: union(rectsOf('.hero .sim-label, .hero .sim-views', '.sim-view')), arrow: union(rectsOf('.hero .sim-arrow', 'i, b')), question: union(rectsOf('.hero .sim-ask')),
        block: union(rectsOf('.hero .scene-minis, .hero .show--scene > .scene-checks')), case: union(rectsOf('.hero .duo-case', '.stage, .stage-back, .stage-rail')),
        scene: union(rectsOf('.hero .ink-room')), link: union(rectsOf('.hero .scene--ink figcaption')), ask_window: union(rectsOf('.hero .ask-win')),
      };
      const tenth = v => Math.round(v * 10) / 10;
      const one = selector => { const node = document.querySelector(selector), r = node ? node.getBoundingClientRect() : null; return r && r.width ? [tenth(r.width), tenth(r.height)] : null; };
      /* a tilted part: its laid-out size times the scale of the box of the hero */
      const laid = selector => { const node = document.querySelector(selector), host = node ? node.closest('.show') : null, k = host ? host.getBoundingClientRect().width / (host.offsetWidth || 1) : 1; return node ? [tenth(node.clientWidth * k), tenth(node.clientHeight * k)] : null; };
      const type = selector => { const node = document.querySelector(selector); return node ? tenth(parseFloat(getComputedStyle(node).fontSize) * (node.getBoundingClientRect().width / (node.offsetWidth || 1))) : null; };
      const keys = Object.keys(boxes).filter(key => boxes[key]), hits = [];
      keys.forEach((a, i) => keys.slice(i + 1).forEach(b => {
        const p = boxes[a], q = boxes[b];
        if (a.startsWith('title_') && b.startsWith('title_')) return;   // the two lines of one title: their line boxes touch
        if (p[0] < q[2] && q[0] < p[2] && p[1] < q[3] && q[1] < p[3]) hits.push(a + '+' + b);
      }));
      /* sizes on the screen: one photograph (its picture, inside the border), the type of the question, the mark of the title, the type of the name */
      const sizes = {photo: laid('.hero .sim-view img'), question_px: type('.hero .sim-q'), title_logo: one('.hero .title-logo'), title_px: type('.hero .title-name'), nav_logo: one('.nav-logo')};
      return JSON.stringify({window: [window.innerWidth, window.innerHeight], scroll_y: y, boxes, hits, sizes, overflow_x: document.documentElement.scrollWidth - window.innerWidth});
    },
  };
})();
