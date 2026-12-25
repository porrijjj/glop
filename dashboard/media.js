/* How each kind of file looks, small on a card and full size, and how to point at a spot in it.
   A spot is saved as shares of a picture, seconds, or a place on a 3D surface. See comment.schema.json. */
glop.extend((add, glop) => {
'use strict';
const { el, icon } = glop;

/* ---------- shared pieces ---------- */

/* Another site is asked for something only once the page itself has loaded, so a slow one never holds it up. Until then its place is there without it. */
let loaded = document.readyState === 'complete';
if (!loaded) addEventListener('load', () => { loaded = true; glop.draw(); }, { once: true });
const still = (key, props, state, make) => loaded || ![state.m, ...state.all || []].some(m => m?.link) ? glop.still(key, props, state, make) : el('div', props, glop.loading(null, { small: true }).node);

let playing = null; // one thing plays at a time, so starting one stops the last
const claim = player => { if (playing && playing !== player) playing.halt(); playing = player; };

const pin = (s, state, style) => el('button', { type: 'button', class: 'pin' + (s.id === state.focus ? ' on' : '') + (s.done ? ' done' : ''), 'aria-current': s.id === state.focus ? 'true' : null, style, title: s.text, onclick: e => { e.stopPropagation(); state.onspot?.(s.id); } }, String(s.n));

/* A time bar: drag to move, or while pointing, click a moment or drag a stretch. With `play`, letting go plays from there.
   With `peaks` it is the wave of a sound, for a pointer only since a button or a plain bar does the same, with as many bars as there is room for, each the loudest moment it stands for. A `small` one is only clicked, so a finger on it still scrolls the page. */
function timebar(seek, { peaks, play, small } = {}) {
  const fill = el('i', { class: 'played' }), range = el('i', { class: 'range', hidden: true }), marks = el('div', { class: 'marks' }), bars = peaks ? el('div', { class: 'wave' }) : null;
  const node = el('div', { class: 'timebar' + (peaks ? ' tall' : ''), ...small ? { 'aria-hidden': 'true' } : peaks ? { role: 'group', 'aria-label': 'Wave' } : { role: 'slider', tabindex: 0, 'aria-label': 'Time', 'aria-valuemin': 0 } }, bars, fill, range, marks);
  let state = {}, length = 0, from = null, now = 0, wide = 0;
  const rise = () => {
    const n = Math.max(1, Math.min(peaks.length, Math.round(wide / 4))), at = i => Math.floor(i * peaks.length / n);
    if (n !== bars.childElementCount) bars.replaceChildren(...Array.from({ length: n }, () => el('i')));
    [...bars.children].forEach((b, i) => { b.style.height = Math.max(4, Math.max(...peaks.slice(at(i), at(i + 1))) * 100) + '%'; });
    pass();
  };
  const pass = () => { const n = length ? now / length * bars.children.length : 0; [...bars.children].forEach((b, i) => b.classList.toggle('on', i < n)); };
  const sizes = bars && new ResizeObserver(([e]) => { wide = e.contentRect.width; rise(); }); sizes?.observe(bars);  // it says how wide, so a page with hundreds of waves is laid out once
  const at = e => { const r = node.getBoundingClientRect(); return Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * length; };
  const draw = (a, b) => { range.hidden = false; range.style.left = a / length * 100 + '%'; range.style.width = Math.max(0.3, (b - a) / length * 100) + '%'; };
  if (small) node.onclick = e => { if (length) seek(at(e)); play(); };
  else node.onpointerdown = e => { if (!length || e.target.closest('.pin')) return; node.setPointerCapture(e.pointerId); from = at(e); state.picking ? draw(from, from) : seek(from); };
  node.onpointermove = e => { if (from == null) return; const t = at(e); state.picking ? draw(Math.min(from, t), Math.max(from, t)) : seek(t); };
  node.onpointerup = e => {
    if (from == null) return;
    const t = at(e), a = Math.min(from, t), b = Math.max(from, t); from = null;
    if (state.picking) { range.hidden = true; const wide = b - a > length * 0.01; state.onpick({ time: round(wide ? a : t), ...(wide ? { until: round(b) } : {}) }); } else play?.();
  };
  node.onpointercancel = () => { from = null; range.hidden = true; };
  node.onkeydown = e => { const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (step && length) { e.preventDefault(); seek(Math.max(0, Math.min(length, (+node.getAttribute('aria-valuenow') || 0) + step * length / 50))); } };
  return {
    node,
    wave(all) { if (bars) { peaks = all; if (wide) rise(); } },
    end() { sizes?.disconnect(); },
    time(t, total) {
      if (total !== length) { length = total || 0; this.update(state); }
      now = t; if (bars) return pass();
      node.setAttribute('aria-valuemax', length); node.setAttribute('aria-valuenow', t.toFixed(2)); node.setAttribute('aria-valuetext', glop.clock(t));
      fill.style.width = length ? t / length * 100 + '%' : 0;
    },
    update(s) {
      state = s; node.classList.toggle('picking', !!s.picking);
      marks.replaceChildren(...(!length ? [] : (s.spots || []).filter(x => x.spot?.time != null).flatMap(x => [
        el('i', { class: (x.spot.until ? 'stretch' : 'moment') + (x.id === s.focus ? ' on' : ''), style: `left:${x.spot.time / length * 100}%;${x.spot.until ? `width:${(x.spot.until - x.spot.time) / length * 100}%` : ''}` }),
        pin(x, s, `left:clamp(var(--control-1) / 2, ${x.spot.time / length * 100}%, 100% - var(--control-1) / 2)`)]).filter(Boolean)));
    },
  };
}
const both = (t, long) => `${glop.clock(t)} / ${glop.clock(long)}`;
const round = n => Math.round(n * 1000) / 1000;
/* Whether what plays starts over at its end, for each kind of file. Your own choice for a kind is kept. */
const REPEATS = { sound: false, video: false, '3d': true }, chosen = () => glop.lasting.get('repeat', {}), repeats = kind => chosen()[kind] ?? REPEATS[kind];
/* The row under anything that plays, whether a model, a video or a sound: play and pause, how far it is, the time, Repeat, then any `more`. */
function footer(kind, seek, press, ...more) {
  const over = el('button', { type: 'button', class: 'plain', onclick: () => glop.lasting.set('repeat', { ...chosen(), [kind]: !repeats(kind) }) }, icon('repeat')), never = el('span', { class: 'soft', hidden: true }, 'Too large to repeat');
  const button = el('button', { type: 'button', class: 'play', onclick: press }), bar = timebar(seek), said = el('span', { class: 'clock' });
  const face = on => { const says = on ? 'Pause' : 'Play'; button.replaceChildren(icon(on ? 'pause' : 'play')); button.title = says; button.setAttribute('aria-label', says); };
  face(false);
  return { node: el('div', { class: 'controls' }, button, bar.node, said, over, never, more), bar, face,
    /* `gap` says that the browser repeats this one, and `large` that nothing can. */
    repeat({ gap, large }) { const says = gap ? 'Repeat. The browser may leave a short gap.' : 'Repeat'; over.hidden = !!large; never.hidden = !large; over.title = says; over.setAttribute('aria-label', says); over.setAttribute('aria-pressed', String(repeats(kind))); },
    time(t, long) { bar.time(t, long); said.textContent = both(t, long); } };
}

/* How a list of files names one with nothing to open. */
const GONE = { missing: m => `${m.name} is missing`, changed: m => `${m.name} has changed since`, unlisted: m => m.name };
/* A file with nothing to see looks the same on a card and full size: what is wrong, then its name, unless that already stands over or under it. */
const ABSENT = { missing: ['file', 'Missing file'], changed: ['file', 'Changed since'], damaged: ['failed', 'Unreadable file'], unlisted: ['file', 'File not listed'], file: ['file', 'No preview'], nothing: ['file', 'Nothing handed in yet'], unavailable: ['file', 'Link unavailable'], 'no-reference': ['file', 'Missing reference'], 'no-asset': ['file', 'Missing asset'] };
const absent = (m, why) => { const [sign, says] = ABSENT[why]; return el('div', { class: 'absent ' + why }, icon(sign), el('strong', {}, says), m.name ? el('span', {}, m.name) : null); };
/* An address can end like a picture and still open a page about it. From here that looks the same as a picture that is gone, so whatever will not load counts as a page from then on. */
const pages = new Set(), seenAs = m => pages.has(m.src) ? { ...m, kind: 'web-page' } : m;
/* The icon of each kind of file, which stands in its place until it is there. */
const SIGNS = { image: 'image', gif: 'image', video: 'play', sound: 'sound', '3d': 'shapes', text: 'text', 'web-video': 'play', 'web-page': 'globe' }, signOf = m => SIGNS[m.kind] || 'file';
/* A canvas with what `from` shows now, at most `most` pixels wide. */
const copied = (from, w = from.width, h = from.height, most = w) => { const c = el('canvas'), by = Math.min(1, most / w); c.width = w * by; c.height = h * by; if (c.width && c.height) c.getContext('2d').drawImage(from, 0, 0, c.width, c.height); return c; };
const frame = v => v.readyState > 1 ? copied(v, v.videoWidth, v.videoHeight) : null;
/* The first picture of a video, kept so it is there at once the next time. */
const starts = m => 'starts:' + m.src, begins = (v, m) => { if (glop.shown.get(starts(m)) || v.currentTime > .2) return; const c = copied(v, v.videoWidth, v.videoHeight, 1024); glop.shown.set(starts(m), c, c.width * c.height * 4); };
/* Shows in `node` that its file is loading. Until it is there you see `picture`, or what looks the same in the same place: the thumbnail of a picture or the start of a video. A model has nothing like that, since its thumbnail shows it from elsewhere and in its own materials.
   Something that is there already stays in sight until the new save is. A `small` one is a thumbnail itself. */
const waiting = (node, now, small) => {
  let own, been = false;
  return {
    on(picture) {
      if (own) return;
      const m = now(), start = picture || m.kind === 'video' && glop.shown.get(starts(m)), sound = m.kind === 'sound';
      const mine = own = glop.loading(been || sound || leaves(m) ? null : signOf(m), { small, clear: sound || been && !start });  // a sound shows its wave and a link its address already
      node.append(own.node);
      const show = (image, late) => { if (m.w) image.style.cssText = `max-width:${m.w}px;max-height:${m.h}px`; if (mine === own) own.show(image, late); };
      if (start) return show(copied(start));
      if (been || small || !m.thumbnail) return;
      const { src } = glop.thumbnail(m), image = photo({ src }, { alt: '' }); if (glop.shown.get(src)) show(image); else image.onload = () => show(image, true);
    },
    to(share) { own?.to(share); },
    off(there) { own?.end(!there); own = null; been ||= there; },
  };
};
/* Says in `node` how its file is: null while it loads, false once it is there, and true when it is damaged or another site does not answer. That takes the place of everything else until it is repaired. `now` gives the file as it is by then. */
const careful = (node, now, small) => {
  const wait = waiting(node, now, small); let note;
  return (bad, picture) => {
    if (bad == null) return note || wait.on(picture);
    note?.remove(); note = null; wait.off(!bad); if (!bad) return;
    const m = now(), page = m.link && m.kind !== 'web-video' && navigator.onLine;  // a video's own page is known, and with no connection nothing loads
    if (page) { pages.add(m.src); return glop.draw(); }
    node.append(note = absent(m, m.link ? 'unavailable' : 'damaged'));
  };
};
/* Gives `img` its picture with `img.loads(src)`, and `there` is told each time. A picture is loaded out of sight first, so what was there stays until then, and one this page has shown before is back at once. */
const watched = (img, node, now, { small, there } = {}) => {
  const broken = careful(node, now, small); let wants, next = null;
  const done = () => { if (next) return; there?.(); broken(img.naturalWidth === now().blank); }, leave = () => { if (next) { next.onload = next.onerror = null; letGo(next); } next = null; };
  img.onload = done; img.decoding = 'sync';
  img.loads = src => {
    if (src === wants) return;
    wants = src; leave(); const own = next = glop.shown.get(src) || photo({ src });
    const put = () => { next = null; if (own.naturalWidth) glop.shown.set(src, own, own.naturalWidth * own.naturalHeight * 4); img.src = src; if (img.complete) done(); };
    if (own.complete && own.naturalWidth) return put();
    own.onload = put; own.onerror = () => { next = null; broken(true); }; broken(null);
  };
  img.ends = () => { leave(); img.onload = null; letGo(img); };
  return broken;
};
/* Another site never learns which page asks for its picture. */
const photo = (m, props) => el('img', { referrerpolicy: 'no-referrer', src: m.src, ...props });
const begin = media => media.play().catch(() => {});  // it says so itself when it cannot play
/* While a picture or a player waits for a site that never answers, the browser keeps it and everything around it. A picture stops waiting only once it has another one, so it gets a single clear dot. */
const letGo = node => { if (!node.pause) { node.src = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'; return; } node.pause(); node.removeAttribute('src'); node.load(); };
/* Where a file is that the page has no address for: only an extension's can be so far from the project that nothing but its full path would lead there. */
const within = m => { const [id, ...path] = (m.place || '').split('/'); return path.length && !GONE[m.kind] && !original(m) ? `In ${glop.feeds[id]?.name || id}: ${path.join('/')}` : null; };
/* Where the original is, and what a link to it says. */
const original = m => m.link ? { href: m.link, target: '_blank', rel: 'noopener noreferrer', title: m.kind === 'web-video' ? `Watch on ${m.site}` : 'Open link' } : m.path ? { href: m.path, target: '_blank', rel: 'noopener', title: 'Open file' } : null;

/* Pins and boxes over a picture. */
function picture(content, when) {
  const layer = el('div', { class: 'layer' }), draft = el('i', { class: 'box draft', hidden: true }), node = el('div', { class: 'picture' }, content, layer, draft);
  let state = {}, from = null;
  const at = e => { const r = node.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height].map(n => Math.max(0, Math.min(1, n))); };
  const box = ([a, b], [c, d]) => [Math.min(a, c), Math.min(b, d), Math.abs(a - c), Math.abs(b - d)];
  const place = b => `left:${b[0] * 100}%;top:${b[1] * 100}%;width:${b[2] * 100}%;height:${b[3] * 100}%`;
  const fine = n => Math.round(n * 1e5) / 1e5;  // a picture seen from close by shows the difference
  let began;
  layer.onpointerdown = e => { if (!state.picking || e.button || e.target !== layer) return; layer.setPointerCapture(e.pointerId); from = at(e); began = [e.clientX, e.clientY]; };
  layer.onpointermove = e => { if (from) { draft.hidden = false; draft.style = place(box(from, at(e))); } };
  layer.onpointercancel = () => { from = null; draft.hidden = true; };  // the finger scrolls the page instead
  layer.onpointerup = e => {
    if (!from) return;
    const b = Math.hypot(e.clientX - began[0], e.clientY - began[1]) < 5 ? [...from, 0, 0] : box(from, at(e)); draft.hidden = true;
    from = null; state.onpick({ ...(when ? { time: round(when()) } : {}), box: b.map(fine) });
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

/* What a viewer finds out about its file and its header has to know, by the viewer's key: how a picture is seen, or the objects of a model. */
const learned = new Map();
const tell = (key, now) => { const was = JSON.stringify(learned.get(key)); learned.set(key, now); if (was !== JSON.stringify(now)) glop.draw(); };

/* How large a picture is and how long a sound or a video takes, which only shows once it has loaded. */
const measured = (m, size) => tell('size:' + m.src, { ...learned.get('size:' + m.src), ...size });

/* A picture seen through a frame, or two that move as one. At rest all of it shows, never larger than it is. Drag it or use the middle button to move it. The wheel zooms where the pointer is.
   `sheets` are what moves, each in a frame of its own. `view` is how large they are drawn and where, or null at rest. */
const CLOSEST = 16;
function lens(scene, sheets, key) {
  const frames = sheets.map(s => el('div', { class: 'lens' }, s)), held = new Map(), far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  let size, view = null, back = null, state = {}, room = [0, 0], start, moved, focus, ended = false;
  const measure = () => { const r = (frames.find(f => f.clientWidth) || frames[0]).getBoundingClientRect(); return [r.width, r.height]; };
  const whole = () => Math.min(room[0] / size[0], room[1] / size[1], 1);
  const middle = scale => ({ scale, x: (room[0] - size[0] * scale) / 2, y: (room[1] - size[1] * scale) / 2 }), now = () => view || middle(whole());
  /* Its edges can come as far as the middle of the frame, so it is never lost. */
  const keep = (at, long, wide) => Math.min(wide / 2, Math.max(wide / 2 - long, at));
  function draw() {
    if (!size || !room[0]) return;
    if (view) { view.x = keep(view.x, size[0] * view.scale, room[0]); view.y = keep(view.y, size[1] * view.scale, room[1]); }
    const { scale, x, y } = now();
    sheets.forEach(s => { s.style.cssText = `left:${x}px;top:${y}px;width:${size[0] * scale}px;height:${size[1] * scale}px`; });
    scene.classList.toggle('zoomed', !!view); tell(key, { away: !!view, small: whole() === 1 });
  }
  const zoom = (x, y, by) => {
    const at = now(), scale = Math.min(CLOSEST, at.scale * by);
    view = scale <= whole() ? null : { scale, x: x - (x - at.x) * scale / at.scale, y: y - (y - at.y) * scale / at.scale }; draw();
  };
  const move = (x, y) => { const at = now(); view = { scale: at.scale, x: at.x + x, y: at.y + y }; draw(); };
  const sizes = new ResizeObserver(() => { const was = room; room = measure(); if (view) { view.x += (room[0] - was[0]) / 2; view.y += (room[1] - was[1]) / 2; } draw(); });
  frames.forEach(f => sizes.observe(f));
  for (const f of frames) {
    const at = ([x, y]) => { const r = f.getBoundingClientRect(); return [x - r.left, y - r.top]; };
    f.addEventListener('wheel', e => { if (!size) return; e.preventDefault(); zoom(...at([e.clientX, e.clientY]), Math.exp(-e.deltaY * [1, 16, room[1]][e.deltaMode] * .0018)); }, { passive: false });
    f.onpointerdown = e => { if (!size || e.button > 1 || !e.button && state.picking || e.target.closest('.pin')) return; if (!held.size) { start = [e.clientX, e.clientY]; moved = false; } held.set(e.pointerId, [e.clientX, e.clientY]); };
    f.onpointermove = e => {
      const was = held.get(e.pointerId), to = [e.clientX, e.clientY]; if (!was || !moved && far(start, to) < 4 || !view && !zoomable(f)) return;  // where the wheel is not its own, all of it always shows until you ask for its actual size
      if (!f.hasPointerCapture(e.pointerId)) f.setPointerCapture(e.pointerId);
      moved = true; scene.classList.add('moving'); held.set(e.pointerId, to);
      const other = [...held].find(([id]) => id !== e.pointerId)?.[1];  // a second finger
      if (other) zoom(...at([(to[0] + other[0]) / 2, (to[1] + other[1]) / 2]), far(to, other) / (far(was, other) || 1)); else move(to[0] - was[0], to[1] - was[1]);
    };
    f.onpointerup = f.onpointercancel = e => { if (!held.delete(e.pointerId)) return; if (!held.size) scene.classList.remove('moving'); };
    f.onmousedown = e => { if (e.button === 1) e.preventDefault(); };  // or the browser starts scrolling by itself
    f.ondblclick = e => { if (!state.picking && !e.target.closest('.pin')) me.rest(); };
  }
  const me = {
    frames, rest() { view = null; draw(); }, actual() { view = middle(1); draw(); },
    /* A new save keeps the view. */
    load(w, h) { if (ended) return; size = [w, h]; scene.style.setProperty('--w', w); scene.style.setProperty('--h', h); room = measure(); if (back) { view = { scale: back.scale, x: back.x + (room[0] - back.room[0]) / 2, y: back.y + (room[1] - back.room[1]) / 2 }; back = null; } draw(); },
    where: () => view ? { ...view, room } : back, resume(at) { back = at; if (size) me.load(...size); },
    update(s) {
      state = s; if (s.focus === focus) return;
      focus = s.focus; const b = view && s.spots?.find(x => x.id === focus)?.spot?.box; if (!b) return;
      const x = view.x + (b[0] + b[2] / 2) * size[0] * view.scale, y = view.y + (b[1] + b[3] / 2) * size[1] * view.scale;
      if (x < 0 || y < 0 || x > room[0] || y > room[1]) move(room[0] / 2 - x, room[1] / 2 - y);  // choosing a comment out of sight goes to it
    },
    end() { ended = true; sizes.disconnect(); learned.delete(key); },
  };
  return me;
}
const zooms = (name, node) => `${name}, image${zoomable(node) ? '. Drag to pan' : ''}${wheeling(node)}`;

/* ---------- 3D ---------- */

/* A model larger than this is only drawn as a whole where you open it, so its card doesn't move when you point at it. */
const HEAVY = 4 << 20, heavy = m => m.bytes > HEAVY;
let library, source;
const wrapped = () => source ??= glop.script('app/vendor/three.js'), three = () => library ??= wrapped().then(() => glop.three());
async function read(T, raw) {
  const gltf = await new T.GLTFLoader().parseAsync(raw, '');
  gltf.scene.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.userData.own = o.material; } });
  return gltf;
}
async function scene(m, signal, told) {
  const [T, raw] = await Promise.all([three(), glop.unpack(m, signal, told)]), gltf = await read(T, raw);
  gltf.scene.traverse(o => { if (o.isMesh) { const at = o => gltf.parser.associations.get(o)?.nodes; o.userData.part = at(o) ?? at(o.parent) ?? 0; } });
  return { T, model: gltf.scene, clips: gltf.animations, objects: await objects(gltf) };
}
/* What a model is made of, by the names in its file. One object can be drawn in several pieces, one for each material. `called` is every name a comment may know it by. */
const drawn = o => o.isMesh || o.isLine || o.isPoints, UNNAMED = 'Unnamed object';
async function objects(gltf) {
  const { nodes = [], meshes = [] } = gltf.parser.json, all = new Map(), taken = new Set();
  const from = new Map(await Promise.all(nodes.map(async (n, i) => n.mesh == null ? [] : [await gltf.parser.getDependency('node', i), i])));
  gltf.scene.traverse(o => {
    if (!drawn(o)) return;
    const n = from.get(o) ?? from.get(o.parent), own = all.get(n) || all.set(n, { pieces: [], called: new Set() }).get(n);
    own.pieces.push(o); own.called.add(o.name); if (own.pieces.length > 1) own.called.add(o.parent.name);
  });
  const rows = [...all].map(([n, own]) => ({ ...own, given: (nodes[n]?.name || meshes[nodes[n]?.mesh]?.name || '').trim() }));
  for (const o of rows) { const name = o.given || UNNAMED; let k = 2; o.name = name; while (taken.has(o.name)) o.name = `${name} ${k++}`; taken.add(o.name); o.called.add(o.name); }
  return rows.sort((a, b) => !a.given - !b.given || a.name.localeCompare(b.name, undefined, { numeric: true }));
}
const around = (T, model) => new T.Box3().setFromObject(model);
/* Ways to show a model without touching its own materials. MatCap is a satin finish lit from the camera, so highlights cross the surface as you turn it. */
const flat = (T, color, more) => new T.MeshBasicMaterial({ color, side: T.DoubleSide, toneMapped: false, ...more });
function satin(T) {
  const size = 256, pixels = new Uint16Array(size * size * 4), n = new T.Vector3(), [key, soft, edge] = [[-.65, .82, .5], [-.34, .43, 1], [.86, .18, .46]].map(v => new T.Vector3(...v).normalize());
  for (let i = 0; i < size * size; i++) {
    const x = (i % size + .5) * 2 / size - 1, y = (Math.floor(i / size) + .5) * 2 / size - 1; n.set(x, y, Math.sqrt(Math.max(0, 1 - x * x - y * y))).normalize();
    const base = .09 + .06 * n.z + .25 * Math.max(0, n.dot(key)) + .085 * Math.max(0, -y), shine = .68 * Math.max(0, n.dot(soft)) ** 26, rim = .38 * Math.max(0, n.dot(edge)) ** 19;
    pixels.set([.9 * base + shine + .74 * rim, base + shine + .88 * rim, 1.12 * base + shine + rim, 1].map(T.DataUtils.toHalfFloat), i * 4);
  }
  const matcap = new T.DataTexture(pixels, size, size, T.RGBAFormat, T.HalfFloatType); matcap.magFilter = matcap.minFilter = T.LinearFilter; matcap.needsUpdate = true;
  return new T.MeshMatcapMaterial({ matcap, side: T.DoubleSide });
}
const SURFACES = {
  Clay: T => new T.MeshStandardMaterial({ color: glop.style('clay'), roughness: 0.82, side: T.DoubleSide }),
  Materials: null,
  MatCap: satin,
  'Object colors': T => [1, 2, 3, 4, 5, 6, 7, 8].map(n => flat(T, glop.style('object-' + n))),
  Silhouette: T => flat(T, glop.style('outline')),
  Wireframe: T => flat(T, glop.style('outline'), { wireframe: true }),
};
/* The surface for one piece of a model. One whose file has no normals is flat, as glTF says, and any other keeps its own. The file's own materials come that way already. */
const surfaced = (set, name, T, o) => {
  const all = SURFACES[name] && (set.made[name] ??= SURFACES[name](T)), one = Array.isArray(all) ? all[o.userData.part % all.length] : all;
  return one && 'flatShading' in one && !o.geometry.attributes.normal ? set.made[name + ' flat'] ??= Object.assign(one.clone(), { flatShading: true }) : one || o.userData.own;
};
/* How every model that fills its view is drawn. It is one choice for all of them, kept for the next visit, like which section of the choices is open. A small picture and a model in a text keep the look they start with. While you drag the brightness it is only tried. */
const USUAL = { surface: 'Clay', light: 76, grid: false, section: 'Rendering' }, dressed = new Set(), choices = () => glop.lasting.get('display', {});
let trying = null;
const display = () => { const now = { ...USUAL, ...choices(), ...trying }; return now.surface in SURFACES ? now : { ...now, surface: USUAL.surface }; };
const setDisplay = change => { trying = null; glop.lasting.set('display', { ...choices(), ...change }); };
/* Which objects of one model are out of sight: those you hid, or while one is shown solo, all others. */
const hiding = ({ off = [], solo } = {}, all) => all.includes(solo) ? name => name !== solo : name => off.includes(name);
const throwAway = model => model.traverse(o => { o.geometry?.dispose(); for (const x of [o.userData?.own].flat()) { if (!x) continue; for (const v of Object.values(x)) if (v?.isTexture) { v.dispose(); v.source.data?.close?.(); } x.dispose(); } });
function studio(T, renderer) {
  const s = new T.Scene(), room = new T.PMREMGenerator(renderer), sun = new T.DirectionalLight(undefined, 2.2);
  s.environment = room.fromScene(new T.RoomEnvironment(), 0.04).texture; s.environmentIntensity = 0.55; room.dispose();
  const floor = new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShadowMaterial({ opacity: 0.2 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 6; s.add(sun, sun.target, floor);
  const lines = new T.GridHelper(1, 20); lines.material.vertexColors = false; lines.material.transparent = true; lines.material.toneMapped = false; lines.material.opacity = 0.35; lines.visible = false; s.add(lines);
  /* How far back all of a box shows, from the side the camera looks from: every corner, whatever its shape, with a little room around it. */
  const back = (box, middle, camera) => {
    const up = Math.tan(camera.fov * Math.PI / 360) * .94, turn = camera.quaternion.clone().invert(), { min, max } = box, v = new T.Vector3();
    return Math.max(...[min.x, max.x].flatMap(x => [min.y, max.y].flatMap(y => [min.z, max.z].map(z => { v.set(x, y, z).sub(middle).applyQuaternion(turn); return v.z + Math.max(Math.abs(v.y), Math.abs(v.x) / camera.aspect) / up; })))) || 1;
  };
  /* A floor, light and shadow the size of the model, and a camera that sees from close by it to well behind it. `seen` is what has to show: the model, or two models compared. `away` is how far back all of that does. */
  const fit = (model, camera, seen) => {
    const box = around(T, model), ball = box.getBoundingSphere(new T.Sphere()), r = ball.radius || 1;
    floor.position.set(ball.center.x, box.min.y - r * 0.002, ball.center.z); floor.scale.setScalar(r * 14); lines.position.copy(floor.position); lines.scale.setScalar(r * 5);
    sun.position.copy(ball.center).add(new T.Vector3(1.4, 2.4, 1.6).multiplyScalar(r)); sun.target.position.copy(ball.center);
    Object.assign(sun.shadow.camera, { left: -r * 1.6, right: r * 1.6, top: r * 1.6, bottom: -r * 1.6, near: r * 0.1, far: r * 7 }); sun.shadow.camera.updateProjectionMatrix(); sun.shadow.normalBias = r * 0.01;
    const all = (seen || box).getBoundingSphere(new T.Sphere()), away = back(seen || box, all.center, camera);
    const size = all.radius || 1; camera.near = size / 60; camera.far = size * 140; camera.updateProjectionMatrix();  // the same from every side, so a view you come back to is drawn exactly as it was
    return Object.assign(all, { away });
  };
  return { s, fit, grid: (on, light) => { lines.visible = on; lines.material.color.set(glop.style(light < 50 ? 'floor-light' : 'floor-dark')); }, shadow: on => { floor.visible = on; }, frame(model, camera, seen) {
    const side = new T.Vector3(0.62, 0.34, 1).normalize(); camera.position.copy(side); camera.lookAt(0, 0, 0);
    const ball = fit(model, camera, seen); camera.position.copy(ball.center).addScaledVector(side, ball.away);
    return ball;
  } };
}
const painter = (T, canvas) => { const r = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: !canvas }); r.toneMapping = T.ACESFilmicToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; return r; };
/* The page stands still when it shows or copies a picture the graphics side is still drawing. So a heavy one is drawn out of sight, and this says when it is there. */
const finished = async r => {
  const gl = r.getContext(), mark = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush();
  while (mark && !gl.isContextLost() && gl.getSyncParameter(mark, gl.SYNC_STATUS) !== gl.SIGNALED) await new Promise(done => setTimeout(done, 4));
  gl.deleteSync(mark);
};
/* All it takes to draw a model full size is slow to make and slow to give back: the page stands still until the browser is done with it. So a model that rests leaves it to the next one that wakes, which waits for it while the last picture is still being copied. */
const spare = [], returning = new Set();
async function borrow(T) {
  if (!spare.length && returning.size) await Promise.race(returning);
  for (let set; set = spare.pop();) if (!set.renderer.getContext().isContextLost()) return set;
  const canvas = el('canvas', { role: 'img', tabindex: 0 }), renderer = painter(T, canvas);
  return { canvas, renderer, made: {}, ...studio(T, renderer) };
}
function giveBack(set) {
  if (spare.length < 4) return spare.push(set);
  for (const x of Object.values(set.made).flat()) { x.matcap?.dispose(); x.dispose(); }
  set.renderer.dispose(); set.renderer.forceContextLoss();
}

/* A thumbnail of a model is drawn in a thread of its own, which gives everything back after a while without work. Where the browser can't do that, the page draws it. */
const WIDE = 512, HIGH = 341;
const portrait = async (T, set, raw, wide, high) => {
  const { scene: model, animations } = await read(T, raw), camera = new T.PerspectiveCamera(32, wide / high);
  set.renderer.setSize(wide, high, false); set.s.add(model); set.frame(model, camera); set.renderer.render(set.s, camera); set.s.remove(model); throwAway(model);
  return animations.length > 0;
};
let drawer, home;
const drawing = ({ data }) => {
  if (data.total) { self.job = unpacker(data.total); return; }
  if (data.text) { self.job.add(data.text); return; }
  (async () => {
    const raw = await self.job.end(); let set;
    try { self.T ??= three(); set = self.set ??= (renderer => ({ renderer, ...studio(T, renderer) }))(painter(T, new OffscreenCanvas(1, 1))); } catch { return postMessage({ cannot: true }); }
    const moves = await portrait(T, set, raw, data.wide, data.high); if (set.renderer.getContext().isContextLost()) { self.set = null; throw Error('The browser took its 3D view back'); }
    postMessage({ blob: await set.renderer.domElement.convertToBlob({ type: 'image/webp', quality: .9 }), moves });
  })().catch(e => postMessage({ bad: String(e) }));
};
glop.thumbnails('3d', async m => {
  if (drawer === undefined) { await wrapped(); drawer = await glop.aside({ unpacker: glop.unpacker, three: glop.three, around, throwAway, read, painter, studio, portrait }, drawing); }
  if (drawer) {
    clearTimeout(home); const own = drawer, { promise, resolve, reject } = Promise.withResolvers(); promise.catch(() => {});
    own.onmessage = e => resolve(e.data); own.onerror = e => reject(Error(e.message));
    try {
      own.postMessage({ total: m.bytes }); await glop.parts(m, text => own.postMessage({ text })); own.postMessage({ wide: WIDE, high: HIGH });
      const got = await promise; if (got.bad) throw Error(got.bad); if (got.blob) return got;
    } finally { home = setTimeout(() => { own.terminate(); drawer = undefined; }, 20000); }
    clearTimeout(home); own.terminate(); drawer = null;
  }
  const T = await three(), set = lively(T), moves = await portrait(T, set, await glop.unpack(m), WIDE, HIGH); await finished(set.renderer);
  return { blob: await new Promise(done => set.renderer.domElement.toBlob(done, 'image/webp', .9)), moves };
});
/* What the page itself draws small models with. */
let own; const lively = T => own ??= (renderer => ({ renderer, ...studio(T, renderer) }))(painter(T));
/* Brings a model on a card to life while you point at it: it plays its first movement and can be turned. The wheel always scrolls the page. `begun` is called once it is drawn, and the returned function puts it away. */
function act(m, canvas, begun) {
  const left = new AbortController(), { signal } = left;
  (async () => {
    const { T, model, clips } = await scene(m, signal), set = lively(T), camera = new T.PerspectiveCamera(32, WIDE / HIGH);
    set.renderer.setSize(WIDE, HIGH, false); const ball = set.frame(model, camera); await set.renderer.compileAsync(model, camera, set.s);
    if (signal.aborted) return throwAway(model);
    const mixer = clips.length ? new T.AnimationMixer(model) : null, began = performance.now(), long = clips[0]?.duration || 1, pen = canvas.getContext('2d'), controls = new T.OrbitControls(camera, canvas); let need = true, first = true, busy = false;
    canvas.width = WIDE; canvas.height = HIGH; mixer?.clipAction(clips[0]).play();
    canvas.style.touchAction = ''; controls.enableZoom = false; controls.target.copy(ball.center); controls.update(); controls.addEventListener('change', () => { need = true; });
    const step = async now => {
      if (signal.aborted || !canvas.isConnected) { controls.dispose(); canvas.style.touchAction = ''; canvas.width = canvas.height = 0; return throwAway(model); }
      requestAnimationFrame(step);
      if (busy || !mixer && !need) return;
      need = false; busy = true; mixer?.setTime(Math.max(0, now - began) / 1000 % long); set.s.add(model); set.renderer.render(set.s, camera); set.s.remove(model);
      await finished(set.renderer); busy = false; if (signal.aborted) return;
      pen.clearRect(0, 0, WIDE, HIGH); pen.drawImage(set.renderer.domElement, 0, 0); if (first) begun(); first = false;
    };
    requestAnimationFrame(step);
  })().catch(e => { if (!signal.aborted) console.error(e); });
  return () => left.abort();
}

/* The wheel zooms a picture or a model in every full view, also in one on a page that scrolls. One inside a document or what was found leaves the wheel to that. */
const zoomable = node => !!node.closest('.full') && !node.closest('.inline, .against'), wheeling = node => zoomable(node) ? ', scroll to zoom' : '';
addEventListener('wheel', e => { const at = e.target.closest?.('.stage, .lens'); if (at && !zoomable(at)) e.stopPropagation(); }, { capture: true, passive: true });
document.addEventListener('fullscreenchange', () => glop.draw());

/* One model on its stage. It has no controls, so one set of controls can drive several. `hears` is told when it is ready, turned, given another size or asked to go to a moment. It says how much room to leave at the bottom, and what has to show. */
function stage(state, hears) {
  const node = el('div', { class: 'stage' }), says = () => `${state.m.name}, 3D model. Drag to turn${wheeling(node)}`, sheet = () => el('canvas', { role: 'img', 'aria-label': says(), tabindex: 0 }), layer = el('div', { class: 'layer free' }), wait = waiting(node, () => state.m);
  let pictured = null;  // the model whose picture is on show, drawn live or not
  let canvas = sheet(), T, left, due = [], testing, renderer, controls, camera, set, now, shown, mixer, action, resting = true, need = true, ball, focus, told = 0, look = USUAL, quiet = false, gone = () => false, out = '', before = null, drawing = null;
  node.append(canvas, layer);
  const hush = run => { quiet = true; run(); controls.update(); quiet = false; };
  const dress = (set, { model }) => model.traverse(o => { if (o.isMesh) o.material = surfaced(set, look.surface, T, o); });
  const paint = () => {
    if (!renderer) return;
    dress(set, now); const { surface, light, grid } = look, hidden = new Set(now.objects.filter(o => gone(o.name)).flatMap(o => o.pieces));
    /* Hiding an object would hide those attached to it too, so each is left out of what the camera and the pointer see. */
    now.model.traverse(o => { if (drawn(o)) o.layers.mask = hidden.has(o) ? 0 : 1; });
    set.shadow(surface !== 'Silhouette'); set.grid(grid, light); renderer.toneMappingExposure = (light / USUAL.light) ** 1.6; need = true;
  };
  const sees = spot => { const own = now.objects.filter(o => o.called.has(spot.object)); return !own.length || own.some(o => !gone(o.name)); };
  /* Leaving or a newer file moves `told` on, so a model that arrives late is thrown away, and stops one that is still loading. */
  const leave = () => { told++; left?.abort(); };
  async function show(m) {
    leave(); const turn = told, { signal } = left = new AbortController(); let next;
    if (m.sha256 !== pictured) wait.on();
    try {
      next = await glop.queue({ far: () => glop.far(node), first: true, signal }, () => scene(m, signal, share => { if (turn === told && heavy(m)) wait.to(share); }));
      T = next.T; const own = await borrow(T), at = camera || new T.PerspectiveCamera(32, 1.5);
      dress(own, next); await Promise.all([own.renderer.compileAsync(next.model, at, own.s), own.renderer.compileAsync(own.s, at)]);  // a page that draws before its shaders are built stands still until they are
      if (turn !== told) { giveBack(own); return throwAway(next.model); }
      hears.broken(me, false);  // first, so it is in the page and has a size
      const first = !ball;
      before = put(); now = next; shown = m.sha256; mixer = new T.AnimationMixer(now.model); action = null;
      open(own, at); hears.ready(first); me.update(state);
      await hears.together(me); if (turn !== told) return;
      draw(); await finished(own.renderer); if (turn !== told) return;
      swap(own.canvas); pictured = shown; before(); before = null; wait.off(true); loop(renderer);
      glop.shown.set(hears.id(me), { clips: me.clips(), long: me.long() }, 0); const as = how(me.clips()); if (!glop.shown.get(as)) keep(as, copied(canvas));
    } catch (e) { if (turn === told) { console.error(e); wait.off(); hears.broken(me, true); } }
  }
  /* A canvas can't go from a drawing to a picture or back, so another takes its place. It keeps the focus. */
  function swap(next) {
    const held = document.activeElement === canvas;
    next.classList.toggle('picking', canvas.classList.contains('picking')); canvas.after(next); if (held) next.focus({ preventScroll: true });
    canvas.remove(); canvas = next;
  }
  /* Everything a model needs to be drawn, borrowed for each save and each time it wakes. The view it had stays. Its canvas takes its place in the page once the first picture is there. */
  function open(own, at) {
    const from = camera && { position: camera.position, target: controls.target };
    set = own; renderer = set.renderer; set.canvas.setAttribute('aria-label', says()); camera = at; controls = new T.OrbitControls(camera, set.canvas); if (state.bare) set.canvas.style.touchAction = 'pan-y';
    controls.addEventListener('change', () => { need = true; if (!quiet) { hears.moved(); hears.turned(me); } });
    set.s.add(now.model); paint(); size.observe(node); fit();
    if (from) { face(from); settle(); } else me.frame();
  }
  /* What a kept picture has to be alike in: its size, and how and from where the model was drawn. */
  const how = clips => { const ratio = Math.min(2, devicePixelRatio); return [hears.id(me), canvas === set?.canvas ? canvas.width : Math.floor(node.clientWidth * ratio), canvas === set?.canvas ? canvas.height : Math.floor(node.clientHeight * ratio), look.surface, look.light, look.grid, hears.from(clips)].join(); };
  const keep = (as, picture) => glop.shown.set(as, picture, picture.width * picture.height * 4);
  /* What was drawn stays as a picture until it wakes, also for the next time this model is opened. */
  function close(gone) {
    if (!renderer) return;
    if (set.canvas !== canvas || gone && glop.shown.get(how(me.clips()))) return put()();  // it never came into the page, or its picture is kept already
    const own = renderer, last = sheet(); last.width = canvas.width; last.height = canvas.height;
    const as = how(me.clips());
    own.render(set.s, camera); swap(last); const back = put();
    const all = finished(own).then(() => { last.getContext('2d').drawImage(own.domElement, 0, 0); back(); keep(as, last); returning.delete(all); }); returning.add(all);
  }
  /* Stops drawing. What it returns leaves everything to the next one and gives the model back, which is loaded again when it is needed. */
  function put() {
    size.disconnect(); controls?.dispose(); const own = set, model = now?.model, older = before;
    renderer = set = now = shown = action = mixer = testing = before = drawing = null; due = [];
    return () => { older?.(); if (!own) return; if (own.canvas === canvas) swap(sheet()); own.s.remove(model); throwAway(model); giveBack(own); };
  }
  const face = from => hush(() => { camera.position.copy(from.position); controls.target.copy(from.target); });
  /* What is around a model fits the newest save. The view stays, unless the save made the model so big that you would be inside it or so small that you would lose it. Then you look from the same side, as far back as it needs. */
  const shows = b => { const far = camera.position.distanceTo(b.center); return far > b.radius && far < b.away * 6; };
  function settle() {
    const had = shows(ball); ball = set.fit(now.model, camera, hears.seen());
    if (!had || shows(ball)) return;
    const back = camera.position.clone().sub(controls.target).setLength(ball.away);
    face({ position: back.add(ball.center), target: ball.center }); hears.turned(me);
  }
  /* Whether it has another size now. */
  const fit = () => {
    const w = node.clientWidth, h = node.clientHeight, ratio = Math.min(2, devicePixelRatio), c = renderer.domElement; if (!w || !h) return false;
    camera.aspect = w / h; camera.updateProjectionMatrix(); if (c.width === Math.floor(w * ratio) && c.height === Math.floor(h * ratio)) return false;
    renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); return need = true;
  };
  const size = new ResizeObserver(() => { if (!renderer) return; const other = fit(); hears.sized(me); if (other) draw(); });  // a new size empties the canvas, so it is drawn again at once
  function draw() { need = false; renderer.render(set.s, camera); if (layer.children.length) pins(); const mine = drawing = {}; finished(renderer).then(() => { if (drawing === mine) drawing = null; }); }
  function pins() {
    const v = new T.Vector3();
    for (const p of layer.children) {
      if (!sees(p._spot) || p._spot.time != null && (p._spot.clip && p._spot.clip !== action?.getClip().name || action && Math.abs(action.time - p._spot.time) > 0.12)) { p.hidden = true; continue; } // it is about a hidden object, another animation or another moment
      v.fromArray(p._spot.position).project(camera); p.style.left = (v.x + 1) * 50 + '%'; p.style.top = (1 - v.y) * 50 + '%'; p.hidden = Math.max(Math.abs(v.x), Math.abs(v.y), v.z) > 1;
      if (!due.includes(p)) due.push(p);
    }
    due = due.filter(p => p.isConnected && !p.hidden); testing = null;
  }
  /* Whether a pin is behind the model takes a look at all its triangles, so it is done a few milliseconds at a time, some of them in each step. Each pin takes its turn, and one that isn't done yet keeps what it had. */
  function* behind(p) {
    const at = new T.Vector3().fromArray(p._spot.position), far = at.distanceTo(camera.position), ray = new T.Raycaster(camera.position.clone(), at.sub(camera.position).normalize(), 0, Math.max(0, far - ball.radius * 0.02)), pieces = now.objects.flatMap(o => o.pieces);
    for (const o of pieces) {
      const { geometry: g } = o, all = (g.index || g.attributes.position).count, { start, count } = g.drawRange;
      for (let i = 0; i < all; i += 60000) { g.setDrawRange(i, 60000); const hit = ray.intersectObject(o, false).length; g.setDrawRange(start, count); if (hit) return p.classList.add('behind'); yield; }
    }
    p.classList.remove('behind');
  }
  function test() {
    for (const end = performance.now() + 4; due.length && performance.now() < end;) { testing ??= behind(due[0]); if (testing.next().done) { due.shift(); testing = null; } }
  }
  function loop(own) {
    if (own !== renderer) return;
    requestAnimationFrame(() => loop(own));
    if (need && !drawing) draw();
    if (due.length) test();
  }
  let down;
  node.addEventListener('wheel', e => { if (e.target !== canvas && zoomable(node)) { e.preventDefault(); canvas.dispatchEvent(new WheelEvent('wheel', e)); } }, { passive: false });  // over a pin it zooms too
  node.addEventListener('pointerdown', e => { down = e.target === canvas ? [e.clientX, e.clientY] : null; }, true);
  node.addEventListener('pointerup', e => {
    if (!state.picking || !renderer || !down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 4) return;
    const r = canvas.getBoundingClientRect(), ray = new T.Raycaster();
    ray.setFromCamera(new T.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), camera);
    const hit = ray.intersectObject(now.model, true)[0];
    if (!hit) return state.onmiss?.();
    const own = now.objects.find(o => o.pieces.includes(hit.object)); let o = own?.given ? own : hit.object; while (o && !o.name) o = o.parent;
    const three = v => v.toArray().map(n => Number(n.toPrecision(5))), clip = action?.getClip().name;
    state.onpick({ position: three(hit.point), ...(o ? { object: o.name } : {}), camera: { position: three(camera.position), target: three(controls.target) }, ...(action ? { time: round(action.time), ...(clip ? { clip } : {}) } : {}) });
  });
  const me = {
    node, box: () => now && around(T, now.model), clips: () => now?.clips.map(c => c.name) || [], long: () => action?.getClip().duration || 0,
    dress(to) { if (['surface', 'light', 'grid'].every(k => look[k] === to[k])) return; look = to; node.style.setProperty('--tone', to.light + '%'); paint(); },
    frame() { if (renderer) hush(() => { ball = set.frame(now.model, camera, hears.seen()); controls.target.copy(ball.center); }); },
    objects: () => now?.objects || [],
    hide(test) { gone = test; const names = now?.objects.filter(o => gone(o.name)).map(o => o.name).join('\n') || ''; if (names !== out) { out = names; paint(); } },
    follow(other) { const from = other.view(); if (camera && from) face(from); },
    view: () => camera && { position: camera.position, target: controls.target },
    choose(clip) { mixer?.stopAllAction(); const c = now?.clips.find(c => c.name === clip); action = c ? mixer.clipAction(c) : null; action?.play(); },
    seek(t) { if (!action) return; action.time = Math.min(t, action.getClip().duration); mixer.update(0); need = true; },
    update(s) {
      const moved = s.m.sha256 !== state.m.sha256;
      state = s; canvas.setAttribute('aria-label', says());
      if (resting) return;  // it catches up when it wakes
      if (moved) return show(s.m);
      if (!renderer) return;
      canvas.classList.toggle('picking', !!s.picking);
      const were = new Set([...layer.children].filter(p => p.matches('.behind')).map(p => p._id));
      layer.replaceChildren(...(s.spots || []).filter(x => x.spot?.position).map(x => { const p = pin(x, s, ''); p._spot = x.spot; p._id = x.id; p.classList.toggle('behind', were.has(x.id)); return p; }));
      if (s.focus !== focus) {
        focus = s.focus; const spot = s.spots?.find(x => x.id === focus)?.spot;
        if (spot?.position && !sees(spot)) hears.all();  // its object is hidden
        if (spot?.camera) { hears.moved(); camera.position.fromArray(spot.camera.position); controls.target.fromArray(spot.camera.target); controls.update(); }
        if (spot?.time != null) hears.moment(spot);
      }
      camera.updateMatrixWorld(); pins();  // the model itself is only drawn again when it looks different
    },
    /* The picture kept of this model, if it looks just as the model will. Otherwise it is loading. */
    recall() {
      const had = glop.shown.get(hears.id(me)); if (had) hears.had(had);
      const same = had && glop.shown.get(how(had.clips)), next = sheet(); if (same) { next.width = same.width; next.height = same.height; next.getContext('2d').drawImage(same, 0, 0); }
      swap(next); pictured = same ? state.m.sha256 : null; if (same) wait.off(true); else wait.on();
    },
    wake() { if (!resting) return; resting = false; show(state.m); },
    rest() { resting = true; leave(); close(); },
    end() { resting = true; leave(); close(true); },
  };
  return me;
}

