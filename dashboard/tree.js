/* What stands under what, and the rows of it. The list and the table draw the same rows, whether a property splits them or one record sits under another. No kind has a name in here: kinds.json says what sits under what, and a tab says which properties split its records before that. */
glop.extend((add, glop) => {
'use strict';
const { el } = glop;

/* The records of a tab with everything under them: `all` is every record that is reached. One that sits under several is there once, and `kids` gives it to each. */
glop.tree = ctx => glop.once('tree:' + ctx.key, () => {
  const { data, rows } = ctx, here = glop.records(data), ways = glop.ways().map(w => glop.under(w.id)), kids = new Map(), all = new Set(rows);
  for (const r of all) {  // which grows on the way
    const own = [...new Set(ways.flatMap(w => w.get(glop.linkOf(ctx, r)) || []))].map(l => here.get(l)).filter(Boolean);
    if (own.length) kids.set(r, own);
    for (const k of own) all.add(k);
  }
  return { own: new Set(rows), all: [...all], kids: r => kids.get(r) || [] };
});
/* What is left of a tree after `tests`, each { asks, keeps }: a test only asks records that have what it is about. A record it turns away stays only for something under it that the same test asked and kept. Every record is looked at once, however many it sits under. */
glop.sift = (tree, tests) => {
  const seen = new Map();
  return function look(r) {
    if (seen.has(r)) return seen.get(r);
    let asked = 0, out = 0;
    tests.forEach((t, i) => { if (t.asks(r)) { asked |= 1 << i; if (!t.keeps(r)) out |= 1 << i; } });
    const kids = tree.kids(r).filter(k => look(k).stays), under = kids.reduce((n, k) => n | look(k).kept, 0), at = { own: !out, stays: !(out & ~under), kids, kept: (out ? 0 : asked) | under };
    seen.set(r, at); return at;
  };
};

/* Some records by the values of one property: { id, name, look, rows } in the order of its choices, and what has none of them last. A record with several choices is with each. A choice the tab itself leaves out isn't there. A value that is a record says its `link`, and that record stands for it, so it doesn't come again among those without a value. */
glop.split = (ctx, by, rows) => {
  const { tab } = ctx;
  const asked = tab.filter?.[by.id] && [tab.filter[by.id]].flat(), all = glop.choices(by, tab.filter?.board).filter(c => !asked || asked.includes(c.id)), none = `No ${by.name.toLowerCase()}`, own = new Map(all.map(c => [c.id, []])), rest = [];
  for (const r of rows) { const mine = [...new Set([glop.value(r, by.id)].flat())].filter(id => own.has(id)); mine.forEach(id => own.get(id).push(r)); if (!mine.length) rest.push(r); }
  const stand = new Set(all.filter(c => c.record && own.get(c.id).length).map(c => c.record));
  return [...all.map(c => ({ ...c, link: c.record, look: c.record ? glop.record(c.record, c.name, true) : glop.look(by, c), rows: own.get(c.id) })), { id: '', name: none, look: el('span', { class: 'fact' }, none), rows: rest.filter(r => !stand.has(glop.linkOf(ctx, r))) }];
};

/* The rows to draw, from the top: first a row for each value of a property, one property after the other as `levels` has them, then the records, in a tree with what sits under them. In one group a record stands by itself only when nothing else there has it under it.
   A row has { r, link } for a record and { look } for any other value, `count` says how many records have that value, `depth` how far in it stands, and `open` whether what is under it shows, for one with something under it. Values and a tab's own records start open, and so does a record that is only there for what is under it. What came in under them starts closed. */
glop.lines = ctx => {
  const { key, data, tree, look, sort, levels, rows } = ctx, here = glop.records(data), out = [], opens = (n, path) => glop.noted(foldOf(path)).open ?? n.opens, foldOf = path => `fold:${key}${path}`;
  const tops = rows => {
    if (!tree) return rows;
    const below = new Set(), into = r => { for (const k of look(r).kids) if (!below.has(k)) { below.add(k); into(k); } };
    rows.forEach(into); return rows.filter(r => !below.has(r));
  };
  const record = r => { const kids = tree ? look(r).kids : []; const link = glop.linkOf(ctx, r); return { r, link, on: r.id, step: link, ...kids.length ? { opens: tree.own.has(r) || !look(r).own, under: () => sort.rows(kids).map(record) } : {} }; };
  const make = (rows, [by, ...rest]) => !by ? tops(rows).map(record) : glop.split(ctx, by, rows).filter(v => v.rows.length).map(v => {
    const r = v.link && (here.get(v.link) || glop.find(v.link)?.record);
    return { ...r ? { r, link: v.link, on: here.has(v.link) ? r.id : v.link } : { look: v.look }, step: `${by.id}:${v.id}`, count: v.rows.length, opens: true, under: () => make(v.rows, rest) };
  });
  /* Opens or closes all of these and everything under them, seen or not. */
  const every = (all, above, to) => { const keys = [], go = (all, above) => { for (const n of all) if (n.under) { const path = `${above}/${n.step}`; keys.push(foldOf(path)); go(n.under(), path); } }; go(all, above); glop.remember(keys, { open: to }); };
  const put = (all, above, depth) => {
    for (const n of all) {
      const path = `${above}/${n.step}`, open = n.under ? opens(n, path) : null;
      out.push({ ...n, path, depth, open, fold: foldOf(path), all: (to, beside) => every(beside ? all : [n], above, to) });
      if (open) put(n.under(), path, depth + 1);
    }
  };
  put(make(rows, levels), '', 0);
  return out;
};
/* How the row of a record starts: with its arrow where rows can have others under them, and then its picture. */
glop.lead = ({ tree }, { r, open, fold, all, count }) => {
  if (!tree && !count) return glop.picture(r);
  const arrow = open == null ? el('span', { class: 'leaf' }) : glop.fold(fold, open, all);
  if (open != null) arrow.setAttribute('aria-label', r.name);
  return [arrow, glop.picture(r)];
};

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
