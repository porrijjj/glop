/* The base of the dashboard: data comes in, a layout says which views show it, and drawing keeps your place.
   It knows no kinds of record and no kinds of file. widgets.js, comments.js, media.js and views.js register those with the
   same calls an extension uses. */
(() => {
'use strict';
const glop = window.glop = {};
const home = document.currentScript.src.replace(/app\/glop\.js.*$/, '');

/* ---------- drawing ---------- */

glop.el = (tag, props = {}, ...kids) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'key') n._key = v;
    else if (k.startsWith('on')) { n[k] = v; (n._on ??= []).push(k); }
    else if (k === 'value') { n.value = v; n._value = v; }
    else n.setAttribute(k, v === true ? '' : v);
  }
  n.append(...kids.flat(9).filter(k => k != null && k !== false && k !== ''));
  if (n._value != null && tag === 'select') n.value = n._value;
  return n;
};
const { el } = glop;

/* Something with a life of its own, such as a playing sound or a turned model. Drawing again passes it
   new state and never rebuilds it. make(node, state) returns { update(state), end() }. */
glop.still = (key, props, state, make) => {
  const n = el('div', { ...props, key });
  n._still = { state, make };
  return n;
};
function each(node, run) {
  if (node._still) run(node);
  for (const c of node.children || []) each(c, run);
}
const mount = node => each(node, n => {
  if (n._live) return;
  try { n._live = n._still.make(n, n._still.state) || {}; } catch (e) { n._live = {}; n.replaceChildren(glop.broken('Could not display this', e)); }
});
const unmount = node => each(node, n => { try { n._live?.end?.(); } catch (e) { console.error(e); } n._live = null; });

/* Two neighbors with one key would be taken for each other, so the second gets its own. */
function apart(parent) {
  const taken = new Set();
  for (const c of parent.childNodes) if (c._key != null) { let k = c._key; for (let n = 2; taken.has(k); n++) k = `${c._key} ${n}`; taken.add(c._key = k); }
}
/* Make `a` look like `b`, keeping every node that still belongs, so scroll, focus and typing survive. */
function morph(a, b) {
  if (a.nodeType !== b.nodeType || a.nodeName !== b.nodeName || a._key !== b._key || !a._still !== !b._still) {
    a.replaceWith(b); unmount(a); mount(b); return b;
  }
  if (a.nodeType !== 1) { if (a.data !== b.data) a.data = b.data; return a; }
  for (const { name } of [...a.attributes]) if (!b.hasAttribute(name) && !(name === 'open' && /^(DIALOG|DETAILS)$/.test(a.nodeName))) a.removeAttribute(name);
  for (const { name, value } of b.attributes) if (a.getAttribute(name) !== value) a.setAttribute(name, value);
  for (const k of a._on || []) a[k] = null;
  for (const k of a._on = b._on || []) a[k] = b[k];
  if (a._still) { a._still = b._still; try { a._live?.update?.(b._still.state); } catch (e) { console.error(e); } return a; }
  apart(b);
  const picked = a.nodeName === 'SELECT' ? a.value : null;  // its options may be other ones by now
  const old = new Map(), loose = [];
  for (const c of a.childNodes) c._key != null ? old.set(c._key, c) : loose.push(c);
  const wanted = new Set([...b.childNodes].map(c => c._key));
  for (const [k, c] of old) if (!wanted.has(k)) { old.delete(k); c.remove(); unmount(c); }
  let next = a.firstChild;
  for (const want of [...b.childNodes]) {
    let have = want._key != null ? old.get(want._key) : loose[0]?.nodeName === want.nodeName ? loose.shift() : null;
    if (want._key != null) old.delete(want._key);
    if (!have) { a.insertBefore(want, next); mount(want); continue; }
    if (have === next) next = next.nextSibling; else a.insertBefore(have, next);
    morph(have, want);
  }
  for (const c of [...old.values(), ...loose]) { c.remove(); unmount(c); }
  if (b._value !== undefined && b._value !== a._value) a.value = b._value; else if (picked != null) a.value = picked;
  a._value = b._value;
  return a;
}