/* A browser draws only a few models at once, so each one wakes as you come near it and rests when you leave. Those that leave go first, so those that come can use what they left. */
const coming = new WeakMap(), eye = new IntersectionObserver(rows => {
  const last = new Map(rows.map(r => [r.target, r.isIntersecting]));
  for (const near of [false, true]) for (const [node, is] of last) if (is === near) coming.get(node)?.(near);
}, { scrollMargin: '300px' });

let viewers = 0;  // each has a menu of its own
/* One set of controls for one model, or for two that turn and play together. A `bare` one is part of a text: it is turned by dragging, moves while you point at it, and has no choices. */
function viewer(node, state) {
  const each = s => s.pair || [s];
  let running = false, at = 0, clock, frame;
  let clip, clips = [];
  const choice = el('span', { hidden: true }), id = `clips:${++viewers}`, playback = footer('3d', t => { pause(); seek(t); }, () => running ? pause() : start(), choice); playback.node.hidden = true;
  let known = 0;
  const long = () => Math.max(...stages.map(s => s.long())) || known;
  const seek = t => { at = t; stages.forEach(s => s.seek(t)); playback.time(t, long()); };
  const hold = () => cancelAnimationFrame(frame), run = () => { hold(); clock = performance.now(); frame = requestAnimationFrame(tick); };
  const pause = () => { running = false; hold(); playback.face(false); };
  const start = () => { if (at >= long()) seek(0); running = true; playback.face(true); run(); };
  const tick = now => {
    const t = at + Math.max(0, now - clock) / 1000, all = long() || 1; clock = now;
    if (t >= all && !state.bare && !repeats('3d')) { pause(); return seek(all); }
    seek(t % all); frame = requestAnimationFrame(tick);
  };
  /* A moment belongs to one animation, so the time bar has only those of the one that is chosen. */
  const mark = () => { playback.repeat({}); playback.bar.update({ ...state, spots: state.spots?.filter(x => !x.spot.clip || x.spot.clip === clip), onpick: spot => state.onpick(clip ? { ...spot, clip } : spot) }); };
  const choose = name => { clip = name; choice.replaceChildren(glop.choose({ id, label: 'Animation', options: clips.map(c => ({ id: c, name: c || 'Animation' })), picked: clip, set: name => { choose(name); choice.querySelector('button').focus(); } })); stages.forEach(s => s.choose(name)); seek(0); mark(); };
  /* One view shows all of everything, so sizes compare fairly. Until you turn it, it is fitted again to every new size, but not when only the side bar beside it takes or gives back room. */
  let untouched = true, back = null;
  const rooms = new Map(), sized = s => {
    const body = node.closest('.body'), size = n => n && `${n.clientWidth} ${n.clientHeight}`, was = rooms.get(s), now = { all: size(body), own: size(node) }; rooms.set(s, now);
    if (untouched && !(was && body && was.all === now.all && was.own !== now.own)) reset();
  };
  const reset = () => { untouched = true; stages.forEach(s => s.frame()); }, moved = () => { untouched = false; };
  const turned = from => stages.forEach(s => { if (s !== from) s.follow(from); });
  const seen = () => stages.map(s => s.box()).filter(Boolean).reduce((a, b) => a.union(b));
  /* Two models can show one object only when both have it, and nobody can say that of two without a name. */
  const shared = () => { const all = stages.map(s => s.objects()); return all.some(a => a.length > 1) ? all[0].filter(o => all.length < 2 || o.given && all[1].some(x => x.name === o.name)).map(o => o.name) : []; };
  const dress = () => { const look = state.bare ? { ...USUAL, surface: 'Materials' } : display(), gone = hiding(state.objects, shared()); stages.forEach(s => { s.dress(look); s.hide(gone); }); };
  const where = () => { const v = !untouched && stages[0].view(); return back || { clip, at, view: v ? { position: v.position.clone(), target: v.target.clone() } : null }; };
  /* Two models are only shown once both are there and fitted into one view, or the first would change its size. */
  const met = new Set(), both = Promise.withResolvers(), together = s => { met.add(s); if (met.size === stages.length) both.resolve(); return both.promise; };
  const stages = each(state).map((s, i) => stage(s, {
    turned, moved, seen, sized, where, together, broken: (s, bad) => { broken[stages.indexOf(s)](bad); if (bad) together(s); },
    id: s => ['model', !!state.bare, ...each(state).map(x => x.m.sha256), stages.indexOf(s)].join(),
    /* From where it is seen and at which moment. Most are seen as they open. */
    from(clips = []) { const own = where(), { off = [], solo } = state.objects || {}; return JSON.stringify([off, solo || null, own.view || own.at || (own.clip ?? clips[0]) !== clips[0] ? [own.clip, own.at, own.view] : null]); },
    /* What plays a movement takes room, so it is there from the start too. */
    had(own) { if (state.bare || !own.clips.length) return; playback.node.hidden = false; known = own.long; clips = own.clips; choice.hidden = clips.length < 2; choose(back?.clip ?? clips[0]); seek(back?.at || 0); },
    ready(first) {
      clips = [...new Set(stages.flatMap(s => s.clips()))];
      const was = { clip, at, running };  // a new save of the same model carries on where it was
      pause(); playback.node.hidden = state.bare || !clips.length; choice.hidden = clips.length < 2;
      if (clips.length) choose(!first && clips.includes(was.clip) ? was.clip : clips[0]);
      if (clips.length && !first && clip === was.clip) { seek(Math.min(was.at, long())); if (was.running) start(); }
      if (first) reset();
      if (back) { const { clip, at, view } = back; if (clips.includes(clip)) { choose(clip); seek(Math.min(at, long())); } if (view) { untouched = false; stages.forEach(s => s.follow({ view: () => view })); } if (stages.every(s => s.box())) back = null; }
      if (!state.bare) tell(state.key, { objects: shared(), clips }); dress();
    },
    all: () => glop.remember(state.key, { off: [], solo: null }),
    moment(spot) {
      pause(); if (spot.clip && spot.clip !== clip) { if (!clips.includes(spot.clip)) return; choose(spot.clip); }  // a newer save may not have it any more
      seek(spot.time);
    },
  }));
  const pair = state.pair && twin(stages.map(s => s.node), state.key), scene = el('div', { class: state.bare ? 'bare' : 'scene' }, pair ? pair.frame : stages[0].node);
  if (state.bare) { node.onpointerenter = () => { if (stages[0].long()) start(); }; node.onpointerleave = pause; }
  node.append(scene, ...pair ? [pair.ends] : [], playback.node);
  const broken = each(state).map((s, i) => careful(state.pair ? stages[i].node : node, () => each(state)[i].m));  // alone, its controls go too
  coming.set(node, near => {
    stages.forEach(s => near ? s.wake() : s.rest());
    if (!near) hold();  // once it is loaded again, a movement goes on from where it was
  });
  eye.observe(node); if (!state.bare) dressed.add(dress); dress(); stages.forEach(s => s.recall());
  pair?.name(state.names, state.named);
  return { reset, where, resume(at) { back = at; stages.forEach(s => s.recall()); }, update(s) { state = { ...s, bare: state.bare, key: state.key }; each(s).forEach((x, i) => stages[i].update(x)); dress(); mark(); pair?.name(s.names, s.named); }, end() { hold(); dressed.delete(dress); learned.delete(state.key); eye.unobserve(node); coming.delete(node); stages.forEach(s => s.end()); } };
}

