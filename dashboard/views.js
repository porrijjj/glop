/* Views: give one some records and it draws them. None of them knows where records come from. */
glop.extend((add, glop) => {
'use strict';
const { el, icon } = glop;

/* ---------- one collection, in any view: they share the toolbar, the groups and how a record opens ---------- */

const holds = (r, id, v) => [glop.value(r, id)].flat().includes(v);
const one = c => glop.one(c.name), many = glop.many;

/* What records have to show and sort by, one column each: `of` is what orders them, `show` draws it, `says` names both ways, from the top first, and `up` is for one that starts from the bottom. Something without a value always comes last. */
const LETTER = new Intl.Collator(undefined, { numeric: true }), RECENT = ['Newest first', 'Oldest first'], LETTERS = ['Z to A', 'A to Z'], LEADS = ['progress', 'at', 'created', 'name'];
function columnOf(p) {
  /* When a record began and last changed is to the second. Any other date is a day. */
  const own = p.id === 'at' || p.id === 'created', value = r => glop.value(r, p.id), drawn = r => { const v = glop.property(p, r); return Array.isArray(v) ? el('div', { class: 'pills' }, v) : v; };
  const kinds = {
    choice: { says: ['Descending', 'Ascending'], up: true, show: drawn, of: r => { const at = glop.choices(p, r.properties.board).findIndex(c => c.id === [value(r)].flat()[0]); return at < 0 ? null : at; } },
    share: { says: p.id === 'progress' ? ['Most done first', 'Least done first'] : ['Highest first', 'Lowest first'], brief: true, show: r => value(r) == null ? null : `${Math.round(value(r) * 100)}%` },
    number: { says: ['Highest first', 'Lowest first'], brief: true, show: r => value(r) ? value(r).toLocaleString() : null },
    link: { says: ['Highest first', 'Lowest first'], show: drawn, of: r => value(r)?.name },
    date: { says: RECENT, brief: true, show: r => value(r) ? glop.time(own ? value(r) : value(r) + 'T00:00', 'date') : null },
  };
  return { id: p.id, name: p.name, of: value, ...kinds[p.kind] || { says: LETTERS, up: true, show: value } };
}
/* The name, where it stands, then whatever the data has. */
const columnsOf = (collection, rows) => [{ id: 'name', name: 'Name', says: LETTERS, up: true, of: r => r.name }, ...collection.properties.toSorted((a, b) => (b.id === 'status') - (a.id === 'status')).map(columnOf)].filter(c => rows.some(r => c.of(r) != null));
/* The order you chose, or the one the tab asks for. Those without a value keep the order they come in. The toolbar and the table's headings change the same one. */
function sorted(ctx, columns) {
  const kept = 'sort:' + ctx.key, asked = ctx.tab.sort || (columns.some(c => c.id === 'at') ? '-at' : 'name'), mine = glop.lasting.get(kept, null) || { by: asked.replace(/^-/, ''), down: asked[0] === '-' };
  const by = columns.find(c => c.id === mine.by) || columns[0], down = mine.down ?? !by.up, set = (id, down) => glop.lasting.set(kept, { by: id, down: down ?? !columns.find(c => c.id === id).up });
  const order = (a, b) => typeof a === 'string' ? LETTER.compare(a, b) : a - b, lead = c => (LEADS.indexOf(c.id) + 1) || LEADS.length + 1, menu = columns.toSorted((a, b) => lead(a) - lead(b));
  return {
    by, down, set, value: by.brief ? by.show : () => null,
    says: by.id + down,
    rows: rows => rows.map(r => [by.of(r) ?? null, r]).sort(([a, x], [b, y]) => a === null || b === null ? (a === null) - (b === null) : order(a, b) * (down ? -1 : 1) || order(x.name, y.name)).map(([, r]) => r),
    controls: columns.length > 1 ? glop.joined(glop.choose({ id: 'sort:' + ctx.key, label: 'Sort', options: menu, picked: by.id, set: id => set(id) }),
      el('button', { type: 'button', title: by.says[down ? 0 : 1], 'aria-label': by.says[down ? 0 : 1], onclick: () => set(by.id, !down) }, icon(down ? 'descending' : 'ascending'))) : null,
  };
}
/* A tab that shows the tasks of one board. */
const oneBoard = ({ data, filter }) => data === 'tasks' && typeof filter?.board === 'string';
/* The choices that some of these records have, of one property. */
const used = (key, rows, p) => { const all = glop.once(`used:${key}/${p.id}`, () => new Set(rows.flatMap(r => glop.value(r, p.id) ?? []))); return (p.choices || []).filter(c => all.has(c.id)); };
/* What the records of a tab can be grouped by: everything with a fixed list of choices that any of them has. A board always has its columns, also while no task is in them. */
const groupable = ({ key, tab, collection, rows }) => collection.properties.filter(p => p.kind === 'choice' && (p.id === 'status' && oneBoard(tab) || used(key, rows, p).length));
/* The property you chose to group by, or the one the tab starts with. It is one choice for all views of the tab. A board always has columns: when you chose none, it takes what the tab starts with or else the status, and the other views still have none. */
function grouped(ctx, view) {
  const { key, tab } = ctx, all = groupable(ctx), kept = 'group:' + key, mine = glop.lasting.get(kept, null), find = id => all.find(p => p.id === id), usual = find(tab.group || (oneBoard(tab) ? 'status' : null)), board = view === 'board';
  const by = (mine === 'none' ? null : find(mine) || usual) || (board ? usual || find('status') || all[0] : null) || null, options = [...all.map(p => ({ id: p.id, name: p.name, full: `Group by ${p.name.toLowerCase()}` })), ...board ? [] : [{ id: 'none', name: 'None', full: 'Group by' }]];
  return { by, menu: all.length ? glop.choose({ id: kept, label: 'Group by', options, picked: by?.id || 'none', set: id => glop.lasting.set(kept, id) }) : null };
}
/* What every view of a tab is given: the records left after search and filters, in order, and the toolbar that says so. It is the same bar in the same place whichever view is under it, and a tab with several views has the switch at its end.
   A choice says which `types` it goes with, so choosing a type leaves only the tags and stages that do, and lets go of any other that was chosen. */
glop.narrow = (ctx, shown, nests) => {
  const { key, tab, collection, rows } = ctx, mine = glop.memory(key), log = shown === 'timeline', { joined } = collection, tree = nests ? glop.tree(ctx) : null, all = tree ? tree.all : rows, within = tree ? key + '/tree' : key;
  /* Records of one kind go by its name, and a mix by that of the collection. */
  const own = glop.once('kind:' + key, () => { const all = new Set(rows.map(r => glop.kind(r).name)); return all.size === 1 && [...all][0] || ''; }), a = own ? own.toLowerCase() : one(collection), things = !own && joined ? 'work' : many(a), hint = log ? 'Filter activity' : !own && joined ? 'Find work' : `Find ${/^[aeiou]/.test(a) ? 'an' : 'a'} ${a}`;
  const words = (mine.search || '').toLowerCase().split(/\s+/).filter(Boolean), texts = glop.once('texts:' + key, () => new Map());
  const said = r => { if (!texts.has(r)) texts.set(r, [r.name, r.about, ...collection.properties.map(p => p.kind === 'choice' ? glop.chosen(p, r).map(c => c.name) : p.kind === 'link' ? glop.value(r, p.id)?.name : glop.value(r, p.id))].join(' ').toLowerCase()); return texts.get(r); };
  /* A project can ask for a filter this collection does not have. */
  const filters = (tab.choose || []).map(id => collection.properties.find(p => p.id === id)).filter(Boolean);
  /* What is picked now: your own choice, or what the tab starts with until you make one. */
  const now = () => glop.memory(key).picks || Object.fromEntries(filters.map(p => [p.id, (tab.picked?.[p.id] || []).flatMap(id => p.groups?.find(g => g.id === id)?.choices || [id])])), picks = now(), picked = p => picks[p.id] || [];
  const options = p => p.choices || [], is = (r, p, c) => holds(r, p.id, c.id), some = p => used(within, all, p);
  const any = (r, p, ids) => !ids.length || options(p).some(c => ids.includes(c.id) && is(r, p, c));
  const type = filters.find(p => p.id === 'type'), fits = (p, types) => some(p).filter(c => p === type || !types.length || !c.types || c.types.some(t => types.includes(t)) && all.some(r => is(r, p, c) && any(r, type, types)));
  const pick = (p, change) => { const was = now(), next = { ...was, [p.id]: change(was[p.id] || []) }, types = next.type || []; for (const o of filters) next[o.id] = (next[o.id] || []).filter(id => !options(o).find(c => c.id === id)?.types || fits(o, types).some(c => c.id === id)); glop.remember(key, { picks: next }); };
  /* A filter only asks records that could have what it is about, and a search asks all of them. */
  const tests = [...filters.filter(p => picked(p).length).map(p => ({ asks: r => !r.has || r.has.has(p.id), keeps: r => any(r, p, picked(p)) })), ...words.length ? [{ asks: () => true, keeps: r => words.every(w => said(r).includes(w)) }] : []];
  const { look, found, kept } = glop.last(within, JSON.stringify([picks, words]), () => {
    if (!tree) { const found = rows.filter(r => tests.every(t => !t.asks(r) || t.keeps(r))); return { found, kept: found }; }
    const look = glop.sift(tree, tests); return { look, found: rows.filter(r => look(r).own), kept: tree.tops.filter(r => look(r).stays) };
  });
  const every = log || !all.length ? [] : glop.once('columns:' + within, () => columnsOf(collection, all)), sort = every.length ? sorted(ctx, every) : null, columns = tab.shows ? every.filter(c => c.id === 'name' || tab.shows.includes(c.id)) : every, views = glop.views(tab, key), group = !log && ORDER.includes(shown) ? grouped(ctx, shown) : {};
  const change = to => { glop.lasting.set('view:' + key, to); if (to !== 'list') glop.go({ on: null, step: null, sub: null }); };
  const bar = el('div', { key: 'toolbar', class: 'toolbar' },
    el('label', { class: 'search' }, icon('search'), el('input', { type: 'search', placeholder: hint, 'aria-label': hint, value: mine.search || '', oninput: e => glop.remember(key, { search: e.target.value }) })),
    filters.map(p => {
      const here = some(p), fit = fits(p, picks.type || []), named = p.name.toLowerCase(), kinds = p.all?.match(/^All (.+s)$/)?.[1] || (/[^su]s$/.test(named) ? named : many(named)), tone = c => p.id === 'status' ? c : { ...c, tone: null };
      if (!picked(p).length && !(here.length > 1 || here.length && all.some(r => !is(r, p, here[0])))) return null;
      return glop.picks({ id: `pick:${key}/${p.id}`, label: p.name, every: p.all || `All ${kinds}`, kinds, options: options(p).filter(c => fit.includes(c) || picked(p).includes(c.id)).map(tone), groups: (p.groups || []).filter(g => here.some(c => g.choices.includes(c.id))).map(g => ({ ...g, tones: [...new Set(options(p).filter(c => g.choices.includes(c.id)).map(c => tone(c).tone).filter(Boolean))] })),
        picked: picked(p), set: change => pick(p, change), names: options(p).filter(c => here.includes(c) || p.groups?.some(g => g.choices.includes(c.id))).map(c => c.name), off: !fit.length && !picked(p).length });
    }), group.menu, sort?.controls,
    el('span', { class: 'count', role: 'status' }, `${found.length === rows.length ? '' : `${found.length} of `}${rows.length}${log ? rows.length === 1 ? ' event' : ' events' : !own && joined ? '' : ` ${rows.length === 1 ? a : things}`}`),
    views.length > 1 ? glop.either('View', views, shown, change) : null);
  const none = kept.length ? null : el('p', { class: 'empty' }, !rows.length ? log ? 'No activity yet.' : `No ${things} yet.`
    : log ? 'No matching activity.' : type && picked(type).length === 1 && filters.every(p => p === type || !picked(p).length) && !words.length ? `No ${things} of this type.` : `No matching ${things}.`);
  return { bar, none, sort, columns, tree, look, things, by: group.by, rows: sort ? glop.last('sorted:' + within, JSON.stringify([picks, words, sort.says]), () => sort.rows(kept)) : kept, pictured: rows.some(r => r.cover) };
};
/* The groups in the order of the choices, and what has none of them last. A record with several choices is in the group of each. A choice the tab itself leaves out has no group. */
const split = ({ by, tab, rows }) => {
  const asked = tab.filter?.[by.id] && [tab.filter[by.id]].flat(), all = glop.choices(by, tab.filter?.board).filter(c => !asked || asked.includes(c.id)), none = `No ${by.name.toLowerCase()}`, own = new Map(all.map(c => [c.id, []])), rest = [];
  for (const r of rows) { const mine = [...new Set([glop.value(r, by.id)].flat())].filter(id => own.has(id)); mine.forEach(id => own.get(id).push(r)); if (!mine.length) rest.push(r); }
  return [...all.map(c => ({ ...c, look: glop.look(by, c), rows: own.get(c.id) })), { id: '', name: none, look: el('span', { class: 'fact' }, none), rows: rest }];
};
/* The views of a tab, in one order everywhere, and the one it starts with. A tab that names some has only those and starts with the first, as one with activity does, which is always a timeline. Any other has every view that fits: anything that can be grouped can be a board.
   Assets start in the list, to work through them one by one, and a board as a board. The rest starts in the grid. */
const ORDER = ['list', 'grid', 'table', 'board'];
glop.offered = (tab, key) => {
  const { views, data } = tab, found = data && glop.pick(tab), at = id => ORDER.indexOf(id) + 1 || ORDER.length + 1;
  if (views) return { all: views.toSorted((a, b) => at(a) - at(b)), first: views[0] };
  return { all: ORDER.filter(id => id !== 'board' || found && groupable({ key, tab, ...found }).length), first: oneBoard(tab) ? 'board' : glop.kind(found?.rows[0]).view || 'grid' };
};
const parts = (ctx, draw, across) => ctx.by ? glop.groups(`${ctx.key}:${ctx.by.id}`, split(ctx), draw, across) : ctx.rows.length ? draw(ctx.rows) : null;
/* The rows of a list or a table, each run of them put in what `wrap` makes. */
const rowsOf = (ctx, view, draw, wrap, how = {}) => {
  const lined = new Map((ctx.by ? split(ctx) : [{ id: '', rows: ctx.rows }]).map(g => [g.id, glop.lines(ctx, g.rows)])), all = { count: [...lined.values()].reduce((n, l) => n + l.length, 0), y: 0 };
  return parts(ctx, (_, id = '') => wrap(glop.run(`${ctx.key}/${view}/${id}`, lined.get(id), draw, all, how)), how.across);
};

add.view('grid', ctx => el('div', {}, ctx.none, parts(ctx, rows => el('div', { class: 'cards' }, rows.map(r => glop.card(ctx, r))))), { kind: 'work', name: 'Grid', icon: 'grid' });

/* The groups side by side, as columns. A board shows all of its own columns, and anywhere else a column needs something in it. */
add.view('board', ctx => {
  const { key, tab, collection, by, things } = ctx;
  if (!by) return ctx.none || glop.broken(`${collection.name} has nothing to group by, so it cannot be a board`);
  const own = by.id === 'status' && oneBoard(tab) ? glop.feeds.project.boards.find(b => b.id === tab.filter.board)?.columns || [] : [], columns = split(ctx).filter(c => c.rows.length || own.some(o => o.id === c.id));
  return el('div', {}, columns.length ? null : ctx.none, el('div', { class: 'board', 'data-place': key, style: `--columns:${columns.length}` }, columns.map(c =>
    el('section', { key: `${by.id}:${c.id}`, class: 'column', 'aria-label': c.name }, el('h3', {}, c.look, el('span', { class: 'soft' }, String(c.rows.length))),
      el('div', { class: 'stack', 'data-place': `${key}/${by.id}:${c.id}` }, c.rows.length ? c.rows.map(r => glop.card(ctx, r)) : el('p', { class: 'soft' }, `No ${things}`))))));
}, { kind: 'work', fills: true, name: 'Board', icon: 'board' });

/* A click on a heading sorts by it, and another click turns it around. The headings and the names stay in view. When the collection names the text of its records, that stands in full beside the name. Nobody looks for an order in it, so nothing sorts by it. */
add.view('table', ctx => {
  const { key, sort, collection } = ctx, lead = ctx.columns.findLastIndex(c => ['name', 'status'].includes(c.id)) + 1, columns = lead && collection.about ? ctx.columns.toSpliced(lead, 0, { id: 'about', name: collection.about, text: true, show: r => glop.plain(r.about) }) : ctx.columns;
  const head = c => { if (c.text) return el('th', { scope: 'col' }, c.name); const on = sort.by === c; return el('th', { scope: 'col', 'aria-sort': on ? sort.down ? 'descending' : 'ascending' : null }, el('button', { type: 'button', title: on ? null : `Sort by ${c.name}`, onclick: () => on ? sort.set(c.id, !sort.down) : sort.set(c.id) }, c.name, on ? icon(sort.down ? 'down' : 'up') : null)); };
  const across = columns.length, body = rowsOf(ctx, 'table', l => glop.tableRow(ctx, l, columns), rows => ctx.by ? rows : el('tbody', {}, rows), { across });
  return el('div', {}, ctx.none || el('div', { class: 'table', 'data-place': key + '/rows' }, el('table', {}, el('thead', {}, el('tr', {}, columns.map(head))), body)));
}, { kind: 'work', nests: true, fills: true, name: 'Table', icon: 'table' });

/* Everything that happened, newest first. */
add.view('timeline', ({ key, collection, rows, none }) => {
  const shown = glop.memory(key).more || 60;
  return el('div', { class: 'happened' }, none, glop.timeline(rows.slice(0, shown), collection),
    rows.length > shown ? el('button', { type: 'button', onclick: () => glop.remember(key, { more: shown + 100 }) }, 'Show older') : null);
}, { kind: 'read', name: 'Timeline', icon: 'clock' });

/* The records down the left side and the open one beside them. The edge between them can be dragged. In a narrow window there is room for one of the two, so an open record takes the place of the list and has a way back. */
const SLIM = 820, room = new Map(), slim = key => (room.get(key) ?? innerWidth) <= SLIM;
/* Tells how wide the box of a list is, which need not be the window. */
const measured = key => glop.still('room', { class: 'room-of' }, {}, node => { const o = new ResizeObserver(([e]) => { const was = slim(key); room.set(key, e.contentRect.width); if (was !== slim(key)) glop.draw(); }); o.observe(node); return { update() {}, end: () => o.disconnect() }; });
/* A link can lead to a record far down the list, so another open one brings its row into view. Otherwise the list stays where you put it. */
const followed = new Map(), follow = () => {
  const rows = [...document.querySelectorAll('.side li:has([aria-current])')], seen = r => { const a = r.getBoundingClientRect(), b = r.closest('.along').getBoundingClientRect(); return a.top >= b.top && a.bottom <= b.bottom; }, row = rows.some(seen) ? null : rows[0], list = row?.closest('.along'), a = row?.getBoundingClientRect(), b = list?.getBoundingClientRect(), off = row && (a.top + a.bottom) / 2;
  if (row && (off < b.top || off > b.bottom)) list.scrollTop += off - (b.top + b.bottom) / 2;
};
add.view('list', ctx => {
  const { collection, sort } = ctx, narrow = slim(ctx.key), place = glop.place(), all = glop.collection(ctx.data).records;
  const record = all.find(r => r.id === place.on) || (narrow ? null : (ctx.by ? split(ctx).find(g => g.rows.length)?.rows : ctx.rows)?.[0]), found = record && glop.origin(ctx, record), moved = record && !narrow && followed.get(ctx.key) !== record.id;
  if (moved) { followed.set(ctx.key, record.id); queueMicrotask(follow); }
  if (record && ctx.key === glop.here) glop.main(found.link);
  const back = narrow ? glop.back(collection.name, glop.address({ page: place.page, tab: place.tab })) : null;
  return el('div', { class: 'list' + (narrow ? ' narrow' : ''), style: glop.edge.kept(['list']) }, measured(ctx.key),
    narrow && record ? null : el('nav', { key: 'side', class: 'side', 'aria-label': collection.name }, el('div', { class: 'along', 'data-place': ctx.key + '/along' }, ctx.none,
      rowsOf(ctx, 'list', l => glop.listRow(ctx, l, l.r === record, sort.value(l.r)), rows => el('ul', {}, rows), { find: moved ? l => l.r === record : null })), narrow ? null : glop.edge('list', 'Resize list')),
    record ? glop.detail(found, { ...glop.inside(null, { on: record.id }), beside: id => collection.joined ? `${found.name}/${id}` : id }, { back }) : null);
}, { kind: 'work', nests: true, fills: true, name: 'List', icon: 'list' });

/* ---------- one record ---------- */

/* The title and every row of tabs under it stay put, and the rest scrolls under them. `at` is what is chosen inside, see glop.inside. The popup has the title in its own header. `list` is given in a list: there the title is up here, after the way back when there is one. */
glop.title = ({ record: r }, at) => {
  const now = r.detail?.steps && openAt(r.detail, at), on = now?.details;
  return el('h2', {}, now?.stage ? glop.naming(r.name, { opens: 'details', icon: 'details', what: 'details', on, run: () => { location.hash = at.to({ sub: on ? null : 'details' }); }, marks: glop.marks(r) }) : [r.name, glop.marks(r)]);
};
glop.detail = (found, at, list) => {
  const { record, link } = found, d = record.detail?.steps && record.detail;
  let open = {};
  const body = glop.safe('Could not display this record', () => { if (!d) return plain(found, at); open = asset(found, at); return open.body; });
  return el('section', { key: link, class: 'record' },
    list || open.rows ? el('header', { class: 'head' }, list ? el('div', { class: 'title' }, list.back, glop.title(found, at)) : null, open.rows) : null,
    open.page === 'fills' ? body : el('div', { class: 'under', 'data-place': (at.over ? 'over:' : '') + link + (open.at || '') }, el('article', { class: 'detail' + (d && open.page !== 'ticket' ? ' asset' : '') }, body)));
};

/* A tool or a validation is a document: its words, then what its files say and show, as part of the text. Those a Markdown file already shows do not come again. */
const same = f => f.path || f.link;
/* Everything a record says besides its status and dates, which have places of their own here. The stages of an asset already say how far it is. */
const facts = (collection, record) => collection.properties.map(p => p.id).filter(id => ![...glop.dates, 'status', ...record.detail?.steps ? ['stage', 'progress', 'comments'] : []].includes(id));
function plain({ collection, record, link, name }, at) {
  const files = record.files || [], explains = glop.kind(record).document, documents = explains ? files.filter(f => f.markdown) : [], drawn = documents.flatMap(d => Object.values(d.shows || {})).map(same), others = files.filter(f => !documents.includes(f) && !drawn.includes(same(f)));
  const journal = record.detail?.comments && !record.detail.steps ? glop.journal(link, collection, record) : null, events = journal?.events || record.activity;
  const linked = (record.mentions || []).map(l => [l, glop.find(l)]), ctx = { data: name, collection, record };
  return [glop.problems(record.problems),
    record.about ? glop.text(record.about) : null,
    documents.map((d, i) => glop.words(d, `${link}:${i}`)), !others.length ? null : explains ? el('div', { class: 'page' }, el('div', { class: 'text' }, others.map((f, i) => glop.inline(f, `${link}:own${i}`)))) : glop.shelf(others, link), attached(record), unplaced(link, record),
    linked.length ? el('section', {}, el('h3', {}, 'Assets'), el('div', { class: 'cards small' }, linked.map(([l, f]) => f ? glop.card({ data: f.name, collection: f.collection, tab: { shows: ['status'], card: { about: false } } }, f.record) : glop.lost(l)))) : null,
    glop.slot('detail', ctx),
    glop.foot(glop.properties(collection, record, facts(collection, record)), dates(record, name, at)),
    record.activity ? el('section', { class: 'activity' }, el('header', {}, el('h3', {}, 'Activity'), record.status ? el('div', { class: 'stands' }, glop.status(record.status.name, record.status.tone)) : null), journal?.top, events.length ? glop.timeline(events) : el('p', { class: 'soft' }, 'No activity yet.')) : null];
}

const dates = (r, name, at) => r.at ? el('p', { class: 'dates' }, r.created ? el('span', {}, 'Created ', glop.time(r.created, 'full')) : null, el('span', {}, 'Updated ', glop.time(r.at, 'full')), origin(r, name, at)) : null;
/* The original opens where this one is: in the list, or in the popup. */
function origin(r, name, at) {
  const fork = r.detail?.fork;
  return fork ? el('span', {}, 'Forked from ', fork.origin.known ? el('a', { href: at.over ? glop.linkTo(`${name}/${fork.origin.id}`) : at.to({ on: at.beside(fork.origin.id) }) }, fork.origin.name) : fork.origin.name, ` at ${fork.stageName}`) : null;
}
/* What was handed in beside the main files, at every stage. */
const attached = record => {
  const d = record.detail, all = (d?.steps || []).flatMap(s => s.attachments);
  return all.length ? el('section', {}, el('h3', {}, 'Attachments'), glop.shelf(all, 'attached:' + record.id)) : null;
};

/* Comments no file is left for: their step is gone, or it lists nothing any more. */
const unplaced = (link, record) => {
  const d = record.detail, notes = d && glop.loose(glop.remarks(link, record, c => { const s = named(d.steps, c.step); return !s || !files(s).length && !s.attachments.some(f => f.listed === c.file.path); }), 'unplaced:' + link);
  return notes ? el('section', {}, el('h3', {}, 'Comments'), notes) : null;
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
/* The stage an asset is open at, and whether its Details are. With no stage to open there is nothing else. */
const openAt = (d, { get }) => { const stage = d.stages.find(g => g.id === get('step') && g.started) || usualStage(d); return { stage, details: !stage || get('sub') === 'details' }; };
/* Parts in the order of the asset, each followed by those inside it. */
const inOrder = parts => { const out = [], put = p => { out.push(p); parts.filter(c => c.parent === p.id && c !== p).forEach(put); }; parts.filter(p => !named(parts, p.parent)).forEach(put); return out; };
/* The original and everything forked from it, however far back. */
function family(collection, record) {
  const up = r => { const p = r.detail?.fork && collection.records.find(x => x.id === r.detail.fork.origin.id); return p && p !== r ? up(p) : r; }, top = up(record);
  return collection.records.filter(r => r.detail && up(r) === top);
}

/* The stages of its type, then the subtabs of the open one: Main, Validations and Parts. Everything about the asset as a whole is behind Details, which its name opens. */
function asset(found, at) {
  const { name, collection, record, link } = found, { over, get, to, beside } = at, d = record.detail, { stage, details } = openAt(d, at);
  const whole = d.steps.find(s => s.part == null && s.stage === stage?.id);
  const parts = inOrder(d.parts).map(p => d.steps.find(s => s.part === p.id && s.stage === stage?.id)).filter(Boolean);
  const pages = stage ? ['Main', whole.note || [whole, ...parts].some(s => s.validations.length) ? 'Validations' : null, parts.length ? 'Parts' : null].filter(Boolean) : [];
  const page = details ? 'Details' : pages.find(p => p.toLowerCase() === get('sub')) || 'Main', own = s => ({ data: name, collection, record, step: s });
  const work = step => shownAt(found, step, (over ? 'over:' : '') + link), main = !details && page === 'Main' ? work(whole) : null;
  const rows = [
    glop.tabs(`${over ? 'over:' : ''}${link}/stages`, 'Stages', glop.stages(collection, record).map(g => ({ name: g.name, tone: g.tone, href: g.started ? to({ step: g.id, sub: null }) : null, on: !details && g.id === stage?.id && 'step', title: g.says }))),
    details ? null : glop.tabs(`${over ? 'over:' : ''}${link}/pages`, 'Subtabs', pages.map(p => ({ name: p, href: to({ sub: p === 'Main' ? null : p.toLowerCase() }), on: p === page && 'page' })), main?.tools)];
  const body = details ? plain(found, { over, to, beside }) : main ? main.body : page === 'Parts' ? glop.shelf(parts.map(s => work(s).tile), `parts:${link}`, stands(collection)) : validated(d, link, [whole, ...parts].map(step => ({ step, ctx: own(step), file: work(step).file })));
  return { rows, body, page: details ? 'ticket' : main?.fills ? 'fills' : 'reads', at: `/${stage?.id}/${page}` };
}

const stands = collection => collection.properties.find(p => p.id === 'status').choices;
/* Every part and file an asset holds now, by its link, and the link of a file by what it is. So whatever shows one of them opens the same popup. */
const held = () => glop.once('held', () => {
  const all = new Map(), alike = new Map();
  for (const [id, feed] of Object.entries(glop.feeds)) for (const [k, collection] of Object.entries(feed.collections)) for (const record of collection.records) {
    const name = `${id}.${k}`, link = `${name}/${record.id}`, found = { name, collection, record, link };
    for (const step of record.detail?.steps || []) {
      if (step.part) all.set(partLink(link, step), { found, step });
      for (const m of [...files(step), ...step.attachments]) { all.set(fileAt(link, step, m), { found, step, id: fileId(m) }); if (m.path) alike.set(m.path + m.sha256, fileAt(link, step, m)); }
    }
  }
  return { all, alike };
});
const safe = s => String(s).replace(/[%?]/g, encodeURIComponent), partLink = (link, step) => `part/${link}/${step.id}`, fileAt = (link, step, m) => `file/${link}/${step.id}/${safe(fileId(m))}`;
/* The link of any file. One no asset holds now goes by what is in it and where it is listed, never by the words something shows it with. */
const known = new Map(), plainLink = m => `file/${safe(m.sha256?.slice(0, 12) || m.link || m.listed)}/${safe(m.listed || m.name)}`;
glop.fileLink = m => {
  const own = m.path && held().alike.get(m.path + m.sha256);
  if (own) return own;
  const link = plainLink(m); known.set(link, m); return link;
};
/* The file as the feeds list it, with everything known about it. Only once they no longer do, it stays as it was when you opened it. */
const kept = link => glop.once('kept', () => {
  const all = {}, walk = v => { if (!v || typeof v !== 'object') return; if (v.kind && v.name && (v.sha256 || v.link)) { const at = plainLink(v); if (!all[at]?.info) all[at] = v; } for (const k in v) if (k !== 'shows') walk(v[k]); };
  walk(Object.values(glop.feeds).map(f => f.collections)); return all;
})[link] || known.get(link);
/* What you can do with a file follows from the file, wherever it was opened. */
glop.draws('file', (_, id) => {
  const own = held().all.get(id), m = own ? null : kept(id);
  return own ? shownAt(own.found, own.step, 'over:' + own.found.link).popup(own.id) : m && { name: m.name, look: 'zoom', show: () => opened(glop.viewer(m, {}, 'over:' + id)) };
});
/* A file in the popup is the same as on Main, with its buttons in what is above it. */
const opened = (p, beside, foot) => ({ title: p.title, tools: p.above, beside, body: [glop.filled(p, true), foot] });
glop.draws('part', (_, id) => { const own = held().all.get(id); return own && shownAt(own.found, own.step, 'over:' + own.found.link).popup(); });

/* What a step has to show. In a stage that holds one it is that file, and in one that holds several it is a shelf of them. The buttons of a file go to whatever is above it: the subtabs, or the header of its popup. `place` is where it is shown, which its side bar belongs to. */
function shownAt({ name, collection, record, link }, step, place) {
  const d = record.detail, all = files(step), first = all.find(there) || all[0], key = `${link}:${step.id}`, part = step.part && named(d.parts, step.part), several = named(d.stages, step.stage).holds === 'several', holds = [...all, ...step.attachments];
  const others = family(collection, record).filter(r => r !== record).map(r => [r, named(r.detail.steps, step.id)]).filter(([, s]) => s);
  /* A comment about a file the step no longer lists stays with the first one, so it is never lost. */
  const notes = m => glop.remarks(link, record, c => c.step === step.id && (c.file.path === m.listed || m === first && !holds.some(f => f.listed === c.file.path)), step);
  const viewer = (m, how = {}) => {
    const view = `${key}:${fileId(m)}`, beside = step.attachments.includes(m), alike = others.map(([r, s]) => [r, beside ? s.attachments : files(s)]).map(([r, own]) => [r, own.find(f => f.listed === m.listed && f.kind === m.kind) || !beside && own.find(f => f.kind === m.kind)]).filter(([, f]) => f && there(f)), against = alike.find(([r]) => r.id === glop.memory(view).against);
    const tools = [how.tools, alike.length ? glop.choose({ id: `against:${place}:${view}`, label: 'Compare with', options: alike.map(([r]) => ({ id: r.id, name: r.name })), picked: against?.[0].id, set: id => glop.remember(view, { against: id }), end: against && { name: 'Stop comparing', run: () => glop.remember(view, { against: null }) } }) : null];
    return against ? glop.pair(m, against[1], [record.name, against[0].name], 'compare:' + view, { title: how.title, tools, place }) : glop.viewer(m, { ...how, tools, place, notes: notes(m) }, view);
  };
  /* What an extension adds to a step goes under its files. */
  const extra = glop.slot('step', { data: name, collection, record, step }).filter(n => n.childNodes.length), beneath = extra.length ? el('div', { class: 'beneath' }, extra) : null;
  const none = () => el('p', { class: 'empty' }, step.waiting.length ? waits(d, step) : !part && d.steps.some(s => s.part && s.stage === step.stage && files(s).length) ? 'No file handed in for the whole asset yet. Individual parts are under Parts.' : 'Nothing handed in yet.');
  const file = path => all.find(f => f.listed === path)?.name;
  /* The maker's own file and the one handed in are the same thing at two moments, so you see one and can switch. */
  const two = !several && step.live.length && step.files.length, which = two && glop.memory(key).which, one = several ? null : which ? all.find(m => !m.live === (which === 'Handed in')) : first;
  const choice = (m, turn) => two && all.includes(m) ? glop.either('File', ['Working', 'Handed in'], m.live ? 'Working' : 'Handed in', to => turn(all.find(f => !f.live === (to === 'Handed in')), to)) : null;
  const talked = m => notes(m).rows.filter(c => !c.resolved).length, stood = stands(collection);
  const shelf = () => [glop.shelf(all.map(m => ({ ...m, id: fileId(m), comments: talked(m), to: fileAt(link, step, m) })), key, stood), beneath];
  const beside = part && (now => glop.status(now.name, now.tone))(named(stood, step.status)), title = part?.name;
  const p = one && !part ? viewer(one, { tools: choice(one, (_, to) => glop.remember(key, { which: to })) }) : null;
  return {
    file, fills: !!one, tools: p?.above, body: one ? !part && [glop.filled(p), beneath] : all.length ? shelf() : [none(), beneath],
    tile: part && { ...(first || { kind: 'nothing' }), live: false, id: step.id, name: part.name, status: step.status, comments: all.reduce((n, m) => n + talked(m), 0), to: several ? partLink(link, step) : first ? fileAt(link, step, first) : null },
    /* One of its files, or a part with all of them. A part that holds one file goes by its own name. */
    popup: id => {
      const m = holds.find(f => fileId(f) === id), whole = part && !several && all.includes(m);
      return { name: whole || !m ? part.name : m.name, look: 'zoom', show: () => !m ? opened({ key, kind: 'several', title: el('h2', {}, title), body: () => [noted(step), all.length ? shelf() : none()] }, beside)
        : opened(viewer(m, { title: whole ? title : null, tools: choice(m, f => glop.turn(fileAt(link, step, f))) }), whole && beside, whole && (step.note || beneath) && el('div', { class: 'under-file' }, noted(step), beneath)) };
    },
  };
}
const waits = (d, step) => `Waiting for ${and(step.waiting.map(id => { const s = named(d.steps, id); return s ? stepName(d, s, step) : id; }))} to be done.`;

/* ---------- what was found ---------- */

/* The groups, what needs you first. What passed starts closed. */
const OUTCOME = { fail: ['Fail', 'red'], open: ['Open', 'amber'], null: ['Not run yet', 'plain'], pass: ['Pass', 'green'] };
/* An approval that no longer covers everything it has to. `reopened` holds the validations it does not. */
const reopened = step => {
  const all = step.reopened.map(id => named(step.validations, id)).filter(Boolean), unrun = all.filter(v => !v.outcome), some = unrun.length ? unrun : all, are = some.length > 1;
  return `Back in review: ${and(some.map(v => v.name))} ${are ? 'are' : 'is'} now required${unrun.length ? ` and ${are ? 'have no results' : 'has no result'} yet` : `, and the reviewer has not seen ${are ? 'their results' : 'its result'} yet`}.`;
};
/* What a reviewer has to know about a step, before anything that was found. */
const noted = step => step?.note ? el('div', { class: 'ahead' }, glop.text(step.note)) : null;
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
  return [noted(all.find(({ step: s }) => !s.part)?.step), said.length ? el('div', { class: 'ahead' }, said.map(([tone, text]) => tone === 'plain' ? el('p', { class: 'soft' }, text) : glop.notice(tone, text))) : null,
    ...glop.groups(`${link}/${stage}`, Object.entries(OUTCOME).map(([id, [name, tone]]) => ({ id, name, tone, open: id !== 'pass', rows: rows.filter(([o]) => String(o) === id) })), own => own.map(([, row]) => row))];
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
    el('h4', {}, can ? glop.fold(key, open, more, name) : name, of ? el('span', { class: 'soft', title: every }, of) : null),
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
    tools: files.length > 1 ? glop.choose({ id: 'files:' + key, label: 'Files', options: files.map(x => ({ id: x.listed, name: x.name })), picked: f.listed, set: file => glop.remember(key, { file }) }) : null }));
};

});