/* A message in its place. The color says how much it matters and the icon says the same without color. */
const SIGNS = { plain: ['info', 'Note'], green: ['passed', 'Passed'], amber: ['warning', 'Warning'], red: ['failed', 'Failed'] };
glop.notice = (tone, inside, label = SIGNS[tone][1], role = null) => el('div', { class: 'notice ' + tone, role }, glop.icon?.(SIGNS[tone][0], label) || null, el('div', {}, inside));
glop.broken = (what, error) => {
  if (error) console.error(error);
  return glop.notice('red', [el('strong', {}, what), error ? el('span', {}, String(error.message || error)) : null], 'Failed', 'alert');
};
/* One broken piece says so in its own place. Everything around it carries on. */
glop.safe = (what, run) => { try { return run(); } catch (e) { return glop.broken(what, e); } };

/* ---------- your place: the address says what is open, memory keeps the small things ---------- */

const store = 'glop:' + location.pathname;
const load = (box, k, other) => { try { return JSON.parse(box.getItem(k)) ?? other; } catch { return other; } };
const save = (box, k, v) => { try { box.setItem(k, JSON.stringify(v)); } catch { /* private windows keep it until they close */ } };
/* An app that shows this page in a preview can refuse storage. Then `kept` holds everything while the page is open. */
const kept = {};
const box = name => {
  try { return window[name]; } catch { return { getItem: k => kept[k.slice(store.length)] ?? null, setItem: (k, v) => { kept[k.slice(store.length)] = String(v); }, removeItem: k => { delete kept[k.slice(store.length)]; } }; }
};
const tab = box('sessionStorage'), lasting = box('localStorage');
const memories = load(tab, store, {});
glop.memory = key => memories[key] ??= {};
glop.remember = (key, change, quiet) => { Object.assign(glop.memory(key), change); save(tab, store, memories); if (!quiet) glop.draw(); };
glop.lasting = { get: (k, other) => load(lasting, store + ':' + k, other), set: (k, v) => { save(lasting, store + ':' + k, v); glop.draw(); } };

/* How far everything with a `data-place` is scrolled. The page itself never scrolls, so whatever should come back where you left it has one. */
const places = () => Object.fromEntries([...document.querySelectorAll('[data-place]')].filter(n => n.scrollLeft || n.scrollTop).map(n => [n.dataset.place, [n.scrollLeft, n.scrollTop]]));
const putBack = old => document.querySelectorAll('[data-place]').forEach(n => { if (old[n.dataset.place]) n.scrollTo(...old[n.dataset.place]); });

/* A preview swaps in a fresh copy of the page when a file changes. The fresh copy asks the one it replaces for your place and your unsent comments. */
const answers = [];
addEventListener('message', ({ data, source }) => {
  if (data?.glop === 'where') source.postMessage({ glop: 'here', name: feeds.project?.name, at: location.hash, memories, kept, places: places() }, '*');
  if (data?.glop === 'here') answers.push(data);
});
if (parent !== window) for (let i = 0; i < parent.frames.length; i++) if (parent.frames[i] !== window) parent.frames[i].postMessage({ glop: 'where' }, '*');
function takeOver() {
  const old = answers.find(a => a.name && a.name === feeds.project?.name);
  if (!old || location.hash.length > 1) return;
  Object.assign(memories, old.memories); Object.assign(kept, old.kept);
  if (old.places) save(tab, store + ':places', old.places);
  if (old.at) location.replace(old.at); else glop.draw();
}