/* ---------- sound and video ---------- */

/* A sound played from memory, with what a player uses of the browser's own. The browser leaves some milliseconds between two rounds of a file, so with it nobody could hear whether a sound has a gap itself. */
async function taped(m, signal) {
  const raw = await glop.unpack(m, signal, null, true), room = new AudioContext(m.rate ? { sampleRate: m.rate } : {});
  let sound; try { sound = await room.decodeAudioData(raw); signal.throwIfAborted(); } catch (e) { room.close(); throw e; }
  let from = null, at = 0, since = 0, loop = true;
  const long = sound.duration, now = () => { const t = from ? at + room.currentTime - since : at; return from && loop ? t % long : Math.min(t, long); };
  const quiet = () => { if (from) { from.onended = null; from.stop(); from.disconnect(); } from = null; };
  const own = {
    duration: long, get paused() { return !from; }, get currentTime() { return now(); }, set currentTime(t) { const on = !!from; at = Math.max(0, Math.min(t, long)); quiet(); if (on) own.play(); own.onseeked?.(); },
    set loop(on) { if (on === loop) return; at = now(); since = room.currentTime; loop = on; if (from) from.loop = on; },
    async play() {
      if (from) return; if (at >= long) at = 0;
      from = room.createBufferSource(); from.buffer = sound; from.loop = loop; from.connect(room.destination); from.onended = () => { at = long; quiet(); own.onpause?.(); own.onended?.(); };
      from.start(0, at); since = room.currentTime; own.onplay?.(); return room.resume();
    },
    pause() { if (!from) return; at = now(); quiet(); own.onpause?.(); },
    end() { quiet(); room.close(); },
  };
  return own;
}
const LONGEST = 600;  // seconds of a sound that are held in memory to repeat it, about 230 MB
/* Plays a sound or a video. `extra` is the picture of a video, and a sound has its wave. Full size has the footer below. A `small` sound has only a round button over its wave, which turns into Stop and always goes back to the start. */
function player(node, state, media, { extra, small } = {}) {
  const sound = media.nodeName === 'AUDIO', peaks = m => m.peaks?.length ? m.peaks : Array(60).fill(.25), go = t => { until = null; ready(); round(); deck.currentTime = t; tick(); }, press = () => deck.paused ? start() : halt();
  const wave = sound ? timebar(go, { peaks: peaks(state.m), play: () => start(), small }) : null, below = small ? null : footer(sound ? 'sound' : 'video', go, press), bar = wave || below.bar;
  const button = small ? el('button', { type: 'button', class: 'play', onclick: press }) : null, clock = small ? el('span', { class: 'clock' }) : null;
  let focus, until = null, ended = false, told = 0, frames, again = () => {};
  /* What plays: the browser's own player, or while a sound repeats the one in memory, which takes over at the same place as soon as it is there. A range someone marked plays once, also when it ends where the file does. */
  let deck = media, taping = null;
  const change = to => { const t = deck.currentTime, on = !deck.paused; deck.pause(); if (deck !== media) deck.end(); deck = to; deck.currentTime = t; round(); if (on) begin(deck); };
  const drop = () => { taping?.abort(); taping = null; if (deck !== media) change(media); };
  const round = () => { if (!small) deck.loop = repeats(sound ? 'sound' : 'video') && until == null && !large(); };
  const large = () => sound && !state.m.link && (state.m.parts === 0 || Number.isFinite(media.duration) && media.duration > LONGEST);
  let gap = !sound;
  const repeat = () => {
    if (small) return;
    if (large() || !sound || state.m.link || !state.m.parts || !repeats('sound')) drop();
    else if (!taping && media.readyState) {
      const own = taping = new AbortController();
      taped(state.m, own.signal).then(tape => { if (own.signal.aborted) return tape.end(); gap = false; Object.assign(tape, { onplay: media.onplay, onpause: media.onpause, onended: media.onended, onseeked: tick }); change(tape); repeat(); }, () => { if (!own.signal.aborted) { gap = true; repeat(); } });
    }
    round(); below.repeat({ gap: gap || !!state.m.link || sound && !state.m.parts, large: large() });
  };
  /* A small one asks for its file once it is played. On another site it asks at once, which is the only way to know its length and whether it is still there. */
  const ready = () => { if (!media.src) media.src = state.m.src; }, start = () => { ready(); begin(deck); }, halt = () => { until = null; deck.pause(); round(); if (small) media.currentTime = 0; };
  const face = () => { if (below) return below.face(!deck.paused); const says = media.paused ? 'Play' : 'Stop'; button.replaceChildren(icon(media.paused ? 'play' : 'stop')); button.title = says; button.setAttribute('aria-label', `${says} ${state.m.name}`); };
  const tick = () => {
    if (until != null && deck.currentTime >= until) { const end = until; halt(); deck.currentTime = end; }  // it rests at the end of the range, however late this frame came
    const long = Number.isFinite(media.duration) ? media.duration : state.m.seconds || 0; if (long && !small && long !== told) measured(state.m, { long: told = long }); wave?.time(deck.currentTime, long); if (below) below.time(deck.currentTime, long); else clock.textContent = long ? glop.clock(long) : ''; again();
  };
  const loop = () => { cancelAnimationFrame(frames); if (ended || deck.paused) return; tick(); frames = requestAnimationFrame(loop); };
  media.onplay = () => { claim(me); face(); loop(); };
  media.onpause = () => { face(); tick(); };
  media.onended = () => { if (sound) { halt(); deck.currentTime = 0; } };
  media.onseeked = tick;
  /* Some recorders leave the length out. Jumping past the end makes the browser work it out. */
  media.onloadedmetadata = () => { if (small) broken(false); if (media.duration === Infinity) { const t = media.currentTime; media.ondurationchange = () => { if (Number.isFinite(media.duration)) { media.ondurationchange = null; media.currentTime = t; } }; media.currentTime = 1e7; } tick(); repeat(); if (!small && !sound) measured(state.m, { w: media.videoWidth, h: media.videoHeight }); };
  media.onloadeddata = () => { if (!sound) begins(media, state.m); broken(false); }; media.onerror = () => broken(true);
  node.append(...extra ? [extra.node] : [], ...wave ? [el('div', { class: 'voice' }, wave.node, ...small ? [button, clock] : [])] : [], ...below ? [below.node] : []);
  const broken = careful(node, () => state.m); if (!small) broken(null);
  again = () => extra?.update(state);
  const update = s => {
    if (s.m.src !== state.m.src) {
      drop(); gap = !sound;
      const t = media.currentTime, on = !media.paused, was = sound ? null : frame(media); if (small) broken(false);
      if (small && !on && !s.m.link) { media.removeAttribute('src'); media.load(); } else { media.src = s.m.src; media.currentTime = t; if (!small) { state = s; broken(null, was); } }
      wave?.wave(peaks(s.m)); if (on) begin(media);
    }
    state = s; repeat(); bar.update(s); extra?.update(s); if (extra) media.setAttribute('aria-label', s.m.name); face();
    /* Choosing a comment goes to its moment. A sound also plays from there, up to the end of a range. One you are still writing, or had open before a reload, stays quiet. */
    if (s.focus !== focus) {
      focus = s.focus; const spot = s.spots?.find(x => x.id === focus)?.spot;
      if (spot?.time != null) { until = null; deck.pause(); deck.currentTime = spot.time; if (sound && started && focus !== 'draft') { until = spot.until ?? null; begin(deck); } round(); }
    }
  };
  const me = { halt };
  let started = false;
  if (small && state.m.link) ready();
  tick(); update(state); started = true;
  return { update, where: () => small ? null : deck.currentTime, resume(at) { deck.currentTime = at; }, end() { ended = true; drop(); bar.end(); letGo(media); if (playing === me) playing = null; } };
}

