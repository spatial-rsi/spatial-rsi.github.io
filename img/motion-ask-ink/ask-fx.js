'use strict';
/* Ask the scene. One SimSpace room answers the questions of its case box, and each number that the console prints is
   drawn in the room where it is measured. Mounts on <div data-motion-ask></div>.

   Content: the first case box of the appendix (CASE_FLOWS.tidy_F1_simspace), line by line as it is printed. When the
   page has loaded that data, the lines are read from it. The copy below serves a page without it. The box prints the
   start of each question; the full text of the six questions is the text of the SimSpace figure of the paper
   (simspace-scene-construction.png).

   Honest drawing: nothing is drawn that the printed scene state does not determine. Each quantity is first computed
   again from the state. It is drawn when the result agrees with the printed number within the rounding of the state,
   and stays a number in the console otherwise.

   Design option B: the room is the ink diorama of fx-room.js, drawn in WebGL, and the view moves with the question.
   A transparent 2D canvas above the room draws the measured parts with the same camera in every frame, so each part
   stays at its place in the room while the view moves. The box, the questions, read(), planFor() and the tolerances
   are those of ask.js, unchanged. Without WebGL the room is the line drawing of ask.js. y is up, the unit is the
   metre. */
(() => {
  const FLOW = 'tidy_F1_simspace';
  const BOX = [
    ['Scene State', 'room  extent_m [5.07, 4.48]  wall_height_m 2.49'],
    ['', 'bed              center_m [-1.33, 0.26, -0.09] size_m [1.3, 0.52, 1.91] yaw_deg 90.0'],
    ['', 'chest of drawers center_m [-2.27, 0.3, 1.02] size_m [0.75, 0.59, 0.29] yaw_deg 90.0'],
    ['', 'nightstand       center_m [-2.06, 0.2, -1.03] size_m [0.39, 0.4, 0.4] yaw_deg 90.0'],
    ['', 'wardrobe         center_m [-0.53, 1.0, -2.0] size_m [1.91, 2.0, 0.45] yaw_deg 0.0'],
    ['', 'window           center_m [-2.49, 1.08, -0.12] size_m [0.67, 1.1, 0.1] yaw_deg 90.0'],
    ['', 'painting_0       center_m [-2.52, 1.64, 0.68] size_m [0.59, 0.47, 0.03] yaw_deg 90.0'],
    ['', 'painting_1       center_m [-2.21, 1.53, -2.23] size_m [0.45, 0.48, 0.03] yaw_deg 0.0'],
    ['', 'cameras  5 views  W_px 320  H_px 240  fx 277.244  fy 276.936  hfov_deg 59.98'],
    ['', 'views[0]  position_m [2.207, 1.211, 1.72]  forward [-0.926, -0.121, -0.358]'],
    ['', 'views[1]  position_m [0.876, 1.022, 1.68]  forward [-0.583, -0.112, -0.804]'],
    ['', '…'],
    ['', 'views[3]  position_m [2.119, 1.238, -1.175]  forward [-0.939, -0.295, -0.178]'],
    ['', '…'],
    ['step', 'Motion & Time · From the first image to the second, in …'],
    ['Task', 'kind "camera_motion"'],
    ['Quantities', 'disp_fwd 1.2698  disp_right -0.4441  disp_up -0.1882  dist 1.3453  yaw_deg -32.9252'],
    ['GT', 'Forward'],
    ['step', 'Size & Area · What is the length of the longest dimension …'],
    ['Task', 'kind "size"  target "bed"  unit "cm"'],
    ['Quantities', 'size_x 1.3  size_y 0.52  size_z 1.91  longest 1.91  height 0.52  footprint 2.483 '],
    ['', '    volume 1.2912'],
    ['GT', '191 cm'],
    ['step', 'Count · How many painting(s) are in this room?'],
    ['Task', 'kind "count"  target "painting"  count_scope "all"'],
    ['Quantities', 'count 2.0  count_scene 2.0  min_visible_px 584.0  count_room 2.0'],
    ['GT', '2'],
    ['step', 'Camera Frame · From the camera\'s perspective, is the nightstand to …'],
    ['Task', 'kind "rel_direction"  target "nightstand"  reference "wardrobe"  frame "camera" '],
    ['', '    partition "quadrant"'],
    ['Quantities', 'dot_fwd 1.4992  dot_right -1.2647  dot_up -0.8  dist_3d 1.9804'],
    ['GT', 'Left-Front'],
    ['step', 'Object Frame · If I am standing by the bed and …'],
    ['Task', 'kind "rel_direction"  target "window"  reference "wardrobe"  extra ["bed",'],
    ['', '    "wardrobe"]  frame "object"  partition "halfplane"'],
    ['Quantities', 'dot_fwd -2.4912  dot_right -1.0815  dot_up 0.08  dist_3d 2.7171'],
    ['GT', 'Left'],
    ['step', 'Distance · Measuring from the closest point of each object, …'],
    ['Task', 'kind "abs_distance"  target "bed"  reference "wardrobe"  anchor "nearest_point"  unit'],
    ['', '    "m"'],
    ['Quantities', 'dist_3d 1.035  dist_centroid 2.199  dist_nearest 1.035  dist_xz 2.0708'],
    ['GT', '1.03 m'],
  ];
  /* The six questions in full, as the SimSpace figure of the paper prints them. A question is used only when it
     begins with the words that the box prints. */
  const QUESTIONS = [
    'From the first image to the second, in which direction did the camera move? A. forward B. backward C. left D. right',
    'What is the length of the longest dimension (length, width, or height) of the bed, measured in centimeters?',
    'How many painting(s) are in this room?',
    'From the camera\'s perspective, is the nightstand to the wardrobe\'s left-front, left-back, right-front, or right-back?',
    'If I am standing by the bed and facing the wardrobe, is the window to the left or the right of the wardrobe?',
    'Measuring from the closest point of each object, what is the distance between the bed and the wardrobe (in meters)?',
  ];

  /* How far a value computed from the printed state may lie from the printed number. The positions and forward
     vectors of the views are printed to three decimals, the centres and sizes of the objects to two. */
  const TOL_VIEW = 0.0022, TOL_OBJECT = 0.015, TOL_DEGREE = 0.09;

  /* ---------- vectors ---------- */
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const len = a => Math.hypot(a[0], a[1], a[2]);
  const unit = a => mul(a, 1 / (len(a) || 1));
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
  const along = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  const UP = [0, 1, 0];
  const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
  const ease = k => { const x = clamp(k, 0, 1); return x * x * (3 - 2 * x); };

  /* ---------- reading the box ---------- */
  const strip = html => String(html).replace(/<[^>]*>/g, '').replace(/&quot;/g, '"').replace(/&#39;/g, '\'').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  function linesOf(flow) {
    const out = [];
    for (const card of (flow && flow.cards) || []) {
      for (const block of card.blocks || []) {
        if (block.k === 'step') out.push(['step', strip(block.t)]);
        else if (block.k === 'code') out.push([block.label || '', strip(block.h)]);
      }
    }
    return out;
  }
  const numbers = text => text.split(',').map(part => Number(part.trim()));
  const unquote = text => (text || '').replace(/^"|"$/g, '');
  const names = text => ((text || '').match(/"[^"]*"/g) || []).map(unquote);
  /* half a unit of the last printed decimal */
  const half = text => { const cut = text.indexOf('.'); return 0.5 * Math.pow(10, cut < 0 ? 0 : cut + 1 - text.length) + 1e-9; };
  function fields(text) {
    const pattern = /([A-Za-z_][A-Za-z_0-9]*)\s+(\[[^\]]*\]|"[^"]*"|-?\d+(?:\.\d+)?)/g, out = [];
    for (let m = pattern.exec(text); m; m = pattern.exec(text)) out.push({key: m[1], value: m[2]});
    return out;
  }
  function fullQuestion(stem) {
    const head = stem.replace(/\s*…\s*$/, '');
    if (head === stem) return stem;
    return QUESTIONS.find(question => question.startsWith(head)) || stem;
  }

  function shapeBox(o) {
    const turn = o.yaw * Math.PI / 180, c = Math.cos(turn), s = Math.sin(turn);
    const [hx, hy, hz] = o.size.map(v => v / 2);
    o.ex = [c, 0, -s];   // the directions of size_x and size_z in the room: a yaw of 90 swaps the two extents
    o.ez = [s, 0, c];
    o.at = (a, b, y) => [o.centre[0] + a * o.ex[0] + b * o.ez[0], y, o.centre[2] + a * o.ex[2] + b * o.ez[2]];
    o.y0 = o.centre[1] - hy;
    o.y1 = o.centre[1] + hy;
    o.corners = [];
    for (const y of [o.y0, o.y1]) for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) o.corners.push(o.at(a * hx, b * hz, y));
    o.min = [0, 1, 2].map(i => Math.min(...o.corners.map(p => p[i])));
    o.max = [0, 1, 2].map(i => Math.max(...o.corners.map(p => p[i])));
    o.top = [o.centre[0], o.y1, o.centre[2]];
  }
  /* A view as a small frustum. The state prints a position and a forward vector, so the frustum is drawn level. */
  function shapeView(v, cameras) {
    v.f = unit(v.forward);
    v.r = unit(cross(v.f, UP));
    v.u = cross(v.r, v.f);
    const depth = 0.42, wide = Math.tan((cameras ? cameras.hfov : 60) * Math.PI / 360) * depth, tall = wide * (cameras ? cameras.h / cameras.w : 0.75);
    const centre = add(v.pos, mul(v.f, depth));
    v.base = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => add(add(centre, mul(v.r, wide * a)), mul(v.u, tall * b)));
    v.foot = [v.pos[0], 0, v.pos[2]];
  }

  function read(lines) {
    const M = {room: null, objects: [], cameras: null, views: [], scenes: []};
    let scene = null, part = '';
    for (const [label, raw] of lines) {
      const text = raw.trim();
      let m;
      if (label === 'step') {
        const cut = text.indexOf(' · ');
        scene = {cls: cut < 0 ? text : text.slice(0, cut), stem: cut < 0 ? '' : text.slice(cut + 3), taskText: '', qtyText: '', gt: ''};
        M.scenes.push(scene);
        part = '';
      } else if (scene) {
        if (label) part = label;
        if (part === 'Task') scene.taskText += ' ' + text;
        else if (part === 'Quantities') scene.qtyText += ' ' + text;
        else if (part === 'GT') scene.gt = text;
      } else if ((m = /^room\s+extent_m \[([^\]]*)\]\s+wall_height_m (\S+)$/.exec(text))) {
        const extent = numbers(m[1]);
        M.room = {x: extent[0] / 2, z: extent[1] / 2, h: Number(m[2]), line: ['room', `extent_m [${m[1]}]  wall_height_m ${m[2]}`]};
      } else if ((m = /^cameras\s+\S+ views\s+W_px (\S+)\s+H_px (\S+)\s+fx \S+\s+fy \S+\s+hfov_deg (\S+)$/.exec(text))) {
        M.cameras = {w: Number(m[1]), h: Number(m[2]), hfov: Number(m[3])};
      } else if ((m = /^views\[(\d+)\]\s+position_m \[([^\]]*)\]\s+forward \[([^\]]*)\]$/.exec(text))) {
        M.views.push({index: Number(m[1]), name: `views[${m[1]}]`, pos: numbers(m[2]), forward: numbers(m[3]), line: [`views[${m[1]}]`, `position_m [${m[2]}]  forward [${m[3]}]`]});
      } else if ((m = /^(.+?)\s+center_m \[([^\]]*)\] size_m \[([^\]]*)\] yaw_deg (\S+)$/.exec(text))) {
        M.objects.push({name: m[1], centre: numbers(m[2]), size: numbers(m[3]), yaw: Number(m[4]), line: [m[1], `center_m [${m[2]}]  size_m [${m[3]}]  yaw_deg ${m[4]}`]});
      }
    }
    if (!M.room || !M.objects.length || !M.scenes.length) return null;
    M.objects.forEach(shapeBox);
    M.views.forEach(view => shapeView(view, M.cameras));
    M.scenes.forEach(item => {
      item.task = fields(item.taskText);
      item.qty = fields(item.qtyText).map(q => ({key: q.key, value: q.value, num: Number(q.value)}));
      item.f = {};
      item.task.forEach(field => { item.f[field.key] = field.value; });
      item.kind = unquote(item.f.kind);
      item.question = fullQuestion(item.stem);
      item.plan = planFor(item, M);
    });
    return M;
  }

  /* ---------- what a question draws ---------- */
  const seg = (a, b, more) => Object.assign({type: 'seg', a, b}, more);
  /* The direction of a viewpoint that stands behind a frame of reference, a little to its side, so that forward runs
     into the picture and right runs to the right. It stays on the side from which the same two walls close the room. */
  const behind = forward => clamp(Math.atan2(-forward[2], -forward[0]) + 0.36, 0.32, 1.3);

  /* The plan of a scene: the things that its task names (objects and views), the parts of the drawing, and for each
     quantity the value computed again from the state, whether it agrees with the printed number, and the parts that
     show it. */
  function planFor(scene, M) {
    const plan = {az: 0.84, el: 0.5, near: 7, things: [], els: {}, guides: [], q: {}};
    const f = scene.f;
    const printed = key => { const q = scene.qty.find(item => item.key === key); return q ? q.num : NaN; };
    const object = name => M.objects.find(o => o.name === name);
    const thing = (ref, field, role) => { if (ref && !plan.things.some(item => item.ref === ref)) plan.things.push({ref, field, role}); };
    const mark = (key, value, tol, els, at, more) => {
      const q = scene.qty.find(item => item.key === key);
      if (!q) return false;
      const ok = Number.isFinite(value) && Math.abs(value - q.num) <= (tol === null ? half(q.value) : tol);
      plan.q[key] = Object.assign({value, ok, els: ok ? els : [], at: ok ? at : null}, more);
      return ok;
    };

    if (scene.kind === 'camera_motion') {
      /* From the first image to the second: views[0] and views[1]. The components lie along the axes of the first
         view. Its right axis is forward x up, for a camera without roll. */
      const a = M.views.find(view => view.index === 0), b = M.views.find(view => view.index === 1);
      if (a && b) {
        const d = sub(b.pos, a.pos), fwd = dot(d, a.f), right = dot(d, a.r);
        const turn = Math.atan2(a.f[2] * b.f[0] - a.f[0] * b.f[2], a.f[0] * b.f[0] + a.f[2] * b.f[2]);   // about the up axis
        const A = add(a.pos, mul(a.f, fwd)), B = add(A, mul(a.r, right)), above = [b.pos[0], a.pos[1], b.pos[2]];
        const heading = Math.atan2(a.f[2], a.f[0]), radius = 0.6;
        thing(a, 'kind', '');
        thing(b, 'kind', '');
        plan.els.path = seg(a.pos, b.pos, {dash: true});
        plan.guides.push('path');
        plan.els.fwd = seg(a.pos, A);
        plan.els.right = seg(A, B);
        plan.els.up = seg(above, b.pos, {ticks: true});
        plan.els.dist = seg(a.pos, b.pos, {arrow: true});
        plan.els.yaw = {type: 'arc', centre: b.foot, from: heading, sweep: -turn, radius};   // on the floor, under the second view
        const okFwd = mark('disp_fwd', fwd, TOL_VIEW, ['fwd'], mid(a.pos, A));
        mark('disp_right', okFwd ? right : NaN, TOL_VIEW, ['right'], mid(A, B));
        mark('disp_up', d[1], TOL_VIEW, ['up'], mid(above, b.pos));
        mark('dist', len(d), TOL_VIEW, ['dist'], mid(a.pos, b.pos));
        mark('yaw_deg', turn * 180 / Math.PI, TOL_DEGREE, ['yaw'], [b.foot[0] + Math.cos(heading - turn / 2) * radius, 0, b.foot[2] + Math.sin(heading - turn / 2) * radius]);
        plan.az = behind(a.f);
        plan.el = 0.8;
        plan.near = 3.6;
      }
    } else if (scene.kind === 'size') {
      const o = object(unquote(f.target));
      if (o) {
        thing(o, 'target', 'target');
        const [hx, , hz] = o.size.map(v => v / 2), gap = 0.22, eye = [Math.cos(plan.az), 0, Math.sin(plan.az)];
        const sx = dot(o.ex, eye) >= 0 ? 1 : -1, sz = dot(o.ez, eye) >= 0 ? 1 : -1;   // the corner nearest to the viewer
        const x0 = o.at(-hx, sz * (hz + gap), o.y0), x1 = o.at(hx, sz * (hz + gap), o.y0);
        const z0 = o.at(sx * (hx + gap), -hz, o.y0), z1 = o.at(sx * (hx + gap), hz, o.y0);
        const y0 = o.at(sx * hx, sz * hz, o.y0), y1 = o.at(sx * hx, sz * hz, o.y1);
        plan.els.sx = seg(x0, x1, {ticks: true, from: [o.at(-hx, sz * hz, o.y0), o.at(hx, sz * hz, o.y0)]});
        plan.els.sz = seg(z0, z1, {ticks: true, from: [o.at(sx * hx, -hz, o.y0), o.at(sx * hx, hz, o.y0)]});
        plan.els.sy = seg(y0, y1, {ticks: true});
        plan.els.foot = {type: 'area', points: o.corners.slice(4)};
        plan.els.vol = {type: 'solid', box: o};
        const keys = ['size_x', 'size_y', 'size_z'], ids = ['sx', 'sy', 'sz'], ats = [mid(x0, x1), mid(y0, y1), mid(z0, z1)];
        keys.forEach((key, i) => mark(key, o.size[i], 1e-9, [ids[i]], ats[i]));
        const longest = Math.max(...o.size), which = o.size.indexOf(longest);
        mark('longest', longest, 1e-9, [ids[which]], ats[which], {again: keys[which]});
        mark('height', o.size[1], 1e-9, ['sy'], ats[1], {again: 'size_y'});
        mark('footprint', o.size[0] * o.size[2], null, ['foot'], o.top, {flat: true});
        mark('volume', o.size[0] * o.size[1] * o.size[2], null, ['vol'], add(o.top, [0, 0.55, 0]), {flat: true, brief: true});
        plan.near = 6.2;
      }
    } else if (scene.kind === 'count') {
      const target = unquote(f.target);
      const items = M.objects.filter(o => o.name === target || o.name.replace(/_\d+$/, '') === target);
      const inRoom = items.filter(o => Math.abs(o.centre[0]) <= M.room.x + 0.02 && Math.abs(o.centre[2]) <= M.room.z + 0.02 && o.centre[1] >= 0 && o.centre[1] <= M.room.h);
      items.forEach(o => thing(o, 'target', ''));
      mark('count', items.length, 0, [], null, {badges: items});
      mark('count_scene', items.length, 0, [], null, {pulse: items});
      mark('count_room', inRoom.length, 0, [], null, {pulse: inRoom});
      plan.el = 0.46;
      plan.near = 8.6;
      plan.wide = true;   // a count is a matter of the whole room
    } else if (scene.kind === 'rel_direction') {
      /* The offset runs from the reference to the target. In the camera frame its forward part lies along the forward
         vector of the view that reproduces dot_fwd. In the object frame the axes are level: forward runs from the
         first object of extra to the second. dot_up is the difference in height in both frames. */
      const T = object(unquote(f.target)), R = object(unquote(f.reference));
      if (T && R) {
        thing(T, 'target', 'target');
        thing(R, 'reference', 'reference');
        const v = sub(T.centre, R.centre), under = [T.centre[0], R.centre[1], T.centre[2]];
        let axes = null;
        plan.el = 0.66;
        if (unquote(f.frame) === 'camera') {
          const hits = M.views.filter(view => Math.abs(dot(v, view.f) - printed('dot_fwd')) <= TOL_OBJECT);
          if (hits.length === 1) {
            thing(hits[0], 'frame', '');
            axes = {fwd: hits[0].f, right: hits[0].r};
            plan.els.axis = seg(hits[0].pos, add(hits[0].pos, mul(hits[0].f, 1.5)), {dash: true, arrow: true});
            plan.guides.push('axis');
            plan.az = behind(hits[0].f);
            plan.el = 0.85;
          }
        } else if (unquote(f.frame) === 'object') {
          const [S, F] = names(f.extra).map(object);
          if (S && F) {
            thing(S, 'extra', 'extra');
            thing(F, 'extra', 'extra');
            const fwd = unit([F.centre[0] - S.centre[0], 0, F.centre[2] - S.centre[2]]);
            axes = {fwd, right: cross(fwd, UP)};
            plan.els.axis = seg(S.top, [F.centre[0], S.y1, F.centre[2]], {dash: true, arrow: true, dots: 'a'});
            plan.guides.push('axis');
            plan.az = behind(fwd);
            plan.el = 0.72;
          }
        }
        if (axes) {
          const df = dot(v, axes.fwd), dr = dot(v, axes.right), P = add(R.centre, mul(axes.fwd, df)), Q = add(P, mul(axes.right, dr));
          const okRight = Math.abs(dr - printed('dot_right')) <= TOL_OBJECT;
          plan.els.fwd = seg(R.centre, P);
          plan.els.rest = seg(P, T.centre, {dash: true});
          plan.els.right = seg(P, Q);
          const okFwd = mark('dot_fwd', df, TOL_OBJECT, okRight ? ['fwd'] : ['fwd', 'rest'], mid(R.centre, P));
          mark('dot_right', okFwd ? dr : NaN, TOL_OBJECT, ['right'], mid(P, Q));
        }
        plan.els.up = seg(under, T.centre, {ticks: true});
        plan.els.line = seg(R.centre, T.centre, {arrow: true, dots: 'a'});
        mark('dot_up', v[1], TOL_OBJECT, ['up'], mid(under, T.centre));
        mark('dist_3d', len(v), TOL_OBJECT, ['line'], mid(R.centre, T.centre));
      }
    } else if (scene.kind === 'abs_distance') {
      /* The closest points of two boxes that stand square to the room. Where the boxes overlap along an axis, the
         two points share the middle of the overlap. */
      const T = object(unquote(f.target)), R = object(unquote(f.reference));
      if (T && R) {
        thing(T, 'target', 'target');
        thing(R, 'reference', 'reference');
        const pT = [], pR = [];
        for (let i = 0; i < 3; i++) {
          if (T.max[i] < R.min[i]) { pT[i] = T.max[i]; pR[i] = R.min[i]; }
          else if (R.max[i] < T.min[i]) { pT[i] = T.min[i]; pR[i] = R.max[i]; }
          else pT[i] = pR[i] = (Math.max(T.min[i], R.min[i]) + Math.min(T.max[i], R.max[i])) / 2;
        }
        const level = [R.centre[0], T.centre[1], R.centre[2]], gap = len(sub(pR, pT)), centres = len(sub(R.centre, T.centre));
        const nearest = unquote(f.anchor) === 'nearest_point';
        plan.els.gap = seg(pT, pR, {dots: 'ab'});
        plan.els.centres = seg(T.centre, R.centre, {dash: true, dots: 'ab'});
        plan.els.level = seg(T.centre, level);
        plan.els.rise = seg(level, R.centre, {dash: true});
        mark('dist_3d', nearest ? gap : centres, TOL_OBJECT, [nearest ? 'gap' : 'centres'], nearest ? mid(pT, pR) : mid(T.centre, R.centre));
        mark('dist_centroid', centres, TOL_OBJECT, ['centres'], mid(T.centre, R.centre), nearest ? {} : {again: 'dist_3d'});
        mark('dist_nearest', gap, TOL_OBJECT, ['gap'], mid(pT, pR), nearest ? {again: 'dist_3d'} : {});
        mark('dist_xz', Math.hypot(R.centre[0] - T.centre[0], R.centre[2] - T.centre[2]), TOL_OBJECT, ['level', 'rise'], mid(T.centre, level));
        plan.az = 0.45;
        plan.near = 6.6;
      }
    }
    return plan;
  }

  /* The points that a view of the scene has to show: the things that the task names and the parts that are drawn. */
  function usedParts(plan) {
    const used = new Set(plan.guides);
    Object.keys(plan.q).forEach(key => plan.q[key].els.forEach(id => used.add(id)));
    return used;
  }
  function pointsOf(plan) {
    const out = [];
    plan.things.forEach(item => {
      if (item.ref.corners) out.push(...item.ref.corners);
      else out.push(item.ref.pos, ...item.ref.base);
    });
    usedParts(plan).forEach(id => {
      const e = plan.els[id];
      if (e.type === 'seg') out.push(e.a, e.b);
      else if (e.type === 'arc') for (const k of [0, 1]) out.push([e.centre[0] + Math.cos(e.from + e.sweep * k) * e.radius * 1.3, e.centre[1], e.centre[2] + Math.sin(e.from + e.sweep * k) * e.radius * 1.3]);
    });
    return out;
  }

  const flowLines = window.CASE_FLOWS && window.CASE_FLOWS[FLOW] ? linesOf(window.CASE_FLOWS[FLOW]) : null;
  const fromPage = !!(flowLines && read(flowLines));
  const LINES = fromPage ? flowLines : BOX;
  if (!read(LINES)) return;
  /* The hero figure of the page reads the same box: each call parses it again. */
  window.FXAsk = {model: () => read(LINES), source: fromPage ? 'page data' : 'copy in the script', state: null};

  /* ---------- the player ---------- */
  const TYPE = 10;     // milliseconds per typed character
  const DRAW = 480;    // a part of the drawing draws itself
  const FADE = 300;    // the drawing of a question leaves before the next question
  const FACES = [[0, 1, 2, 3], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7], [4, 5, 6, 7]];   // bottom, four sides, top
  const HINT = 'Point at an object or a camera to read its line of the scene state.';
  const NOT_DRAWN = 'The printed scene state does not determine this quantity, so the scene does not draw it.';

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }
  /* A text that types. The part that is not typed yet keeps its room, so nothing moves. */
  function typed(className, text) {
    const node = el('span', className), on = el('span', 'mo-on'), off = el('span', 'mo-off', text);
    node.append(on, off);
    node.size = text.length;
    node.show = count => {
      const n = clamp(Math.floor(count), 0, text.length);
      if (n === node.shown) return;
      node.shown = n;
      on.textContent = text.slice(0, n);
      off.textContent = text.slice(n);
      on.classList.toggle('is-typing', n > 0 && n < text.length);
    };
    return node;
  }

  function mount(root) {
    if (root.moAsk) return;
    const M = read(LINES), scenes = M.scenes, room = M.room;   // each component reads the box for itself
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    root.classList.add('mo-ask');
    root.replaceChildren();

    /* the questions: a chip for each scene class, the control, the timer, the question itself */
    const top = el('div', 'mo-top'), chipRow = el('div', 'mo-chips'), toggle = el('button', 'mo-toggle', 'Pause');
    toggle.type = 'button';
    toggle.dataset.state = 'playing';
    chipRow.setAttribute('role', 'group');
    chipRow.setAttribute('aria-label', 'Questions about the scene');
    const chips = scenes.map((scene, i) => {
      const chip = el('button', 'mo-chip', scene.cls);
      chip.type = 'button';
      chip.setAttribute('aria-pressed', 'false');
      chip.addEventListener('click', () => go(i, true));
      chipRow.append(chip);
      return chip;
    });
    top.append(chipRow, toggle);
    /* Where the chips do not fit in their row, the row scrolls and fades on the side where more chips wait. */
    function edges() {
      const more = (chipRow.scrollLeft > 2 ? 'l' : '') + (chipRow.scrollLeft < chipRow.scrollWidth - chipRow.clientWidth - 2 ? 'r' : '');
      if (chipRow.dataset.more !== more) chipRow.dataset.more = more;
    }
    chipRow.addEventListener('scroll', edges, {passive: true});
    const timer = el('div', 'mo-timer'), timerFill = el('i');
    timer.append(timerFill);
    const ask = el('div', 'mo-q'), askLive = el('p', 'mo-q-live');
    scenes.forEach(scene => {
      const keep = el('p', 'mo-q-room', scene.question);
      keep.setAttribute('aria-hidden', 'true');
      ask.append(keep);
      scene.typedQuestion = typed('', scene.question);
    });
    ask.append(askLive);

    /* the scene */
    const body = el('div', 'mo-body'), stage = el('figure', 'mo-stage'), glCanvas = el('canvas', 'mo-gl'), canvas = el('canvas'), tagLayer = el('div', 'mo-tags'), caption = el('figcaption', 'mo-cap');
    const ctx = canvas.getContext('2d');
    /* the room as an ink diorama; null without WebGL, and then the canvas above draws the room as lines */
    const room3d = window.FXRoom ? window.FXRoom.create(glCanvas, M, {speed: 1.6}) : null;
    glCanvas.setAttribute('aria-hidden', 'true');
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', 'The room of the scene state as ' + (room3d ? 'an inked 3D model' : 'a wireframe drawing') + ': ' + M.objects.map(o => o.name).join(', ') + ', and the printed views of the cameras.');
    caption.append(el('b', '', room.line[0]), document.createTextNode(room.line[1]));
    if (room3d) stage.append(glCanvas);
    stage.append(canvas, tagLayer, caption);
    const hoverTag = el('span', 'mo-tag mo-tag--name');
    tagLayer.setAttribute('aria-hidden', 'true');   // the tags repeat what the console says
    tagLayer.append(hoverTag);

    /* the console: the line of the state that is read, then the lines of the task */
    const con = el('div', 'mo-con'), head = el('div', 'mo-head'), headKicker = el('p', 'mo-head-k'), readout = el('div', 'mo-read'), stack = el('div', 'mo-stack'), foot = el('div', 'mo-foot');
    headKicker.append(el('i'), document.createTextNode('Scene State'));
    [...M.objects, ...M.views].forEach(item => {
      const keep = el('p', 'mo-read-room');
      keep.setAttribute('aria-hidden', 'true');
      keep.append(el('b', '', item.line[0]), document.createTextNode('  ' + item.line[1]));
      readout.append(keep);
    });
    const hintRoom = el('p', 'mo-read-room mo-read-hint', HINT), readLive = el('p', 'mo-read-live mo-read-hint', HINT);
    hintRoom.setAttribute('aria-hidden', 'true');
    readout.append(hintRoom, readLive);
    head.append(headKicker, readout);
    let readShown = null;
    function setRead(line) {
      if (line === readShown) return;
      readShown = line;
      readLive.classList.toggle('mo-read-hint', !line);
      if (line) readLive.replaceChildren(el('b', '', line[0]), document.createTextNode('  ' + line[1]));
      else readLive.textContent = HINT;
    }

    function rowOf(label, key, value, kind) {
      const node = el('button', 'mo-row'), code = el('span', 'mo-code');
      node.type = 'button';
      node.keyText = typed('mo-key', key + ' ');
      node.valueText = typed('mo-val', value);
      code.append(node.keyText, node.valueText);
      node.append(el('span', 'mo-lab', label), code);
      if (kind === 'drawn') node.append(el('span', 'mo-pin'));
      else if (kind === 'number') { node.classList.add('mo-row--number'); node.append(el('span', 'mo-flag', 'number only')); node.title = NOT_DRAWN; }
      else node.append(el('span'));
      return node;
    }
    /* The times of a question, in milliseconds from its start: the question types, the things that the task names
       light up, the lines of the task type one by one, the reference answer closes the sequence. */
    function schedule(scene) {
      let at = 120, before = '';
      scene.q0 = at;
      at += scene.question.length * TYPE;
      scene.lit = at + 100;
      at += 320;
      scene.beats.forEach(beat => {
        if (before === 'field' && beat.type !== 'field') at += 140;
        before = beat.type;
        beat.t0 = at;
        if (beat.type === 'gt') { beat.t1 = at; at += 380; return; }
        beat.t1 = at + (beat.node.keyText.size + beat.node.valueText.size) * TYPE;
        if (beat.type === 'field') {
          beat.named.forEach((item, j) => scene.reads.push({t: beat.t1 + j * 600, line: item.ref.line}));
          at = beat.t1 + (beat.named.length ? 240 : 90);
        } else at += beat.m ? (beat.m.again ? 520 : beat.m.pulse ? 560 : 700) : 440;   // a part again, a pulse, a new part, a number alone
      });
      scene.hold = at + 1500;
      scene.total = scene.hold + FADE;
      scene.beats.forEach((beat, k) => { beat.end = k + 1 < scene.beats.length ? scene.beats[k + 1].t0 : scene.hold; });
      scene.reads.sort((a, b) => a.t - b.t);
    }
    scenes.forEach((scene, i) => {
      const plan = scene.plan, lines = el('div', 'mo-lines');
      scene.lines = lines;
      scene.beats = [];
      scene.reads = [];
      scene.task.forEach((field, k) => {
        const named = plan.things.filter(item => item.field === field.key);
        const node = rowOf(k ? '' : 'Task', field.key, field.value, named.length ? 'drawn' : '');
        scene.beats.push({type: 'field', key: field.key, node, named});
        lines.append(node);
      });
      scene.qty.forEach((q, k) => {
        const m = plan.q[q.key] && plan.q[q.key].ok ? plan.q[q.key] : null;
        const node = rowOf(k ? '' : 'Quantities', q.key, q.value, m ? 'drawn' : 'number');
        scene.beats.push({type: 'qty', key: q.key, node, m});
        lines.append(node);
      });
      const answer = el('div', 'mo-gt');
      answer.append(el('span', 'mo-lab', 'GT'), el('span', 'mo-gt-chip', scene.gt), el('span', 'mo-gt-note', 'reference answer'));
      scene.answer = answer;
      scene.beats.push({type: 'gt', node: answer});
      foot.append(answer);
      stack.append(lines);
      schedule(scene);
      scene.beats.forEach((beat, k) => { if (beat.type !== 'gt') beat.node.addEventListener('click', () => jump(i, k)); });

      /* the tags of the drawing: the names of the things, the quantities at their parts, the numbers of a count */
      scene.tags = [];
      plan.things.forEach(item => {
        const node = el('span', 'mo-tag mo-tag--name');
        if (item.role) node.append(el('i', '', item.role));
        node.append(document.createTextNode(item.ref.name));
        const beat = scene.beats.find(b => b.type === 'field' && b.key === item.field);
        scene.tags.push({kind: 'name', node, ref: item.ref, at: item.ref.corners ? item.ref.top : item.ref.pos, t: beat ? beat.t1 : scene.lit});
      });
      scene.beats.forEach(beat => {
        if (beat.type !== 'qty' || !beat.m) return;
        if (beat.m.at) {
          const node = el('span', 'mo-tag mo-tag--q');
          node.append(el('i', '', beat.key), el('b', '', beat.node.valueText.textContent));
          const over = scene.beats.find(later => later.m && later.m.again === beat.key);
          scene.tags.push({kind: 'q', node, at: beat.m.at, beat, over, flat: !!beat.m.flat, part: beat.m.els[0]});
        }
        (beat.m.badges || []).forEach((o, k) => {
          scene.tags.push({kind: 'badge', node: el('span', 'mo-tag mo-tag--n', String(k + 1)), at: o.centre, beat, order: k});
        });
      });
      scene.tags.forEach(tag => { tag.off = [0, 0]; tagLayer.append(tag.node); });
    });
    con.append(head, stack, foot);
    body.append(stage, con);
    /* Where the console is lower than its lines, it follows the line that types, and it ends on the last lines. */
    let followed = null;
    function reveal(node) {
      if (stack.scrollHeight <= stack.clientHeight + 1) return;
      const low = node.offsetTop - 6, high = node.offsetTop + node.offsetHeight + 6 - stack.clientHeight;
      if (stack.scrollTop > low) stack.scrollTop = Math.max(0, low);
      else if (stack.scrollTop < high) stack.scrollTop = high;
    }
    root.append(top, timer, ask, body);

    /* ---------- the view ---------- */
    const WALLS = [[-1, 0], [1, 0], [0, -1], [0, 1]].map(([nx, nz]) => {
      const ends = nx ? [[nx * room.x, -room.z], [nx * room.x, room.z]] : [[-room.x, nz * room.z], [room.x, nz * room.z]];
      return {normal: [nx, 0, nz], corners: [[ends[0][0], 0, ends[0][1]], [ends[1][0], 0, ends[1][1]], [ends[1][0], room.h, ends[1][1]], [ends[0][0], room.h, ends[0][1]]]};
    });
    const FLOOR = [[-room.x, 0, -room.z], [room.x, 0, -room.z], [room.x, 0, room.z], [-room.x, 0, room.z]];
    const GRID = [];
    for (let x = Math.ceil(-room.x * 2) / 2; x <= room.x; x += 0.5) GRID.push([[x, 0, -room.z], [x, 0, room.z]]);
    for (let z = Math.ceil(-room.z * 2) / 2; z <= room.z; z += 0.5) GRID.push([[-room.x, 0, z], [room.x, 0, z]]);
    const WIDE = {az: 0.84, el: 0.5, dist: 11.5, target: [-0.3, 0.72, -0.05]};   // the whole room
    const view = {az: WIDE.az, el: WIDE.el, dist: WIDE.dist, zoom: 1, target: WIDE.target.slice()};   // zoom scales the focal length
    let width = 0, height = 0, ratio = 1, focal = 1, compact = false, C = null;

    function basisOf(v) {
      const ca = Math.cos(v.az), sa = Math.sin(v.az), ce = Math.cos(v.el), se = Math.sin(v.el);
      return {right: [sa, 0, -ca], up: [-ca * se, ce, -sa * se], forward: [-ce * ca, -se, -ce * sa]};
    }
    function projector(v) {
      const b = basisOf(v), target = v.target, cx = width / 2, cy = height / 2, lens = focal * (v.zoom || 1);
      return p => {
        const d = [p[0] - target[0], p[1] - target[1], p[2] - target[2]];
        const raw = v.dist + dot(d, b.forward), depth = Math.max(0.5, raw), k = lens / depth;
        return [cx + dot(d, b.right) * k, cy - dot(d, b.up) * k, depth, raw];   // raw: how far the point lies in front of the eye
      };
    }
    /* The viewpoint of a question: its direction comes with the plan, its target and distance bring the lit things
       and the drawn parts into the middle of the stage. */
    function fit(scene) {
      const plan = scene.plan, points = pointsOf(plan).concat(plan.wide ? FLOOR : []);
      const v = {az: plan.az, el: plan.el, dist: 9, target: WIDE.target.slice()};
      scene.view = v;
      if (!points.length) { v.dist = WIDE.dist; return; }
      v.target = mid([0, 1, 2].map(i => Math.min(...points.map(p => p[i]))), [0, 1, 2].map(i => Math.max(...points.map(p => p[i]))));
      const roomy = plan.wide ? 0.5 : 1;   // the whole room carries few tags and may come closer to the edge
      const padX = clamp(width * 0.13, 36, 96) * roomy, padTop = clamp(height * 0.13, 40, 60) * (plan.wide ? 0.8 : 1), padBottom = clamp(height * 0.17, 48, 76) * roomy;
      const freeW = Math.max(60, width - 2 * padX), freeH = Math.max(60, height - padTop - padBottom);
      for (let pass = 0; pass < 8; pass++) {
        const xy = points.map(projector(v)), xs = xy.map(p => p[0]), ys = xy.map(p => p[1]);
        const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
        v.dist = clamp(v.dist * Math.max((x1 - x0) / freeW, (y1 - y0) / freeH), plan.near, WIDE.dist);
        const b = basisOf(v), k = focal / v.dist;
        v.target = add(v.target, add(mul(b.right, ((x0 + x1) / 2 - width / 2) / k * 0.8), mul(b.up, -((y0 + y1) / 2 - padTop - freeH / 2) / k * 0.8)));
      }
      layout(scene, projector(v), points);
    }

    /* The places of the tags of a question, found once for its viewpoint. A tag stands off the place that it names,
       on the side where it covers neither another tag nor a line of the drawing, and it keeps this offset while the
       view turns. */
    const TURNS = [0, 0.6, -0.6, 1.2, -1.2, 1.9, -1.9, Math.PI];
    function layout(scene, project, points) {
      const plan = scene.plan, lines = [], rects = [];
      const trace = (a, b) => {
        const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 10));
        for (let k = 0; k <= n; k++) lines.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]);
      };
      usedParts(plan).forEach(id => {
        const e = plan.els[id];
        if (e.type === 'seg') trace(project(e.a), project(e.b));
        else if (e.type === 'arc') {
          const at = (k, reach) => project([e.centre[0] + Math.cos(e.from + e.sweep * k) * e.radius * reach, e.centre[1], e.centre[2] + Math.sin(e.from + e.sweep * k) * e.radius * reach]);
          for (let k = 0; k < 8; k++) trace(at(k / 8, 1), at((k + 1) / 8, 1));
          trace(project(e.centre), at(0, 1.3));
          trace(project(e.centre), at(1, 1.3));
        }
      });
      plan.things.forEach(item => { if (!item.ref.corners) item.ref.base.forEach(corner => trace(project(item.ref.pos), project(corner))); });
      const xy = points.map(project), cx = xy.reduce((sum, p) => sum + p[0], 0) / xy.length, cy = xy.reduce((sum, p) => sum + p[1], 0) / xy.length;
      const capW = caption.offsetWidth + 20;
      const inside = (x, y, w, h) => x - w / 2 >= 6 && x + w / 2 <= width - 6 && y - h / 2 >= 6 && y + h / 2 <= height - (x - w / 2 < capW ? 40 : 6);
      const hits = (x, y, w, h) => rects.some(o => Math.abs(o.x - x) < (o.w + w) / 2 + 5 && Math.abs(o.y - y) < (o.h + h) / 2 + 4);
      const covered = (x, y, w, h) => lines.reduce((sum, q) => sum + (Math.abs(q[0] - x) < w / 2 + 3 && Math.abs(q[1] - y) < h / 2 + 3 ? 1 : 0), 0);
      const unitOf = (x, y, fallback) => { const size = Math.hypot(x, y); return size > 0.5 ? [x / size, y / size] : fallback; };
      const place = (tag, n, reaches, keep) => {
        const anchor = project(tag.at), w = tag.w || 64, h = tag.h || 24;
        let best = null;
        for (const reach of reaches) for (const turn of TURNS) {
          const c = Math.cos(turn), s = Math.sin(turn), dir = [n[0] * c - n[1] * s, n[0] * s + n[1] * c];
          const far = reach + Math.abs(dir[0]) * w / 2 + Math.abs(dir[1]) * h / 2;
          const x = anchor[0] + dir[0] * far, y = anchor[1] + dir[1] * far;
          if (!inside(x, y, w, h)) continue;
          const cost = (hits(x, y, w, h) ? 1000 : 0) + 60 * covered(x, y, w, h) + reach * 0.6 + Math.abs(turn) * 14;
          if (!best || cost < best.cost) best = {cost, x, y};
        }
        if (!best) best = {x: clamp(anchor[0] + n[0] * 30, w / 2 + 6, width - w / 2 - 6), y: clamp(anchor[1] + n[1] * 30, h / 2 + 6, height - h / 2 - 6)};
        if (keep) rects.push({x: best.x, y: best.y, w, h});
        tag.off = [best.x - anchor[0], best.y - anchor[1]];
      };
      // the numbers of a count sit on the corner of their thing
      scene.tags.forEach(tag => {
        if (tag.kind !== 'badge') return;
        const anchor = project(tag.at), w = tag.w || 24;
        tag.off = [-10 - w / 4, -10 - w / 4];
        rects.push({x: anchor[0] + tag.off[0], y: anchor[1] + tag.off[1], w, h: w});
      });
      // a name stands above its object, and behind its camera
      scene.tags.forEach(tag => {
        if (tag.kind !== 'name') return;
        let n = [0, -1];
        if (!tag.ref.corners) { const a = project(tag.ref.pos), b = project(add(tag.ref.pos, mul(tag.ref.f, 0.4))); n = unitOf(a[0] - b[0], a[1] - b[1], n); }
        place(tag, n, [10, 22, 38, 58], true);
      });
      // a quantity stands beside its part, on the outer side of the drawing
      scene.tags.forEach(tag => {
        if (tag.kind !== 'q') return;
        const twin = scene.tags.find(other => other !== tag && other.kind === 'q' && other.over === tag.beat);
        if (twin) { tag.off = twin.off; return; }   // it takes the place of the tag that it follows
        const anchor = project(tag.at), w = tag.w || 64, h = tag.h || 24, keep = !compact && !tag.beat.m.brief;
        if (tag.flat) {
          const dy = [0, 18, -18, 34, -34].find(step => !hits(anchor[0], anchor[1] + step, w, h)) || 0;
          tag.off = [0, dy];
          if (keep) rects.push({x: anchor[0], y: anchor[1] + dy, w, h});
          return;
        }
        const part = plan.els[tag.part];
        let n = unitOf(anchor[0] - cx, anchor[1] - cy, [0, -1]);
        if (part && part.type === 'seg') {
          const a = project(part.a), b = project(part.b), size = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
          const normal = [-(b[1] - a[1]) / size, (b[0] - a[0]) / size];
          n = normal[0] * n[0] + normal[1] * n[1] >= 0 ? normal : [-normal[0], -normal[1]];
        } else if (part && part.type === 'arc') {
          const c = project(part.centre);
          n = unitOf(anchor[0] - c[0], anchor[1] - c[1], n);
        }
        place(tag, n, [16, 30, 48, 70], keep);
      });
    }

    /* ---------- the camera of a question ---------- */
    /* The view of a question is a function of its time. A question in the frame of a camera flies to that camera of
       the scene state, looks along its forward vector, and pulls back to the viewpoint of the drawing. A question
       that stands by one object and faces another does the same from that standpoint: by the first object, at the
       height of a standing eye, looking at the second. The other questions turn slowly around what they measure and
       come a little closer. */
    const turnTo = (angle, near) => near + Math.atan2(Math.sin(angle - near), Math.cos(angle - near));
    function standOf(scene) {
      const plan = scene.plan, fitted = scene.view, first = scene.beats.find(beat => beat.type === 'qty');
      const frame = plan.things.find(item => item.field === 'frame' && !item.ref.corners);
      const extra = unquote(scene.f.frame) === 'object' ? names(scene.f.extra).map(name => M.objects.find(o => o.name === name)).filter(Boolean) : [];   // the object by which the viewer stands, the object that the viewer faces
      let stand = null;
      if (frame) {
        const wide = Math.tan((M.cameras ? M.cameras.hfov : 60) * Math.PI / 360), tall = wide * (M.cameras ? M.cameras.h / M.cameras.w : 0.75);
        stand = {eye: frame.ref.pos, dir: frame.ref.f, reach: 2.2, zoom: 0.9 * Math.min(width / 2 / wide, height / 2 / tall) / focal, cam: frame.ref};   // the picture of the camera fills the stage
      } else if (extra.length === 2) {
        const S = extra[0], F = extra[1], fwd = unit([F.centre[0] - S.centre[0], 0, F.centre[2] - S.centre[2]]);
        /* The eye stands behind the first object, so that this object lies in the foreground and the second one ahead,
           and half a metre to the side that leads into the room, away from the wall next to it. The lens is wide:
           what lies to the left and to the right of the second object belongs to the picture. */
        const back = [S.centre[0] - fwd[0] * 1.9, 0, S.centre[2] - fwd[2] * 1.9], side = [-fwd[2], 0, fwd[0]], into = side[0] * back[0] + side[2] * back[2] > 0 ? -0.5 : 0.5;
        const eye = [back[0] + side[0] * into, Math.min(room.h - 0.35, S.y1 + 1.15), back[2] + side[2] * into];
        stand = {eye, dir: sub(F.centre, eye), reach: len(sub(F.centre, eye)), zoom: clamp(width / 2 / (focal * 0.93), 0.4, 0.6), cam: null};
      }
      scene.stand = stand;
      if (!stand) return;
      const f = unit(stand.dir), arrive = (first ? first.t0 : scene.lit + 1900) + 300;
      stand.pose = {az: turnTo(Math.atan2(-f[2], -f[0]), fitted.az), el: Math.asin(clamp(-f[1], -1, 1)), dist: stand.reach, zoom: stand.zoom, target: add(stand.eye, mul(f, stand.reach))};
      stand.t0 = scene.q0;
      stand.t1 = stand.t0 + 1500;
      stand.t2 = Math.max(stand.t1 + 500, arrive - 1300);
      stand.t3 = Math.max(arrive, stand.t2 + 900);
    }
    function poseOf(scene, time) {
      const fitted = scene.view, stand = scene.stand, k = clamp(time / scene.hold, 0, 1);
      if (stand) {
        const near = ease((time - stand.t0) / (stand.t1 - stand.t0)) * (1 - ease((time - stand.t2) / (stand.t3 - stand.t2))), p = stand.pose;
        const settle = clamp((time - stand.t3) / Math.max(1, scene.hold - stand.t3), 0, 1);
        return {az: fitted.az + 0.14 * settle + (p.az - fitted.az) * near, el: fitted.el + (p.el - fitted.el) * near, dist: fitted.dist + (p.dist - fitted.dist) * near, zoom: 1 + (p.zoom - 1) * near, target: along(fitted.target, p.target, near), near};
      }
      const sweep = scene.plan.wide ? 0.62 : 0.4, push = scene.kind === 'abs_distance' || scene.kind === 'size' ? 0.16 : 0.06;
      return {az: fitted.az + sweep * (k - 0.5), el: fitted.el, dist: fitted.dist * (1 + push * (1 - ease(k * 1.5))), zoom: 1, target: fitted.target, near: 0};
    }

    /* The colours of the drawing are the colours of the component. */
    const probe = document.createElement('canvas').getContext('2d');
    function readColours() {
      const style = getComputedStyle(root);
      const read = (name, fallback) => {
        probe.fillStyle = fallback;
        const value = style.getPropertyValue(name).trim();
        if (value) probe.fillStyle = value;
        const out = String(probe.fillStyle);
        if (out[0] === '#') return [1, 3, 5].map(k => parseInt(out.slice(k, k + 2), 16));
        return (out.match(/[\d.]+/g) || [0, 0, 0]).slice(0, 3).map(Number);
      };
      C = {ink: read('--mo-ink', '#141414'), accent: read('--mo-accent', '#ff5a1f'), deep: read('--mo-accent-ink', '#b83a08'), tint: read('--mo-accent-tint', '#ffe8dd'), wash: read('--mo-accent-wash', '#fff4ee'), sheet: read('--mo-sheet', '#ffffff'), wall: read('--mo-tint', '#eeece6'), camera: read('--mo-camera', '#2f74c5')};
      C.mono = style.getPropertyValue('--mo-f-mono').trim() || 'monospace';
      C.marker = read('--marker', '#ffe45c');   // the yellow marker of the page
    }
    const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
    const blend = (a, b, k) => [0, 1, 2].map(i => Math.round(a[i] + (b[i] - a[i]) * k));

    /* ---------- the state of a question at a time ---------- */
    let cur = 0, t = 0, playing = false, mode = 'auto', inView = false, began = false, clock = 0, pointer = null, hover = null;

    function stateAt(scene, time, still) {
      const plan = scene.plan, leave = 1 - ease((time - scene.hold) / FADE);
      const S = {leave, lit: ease((time - scene.lit) / 400) * leave, parts: {}, rings: [], now: null, solid: null, named: new Set(plan.things.map(item => item.ref))};
      plan.guides.forEach(id => { S.parts[id] = {p: ease((time - scene.lit - 120) / DRAW), now: 0}; });
      scene.beats.forEach(beat => {
        if (time < beat.t0) return;
        if (time < beat.end) S.now = beat;
        if (beat.type === 'field') {
          if (!still) beat.named.forEach((item, j) => { const age = (time - beat.t1 - j * 120) / 600; if (age > 0 && age < 1) S.rings.push({ref: item.ref, age}); });
        } else if (beat.type === 'qty' && beat.m) {
          const p = ease((time - beat.t0) / DRAW), hot = time < beat.end ? 1 : 1 - clamp((time - beat.end) / 260, 0, 1);
          beat.m.els.forEach(id => { const had = S.parts[id]; S.parts[id] = {p: Math.max(p, had ? had.p : 0), now: Math.max(hot, had ? had.now : 0)}; });
          if (beat.m.pulse && !still) beat.m.pulse.forEach((o, j) => { const age = (time - beat.t0 - j * 140) / 600; if (age > 0 && age < 1) S.rings.push({ref: o, age}); });
        }
      });
      Object.keys(S.parts).forEach(id => { if (plan.els[id].type === 'solid' && S.parts[id].p > 0) S.solid = {box: plan.els[id].box, p: S.parts[id].p, now: S.parts[id].now}; });
      return S;
    }
    function tagLook(tag, time, S) {
      if (tag.kind === 'name') return {alpha: ease((time - tag.t) / 250) * S.leave, now: 0};
      const beat = tag.beat;
      if (time < beat.t0) return {alpha: 0, now: 0};
      const hot = time < beat.end ? 1 : 1 - clamp((time - beat.end) / 260, 0, 1);
      let alpha = ease((time - beat.t0 - (tag.kind === 'badge' ? tag.order * 200 : 100)) / 240) * S.leave;
      if (tag.kind === 'q') {
        if (beat.m.brief || compact) alpha *= hot;   // a small stage shows the tag of the current step alone
        if (tag.over) alpha *= 1 - ease((time - tag.over.t0) / 200);
      }
      return {alpha, now: tag.kind === 'q' ? hot : 0};
    }

    /* ---------- drawing ---------- */
    function path(points, close) {
      ctx.beginPath();
      points.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
      if (close) ctx.closePath();
    }
    function shape(points, fill, stroke, line) {
      path(points, true);
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = line || 1; ctx.stroke(); }
    }
    function drawBox(o, pts, S) {
      const named = S.named.has(o), lit = named ? S.lit : 0, over = hover === o, calm = named ? 1 : 1 - 0.45 * S.lit;
      const solid = S.solid && S.solid.box === o ? S.solid : null, line = blend(C.ink, C.accent, lit);
      FACES.map((face, k) => ({k, points: face.map(n => pts[n])}))
        .sort((a, b) => b.points.reduce((sum, p) => sum + p[2], 0) - a.points.reduce((sum, p) => sum + p[2], 0))
        .forEach(face => {
          const upper = face.k === 5;
          let fill = blend(C.sheet, upper ? C.tint : C.wash, lit);
          if (solid) fill = blend(fill, C.accent, (0.2 + 0.16 * solid.now) * solid.p);
          shape(face.points, rgba(fill, upper ? 0.94 : 0.86 + 0.08 * lit), rgba(line, over ? 1 : (0.72 + 0.23 * lit) * calm), over ? 2.2 : 1.2 + 0.7 * lit + (solid ? 0.8 * solid.now : 0));
        });
    }
    function drawCamera(v, px, S) {
      const named = S.named.has(v), lit = named ? S.lit : 0, over = hover === v, calm = named || over ? 1 : 1 - 0.66 * S.lit;
      const tone = blend(C.camera, C.accent, lit), line = 1.5 + 0.5 * lit + (over ? 0.8 : 0);
      ctx.setLineDash([3, 4]);
      ctx.strokeStyle = rgba(tone, 0.75 * calm);
      ctx.lineWidth = 1.1;
      path([px.eye, px.foot]);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = rgba(tone, calm);
      ctx.beginPath();
      ctx.arc(px.foot[0], px.foot[1], 2.6, 0, Math.PI * 2);
      ctx.fill();
      shape(px.base, rgba(tone, named ? 0.16 - 0.06 * lit : 0.16 * calm), rgba(tone, calm), line);
      for (const corner of px.base) { path([px.eye, corner]); ctx.strokeStyle = rgba(tone, calm); ctx.lineWidth = line; ctx.stroke(); }
      ctx.beginPath();
      ctx.arc(px.eye[0], px.eye[1], 3, 0, Math.PI * 2);
      ctx.fill();
    }
    /* The part of a segment that lies in front of the eye, or null: the view can stand inside the room. */
    function ahead(a, b) {
      const f = basisOf(view).forward, depth = p => view.dist + dot(sub(p, view.target), f), da = depth(a), db = depth(b), near = 0.15;
      if (da < near && db < near) return null;
      if (da < near) return [along(a, b, (near - da) / (db - da)), b];
      if (db < near) return [a, along(b, a, (near - db) / (da - db))];
      return [a, b];
    }
    /* A part of the drawing. p is how far it has drawn itself, now is 1 while its quantity is the current step. */
    function drawPart(e, look, project) {
      const p = look.p;
      if (p <= 0.001) return;
      const tone = blend(C.deep, C.accent, look.now), thick = e.dash ? 1.5 : 2 + look.now;
      /* On the diorama a measured line is an ink line with orange ends; the line of the current step is orange on a
         stroke of the yellow marker. */
      const pen = room3d ? blend(C.ink, C.accent, look.now) : tone, under = room3d ? blend(C.sheet, C.marker, look.now) : C.sheet, halo = room3d ? 3 + 3 * look.now : 3;
      const stroke = (points, colour, line) => { path(points); ctx.strokeStyle = colour; ctx.lineWidth = line; ctx.stroke(); };
      if (e.type === 'seg') {
        const cut = ahead(e.a, along(e.a, e.b, p));
        if (!cut) return;
        const a = project(cut[0]), b = project(cut[1]);
        const dx = b[0] - a[0], dy = b[1] - a[1], size = Math.hypot(dx, dy) || 1, ux = dx / size, uy = dy / size;
        if (e.from) {
          stroke([project(e.from[0]), a], rgba(tone, 0.5), 1);
          if (p > 0.98) stroke([project(e.from[1]), b], rgba(tone, 0.5), 1);
        }
        if (!e.dash) stroke([a, b], rgba(under, 0.9), thick + halo);
        ctx.setLineDash(e.dash ? [5, 5] : []);
        stroke([a, b], rgba(pen, e.dash ? 0.9 : 1), thick);
        ctx.setLineDash([]);
        const tick = q => stroke([[q[0] - uy * 5, q[1] + ux * 5], [q[0] + uy * 5, q[1] - ux * 5]], rgba(tone, 1), thick);
        const ring = q => { ctx.beginPath(); ctx.arc(q[0], q[1], 4, 0, Math.PI * 2); ctx.fillStyle = rgba(C.sheet, 1); ctx.fill(); ctx.strokeStyle = rgba(tone, 1); ctx.lineWidth = 2; ctx.stroke(); };
        if (e.ticks) { tick(a); if (p > 0.98) tick(b); }
        if (e.arrow && p > 0.9 && size > 14) {
          shape([b, [b[0] - ux * 11 - uy * 5, b[1] - uy * 11 + ux * 5], [b[0] - ux * 11 + uy * 5, b[1] - uy * 11 - ux * 5]], rgba(tone, 1), null);
        }
        if (e.dots) { if (e.dots.includes('a')) ring(a); if (e.dots.includes('b') && p > 0.98) ring(b); }
      } else if (e.type === 'arc') {
        const at = (angle, reach) => project([e.centre[0] + Math.cos(angle) * e.radius * reach, e.centre[1], e.centre[2] + Math.sin(angle) * e.radius * reach]);
        const c = project(e.centre), end = e.from + e.sweep * p, curve = [];
        if (c[3] < 0.9) return;   // the eye stands at the arc
        for (let k = 0; k <= 20; k++) curve.push(at(e.from + (end - e.from) * k / 20, 1));
        ctx.setLineDash([4, 4]);
        stroke([c, at(e.from, 1.3)], rgba(tone, 0.9), 1.5);
        ctx.setLineDash([]);
        stroke([c, at(end, 1.3)], rgba(tone, 1), 1.5);
        stroke(curve, rgba(under, 0.9), thick + halo);
        stroke(curve, rgba(pen, 1), thick);
      } else if (e.type === 'area') {
        const points = e.points.map(project);
        if (points.every(q => q[3] > 0.3)) shape(points, rgba(C.accent, (0.2 + 0.16 * look.now) * p), rgba(tone, p), thick);
      }
    }

    let screen = [];   // the things of the drawing in pixels, for the pointer
    function draw(scene, S, project) {
      const b = basisOf(view);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.clearRect(0, 0, width, height);
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';

      if (!room3d) {
        // the walls on the far side, then the floor with its half-metre grid
        for (const wall of WALLS) {
          const alpha = clamp((wall.normal[0] * b.forward[0] + wall.normal[2] * b.forward[2]) * 4, 0, 1);
          if (alpha > 0) shape(wall.corners.map(project), rgba(C.wall, 0.66 * alpha), rgba(C.ink, 0.18 * alpha), 1);
        }
        shape(FLOOR.map(project), rgba(C.sheet, 0.96), null);
        ctx.strokeStyle = rgba(C.ink, 0.085);
        ctx.lineWidth = 1;
        for (const line of GRID) { path(line.map(project)); ctx.stroke(); }
        shape(FLOOR.map(project), null, rgba(C.ink, 0.42), 1.25);
      }

      // boxes and cameras from far to near
      screen = [];
      const items = [];
      M.objects.forEach(o => { const pts = o.corners.map(project); screen.push({ref: o, pts}); items.push({depth: project(o.centre)[2], box: o, pts}); });
      M.views.forEach(v => {
        const px = {eye: project(v.pos), base: v.base.map(project), foot: project(v.foot)};
        screen.push({ref: v, pts: [px.eye, ...px.base]});
        items.push({depth: px.eye[2], cam: v, px});
      });
      hover = null;
      if (pointer && room3d) hover = room3d.pick(pointer.x, pointer.y);   // the solid thing under the pointer
      else if (pointer) {
        let best = Infinity;
        for (const item of screen) {
          const xs = item.pts.map(p => p[0]), ys = item.pts.map(p => p[1]);
          const x0 = Math.min(...xs) - 6, x1 = Math.max(...xs) + 6, y0 = Math.min(...ys) - 6, y1 = Math.max(...ys) + 6, area = (x1 - x0) * (y1 - y0);
          if (pointer.x >= x0 && pointer.x <= x1 && pointer.y >= y0 && pointer.y <= y1 && area < best) { best = area; hover = item.ref; }
        }
      }
      if (room3d) {
        /* the diorama: what the question names is lit in orange ink, the rest stands back a little */
        M.objects.forEach(o => {
          const named = S.named.has(o), solid = S.solid && S.solid.box === o ? S.solid : null;
          room3d.look(o, {lit: named ? S.lit * (0.78 + (solid ? 0.22 * solid.p * solid.now : 0)) : 0, hover: hover === o ? 1 : 0, calm: named ? 0 : 0.5 * S.lit});
        });
        M.views.forEach(v => room3d.look(v, {lit: S.named.has(v) ? S.lit : 0, hover: hover === v ? 1 : 0, calm: S.named.has(v) ? 0 : 0.7 * S.lit}));
      } else items.sort((a, c) => c.depth - a.depth).forEach(item => (item.box ? drawBox(item.box, item.pts, S) : drawCamera(item.cam, item.px, S)));

      // what the question names stays in sight: its outline shows through whatever stands in front of it
      if (S.lit > 0.01) {
        const eye = sub(view.target, mul(b.forward, view.dist));
        ctx.setLineDash([2, 4]);
        ctx.lineWidth = 1.1;
        ctx.strokeStyle = rgba(C.accent, 0.62 * S.lit);
        items.forEach(item => {
          if ((item.box ? item.pts : [item.px.eye]).some(q => q[3] < 0.7)) return;   // the eye stands at this thing
          if (item.box && S.named.has(item.box)) {
            FACES.forEach(face => {
              const centre = mul(face.reduce((sum, n) => add(sum, item.box.corners[n]), [0, 0, 0]), 0.25);
              if (dot(sub(centre, item.box.centre), sub(eye, centre)) > 0) { path(face.map(n => item.pts[n]), true); ctx.stroke(); }
            });
          } else if (item.cam && S.named.has(item.cam)) {
            path(item.px.base, true);
            ctx.stroke();
            for (const corner of item.px.base) { path([item.px.eye, corner]); ctx.stroke(); }
          }
        });
        ctx.setLineDash([]);
      }

      // the parts that the question measures, and the rings of the things that a line names
      ctx.globalAlpha = S.leave;
      Object.keys(S.parts).forEach(id => drawPart(scene.plan.els[id], S.parts[id], project));
      S.rings.forEach(ring => {
        const c = project(ring.ref.corners ? ring.ref.centre : ring.ref.pos);
        if (c[3] < 0.7) return;
        ctx.beginPath();
        ctx.arc(c[0], c[1], 10 + 34 * ring.age, 0, Math.PI * 2);
        ctx.strokeStyle = rgba(C.accent, (1 - ring.age) * 0.85);
        ctx.lineWidth = 2;
        ctx.stroke();
      });
      ctx.globalAlpha = 1;

      // while the eye stands at the camera of the question: the frame of its picture, with the name of the view
      finder = null;
      const stand = scene.stand;
      if (room3d && stand && stand.cam) {
        const eye = sub(view.target, mul(b.forward, view.dist)), alpha = (1 - clamp((len(sub(eye, stand.cam.pos)) - 0.25) / 1.1, 0, 1)) * S.leave, px = stand.cam.base.map(project);
        if (alpha > 0.02 && px.every(q => q[3] > 0.05)) {
          const xs = px.map(q => q[0]), ys = px.map(q => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), arm = 22;
          ctx.globalAlpha = alpha;
          ctx.strokeStyle = rgba(C.ink, 1);
          ctx.lineWidth = 2.5;
          for (const [x, y, sx, sy] of [[x0, y0, 1, 1], [x1, y0, -1, 1], [x1, y1, -1, -1], [x0, y1, 1, -1]]) { path([[x + sx * arm, y], [x, y], [x, y + sy * arm]]); ctx.stroke(); }
          ctx.font = '700 11px ' + C.mono;
          const wide = ctx.measureText(stand.cam.name).width + 14;
          ctx.fillStyle = rgba(C.ink, 1);
          ctx.fillRect(x0 + 9, y0 + 9, wide, 20);
          ctx.fillStyle = '#ffe45c';
          ctx.textBaseline = 'middle';
          ctx.fillText(stand.cam.name, x0 + 16, y0 + 19.5);
          ctx.globalAlpha = 1;
          if (alpha > 0.3) finder = {x: x0 + 9 + wide / 2, y: y0 + 19, w: wide, h: 20};
        }
      }
    }
    let finder = null;   // the place of the name of the view in the frame, which no tag may cover

    /* A thin line ties each quantity to the place where it is measured, so that its tag can stand clear of the drawing. */
    let leaders = [];
    const hoverLook = {kind: 'hover', off: [0, 0]};   // the tag of the thing under the pointer
    function drawLeaders() {
      ctx.lineWidth = 1;
      leaders.forEach(item => {
        const tone = item.name ? C.ink : item.now > 0.5 ? C.accent : C.deep;
        path([item.a, item.b]);
        ctx.strokeStyle = rgba(tone, 0.55 * item.alpha);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(item.a[0], item.a[1], 2.2, 0, Math.PI * 2);
        ctx.fillStyle = rgba(tone, item.alpha);
        ctx.fill();
      });
    }

    /* The tags lie over the canvas, each at its offset from the place that it names. */
    function placeTags(scene, S, project) {
      leaders = [];
      /* the places that are taken in this frame: the caption, the name in the frame of the view, the tags so far */
      const taken = capBox ? [capBox] : [];
      if (finder) taken.push(finder);
      const put = (tag, node, alpha, now) => {
        const p = project(tag.at), w = tag.w || 64, h = tag.h || 24;
        if (p[3] < 0.7) { node.style.opacity = '0'; return; }   // the eye stands at this place
        const x = clamp(p[0] + tag.off[0], w / 2 + 6, width - w / 2 - 6);
        let y = clamp(p[1] + tag.off[1], h / 2 + 6, height - h / 2 - 6);
        /* A tag never covers another tag: where the moving view brings two together, the later one steps up or down.
           Two tags that share a place by design, one following the other, are left alone. */
        const twin = o => !!o.tag && ((!!o.tag.over && o.tag.over === tag.beat) || (!!tag.over && tag.over === o.tag.beat));
        const free = yy => !taken.some(o => !twin(o) && Math.abs(o.x - x) < (o.w + w) / 2 + 3 && Math.abs(o.y - yy) < (o.h + h) / 2 + 3);
        if (!free(y)) {
          for (let step = 4; step <= 140; step += 4) {
            if (y - step >= h / 2 + 6 && free(y - step)) { y -= step; break; }
            if (y + step <= height - h / 2 - 6 && free(y + step)) { y += step; break; }
          }
        }
        if (alpha > 0.3) taken.push({x, y, w, h, tag});
        const apart = Math.max(Math.abs(x - p[0]) - w / 2, Math.abs(y - p[1]) - h / 2);
        if (tag.kind === 'q' ? !tag.flat : tag.kind === 'name' && apart > 16) leaders.push({a: p, b: [x, y], alpha, now, name: tag.kind === 'name'});
        node.style.transform = `translate(${(x - w / 2).toFixed(1)}px,${(y - h / 2).toFixed(1)}px)`;
        node.style.opacity = alpha.toFixed(2);
        node.classList.toggle('is-now', now > 0.5);
      };
      scene.tags.forEach(tag => {
        const look = tagLook(tag, t, S);
        if (look.alpha <= 0.01) {
          if (tag.on) { tag.node.style.opacity = '0'; tag.on = false; }
          return;
        }
        tag.on = true;
        put(tag, tag.node, look.alpha, look.now);
      });
      // the name of the thing under the pointer, unless the question has put its name there already
      const shown = hover && scene.tags.some(tag => tag.kind === 'name' && tag.on && tag.ref === hover);
      if (hover && !shown) {
        if (hoverTag.textContent !== hover.name) { hoverTag.textContent = hover.name; hoverLook.w = hoverTag.offsetWidth; hoverLook.h = hoverTag.offsetHeight; }
        hoverLook.at = hover.corners ? hover.top : hover.pos;
        hoverLook.off = [0, -12 - (hoverLook.h || 24) / 2];
        put(hoverLook, hoverTag, 1, 0);
      } else hoverTag.style.opacity = '0';
    }

    /* The text side: the chips, the timer, the question, the lines of the console, the line of the state. */
    function paint(scene, S) {
      chips.forEach((chip, i) => { if (chip.on !== (i === cur)) { chip.on = i === cur; chip.setAttribute('aria-pressed', String(chip.on)); } });
      timerFill.style.transform = `scaleX(${clamp(t / scene.hold, 0, 1).toFixed(4)})`;
      scene.typedQuestion.show((t - scene.q0) / TYPE);
      scene.beats.forEach(beat => {
        const node = beat.node;
        if (beat.type === 'gt') {
          if (node.on !== (t >= beat.t0)) { node.on = t >= beat.t0; node.classList.toggle('is-on', node.on); }
          return;
        }
        const count = (t - beat.t0) / TYPE;
        node.keyText.show(count);
        node.valueText.show(count - node.keyText.size);
        if (node.done !== (t >= beat.t1)) { node.done = t >= beat.t1; node.classList.toggle('is-typed', node.done); }
        if (node.now !== (S.now === beat)) { node.now = S.now === beat; node.classList.toggle('is-now', node.now); }
      });
      const beats = scene.beats, closing = t >= beats[beats.length - 1].t0 && beats.length > 1;
      const follow = closing ? beats[beats.length - 2].node : S.now ? S.now.node : null;
      if (follow !== followed) { followed = follow; if (follow) reveal(follow); }
      let line = null;
      if (hover) line = hover.line;
      else for (const item of scene.reads) if (t >= item.t) line = item.line;
      setRead(line);
    }

    function render(still) {
      if (!width || !C) return;
      const scene = scenes[cur], S = stateAt(scene, t, still), project = projector(view);
      if (room3d) room3d.setView(view, focal * view.zoom);   // the same camera for the room and for the parts above it
      draw(scene, S, project);
      if (room3d) {
        const seconds = built || reduce.matches ? Infinity : entered === null ? 0 : (performance.now() - entered) / 1000;
        if (seconds !== Infinity && seconds >= room3d.enterTime) built = true;
        room3d.enter(built ? Infinity : seconds);
        room3d.walls(stepMs);
        room3d.render();
      }
      paint(scene, S);
      placeTags(scene, S, project);
      drawLeaders();
    }

    /* ---------- time ---------- */
    let raf = 0, last = 0, wake = 0, stepMs = 0, entered = null, built = false;   // the room builds itself when it comes into view
    const running = () => playing && inView && !reduce.matches;
    function request() { if (!raf) raf = requestAnimationFrame(frame); }
    /* After a click the frames go on for a moment, so that the short transitions of the console end with the drawing. */
    function nudge() { wake = performance.now() + 700; request(); }
    function syncToggle() {
      toggle.textContent = playing ? 'Pause' : 'Play';
      toggle.dataset.state = playing ? 'playing' : 'paused';
    }
    function select(i) {
      cur = i;
      scenes.forEach((scene, k) => {
        scene.lines.classList.toggle('is-on', k === i);
        scene.answer.classList.toggle('is-cur', k === i);
        if (k !== i) scene.tags.forEach(tag => { if (tag.on) { tag.node.style.opacity = '0'; tag.on = false; } });
      });
      stack.style.scrollBehavior = 'auto';   // the lines of the new question begin at their top, at once
      stack.scrollTop = 0;
      stack.style.scrollBehavior = '';
      followed = null;
      askLive.replaceChildren(scenes[i].typedQuestion);
      const chip = chips[i], left = chip.getBoundingClientRect().left - chipRow.getBoundingClientRect().left + chipRow.scrollLeft - (chipRow.clientWidth - chip.offsetWidth) / 2;
      if (chipRow.scrollWidth > chipRow.clientWidth + 1) chipRow.scrollTo({left: Math.max(0, left), behavior: reduce.matches ? 'auto' : 'smooth'});
      edges();
    }
    /* The view eases to the camera of the question at its time (poseOf). Without WebGL it eases to the viewpoint of
       the question and keeps turning slowly around it, as in ask.js. */
    function moveView(dt) {
      const still = reduce.matches, scene = scenes[cur];
      const base = !(began || still) ? WIDE : room3d ? poseOf(scene, t) : scene.view;
      let az = base.az + (still || room3d ? 0 : 0.16 * Math.sin(clock * 0.00026)), elevation = base.el;
      if (pointer && pointer.fine && !still && !(base.near > 0.02)) { az += (pointer.x / width - 0.5) * 0.24; elevation -= (pointer.y / height - 0.5) * 0.08; }
      const k = still || !dt ? 1 : 1 - Math.exp(-dt / (room3d ? 210 : 170));
      const gaps = [az - view.az, elevation - view.el, base.dist - view.dist, base.target[0] - view.target[0], base.target[1] - view.target[1], base.target[2] - view.target[2], (base.zoom || 1) - view.zoom];
      const settled = Math.max(...gaps.map(Math.abs)) < 0.0012;
      const step = settled ? 1 : k;
      view.az += gaps[0] * step;
      view.el += gaps[1] * step;
      view.dist += gaps[2] * step;
      for (let i = 0; i < 3; i++) view.target[i] += gaps[3 + i] * step;
      view.zoom += gaps[6] * step;
      return !settled;
    }
    function frame(time) {
      raf = 0;
      const dt = last ? Math.min(50, time - last) : 16;
      last = time;
      if (running()) {
        t += dt;
        clock += dt;
        const scene = scenes[cur];
        if (mode === 'auto' && t >= scene.total) { select((cur + 1) % scenes.length); t = 0; }
        else if (mode === 'hold' && t >= scene.hold) { t = scene.hold; playing = false; syncToggle(); }
      }
      const moving = moveView(dt);
      stepMs = dt;
      render(!running());
      stepMs = 0;
      const building = !!room3d && !built && entered !== null && !reduce.matches;   // the room still builds itself
      if (running() || moving || building || time < wake) request();
      else last = 0;
    }
    /* A chip: its question plays once and holds. */
    function go(i, hold) {
      select(i);
      began = true;
      mode = hold ? 'hold' : 'auto';
      t = reduce.matches ? scenes[i].hold : 0;
      playing = !reduce.matches;
      syncToggle();
      request();
    }
    /* A line of the console: its step shows and holds. */
    function jump(i, k) {
      if (i !== cur) select(i);
      began = true;
      mode = 'hold';
      t = scenes[i].beats[k].end - 1;
      playing = false;
      syncToggle();
      nudge();
    }
    toggle.addEventListener('click', () => {
      if (playing) playing = false;
      else {
        began = true;
        if (t >= scenes[cur].hold - 1) { select((cur + 1) % scenes.length); t = 0; }
        mode = 'auto';
        playing = true;
      }
      syncToggle();
      nudge();
    });

    /* ---------- the pointer, the size of the stage, coming into view ---------- */
    function point(event) {
      const box = canvas.getBoundingClientRect();
      pointer = {x: event.clientX - box.left, y: event.clientY - box.top, fine: event.pointerType !== 'touch'};
      request();
    }
    canvas.addEventListener('pointermove', event => { if (event.pointerType !== 'touch') point(event); });
    canvas.addEventListener('pointerdown', point);
    canvas.addEventListener('pointerleave', event => { if (event.pointerType !== 'touch') { pointer = null; request(); } });

    let capBox = null;   // the place of the caption of the stage, which no tag may cover
    function measure() {
      scenes.forEach(scene => scene.tags.forEach(tag => { tag.w = tag.node.offsetWidth; tag.h = tag.node.offsetHeight; }));
      hoverLook.w = hoverTag.offsetWidth;
      hoverLook.h = hoverTag.offsetHeight;
      capBox = {x: caption.offsetLeft + caption.offsetWidth / 2, y: caption.offsetTop + caption.offsetHeight / 2, w: caption.offsetWidth, h: caption.offsetHeight};
    }
    function resize() {
      const box = stage.getBoundingClientRect();
      if (!box.width || !box.height) return;
      width = box.width;
      height = box.height;
      ratio = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      if (room3d) room3d.setSize(width, height, ratio);
      focal = Math.min(width * 1.46, height * 1.6);
      compact = width < 480;
      followed = null;
      edges();
      readColours();
      measure();
      scenes.forEach(fit);
      scenes.forEach(standOf);
      moveView(0);
      render(!running());
      request();
    }
    function rest() {   // without motion: the finished state of the question
      if (reduce.matches) { began = true; playing = false; mode = 'hold'; t = scenes[cur].hold; }
      syncToggle();
      moveView(0);
      render(true);
      nudge();
    }

    select(0);
    resize();
    rest();
    if ('ResizeObserver' in window) new ResizeObserver(resize).observe(stage);
    else window.addEventListener('resize', resize);
    reduce.addEventListener('change', rest);
    if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', resize);   // the tags have their final width now
    const enter = seen => {
      inView = seen;
      if (seen && entered === null) entered = performance.now();
      if (seen && !began && !reduce.matches) { began = true; playing = true; mode = 'auto'; t = 0; syncToggle(); }
      request();
    };
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(entries => { const entry = entries[entries.length - 1]; enter(entry.isIntersecting && entry.intersectionRatio >= 0.2); }, {threshold: [0, 0.2, 0.5]}).observe(root);
    } else enter(true);

    /* For the check of a headless run (window.fxTest): the questions, the tab on show, its answer once it is shown. */
    window.FXAsk.state = () => ({questions: scenes.length, tab: scenes[cur].cls, answer: scenes[cur].answer.classList.contains('is-on') ? scenes[cur].gt : '', ms: Math.round(t), webgl: !!room3d, frames: room3d ? room3d.frames() : 0});
    /* For a check of the drawing: each quantity with its printed number and the number computed from the state. */
    root.moAsk = {
      source: fromPage ? 'page data' : 'copy in the script',
      sameAsCopy: !!flowLines && JSON.stringify(flowLines.map(line => [line[0], line[1].trim()])) === JSON.stringify(BOX.map(line => [line[0], line[1].trim()])),
      checks: i => scenes[i].cls + ' > ' + scenes[i].qty.map(q => {
        const m = scenes[i].plan.q[q.key];
        return q.key + ' ' + q.value + (m ? ' ~ ' + Math.round(m.value * 1e4) / 1e4 + (m.ok ? ' drawn' : ' NOT drawn') : ' ~ no rule, NOT drawn');
      }).join('; '),
      seek: (i, ms) => { select(i); began = true; built = true; mode = 'hold'; playing = false; t = Math.min(ms, scenes[i].hold); syncToggle(); moveView(0); nudge(); return scenes[i].cls + ' at ' + Math.round(t) + ' of ' + Math.round(scenes[i].hold) + ' ms'; },
      stand: i => { const s = scenes[i].stand; return s ? [s.t0, s.t1, s.t2, s.t3].map(Math.round).join(' ') + (s.cam ? ' ' + s.cam.name : ' standpoint') : 'orbit'; },   // the times of the flight of a question
      overlaps: () => {   // pairs of tags on show that cover each other, and tags that cover the caption
        const boxes = [...tagLayer.children].filter(node => Number(node.style.opacity) > 0.5).map(node => ({name: node.textContent, r: node.getBoundingClientRect()})), cap = caption.getBoundingClientRect(), out = [];
        const hit = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
        boxes.forEach((a, k) => { if (hit(a.r, cap)) out.push(a.name + ' x caption'); boxes.slice(k + 1).forEach(b => { if (hit(a.r, b.r)) out.push(a.name + ' x ' + b.name); }); });
        return boxes.length + ' tags, ' + (out.length ? out.join('; ') : 'none cover each other');
      },
      where: name => {   // the middle of a thing of the drawing, in the coordinates of the window
        const item = screen.find(entry => entry.ref.name === name), box = canvas.getBoundingClientRect();
        return item ? [0, 1].map(k => Math.round((k ? box.top : box.left) + item.pts.reduce((sum, p) => sum + p[k], 0) / item.pts.length)).join(',') : '';
      },
    };
  }

  const start = () => document.querySelectorAll('[data-motion-ask]').forEach(mount);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
