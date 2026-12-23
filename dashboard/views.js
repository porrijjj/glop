/* Views: give one some records and it draws them. None of them knows where records come from. */
glop.extend((add, glop) => {
'use strict';
const { el, icon } = glop;

/* Search and filters above a view. Each tab remembers its own. A choice says which `types` it goes with, so choosing a type leaves only the tags and stages that do, and lets go of any other that was chosen. `beside` follows the filters. */
const holds = (r, id, v) => [r.properties[id]].flat().includes(v), chosen = (label, value, all, run, off) => el('select', { 'aria-label': label, value, disabled: off, onchange: e => run(e.target.value) }, all.map(([id, name]) => el('option', { value: id }, name)));
/* As wide as its longest choice, whichever one is picked. */
const filter = (select, names) => el('span', { class: 'filter', 'data-choices': names.join('\n') }, select);
function narrow(ctx, hint = `Find ${/^[aeiou]/.test(one(ctx.collection)) ? 'an' : 'a'} ${one(ctx.collection)}`, beside) {
  const { key, tab, collection, rows } = ctx, mine = glop.memory(key), picks = Object.fromEntries(Object.entries(mine.picks || {}).filter(([, v]) => v));
  const words = (mine.search || '').toLowerCase().split(/\s+/).filter(Boolean);
  const said = r => [r.name, r.about, ...collection.properties.map(p => p.kind === 'choice' ? glop.chosen(p, r).map(c => c.name) : r.properties[p.id])].join(' ').toLowerCase();
  const found = rows.filter(r => Object.entries(picks).every(([k, v]) => holds(r, k, v)) && words.every(w => said(r).includes(w)));
  /* A project can ask for a filter this collection does not have. */
  const filters = (tab.choose || []).map(id => collection.properties.find(p => p.id === id)).filter(Boolean), used = p => (p.choices || []).filter(c => rows.some(r => holds(r, p.id, c.id)));
  const fits = (p, type) => used(p).filter(c => p.id === 'type' || !type || (!c.types || c.types.includes(type)) && rows.some(r => holds(r, p.id, c.id) && (!('type' in r.properties) || holds(r, 'type', type))));
  const pick = (id, v) => { const next = { ...picks, [id]: v }; for (const p of filters) if (next[p.id] && !fits(p, next.type).some(c => c.id === next[p.id])) next[p.id] = ''; glop.remember(key, { picks: next }); };
  const bar = el('div', { class: 'toolbar' },
    filters.map(p => {
      const all = used(p), here = fits(p, picks.type), named = p.name.toLowerCase(), every = p.all || `All ${/[^su]s$/.test(named) ? named : many(named)}`;
      if (all.length < 2 && !picks[p.id]) return null;
      return filter(chosen(p.name, picks[p.id] || '', [['', every], ...(p.choices || []).filter(c => here.includes(c) || c.id === picks[p.id]).map(c => [c.id, c.name])], v => pick(p.id, v), !here.length && !picks[p.id]), [every, ...all.map(c => c.name)]);
    }), beside,
    el('label', { class: 'search' }, icon('search'), el('input', { type: 'search', placeholder: hint, 'aria-label': hint, value: mine.search || '', oninput: e => glop.remember(key, { search: e.target.value }) })),
    el('span', { class: 'count', role: 'status' }, `${found.length === rows.length ? '' : `${found.length} of `}${rows.length} ${collection.type === 'event' ? (rows.length === 1 ? 'event' : 'events') : rows.length === 1 ? one(collection) : many(one(collection))}`));
  const none = found.length ? null : el('p', { class: 'empty' }, !rows.length ? collection.type === 'event' ? 'No activity yet.' : `No ${many(one(collection))} yet.`
    : collection.type === 'event' ? 'No matches.' : picks.type && Object.keys(picks).length === 1 && !words.length ? `No ${many(one(collection))} of this type.` : `No matching ${many(one(collection))}.`);
  return { found, bar, none };
}
const one = c => glop.one(c.name), many = glop.many;

add.view('cards', ctx => {
  const { found, bar, none } = narrow(ctx);
  return el('div', {}, bar, none, el('div', { class: 'cards' }, found.map(r => glop.card(ctx, r))));
}, { kind: 'work' });

/* Columns come from any choice property. Tasks use their column, assets could use their status. */
add.view('board', ctx => {
  const { key, tab, collection } = ctx, id = tab.group || 'column', by = collection.properties.find(p => p.id === id);
  if (!by?.choices) return glop.broken(`Board view requires a choice property; ${collection.name} has none named ${id}`);
  const only = tab.filter?.[id] && [tab.filter[id]].flat(), { found, bar } = narrow(ctx);
  const all = glop.choices(by, tab.filter?.board), columns = all.filter(c => !only || only.includes(c.id));
  const lost = found.filter(r => !all.some(c => c.id === r.properties[id]));
  return el('div', {}, bar, lost.map(r => glop.card(ctx, r)), el('div', { class: 'board', 'data-place': key, style: `--columns:${columns.length}` }, columns.map(c => {
    const rows = found.filter(r => r.properties[id] === c.id);
    return el('section', { key: c.id, class: 'column', 'aria-label': c.name }, el('h3', {}, glop.status(c.name, c.tone), el('span', { class: 'soft' }, String(rows.length))),
      el('div', { class: 'stack', 'data-place': `${key}/${c.id}` }, rows.length ? rows.map(r => glop.card(ctx, r)) : el('p', { class: 'soft' }, `No ${many(one(collection))}`)));
  })));
}, { kind: 'work', fills: true });

add.view('list', ctx => {
  const { found, bar, none } = narrow(ctx);
  return el('div', {}, ctx.rows.length ? bar : null, none, found.length ? el('ul', { class: 'rows' }, found.map(r => el('li', { key: r.id },
    el('h3', {}, r.detail || r.files || r.activity ? el('a', { href: glop.linkTo(`${ctx.data}/${r.id}`) }, r.name) : r.name), r.about ? el('p', {}, glop.plain(r.about)) : null, glop.properties(ctx.collection, r, ctx.tab.card?.properties)))) : null);
}, { kind: 'read' });

/* Everything that happened, newest first. */
add.view('log', ctx => {
  const { found, bar, none } = narrow(ctx, 'Filter activity'), shown = glop.memory(ctx.key).more || 60;
  return el('div', { class: 'log' }, bar, none, glop.log(found.slice(0, shown), true),
    found.length > shown ? el('button', { type: 'button', onclick: () => glop.remember(ctx.key, { more: shown + 100 }) }, 'Show older') : null);
}, { kind: 'read' });

/* The list stands beside the open record. The small picture of a sound plays it, and anywhere else on a row opens it. Its edge can be dragged, and it can be put away. In a narrow window it starts put away and opens over the record. */
const slim = matchMedia('(max-width: 820px)'), LIST = 'list', NARROWEST = 200;
slim.onchange = () => glop.draw();
const list = change => change ? glop.lasting.set(LIST, { ...list(), ...change }) : glop.lasting.get(LIST, {});
let openOver = null;  // the tab whose list lies over its record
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
/* What a list can be sorted by: where that is in a record, how the row shows it, what each way is called, and whether it starts from the top. Something without a value always comes last. */
const date = at => glop.time(at, 'date'), RECENT = ['Newest first', 'Oldest first'];
const SORTS = {
  Progress: { of: r => r.properties.approved, show: n => `${Math.round(n * 100)}%`, says: ['Most approved first', 'Least approved first'] },
  Updated: { of: r => r.at, show: date, says: RECENT }, Created: { of: r => r.created, show: date, says: RECENT },
  Name: { of: r => r.name, says: ['Z to A', 'A to Z'], up: true },
};
function sorted(ctx) {
  const kept = 'sort:' + ctx.key, able = Object.keys(SORTS).filter(k => ctx.rows.some(r => SORTS[k].of(r) != null)), mine = glop.lasting.get(kept, {}), by = able.includes(mine.by) ? mine.by : able.includes('Updated') ? 'Updated' : 'Name';
  const { of, show, says, up } = SORTS[by], down = mine.down ?? !up, order = (a, b) => typeof a === 'string' ? a.localeCompare(b, undefined, { numeric: true }) : a - b;
  return {
    rows: rows => rows.toSorted((a, b) => (of(a) == null) - (of(b) == null) || (of(a) == null ? 0 : order(of(a), of(b)) * (down ? -1 : 1)) || order(a.name, b.name)),
    value: r => show && of(r) != null ? el('span', { class: 'value' }, show(of(r))) : null,
    controls: able.length > 1 ? el('span', { class: 'sort' }, filter(chosen('Sort', by, able.map(k => [k, k]), by => glop.lasting.set(kept, { by })), able),
      el('button', { type: 'button', title: says[down ? 0 : 1], 'aria-label': says[down ? 0 : 1], onclick: () => glop.lasting.set(kept, { by, down: !down }) }, icon(down ? 'descending' : 'ascending'))) : null,
  };
}
/* A link can lead to an asset far down the list, so another open asset brings its row into view. Otherwise the list stays where you put it. */
const followed = new Map(), follow = () => {
  const row = document.querySelector('.side li:has([aria-current])'), a = row?.getBoundingClientRect(), b = row?.parentNode.getBoundingClientRect(), off = row && (a.top + a.bottom) / 2;
  if (row && (off < b.top || off > b.bottom)) row.parentNode.scrollTop += off - (b.top + b.bottom) / 2;
};
add.view('browse', ctx => {
  const sort = sorted(ctx), { found: some, bar, none } = narrow(ctx, undefined, sort.controls), found = sort.rows(some), { width, folded } = list(), over = slim.matches, open = over ? openOver === ctx.key : !folded, place = glop.place();
  const record = ctx.rows.find(r => r.id === place.on) || found[0];
  if (open && record && followed.get(ctx.key) !== record.id) { followed.set(ctx.key, record.id); queueMicrotask(follow); }
  /* Over the record, the list covers the title's own button, which keeps its place so the title never moves. */
  const away = open && !over ? null : folder(ctx.key, over, false);
  if (away && open) away.inert = true;
  return el('div', { class: 'browse' + (open ? '' : ' folded') + (over ? ' atop' : ''), style: width ? `--list:${width}px` : null },
    open ? el('nav', { key: 'side', class: 'side', 'aria-label': ctx.collection.name }, el('header', {}, el('h2', {}, ctx.collection.name), folder(ctx.key, over, true)), bar, none,
      el('ul', { 'data-place': ctx.key + '/list' }, found.map(r => el('li', { key: r.id }, r.cover ? glop.cover(r.cover, 'side:' + r.id) : el('div', { class: 'thumb' }, icon('shapes')),
        el('a', { class: 'named', href: glop.address({ ...place, on: r.id, file: null }), 'aria-current': r === record ? 'true' : null, onclick: () => { if (openOver) openList(null); } }, el('span', { class: 'name' }, r.name, r.detail?.fork ? icon('fork', `Forked from ${r.detail.fork.parent.name}`) : null), glop.properties(ctx.collection, r, ['status'])),
        r.problems?.length ? el('span', { class: 'bad' }, icon('failed', 'Breaks a rule')) : null, sort.value(r)))), over ? null : edge()) : null,
    record ? glop.detail({ name: ctx.data, collection: ctx.collection, record, link: `${ctx.data}/${record.id}` }, '', { away }) : away ? el('section', { class: 'record' }, el('header', { class: 'head' }, el('div', { class: 'title' }, away))) : null);
}, { kind: 'work', fills: true });
/* ---------- one record ---------- */

/* The title and every row of tabs under it stay put, and the rest scrolls under them. `list` is given beside a list: its title is always up there, after the button that brings the list back. */
glop.detail = (found, mark, list) => {
  const { record, link } = found, d = record.detail?.steps && record.detail, titled = d || list;
  let open = {};
  const body = glop.safe('Could not display this record', () => { if (!d) return plain(found, titled); open = asset(found, mark); return open.body; });
  return el('section', { key: link, class: 'record' },
    titled || list?.away ? el('header', { class: 'head' }, el('div', { class: 'title' }, list?.away || null, titled ? el('h2', {}, record.name, d?.fork ? el('span', { title: glop.forked(record) }, icon('fork', glop.forked(record))) : null) : null), open.rows) : null,
    open.page === 'fills' ? body : el('div', { class: 'under', 'data-place': mark + link + (open.at || '') }, el('article', { class: 'detail' + (d && open.page !== 'ticket' ? ' asset' : '') }, body)), open.over);
};

/* A document explains a tool or a validation, so it is what their page says. The files it already shows do not come again. */
const SHOWN = { task: c => c.properties.map(p => p.id).filter(id => id !== 'column'), asset: () => ['type', 'tags'] };
const EXPLAINED = ['tool', 'validation'], same = f => f.path || f.link;
function plain({ collection, record, link, name }, titled) {
  const files = record.files || [], documents = EXPLAINED.includes(collection.type) ? files.filter(f => f.kind === 'text') : [], drawn = documents.flatMap(d => Object.values(d.shows || {})).map(same), rest = files.filter(f => !documents.includes(f) && !drawn.includes(same(f)));
  const linked = (record.links || []).map(l => [l, glop.find(l)]), ctx = { data: name, collection, record };
  return [titled ? null : el('h2', {}, record.name), glop.problems(record.problems),
    record.about ? glop.text(record.about) : null,
    documents.map((d, i) => glop.words(d, `${link}:${i}`)), rest.length ? glop.shelf(rest, link) : null, attached(record),
    linked.length ? el('section', {}, el('h3', {}, 'Assets'), el('div', { class: 'cards small' }, linked.map(([l, f]) => f ? glop.card({ data: f.name, collection: f.collection, tab: { card: { about: false, properties: ['status'] } } }, f.record) : el('p', { class: 'soft', key: l }, `${l.replace('.assets/', ': ')} is not in this project`)))) : null,
    glop.slot('detail', ctx),
    glop.foot(glop.properties(collection, record, SHOWN[collection.type]?.(collection)), dates(record)),
    record.activity ? el('section', { class: 'activity' }, el('header', {}, el('h3', {}, 'Activity'), glop.stands(collection, record)), record.activity.length ? glop.log(record.activity) : el('p', { class: 'soft' }, 'No activity yet.')) : null];
}

const dates = r => r.at ? el('p', { class: 'dates' }, r.created ? el('span', {}, 'Created ', glop.time(r.created, 'full')) : null, el('span', {}, 'Updated ', glop.time(r.at, 'full')), origin(r)) : null;
function origin(r) {
  const fork = r.detail?.fork, place = glop.place();
  return fork ? el('span', {}, 'Forked from ', fork.parent.known && place.on ? el('a', { href: glop.address({ ...place, on: fork.parent.id, file: null }) }, fork.parent.name) : fork.parent.name, ` at ${fork.stageName}`) : null;
}
/* What was handed in beside the main files, at every stage. */
const attached = record => {
  const d = record.detail, all = (d?.steps || []).flatMap(s => s.attachments);
  return all.length ? el('section', {}, el('h3', {}, 'Attachments'), glop.shelf(all, 'attached:' + record.id)) : null;
};

/* ---------- an open asset ---------- */

const there = m => m.kind !== 'missing', files = s => [...s.live.map(m => ({ ...m, live: true })), ...s.files], fileId = m => (m.live ? 'live:' : '') + m.listed;
const named = (list, x) => list.find(y => y.id === x), and = all => all.length > 1 ? `${all.slice(0, -1).join(', ')} and ${all.at(-1)}` : all.join('');
/* A step in words. `from` is the step that speaks of it, and what both share is left out. */
const stepName = (d, s, from) => {
  const stage = named(d.stages, s.stage)?.name || s.stage, part = s.part && (named(d.parts, s.part)?.name || s.part);
  return !part || from && from.part === s.part ? stage : from?.stage === s.stage ? part : `${part} (${stage})`;
};
/* Opens on work in progress, then on the furthest stage that has anything. */
const usualStage = d => d.stages.findLast(g => d.steps.some(s => s.stage === g.id && s.live.some(there))) || d.stages.findLast(g => g.started);
/* Parts in the order of the asset, each followed by those inside it. */
const inOrder = parts => { const out = [], put = p => { out.push(p); parts.filter(c => c.parent === p.id && c !== p).forEach(put); }; parts.filter(p => !named(parts, p.parent)).forEach(put); return out; };
/* The original and everything forked from it, however far back. */
function family(collection, record) {
  const up = r => { const p = r.detail?.fork && collection.records.find(x => x.id === r.detail.fork.parent.id); return p && p !== r ? up(p) : r; }, top = up(record);
  return collection.records.filter(r => r.detail && up(r) === top);
}

/* The stages of its type, then the subtabs of the open one: Main, Validations and Parts. Everything about the asset as a whole is behind Details, at the end of the first row. */
function asset(found, mark) {
  const { name, collection, record, link } = found, d = record.detail, place = glop.place(), get = k => place[mark + k], to = change => glop.address({ ...place, ...Object.fromEntries(Object.entries({ file: null, ...change }).map(([k, v]) => [mark + k, v])) });
  const stage = d.stages.find(g => g.id === get('step') && g.started) || usualStage(d), whole = d.steps.find(s => s.part == null && s.stage === stage?.id);
  const parts = inOrder(d.parts).map(p => d.steps.find(s => s.part === p.id && s.stage === stage?.id)).filter(Boolean);
  const pages = stage ? ['Main', [whole, ...parts].some(s => s.validations.length) ? 'Validations' : null, parts.length ? 'Parts' : null].filter(Boolean) : [];
  const details = !stage || get('sub') === 'details', page = details ? 'Details' : pages.find(p => p.toLowerCase() === get('sub')) || 'Main', own = s => ({ data: name, collection, record, step: s });
  const work = step => shownAt({ ...found, step, open: get('file'), at: file => to({ file }), ctx: own(step) }), main = !details && page === 'Main' ? work(whole) : null;
  const rows = [
    glop.tabs(`${mark}${link}/stages`, 'Stages', d.stages.map(g => ({ name: g.name, tone: g.tone, share: g.share * 100, href: g.started ? to({ step: g.id, sub: null }) : null, on: !details && g === stage && 'step', title: !g.started ? 'Not started' : g.planned > 1 ? `${g.approved} of ${g.planned} approved` : null })),
      el('a', { class: 'button plain' + (record.problems?.length ? ' bad' : ''), href: details && stage ? to({ sub: null }) : to({ sub: 'details' }), title: 'Details', 'aria-label': 'Details', 'aria-current': details ? 'true' : null }, icon('details'))),
    details ? null : glop.tabs(`${mark}${link}/pages`, 'Subtabs', pages.map(p => ({ name: p, href: to({ sub: p === 'Main' ? null : p.toLowerCase() }), on: p === page && 'page' })), main?.tools)];
  const body = details ? plain(found, true) : main ? main.body : page === 'Parts' ? glop.shelf(parts.map(s => work(s).tile), `parts:${link}`, stands(collection)) : validated(d, link, [whole, ...parts].map(step => ({ step, ctx: own(step), file: work(step).file })));
  return { rows, body, page: details ? 'ticket' : main?.fills ? 'fills' : 'reads', at: `/${stage?.id}/${page}`, over: details ? null : [main?.over, page === 'Parts' ? parts.map(s => work(s).popup) : null] };
}

const stands = collection => collection.properties.find(p => p.id === 'status').choices;
/* What a step has to show. In a stage that holds one it is that file, and in one that holds several it is a shelf of them. The buttons of a file go to whatever is above it: the subtabs, or the header of its popup. `open` is the file that is open and `at` gives the address of another. */
function shownAt({ collection, record, link, step, open, at, ctx }) {
  const d = record.detail, all = files(step), key = `${link}:${step.id}`, part = step.part && named(d.parts, step.part), several = named(d.stages, step.stage).holds === 'several';
  const others = family(collection, record).filter(r => r !== record).map(r => [r, (s => s ? files(s) : [])(named(r.detail.steps, step.id))]);
  /* A comment about a file the step no longer lists stays with the first one, so it is never lost. */
  const notes = m => glop.remarks(link, record, step, path => path === m.listed || m === all[0] && !all.some(f => f.listed === path));
  const viewer = (m, how = {}) => {
    const mine = glop.memory(`${key}:${fileId(m)}`), alike = others.map(([r, own]) => [r, own.find(f => f.listed === m.listed && f.kind === m.kind) || own.find(f => f.kind === m.kind)]).filter(([, f]) => f && there(f)), against = alike.find(([r]) => r.id === mine.against), view = `${key}:${fileId(m)}`;
    const tools = [how.tools, alike.length ? el('select', { 'aria-label': 'Compare with', value: against?.[0].id || '', onchange: e => glop.remember(view, { against: e.target.value }) }, el('option', { value: '' }, 'Compare with'), alike.map(([r]) => el('option', { value: r.id }, r.name))) : null];
    return against ? glop.pair(m, against[1], [record.name, against[0].name], 'compare:' + view, { title: how.title, tools }) : glop.viewer(m, { ...how, tools, notes: notes(m) }, view);
  };
  /* What an extension adds to a step goes under its files. */
  const extra = glop.slot('step', ctx).filter(n => n.childNodes.length), beneath = extra.length ? el('div', { class: 'beneath' }, extra) : null, shut = to => () => location.assign(at(to));
  const none = () => el('p', { class: 'empty' }, step.waiting.length ? waits(d, step) : !part && d.steps.some(s => s.part && s.stage === step.stage && files(s).length) ? 'No file handed in for the whole asset yet. Individual parts are under Parts.' : 'Nothing handed in yet.');
  const file = path => all.find(f => f.listed === path)?.name;
  /* The maker's own file and the one handed in are the same thing at two moments, so you see one and can switch. */
  const which = glop.memory(key).which, two = !several && step.live.length && step.files.length, one = several ? null : (two && which === 'Handed in' ? all.find(m => !m.live) : all[0]);
  const choice = two ? glop.either('File', ['Working', 'Handed in'], one.live ? 'Working' : 'Handed in', to => glop.remember(key, { which: to })) : null;
  const shelf = () => [glop.shelf(all.map(m => ({ ...m, id: fileId(m), comments: notes(m).rows.filter(c => !c.resolved).length, href: at(`${step.id}/${fileId(m)}`) })), key, stands(collection)), beneath];
  const chosen = several && all.find(m => open === `${step.id}/${fileId(m)}`), over = chosen ? glop.popup(`file:${open}`, shut(part ? step.id : null), viewer(chosen)) : null;
  const status = () => glop.property(collection.properties.find(p => p.id === 'status'), step.status, record, collection), title = part && el('span', { class: 'file-name' }, el('strong', {}, part.name));
  const p = one && !part ? viewer(one, { tools: choice }) : null;
  return {
    file, over, fills: !!one, tools: p?.tools, body: one ? !part && [glop.filled(p), beneath] : all.length ? shelf() : [none(), beneath],
    tile: part && { ...(all[0] || { kind: 'nothing' }), live: false, id: step.id, name: part.name, status: step.status, comments: glop.remarks(link, record, step, () => true).rows.filter(c => !c.resolved).length, href: at(step.id) },
    popup: !part || !all.length || open !== step.id && !chosen ? null : [glop.popup(`part:${step.id}`, shut(null), several ? { key, kind: 'several', title, body: shelf } : viewer(one, { title, tools: choice }), { beside: status(), foot: several ? null : beneath }), over],
  };
}
const waits = (d, step) => `Waiting for ${and(step.waiting.map(id => { const s = named(d.steps, id); return s ? stepName(d, s, step) : id; }))} to be approved.`;

/* ---------- what was found ---------- */

/* The groups, what needs you first. What passed starts closed. */
const OUTCOME = { fail: ['Fail', 'red'], open: ['Open', 'amber'], null: ['Not run yet', 'plain'], pass: ['Pass', 'green'] };
/* An approval that no longer covers everything it has to. `reopened` holds the validations it does not. */
const reopened = step => {
  const all = step.reopened.map(id => named(step.validations, id)).filter(Boolean), unrun = all.filter(v => !v.outcome), some = unrun.length ? unrun : all, are = some.length > 1;
  return `Back in review: ${and(some.map(v => v.name))} ${are ? 'are' : 'is'} now required${unrun.length ? ` and ${are ? 'have no results' : 'has no result'} yet` : `, and the reviewer has not seen ${are ? 'their results' : 'its result'} yet`}.`;
};
/* What was found about the whole asset and its parts at one stage. Every validation that applies is a row, and so is the review, in a group for each outcome. One that has not run is a single row for everything it still waits for. `file` gives the name of a file by its path. */
function validated(d, link, all) {
  const several = all.length > 1, whose = s => s.part ? named(d.parts, s.part).name : 'Whole asset', stage = all[0].step.stage;
  const said = all.flatMap(({ step: s }) => [s.waiting.length ? ['plain', waits(d, s)] : null, s.reopened?.length ? ['amber', reopened(s)] : null, s.report && !s.report.current ? ['amber', 'Files changed after this report, so it no longer counts.'] : null].filter(Boolean).map(([tone, text]) => [tone, s.part ? `${whose(s)}: ${text}` : text]));
  const own = all.filter(({ step: s }) => s.validations.length || s.report?.review).map(x => ({ ...x, key: `${link}:${x.step.id}`, of: several ? whose(x.step) : null }));
  const ran = own.flatMap(({ step: s, key, of, ctx, file }) => [...s.validations.filter(x => x.outcome).map(x => [x.outcome, validation(x, `${key}:${x.id}`, of, ctx, file)]), ...s.reviewed ? [[s.reviewed, review(s, `${key}:review`, of)]] : []]);
  const yet = (id, name, says, some, behind) => some.length ? [['null', finding(`${link}/${stage}:${id}`, { name, ...waited(several, some), says, instead: true, behind: some.flatMap(behind) })]] : [];
  const each = [...new Map(own.flatMap(({ step: s }) => s.validations.map(x => [x.id, x]))).values()], left = id => own.filter(({ step: s }) => (x => x && !x.outcome)(named(s.validations, id)));
  const rows = [...ran, ...each.flatMap(v => yet(v.id, v.name, v.proves, left(v.id), ({ step: s, key, of, ctx, file }) => named(s.validations, v.id).results.map((r, i) => result(r, `${key}:${v.id}:${i}`, ctx, file, true, of)))),
    ...yet('review', 'Review', null, own.filter(({ step: s }) => !s.reviewed), ({ step: s, key, of }) => s.report?.review ? [outdated(s.report.review, `${key}:review`, of)] : [])];
  return [said.length ? el('div', { class: 'ahead' }, said.map(([tone, text]) => tone === 'plain' ? el('p', { class: 'soft' }, text) : glop.notice(tone, text))) : null,
    ...Object.entries(OUTCOME).map(([id, [name, tone]]) => [id, name, tone, rows.filter(([o]) => String(o) === id)]).filter(([, , , own]) => own.length)
      .map(([id, name, tone, own]) => glop.group(`${link}/${stage}:${id}`, { name, tone, count: own.length, open: id !== 'pass' }, own.map(([, row]) => row)))];
}
/* Everything one row still waits for, the whole asset last. A long list is cut short, and pointing at it shows the rest. */
function waited(several, some) {
  const parts = some.filter(({ step: s }) => s.part).map(x => x.of), names = several ? [...parts, ...parts.length < some.length ? [parts.length ? 'the whole asset' : 'Whole asset'] : []] : [];
  return { of: names.length > 4 ? `${names.slice(0, 3).join(', ')} and ${names.length - 3} more` : and(names), every: names.length > 4 ? and(names) : null };
}
/* One row: its name, what it is about, and what was found. A click opens what is behind it, and one with nothing behind it is only read. What failed starts open. `instead` stands in for the words once it is open, and `every` says `of` in full. */
function finding(key, { name, of, every, outcome, says, behind = [], instead }) {
  const more = behind.flat().filter(n => n && (n.nodeName !== 'DIV' || n.childNodes.length)), can = more.length, open = !!can && (glop.memory(key).open ?? outcome === 'fail');
  return el('article', { key, class: 'finding' + (open ? ' open' : '') + (can ? ' can' : '') },
    el('h4', {}, can ? el('button', { type: 'button', 'aria-expanded': String(open), onclick: () => glop.remember(key, { open: !open }) }, glop.icon('right'), name) : name, of ? el('span', { class: 'soft', title: every }, of) : null),
    open && instead ? null : el('div', { class: 'says' }, says ? glop.text(says) : null), open ? el('div', { class: 'more' }, more) : null);
}
const by = v => el('p', { class: 'quiet' }, `Reviewed by ${v.by} (${v.kind})`), shots = (all, key) => all.length ? glop.shelf(all, key) : null;
const review = (s, key, of) => (v => finding(key, { name: 'Review', of, outcome: s.reviewed, says: v.finding, behind: [shots(v.evidence, key), by(v)] }))(s.report.review);
/* A review that no longer counts says its own verdict. */
const outdated = (v, key, of) => el('div', { class: 'result' }, el('p', { class: 'about' }, glop.status(...v.verdict === 'approved' ? ['Approved', 'green'] : ['Needs changes', 'red']), of ? el('span', { class: 'soft' }, of) : null), glop.text(v.finding), shots(v.evidence, key), by(v));
/* With several results each says its own outcome. Until then the row says the worst. */
function validation(x, key, of, ctx, file) {
  const each = x.results.length > 1, worst = x.results.find(r => r.outcome === x.outcome);
  return finding(key, { name: x.name, of, outcome: x.outcome, says: worst.finding, instead: each, behind: x.results.map((r, i) => result(r, `${key}:${i}`, ctx, file, each)) });
}
const result = (r, key, ctx, file, each, of) => {
  const about = [of, r.where, r.file && (file(r.file) || `Replaced file: ${r.file}`)].filter(Boolean).join(', ');
  return el('div', { class: 'result' }, about || each ? el('p', { class: 'about' }, each ? glop.status(...OUTCOME[r.outcome]) : null, el('span', { class: 'soft' }, about)) : null,
    each ? glop.text(r.finding) : null, (r.compared || []).map(c => glop.beside(c, `${key}:${c.reference.listed}`)), shots(rest(r), key), glop.slot('validation', { ...ctx, result: r }));
};
/* The evidence no comparison already shows. */
const rest = x => { const drawn = (x.compared || []).flatMap(c => [c.reference, ...c.files]).map(f => f.listed); return x.evidence.filter(f => !drawn.includes(f.listed)); };
/* A reference and what was made after it, in the same frame as any other comparison. */
glop.beside = ({ reference, changed, files }, key) => {
  const f = files.find(f => f.listed === glop.memory(key).file) || files[0], call = reference.name === f.name ? 'listed' : 'name', gone = reference.kind === 'missing';
  return el('div', { key, class: 'against' }, changed ? glop.notice('amber', 'Reference changed') : null, glop.compare(gone ? { ...reference, kind: 'no-reference' } : reference, f, [reference[call], f[call]], key, {
    tools: files.length > 1 ? el('select', { 'aria-label': 'Files', value: f.listed, onchange: e => glop.remember(key, { file: e.target.value }) }, files.map(x => el('option', { value: x.listed }, x.name))) : null }));
};

});