/* ---------- full size ---------- */

const FULL = {
  image: (node, state) => {
    const img = photo({}, { draggable: 'false' }), p = picture(img), scene = el('div', { class: 'scene' }), seen = lens(scene, [p.node], state.key);
    const update = s => { state = s; img.loads(s.m.src); img.alt = zooms(s.m.name, node); p.update(s); seen.update(s); };
    scene.append(...seen.frames); node.append(scene); if (state.m.w) seen.load(state.m.w, state.m.h); watched(img, node, () => state.m, { there() { seen.load(img.naturalWidth, img.naturalHeight); measured(state.m, { w: img.naturalWidth, h: img.naturalHeight }); } }); update(state);  // its size is known, so nothing moves once it is there
    return { ...seen, update, end() { seen.end(); img.ends(); } };
  },
  video: (node, state) => { const v = el('video', { src: state.m.src, playsinline: true, preload: 'auto', 'aria-label': state.m.name }); v.onclick = () => v.paused ? begin(v) : v.pause(); const seen = picture(v, () => v.currentTime), size = m => { if (m.w) { seen.node.style.setProperty('--w', m.w); seen.node.style.setProperty('--h', m.h); } }; size(state.m);
    return player(node, state, v, { extra: { ...seen, update(s) { size(s.m); seen.update(s); } } }); },
  sound: (node, state) => { const a = el('audio', { src: state.m.src, preload: 'auto' }); node.append(a); return player(node, state, a); },
  '3d': viewer,
};
FULL.gif = FULL.image;

