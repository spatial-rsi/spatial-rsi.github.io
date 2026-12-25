'use strict';
/* Ink diorama. The room of one scene state as a hand-inked paper model: flat fills with a darker tone on the faces
   that turn away from the light, an ink outline around every part, flat tinted shadows with a sharp edge, and a white
   card slab with a hard offset shadow like the cards of the page. Shared by the hero figure (fx-hero.js) and by Ask
   the scene (ask-fx.js). Needs window.THREE (three.js r160, classic build). Without WebGL the same parts are painted
   on a 2D canvas.

   Honest drawing: an object is built from the box that the scene state prints for it. The detail that the look adds
   (a mattress, door lines, legs, a frame) stays inside that box, and no object is added. y is up, the unit is the
   metre. */
(() => {
  const T = window.THREE;
  const PAL = {
    ink: '#0f141a', paper: '#f4f6f9', card: '#ffffff', wall: '#f7eed6', grid: '#cddaea', shadow: '#c8d0dc',
    accent: '#ff5a1f', tint: '#ffd3bd', marker: '#ffe45c', calm: '#9aa3b0',
    wood: '#c49a74', woodDark: '#9a6a4b', blue: '#a3bddb', cream: '#f8f2e4', white: '#ffffff', mint: '#bfdccf',
    ochre: '#dc9478', yellow: '#eecd80', pane: '#bccfdf', peach: '#f4cfb3', sage: '#d2e2c8',
  };
  /* The direction to the light. It is fixed to the room, so the tones and the shadows turn with the model. */
  const LIGHT = (() => { const v = [-0.7, 1, 0.12], n = Math.hypot(v[0], v[1], v[2]); return v.map(k => k / n); })();
  const FACES = [[0, 1, 2, 3], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7], [4, 5, 6, 7]];   // bottom, four sides, top
  const EDGES = [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]];
  const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
  const ease = k => { const x = clamp(k, 0, 1); return x * x * (3 - 2 * x); };
  const pop = k => { const x = clamp(k, 0, 1) - 1; return 1 + 2.70158 * x * x * x + 1.70158 * x * x; };   // from 0 to 1, a little past 1 on the way
  const hex = colour => [1, 3, 5].map(k => parseInt(colour.slice(k, k + 2), 16));
  const css = c => '#' + c.map(v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');

  /* The tone of a face: five flat steps, cooler and darker as the face turns away from the light. */
  function tone(colour, normal, soft) {
    const d = normal[0] * LIGHT[0] + normal[1] * LIGHT[1] + normal[2] * LIGHT[2];
    const k = 1 - (1 - (d > 0.7 ? 1 : d > 0.3 ? 0.93 : d > 0 ? 0.86 : d > -0.3 ? 0.78 : 0.7)) * (soft || 1), c = hex(colour);
    return css([c[0] * k, c[1] * k, c[2] * (k + (1 - k) * 0.3)]);
  }
  /* A box in the room: eight corners (the bottom four, then the top four) and the tones of its six faces. */
  function solid(centre, size, yaw, colour, more) {
    const c = Math.cos(yaw), s = Math.sin(yaw), ex = [c, 0, -s], ez = [s, 0, c], hx = size[0] / 2, hy = size[1] / 2, hz = size[2] / 2, corners = [];
    for (const dy of [-1, 1]) {
      for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) corners.push([centre[0] + dx * hx * ex[0] + dz * hz * ez[0], centre[1] + dy * hy, centre[2] + dx * hx * ex[2] + dz * hz * ez[2]]);
    }
    const normals = [[0, -1, 0], [-ez[0], 0, -ez[2]], ex, ez, [-ex[0], 0, -ex[2]], [0, 1, 0]];
    return Object.assign({corners, centre, normals, tones: normals.map(n => tone(colour, n, more && more.soft)), edges: true, cast: true}, more);
  }

  /* The parts of an object. x runs along size_x, z along size_z, the origin is the centre of the printed box, and
     every part lies inside that box. The side of +z is the front. */
  function partsOf(o) {
    const sx = o.size[0], sy = o.size[1], sz = o.size[2], yaw = o.yaw * Math.PI / 180, c = Math.cos(yaw), s = Math.sin(yaw);
    const kind = o.name.replace(/_\d+$/, ''), hx = sx / 2, hz = sz / 2, y0 = -sy / 2, y1 = sy / 2;
    const at = (x, y, z) => [o.centre[0] + x * c + z * s, o.centre[1] + y, o.centre[2] - x * s + z * c];
    const out = {solids: [], lines: []};
    const box = (xa, xb, ya, yb, za, zb, colour, more) => out.solids.push(solid(at((xa + xb) / 2, (ya + yb) / 2, (za + zb) / 2), [xb - xa, yb - ya, zb - za], yaw, colour, more));
    const line = (a, b) => out.lines.push([at(a[0], a[1], a[2]), at(b[0], b[1], b[2])]);
    const small = {edges: false, cast: false};
    if (kind === 'bed') {
      const base = sy * 0.42, soft = sy * 0.3, top = y0 + base + soft;
      box(-hx, hx, y0, y1, -hz, -hz + 0.07, PAL.woodDark);                                   // the headboard, at the end by the wall
      box(-hx, hx, y0, y0 + base, -hz + 0.07, hz, PAL.wood);                                 // the frame
      box(-hx + 0.04, hx - 0.04, y0 + base, top, -hz + 0.07, hz - 0.03, PAL.cream);          // the mattress
      box(-hx + 0.02, hx - 0.02, y0 + base + 0.04, top + 0.015, -hz + 0.66, hz - 0.015, PAL.blue);   // the blanket
      box(-sx * 0.31, sx * 0.31, top, top + 0.09, -hz + 0.13, -hz + 0.5, PAL.white);         // the pillow
    } else if (kind === 'chest of drawers') {
      const low = y0 + 0.05, front = hz - 0.02, step = (y1 - low) / 3;
      box(-hx + 0.03, hx - 0.03, y0, low, -hz + 0.02, hz - 0.05, PAL.woodDark);
      box(-hx, hx, low, y1, -hz, front, PAL.ochre);
      for (let k = 0; k < 3; k++) {
        if (k) line([-hx, low + step * k, front], [hx, low + step * k, front]);
        box(-0.07, 0.07, low + step * (k + 0.5) - 0.011, low + step * (k + 0.5) + 0.011, front, hz, PAL.ink, small);
      }
    } else if (kind === 'nightstand') {
      const low = y0 + 0.1, front = hz - 0.02, half = (y1 - low) / 2;
      for (const a of [-1, 1]) for (const b of [-1, 1]) box(a * (hx - 0.025) - 0.02, a * (hx - 0.025) + 0.02, y0, low, b * (hz - 0.045) - 0.02, b * (hz - 0.045) + 0.02, PAL.woodDark, {cast: false});
      box(-hx, hx, low, y1, -hz, front, PAL.yellow);
      line([-hx, low + half, front], [hx, low + half, front]);
      for (const k of [0.5, 1.5]) box(-0.03, 0.03, low + half * k - 0.012, low + half * k + 0.012, front, hz, PAL.ink, small);
    } else if (kind === 'wardrobe') {
      const low = y0 + 0.08, front = hz - 0.025;
      box(-hx + 0.04, hx - 0.04, y0, low, -hz + 0.02, hz - 0.07, PAL.woodDark);
      box(-hx, hx, low, y1, -hz, front, PAL.mint);
      for (const x of [-sx / 6, sx / 6]) line([x, low, front], [x, y1, front]);
      for (const x of [-sx / 6 - 0.07, sx / 6 - 0.07, sx / 6 + 0.07]) box(x - 0.014, x + 0.014, -0.02, 0.2, front, hz, PAL.ink, small);
    } else if (kind === 'window') {
      const bar = Math.min(0.06, sx / 5), off = {cast: false};
      box(-hx, hx, y1 - bar, y1, -hz, hz, PAL.wood, off);
      box(-hx, hx, y0, y0 + bar, -hz, hz, PAL.wood, off);
      box(-hx, -hx + bar, y0 + bar, y1 - bar, -hz, hz, PAL.wood, off);
      box(hx - bar, hx, y0 + bar, y1 - bar, -hz, hz, PAL.wood, off);
      box(-hx + bar, hx - bar, y0 + bar, y1 - bar, -hz * 0.2, hz * 0.2, PAL.pane, small);
      box(-0.02, 0.02, y0 + bar, y1 - bar, -hz * 0.55, hz * 0.55, PAL.wood, off);
      box(-hx + bar, hx - bar, -0.02, 0.02, -hz * 0.5, hz * 0.5, PAL.wood, off);
    } else if (kind === 'painting') {
      const edge = Math.min(0.05, sx / 6), off = {cast: false};
      box(-hx, hx, y0, y1, -hz, hz * 0.4, PAL.wood, off);
      box(-hx + edge, hx - edge, y0 + edge, y1 - edge, -hz * 0.5, hz, /_0$/.test(o.name) ? PAL.peach : PAL.sage, off);
    } else box(-hx, hx, y0, y1, -hz, hz, PAL.blue);
    if (o.centre[1] - sy / 2 > 0.3) out.solids.forEach(part => { part.cast = false; });   // an object on the wall throws no shadow on the floor
    return out;
  }

  /* The shadow of a box on the floor: the outline of its corners, moved away from the light, inside the room. */
  function hull(points) {
    const p = points.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]), lower = [], upper = [];
    const turn = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    for (const q of p) { while (lower.length >= 2 && turn(lower[lower.length - 2], lower[lower.length - 1], q) <= 0) lower.pop(); lower.push(q); }
    for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (upper.length >= 2 && turn(upper[upper.length - 2], upper[upper.length - 1], q) <= 0) upper.pop(); upper.push(q); }
    return lower.slice(0, -1).concat(upper.slice(0, -1));
  }
  function inside(poly, x0, x1, z0, z1) {
    const cut = (pts, keep, meet) => {
      const out = [];
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i], b = pts[(i + 1) % pts.length], ka = keep(a), kb = keep(b);
        if (ka) out.push(a);
        if (ka !== kb) out.push(meet(a, b));
      }
      return out;
    };
    const atX = x => (a, b) => [x, a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0])];
    const atZ = z => (a, b) => [a[0] + (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]), z];
    let p = cut(poly, q => q[0] >= x0, atX(x0));
    p = cut(p, q => q[0] <= x1, atX(x1));
    p = cut(p, q => q[1] >= z0, atZ(z0));
    return cut(p, q => q[1] <= z1, atZ(z1));
  }
  const shadowOf = (part, room) => inside(hull(part.corners.map(p => [p[0] - LIGHT[0] / LIGHT[1] * p[1], p[2] - LIGHT[2] / LIGHT[1] * p[1]])), -room.x, room.x, -room.z, room.z);

  /* The room itself: the slab under the floor and the four walls, which stand outside the printed extent. */
  const RIM = 0.16, THICK = 0.14, WALL = 0.07;
  const slabOf = room => solid([0, -THICK / 2, 0], [2 * (room.x + RIM), THICK, 2 * (room.z + RIM)], 0, PAL.card, {soft: 0.6});
  const wallsOf = room => [[-1, 0], [1, 0], [0, -1], [0, 1]].map(n => ({
    n,
    part: n[0] ? solid([n[0] * (room.x + WALL / 2), room.h / 2, 0], [WALL, room.h, 2 * (room.z + WALL)], 0, PAL.wall, {soft: 0.34}) : solid([0, room.h / 2, n[1] * (room.z + WALL / 2)], [2 * room.x, room.h, WALL], 0, PAL.wall, {soft: 0.34}),
  }));
  function gridOf(room) {
    const out = [];
    for (let x = Math.ceil(-room.x * 2) / 2; x <= room.x; x += 0.5) out.push([[x, 0, -room.z], [x, 0, room.z]]);
    for (let z = Math.ceil(-room.z * 2) / 2; z <= room.z; z += 0.5) out.push([[-room.x, 0, z], [room.x, 0, z]]);
    return out;
  }

  /* ---------- WebGL ---------- */
  let glState = null;
  function gl() {
    if (glState !== null) return glState;
    glState = false;
    if (T && !/(^|[#&])nogl($|&)/.test(location.hash)) {
      try { const probe = document.createElement('canvas'); glState = !!(probe.getContext('webgl2') || probe.getContext('webgl')); } catch (error) { glState = false; }
    }
    return glState;
  }
  const FACE_VS = 'attribute vec3 aColor;\nvarying vec3 vColor;\nvoid main() {\n  vColor = aColor;\n  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);\n}';
  const FACE_FS = 'uniform vec3 uTint;\nuniform float uMix;\nvarying vec3 vColor;\nvoid main() {\n  gl_FragColor = vec4(mix(vColor, uTint, uMix), 1.0);\n  #include <colorspace_fragment>\n}';
  /* An ink line of a constant width on the screen: each segment is a quad that the vertex shader widens. A segment
     that reaches behind the eye is cut at the near plane. */
  const LINE_VS = [
    'uniform vec2 uRes;', 'uniform float uWidth;', 'attribute vec3 aOther;', 'attribute vec2 aSide;',
    'void main() {',
    '  vec4 a = modelViewMatrix * vec4(position, 1.0);',
    '  vec4 b = modelViewMatrix * vec4(aOther, 1.0);',
    '  float cut = -0.06;',
    '  if (a.z > cut && b.z < cut) a = mix(a, b, (a.z - cut) / (a.z - b.z));',
    '  else if (b.z > cut && a.z < cut) b = mix(b, a, (b.z - cut) / (b.z - a.z));',
    '  vec4 ca = projectionMatrix * a;',
    '  vec4 cb = projectionMatrix * b;',
    '  vec2 d = (cb.xy / cb.w - ca.xy / ca.w) * uRes;',
    '  float l = length(d);',
    '  d = (l > 0.0001 ? d / l : vec2(1.0, 0.0)) * aSide.x;',
    '  vec2 n = vec2(-d.y, d.x) * aSide.y;',
    '  gl_Position = ca;',
    '  gl_Position.xy += (n - d * aSide.x) * uWidth / uRes * ca.w;',
    '  gl_Position.z -= 0.00002 * ca.w;',
    '}'].join('\n');
  const LINE_FS = 'uniform vec3 uColor;\nvoid main() {\n  gl_FragColor = vec4(uColor, 1.0);\n  #include <colorspace_fragment>\n}';

  function polyGeometry(polys, origin) {
    const pos = [], col = [], idx = [], c = new T.Color();
    polys.forEach(poly => {
      const n = pos.length / 3;
      c.set(poly.fill);
      poly.pts.forEach(p => { pos.push(p[0] - origin[0], p[1] - origin[1], p[2] - origin[2]); col.push(c.r, c.g, c.b); });
      for (let k = 1; k + 1 < poly.pts.length; k++) idx.push(n, n + k, n + k + 1);
    });
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('aColor', new T.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    return g;
  }
  function lineGeometry(segments, origin) {
    const pos = [], other = [], side = [], idx = [];
    segments.forEach(([p, q]) => {
      const n = pos.length / 3, a = [p[0] - origin[0], p[1] - origin[1], p[2] - origin[2]], b = [q[0] - origin[0], q[1] - origin[1], q[2] - origin[2]];
      pos.push(a[0], a[1], a[2], a[0], a[1], a[2], b[0], b[1], b[2], b[0], b[1], b[2]);
      other.push(b[0], b[1], b[2], b[0], b[1], b[2], a[0], a[1], a[2], a[0], a[1], a[2]);
      side.push(1, 1, 1, -1, -1, 1, -1, -1);
      idx.push(n, n + 1, n + 2, n + 2, n + 1, n + 3);
    });
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('aOther', new T.Float32BufferAttribute(other, 3));
    g.setAttribute('aSide', new T.Float32BufferAttribute(side, 2));
    g.setIndex(idx);
    return g;
  }
  const polysOf = solids => { const out = []; solids.forEach(part => FACES.forEach((face, k) => out.push({pts: face.map(i => part.corners[i]), fill: part.tones[k]}))); return out; };
  const edgesOf = solids => { const out = []; solids.forEach(part => { if (part.edges) EDGES.forEach(([a, b]) => out.push([part.corners[a], part.corners[b]])); }); return out; };
  /* The faces of a camera of the scene state: a small ink pyramid with a marker-yellow picture plane. */
  const viewPolys = v => v.base.map((corner, k) => ({pts: [v.pos, corner, v.base[(k + 1) % 4]], fill: k % 2 ? '#2a333e' : '#0f141a'})).concat([{pts: v.base, fill: PAL.marker}]);
  function viewLines(v) {
    const out = v.base.map(corner => [v.pos, corner]).concat(v.base.map((corner, k) => [corner, v.base[(k + 1) % 4]]));
    for (let y = v.pos[1] - 0.03; y > 0.05; y -= 0.11) out.push([[v.pos[0], y, v.pos[2]], [v.pos[0], Math.max(0.01, y - 0.055), v.pos[2]]]);   // the dashed line down to the floor
    return out;
  }

  function create(canvas, M, options) {
    if (!gl()) return null;
    const opt = Object.assign({speed: 1}, options);
    let renderer = null;
    try { renderer = new T.WebGLRenderer({canvas, antialias: true, alpha: true}); } catch (error) { return null; }
    renderer.setClearColor(0x000000, 0);
    renderer.autoClear = false;
    const R = M.room, scene = new T.Scene(), root = new T.Group(), under = new T.Scene(), underRoot = new T.Group(), pickRoot = new T.Group();
    const camera = new T.PerspectiveCamera(35, 4 / 3, 0.1, 90), ray = new T.Raycaster(), U = {res: {value: new T.Vector2(1, 1)}};
    const ink = new T.Color(PAL.ink), accent = new T.Color(PAL.accent), tint = new T.Color(PAL.tint), paper = new T.Color(PAL.card), calmInk = new T.Color(PAL.calm);
    [root, underRoot, pickRoot].forEach(group => { group.matrixAutoUpdate = false; });
    scene.add(root);
    under.add(underRoot);
    let W = 1, H = 1, lineW = 1.5, frames = 0, eye = [8, 5, 8], basis = null, focalNow = 1, look0 = [0, 0, 0];
    const xf = {m: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], t: [0, 0, 0], s: 1, k: 1, n: [1, 0, 0]};

    function makeNode(polys, segments, origin) {
      const group = new T.Group();
      const faceMat = new T.ShaderMaterial({uniforms: {uTint: {value: new T.Color(PAL.card)}, uMix: {value: 0}}, vertexShader: FACE_VS, fragmentShader: FACE_FS, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2});
      const lineMat = new T.ShaderMaterial({uniforms: {uRes: U.res, uWidth: {value: lineW}, uColor: {value: new T.Color(PAL.ink)}}, vertexShader: LINE_VS, fragmentShader: LINE_FS, side: T.DoubleSide});
      const face = new T.Mesh(polyGeometry(polys, origin), faceMat), line = new T.Mesh(lineGeometry(segments, origin), lineMat);
      face.frustumCulled = line.frustumCulled = false;
      group.add(face, line);
      group.position.set(origin[0], origin[1], origin[2]);
      return {group, faceMat, lineMat, origin, wide: 1};
    }

    /* the slab, its hard shadow on the page, the grid */
    const slabPart = slabOf(R), slab = makeNode(polysOf([slabPart]), edgesOf([slabPart]), [0, 0, 0]);
    root.add(slab.group);
    const underSlab = new T.Mesh(polyGeometry(polysOf([slabPart]), [0, 0, 0]), new T.MeshBasicMaterial({color: PAL.ink, side: T.DoubleSide}));
    underSlab.frustumCulled = false;
    underRoot.add(underSlab);
    const gridPos = [];
    gridOf(R).forEach(([a, b]) => gridPos.push(a[0], 0.004, a[2], b[0], 0.004, b[2]));
    const gridGeo = new T.BufferGeometry();
    gridGeo.setAttribute('position', new T.Float32BufferAttribute(gridPos, 3));
    const grid = new T.LineSegments(gridGeo, new T.LineBasicMaterial({color: PAL.grid, depthWrite: false}));
    grid.renderOrder = 2;
    grid.frustumCulled = false;
    root.add(grid);

    /* the walls: a wall that stands between the eye and the room sinks into the slab */
    const walls = wallsOf(R).map(w => {
      const origin = [w.part.centre[0], 0, w.part.centre[2]], node = makeNode(polysOf([w.part]), edgesOf([w.part]), origin);
      root.add(node.group);
      return {n: w.n, node, up: 1, rise: 1};
    });

    /* the objects with their shadows, and the cameras */
    const shadowMat = new T.MeshBasicMaterial({color: PAL.shadow, side: T.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2});
    const pickMat = new T.MeshBasicMaterial({side: T.DoubleSide});
    const things = new Map(), order = [];
    M.objects.forEach(o => {
      const parts = partsOf(o), origin = [o.centre[0], o.centre[1] - o.size[1] / 2, o.centre[2]];
      const node = makeNode(polysOf(parts.solids), edgesOf(parts.solids).concat(parts.lines), origin);
      root.add(node.group);
      let shadow = null;
      const pos = [], idx = [];
      parts.solids.forEach(part => {
        if (!part.cast) return;
        const poly = shadowOf(part, R), n = pos.length / 3;
        if (poly.length < 3) return;
        poly.forEach(p => pos.push(p[0] - origin[0], 0, p[1] - origin[2]));
        for (let k = 1; k + 1 < poly.length; k++) idx.push(n, n + k, n + k + 1);
      });
      if (idx.length) {
        const g = new T.BufferGeometry();
        g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
        g.setIndex(idx);
        shadow = new T.Mesh(g, shadowMat);
        shadow.position.set(origin[0], 0.002, origin[2]);
        shadow.renderOrder = 1;
        shadow.frustumCulled = false;
        root.add(shadow);
      }
      const pick = new T.Mesh(new T.BoxGeometry(o.size[0], o.size[1], o.size[2]), pickMat);
      pick.position.set(o.centre[0], o.centre[1], o.centre[2]);
      pick.rotation.y = o.yaw * Math.PI / 180;
      pick.userData.ref = o;
      pickRoot.add(pick);
      const thing = {ref: o, node, shadow, mounted: origin[1] > 0.3, wall: null, lit: 0, hover: 0, calm: 0};
      if (thing.mounted && opt.fold) {   // what hangs on a wall goes down with this wall
        let best = 0.35;
        walls.forEach(w => { const gap = (w.n[0] ? R.x : R.z) - (o.centre[0] * w.n[0] + o.centre[2] * w.n[1]); if (gap < best) { best = gap; thing.wall = w; } });
      }
      things.set(o, thing);
      order.push(thing);
    });
    M.views.forEach(v => {
      const node = makeNode(viewPolys(v), viewLines(v), v.pos);
      root.add(node.group);
      const foot = new T.Mesh(new T.CircleGeometry(0.05, 20), new T.MeshBasicMaterial({color: PAL.ink, side: T.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3}));
      foot.rotation.x = -Math.PI / 2;
      foot.position.set(v.pos[0], 0.005, v.pos[2]);
      foot.renderOrder = 3;
      root.add(foot);
      const pick = new T.Mesh(new T.SphereGeometry(0.3, 10, 8), pickMat);
      pick.position.set(v.pos[0] + v.f[0] * 0.24, v.pos[1] + v.f[1] * 0.24, v.pos[2] + v.f[2] * 0.24);
      pick.userData.ref = v;
      pickRoot.add(pick);
      const thing = {ref: v, node, foot, view: true, lit: 0, hover: 0, calm: 0, shown: 1};
      things.set(v, thing);
      order.push(thing);
    });
    const enterTime = (0.85 + 0.15 * order.length + 0.6) / opt.speed;

    function setSize(width, height, ratio) {
      W = Math.max(1, width);
      H = Math.max(1, height);
      renderer.setPixelRatio(ratio);
      renderer.setSize(W, H, false);
      U.res.value.set(W, H);
      lineW = clamp(W / 330, 1.25, 2);
      [slab].concat(walls.map(w => w.node)).forEach(node => { node.lineMat.uniforms.uWidth.value = lineW; });
      things.forEach(paint);
    }
    /* The eye stands at the distance dist from the target, in the direction az (about the up axis) and el (above
       the floor). focal is the focal length in pixels, so a point lands where project() puts it. */
    function setView(v, focal) {
      const ca = Math.cos(v.az), sa = Math.sin(v.az), ce = Math.cos(v.el), se = Math.sin(v.el);
      basis = {right: [sa, 0, -ca], up: [-ca * se, ce, -sa * se], forward: [-ce * ca, -se, -ce * sa]};
      eye = [v.target[0] + ce * ca * v.dist, v.target[1] + se * v.dist, v.target[2] + ce * sa * v.dist];
      look0 = v.target;
      focalNow = focal;
      camera.position.set(eye[0], eye[1], eye[2]);
      camera.lookAt(v.target[0], v.target[1], v.target[2]);
      camera.fov = 2 * Math.atan(H / 2 / focal) * 180 / Math.PI;
      camera.aspect = W / H;
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
    }
    function project(p) {
      const d = [p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]], along = v => d[0] * v[0] + d[1] * v[1] + d[2] * v[2];
      const raw = along(basis.forward), k = focalNow / Math.max(0.5, raw);
      return [W / 2 + along(basis.right) * k, H / 2 - along(basis.up) * k, Math.max(0.5, raw), raw];
    }
    /* The whole model, scaled by scale about the pivot and stretched by k along the level direction n: k = -1 is the
       mirror image. */
    function setTransform(scale, k, n, pivot) {
      const m = [0, 1, 2].map(i => [0, 1, 2].map(j => scale * ((i === j ? 1 : 0) + (k - 1) * n[i] * n[j])));
      const t = [0, 1, 2].map(i => pivot[i] - (m[i][0] * pivot[0] + m[i][1] * pivot[1] + m[i][2] * pivot[2]));
      Object.assign(xf, {m, t, s: scale, k, n, pivot});
      root.matrix.set(m[0][0], m[0][1], m[0][2], t[0], m[1][0], m[1][1], m[1][2], t[1], m[2][0], m[2][1], m[2][2], t[2], 0, 0, 0, 1);
      underRoot.matrix.copy(root.matrix);
      pickRoot.matrix.copy(root.matrix);
      root.matrixWorldNeedsUpdate = underRoot.matrixWorldNeedsUpdate = true;
    }
    const toWorld = p => [0, 1, 2].map(i => xf.m[i][0] * p[0] + xf.m[i][1] * p[1] + xf.m[i][2] * p[2] + xf.t[i]);
    /* The eye in the coordinates of the model. */
    function eyeModel() {
      const k = Math.abs(xf.k) < 0.05 ? 0.05 : xf.k, d = [0, 1, 2].map(i => (eye[i] - xf.t[i]) / xf.s), along = d[0] * xf.n[0] + d[1] * xf.n[1] + d[2] * xf.n[2];
      return d.map((v, i) => v + (1 / k - 1) * along * xf.n[i]);
    }
    function wallsTo(dt) {
      const e = eyeModel(), step = dt ? 1 - Math.exp(-dt / 150) : 1, over = 0.35 * Math.max(0, e[1] - R.h);   // an eye above the walls looks down over the wall below it
      walls.forEach(w => {
        const inside = (w.n[0] ? R.x : R.z) - (e[0] * w.n[0] + e[2] * w.n[1]);
        w.up += (ease((inside - over) / 1.2) - w.up) * step;
        w.node.group.scale.y = Math.max(0.001, w.rise * (0.035 + 0.965 * w.up));
        w.node.group.visible = w.rise > 0.001;
      });
      things.forEach(thing => {   // a window or a painting sinks with its wall (enter() has set the scale of this frame)
        if (!thing.wall) return;
        const f = 0.035 + 0.965 * thing.wall.up, group = thing.node.group;
        group.scale.y = group.scale.x * f;
        group.position.y = thing.node.origin[1] * f;
        if (f < 0.12) group.visible = false;
      });
      things.forEach(thing => {   // a camera that the eye stands in does not hide the view
        if (!thing.view) return;
        const far = Math.hypot(e[0] - thing.ref.pos[0], e[1] - thing.ref.pos[1], e[2] - thing.ref.pos[2]) > 0.9;
        thing.node.group.visible = far && thing.shown > 0;
        thing.foot.visible = thing.shown > 0;
      });
    }
    /* The entrance: the slab, the walls, then the objects settle one after the other. p is the time in seconds. */
    function enter(seconds) {
      const done = seconds === Infinity, p = done ? 0 : seconds * opt.speed;
      const s = done ? 1 : Math.max(0.001, pop(p / 0.5));
      slab.group.scale.setScalar(s);
      underSlab.scale.setScalar(s);
      grid.visible = done || p > 0.42;
      walls.forEach((w, i) => { w.rise = done ? 1 : ease((p - 0.32 - 0.1 * i) / 0.45); });
      order.forEach((thing, i) => {
        const k = done ? 1 : clamp((p - 0.85 - 0.15 * i) / 0.6, 0, 1), group = thing.node.group, o = thing.node.origin;
        if (thing.view) {
          thing.shown = k;
          group.scale.setScalar(Math.max(0.001, pop(k)));
          thing.foot.scale.setScalar(Math.max(0.001, ease(k * 2)));
          return;
        }
        group.visible = k > 0;
        if (thing.shadow) { thing.shadow.visible = k > 0; thing.shadow.scale.setScalar(Math.max(0.001, ease(k / 0.6))); }
        if (thing.mounted) { group.scale.setScalar(Math.max(0.001, pop(k))); return; }
        const fall = k < 0.6 ? 0.8 * (1 - (k / 0.6) * (k / 0.6)) : 0.07 * Math.sin(Math.PI * (k - 0.6) / 0.4) * (1 - (k - 0.6) / 0.4);
        group.position.y = o[1] + fall;
        group.scale.setScalar(0.86 + 0.14 * Math.min(1, k / 0.6));
      });
    }
    /* How a thing looks: lit by the question or by the pointer (orange ink, a warm fill), or calm beside what is lit. */
    function paint(thing) {
      const warm = Math.max(thing.lit, thing.hover * 0.9), calm = warm > 0.01 ? 0 : thing.calm, node = thing.node;
      node.lineMat.uniforms.uColor.value.copy(ink).lerp(calmInk, calm * 0.8).lerp(accent, warm);
      node.lineMat.uniforms.uWidth.value = lineW * (1 + 0.6 * warm);
      node.faceMat.uniforms.uTint.value.copy(warm > 0.01 ? (thing.view ? accent : tint) : paper);
      node.faceMat.uniforms.uMix.value = warm > 0.01 ? (thing.view ? 0.62 : 0.24) * warm : 0.42 * calm;   // an object keeps its own colour when it is lit
    }
    function look(ref, state) {
      const thing = things.get(ref);
      if (!thing) return;
      thing.lit = state.lit || 0;
      thing.hover = state.hover || 0;
      thing.calm = state.calm || 0;
      paint(thing);
    }
    function pick(x, y) {
      pickRoot.updateMatrixWorld(true);
      ray.setFromCamera(new T.Vector2(x / W * 2 - 1, 1 - y / H * 2), camera);
      for (const hit of ray.intersectObjects(pickRoot.children, false)) {
        const ref = hit.object.userData.ref, thing = things.get(ref);
        if (!(thing && thing.wall && thing.wall.up < 0.5)) return ref;   // what went down with its wall cannot be pointed at
      }
      return null;
    }
    function render() {
      const shift = Math.max(4, Math.round(W * 0.011));
      renderer.setViewport(0, 0, W, H);
      renderer.clear();
      renderer.setViewport(shift, -shift, W, H);   // the hard shadow of the slab: its ink shape, moved right and down on the page
      renderer.render(under, camera);
      renderer.clearDepth();
      renderer.setViewport(0, 0, W, H);
      renderer.render(scene, camera);
      frames++;
    }
    setTransform(1, 1, [1, 0, 0], [0, 0, 0]);
    return {setSize, setView, project, setTransform, toWorld, eyeModel, walls: wallsTo, enter, look, pick, render, enterTime, frames: () => frames, eye: () => eye};
  }

  /* ---------- without WebGL: the same parts as a still painting on a 2D canvas ---------- */
  function paint2d(ctx, M, project, eye) {
    const R = M.room, far = [];
    const quad = (pts, fill, stroke, line) => {
      ctx.beginPath();
      pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
      ctx.closePath();
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = line || 1.3; ctx.stroke(); }
    };
    const faces = (part, list, rank) => FACES.forEach((face, k) => {
      const c = face.reduce((sum, i) => [sum[0] + part.corners[i][0] / 4, sum[1] + part.corners[i][1] / 4, sum[2] + part.corners[i][2] / 4], [0, 0, 0]), n = part.normals[k];
      if ((eye[0] - c[0]) * n[0] + (eye[1] - c[1]) * n[1] + (eye[2] - c[2]) * n[2] <= 0) return;
      list.push({pts: face.map(i => project(part.corners[i])), fill: part.tones[k], rank, stroke: part.edges});
    });
    ctx.lineJoin = 'round';
    const slab = slabOf(R), shadow = [], base = [];
    faces(slab, base, 0);
    base.forEach(face => quad(face.pts.map(p => [p[0] + 6, p[1] + 6]), PAL.ink, null));
    base.forEach(face => quad(face.pts, face.fill, PAL.ink, 1.6));
    ctx.strokeStyle = PAL.grid;
    ctx.lineWidth = 1;
    gridOf(R).forEach(([a, b]) => { const p = project(a), q = project(b); ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke(); });
    wallsOf(R).forEach(w => { if ((w.n[0] ? R.x : R.z) - (eye[0] * w.n[0] + eye[2] * w.n[1]) > 0.4) faces(w.part, far, 0); });
    far.forEach(face => quad(face.pts, face.fill, PAL.ink, 1.4));
    const list = [];
    M.objects.forEach(o => partsOf(o).solids.forEach(part => {
      if (part.cast) shadow.push(shadowOf(part, R));
      faces(part, list, project(part.centre)[2]);
    }));
    shadow.forEach(poly => { if (poly.length > 2) quad(poly.map(p => project([p[0], 0, p[1]])), PAL.shadow, null); });
    M.views.forEach(v => viewPolys(v).forEach(poly => list.push({pts: poly.pts.map(project), fill: poly.fill, rank: project(v.pos)[2] - 0.01, stroke: true})));
    list.sort((a, b) => b.rank - a.rank).forEach(face => quad(face.pts, face.fill, face.stroke ? PAL.ink : null, 1.3));
  }

  /* The errors of the page, for the check of a headless run. */
  const errors = [];
  window.addEventListener('error', event => { errors.push(String(event.message || event.type).slice(0, 160)); });
  window.FXRoom = {gl, create, paint2d, PAL, errors, clamp, ease};
})();
