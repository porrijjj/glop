/* How each kind of file looks, small on a card and full size, and how to point at a spot in it.
   A spot is saved as shares of a picture, seconds, or a place on a 3D surface. See comments.schema.json. */
glop.extend((add, glop) => {
'use strict';
const { el, icon, still } = glop;

/* ---------- shared pieces ---------- */

let playing = null; // one thing plays at a time
const claim = player => { if (playing && playing !== player) playing.pause(); playing = player; };

const pin = (s, state, style) => el('button', { type: 'button', class: 'pin' + (s.id === state.focus ? ' on' : '') + (s.done ? ' done' : ''), style, title: s.text, onclick: e => { e.stopPropagation(); state.onspot?.(s.id); } }, String(s.n));

/* A time bar: drag to move, or while pointing, click a moment or drag a stretch. */
function timebar(seek, peaks) {
  const fill = el('i', { class: 'played' }), range = el('i', { class: 'range', hidden: true }), marks = el('div', { class: 'marks' });
  const bars = peaks ? el('div', { class: 'wave' }, peaks.map(p => el('i', { style: `height:${Math.max(3, p * 100)}%` }))) : null;
  const node = el('div', { class: 'timebar' + (peaks ? ' tall' : ''), role: 'slider', tabindex: 0, 'aria-label': 'Time', 'aria-valuemin': 0 }, bars, fill, range, marks);
  let state = {}, length = 0, from = null;
  const at = e => { const r = node.getBoundingClientRect(); return Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * length; };
  const draw = (a, b) => { range.hidden = false; range.style.left = a / length * 100 + '%'; range.style.width = Math.max(0.3, (b - a) / length * 100) + '%'; };
  node.onpointerdown = e => { if (!length || e.target.closest('.pin')) return; node.setPointerCapture(e.pointerId); from = at(e); state.picking ? draw(from, from) : seek(from); };
  node.onpointermove = e => { if (from == null) return; const t = at(e); state.picking ? draw(Math.min(from, t), Math.max(from, t)) : seek(t); };
  node.onpointerup = e => {
    if (from == null) return;
    const t = at(e), a = Math.min(from, t), b = Math.max(from, t); from = null;
    if (state.picking) { range.hidden = true; const wide = b - a > length * 0.01; state.onpick({ time: round(wide ? a : t), ...(wide ? { until: round(b) } : {}) }); }
  };
  node.onkeydown = e => { const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (step && length) { e.preventDefault(); seek(Math.max(0, Math.min(length, (+node.getAttribute('aria-valuenow') || 0) + step * length / 50))); } };
  return {
    node,
    time(t, total) {
      if (total !== length) { length = total || 0; node.setAttribute('aria-valuemax', length); this.update(state); }
      node.setAttribute('aria-valuenow', t.toFixed(2)); node.setAttribute('aria-valuetext', glop.clock(t));
      fill.style.width = length ? t / length * 100 + '%' : 0;
      if (bars) { const n = length ? t / length * bars.children.length : 0; [...bars.children].forEach((b, i) => b.classList.toggle('on', i < n)); }
    },
    update(s) {
      state = s; node.classList.toggle('picking', !!s.picking);
      marks.replaceChildren(...(!length ? [] : (s.spots || []).filter(x => x.spot?.time != null).flatMap(x => [
        x.spot.until ? el('i', { class: 'stretch', style: `left:${x.spot.time / length * 100}%;width:${(x.spot.until - x.spot.time) / length * 100}%` }) : null,
        pin(x, s, `left:${x.spot.time / length * 100}%`)]).filter(Boolean)));
    },
  };
}
const round = n => Math.round(n * 1000) / 1000;

/* A picture that cannot be drawn says so instead of showing the browser's broken sign. */
const careful = (img, node, words) => {
  const note = el('span', { class: 'none', hidden: true }, words); node.append(note);
  img.addEventListener('error', () => { note.hidden = false; img.hidden = true; }); img.addEventListener('load', () => { img.hidden = false; note.hidden = true; });
  return img;
};

/* Pins and boxes over a picture. */
function picture(content, when) {
  const layer = el('div', { class: 'layer' }), draft = el('i', { class: 'box draft', hidden: true }), node = el('div', { class: 'picture' }, content, layer, draft);
  let state = {}, from = null;
  const at = e => { const r = node.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height].map(n => Math.max(0, Math.min(1, n))); };
  const box = ([a, b], [c, d]) => [Math.min(a, c), Math.min(b, d), Math.abs(a - c), Math.abs(b - d)];
  const place = b => `left:${b[0] * 100}%;top:${b[1] * 100}%;width:${b[2] * 100}%;height:${b[3] * 100}%`;
  layer.onpointerdown = e => { if (!state.picking || e.target !== layer) return; layer.setPointerCapture(e.pointerId); from = at(e); };
  layer.onpointermove = e => { if (from) { draft.hidden = false; draft.style = place(box(from, at(e))); } };
  layer.onpointerup = e => {
    if (!from) return;
    let b = box(from, at(e)); draft.hidden = true;
    if (b[2] < 0.01 && b[3] < 0.01) b = [from[0], from[1], 0, 0];
    from = null; state.onpick({ ...(when ? { time: round(when()) } : {}), box: b.map(round) });
  };
  const update = s => {
    state = s; layer.classList.toggle('picking', !!s.picking);
    const t = when?.();
    layer.replaceChildren(...(s.spots || []).filter(x => x.spot?.box && (t == null || x.id === s.focus && Math.abs(t - x.spot.time) < 0.6 || t >= x.spot.time - 0.4 && t <= (x.spot.until ?? x.spot.time) + 0.4)).flatMap(x => [
      x.spot.box[2] || x.spot.box[3] ? el('i', { class: 'box' + (x.id === s.focus ? ' on' : ''), style: place(x.spot.box) }) : null,
      pin(x, s, `left:${x.spot.box[0] * 100}%;top:${x.spot.box[1] * 100}%`)]).filter(Boolean));
  };
  return { node, update };
}

/* ---------- 3D ---------- */

const waiting = new Map(), kept = new Map();
glop.bytes = async (id, text) => {
  const job = waiting.get(id);
  waiting.delete(id);
  try {
    const raw = Uint8Array.from(atob(text), c => c.charCodeAt(0));
    job?.done(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  } catch (e) { job?.fail(e); }
};
function bytes(m) {
  const id = m.sha256.slice(0, 24);
  if (!kept.has(id)) {
    kept.set(id, new Promise((done, fail) => { waiting.set(id, { done, fail }); glop.script(m.src.replace('dashboard/', '')).catch(fail); }));
    kept.get(id).catch(() => kept.delete(id));
    if (kept.size > 8) kept.delete(kept.keys().next().value);
  }
  return kept.get(id);
}
let library;
const three = () => library ??= glop.script('app/vendor/three.js').then(() => window.THREE);
async function scene(m) {
  const T = await three(), gltf = await new T.GLTFLoader().parseAsync((await bytes(m)).slice(0), '');
  gltf.scene.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.userData.own = o.material; } });
  return { T, model: gltf.scene, clips: gltf.animations };
}
const throwAway = model => model.traverse(o => { o.geometry?.dispose(); for (const x of [o.userData?.own].flat()) { if (!x) continue; for (const v of Object.values(x)) if (v?.isTexture) v.dispose(); x.dispose(); } });
function studio(T, renderer) {
  const s = new T.Scene(), room = new T.PMREMGenerator(renderer), sun = new T.DirectionalLight(0xffffff, 2.2);
  s.environment = room.fromScene(new T.RoomEnvironment(), 0.04).texture; s.environmentIntensity = 0.55; room.dispose();
  const floor = new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShadowMaterial({ opacity: 0.2 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 6; s.add(sun, sun.target, floor);
  const lines = new T.GridHelper(1, 20, 0x66707a, 0x66707a); lines.material.transparent = true; lines.material.opacity = 0.35; lines.visible = false; s.add(lines);
  return { s, grid: () => lines.visible = !lines.visible, frame(model, camera) {
    const box = new T.Box3().setFromObject(model), ball = box.getBoundingSphere(new T.Sphere()), r = ball.radius || 1;
    floor.position.set(ball.center.x, box.min.y - r * 0.002, ball.center.z); floor.scale.setScalar(r * 14); lines.position.copy(floor.position); lines.scale.setScalar(r * 5);
    sun.position.copy(ball.center).add(new T.Vector3(1.4, 2.4, 1.6).multiplyScalar(r)); sun.target.position.copy(ball.center);
    Object.assign(sun.shadow.camera, { left: -r * 1.6, right: r * 1.6, top: r * 1.6, bottom: -r * 1.6, near: r * 0.1, far: r * 7 }); sun.shadow.camera.updateProjectionMatrix(); sun.shadow.normalBias = r * 0.01;
    const wide = Math.min(1, camera.aspect), d = r / Math.sin(camera.fov * Math.PI / 360) / wide * 0.95;
    camera.near = d / 200; camera.far = d * 40; camera.updateProjectionMatrix();
    camera.position.copy(ball.center).add(new T.Vector3(0.62, 0.34, 1).normalize().multiplyScalar(d)); camera.lookAt(ball.center);
    return ball;
  } };
}
const painter = (T, canvas) => { const r = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: !canvas }); r.toneMapping = T.ACESFilmicToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; return r; };