/* Buttons only some kinds need. Each gets what the kind's own code returned. */
const TOOLS = {
  '3d': () => [['reset', 'Reset view', live => live.reset()]],
  image: key => { const { away, small = true } = learned.get(key) || {}; return [away ? ['fit', 'Fit to view', live => live.rest()] : ['actual', 'Actual size', live => live.actual(), small]]; },
};
TOOLS.gif = TOOLS.image;
/* Every button of the header has a key, so a button that comes or goes while you press another never turns that one into its neighbor. */
const button = (name, label, run, disabled) => el('button', { key: name, type: 'button', class: 'plain', title: label, 'aria-label': label, disabled, onclick: run }, icon(name));
const kindOf = m => ({ '3d': 'model', text: 'words' })[m.kind] || m.kind;

/* Every file is shown by the one viewer: what you can do with it, and the file itself with a side bar beside it. A frame has its name and the buttons in its header. Where a file fills its space, whatever is above it holds the buttons, and its name lies in its corner unless that says it already. Two files each have their name in the corner. */
const shown = (e, key) => e.currentTarget.closest('.full') || [...document.querySelectorAll('.full')].findLast(n => n._key === key);
/* The side bar holds the comments, how a model is drawn or what is known about a file, one at a time. What is open and how much room it has belong to the `place`, so they stay as you go from file to file there and change nothing anywhere else. A file that has nothing for it has no side bar. */
function pieces(m, key, body, { title, tools, notes, seen = m, about = [m], place = key }) {
  const at = 'sidebar:' + place, open = glop.memory(at).open, two = about.length > 1, show = to => { if (open === 'comments' && to !== open) talk?.leave(); glop.remember(at, { open: to }); };
  const talk = notes && glop.talk(notes, m, key, learned.get(key)?.clips, { shown: open === 'comments', show: () => show('comments') }), from = original(seen);
  const now = { comments: talk, options: m.kind === '3d', info: about[0].info, 'info:2': about[1]?.info }[open] ? open : null, facts = now?.startsWith('info') && about[now === 'info' ? 0 : 1];
  const toggle = (to, how, ...inside) => el('button', { key: to, type: 'button', class: 'plain', 'data-opens': to, 'aria-pressed': String(now === to), onclick: () => show(now === to ? null : to), ...how }, inside);
  /* The name of a file opens File info when something is known about it. */
  const named = i => {
    const f = about[i], name = !two && title || f.name, to = i ? 'info:2' : 'info', on = now === to;
    return f.info ? glop.naming(name, { opens: to, icon: 'info', what: 'file info', of: two && name, on, run: () => show(on ? null : to) }) : el('strong', { key: to }, name);
  };
  const label = 'Display options', bar = now && { comments: ['Comments', () => talk.body()], options: [label, () => options(m, key)] }[now] || ['File info', () => known(facts, two)];
  /* The button that opened it gets the focus back. */
  const shut = e => { const all = shown(e, key), near = all.closest('.record, dialog, main') || all; show(null); setTimeout(() => (all.querySelector(`[data-opens="${now}"]`) || near.querySelector(`[data-opens="${now}"]`))?.focus({ preventScroll: true })); };
  const its = {
    key, kind: kindOf(m), called: title || about.map(f => f.name).join(' vs '), hint: talk?.hint, onshut: talk?.onshut, at, aside: now ? sidebar(at, now, `${key}/${now}`, bar[0], facts && two ? `File info for ${facts.name}` : bar[0], shut, bar[1]()) : null, body: () => body({ ...talk?.state, objects: glop.memory(key), named }), corner: two ? null : () => named(0),
    title: el('span', { class: 'file-name' }, two ? [title ? el('strong', {}, title) : null, el(title ? 'span' : 'strong', { class: title ? 'soft' : null }, about.map(f => f.name).join(' vs '))] : named(0), !title && seen.bytes ? el('span', { class: 'soft' }, glop.size(seen.bytes)) : null, (says => says && el('span', { class: 'soft within' }, says))(within(seen))),
    tools: [
      tools,
      talk ? toggle('comments', (says => ({ title: now === 'comments' ? says : 'Comments', 'aria-label': says }))(now === 'comments' ? 'Close comments' : talk.open ? `Comments, ${talk.open} open` : 'Comments'), icon('comment'), talk.open ? String(talk.open) : null) : null,
      m.kind === '3d' ? toggle('options', (says => ({ title: says, 'aria-label': says }))(now === 'options' ? 'Close display options' : label), icon('sliders')) : null,
      (TOOLS[m.kind]?.(key) || []).map(([name, label, run, off]) => button(name, label, e => run(shown(e, key).querySelector('.view')._live), off)),
      from ? el('a', { class: 'button plain', ...from, 'aria-label': from.title }, icon('open')) : null,
      ['image', 'gif', 'video', '3d'].includes(m.kind) && document.fullscreenEnabled ? button('full', alone(key) ? 'Exit full screen' : 'Full screen', e => document.fullscreenElement ? document.exitFullscreen() : shown(e, key).requestFullscreen()) : null],
  };
  /* What is above a file shows these: the header of the popup, or the row of subtabs. A button is in one place at a time, so there are none while the file has a header of its own. */
  return { ...its, above: alone(key) ? null : its.tools };
}
/* A side bar beside a file, or below it when there is little room. It never lies over the file, and its edge can be dragged. */
const sidebar = (at, kind, key, title, label, shut, inside) => { const says = title.toLowerCase(); return el('aside', { key, class: 'sidebar', 'aria-label': label }, glop.edge('sidebar', `Resize ${says}`, 'left', at), glop.edge('sidebar-height', `Resize ${says}`, 'above', at),
  el('header', {}, el('h3', {}, title), el('button', { type: 'button', class: 'plain', title: 'Close', 'aria-label': `Close ${says}`, onclick: shut }, icon('close'))), el('div', { class: 'holds ' + kind.replace(/:.*/, ''), 'data-place': key }, inside)); };
