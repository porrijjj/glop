/* The base of the dashboard: data comes in, a layout says which views show it, and drawing keeps your place.
   It knows no kinds of record and no kinds of file. widgets.js, load.js, tree.js, comments.js, media.js and views.js register those with the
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
  return n;
};
const { el } = glop;

/* Something with a life of its own, such as a playing sound or a turned model. Drawing again passes it
   new state and never rebuilds it. make(node, state) returns { update(state), end() }. */
glop.still = (key, { tag = 'div', ...props }, state, make) => {
  const n = el(tag, { ...props, key });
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
  if (b._value !== undefined && b._value !== a._value) a.value = b._value;
  if (a.type === 'checkbox') a.checked = b.checked;  // a click changes only the box itself
  a._value = b._value;
  return a;
}
glop.morph = morph;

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
const save = (box, k, v, only) => { try { box.setItem(k, JSON.stringify(v, only)); } catch { /* private windows keep it until they close */ } };
/* An app that shows this page in a preview can refuse storage. Then `kept` holds everything while the page is open. */
const kept = {};
const box = name => {
  try { return window[name]; } catch { return { getItem: k => kept[k.slice(store.length)] ?? null, setItem: (k, v) => { kept[k.slice(store.length)] = String(v); }, removeItem: k => { delete kept[k.slice(store.length)]; } }; }
};
const tab = box('sessionStorage'), lasting = box('localStorage');
/* What a memory has under `passing` is never stored, so loading the page again forgets it. */
const memories = load(tab, store, {}), stored = (k, v) => k === 'passing' ? undefined : v;
glop.memory = key => memories[key] ??= {};
/* The same without starting one, for what most people never touch. */
glop.noted = key => memories[key] || {};
/* Keeps a change under one key, or the same one under several. */
glop.remember = (keys, change, quiet) => { for (const key of [keys].flat()) Object.assign(memories[key] ??= {}, change); save(tab, store, memories, stored); if (!quiet) glop.draw(); };
glop.lasting = { get: (k, other) => load(lasting, store + ':' + k, other), set: (k, v) => { save(lasting, store + ':' + k, v); glop.draw(); } };

/* How far everything with a `data-place` is scrolled. The page itself never scrolls, so whatever should come back where you left it has one. */
const places = () => Object.fromEntries([...document.querySelectorAll('[data-place]')].filter(n => n.scrollLeft || n.scrollTop).map(n => [n.dataset.place, [n.scrollLeft, n.scrollTop]]));
const putBack = old => document.querySelectorAll('[data-place]').forEach(n => { if (old[n.dataset.place]) n.scrollTo(...old[n.dataset.place]); });