/* Small pictures share one painter, because a browser allows only a few. */
let small, line = Promise.resolve();
const pictures = new Map();
const shot = m => {
  if (!pictures.has(m.sha256)) pictures.set(m.sha256, line = line.catch(() => {}).then(async () => {
    const { T, model } = await scene(m);
    small ??= (() => { const r = painter(T); r.setSize(480, 320); return { r, ...studio(T, r) }; })();
    const camera = new T.PerspectiveCamera(32, 1.5);
    small.s.add(model); small.frame(model, camera); small.r.render(small.s, camera); small.s.remove(model);
    const c = Object.assign(document.createElement('canvas'), { width: 480, height: 320 });
    c.getContext('2d').drawImage(small.r.domElement, 0, 0); throwAway(model);
    return c;
  }));
  return pictures.get(m.sha256);
};

const linked = new Map(); // viewers that turn together
function viewer(node, state) {
  const canvas = el('canvas', { 'aria-label': 'Model. Drag to turn, scroll to zoom', tabindex: 0 }), layer = el('div', { class: 'layer free' }), note = el('p', { class: 'loading' }, 'Loading'), tools = el('div', { class: 'tools' });
  const surface = el('select', { 'aria-label': 'Surface', onchange: () => paint(surface.value) }, ['Clay', 'Materials', 'Wireframe'].map(s => el('option', { value: s }, s)));
  const clips = el('select', { 'aria-label': 'Movement', hidden: true, onchange: () => choose(clips.value) }), play = el('button', { type: 'button', class: 'plain', hidden: true, 'aria-label': 'Play', onclick: () => toggle() }, icon('play'));
  const bar = timebar(t => { pause(); seek(t); });
  bar.node.hidden = true;
  const tool = (name, label, run) => el('button', { type: 'button', class: 'plain', title: label, 'aria-label': label, onclick: run }, icon(name));
  const light = el('input', { type: 'range', min: 25, max: 92, value: 76, 'aria-label': 'Background light', oninput: () => canvas.parentNode.style.setProperty('--tone', light.value + '%') });
  const grid = tool('grid', 'Grid', () => { if (!set) return; const on = set.grid(); grid.setAttribute('aria-pressed', on); need = true; });
  tools.append(play, clips, el('span', { class: 'push' }), el('label', { class: 'light' }, icon('sun'), light), grid, tool('reset', 'Show all of it', () => { if (now) reset(); }), surface,
    tool('full', 'Full screen', () => document.fullscreenElement ? document.exitFullscreen() : node.requestFullscreen()));
  node.append(tools, el('div', { class: 'stage' }, canvas, layer, note), bar.node);
  let T, renderer, controls, camera, set, now, mixer, action, running = false, clock, ended = false, need = true, ball, focus, told = 0, clay, wire, quiet = false;
  const others = () => [...linked.get(state.link) || []].filter(v => v !== me);
  const reset = () => {
    quiet = true; ball = set.frame(now.model, camera); controls.target.copy(ball.center); controls.update(); quiet = false;
    const big = others().reduce((a, v) => v.size() > a.size() ? v : a, me); // models shown together share the view of the biggest
    big.lead();
  };
  const paint = how => { surface.value = how; now?.model.traverse(o => { if (o.isMesh) o.material = how === 'Clay' ? clay : how === 'Wireframe' ? wire : o.userData.own; }); need = true; };
  const seek = t => { if (!action) return; action.time = t; mixer.update(0); bar.time(t, action.getClip().duration); need = true; };
  const pause = () => { running = false; play.replaceChildren(icon('play')); play.setAttribute('aria-label', 'Play'); };
  const toggle = () => { if (running) return pause(); running = true; clock = performance.now(); play.replaceChildren(icon('pause')); play.setAttribute('aria-label', 'Pause'); };
  const choose = name => { mixer.stopAllAction(); action = mixer.clipAction(now.clips.find(c => c.name === name)); action.play(); seek(0); };
  async function show(m) {
    const turn = ++told;
    try {
      const next = await scene(m);
      if (ended || turn !== told) return throwAway(next.model);
      if (!renderer) {
        T = next.T; renderer = painter(T, canvas); set = studio(T, renderer); camera = new T.PerspectiveCamera(32, 1.5); controls = new T.OrbitControls(camera, canvas);
        clay = new T.MeshStandardMaterial({ color: 0xd9c8b2, roughness: 0.82, side: T.DoubleSide }); wire = new T.MeshBasicMaterial({ color: 0x26323d, wireframe: true });
        controls.addEventListener('change', () => { need = true; if (!quiet) me.tell(); });
        size.observe(canvas.parentNode); loop();
      }
      const first = !now;
      if (now) { set.s.remove(now.model); throwAway(now.model); }
      now = next; set.s.add(now.model); paint(surface.value);
      if (first) { fit(); reset(); }
      mixer = new T.AnimationMixer(now.model); action = null; pause();
      const has = now.clips.length > 0;
      clips.hidden = play.hidden = bar.node.hidden = !has; clips.replaceChildren(...now.clips.map(c => el('option', { value: c.name }, c.name || 'Movement')));
      if (has) choose(now.clips[0].name);
      note.hidden = true; update(state);
    } catch (e) { if (turn === told) { note.hidden = false; note.textContent = 'This model could not be opened. ' + e.message; } }
  }
  const fit = () => { const w = canvas.parentNode.clientWidth, h = canvas.parentNode.clientHeight; if (!w || !h) return; renderer.setPixelRatio(Math.min(2, devicePixelRatio)); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); need = true; };
  const size = new ResizeObserver(() => renderer && fit());
  function pins() {
    const v = new T.Vector3();
    for (const p of layer.children) {
      if (action && p._spot.time != null && Math.abs(action.time - p._spot.time) > 0.12) { p.hidden = true; continue; } // it is about another moment
      v.fromArray(p._spot.position); const far = v.distanceTo(camera.position), way = v.clone().sub(camera.position).normalize(), hit = new T.Raycaster(camera.position, way).intersectObject(now.model, true)[0];
      v.project(camera); p.style.left = (v.x + 1) * 50 + '%'; p.style.top = (1 - v.y) * 50 + '%'; p.hidden = v.z > 1; p.classList.toggle('behind', !!hit && hit.distance < far - ball.radius * 0.02);
    }
  }
  function loop() {
    if (ended) return;
    requestAnimationFrame(loop);
    if (running && action) { const t = performance.now(), long = action.getClip().duration; seek((action.time + (t - clock) / 1000) % long); clock = t; }
    if (!need || !now) return;
    need = false; renderer.render(set.s, camera); if (layer.children.length) pins();
  }
  let down;
  canvas.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; });
  canvas.addEventListener('pointerup', e => {
    if (!state.picking || !now || !down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 4) return;
    const r = canvas.getBoundingClientRect(), ray = new T.Raycaster();
    ray.setFromCamera(new T.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), camera);
    const hit = ray.intersectObject(now.model, true)[0];
    if (!hit) return;
    let o = hit.object; while (o && !o.name) o = o.parent;
    const three = v => v.toArray().map(n => Number(n.toPrecision(5)));
    state.onpick({ position: three(hit.point), ...(o ? { object: o.name } : {}), camera: { position: three(camera.position), target: three(controls.target) }, ...(action ? { time: round(action.time), ...(clips.value ? { clip: clips.value } : {}) } : {}) });
  });
  function update(s) {
    const moved = s.m.sha256 !== state.m.sha256, was = state.link;
    state = s;
    if (was !== s.link) { linked.get(was)?.delete(me); join(); }
    if (moved) return show(s.m);
    if (!now) return;
    canvas.classList.toggle('picking', !!s.picking); bar.update(s);
    layer.replaceChildren(...(s.spots || []).filter(x => x.spot?.position).map(x => { const p = pin(x, s, ''); p._spot = x.spot; return p; }));
    if (s.focus !== focus) {
      focus = s.focus; const spot = s.spots?.find(x => x.id === focus)?.spot;
      if (spot?.camera) { camera.position.fromArray(spot.camera.position); controls.target.fromArray(spot.camera.target); controls.update(); }
      if (spot?.time != null && action) { pause(); if (spot.clip && spot.clip !== clips.value && now.clips.some(c => c.name === spot.clip)) { clips.value = spot.clip; choose(spot.clip); } seek(spot.time); }
    }
    need = true;
  }
  const me = { size: () => ball?.radius || 0, tell() { for (const v of others()) v.follow(camera, controls.target); },
    lead() { if (this === me && ball) { quiet = true; ball = set.frame(now.model, camera); controls.target.copy(ball.center); controls.update(); quiet = false; me.tell(); } }, follow(c, target) { if (!camera) return; quiet = true; camera.position.copy(c.position); controls.target.copy(target); controls.update(); quiet = false; } };
  const join = () => { if (state.link) { if (!linked.has(state.link)) linked.set(state.link, new Set()); linked.get(state.link).add(me); } };
  join(); show(state.m);
  return { update, end() { ended = true; linked.get(state.link)?.delete(me); size.disconnect(); controls?.dispose(); if (now) throwAway(now.model); renderer?.dispose(); renderer?.forceContextLoss(); } };
}

