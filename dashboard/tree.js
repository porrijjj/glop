/* What stands under what, and the rows of it. The list and the table draw the same rows, whether a property splits them or one record sits under another. No type has a name in here: types.json says what sits under what, and a tab says which properties split its records before that. */
glop.extend((add, glop) => {
'use strict';
const { el } = glop;

/* Which of some records stand under which others of them: { tops, kids }. Each stands under its nearest parent that is there too, however far up that is, and at the top when none is. With several at the same distance it stands under each, and under none that is above another of them. */
glop.nest = (ctx, rows) => {
  const here = new Map(rows.map(r => [glop.linkOf(ctx, r), r])), kids = new Map(), tops = [];
  const higher = link => { const all = new Set(), go = l => { for (const up of glop.above(l)) if (!all.has(up)) { all.add(up); go(up); } }; go(link); return all; };
  const nearest = link => {
    const seen = new Set([link]);
    for (let up = glop.above(link); up.length; up = [...new Set(up.flatMap(glop.above))].filter(l => !seen.has(l))) {
      const own = up.filter(l => here.has(l));
      if (own.length) return own.length < 2 ? own : own.filter(l => !own.some(o => higher(o).has(l)));
      up.forEach(l => seen.add(l));
    }
    return [];
  };
  for (const [link, r] of here) { const own = nearest(link).map(l => here.get(l)); if (!own.length) tops.push(r); for (const p of own) { if (!kids.has(p)) kids.set(p, []); kids.get(p).push(r); } }
  return { tops, kids };
};
/* Some records by the values of one property: { id, name, look, rows } in the order of its choices, and those with none of them last. A record with several choices is with each. A choice that a filter leaves out isn't there, and neither is a status when one leaves out its status category, or a status category when one leaves out all its statuses. One that is a record says its `link`, and that it is among them `itself`, since it is its own heading and never one of the records under it. */
glop.split = (ctx, by, rows) => {
  const the = id => ctx.collection.properties.find(p => p.id === id), kind = the('status-category'), asked = p => [ctx.tab.filter, ctx.picks].map(f => glop.meant(p, f?.[p?.id])).filter(v => v.length), all = (by.choices || []).filter(c => asked(by).every(v => v.includes(c.id)) && (!c.category || asked(kind).every(v => v.includes(c.category))) && (by !== kind || asked(the('status')).every(v => the('status').choices.some(s => s.category === c.id && v.includes(s.id))))), none = `No ${by.name.toLowerCase()}`, own = new Map(all.map(c => [c.id, []])), rest = [], heads = new Set(), leads = new Map(all.filter(c => c.record).map(c => [c.record, c.id]));
  for (const r of rows) { const mine = [...new Set([glop.value(r, by.id)].flat())].filter(id => own.has(id)); const itself = leads.get(glop.linkOf(ctx, r)); mine.forEach(id => id === itself ? heads.add(id) : own.get(id).push(r)); if (!mine.length) rest.push(r); }
  return [...all.map(c => ({ ...c, link: glop.find(c.record)?.link, itself: heads.has(c.id), look: glop.look(by, c), rows: own.get(c.id) })), { id: '', name: none, look: el('span', { class: 'fact' }, none), rows: rest }];
};

/* The rows to draw, from the top: first a row for each value of a property, one property after the other as `levels` has them, then the records with that value, which stand under each other when the tab `nests` them.
   A row has { r, link } for a record and { look } for any other value, `count` says how many records have that value, `depth` how far in it stands, and `open` whether what is under it shows, for one with something under it. All start open. */
glop.lines = ctx => {
  const { key, data, nests, sort, levels, rows } = ctx, here = glop.records(data), out = [], foldOf = path => `fold:${key}${path}`, opened = path => glop.noted(foldOf(path)).open ?? true;
  const record = (r, kids) => { const link = glop.linkOf(ctx, r), own = kids?.get(r); return { r, link, on: r.id, step: link, ...own ? { under: () => sort.rows(own).map(k => record(k, kids)) } : {} }; };
  const make = (rows, [by, ...rest]) => {
    if (!by) { const { tops, kids } = nests ? glop.nest(ctx, rows) : { tops: rows }; return tops.map(r => record(r, kids)); }
    return glop.split(ctx, by, rows).filter(glop.holds).map(v => {
      const r = v.link && (here.get(v.link) || glop.find(v.link)?.record);
      return { ...r ? { r, link: v.link, on: here.has(v.link) ? r.id : v.link } : { name: v.name, look: v.look }, step: `${by.id}:${v.id}`, count: v.rows.length, ...v.rows.length ? { under: () => make(v.rows, rest) } : {} };
    });
  };
  const all = make(rows, levels);
  /* Opens or closes some rows and everything under them, seen or not. */
  const every = (some, above, to) => { const keys = [], go = (some, above) => { for (const n of some) if (n.under) { const path = `${above}/${n.step}`; keys.push(foldOf(path)); go(n.under(), path); } }; go(some, above); glop.remember(keys, { open: to }); };
  const put = (some, above, depth) => {
    for (const n of some) {
      const path = `${above}/${n.step}`, open = n.under ? opened(path) : null;
      out.push({ ...n, path, depth, open, fold: foldOf(path), turn: (to, whole) => whole ? every(all, '', to) : every([n], above, to) });
      if (open) put(n.under(), path, depth + 1);
    }
  };
  put(all, '', 0);
  return out;
};
/* How the row of a record starts where rows can have others under them: with its arrow, or the room of one. */
glop.lead = ({ nests }, { r, open, fold, turn, count }) => !nests && !count ? null : open == null ? el('span', { class: 'leaf' }) : glop.fold(fold, open, turn, r.name);

/* However many rows there are, only those near what you see are made, and an empty one before and after them keeps the room of the rest. A row says how tall it is once it was there, and until then it counts as tall as the others are.
   `across` is for rows of a table with that many columns, and `find` tells a row that has to be made because the view goes there. */
const MANY = 150, runs = new Map();
glop.run = (key, lines, draw, { across, find } = {}) => {
  if (lines.length <= MANY) return lines.map(draw);
  const run = runs.get(key) || { tall: new Map(), usual: 40, from: 0, to: 2 * innerHeight }, shown = [], tall = l => run.tall.get(l.path) ?? run.usual;
  runs.set(key, run);
  const total = lines.reduce((n, l) => n + tall(l), 0), found = find ? lines.findIndex(find) : -1;
  if (found >= 0) { const y = lines.slice(0, found).reduce((n, l) => n + tall(l), 0); run.from = y - innerHeight; run.to = y + innerHeight; }
  if (run.from >= total) { run.from = total - 2 * innerHeight; run.to = total; }
  let y = 0, before = 0, after = 0;
  for (const l of lines) { const end = y + tall(l); if (end <= run.from) before = after = end; else if (y < run.to) { shown.push(l); after = end; } y = end; }
  const gap = (name, height, state, make) => { const n = glop.still(name, { tag: across ? 'tr' : 'li', class: 'gap', style: `height:${height}px`, 'aria-hidden': 'true' }, state, make); if (across) n.append(el('td', { colspan: across })); return n; };
  return [gap('before', before, { run, shown, before, after, total }, watch), ...shown.map(draw), gap('after', total - after, null, () => ({}))];
};
/* Looks where the rows are whenever they scroll, and draws again when some that you could see are not made yet. */
function watch(node, state) {
  let box = node.closest('[data-place]');
  for (let up = box; up; up = up.parentNode.closest('[data-place]')) if (up.scrollHeight > up.clientHeight) { box = up; break; }  // a table in a section scrolls with the page around it
  const look = () => {
    if (!node.isConnected) return;
    const { run, shown, before, after, total } = state, b = box.getBoundingClientRect(), top = node.getBoundingClientRect().top, a = Math.max(b.top - top, 0), z = Math.min(b.bottom - top, total);
    if (a < z && (a < before || z > after || !shown.length)) { run.from = a - b.height; run.to = z + b.height; glop.draw(); }
  };
  const measure = () => {
    const { run, shown } = state; let row = node.nextElementSibling, from = row?.getBoundingClientRect().top;
    for (const l of shown) { row = row?.nextElementSibling; if (!row) break; const to = row.getBoundingClientRect().top; if (to > from) run.tall.set(l.path, to - from); from = to; }
    if (run.tall.size) run.usual = [...run.tall.values()].reduce((a, b) => a + b, 0) / run.tall.size;
    look();
  };
  const size = new ResizeObserver(look); size.observe(box); box.addEventListener('scroll', look, { passive: true });
  queueMicrotask(measure);
  return { update(next) { state = next; queueMicrotask(measure); }, end() { size.disconnect(); box.removeEventListener('scroll', look); } };
}
});