/* How models are drawn. Which objects are hidden belongs to one model, and the rest is the same for all. */
function options(m, key) {
  const now = display();
  const own = glop.memory(key), all = learned.get(key)?.objects || [], gone = hiding(own, all), hidden = all.filter(gone), solo = all.includes(own.solo) ? own.solo : null, show = change => glop.remember(key, change);
  const section = (name, says, ...inside) => { const open = now.section === name; return el('section', { key: name, class: open ? 'open' : null }, el('h4', {}, el('button', { type: 'button', class: 'plain', 'aria-expanded': String(open), onclick: () => setDisplay({ section: open ? '' : name }) }, icon('right'), name, open || !says ? null : el('span', { class: 'soft' }, says))), open ? el('div', { class: 'choices' }, inside) : null); };
  return [
    section('Rendering', now.surface, Object.keys(SURFACES).map(name => el('button', { type: 'button', class: 'plain', 'aria-pressed': String(now.surface === name), onclick: () => setDisplay({ surface: name }) }, name))),
    all.length ? section('Objects', solo ? `Solo: ${solo}` : !hidden.length ? 'All shown' : hidden.length === all.length ? 'None shown' : `${all.length - hidden.length} of ${all.length} shown`,
      el('button', { type: 'button', class: 'link', title: 'Show all objects', disabled: !hidden.length, onclick: () => show({ off: [], solo: null }) }, 'Show all'),
      all.map(name => { const off = gone(name), way = off ? 'Show' : 'Hide'; return el('div', { key: name, class: 'object' + (off ? ' off' : '') },
        el('button', { type: 'button', class: 'plain', title: way, 'aria-label': `${way} ${name}`, onclick: () => show({ off: off ? hidden.filter(n => n !== name) : [...hidden, name], solo: null }) }, icon(off ? 'hidden' : 'shown'), el('span', {}, name)),
        el('button', { type: 'button', class: 'link', title: solo === name ? 'End solo' : 'Show only this object', 'aria-label': `Solo ${name}`, 'aria-pressed': String(solo === name), onclick: () => show({ solo: solo === name ? null : name }) }, 'Solo')); })) : null,
    section('Scene', now.grid ? 'Grid on' : null,
      el('label', {}, 'Brightness', el('input', { type: 'range', min: 20, max: 96, value: now.light, 'aria-label': 'Scene brightness', oninput: e => { trying = { light: +e.target.value }; dressed.forEach(dress => dress()); }, onchange: e => setDisplay({ light: +e.target.value }) })),
      el('label', {}, el('input', { type: 'checkbox', checked: now.grid, onchange: e => setDisplay({ grid: e.target.checked }) }), 'Grid'))];
}
/* What is known about a file: why it is there, what it is, what is in it from elsewhere and what made it. In a comparison it says which of the two it is about. */
const TYPES = { image: 'Image', gif: 'Animated GIF', video: 'Video', sound: 'Sound', '3d': '3D model', text: 'Text', file: 'Other file', 'web-video': 'Web video', 'web-page': 'Web page' };
const NOT = 'Not recorded', LACKING = { author: 'Author', license: 'License', sources: 'Sources', tools: 'Made with' };
const away = (link, words) => /^https?:/.test(link) ? el('a', { href: link, target: '_blank', rel: 'noopener noreferrer' }, words) : words;
const host = link => { try { return new URL(link).host; } catch { return link; } }, site = link => host(link).replace(/^www\./, '');
const FACTS = { 'file-type': f => glop.pill(TYPES[f.value] || f.value, f.name, f.icon), choice: f => glop.pill(f.value, f.name, f.icon), bytes: f => glop.size(f.value), time: f => glop.time(f.value, 'full'), user: f => glop.user(f.value), date: f => glop.time(f.value + 'T00:00', 'date'), number: f => f.value.toLocaleString() };
const origin = e => {
  const terms = e.license, copy = terms?.copy;
  return el('section', {}, el('h5', {}, e.link ? away(e.link, e.name) : e.name), e.from ? el('p', { class: 'soft' }, `From ${e.from.join(', ')}`) : null, glop.pairs([
    ['Author', e.author], ['Version', e.version], ['Edited', e.changed == null ? null : e.changed ? 'Yes' : 'No'], ['Downloaded from', e.via && away(e.via, site(e.via))],
    ['License', terms && [terms.link ? away(terms.link, terms.name) : terms.name, copy ? [' ', copy.kind === 'missing' ? el('span', { class: 'soft' }, 'Saved copy missing') : el('button', { type: 'button', class: 'link', onclick: () => glop.open(glop.fileLink(copy)) }, 'Saved copy')] : null]],
    ['Credit', terms?.credit], ['Note', e.note], ...(e.unrecorded || []).map(k => [LACKING[k], el('span', { class: 'soft' }, NOT)])]));
};
function known(m, named) {
  const { note, facts, sources, tools, unrecorded = [] } = m.info, size = learned.get('size:' + m.src) || {}, long = size.long || m.seconds, soft = words => el('p', { class: 'soft' }, words);
  const own = facts.map(f => [f.name, (FACTS[f.kind] || (f => f.value))(f)]), at = facts.findIndex(f => f.id === 'size') + 1 || own.length;
  own.splice(at, 0, ['Dimensions', size.w && `${size.w} × ${size.h}`], ['Length', long && glop.clock(long)]);
  /* What came along with another file says nothing about this one, which may not have its own recorded. */
  const part = (name, id, rows) => el('section', {}, el('h4', {}, name), !rows ? soft(NOT) : !rows.length ? soft('Nothing from outside included') : rows.map(origin), rows?.length && unrecorded.includes(id) ? soft(`${NOT} for this file itself`) : null);
  return el('div', { class: 'facts' }, named ? el('h4', {}, m.name) : null,
    note ? el('p', {}, note) : null, glop.pairs(own), !sources && !tools ? soft('No sources or tools recorded.') : [part('Sources', 'sources', sources), part('Made with', 'tools', tools)]);
}
const header = p => el('header', { class: 'bar' }, p.title, el('span', { class: 'push' }), el('div', { class: 'tools' }, p.tools));
/* The name of a file over its corner, in the same place for every kind of file. */
const corner = name => el('div', { key: 'corner', class: 'corner' }, name);
/* The body has a key, so the file stays as you left it when the header comes or goes. */
const inside = (p, head, how, name) => el('div', { class: ['full', p.kind, how].filter(Boolean).join(' '), key: p.key, role: 'group', 'aria-label': p.called, onshut: p.onshut }, head,
  el('div', { key: 'body', class: 'body' + (p.aside ? ' both' : ''), style: p.aside ? glop.edge.kept(['sidebar', 'sidebar-height'], p.at) : null }, p.body(), name && corner(name), p.hint ? el('p', { key: 'hint', class: 'hint', role: 'status' }, p.hint) : null, p.aside));