/* ---------- sound and video ---------- */

function player(node, state, media, extra) {
  const button = el('button', { type: 'button', class: 'plain play', 'aria-label': 'Play', onclick: () => media.paused ? media.play() : media.pause() }, icon('play')), clock = el('span', { class: 'clock' });
  const bar = timebar(t => { media.currentTime = t; }, state.m.peaks || (media.nodeName === 'AUDIO' ? Array(60).fill(0.25) : null));
  let focus, ended = false, again = () => {};
  const tick = () => { const long = Number.isFinite(media.duration) ? media.duration : state.m.seconds || 0; bar.time(media.currentTime, long); clock.textContent = `${glop.clock(media.currentTime)} / ${glop.clock(long)}`; again(); };
  const loop = () => { if (ended || media.paused) return; tick(); requestAnimationFrame(loop); };
  media.onplay = () => { claim(media); button.replaceChildren(icon('pause')); button.setAttribute('aria-label', 'Pause'); loop(); };
  media.onpause = () => { button.replaceChildren(icon('play')); button.setAttribute('aria-label', 'Play'); tick(); };
  media.onseeked = tick;
  /* Some recorders leave the length out. Jumping past the end makes the browser work it out. */
  media.onloadedmetadata = () => { if (media.duration === Infinity) { media.ondurationchange = () => { if (Number.isFinite(media.duration)) { media.ondurationchange = null; media.currentTime = 0; } }; media.currentTime = 1e7; } tick(); };
  media.onerror = () => { clock.textContent = 'This browser cannot play it'; };
  node.append(...extra ? [extra.node] : [], el('div', { class: 'controls' }, button, bar.node, clock));
  again = () => extra?.update(state);
  const update = s => {
    if (s.m.sha256 !== state.m.sha256) { const t = media.currentTime; media.src = s.m.src; media.currentTime = t; }
    state = s; bar.update(s); extra?.update(s);
    if (s.focus !== focus) { focus = s.focus; const spot = s.spots?.find(x => x.id === focus)?.spot; if (spot?.time != null) { media.pause(); media.currentTime = spot.time; } }
  };
  tick(); update(state);
  return { update, end() { ended = true; media.pause(); media.removeAttribute('src'); media.load(); if (playing === media) playing = null; } };
}

