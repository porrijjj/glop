/* Views: give one some records and it draws them. None of them knows where records come from. */
glop.extend((add, glop) => {
'use strict';
const { el, icon } = glop;

/* ---------- one collection, in any view: they share the toolbar, the groups and how a record opens ---------- */

const holds = (r, id, v) => [glop.value(r, id)].flat().includes(v);
const one = c => glop.one(c.name), many = glop.many;

/* What records have to show and sort by, one column each: `of` is what orders them, `show` draws it, `says` names both ways, from the top first, `brief` is what a list says of it beside a name, and `up` is for one that starts from the bottom. Something without a value always comes last. */
const LETTER = new Intl.Collator(undefined, { numeric: true }), RECENT = ['Newest first', 'Oldest first'], LETTERS = ['Z to A', 'A to Z'], LEADS = ['progress', 'at', 'created', 'name'];
function columnOf(p) {
  const value = r => glop.value(r, p.id), day = at => glop.time(at + 'T00:00', 'date'), drawn = r => { const v = glop.property(p, r); return Array.isArray(v) ? el('div', { class: 'pills' }, v) : v; };
  const kinds = {
    choice: { says: ['Descending', 'Ascending'], up: true, show: drawn, has: r => glop.chosen(p, r).some(c => !glop.itself(c, r)), of: r => { const at = (p.choices || []).findIndex(c => c.id === [value(r)].flat()[0]); return at < 0 ? null : at; } },
    share: { says: ['Highest first', 'Lowest first'], brief: drawn, show: drawn },
    number: { says: ['Highest first', 'Lowest first'], brief: r => value(r).toLocaleString(), of: r => value(r) || null, show: r => value(r) ? value(r).toLocaleString() : null },
    link: { says: ['Highest first', 'Lowest first'], show: drawn, of: r => value(r)?.name },
    date: { says: RECENT, brief: r => day(value(r)), show: r => value(r) ? day(value(r)) : null },
    'date-time': { says: RECENT, brief: r => glop.time(value(r)), show: r => value(r) ? glop.time(value(r)) : null },
  };
  return { id: p.id, name: p.name, of: value, ...kinds[p.kind] || { says: LETTERS, up: true, show: value } };
}
/* The name, where it stands, then whatever the data has. */
const columnsOf = (collection, rows) => [{ id: 'name', name: 'Name', says: LETTERS, up: true, of: r => r.name }, ...glop.tells(collection).toSorted((a, b) => (b.id === 'status') - (a.id === 'status')).map(columnOf)].filter(c => rows.some(r => c.of(r) != null));
/* The order you chose, or the one the tab asks for. Those without a value keep the order they come in. Arrange and the table's headings change the same one. */
function sorted(ctx, columns) {
  const kept = 'sort:' + ctx.keeps, asked = ctx.tab.sort || (columns.some(c => c.id === 'at') ? '-at' : 'name'), usual = { by: asked.replace(/^-/, ''), down: asked[0] === '-' }, mine = glop.lasting.get(kept, null) || usual;
  const has = columns.find(c => c.id === mine.by), by = has || columns[0], down = has ? mine.down ?? !by.up : !by.up, set = (id, down) => glop.lasting.set(kept, { by: id, down: down ?? !columns.find(c => c.id === id).up });
  const order = (a, b) => typeof a === 'string' ? LETTER.compare(a, b) : a - b, lead = c => (LEADS.indexOf(c.id) + 1) || LEADS.length + 1;
  return {
    by, down, set, value: r => by.brief && by.of(r) != null ? by.brief(r) : null, all: columns.toSorted((a, b) => lead(a) - lead(b)), way: by.says[down ? 0 : 1],
    says: by.id + down, changed: mine.by !== usual.by || mine.down !== usual.down, reset: () => glop.lasting.set(kept, null),
    rows: rows => rows.map(r => [by.of(r) ?? null, r]).sort(([a, x], [b, y]) => a === null || b === null ? (a === null) - (b === null) : order(a, b) * (down ? -1 : 1) || order(x.name, y.name)).map(([, r]) => r),
  };
}
/* The choices that some of these records have, of one property. */
const used = (key, rows, p) => { const all = glop.once(`used:${key}/${p.id}`, () => new Set(rows.flatMap(r => glop.value(r, p.id) ?? []))); return (p.choices || []).filter(c => all.has(c.id)); };
/* What the records of a tab can be filtered and grouped by, which is the same: every property with a fixed list of choices, unless they all say the same. One that is `on` stays, so it can be taken off. */
const offers = ({ key, collection, rows }, on) => collection.properties.filter(p => p.kind === 'choice' && (on.includes(p.id) || glop.once(`differ:${key}/${p.id}`, () => { const says = r => [glop.value(r, p.id) ?? []].flat().toSorted().join('\n'), first = rows.length && says(rows[0]); return rows.some(r => says(r) !== first); })));
/* What splits the records of a tab, from the top: the property you chose to group by, or the one the tab starts with, and then those the tab nests by. It is one choice for all views of the tab. The grid and the board show only the first. A board always has columns: when nothing splits the tab, it takes the status, or the status category when the tab is about several types with statuses of their own, and the other views still have none. What the tab is about decides that, never the records it has right now. */
function grouped(ctx, view) {
  const { tab, collection } = ctx, kept = 'group:' + ctx.keeps, find = id => collection.properties.find(p => p.id === id && p.kind === 'choice'), usual = find(tab.group), board = view === 'board';
  const mine = glop.lasting.get(kept, null), own = mine === 'none' ? null : find(mine) || usual || null, levels = [...new Set([own, ...(tab.nest || []).map(find)])].filter(Boolean);
  if (board && !levels.length) levels.push(...[usual || collection.joined && glop.meant(find('type'), tab.filter?.type).length !== 1 && find('status-category') || find('status') || offers(ctx, [])[0] || collection.properties.find(p => p.kind === 'choice')].filter(Boolean));
  const by = own || (board ? levels[0] : null);
  return { by, levels, all: offers(ctx, [by?.id]), none: !board, set: id => glop.lasting.set(kept, id), changed: own !== (usual || null), reset: () => glop.lasting.set(kept, null) };
}
/* What every view of a tab is given: the records left after search and filters, in order, and the toolbar that says so. It is the same bar in the same place whichever view is under it: search, Filter and the filters that are on, then at the right end the count, Arrange and the view switch. Filter and Arrange each have a reset of their own. It is one row at any width.
   A choice says which `types` of asset it goes with, so choosing an asset type leaves only the tags and stages that do, and lets go of any other that was chosen. */
glop.narrow = (ctx, shown, nests) => {
  const { key, tab, collection, rows } = ctx, mine = glop.memory(key), log = shown === 'timeline', { joined, shows } = collection, group = !log && ORDER.includes(shown) ? grouped(ctx, shown) : { levels: [] };
  /* Records of one type go by its name, and a mix by that of the collection. */
  const own = glop.once('type:' + key, () => { const all = new Set(rows.map(r => glop.typeOf(r).name)); return all.size === 1 && [...all][0] || ''; }), a = own ? glop.lower(own) : one(collection), things = !own && joined ? 'work' : many(a), hint = log ? 'Filter activity' : !own && joined ? 'Find work' : `Find ${/^(?!us)[aeiou]/i.test(a) ? 'an' : 'a'} ${a}`;
  const words = (mine.search || '').toLowerCase().split(/\s+/).filter(Boolean), texts = glop.once('texts:' + key, () => new Map());
  const said = r => { if (!texts.has(r)) texts.set(r, [r.name, r.about, ...glop.tells(collection).filter(p => !p.kind.startsWith('date')).map(p => p.kind === 'choice' ? glop.chosen(p, r).map(c => c.name) : p.kind === 'link' ? glop.value(r, p.id)?.name : glop.value(r, p.id))].join(' ').toLowerCase()); return texts.get(r); };
  /* What is picked now: your own choice, or what the tab starts with until you make one. A value that is no choice any more picks nothing. Having none of a property is a choice too, once some of the records don't have it. */
  const lacks = (r, p) => ![glop.value(r, p.id) ?? []].flat().length, every = glop.tells(collection).filter(p => p.kind === 'choice'), real = all => Object.fromEntries(every.filter(p => all[p.id]).map(p => [p.id, all[p.id].filter(id => id ? p.choices.some(c => c.id === id) : rows.some(r => lacks(r, p)))]));
  const some = p => glop.once(`options:${key}/${p.id}`, () => [...used(key, rows, p).filter(c => !tab.filter?.[p.id] || glop.meant(p, tab.filter[p.id]).includes(c.id)), ...rows.some(r => lacks(r, p)) ? [{ id: '', name: `No ${glop.lower(p.name)}` }] : []]);
  const kinds = collection.properties.find(p => p.id === 'status-category'), sorts = glop.meant(kinds, tab.picked?.['status-category']), of = all => all.filter(c => sorts.includes(c.category)).map(c => c.id), stands = every.find(p => p.id === 'status');
  /* A layout can name a status category, which picks the statuses some record here has, or all of them when none has any. */
  const start = sorts.length ? { status: of(some(stands)).length ? of(some(stands)) : of(stands.choices), ...tab.picked } : tab.picked;
  const usual = real(Object.fromEntries(every.filter(p => start?.[p.id]).map(p => [p.id, glop.meant(p, start[p.id])]))), now = () => { const { picks } = glop.memory(key); return picks ? real(picks) : usual; }, picks = now(), picked = p => picks[p.id] || [];
  const filters = offers(ctx, every.filter(p => picked(p).length).map(p => p.id)).filter(p => p !== kinds);
  const is = (r, p, id) => id ? holds(r, p.id, id) : lacks(r, p), any = (r, p, ids) => !ids.length || ids.some(id => is(r, p, id));
  const type = every.find(p => p.id === 'asset-type'), fits = (p, types) => some(p).filter(c => p === type || !types.length || !c.types || c.types.some(t => types.includes(t)) && rows.some(r => is(r, p, c.id) && any(r, type, types)));
  const pick = (p, change) => { const was = now(), next = { ...was, [p.id]: change(was[p.id] || []) }, types = next['asset-type'] || []; for (const o of every) next[o.id] = (next[o.id] || []).filter(id => !o.choices.find(c => c.id === id)?.types || fits(o, types).some(c => c.id === id)); glop.remember(key, { picks: next }); };
  /* A record stays when it matches every filter and the search itself, whatever it stands under or holds. */
  const tests = [...filters.filter(p => picked(p).length).map(p => r => any(r, p, picked(p))), ...words.length ? [r => words.every(w => said(r).includes(w))] : []], says = JSON.stringify([picks, words]);
  const found = glop.last('found:' + key, says, () => rows.filter(r => tests.every(t => t(r))));
  const all = log || !rows.length ? [] : glop.once('columns:' + key, () => columnsOf(collection, rows)), sort = all.length ? sorted(ctx, all) : null, views = glop.views(tab, key);
  /* A column is there while a record in view has something to say in it. */
  const columns = glop.last('wide:' + key, says, () => all.filter(c => c.id === 'name' || (!shows || shows.includes(c.id)) && found.some(c.has || (r => c.of(r) != null))));
  /* A section of Details changes only itself, so what is open stays open. */
  const change = to => { glop.lasting.set('view:' + ctx.keeps, to); if (to !== 'list' && key === glop.here) glop.go({ on: null, step: null, sub: null }); };
  /* Everything you can filter by here, with its choices, and what is chosen of it. Each status category is a heading over its statuses, and one with a single status isn't there, since that says as much. The same rows open from Filter and from the filter once it is on. */
  const headed = (p, all) => p.id !== 'status' || !kinds ? all : kinds.choices.flatMap(under => { const own = all.filter(c => c.category === under.id); return own.length > 1 ? own.map(c => ({ ...c, under })) : own; });
  const asked = filters.map(p => {
    const fit = fits(p, picks['asset-type'] || []), named = glop.lower(p.name), tone = c => p.id === 'status' ? c : { ...c, tone: null };
    if (!picked(p).length && !fit.length) return null;
    const how = { every: p.all || `All ${/[^su]s$/.test(named) ? named : many(named)}`, options: headed(p, [...p.choices, some(p).find(c => !c.id)].filter(c => c && (fit.some(o => o.id === c.id) || picked(p).includes(c.id)))).map(tone), picked: picked(p), set: change => pick(p, change) };
    return { p, id: p.id, name: p.name, named, says: glop.ticked(how), rows: () => glop.ticks(how), clear: () => { pick(p, () => []); document.querySelector(`[popovertarget="${CSS.escape('filter:' + key)}"]`)?.focus(); } };
  }).filter(Boolean), on = asked.filter(f => f.says);
  const differs = every.some(p => { const a = picked(p), b = usual[p.id] || []; return a.length !== b.length || a.some(id => !b.includes(id)); });
  const refilter = differs ? () => glop.remember(key, { picks: null }) : null, rearrange = group.changed || sort?.changed ? () => { group.reset?.(); sort?.reset(); } : null;
  const signs = glop.signs(asked.map(f => f.p)), signed = (all, of) => { const signs = glop.signs(all.map(of)); return all.map((o, i) => ({ id: o.id, name: o.name, sign: signs[i] })); };
  const arrange = [group.all?.length ? glop.within(`group:${key}`, 'Group by', group.by?.name || 'None', glop.radios({ options: signed(group.all, p => p), picked: group.by?.id || 'none', set: group.set, none: group.none ? { id: 'none', name: 'None' } : null })) : null,
    sort?.all.length > 1 ? glop.within(`sort:${key}`, 'Sort by', sort.by.name, glop.radios({ options: signed(sort.all, c => collection.properties.find(p => p.id === c.id) || c), picked: sort.by.id, set: id => sort.set(id) })) : null,
    sort?.all.length > 1 ? el('button', { key: 'order', type: 'button', role: 'menuitem', tabindex: -1, onclick: () => sort.set(sort.by.id, !sort.down) }, el('span', {}, 'Order'), el('span', { class: 'chosen' }, sort.way), icon(sort.down ? 'descending' : 'ascending')) : null].filter(Boolean);
  const total = log ? rows.length === 1 ? ' event' : ' events' : !own && joined ? '' : ` ${rows.length === 1 ? a : things}`;
  const bar = glop.oneRow('toolbar:' + key, { class: 'toolbar' }, fold => {
    const few = fold > 1 && on.length, word = w => el('span', { class: 'word' }, w);
    return [el('label', { class: 'search' }, icon('search'), el('input', { type: 'search', placeholder: hint, 'aria-label': hint, value: mine.search || '', oninput: e => glop.remember(key, { search: e.target.value }) })),
      asked.length ? glop.resets(glop.menu(`filter:${key}`, few ? `Filter, ${on.length} active` : 'Filter', { class: 'filter', title: few ? `Filter (${on.length} active)` : 'Filter' }, [icon('filter'), word('Filter'), on.length ? el('span', { class: 'many' }, String(on.length)) : null],
        asked.map((f, i) => glop.within(`filter:${key}/${f.id}`, f.name, f.says, f.rows(), signs[i]))), 'filters', refilter) : null,
      on.map(f => el('span', { key: 'on:' + f.id, class: 'chip' }, glop.menu(`chip:${key}/${f.id}`, f.name, { 'aria-label': null, title: `Change ${f.named} filter` }, [glop.iconOf(f.p), el('span', { class: 'soft' }, f.name), ' ', el('strong', {}, f.says)], f.rows()),
        el('button', { type: 'button', title: `Remove ${f.named} filter`, 'aria-label': `Remove ${f.named} filter`, onclick: f.clear }, icon('close')))),
      el('span', { class: 'count push', role: 'status' }, String(found.length), el('span', {}, `${found.length === rows.length ? '' : ` of ${rows.length}`}${total}`)),
      arrange.length ? glop.resets(glop.menu(`arrange:${key}`, 'Arrange', { title: 'Arrange: group and sort' }, [icon('arrange'), word('Arrange')], arrange), 'grouping and sort', rearrange) : null,
      views.length > 1 ? glop.either('View', views, shown, change) : null];
  });
  /* A tab with a filter can be empty while there are others, so it says which: by its own name when that says what its records are, such as Open work. */
  const named = glop.lower(tab.name || ''), none = found.length ? null : el('p', { class: 'empty' }, !rows.length ? log ? 'No activity yet.' : !tab.filter ? `No ${things} yet.` : `No ${named.endsWith(things) ? named : things + ' here'}.`
    : log ? 'No matching activity.' : type && picked(type).length === 1 && filters.every(p => p === type || !picked(p).length) && !words.length ? `No ${things} of this type.` : `No matching ${things}.`);
  return { bar, none, sort, picks, columns, nests, things, levels: group.levels, rows: sort ? glop.last('sorted:' + key, says + sort.says, () => sort.rows(found)) : found };
};
/* The views of a tab, in one order everywhere, and the one it starts with. A tab that names some has only those and starts with the first, as one with activity does, which is always a timeline. Any other has every view that fits: anything that can be grouped can be a board.
   Assets start in the list, to work through them one by one. The rest starts in the grid. */
const ORDER = ['list', 'grid', 'table', 'board'];
glop.offered = (tab, key) => {
  const { views, data } = tab, found = data && glop.pick(tab), at = id => ORDER.indexOf(id) + 1 || ORDER.length + 1;
  if (views) return { all: views.toSorted((a, b) => at(a) - at(b)), first: views[0] };
  return { all: ORDER.filter(id => id !== 'board' || found?.collection.properties.some(p => p.kind === 'choice')), first: glop.typeOf(found?.rows[0]).view || 'grid' };
};
add.view('grid', ctx => {
  const { key, rows, levels: [by] } = ctx, cards = rows => el('div', { class: 'cards' }, rows.map(r => glop.card(ctx, r)));
  return el('div', { class: by ? 'grouped' : null }, ctx.none, by ? glop.groups(`fold:${key}/${by.id}`, glop.split(ctx, by, rows), cards) : rows.length ? cards(rows) : null);
}, { kind: 'work', name: 'Grid', icon: 'grid' });

/* The groups side by side, as columns. Grouped by what its tab starts with, the tab says in `columns` which are always there. Any other needs something in it. */
add.view('board', ctx => {
  const { key, tab, collection, levels: [by], things } = ctx;
  if (!by) return ctx.none || glop.broken(`${collection.name} has nothing to group by, so it cannot be a board`);
  const always = by.id === tab.group && tab.columns, columns = glop.split(ctx, by, ctx.rows).filter(c => glop.holds(c) || c.id && (always === 'all' || Array.isArray(always) && always.includes(c.id)));
  return el('div', {}, columns.length ? null : ctx.none, el('div', { class: 'board', 'data-place': key, style: `--columns:${columns.length}` }, columns.map(c =>
    el('section', { key: `${by.id}:${c.id}`, class: 'column', 'aria-label': c.name }, el('h3', {}, glop.heads(c, el('span', { class: 'soft' }, String(c.rows.length)))),
      el('div', { class: 'stack', 'data-place': `${key}/${by.id}:${c.id}` }, c.rows.length ? c.rows.map(r => glop.card(ctx, r)) : el('p', { class: 'soft' }, `No ${things}`))))));
}, { kind: 'work', fills: true, name: 'Board', icon: 'board' });

/* A click on a heading sorts by it, and another click turns it around. The headings and the names stay in view. When the collection names the text of its records, that stands in full beside the name. Nobody looks for an order in it, so nothing sorts by it. */
add.view('table', ctx => {
  const { key, sort, collection } = ctx, lines = glop.lines(ctx), pictured = glop.pictured(ctx, lines), lead = ctx.columns.findLastIndex(c => ['name', 'status'].includes(c.id)) + 1, columns = lead && collection.about ? ctx.columns.toSpliced(lead, 0, { id: 'about', name: collection.about, text: true, show: r => glop.plain(r.about) }) : ctx.columns;
  const head = c => { if (c.text) return el('th', { scope: 'col' }, c.name); const on = sort.by === c; return el('th', { scope: 'col', 'aria-sort': on ? sort.down ? 'descending' : 'ascending' : null }, el('button', { type: 'button', title: on ? null : `Sort by ${c.name}`, onclick: () => on ? sort.set(c.id, !sort.down) : sort.set(c.id) }, c.name, on ? icon(sort.down ? 'down' : 'up') : null)); };
  return el('div', {}, ctx.none || el('div', { class: 'table', 'data-place': key + '/rows' }, el('table', { style: pictured ? `--picture: ${pictured}px` : null }, el('thead', {}, el('tr', {}, columns.map(head))), el('tbody', {}, glop.run(key + '/table', lines, l => glop.tableRow({ ...ctx, pictured }, l, columns), { across: columns.length })))));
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
  /* A row can also be a record of another collection, such as a user above their tasks. The address has the ID of one of its own, and the link of any other. */
  const lines = glop.lines(ctx), pictured = glop.pictured(ctx, lines), own = all.find(r => r.id === place.on), first = lines.find(l => l.r)?.link || ctx.rows[0] && glop.linkOf(ctx, ctx.rows[0]);
  const found = own ? glop.origin(ctx, own) : glop.find(place.on) || (narrow ? null : glop.find(first)), record = found?.record, on = id => found.name === ctx.data ? id : `${found.name}/${id}`, moved = found && !narrow && followed.get(ctx.key) !== found.link;
  if (moved) { followed.set(ctx.key, found.link); queueMicrotask(follow); }
  if (found && ctx.key === glop.here) glop.main(found.link);
  const back = narrow ? glop.back(collection.name, glop.address({ page: place.page, tab: place.tab })) : null;
  return el('div', { class: 'list' + (narrow ? ' narrow' : ''), style: glop.edge.kept(['list']) }, measured(ctx.key),
    narrow && record ? null : el('nav', { key: 'side', class: 'side', 'aria-label': collection.name }, el('div', { class: 'along', 'data-place': ctx.key + '/along' }, ctx.none,
      lines.length ? el('ul', { style: pictured ? `--picture: ${pictured}px` : null }, glop.run(ctx.key + '/list', lines, l => glop.listRow({ ...ctx, pictured }, l, l.link === found?.link, l.r && sort.value(l.r)), { find: moved ? l => l.link === found.link : null })) : null), narrow ? null : glop.edge('list', 'Resize list')),
    record ? glop.detail(found, { ...glop.inside(null, { on: on(record.id) }), beside: on }, { back }) : null);
}, { kind: 'work', nests: true, fills: true, name: 'List', icon: 'list' });

/* ---------- one record ---------- */

/* The title and every row of tabs under it stay put, and the rest scrolls under them. `at` is what is chosen inside, see glop.inside. The popup has the title in its own header. `list` is given in a list: there the title is up here, after the way back when there is one. */
glop.title = r => el('h2', {}, glop.typeIcon(r), el('span', {}, r.name, glop.marks(r)));
glop.detail = (found, at, list) => {
  const { record, link } = found, d = glop.staged(record);
  let open = {};
  const body = glop.safe('Could not display this record', () => { if (!d) return plain(found, at); open = asset(found, at); return open.body; });
  return el('section', { key: link, class: 'record' },
    list || open.rows ? el('header', { class: 'head' }, list ? el('div', { class: 'title' }, list.back, glop.title(record)) : null, open.rows) : null,
    open.page === 'fills' ? body : el('div', { class: 'under', 'data-place': (at.over ? 'over:' : '') + link + (open.at || '') }, el('article', { class: 'detail' + (d && open.page !== 'sections' ? ' asset' : '') }, body)));
};

/* One section of Details: a heading that stays at the top while you are in it, and what it holds. The line above it and its heading reach both edges of whatever it is in. One that holds nothing isn't there. `beside` goes on with the heading. */
glop.section = (title, beside, ...inside) => {
  const own = inside.flat(9).filter(Boolean);
  return own.length ? el('section', { key: 'section:' + title, class: 'section' }, el('header', {}, el('h3', {}, title), beside), el('div', { class: 'within' }, own)) : null;
};
/* Everything known about a record, each fact under its name, with the dates last. Where it stands comes here only when `stands` says that it isn't beside Activity. A fork says where it began. */
glop.facts = ({ name, collection, record: r }, at, stands) => {
  const { fork } = glop.staged(r) || {}, all = glop.tells(collection).filter(p => p.id !== 'status' || stands).map(p => [p.name, columnOf(p).show(r), p.id, p.kind === 'date-time']);
  if (fork) all.push(['Forked from', [fork.origin.known ? glop.record(`${name}/${fork.origin.id}`, fork.origin.name, at.over ? null : at.to({ on: at.beside(fork.origin.id) })) : fork.origin.name, ` at ${fork.stageName}`]]);
  const rows = all.filter(([, v]) => v != null && v !== '').toSorted((a, b) => !!a[3] - !!b[3]);
  return rows.length ? el('dl', { class: 'sheet' }, rows.map(([name, value, id = name]) => el('div', { key: id }, el('dt', {}, name), el('dd', {}, value)))) : null;
};
/* The records that belong to one, in the sections types.json has for them: those that have it as a property, or those it mentions. One it mentions that the project does not have says so. Each is a tab like any other, which gathers from those records. What you look for is about this record, and the view, the grouping and the order are one choice for that section everywhere. `beside` goes on with their headings. */
const belongs = ({ record, link }, { over }, sections, beside) => sections.map(s => {
  const collection = glop.collection(s.data), by = collection?.properties.filter(p => s.by?.includes(p.id)), told = s.from && record[s.from] || [], lost = told.filter(l => !glop.records(s.data).has(l)), own = s.from ? told.map(l => glop.records(s.data).get(l)).filter(Boolean) : collection?.records.filter(r => glop.records(s.data).get(link) !== r && by.some(p => glop.chosen(p, r).some(c => c.record === link))), found = own && glop.pick(s, own);
  return glop.section(s.name, beside, found?.rows.length ? glop.tab(s, `${over ? 'over:' : ''}${link}/${s.id}`, found, 'section/' + s.id) : null, lost.length ? el('div', { class: 'cards' }, lost.map(glop.lost)) : null);
});

/* Details, one section for each thing the record has. A tool or a validation is a document: its words, then what its files say and show, as part of the text. Those a Markdown file already shows do not come again. */
function plain(found, at) {
  const { collection, record, link, name } = found, files = record.files || [], explains = glop.typeOf(record).document, documents = explains ? files.filter(f => f.markdown) : [], drawn = documents.flatMap(d => Object.values(d.shows || {})).map(f => f.listed), others = files.filter(f => !documents.includes(f) && !drawn.includes(f.listed));
  const journal = glop.typeOf(record).comments && record.detail ? glop.journal(link, record) : null, events = journal?.events || record.activity, attached = (glop.staged(record)?.steps || []).flatMap(s => s.attachments);
  /* What happened comes last, for a user everything they did. Where the record stands is beside it. */
  const [logs, records] = [true, false].map(log => glop.sections().filter(s => s.views.includes('timeline') === log)), stands = record.status ? el('div', { class: 'stands' }, glop.status(record.status.name, record.status)) : null;
  const happened = (record.activity ? [glop.section('Activity', stands, journal?.top, events.length ? glop.timeline(events) : el('p', { class: 'soft' }, 'No activity yet.'))] : belongs(found, at, logs, stands)).filter(Boolean);
  return [glop.section('Problems', null, glop.problems(record.problems)),
    glop.section('Description', null, record.about ? glop.text(record.about) : null, documents.map((d, i) => glop.words(d, `${link}:${i}`)),
      !others.length ? null : explains ? el('div', { class: 'page' }, el('div', { class: 'text' }, others.map((f, i) => glop.inline(f, `${link}:own${i}`)))) : glop.shelf(others, link),
      attached.length ? glop.shelf(attached, 'attached:' + record.id) : null, glop.slot('detail', { data: name, collection, record })),
    belongs(found, at, records),
    glop.section('Properties', null, glop.facts(found, at, !happened.length)), happened];}

/* ---------- an open asset ---------- */

const there = m => m.kind !== 'missing', here = m => !m.link, files = s => [...s.live.map(m => ({ ...m, live: true })), ...s.files], fileId = m => (m.live ? 'live:' : '') + m.listed;
const named = (list, x) => list.find(y => y.id === x), and = all => all.length > 1 ? `${all.slice(0, -1).join(', ')} and ${all.at(-1)}` : all.join('');
/* A step in words. `from` is the step that speaks of it, and what both share is left out. */
const stepName = (d, s, from) => {
  const stage = named(d.stages, s.stage)?.name || s.stage, part = s.part && (named(d.parts, s.part)?.name || s.part);
  return !part || from && from.part === s.part ? stage : from?.stage === s.stage ? part : `${part} (${stage})`;
};
/* Opens on the furthest stage with something live, then on the furthest stage that has anything. */
const usualStage = d => d.stages.findLast(g => d.steps.some(s => s.stage === g.id && s.live.some(there))) || d.stages.findLast(g => g.started);
/* The stage an asset is open at, and whether its Details are. With no stage to open there is nothing else. */
const openAt = (d, { get }) => { const stage = d.stages.find(g => g.id === get('step') && g.started) || usualStage(d); return { stage, details: !stage || get('sub') === 'details' }; };
/* Parts in the order of the asset, each followed by those inside it. */
const inOrder = parts => { const out = [], put = p => { out.push(p); parts.filter(c => c.parent === p.id && c !== p).forEach(put); }; parts.filter(p => !named(parts, p.parent)).forEach(put); return out; };
/* The original and everything forked from it, however far back. */
function family(collection, record) {
  const up = r => { const fork = glop.staged(r)?.fork, p = fork && collection.records.find(x => x.id === fork.origin.id); return p && p !== r ? up(p) : r; }, top = up(record);
  return collection.records.filter(r => glop.staged(r) && up(r) === top);
}

/* The stages of its type, then the subtabs of the open one: Main, Validations and Parts. Everything about the asset as a whole is on Details, the first tab, which is no stage and so has no line. A type without stages has nothing to choose between. */
function asset(found, at) {
  const { name, collection, record, link } = found, { over, get, to, beside } = at, d = record.detail, { stage, details } = openAt(d, at);
  const whole = d.steps.find(s => s.part == null && s.stage === stage?.id);
  const parts = inOrder(d.parts).map(p => d.steps.find(s => s.part === p.id && s.stage === stage?.id)).filter(Boolean);
  const pages = stage ? ['Main', whole.note || stage.unchosen || [whole, ...parts].some(s => s.validations.length) ? 'Validations' : null, parts.length ? 'Parts' : null].filter(Boolean) : [];
  const page = details ? 'Details' : pages.find(p => p.toLowerCase() === get('sub')) || 'Main', own = s => ({ data: name, collection, record, step: s });
  const work = step => shownAt(found, step, (over ? 'over:' : '') + link), main = !details && page === 'Main' ? work(whole) : null;
  const rows = [
    d.stages.length ? glop.tabs(`${over ? 'over:' : ''}${link}/stages`, 'Details and stages', [{ name: 'Details', tone: 'none', href: to({ sub: 'details' }), on: details && 'page' }, ...glop.stages(record).map(g => ({ name: g.name, tone: g.tone, href: g.started ? to({ step: g.id, sub: null }) : null, on: !details && g.id === stage?.id && 'step', title: g.says }))]) : null,
    details ? null : glop.tabs(`${over ? 'over:' : ''}${link}/pages`, 'Subtabs', pages.map(p => ({ name: p, href: to({ sub: p === 'Main' ? null : p.toLowerCase() }), on: p === page && 'page' })), main?.tools)];
  const body = details ? plain(found, { over, to, beside }) : main ? main.body : page === 'Parts' ? glop.shelf(parts.map(s => ({ ...work(s).tile, part: true })), `parts:${link}`, glop.workflow()) : validated(d, link, [whole, ...parts].map(step => ({ step, ctx: own(step), file: work(step).file })));
  return { rows, body, page: details ? 'sections' : main?.fills ? 'fills' : 'reads', at: `/${stage?.id}/${page}` };
}

/* Every part and file an asset holds now, by its link, and the link of a file by its place. So whatever shows one of them opens the same popup. */
const held = () => glop.once('held', () => {
  const all = new Map(), links = new Map();
  for (const [id, feed] of Object.entries(glop.feeds)) for (const [k, collection] of Object.entries(feed.collections)) for (const record of collection.records) {
    const name = `${id}.${k}`, link = `${name}/${record.id}`, found = { name, collection, record, link };
    for (const step of glop.staged(record)?.steps || []) {
      if (step.part) all.set(partLink(link, step), { found, step });
      for (const m of [...files(step), ...step.attachments]) { all.set(fileAt(link, step, m), { found, step, id: fileId(m) }); links.set(m.place, fileAt(link, step, m)); }
    }
  }
  return { all, links };
});
const safe = s => String(s).replace(/[%?]/g, encodeURIComponent), partLink = (link, step) => `part/${link}/${step.id}`, fileAt = (link, step, m) => `file/${link}/${step.id}/${safe(fileId(m))}`;
/* The link of any file. One no asset holds now goes by its place, which the model works out: where it is in the project. A note belongs to whoever lists the file, so one with a note has a link of its own. Nothing else here says which file is which. */
const known = new Map(), short = text => [...text].reduce((n, c) => (Math.imul(n, 31) + c.codePointAt()) >>> 0, 7).toString(36), plainLink = m => 'file/' + safe(m.place) + (m.info?.note ? '~' + short(m.info.note) : '');
glop.fileLink = m => {
  const own = held().links.get(m.place), theirs = own && held().all.get(own), note = m.info?.note;
  if (own && (!note || [...files(theirs.step), ...theirs.step.attachments].some(f => f.place === m.place && f.info?.note === note))) return own;
  const link = plainLink(m); known.set(link, m); return link;
};
/* The file as the feeds list it, with everything known about it. Only once they no longer do, it stays as it was when you opened it. */
const kept = link => glop.once('kept', () => {
  const all = {}, walk = v => { if (!v || typeof v !== 'object') return; if (v.kind && v.place) for (const at of [plainLink(v), 'place:' + v.place]) if (!all[at]?.info) all[at] = v; for (const k in v) if (k !== 'shows') walk(v[k]); };
  walk(Object.values(glop.feeds).map(f => f.collections)); return all;
})[link] || known.get(link);
/* The address that opens the file in this place, if a feed lists one there. */
glop.placeLink = place => { const m = kept('place:' + place); return m && glop.linkTo(glop.fileLink(m)); };
/* The name of the file a comment is about, which opens it at that comment. Once its step lists no such file, it is only a name. */
glop.commentedFile = (link, record, { id, about }) => {
  const step = glop.staged(record)?.steps.find(s => s.id === about.step), all = step ? [...files(step), ...step.attachments].filter(m => here(m) && there(m) && m.listed === about.path) : [], m = all.find(f => f.sha256 === about.sha256) || all[0], name = m?.name || about.path.split('/').at(-1);
  if (!m) return el('span', { title: about.path }, name);
  const key = `${link}:${step.id}:${fileId(m)}`, show = () => { glop.remember('sidebar:over:' + link, { open: 'comments' }, true); glop.remember('say:' + key, { focus: id, picking: false }, true); addEventListener('hashchange', () => setTimeout(() => document.querySelector('dialog .comment.on')?.scrollIntoView({ block: 'nearest' })), { once: true }); };
  return el('a', { class: 'fact', href: glop.linkTo(fileAt(link, step, m)), onclick: show }, name);
};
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
  /* A link has no comments, since what is behind it can change at any time. */
  const notes = m => here(m) ? glop.commentsOn(link, record, step, m) : null;
  const viewer = (m, how = {}) => {
    const view = `${key}:${fileId(m)}`, beside = step.attachments.includes(m), alike = others.map(([r, s]) => [r, beside ? s.attachments : files(s)]).map(([r, own]) => [r, own.find(f => f.listed === m.listed && f.kind === m.kind) || !beside && own.find(f => f.kind === m.kind)]).filter(([, f]) => f && there(f)), against = alike.find(([r]) => r.id === glop.memory(view).against);
    const tools = [how.tools, alike.length ? glop.choose({ id: `against:${place}:${view}`, label: 'Compare with', options: alike.map(([r]) => ({ id: r.id, name: r.name })), picked: against?.[0].id, set: id => glop.remember(view, { against: id }), end: against && { name: 'Stop comparing', run: () => glop.remember(view, { against: null }) } }) : null];
    return against ? glop.pair(m, against[1], [record.name, against[0].name], 'compare:' + view, { title: how.title, tools, place }) : glop.viewer(m, { ...how, tools, place, notes: notes(m) }, view);
  };
  /* What an extension adds to a step goes under its files. */
  const extra = glop.slot('step', { data: name, collection, record, step }).filter(n => n.childNodes.length), beneath = extra.length ? el('div', { class: 'beneath' }, extra) : null;
  /* In place of a file: the tag to choose, and why there is no file when that says something new. */
  const none = () => { const asks = unchosen(named(d.stages, step.stage), key), says = step.waiting.length ? waits(d, step) : !part && d.steps.some(s => s.part && s.stage === step.stage && files(s).length) ? 'No file handed in for the whole asset yet. Individual parts are under Parts.' : asks ? null : 'Nothing handed in yet.'; return [asks, says && el('p', { class: 'empty' }, says)]; };
  const file = path => all.find(f => f.listed === path)?.name;
  /* The maker's own file and the one handed in are the same thing at two moments, so you see one and can switch. */
  const two = !several && step.live.length && step.files.length, which = two && glop.memory(key).which, one = several ? null : which ? all.find(m => !m.live === (which === 'Handed in')) : first;
  const choice = (m, turn) => two && all.includes(m) ? glop.either('File', ['Working', 'Handed in'], m.live ? 'Working' : 'Handed in', to => turn(all.find(f => !f.live === (to === 'Handed in')), to)) : null;
  const talked = m => notes(m)?.rows.filter(c => !c.resolved).length || 0, stood = glop.workflow();
  const shelf = () => [glop.shelf(all.map(m => ({ ...m, id: fileId(m), comments: talked(m), to: fileAt(link, step, m) })), key, stood), beneath];
  const beside = part && (now => glop.status(now.name, now))(named(stood, step.status)), title = part?.name;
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
/* The tags somebody has to choose from before this stage can be approved, a row for each. One choice is for the whole asset, so it is there once, whatever parts there are. */
const unchosen = (stage, key) => stage.unchosen?.map(g => el('div', { key: `${key}:choose:${g.id}` }, el('div', { class: 'ahead' }, glop.notice('amber', [el('strong', {}, `Choose a tag for ${g.name}`), 'This stage cannot be approved without it.']), glop.text(g.about)),
  g.tags.map(t => finding(`${key}:choose:${g.id}:${t.id}`, { name: glop.pill(t.name, g.name), says: t.about }))));
/* What was found about the whole asset and its parts at one stage. Every validation that applies is a row, and so is the review, in a group for each outcome. One that has not run is a single row for everything it still waits for. `file` gives the name of a file by its path. */
function validated(d, link, all) {
  const several = all.length > 1, whose = s => s.part ? named(d.parts, s.part).name : 'Whole asset', stage = all[0].step.stage;
  const said = all.flatMap(({ step: s }) => [s.waiting.length ? ['plain', waits(d, s)] : null, s.reopened?.length ? ['amber', reopened(s)] : null, s.report && !s.report.current ? ['amber', 'Files changed after this report, so it needs to be reviewed again.'] : null].filter(Boolean).map(([tone, text]) => [tone, s.part ? `${whose(s)}: ${text}` : text]));
  const own = all.filter(({ step: s }) => s.validations.length || s.report?.review).map(x => ({ ...x, key: `${link}:${x.step.id}`, of: several ? whose(x.step) : null }));
  const ran = own.flatMap(({ step: s, key, of, ctx, file }) => [...s.validations.filter(x => x.outcome).map(x => [x.outcome, validation(x, `${key}:${x.id}`, of, ctx, file)]), ...s.reviewed ? [[s.reviewed, review(s, `${key}:review`, of)]] : []]);
  const yet = (id, name, says, some, behind) => some.length ? [['null', finding(`${link}/${stage}:${id}`, { name, ...waited(several, some), says, instead: true, behind: some.flatMap(behind) })]] : [];
  const each = [...new Map(own.flatMap(({ step: s }) => s.validations.map(x => [x.id, x]))).values()], left = id => own.filter(({ step: s }) => (x => x && !x.outcome)(named(s.validations, id)));
  const rows = [...ran, ...each.flatMap(v => yet(v.id, v.name, v.proves, left(v.id), ({ step: s, key, of, ctx, file }) => named(s.validations, v.id).results.map((r, i) => result(r, `${key}:${v.id}:${i}`, ctx, file, true, of)))),
    ...yet('review', 'Review', null, own.filter(({ step: s }) => !s.reviewed), ({ step: s, key, of }) => s.report?.review ? [outdated(s.report.review, `${key}:review`, of)] : [])];
  return [noted(all.find(({ step: s }) => !s.part)?.step), unchosen(named(d.stages, stage), `${link}/${stage}`), said.length ? el('div', { class: 'ahead' }, said.map(([tone, text]) => tone === 'plain' ? el('p', { class: 'soft' }, text) : glop.notice(tone, text))) : null,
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
    el('h4', {}, can ? glop.fold(key, open, more, name, name) : name, of ? el('span', { class: 'soft', title: every }, of) : null),
    open && instead ? null : el('div', { class: 'says' }, says ? glop.text(says) : null), open ? el('div', { class: 'more' }, more) : null);
}
const by = v => el('p', { class: 'quiet' }, 'Reviewed by ', glop.user(v.who), ` (${v.kind})`), shots = (all, key) => all.length ? glop.shelf(all, key) : null;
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
    each ? glop.text(r.finding) : null, (r.compared || []).map(c => glop.beside(c, `${key}:${c.reference.listed}`)), shots(rest(r), key), ctx ? glop.slot('validation', { ...ctx, result: r }) : null);
};
/* What a reviewer saw, behind one arrow in Activity. Each result starts with its outcome and what it is about. */
glop.results = (all, key) => glop.group(`${key}:results`, { name: 'Results', look: 'Results', count: all.length, open: false }, all.map((r, i) => result(r, `${key}:${i}`, null, name => name, true, r.name)));
/* The evidence no comparison already shows. */
const rest = x => { const drawn = (x.compared || []).flatMap(c => [c.reference, ...c.files]).map(f => f.listed); return x.evidence.filter(f => !drawn.includes(f.listed)); };
/* A reference and what was made after it, in the same frame as any other comparison. */
glop.beside = ({ reference, files }, key) => {
  const f = files.find(f => f.listed === glop.memory(key).file) || files[0], call = reference.name === f.name ? 'listed' : 'name', gone = reference.kind === 'missing';
  return el('div', { key, class: 'against' }, glop.compare(gone ? { ...reference, kind: 'no-reference' } : reference, f, [reference[call], f[call]], key, {
    tools: files.length > 1 ? glop.choose({ id: 'files:' + key, label: 'Files', options: files.map(x => ({ id: x.listed, name: x.name })), picked: f.listed, set: file => glop.remember(key, { file }) }) : null }));
};

});
