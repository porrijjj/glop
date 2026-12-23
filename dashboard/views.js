/* Views: give one some records and it draws them. None of them knows where records come from. */
glop.extend((add, glop) => {
'use strict';
const { el, icon } = glop;

/* Search and filters above a view. Each panel remembers its own. */
function narrow(ctx, hint = `Find ${/^[aeiou]/.test(one(ctx.collection)) ? 'an' : 'a'} ${one(ctx.collection)}`) {
  const { key, panel, collection, rows } = ctx, mine = glop.memory(key), picks = mine.picks || {};
  const words = (mine.search || '').toLowerCase().split(/\s+/).filter(Boolean);
  const said = r => [r.name, r.about, ...collection.properties.map(p => p.kind === 'choice' ? glop.chosen(p, r).map(c => c.name) : r.properties[p.id])].join(' ').toLowerCase();
  const found = rows.filter(r => Object.entries(picks).every(([k, v]) => !v || [r.properties[k]].flat().includes(v)) && words.every(w => said(r).includes(w)));
  const bar = el('div', { class: 'toolbar' },
    (panel.choose || []).map(id => {
      const p = collection.properties.find(p => p.id === id), here = p?.choices?.filter(c => rows.some(r => [r.properties[id]].flat().includes(c.id)));
      if (!(here?.length > 1 || picks[id])) return null;
      const all = p.all || `All ${many(p.name.toLowerCase())}`;
      return el('span', { class: 'filter', 'data-choices': [all, ...here.map(c => c.name)].join('\n') },
        el('select', { 'aria-label': p.name, value: picks[id] || '', onchange: e => glop.remember(key, { picks: { ...picks, [id]: e.target.value } }) }, el('option', { value: '' }, all), here.map(c => el('option', { value: c.id }, c.name))));
    }),
    el('label', { class: 'search' }, icon('search'), el('input', { type: 'search', placeholder: hint, 'aria-label': hint, value: mine.search || '', oninput: e => glop.remember(key, { search: e.target.value }) })),
    el('span', { class: 'count', role: 'status' }, `${found.length === rows.length ? '' : `${found.length} of `}${rows.length} ${collection.type === 'event' ? (rows.length === 1 ? 'event' : 'events') : rows.length === 1 ? one(collection) : many(one(collection))}`));
  return { found, bar };
}
const one = c => glop.one(c.name), many = glop.many;
const none = (ctx, found) => found.length ? null : el('p', { class: 'empty' }, ctx.rows.length ? 'No matches.' : ctx.collection.type === 'event' ? 'No activity yet.' : `No ${many(one(ctx.collection))} yet.`);

add.view('cards', ctx => {
  const { found, bar } = narrow(ctx);
  return el('div', {}, bar, none(ctx, found), el('div', { class: 'cards' }, found.map(r => glop.card(ctx, r))));
}, { kind: 'work' });

/* Columns come from any choice property. Tasks use their column, assets could use their status. */
add.view('board', ctx => {
  const { key, panel, collection } = ctx, id = panel.group || 'column', by = collection.properties.find(p => p.id === id);
  if (!by?.choices) return glop.broken(`Board view requires a choice property; ${collection.name} has none named ${id}`);
  const only = panel.filter?.[id] && [panel.filter[id]].flat(), { found, bar } = narrow(ctx);
  const boards = collection.type === 'task' ? [panel.filter?.board ?? []].flat() : [], all = new Map((boards.length ? boards : [null]).flatMap(b => glop.choices(by, b)).toReversed().map(c => [c.id, c]));
  const columns = [...all.values()].toReversed().filter(c => !only || only.includes(c.id));
  const lost = found.filter(r => !all.has(r.properties[id]));
  return el('div', {}, bar, lost.map(r => glop.card(ctx, r)), el('div', { class: 'board', 'data-place': key, style: `--columns:${columns.length}` }, columns.map(c => {
    const rows = found.filter(r => r.properties[id] === c.id);
    return el('section', { key: c.id, class: 'column', 'aria-label': c.name }, el('h3', {}, glop.status(c.name, c.tone), el('span', { class: 'soft' }, String(rows.length))),
      el('div', { class: 'stack', 'data-place': `${key}/${c.id}` }, rows.length ? rows.map(r => glop.card(ctx, r)) : el('p', { class: 'soft' }, `No ${many(one(collection))}`)));
  })));
}, { kind: 'work', fills: true });

add.view('list', ctx => {
  const { found, bar } = narrow(ctx);
  return el('div', {}, ctx.rows.length ? bar : null, none(ctx, found), found.length ? el('ul', { class: 'rows' }, found.map(r => el('li', { key: r.id },
    el('h3', {}, r.detail || r.files || r.activity ? el('a', { href: glop.linkTo(`${ctx.data}/${r.id}`) }, r.name) : r.name), r.about ? el('p', {}, glop.plain(r.about)) : null, glop.properties(ctx.collection, r, ctx.panel.card?.properties)))) : null);
}, { kind: 'read' });

/* Everything that happened, newest first. */
add.view('log', ctx => {
  const { found, bar } = narrow(ctx, 'Filter activity'), shown = glop.memory(ctx.key).more || 60;
  return el('div', { class: 'log' }, bar, none(ctx, found), glop.log(found.slice(0, shown), true),
    found.length > shown ? el('button', { type: 'button', onclick: () => glop.remember(ctx.key, { more: shown + 100 }) }, 'Show older') : null);
}, { kind: 'read' });

/* The list is a side panel next to the open record. Its edge can be dragged, and it can be put away. In a narrow window it starts put away and opens over the record. */
const slim = matchMedia('(max-width: 820px)'), LIST = 'list', NARROWEST = 200;
slim.onchange = () => glop.draw();
const list = change => change ? glop.lasting.set(LIST, { ...list(), ...change }) : glop.lasting.get(LIST, {});
let openOver = null;  // the panel whose list lies over its record
const openList = key => { openOver = key; glop.draw(); };
document.addEventListener('pointerdown', e => { if (openOver && !e.target.closest('.side')) openList(null); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && openOver) openList(null); });
/* The same button is in the list's heading, and beside the record's title while the list is away. Whichever is left keeps the focus. */
const folder = (key, over, open) => {
  const says = open ? 'Collapse list' : 'Expand list';
  return el('button', { type: 'button', class: 'plain fold', title: says, 'aria-label': says, 'aria-expanded': String(open), onclick: e => { const here = e.currentTarget.closest('.browse'); over ? openList(open ? null : key) : list({ folded: open }); setTimeout(() => here.querySelector('.fold')?.focus({ preventScroll: true })); } }, icon('side'));
};
function edge() {
  const set = (node, w) => node.closest('.browse').style.setProperty('--list', w + 'px'), wide = node => node.closest('.side').offsetWidth, most = node => node.closest('.browse').clientWidth / 2;
  const keep = (node, w) => w < NARROWEST - 40 ? list({ folded: true }) : list({ width: Math.round(Math.max(NARROWEST, Math.min(most(node), w))) });
  return el('div', { class: 'edge', role: 'separator', 'aria-orientation': 'vertical', 'aria-label': 'Resize list', title: 'Resize list', tabindex: 0,
    onpointerdown: e => { if (e.button) return; e.preventDefault(); const n = e.currentTarget; n.setPointerCapture(e.pointerId); n._from = wide(n) - e.clientX; },
    onpointermove: e => { const n = e.currentTarget; if (n.hasPointerCapture(e.pointerId)) set(n, n._from + e.clientX); },
    onpointerup: e => { const n = e.currentTarget; if (n.hasPointerCapture(e.pointerId)) keep(n, n._from + e.clientX); },
    ondblclick: () => list({ width: null }),
    onkeydown: e => { const way = { ArrowLeft: -20, ArrowRight: 20 }[e.key]; if (way) { e.preventDefault(); keep(e.currentTarget, wide(e.currentTarget) + way); } } });
}
add.view('browse', ctx => {
  const { found, bar } = narrow(ctx), { width, folded } = list(), over = slim.matches, open = over ? openOver === ctx.key : !folded, at = 'on-' + ctx.panel.id, place = glop.place();
  const record = ctx.rows.find(r => r.id === place[at]) || found[0];
  /* Over the record, the list covers the title's own button, which keeps its place so the title never moves. */
  const away = open && !over ? null : folder(ctx.key, over, false);
  if (away && open) away.inert = true;
  return el('div', { class: 'browse' + (open ? '' : ' folded') + (over ? ' atop' : ''), style: width ? `--list:${width}px` : null },
    open ? el('nav', { key: 'side', class: 'side', 'aria-label': ctx.collection.name }, el('header', {}, el('h2', {}, ctx.collection.name), folder(ctx.key, over, true)), bar, none(ctx, found),
      el('ul', { 'data-place': ctx.key + '/list' }, found.map(r => el('li', { key: r.id }, el('a', { href: glop.address({ ...place, [at]: r.id, step: keepStep(record, r, place.step), file: null }), 'aria-current': r === record ? 'true' : null, onclick: () => { openOver = null; } },
        r.cover ? glop.cover(r.cover, 'side:' + r.id) : el('div', { class: 'thumb' }, icon('shapes')), el('span', { class: 'named' }, el('span', { class: 'name' }, r.name, r.detail?.fork ? icon('fork', `Forked from ${r.detail.fork.parent.name}`) : null), glop.properties(ctx.collection, r, ['status'])),
        r.problems?.length ? el('span', { class: 'bad' }, icon('failed', 'Breaks a rule')) : null)))), over ? null : edge()) : null,
    record ? glop.detail({ name: ctx.data, collection: ctx.collection, record, link: `${ctx.data}/${record.id}` }, '', { away }) : away ? el('section', { class: 'record' }, el('header', { class: 'head' }, el('div', { class: 'title' }, away))) : null);
}, { kind: 'work', fills: true });
/* Moving to another asset stays on the same step when it has one, so alternatives are easy to flick through. */
const keepStep = (from, to, step) => to.detail?.steps.some(s => s.id === (step || (from?.detail && usualStep(from.detail).id))) ? step || usualStep(from.detail).id : null;

/* ---------- one record ---------- */

/* A file on its own is drawn by its viewer, whose header already holds the name. */
const single = ({ collection, record }) => collection.type === 'file' && record.files?.length === 1;
/* The title and every row of tabs under it stay put, and the rest scrolls under them. `list` is given beside a list: its title is always up there, after the button that brings the list back. */
glop.detail = (found, mark, list) => {
  const { record, link } = found, d = record.detail?.steps && record.detail, titled = d || list && !single(found);
  let rows = null;
  const body = glop.safe('Could not display this record', () => { if (!d) return plain(found, titled); const open = asset(found, mark); rows = open.rows; return open.body; });
  return el('section', { key: link, class: 'record' },
    titled || list?.away ? el('header', { class: 'head' }, el('div', { class: 'title' }, list?.away || null, titled ? el('h2', {}, record.name, d?.fork ? el('span', { title: glop.forked(record) }, icon('fork', glop.forked(record))) : null) : null), rows) : null,
    el('div', { class: 'under', 'data-place': mark + link }, el('article', { class: 'detail' + (d ? ' asset' : '') }, body)));
};

function plain({ collection, record, link, name }, titled) {
  const linked = (record.links || []).map(l => [l, glop.find(l)]), ctx = { data: name, collection, record };
  return [titled || single(ctx) ? null : el('h2', {}, record.name), glop.problems(record.problems),
    record.about ? glop.text(record.about) : null,
    single(ctx) ? glop.full(record.files[0], {}, link) : record.files?.length ? glop.shelf(record.files, link) : null,
    linked.length ? el('section', {}, el('h3', {}, 'Assets'), el('div', { class: 'cards small' }, linked.map(([l, f]) => f ? glop.card({ data: f.name, collection: f.collection, panel: { card: { about: false, properties: ['status'] } } }, f.record) : el('p', { class: 'soft', key: l }, `${l.replace('.assets/', ': ')} is not in this project`)))) : null,
    glop.slot('detail', ctx),
    glop.foot(glop.properties(collection, record, collection.type === 'task' ? collection.properties.map(p => p.id).filter(id => id !== 'column') : undefined), dates(record)),
    record.activity ? el('section', { class: 'activity' }, el('header', {}, el('h3', {}, 'Activity'), glop.stands(collection, record)), record.activity.length ? glop.log(record.activity) : el('p', { class: 'soft' }, 'No activity yet.')) : null];
}

const dates = r => r.at ? el('p', { class: 'dates' }, r.created ? el('span', {}, 'Created ', glop.time(r.created, 'full')) : null, el('span', {}, 'Updated ', glop.time(r.at, 'full'))) : null;

const there = m => m.kind !== 'missing', has = s => s.files.some(there) || s.live.some(there);
/* Open on work in progress, then the furthest step with anything to see. */
const usualStep = d => d.steps.findLast(s => s.live.some(there)) || d.stages.toReversed().map(g => d.steps.find(s => s.stage === g.id && has(s))).find(Boolean) || d.steps[0];
const tree = parts => { const out = [], put = (p, depth) => { out.push({ ...p, depth }); parts.filter(c => c.parent === p.id && c !== p).forEach(c => put(c, depth + 1)); }; parts.filter(p => !p.parent || !parts.some(q => q.id === p.parent)).forEach(p => put(p, 0)); return out; };
/* The original and everything forked from it, however far back. */
function family(collection, record) {
  const up = r => { const p = r.detail?.fork && collection.records.find(x => x.id === r.detail.fork.parent.id); return p && p !== r ? up(p) : r; }, top = up(record);
  return collection.records.filter(r => r.detail && up(r) === top);
}

function asset({ name, collection, record, link }, mark) {
  const d = record.detail, place = glop.place(), get = k => place[mark + k], to = (change) => glop.address({ ...place, ...Object.fromEntries(Object.entries(change).map(([k, v]) => [mark + k, v])) });
  const step = d.steps.find(s => s.id === get('step')) || usualStep(d), parts = tree(d.parts);
  const label = id => { const s = d.steps.find(s => s.id === id); return s ? `${d.parts.find(p => p.id === s.part).name}, ${d.stages.find(g => g.id === s.stage).name}` : id; };
  const go = s => to({ step: s?.id, file: null }), ctx = { data: name, collection, record, step };
  const rows = [
    glop.tabs(`${mark}${link}/stages`, 'Stages', d.stages.map(g => {
      const own = d.steps.filter(s => s.stage === g.id), next = own.find(s => s.part === step.part) || own[0];
      return { name: g.name, tone: g.tone, share: g.share * 100, href: next ? go(next) : null, on: g.id === step.stage && 'step', title: !next ? 'Not planned' : g.tone ? `${g.approved} of ${g.planned} approved` : null };
    })),
    glop.tabs(`${mark}${link}/parts`, 'Parts', parts.map(p => {
      const s = d.steps.find(s => s.part === p.id && s.stage === step.stage);
      return { name: p.name, tone: s ? s.tone : step.tone && 'plain', share: s ? s.share * 100 : 0, href: s ? go(s) : null, on: s === step && 'step', title: s ? named(s.status) : 'Not planned at this stage' };
    }))];
  const body = [record.about ? glop.text(record.about) : null, glop.problems(record.problems),
    step.waiting.length ? glop.notice('plain', `Waiting for ${step.waiting.map(label).join(' and ')} to be approved.`) : null,
    step.inherited ? glop.notice('plain', `Inherited from ${d.fork.parent.name}. Fork again at this stage to edit it.`) : null,
    glop.work({ collection, record, link, step, ctx, open: get('file'), at: file => to({ file }) }), glop.slot('step', ctx),
    glop.foot(el('div', { class: 'facts' }, glop.property(collection.properties.find(p => p.id === 'status'), step.status, record, collection), step.maker ? `Made by ${step.maker}` : null,
      d.fork ? el('span', {}, 'Forked from ', d.fork.parent.known ? el('a', { href: mark ? glop.linkTo(`${name}/${d.fork.parent.id}`) : browseTo(place, d.fork.parent.id) }, d.fork.parent.name) : d.fork.parent.name, ` at ${d.fork.stageName}`) : null,
      el('span', { class: 'push' }), dates(record))),
    record.activity?.length ? el('section', { class: 'activity' }, el('h3', {}, 'Activity'), glop.log(record.activity.slice(0, 40))) : null];
  return { rows, body };
}
const named = s => s[0].toUpperCase() + s.slice(1);
const browseTo = (place, id) => { const at = Object.keys(place).find(k => k.startsWith('on-')) || 'on-assets'; return glop.address({ ...place, [at]: id, file: null }); };

/* Every file of the step is a card of its own, with its comments, what it is compared with and its validation. From this many files on each is a tile, and its card opens over the page. `open` is the one that is open, and `at` gives the address of another. */
const SIDES = ['Asset', 'Validation'], MANY = 5;
glop.work = ({ collection, record, link, step, ctx, open, at }) => {
  const files = [...step.live.map(m => ({ ...m, live: true })), ...step.files], paths = new Set(step.files.map(f => f.listed));
  if (!files.length) return el('p', { class: 'empty' }, step.status === 'waiting' ? 'Waiting on earlier steps.' : 'Ready to start. No files yet.');
  const others = family(collection, record).filter(r => r !== record).map(r => [r, (s => s ? [...s.live, ...s.files] : [])(r.detail.steps.find(s => s.id === step.id))]);
  const id = m => (m.live ? 'live:' : '') + m.listed;
  /* A comment about a file the step no longer lists stays with the first one, and a result with the first one that is reviewed, so neither is lost. */
  const notes = (m, i) => glop.remarks(link, record, step, path => path === m.listed || !i && !files.some(f => f.listed === path));
  const card = (m, i, close) => {
    const key = `${link}:${step.id}:${id(m)}`, mine = glop.memory(key), side = mine.side || SIDES[0];
    const alike = others.map(([r, all]) => [r, all.find(f => f.listed === m.listed && f.kind === m.kind) || all.find(f => f.kind === m.kind)]).filter(([, f]) => f && there(f)), against = alike.find(([r]) => r.id === mine.against);
    const how = {
      beside: glop.either('View', SIDES, side, to => glop.remember(key, { side: to })),
      instead: side === 'Validation' ? validation(step, m, key, ctx, r => !r.file || r.file === m.listed || m === step.files[0] && !paths.has(r.file)) : null,
      tools: alike.length ? el('select', { 'aria-label': 'Compare with', value: against?.[0].id || '', onchange: e => glop.remember(key, { against: e.target.value }) }, el('option', { value: '' }, 'Compare with'), alike.map(([r]) => el('option', { value: r.id }, r.name))) : null,
      close,
    };
    return against ? glop.compare(m, against[1], [record.name, against[0].name], 'compare:' + key, how) : glop.full(m, { ...how, notes: notes(m, i) }, key);
  };
  if (files.length < MANY) return files.map((m, i) => card(m, i));
  const n = files.findIndex(m => id(m) === open), close = () => location.assign(at(null));
  return [el('div', { class: 'tiles files' }, files.map((m, i) => {
    const said = notes(m, i).rows.filter(c => !c.resolved).length;
    return glop.tile(m, `tile:${link}:${step.id}:${id(m)}`, el('a', { class: 'open', href: at(id(m)), 'aria-label': `Open ${m.name}` }),
      m.outcome === undefined ? null : glop.status(...(OUTCOME[m.outcome] || ['plain', 'No results']).toReversed()), said ? el('p', { class: 'quiet' }, `${said} ${said === 1 ? 'comment' : 'comments'}`) : null);
  })), n < 0 ? null : glop.dialog('file:' + open, close, 'zoom', card(files[n], n, close))];
};

/* ---------- what was found ---------- */

const OUTCOME = { pass: ['green', 'Pass'], fail: ['red', 'Fail'], open: ['amber', 'Open'] };
/* The review, then the results `about` this file and those about every file of the step. */
function validation(step, m, key, ctx, about) {
  if (m.live) return el('div', { class: 'validation' }, glop.notice('plain', 'This file has not been reviewed yet, and it will be once it is handed in.'));
  const r = step.report;
  if (!r) return el('p', { class: 'empty' }, 'No validation report yet.');
  const v = r.review;
  return el('div', { class: 'validation' }, r.current ? null : glop.notice('amber', 'Files changed after this report, so it no longer applies.'),
    v ? el('section', { class: 'finding' }, el('h3', {}, 'Review'), outcome(v.verdict === 'approved' ? ['green', 'Approved'] : ['red', 'Needs changes'], v.finding), v.evidence.length ? glop.shelf(v.evidence, key + 'review') : null,
      el('p', { class: 'facts' }, `Reviewed by ${v.by} (${v.kind})`)) : glop.notice('plain', 'Not reviewed yet.'),
    r.results.filter(about).map((x, i) => el('section', { key: x.validation + (x.file || '') + (x.where || ''), class: 'finding' }, el('h3', {}, x.name, [x.where, x.file && x.file !== m.listed ? `Replaced file: ${x.file}` : null].filter(Boolean).map(t => el('span', { class: 'soft' }, t))),
      outcome(OUTCOME[x.outcome], x.finding), (x.compared || []).map(c => glop.beside(c, `${key}${i}:${c.reference.listed}`)), rest(x).length ? glop.shelf(rest(x), key + i) : null, glop.slot('validation', { ...ctx, result: x }))));
}
/* The evidence no comparison already shows. */
const rest = x => { const drawn = (x.compared || []).flatMap(c => [c.reference, ...c.files]).map(f => f.listed); return x.evidence.filter(f => !drawn.includes(f.listed)); };
/* A reference and what was made after it, in the same frame as any other comparison. */
glop.beside = ({ reference, changed, files }, key) => {
  const f = files.find(f => f.listed === glop.memory(key).file) || files[0], call = reference.name === f.name ? 'listed' : 'name', gone = reference.kind === 'missing';
  return el('div', { key, class: 'against' }, changed ? glop.notice('amber', 'Reference changed') : null, glop.compare(gone ? { ...reference, kind: 'no-reference' } : reference, f, [reference[call], f[call]], key, {
    tools: files.length > 1 ? el('select', { 'aria-label': 'Files', value: f.listed, onchange: e => glop.remember(key, { file: e.target.value }) }, files.map(x => el('option', { value: x.listed }, x.name))) : null }));
};
const outcome = ([tone, name], finding) => glop.notice(tone, glop.text(finding), name);
});