const framed = p => inside(p, header(p)), alone = key => document.fullscreenElement?._key === key;
/* A file that fills all the space it is given, with nothing around it. `titled` when what is above it says its name. With the whole screen to itself it needs its own header, since what held its buttons is out of sight. */
glop.filled = (p, titled) => alone(p.key) ? inside(p, header(p), 'fill') : inside(p, null, 'fill', titled ? null : p.corner?.());
const view = (m, state, key) => leaves(m) ? el('div', { class: 'view', key }, el('a', original(m), glop.cover(m, key))) : m.kind === 'text' ? el('div', { class: 'view words', key, 'data-place': key }, glop.words(m, key))
  : !FULL[m.kind] ? el('div', { class: 'view', key }, absent(m, ABSENT[m.kind] ? m.kind : 'file'))
  : still(`${key}:${m.kind}`, { class: `view ${kindOf(m)}` }, { ...state, m, key }, FULL[m.kind]);

/* how: { title, tools, notes, place } are all optional. `title` stands in for the file's name, `notes` turns comments on, see glop.commentsOn, and `place` is what the side bar belongs to, which is the viewer itself without one. */
glop.viewer = (m, how = {}, key = 'full') => { m = seenAs(m); return pieces(m, key, state => view(m, state, key), how); };
glop.full = (m, how, key) => framed(glop.viewer(m, how, key));

/* ---------- two at once ---------- */

/* Three ways to compare, for pictures and models alike. Split has a divider and Overlay fades. Each comparison keeps its own, so changing one never moves the rest of the page. */
const WAYS = ['Side by side', 'Split', 'Overlay'], way = key => glop.memory(key).way || WAYS[0];
/* A drag moves a picture and turns a model, so you compare by dragging the divider or the slider. */
function twin(panes, key) {
  const mine = glop.memory(key), divider = el('i', { class: 'divider' }), frame = el('div', { class: 'twin' }, panes, divider);
  for (const p of panes) p.setAttribute('role', 'group');
  const range = el('input', { type: 'range', min: 0, max: 100, value: mine.cut ?? 50 }), sides = [el('span'), el('span')], corners = panes.map(() => corner(null)), ends = el('div', { class: 'ends' }, sides[0], range, sides[1]);
  frame.append(...corners);  // not in the pictures, which are cut and faded
  const draw = () => {
    const cut = +range.value, split = way(key) === 'Split', over = way(key) === 'Overlay';
    frame.classList.toggle('stacked', split || over); ends.hidden = !split && !over; divider.hidden = !split; divider.style.left = cut + '%';
    panes[1].style.clipPath = split ? `inset(0 0 0 ${cut}%)` : ''; panes[1].style.opacity = over ? 1 - cut / 100 : '';
  };
  const keep = () => glop.remember(key, { cut: +range.value }, true), slide = e => { const r = frame.getBoundingClientRect(); range.value = 100 * (e.clientX - r.left) / r.width; draw(); };
  divider.onpointerdown = e => { if (e.button) return; divider.setPointerCapture(e.pointerId); slide(e); };
  divider.onpointermove = e => { if (divider.hasPointerCapture(e.pointerId)) slide(e); };
  divider.onpointerup = keep; range.oninput = draw; range.onchange = keep;
  /* What each side is called, and how that is drawn. Choosing another asset to compare with changes it. */
  const name = (names, named) => { range.setAttribute('aria-label', `Compare ${names[0]} and ${names[1]}`); names.forEach((n, i) => { sides[i].textContent = n; panes[i].setAttribute('aria-label', n); const was = corners[i].firstChild; was ? glop.morph(was, named(i)) : corners[i].append(named(i)); }); draw(); };
  return { frame, ends, name };
}
/* Both pictures are drawn at one size, that of the larger one, and move together. */
function matched(node, { all, names, named, key }) {
  const images = all.map(() => photo({}, { draggable: 'false' })), scene = el('div', { class: 'scene' }), seen = lens(scene, images.map(img => el('div', { class: 'picture' }, img)), key), panes = seen.frames.map(f => el('div', { class: 'pane' }, f)), pair = twin(panes, key);
  const load = () => { const [w, h] = all.map((m, i) => m.w ? [m.w, m.h] : [images[i].naturalWidth, images[i].naturalHeight]).reduce((a, b) => b[0] * b[1] > a[0] * a[1] ? b : a); if (w) seen.load(w, h); };
  const update = s => { all = s.all; all.forEach((m, i) => { images[i].alt = zooms(m.name, node); images[i].loads(m.src); }); pair.name(s.names, s.named); };
  images.forEach((img, i) => watched(img, panes[i], () => all[i], { there() { load(); measured(all[i], { w: img.naturalWidth, h: img.naturalHeight }); } })); scene.append(pair.frame); node.append(scene, pair.ends);
  update({ all, names, named }); load();
  return { ...seen, update, end() { seen.end(); images.forEach(img => img.ends()); } };
}
/* Every comparison has the same frame. Sounds, videos, files of two kinds and one that is gone have only one way: side by side. The files of two versions often share a name, so here each goes by the name of its side. */
glop.pair = (a, b, names, key = 'compare', how = {}) => {
  [a, b] = [a, b].map(seenAs);
  const all = (...kinds) => kinds.includes(a.kind) && kinds.includes(b.kind), pictures = all('image', 'gif'), both = pictures || all('3d');
  const switcher = both ? glop.either('Comparison', WAYS, way(key), to => glop.remember(key, { way: to })) : null;
  const sides = [a, b].map((m, i) => ({ ...m, name: names[i] }));
  const body = ({ objects, named }) => pictures ? still(key + ':pictures', { class: 'view pictures' }, { all: sides, names, named, key }, matched)
    : all('3d') ? still(key + ':models', { class: 'view model' }, { pair: sides.map(m => ({ m })), names, named, key, objects }, viewer)
    : el('div', { class: 'view pair' }, el('div', { class: 'twin' }, sides.map((m, i) => el('div', { key: 'side' + i, class: 'pane', role: 'group', 'aria-label': m.name }, view(m, {}, key + i), corner(named(i))))));
  return pieces(both ? a : { ...a, kind: 'pair' }, key, body, { title: how.title, seen: {}, about: sides, place: how.place, tools: [how.tools, switcher] });
};
glop.compare = (a, b, names, key, how) => framed(glop.pair(a, b, names, key, how));