/* ---------- full size ---------- */

const FULL = {
  image: (node, state) => { const img = el('img', { src: state.m.src, alt: state.m.name }), p = picture(img); node.append(p.node); careful(img, node, 'This picture is damaged and cannot be shown.'); p.update(state); return { update(s) { if (s.m.src !== state.m.src) img.src = s.m.src; state = s; p.update(s); } }; },
  video: (node, state) => { const v = el('video', { src: state.m.src, playsinline: true, preload: 'auto', 'aria-label': state.m.name }); v.onclick = () => v.paused ? v.play() : v.pause(); return player(node, state, v, picture(v, () => v.currentTime)); },
  sound: (node, state) => { const a = el('audio', { src: state.m.src, preload: 'auto' }); node.append(a); return player(node, state, a); },
  '3d': viewer,
};
FULL.gif = FULL.image;
/* state: { spots, picking, onpick, focus, onspot, link } */
glop.full = (m, state = {}, key = 'full') => {
  if (m.kind === 'missing') return el('p', { class: 'empty', key }, `${m.name} is not there yet. It will show here as soon as it is saved.`);
  if (m.kind === 'text') return el('div', { class: 'full words', key }, m.markdown ? glop.text(m.text) : el('pre', {}, m.text));
  if (!FULL[m.kind]) return el('p', { class: 'empty', key }, icon('file'), ' ', el('a', { href: m.path }, m.name), ` ${glop.size(m.bytes)}. This kind of file cannot be shown here.`);
  return still(`${key}:${m.kind}`, { class: 'full ' + m.kind.replace('3d', 'model') }, { ...state, m }, FULL[m.kind]);
};