/* A preview swaps in a fresh copy of the page when a file changes. The fresh copy asks the one it replaces for your place and your unsent comments. */
const answers = [];
/* Only a frame beside this one, in the same page, can be such a copy. Nobody else is told anything or believed, and a place is only ever an address inside this page. */
addEventListener('message', ({ data, source }) => {
  if (parent === window || source === parent || source?.parent !== parent) return;
  if (data?.glop === 'where') source.postMessage({ glop: 'here', name: feeds.project?.name, at: location.hash, memories, kept, places: places() }, '*');
  if (data?.glop === 'here' && typeof data.at === 'string' && /^(#|$)/.test(data.at)) answers.push(data);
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
  let page, tab;
  try { [page, tab] = path.split('/').map(decodeURIComponent); } catch { return { over: [] }; }  // a damaged address is none
  const at = new URLSearchParams(query);
  return { page, tab, ...Object.fromEntries(at), over: at.getAll('over') };
};
const query = at => new URLSearchParams(Object.entries(at).flatMap(([k, v]) => [v].flat().map(v => [k, v])).filter(([, v]) => v != null && v !== '')).toString();
glop.address = ({ page, tab, ...at }) => {
  const asked = query(at);
  return `#/${encodeURIComponent(page || '')}/${encodeURIComponent(tab || '')}${asked ? '?' + asked : ''}`;
};
glop.go = (change, replace) => {
  const to = glop.address({ ...glop.place(), ...change });
  if (to === location.hash) return;
  if (replace) location.replace(to); else location.hash = to;
};
/* ---------- what is open over the page ---------- */

/* Everything that opens over the page is one link in a list in the address, from the bottom up: `over=tasks/props/crate&over=models.assets/crate?step=shape`. What it shows follows from its link alone, and what was chosen inside comes after a `?`.
   `glop.open` puts one on top and `glop.close` takes the top one away, and nothing else does. None of them knows what is under it. */
const bare = link => link.split('?')[0], kinds = new Map();
let main = null;
/* The record a tab shows beside its list. */
glop.main = link => { main = link; };
/* The address with a link on top. One that is already open further down, or beside the list, comes back to the top instead. */
glop.linkTo = link => {
  const place = glop.place(), at = place.over.findIndex(l => bare(l) === bare(link));
  return glop.address({ ...place, over: at >= 0 ? place.over.slice(0, at + 1) : bare(link) === main ? [] : [...place.over, link] });
};
glop.open = link => { location.hash = glop.linkTo(link); };
glop.close = () => glop.go({ over: glop.place().over.slice(0, -1) });
/* Shows another link in place of the top one, such as the other version of a file. */
glop.turn = link => glop.go({ over: [...glop.place().over.slice(0, -1), link] }, true);
/* What is chosen inside an open record: `get` reads it, and `to` is the address with a change. Beside the list it is part of the address itself. */
glop.inside = (link, more) => {
  const place = glop.place(), i = place.over.indexOf(link), own = i < 0 ? place : Object.fromEntries(new URLSearchParams(link.split('?')[1]));
  return { over: i >= 0, get: k => own[k], to: change => {
    if (i < 0) return glop.address({ ...place, ...more, ...change });
    const asked = query({ ...own, ...change });
    return glop.address({ ...place, over: place.over.with(i, bare(link) + (asked ? '?' + asked : '')) });
  } };
};
/* How to draw one kind of link: `file` draws `file/...`, and a link of no kind is a record. `draw(link, id)` returns { name, look, show }, or nothing when it is gone. `id` leaves out what was chosen inside, `look` says how large the popup is, and `show()` returns { title, beside, tools, body } for its header and what is under it. */
glop.draws = (kind, draw) => { kinds.set(kind, draw); };
const drawn = link => {
  const id = bare(link), kind = kinds.has(id.split('/')[0]) ? id.split('/')[0] : 'record';
  return { id, ...kinds.get(kind)(link, id) || { show: () => ({ body: el('p', { class: 'empty' }, `This ${kind} is no longer available.`) }) } };
};
/* The popup. There is one, and it shows the last link of the list, with the way back to the one before it. */
glop.over = () => {
  const [before, now] = glop.place().over.slice(-2).map(drawn).reduce((a, x) => [a[1], x], []);
  if (!now) return null;
  const shown = glop.safe('Could not display this', now.show), { title, beside, tools, body } = shown.nodeType ? { body: shown } : shown;
  const inside = [body].flat().filter(Boolean); inside.forEach((n, i) => { n._key ??= now.id + i; });
  return el('dialog', { key: 'over', class: now.look, 'aria-label': now.name, 'data-place': 'over:' + now.id, oncancel: e => { e.preventDefault(); glop.close(); }, onclose: glop.close, onclick: e => { if (e.target === e.currentTarget) glop.close(); } },
    el('header', { key: 'bar', class: 'bar' }, before ? glop.back(before.name, glop.close) : null, title || (now.name ? el('h2', {}, now.name) : null), beside, el('span', { class: 'push' }), el('div', { key: 'tools', class: 'tools' }, tools),
      el('button', { key: 'close', type: 'button', class: 'plain', title: 'Close', 'aria-label': 'Close', onclick: glop.close }, glop.icon('close'))), inside);
};
/* What you went on from is drawn again when you go back to it. This puts it where it was: how far it is scrolled, what had the focus, and what every model, picture and player showed, which each says itself with `where()` and takes back with `resume(at)`. */
const passed = new Map(), stops = d => [...d.querySelectorAll('a[href], button, input, select, textarea, [tabindex]')].filter(n => !n.closest('dialog > .bar'));
function pass(d) {
  const live = {}; each(d, n => { const at = n._live?.where?.(); if (at) live[n._key] = at; });
  passed.set(d.dataset.place, { live, focus: stops(d).indexOf(document.activeElement), places: [...d.querySelectorAll('[data-place]')].map(n => [n.dataset.place, n.scrollLeft, n.scrollTop]) });
}
function resume(d) {
  const was = passed.get(d.dataset.place), lost = () => !d.contains(document.activeElement) || document.activeElement === d;
  if (was) {
    each(d, n => { if (was.live[n._key]) n._live?.resume?.(was.live[n._key]); });
    /* A picture that loads late moves what is under it, so its place is found again until you move it yourself. */
    const put = () => was.places.forEach(([k, x, y]) => d.querySelectorAll('[data-place]').forEach(n => { if (n.dataset.place === k) n.scrollTo(x, y); })), until = new AbortController(), { signal } = until;
    put(); d.addEventListener('load', put, { capture: true, signal }); for (const e of ['wheel', 'pointerdown', 'keydown']) addEventListener(e, () => until.abort(), { capture: true, signal }); setTimeout(() => until.abort(), 3000);
    if (lost()) stops(d)[was.focus]?.focus({ preventScroll: true });
  }
  if (lost()) d.querySelector('.bar button')?.focus({ preventScroll: true });
}
/* Escape first puts away what is open inside, each with an `onshut` of its own, and only then the popup. An open menu and the whole screen take it before this. */
addEventListener('keydown', e => {
  if (e.key !== 'Escape' || e.defaultPrevented || e.isComposing || document.fullscreenElement || document.querySelector(':popover-open')) return;
  const top = document.querySelector('dialog'), small = [...(top || document.querySelector('main') || document).querySelectorAll('*')].findLast(n => n.onshut);
  if (!small && !top) return;
  e.preventDefault(); if (small) small.onshut(); else glop.close();
});

/* ---------- data ---------- */

const feeds = {}, seen = { feeds: {} };
let joined = {};
glop.feeds = feeds;
/* Worked out from every feed together, and again only when one changes. */
glop.once = (key, make) => joined[key] ??= make();
/* The same, and also again when `says` is something else than the last time. */
glop.last = (key, says, make) => { const kept = glop.once('last:' + key, () => ({})); if (kept.says !== says) { kept.made = make(); kept.says = says; } return kept.made; };
/* This page reads one format. A feed in another is left out, and says what to update. */
const FEED = 4;
glop.feed = (id, data) => {
  if (data.format !== FEED) data = { pages: [], collections: {}, notices: [`${data.name || id} was published by another version of the dashboard. Update the ${data.name || id} skill.`] };
  feeds[id] = data; joined = {};
};
/* "tasks" and "tasks.activity" come from the project, "models.assets" from what an extension published.
   "work" is every asset and task of the project together, and "activity" is every log. */
glop.collection = name => {
  if (name === 'activity') return glop.once('activity', joinLogs);
  glop.once('counted', count);
  return name === 'work' ? glop.once('work', joinWork) : published(name);
};
/* Every record of a collection by its link, and the link of one. A joined collection has records of others, which go by their links there. */
glop.records = name => glop.once('links:' + name, () => { const collection = glop.collection(name); return new Map(collection.records.map(r => [glop.linkOf({ data: name, collection }, r), r])); });
glop.linkOf = ({ data, collection }, r) => collection.joined ? r.id : `${data}/${r.id}`;
const published = name => { const [id, rest] = name.split('.'); return feeds.project?.collections[name] || feeds[id]?.collections[rest]; };

/* What sits under what, as all feeds together say it, turned round once: for one way of nesting, the links under each link. */
glop.under = way => glop.once('under', () => {
  const all = {};
  for (const f of Object.values(feeds)) for (const [child, ways] of Object.entries(f.under || {})) for (const [way, parents] of Object.entries(ways)) for (const p of parents) { const under = all[way] ??= new Map(); if (!under.has(p)) under.set(p, []); under.get(p).push(child); }
  return all;
})[way] || new Map();
/* Every way of nesting there is, from the core's kinds.json. */
glop.ways = () => feeds.project?.kinds?.parents || [];
/* How far a record is when that is worked out from what sits under it. Only here is all of it known, since an epic has tasks from one feed and assets from others. */
function count() {
  for (const way of glop.ways().filter(w => w.progress)) for (const [link, under] of glop.under(way.id)) {
    const record = at(link)?.record, all = under.map(l => at(l)?.record.status).filter(Boolean);
    if (record && all.length) record.properties.progress = all.filter(s => s.done).length / all.length;
  }
  return true;
}
/* Where something in a joined collection comes from. A board has its id after `tasks/`, so an area can have the same one. */
const sources = (areas, boards) => ({ id: 'source', name: 'Area or board', kind: 'choice', names: true, all: 'All areas and boards', choices: [...areas, ...boards.map(b => ({ id: `tasks/${b.id}`, name: b.name }))] });
function joinLogs() {
  const logs = Object.entries(feeds).filter(([, f]) => f.collections.activity).map(([id, f]) => [id, f.name, f.collections.activity]), tasks = feeds.project?.collections['tasks.activity'];
  const properties = new Map([['source', sources(logs.map(([id, name]) => ({ id, name })), feeds.project?.boards || [])]]);
  for (const c of [...logs.map(l => l[2]), tasks]) for (const p of c?.properties || []) if (p.id !== 'board' && !properties.has(p.id)) properties.set(p.id, p);
  const from = (source, { properties: { board, ...properties }, ...r }) => ({ ...r, id: source + ':' + r.id, properties: { ...properties, source } });
  const records = [...logs.flatMap(([id, , c]) => c.records.map(r => from(id, r))), ...(tasks?.records || []).map(r => from(`tasks/${r.properties.board}`, r))];
  records.sort((a, b) => a.at < b.at ? 1 : -1);
  return { name: 'Activity', properties: [...properties.values()], records };
}
/* Everything that can sit under something, as it is, with one set of properties: every epic, task, asset, stage and member. A tab says which `kinds` it starts from. Areas and boards can use one name for the same thing and different ids for it, so here a property and each of its choices go by their names. The team's own stay apart from theirs, since the type of a member is not one an asset can have. One that is a record goes by its link, and so does every record, which `glop.origin` follows back to where it lives. `has` is what a record could say, also when it says nothing. */
function joinWork() {
  const low = s => s.toLowerCase(), goes = c => c.record || low(c.name), areas = Object.entries(feeds).filter(([, f]) => f.area && f.collections.assets), { boards = [], collections } = feeds.project || {}, tasks = collections?.tasks;
  const whole = (data, c, source) => c ? [{ data, source, shows: c.shows, properties: c.properties, rows: c.records }] : [];
  const own = [...areas.flatMap(([id, f]) => whole(`${id}.assets`, f.collections.assets, id)),
    ...boards.map(b => ({ data: 'tasks', source: `tasks/${b.id}`, shows: tasks.shows, properties: tasks.properties.filter(p => p.id !== 'board').map(p => p.id === 'status' ? b.status : p.choices ? { ...p, choices: glop.choices(p, b.id) } : p), rows: tasks.records.filter(r => r.properties.board === b.id) })), ...areas.flatMap(([id, f]) => whole(`${id}.stages`, f.collections.stages, id)), ...whole('team', collections?.team)];
  const all = [sources(areas.map(([id, f]) => ({ id, name: f.name })), boards)], team = new Set(), same = (p, source) => all.find(o => o.kind === p.kind && low(o.name) === low(p.name) && team.has(o) === !source), dated = p => p.id === 'at' || p.id === 'created';
  for (const { source, properties } of own) {
    const types = properties.find(p => p.id === 'type')?.choices || [];
    for (const p of properties) {
      const to = same(p, source) || all[all.push({ ...p, id: all.some(o => o.id === p.id) ? `${p.id}-${all.length}` : p.id, ...p.choices ? { choices: [] } : {}, ...p.groups ? { groups: [] } : {} }) - 1];
      if (!source) team.add(to);
      for (const c of p.choices || []) {
        const id = goes(c), had = to.choices.find(o => o.id === id), fits = c.types && types.filter(t => c.types.includes(t.id)).map(t => low(t.name));
        if (had) { had.types = had.types && fits && [...new Set([...had.types, ...fits])]; continue; }
        /* A status only one board has stands after those that look like it. */
        const like = p.id === 'status' ? to.choices.findLastIndex(o => o.tone === c.tone && !o.done === !c.done) : -1;
        to.choices.splice(like < 0 ? to.choices.length : like + 1, 0, { ...c, id, types: fits });
      }
      for (const g of p.groups || []) {
        const choices = p.choices.filter(c => g.choices.includes(c.id)).map(c => low(c.name)), had = to.groups.find(o => o.id === g.id);
        if (had) had.choices = [...new Set([...had.choices, ...choices])]; else to.groups.push({ ...g, choices });
      }
    }
  }
  const joined = ({ data, source, properties, rows }) => { const has = new Set([...source ? ['source'] : [], ...properties.map(p => same(p, source).id)]); return rows.map(r => ({ ...r, id: `${data}/${r.id}`, has, ...r.status ? { status: { ...r.status, id: low(r.status.name) } } : {},
    properties: { ...source ? { source } : {}, ...Object.fromEntries(properties.filter(p => p.id !== 'status' && !dated(p) && r.properties[p.id] != null).map(p => [same(p, source).id, p.choices ? glop.chosen(p, r).map(goes) : r.properties[p.id]])) } })); };
  const shows = [...new Set(own.flatMap(o => o.properties.filter(p => !o.shows || o.shows.includes(p.id)).map(p => same(p, o.source).id)))];
  return { name: 'Work', joined: true, shows, properties: all.toSorted((a, b) => (b.id === 'status') - (a.id === 'status') || dated(a) - dated(b)), records: own.flatMap(joined) };
}
/* What the core's kinds.json says about the kind of a record: its name, its icon and how it reads. An extension can have kinds of its own, which have only a name. */
glop.kind = record => glop.once('kinds', () => new Map(glop.kinds().map(k => [k.id, k]))).get(record?.kind) || { id: record?.kind };
/* Every kind there is, and the sections Details has for records that belong to one, both in order. */
glop.kinds = () => feeds.project?.kinds?.kinds || [];
glop.sections = () => feeds.project?.kinds?.sections || [];
/* Where a record of a collection really lives, as glop.find gives it. */
glop.origin = ({ data, collection }, record) => collection.joined ? glop.find(record.id) : { name: data, collection, record, link: `${data}/${record.id}` };
glop.find = link => { if (!link) return null; glop.once('counted', count); return at(link); };
const at = link => {
  const cut = link.indexOf('/'), name = link.slice(0, cut), collection = published(name);
  const record = collection && glop.once('records:' + name, () => new Map(collection.records.map(r => [r.id, r]))).get(link.slice(cut + 1));
  return record ? { name, collection, record, link } : null;
};
/* What a record says for one property. Where it stands and its dates are its own, and the rest is whatever an area or board chose. */
glop.value = (record, id) => { const own = id === 'status' ? record.status?.id : id === 'at' || id === 'created' ? record[id] : record.properties[id]; return Array.isArray(own) && !own.length ? undefined : own; };
/* The records a tab asked for, before anyone searches or filters them. */
glop.pick = tab => {
  const c = glop.collection(tab.data);
  if (!c) return null;
  const want = Object.entries(tab.filter || {}).map(([k, v]) => [k, [v].flat()]);
  return { collection: c, rows: c.records.filter(r => (!tab.kinds || tab.kinds.includes(r.kind)) && want.every(([k, v]) => [glop.value(r, k)].flat().some(own => v.includes(own)))) };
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
    /* Every view says what you do in it, and with { nests: true } that its rows can have others under them. { kind: 'work' }, to scan or work in, uses the whole window. { kind: 'read' }, to read from top to bottom, sits in the one centered column.
       { fills: true } also gives a view the height of the window. It scrolls inside. { name, icon } is how the switch shows it in a tab with several. */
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
/* A tab shows its records in one view at a time. An open record is always in the list, and otherwise it is the view you chose last, or the one the tab starts with. */
glop.shows = (tab, key) => { const { all, first } = glop.offered(tab, key), mine = glop.lasting.get('view:' + key); return glop.place().on && all.includes('list') ? 'list' : all.includes(mine) ? mine : first; };
glop.views = (tab, key) => glop.offered(tab, key).all.map(id => ({ id, name: views.get(id)?.name || id, icon: views.get(id)?.icon || 'grid' }));
/* What a tab shows: its toolbar, and its records in the view it is in. `key` is for what you do here, such as a search, and `keeps` for what stays chosen, such as the view. A section of Details is one too, with its own `found` records. */
glop.tab = (tab, key, found, keeps = key) => {
  const name = glop.shows(tab, keeps), v = views.get(name), ctx = { key, keeps, tab, data: tab.data, ...found, options: tab.options || {} };
  const { bar, ...seen } = found ? glop.narrow(ctx, name, v?.nests && !!tab.nest?.includes('records')) : {};
  const body = !v ? glop.broken(`Missing view: ${name}`)
    : tab.data && !found ? el('p', { class: 'empty' }, `No data for ${tab.data}. The skill that publishes it may not be installed.`)
    : glop.safe(`${tab.name || 'View'} failed`, () => boxed(v.from, v.run({ ...ctx, ...seen }, v.from ? lent : glop)));
  return { name, bar, body, room: v?.fills ? ' fills' : v?.kind === 'read' ? ' reading' : '' };
};
glop.view = (tab, page) => {
  const key = `${page}/${tab.id}`, { name, bar, body, room } = glop.tab(tab, key, tab.data ? glop.pick(tab) : null);
  return el('div', { key, class: 'shows' }, bar, el('div', { key: name, class: 'room' + room, 'data-place': `${key}/${name}` }, body));
};

/* ---------- layout ---------- */

glop.pages = () => {
  const own = feeds.project, whole = own?.pages.find(p => p.id === 'overview'), turn = k => k === 'project' ? 1 : feeds[k].area ? 0 : 2;  // the project as a whole, what the skills make, the project's own, then anything extra
  const offered = Object.keys(feeds).sort((a, b) => turn(a) - turn(b) || (a < b ? -1 : 1)).flatMap(k => feeds[k].pages || []).toSorted((a, b) => (b === whole) - (a === whole)), byId = new Map();
  for (const p of [...own?.pages || [], ...offered]) if (!byId.has(p.id)) byId.set(p.id, p);  // nobody replaces the project's own
  if (!own?.layout) return offered.filter(p => byId.get(p.id) === p);
  return own.layout.map(p => typeof p !== 'string' ? p : byId.get(p) || { id: p, name: p, missing: true, tabs: [] });
};

/* A browser shows the focus ring again on any key, even around what you clicked, and a click there does not take it away. So the last thing you used decides: a pointer hides it and Tab brings it back. Until then there is none, also not on what a popup focuses as it opens. */
document.documentElement.dataset.pointer = '';
addEventListener('pointerdown', () => { document.documentElement.dataset.pointer = ''; }, true);
addEventListener('keydown', e => { if (e.key === 'Tab') delete document.documentElement.dataset.pointer; }, true);

/* ---------- drawing the whole thing, and noticing changes ---------- */

let waiting = false;
const left = {}, LEFT = '.room, .room [data-place]:not(.under, nav)';
glop.draw = () => {
  if (waiting) return;
  waiting = true;
  setTimeout(() => {
    waiting = false;
    main = null;
    const root = document.getElementById('app'), next = el('div', { id: 'app' }, glop.safe('Could not render this page', glop.frame));
    for (const n of root.querySelectorAll(LEFT)) left[n.dataset.place] = [n.scrollLeft, n.scrollTop];
    const [was, now] = [root, next].map(n => n.querySelector(':scope > dialog')), from = was?.dataset.place, moved = from !== now?.dataset.place;
    if (was && moved) pass(was);
    if (was && !now) { was.onclose = null; was.close(); }  // which gives the focus back to what opened it
    morph(root, next);
    if (was && now && moved) resume(was);
    const list = glop.place().over.map(l => 'over:' + bare(l));
    for (const k of passed.keys()) if (!list.includes(k)) passed.delete(k);
    /* A view you come back to is where you left it. */
    for (const n of root.querySelectorAll(LEFT)) { if (!n._been && left[n.dataset.place]) n.scrollTo(...left[n.dataset.place]); n._been = true; }
    root.querySelector(':scope > dialog:not([open])')?.showModal();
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
  for (const f of ['widgets', 'load', 'tree', 'comments', 'media', 'views', 'app']) await script(`app/${f}.js?${first.app}`);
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