/* ---------- small, on a card ---------- */

/* Some links the viewer cannot show, so they open on their own site. They look alike: the site's own icon and address, over their picture if there is one, and a sign in the corner that says so. */
const leaves = m => m.kind.startsWith('web-'), leaving = m => [el('div', { class: 'leaves' }, emblem(host(m.link)), el('span', {}, site(m.link))), el('span', { class: 'badge' }, icon('open', 'Opens in a new tab'))];
/* The icon comes from the site itself and from nowhere else. Many have none there or refuse it, and get a globe. */
const iconless = new Set(), emblem = at => {
  const img = iconless.has(at) ? icon('globe') : photo({ src: `https://${at}/favicon.ico` }, { alt: '', loading: 'lazy' }), box = el('div', { class: 'emblem' }, img);
  img.onload = () => box.classList.add('found'); img.onerror = () => { if (navigator.onLine) iconless.add(at); img.replaceWith(icon('globe')); };
  return box;
};
const hover = (node, on, off) => { const over = node.closest('.card, .tile') || node; over.addEventListener('pointerenter', on); over.addEventListener('pointerleave', off); };
const COVER = {
  image: (node, { m }, img = node.appendChild(photo({}, { alt: '' })), there) => {
    const src = () => glop.thumbnail(m).src, load = () => { if (here) img.loads(src()); }; let here = !!glop.shown.get(src()); watched(img, node, () => m, { small: true, there }); load();
    const end = glop.near(node, is => { here = is; load(); }); return { update(s) { m = s.m; load(); }, end() { end(); img.ends(); } };
  },
  /* Anything that moves shows a still first frame, so a wall of cards stays calm, and moves while you point at its card. */
  gif: (node, { m }) => {
    const c = el('canvas'), img = photo({}); let live = null; node.append(c, el('span', { class: 'badge' }, 'GIF'));
    const own = COVER.image(node, { m }, img, () => { c.width = img.naturalWidth; c.height = img.naturalHeight; c.getContext('2d').drawImage(img, 0, 0); });
    hover(node, () => { const next = live = photo(m, { alt: '' }); next.onload = () => { if (live === next) c.replaceWith(next); }; }, () => { live?.replaceWith(c); live = null; });
    return { ...own, update(s) { m = s.m; own.update(s); } };
  },
  video: (node, { m }) => {
    /* It holds its file only while it is near. */
    const v = el('video', { playsinline: true, loop: true, preload: 'metadata' }), at = () => m.src + '#t=0.1', load = () => { const was = frame(v); v.src = at(); broken(null, was); }; v.muted = true; node.append(v, el('span', { class: 'badge' }, icon('play')));
    const broken = careful(node, () => m, true); broken(null); v.onerror = () => { if (v.getAttribute('src')) broken(true); }; v.onloadeddata = v.onsuspend = () => { if (v.readyState > 1) begins(v, m); if (v.readyState) broken(false); };
    hover(node, () => begin(v), () => v.pause());
    let here = false; const end = glop.near(node, is => { if (is === here) return; here = is; if (is) load(); else { const was = frame(v); letGo(v); broken(null, was); } });
    return { update: s => { m = s.m; if (here && v.getAttribute('src') !== at()) load(); }, end() { end(); letGo(v); } };
  },
  sound: (node, state) => { const a = new Audio(); a.preload = 'metadata'; return player(node, state, a, { small: true }); },
  '3d': (node, { m }) => {
    let stop = null, wait, down, left, here = false, shown; const img = el('img', { alt: '' }), broken = watched(img, node, () => m, { small: true }), c = el('canvas', { width: 0, height: 0 }), sign = el('span', { class: 'badge' }, el('span', {}, '3D'));
    const draw = async () => {
      left?.abort(); const { signal } = left = new AbortController(), own = m;
      try {
        const t = await glop.thumbnail(own, { node, signal }); if (!signal.aborted) put(t);
      } catch (e) { if (!signal.aborted) { broken(true); console.error(e); } }
    };
    const put = t => { shown = m.sha256; still(); sign.replaceChildren(...t.moves && !heavy(m) ? [icon('play')] : [], el('span', {}, '3D')); img.loads(t.src); };
    const still = () => { clearTimeout(wait); stop?.(); stop = null; img.style.visibility = ''; };
    hover(node, () => { clearTimeout(wait); if (!heavy(m)) wait = setTimeout(() => { if (shown === m.sha256) stop ??= act(m, c, () => { if (stop) img.style.visibility = 'hidden'; }); }, 80); }, still);
    /* The picture lies above the card's own link so it can be dragged. A plain click still opens the card, in a new tab if asked. */
    c.onpointerdown = e => { down = [e.clientX, e.clientY]; };
    c.onclick = e => { if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 4) return; glop.through(e, c.closest('.card, .tile')?.querySelector('h3 :is(a, button), .open')); };
    node.append(img, c, sign); const had = glop.thumbnail(m, { had: true }); if (had) put(had); else broken(null);
    const end = glop.near(node, is => { here = is; if (!is) left?.abort(); else if (shown !== m.sha256) draw(); });
    return { update: s => { if (s.m.sha256 !== m.sha256) { m = s.m; if (here) draw(); } }, end() { end(); left?.abort(); still(); img.ends(); } };
  },
};
COVER['web-page'] = (node, { m }) => { node.append(...leaving(m)); };
COVER['web-video'] = (node, state) => { const own = COVER.image(node, state); node.append(...leaving(state.m)); return own; };
glop.cover = (m, key) => m.kind === 'text' ? el('div', { class: 'thumb words', key }, el('div', { class: 'page', inert: true, 'aria-hidden': 'true' }, written({ ...m, text: opening(m.text) }, () => null, () => null)))
  : COVER[(m = seenAs(m)).kind] ? still(`${key}:${leaves(m) ? m.link : m.kind}`, { class: 'thumb ' + m.kind.replace('3d', 'model') }, { m }, COVER[m.kind])
  : el('div', { class: 'thumb' }, absent(m, ABSENT[m.kind] ? m.kind : 'file'));

/* ---------- documents ---------- */

/* A document is media like any other: a card shows its first lines, and it opens as text to read. It can show the other files listed with it at their place in the text, as part of it or on a shelf, and `shows` holds those by the path it calls them. In the same way `links` holds the place of each file a link in it leads to. Nothing else is ever loaded. */
const written = (m, show, shelf, leads) => m.markdown ? glop.text(m.text, show, shelf, leads) : el('pre', {}, m.text);
const opening = text => text.slice(0, 1200);
glop.words = (m, key) => {
  let n = 0;
  const lost = path => ({ kind: 'unlisted', name: `${path} is not listed with this document, so it is not shown.` });
  return el('div', { class: 'page' }, written(m, (path, says) => glop.inline(m.shows?.[path] || lost(path), `${key}:${path}`, says || ''),
    rows => glop.shelf(rows.map(([says, path]) => m.shows?.[path] ? { ...m.shows[path], name: says || m.shows[path].name } : lost(path)), `${key}:files${n++}`),
    path => m.links?.[path] && glop.placeLink(m.links[path])));
};

/* The third look of a file, between small on a card and full size: a part of the text. It is as wide as the column at most and never larger than it is, with nothing around it. `says` is what someone wrote about it, and a file of its own only has the name it was given. */
const INLINE = {
  image: (node, { m }) => {
    const img = photo({}, { alt: '', width: m.w, height: m.h }), open = el('button', { type: 'button', class: 'look', onclick: () => glop.open(glop.fileLink(m)) }, img); node.append(open); watched(img, node, () => m, { there() { img.width = img.naturalWidth; img.height = img.naturalHeight; } });
    const update = s => { m = s.m; open.setAttribute('aria-label', `Open ${m.name}`); img.loads(m.src); }; update({ m });
    return { update, end: () => img.ends() };
  },
  video: (node, { m }) => {
    const v = el('video', { src: m.src, controls: true, playsinline: true, preload: 'metadata', width: m.w, height: m.h }), broken = careful(node, () => m), me = { halt: () => v.pause() }; v.onplay = () => claim(me); v.onerror = () => broken(true); v.onloadeddata = v.onsuspend = () => { if (v.readyState > 1) begins(v, m); if (v.readyState) broken(false); }; node.append(v); broken(null);
    const update = s => { m = s.m; v.setAttribute('aria-label', m.name); if (v.getAttribute('src') !== m.src) { const was = frame(v); v.src = m.src; broken(null, was); } }; update({ m });
    return { update, end() { letGo(v); if (playing === me) playing = null; } };
  },
  sound: COVER.sound,
  '3d': (node, { m }) => viewer(node, { m, key: node._key, bare: true }),
};
INLINE.gif = INLINE.image;
glop.inline = (m, key, says) => {
  m = seenAs(m);
  const own = m.name === (m.listed || '').split('/').at(-1) ? null : m.name, kind = kindOf(m), words = says ?? (m.kind in INLINE ? own : null);
  const shown = m.kind in INLINE ? still(`${key}:${m.kind}`, { class: 'inline ' + kind }, { m: { ...m, name: words || m.name } }, INLINE[m.kind])
    : m.kind === 'text' ? el('pre', { key }, m.text) : m.kind === 'file' ? glop.shelf([m], key) : m.kind === 'web-page' ? el('a', original(m), m.name)
    : m.kind === 'web-video' ? el('a', { key, class: 'inline', ...original(m) }, glop.cover(m, key)) : absent(m, m.kind);
  return el('figure', {}, shown, words ? el('figcaption', {}, words) : null);
};

/* Files, one look everywhere: a picture of each with its name, then a plain list of those with nothing to see. Choose one to open it full size, or on its own site when it can only be seen there. With `to` it opens that link instead. A `part` opens itself, also when the picture on it is a link. */
const SEEN = ['image', 'gif', 'video', 'sound', '3d', 'web-video', 'web-page', 'text'];
const leave = m => { const to = original(m); return el('a', { class: 'open', ...to, 'aria-label': `${to.title}: ${m.name}, opens in a new tab` }); };
/* `comments` is how many of them are open. Its name opens it too, since a click on the wave of a sound plays it. */
glop.tile = (m, key, open) => el('figure', {}, el('div', { class: 'tile' }, open, glop.cover(m, key)), el('figcaption', { onclick: open ? e => glop.through(e, e.currentTarget.parentNode.querySelector('.open')) : null }, m.name, m.comments ? el('span', { class: 'talked' }, icon('comment', `${m.comments} open ${m.comments === 1 ? 'comment' : 'comments'}`), String(m.comments)) : null));
/* With `stands`, the statuses there are, the files come in a group for each status, the maker's own first. Then everything has a picture, also what cannot be seen. */
glop.shelf = (files, key, stands) => {
  files = files.map((m, i) => ({ ...seenAs(m), key: `${key}:${m.id ?? i}` }));
  const open = (m, kind, ...inside) => el('button', { type: 'button', class: kind, 'aria-label': `Open ${m.name}`, onclick: () => glop.open(m.to || glop.fileLink(m)) }, inside);
  const way = m => m.kind === 'nothing' ? null : leaves(m) && !m.part ? leave(m) : open(m, 'open');
  const tiles = rows => rows.length ? el('div', { class: 'tiles' }, rows.map(m => glop.tile(m, m.key, way(m)))) : null;
  if (stands) return el('div', { class: 'shelf grouped' }, glop.groups(key, [{ id: 'live', name: 'Working', tone: 'blue' }, ...stands].map(c => ({ ...c, rows: files.filter(m => (m.live ? 'live' : m.status) === c.id) })), tiles));
  const rest = files.filter(m => !SEEN.includes(m.kind));
  return el('div', { class: 'shelf' }, tiles(files.filter(m => SEEN.includes(m.kind))),
    rest.length ? el('ul', { class: 'others' }, rest.map(m => el('li', {}, GONE[m.kind] ? el('span', { class: 'soft' }, GONE[m.kind](m)) : open(m, 'plain', icon('file'), m.name, el('span', { class: 'soft' }, glop.size(m.bytes)))))) : null);
};
});