/* Two files at once: a divider for pictures, side by side for the rest. Models turn together. */
glop.compare = (a, b, names, key = 'compare') => {
  const both = [a, b].every(m => m.kind === 'image');
  if (!both) return el('div', { key, class: 'pair' }, [a, b].map((m, i) => el('figure', {}, el('figcaption', {}, names[i]), glop.full(m, { link: key }, key + i))));
  const cut = glop.memory(key).cut ?? 50;
  return el('div', { key, class: 'split' }, el('div', { class: 'picture' }, el('img', { src: a.src, alt: names[0] }), el('img', { src: b.src, alt: names[1], class: 'upon', style: `clip-path:inset(0 0 0 ${cut}%)` }), el('i', { class: 'divider', style: `left:${cut}%` })),
    el('div', { class: 'ends' }, el('span', {}, names[0]), el('input', { type: 'range', min: 0, max: 100, value: cut, 'aria-label': 'Move the divider', oninput: e => glop.remember(key, { cut: +e.target.value }) }), el('span', {}, names[1])));
};

/* ---------- small, on a card ---------- */

const hover = (node, on, off) => { const over = node.closest('.card, button') || node; over.addEventListener('pointerenter', on); over.addEventListener('pointerleave', off); };
const COVER = {
  image: (node, { m }) => { const img = el('img', { src: m.src, alt: '', loading: 'lazy' }); node.append(img); careful(img, node, 'Damaged file'); return { update: s => { if (img.getAttribute('src') !== s.m.src) img.src = s.m.src; } }; },
  /* A still first frame, so a wall of cards stays calm. It moves while you point at it. */
  gif: (node, { m }) => {
    const c = el('canvas'), img = careful(new Image(), node, 'Damaged file'); let src = m.src;
    img.onload = () => { c.width = img.naturalWidth; c.height = img.naturalHeight; c.getContext('2d').drawImage(img, 0, 0); };
    img.src = src; node.append(c, el('span', { class: 'badge' }, 'GIF'));
    hover(node, () => { const live = el('img', { src, alt: '' }); c.replaceWith(live); node._gif = live; }, () => node._gif?.replaceWith(c));
    return { update: s => { if (s.m.src !== src) img.src = src = s.m.src; } };
  },
  video: (node, { m }) => {
    const v = el('video', { src: m.src + '#t=0.1', playsinline: true, loop: true, preload: 'metadata' }); v.muted = true; node.append(v, el('span', { class: 'badge' }, icon('play')));
    hover(node, () => v.play().catch(() => {}), () => v.pause());
    return { update: s => { if (!v.src.includes(s.m.src)) v.src = s.m.src + '#t=0.1'; } };
  },
  sound: (node, { m }) => {
    let src = m.src; const a = new Audio(), wave = el('div', { class: 'wave' }), b = el('button', { type: 'button', class: 'play', 'aria-label': 'Play ' + m.name, onclick: e => { e.preventDefault(); e.stopPropagation(); if (!a.src) a.src = src; a.paused ? a.play() : a.pause(); } }, icon('play'));
    const draw = x => wave.replaceChildren(...(x.peaks || Array(60).fill(0.25)).filter((_, i, all) => all.length < 90 || i % 2 === 0).map(p => el('i', { style: `height:${Math.max(4, p * 100)}%` })));
    const tick = () => { [...wave.children].forEach((c, i, all) => c.classList.toggle('on', i / all.length < a.currentTime / (a.duration || 1) && a.currentTime > 0)); if (!a.paused) requestAnimationFrame(tick); };
    a.onplay = () => { claim(a); b.replaceChildren(icon('pause')); tick(); }; a.onpause = () => b.replaceChildren(icon('play'));
    draw(m); node.append(b, wave, m.seconds ? el('span', { class: 'badge' }, glop.clock(m.seconds)) : '');
    return { update: s => { if (s.m.src !== src) { src = s.m.src; a.pause(); a.removeAttribute('src'); draw(s.m); } }, end: () => a.pause() };
  },
  '3d': (node, state) => {
    let m = state.m, c;
    const draw = () => shot(m).then(p => { const n = el('canvas'); n.width = p.width; n.height = p.height; n.getContext('2d').drawImage(p, 0, 0); c?.remove(); node.prepend(c = n); }).catch(e => { c?.remove(); node.prepend(c = el('span', { class: 'none' }, 'Damaged file')); console.error(e); });
    const eye = new IntersectionObserver(([e]) => { if (e.isIntersecting) { eye.disconnect(); draw(); } }, { rootMargin: '200px' });
    eye.observe(node); node.append(el('span', { class: 'badge' }, '3D'));
    return { update: s => { if (s.m.sha256 !== m.sha256) { m = s.m; draw(); } }, end: () => eye.disconnect() };
  },
};
glop.cover = (m, key) => COVER[m.kind] ? still(`${key}:${m.kind}`, { class: 'thumb ' + m.kind.replace('3d', 'model') }, { m }, COVER[m.kind])
  : el('div', { class: 'thumb none' }, icon('file'), el('span', {}, m.name));

/* A row of files. Choose one to see it full size. */
glop.shelf = (files, key) => el('div', { class: 'shelf' }, files.map((m, i) => m.kind === 'missing' ? el('p', { class: 'soft' }, `${m.name} is missing`)
  : el('figure', {}, el('button', { type: 'button', class: 'plain', 'aria-label': `See ${m.name} full size`, onclick: () => glop.zoom(m) }, glop.cover(m, `${key}:${i}`)), el('figcaption', {}, m.name))));
glop.zoom = m => { glop.zoomed = m; glop.draw(); };
});