glop.place = () => {
  const [path, query] = location.hash.replace(/^#\/?/, '').split('?');
  const [page, tab] = path.split('/').map(decodeURIComponent);
  return { page, tab, ...Object.fromEntries(new URLSearchParams(query)) };
};
glop.address = ({ page, tab, ...at }) => {
  const query = new URLSearchParams(Object.entries(at).filter(([, v]) => v != null && v !== '')).toString();
  return `#/${encodeURIComponent(page || '')}/${encodeURIComponent(tab || '')}${query ? '?' + query : ''}`;
};
glop.go = (change, replace) => {
  const to = glop.address({ ...glop.place(), ...change });
  if (to === location.hash) return;
  if (replace) location.replace(to); else location.hash = to;
};
/* Open any record over the page you are on. What is chosen inside it starts fresh. */
glop.linkTo = link => glop.address({ ...glop.place(), open: link, 'o-step': null, 'o-sub': null, 'o-file': null });

/* ---------- data ---------- */

const feeds = {}, seen = { feeds: {} };
let joined = {};
glop.feeds = feeds;
/* Worked out from every feed together, and again only when one changes. */
glop.once = (key, make) => joined[key] ??= make();
/* A feed from before assets had a type: its one top part becomes the whole asset, what is left are real parts, and results move to the validations they belong to. This is the only place that knows how such a feed looked. */
function renewed(feed) {
  const old = Object.values(feed.collections).filter(c => c.type === 'asset' && c.records.some(r => r.detail)); if (!old.length) return feed;
  const rules = feed.collections.validations?.records || [], worst = all => ['fail', 'open', 'pass'].find(o => all.some(r => r.outcome === o)) || null;
  for (const { records } of old) for (const r of records) {
    const d = r.detail; if (!d) continue;
    const tops = d.parts.filter(p => !d.parts.some(q => q.id === p.parent)), whole = tops.length === 1 ? tops[0].id : null, id = k => whole && k.startsWith(whole + '.') ? k.slice(whole.length + 1) : k;
    const steps = d.steps.map(({ report, ...s }) => {
      const found = report?.results || [], ruled = rules.filter(v => v.properties.stages?.includes(s.stage)).map(v => ({ id: v.id, name: v.name, proves: v.about, required: v.properties.needed === 'yes' }));
      for (const x of found) if (!ruled.some(v => v.id === x.validation)) ruled.push({ id: x.validation, name: x.name, proves: '', required: false });
      const validations = ruled.map(v => { const results = found.filter(x => x.validation === v.id); return { ...v, results, outcome: report?.current ? worst(results) : null }; });
      const failed = report?.current ? found.filter(x => x.outcome === 'fail').map(x => x.file) : [], stands = f => failed.includes(f.listed) ? 'needs changes' : s.status === 'needs changes' && failed.length && !failed.includes(undefined) ? 'in review' : s.status;
      return { ...s, files: s.files.map(f => ({ ...f, status: stands(f) })), id: id(s.id), part: s.part === whole ? null : s.part, waiting: s.waiting.map(id), attachments: [], validations, reviewed: report?.current && report.review ? report.review.verdict === 'approved' ? 'pass' : 'fail' : null, report: report && { current: report.current, review: report.review } };
    });
    const stages = d.stages.filter(g => steps.some(s => s.stage === g.id)).map(g => { const own = steps.filter(s => s.stage === g.id); return { ...g, holds: own.some(s => s.files.length > 1 || s.live.length > 1) ? 'several' : 'one', started: own.some(s => s.files.length || s.live.length) }; });
    for (const g of stages) if (!steps.some(s => s.part === null && s.stage === g.id)) steps.push({ id: g.id, part: null, stage: g.id, status: 'waiting', waiting: [], files: [], live: [], attachments: [], validations: [], report: null });
    r.detail = { ...d, stages, steps, parts: d.parts.filter(p => p.id !== whole).map(p => p.parent === whole ? { ...p, parent: undefined } : p), comments: d.comments.map(c => ({ ...c, step: id(c.step) })) };
  }
  return { ...feed, notices: [...feed.notices || [], `${feed.name} was published with an earlier core. Update the skill to use types and tags.`] };
}
glop.feed = (id, data) => {
  if (data.format > 2) data = { format: 2, name: data.name, pages: [], collections: {}, notices: ['Published for a newer dashboard.'] };
  if (data.format < 2) data = renewed(data);
  feeds[id] = data; joined = {};
};
/* "tasks", "files" and "tasks.activity" come from the project, "models.assets" from what an extension published.
   "activity" is every log together. */
glop.collection = name => {
  if (name === 'activity') return glop.once('activity', joinLogs);
  const own = feeds.project?.collections[name];
  if (own) return own;
  const [id, rest] = name.split('.');
  return feeds[id]?.collections[rest];
};
function joinLogs() {
  const logs = [];
  for (const [id, f] of Object.entries(feeds)) for (const [k, c] of Object.entries(f.collections)) {
    if (k === 'activity' || k === 'tasks.activity') logs.push([k === 'activity' ? id : 'tasks', k === 'activity' ? f.name : 'Tasks', c]);
  }
  const properties = new Map([['source', { id: 'source', name: 'Source', kind: 'choice', all: 'Everywhere', choices: logs.map(([id, name]) => ({ id, name })) }]]);
  for (const [, , c] of logs) for (const p of c.properties) if (!properties.has(p.id)) properties.set(p.id, p);
  const records = logs.flatMap(([id, , c]) => c.records.map(r => ({ ...r, id: id + ':' + r.id, properties: { ...r.properties, source: id } })));
  records.sort((a, b) => a.at < b.at ? 1 : -1);
  return { name: 'Activity', type: 'event', properties: [...properties.values()], records };
}
glop.find = link => {
  if (!link) return null;
  const cut = link.indexOf('/'), name = link.slice(0, cut), collection = glop.collection(name);
  const record = collection?.records.find(r => r.id === link.slice(cut + 1));
  return record ? { name, collection, record, link } : null;
};
/* The records a panel asked for, before the viewer's own search. */
glop.pick = panel => {
  const c = glop.collection(panel.data);
  if (!c) return null;
  const want = Object.entries(panel.filter || {}).map(([k, v]) => [k, [v].flat()]);
  let rows = c.records.filter(r => want.every(([k, v]) => [r.properties[k]].flat().some(own => v.includes(own))));
  if (panel.sort) {
    const down = panel.sort[0] === '-', k = panel.sort.replace(/^-/, ''), of = r => r[k] ?? r.properties[k] ?? '';
    rows = [...rows].sort((a, b) => (of(a) < of(b) ? -1 : of(a) > of(b) ? 1 : 0) * (down ? -1 : 1));
  }
  return { collection: c, rows };
};

/* ---------- views, widgets and slots: core and extensions add them the same way ---------- */

const views = new Map(), widgets = new Map(), slots = new Map(), trouble = [];
const SLOTS = ['card', 'detail', 'step', 'validation'];
glop.trouble = trouble;
function adder(from) {
  const name = n => from ? `${from}.${n}` : n;
  const put = (map, what) => (n, run, how) => {
    if (!/^[a-z0-9-]+$/.test(n) || typeof run !== 'function') throw Error(`Each ${what} needs a lowercase name and a function`);
    if (map.has(name(n))) throw Error(`Duplicate ${what}: ${name(n)}`);
    map.set(name(n), { ...how, run, from });
  };
  return Object.freeze({
    /* Every view says what you do in it. { kind: 'work' }, to scan or work in, uses the whole window. { kind: 'read' }, to read from top to bottom, sits in the one centered column.
       { fills: true } also gives a view the height of the window whenever it has a row to itself. It scrolls inside. */
    view: put(views, 'view'), widget: put(widgets, 'widget'),
    /* Show a widget in one of core's slots, on records this extension published. */
    fill(slot, n) {
      if (!SLOTS.includes(slot)) throw Error(`Unknown slot: ${slot}. Use ${SLOTS.join(', ')}`);
      if (!slots.has(slot)) slots.set(slot, []);
      slots.get(slot).push({ widget: name(n), from });
    },
  });
}
const lent = Object.freeze(Object.create(glop));  // what an extension gets: everything to use, nothing to replace
glop.extend = run => {
  const from = document.currentScript?.dataset.from || '';
  try { run(adder(from), from ? lent : glop); } catch (e) { console.error(e); trouble.push(`${from || 'Dashboard'} script failed: ${e.message}`); }
};
const boxed = (from, node) => from ? el('div', { 'data-from': from }, node) : node;
glop.widget = (name, ctx) => {
  const w = widgets.get(name);
  return w ? glop.safe('Widget failed', () => boxed(w.from, w.run(ctx, w.from ? lent : glop))) : glop.broken(`Missing widget: ${name}`);
};
glop.slot = (slot, ctx) => (slots.get(slot) || []).filter(s => !s.from || ctx.data?.split('.')[0] === s.from).map(s => glop.widget(s.widget, ctx));
/* How a tab lies in the window, from what its views say. It is for reading when all of them are, and fills the height when they have one row to themselves and all are made to. */
glop.lies = tab => {
  const all = tab.panels.map(p => views.get(p.view));
  return [all.length && all.every(v => v?.kind === 'read') ? 'reading' : null, all.length <= (tab.columns || 1) && all.every(v => v?.fills) ? 'fills' : null].filter(Boolean);
};
glop.panel = (panel, page, tab) => {
  const key = `${page}/${tab}/${panel.id}`, v = views.get(panel.view), found = panel.data ? glop.pick(panel) : null;
  let body;
  if (!v) body = glop.broken(`Missing view: ${panel.view}`);
  else if (panel.data && !found) body = el('p', { class: 'empty' }, `No data for ${panel.data}. The skill that publishes it may not be installed.`);
  else body = glop.safe(`${panel.name || 'View'} failed`, () => boxed(v.from, v.run({ key, panel, data: panel.data, ...found, options: panel.options || {} }, v.from ? lent : glop)));
  return el('section', { key, class: 'panel', 'aria-label': panel.name || null }, panel.name ? el('h2', {}, panel.name) : null, body);
};

/* ---------- layout ---------- */

glop.pages = () => {
  const own = feeds.project, turn = k => k === 'project' ? 1 : feeds[k].area ?? !!feeds[k].collections.assets ? 0 : 2;  // what the skills make, then the project's own, then anything extra
  const offered = Object.keys(feeds).sort((a, b) => turn(a) - turn(b) || (a < b ? -1 : 1)).flatMap(k => feeds[k].pages || []), byId = new Map();
  for (const p of [...own?.pages || [], ...offered]) if (!byId.has(p.id)) byId.set(p.id, p);  // nobody replaces the project's own
  if (!own?.layout) return offered.filter(p => byId.get(p.id) === p);
  return own.layout.map(p => typeof p !== 'string' ? p : byId.get(p) || { id: p, name: p, missing: true, tabs: [] });
};

/* A browser shows the focus ring again on any key, even around what you clicked, and a click there does not take it away. So the last thing you used decides: a pointer hides it and Tab brings it back. */
addEventListener('pointerdown', () => { document.documentElement.dataset.pointer = ''; }, true);
addEventListener('keydown', e => { if (e.key === 'Tab') delete document.documentElement.dataset.pointer; }, true);

/* ---------- drawing the whole thing, and noticing changes ---------- */

let waiting = false;
glop.draw = () => {
  if (waiting) return;
  waiting = true;
  setTimeout(() => {
    waiting = false;
    const root = document.getElementById('app'), next = el('div', { id: 'app' }, glop.safe('Could not render this page', glop.frame));
    morph(root, next);
    document.querySelectorAll('dialog:not([open])').forEach(d => d.showModal());
  });
};
const script = (src, from) => new Promise((done, fail) => {
  const s = document.createElement('script');
  s.src = home + src; s.async = false;
  if (from) s.dataset.from = from;
  s.onload = () => { s.remove(); done(); };
  s.onerror = () => { s.remove(); fail(Error('Could not load ' + src)); };
  document.head.append(s);
});
glop.script = script;
let version, latest, checking = false;
glop.version = v => { latest = v; };
glop.updated = () => version?.at;
glop.check = async () => {
  if (checking) return;
  checking = true;
  try {
    await script('version.js?' + Date.now());
    const now = latest;
    if (version && (now.app !== version.app || JSON.stringify(now.code) !== JSON.stringify(version.code))) {
      save(tab, store + ':places', places());
      return location.reload();
    }
    let moved = !version || now.at !== version.at;
    for (const id of Object.keys(feeds)) if (!(id in now.feeds)) { delete feeds[id]; delete seen.feeds[id]; joined = {}; moved = true; }
    await Promise.all(Object.entries(now.feeds).map(async ([id, hash]) => {
      if (seen.feeds[id] === hash) return;
      await script(`feeds/${id}.js?${hash}`);
      seen.feeds[id] = hash; moved = true;
    }));
    version = now;
    if (moved) glop.draw();
  } catch (e) { if (!version) throw e; /* being written right now, the next look will find it */ } finally { checking = false; }
};

(async () => {
  try { await script('version.js?' + Date.now()); } catch { return; }
  const first = latest;
  for (const f of ['widgets', 'comments', 'media', 'views', 'app']) await script(`app/${f}.js?${first.app}`);
  for (const [f, hash] of Object.entries(first.code)) {
    const from = f.replace(/\.\w+$/, '');
    if (f.endsWith('.css')) document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: `${home}code/${f}?${hash}` }));
    else await script(`code/${f}?${hash}`, from).catch(e => trouble.push(e.message));
  }
  await glop.check();
  takeOver();
  const old = load(tab, store + ':places');
  if (old) { tab.removeItem(store + ':places'); setTimeout(() => putBack(old), 60); }
  addEventListener('hashchange', glop.draw);
  const look = () => { if (!document.hidden) glop.check(); };
  setInterval(look, 2000);
  document.addEventListener('visibilitychange', look);
  addEventListener('focus', look);
})();
})();
