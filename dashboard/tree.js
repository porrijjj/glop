/* What sits under what, and the rows of it. The list and the table draw the same rows, and a view that doesn't nest gets a tab's own records without any of this. No kind has a name in here: kinds.json says what can nest, and a tab says by what. */
glop.extend((add, glop) => {
'use strict';
const { el } = glop;

/* The records of a tab with everything under them, by the ways of nesting it names: `tops` are its own records that nothing here stands above, and `all` is every record that is reached. One that sits under several is there once, and `kids` gives it to each. */
glop.tree = ({ key, tab, data, collection, rows }) => glop.once('tree:' + key, () => {
  const link = r => collection.joined ? r.id : `${data}/${r.id}`, here = new Map(collection.records.map(r => [link(r), r])), ways = tab.nest.map(glop.under), kids = new Map(), below = new Set(), all = new Set(rows);
  for (const r of all) {  // which grows on the way
    const own = [...new Set(ways.flatMap(w => w.get(link(r)) || []))].map(l => here.get(l)).filter(Boolean);
    if (own.length) kids.set(r, own);
    for (const k of own) { all.add(k); below.add(k); }
  }
  return { own: new Set(rows), all: [...all], tops: rows.filter(r => !below.has(r)), kids: r => kids.get(r) || [], link };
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

/* The rows to draw: { r } for each record, and in a tree also how deep it is, and for one with something under it whether that is `open`. A tab's own records start open, and so does one that is only there for what is under it. What came in under them starts closed. */
glop.lines = ({ key, tree, look, sort }, rows) => {
  if (!tree) return rows.map(r => ({ r, path: r.id, depth: 0 }));
  const out = [], foldOf = path => `fold:${key}${path}`, opens = (r, path) => glop.memory(foldOf(path)).open ?? (tree.own.has(r) || !look(r).own);
  /* Opens or closes all of these and everything under them, seen or not. */
  const every = (all, above, to) => { const keys = [], go = (all, above) => all.forEach(r => { const path = `${above}/${tree.link(r)}`, { kids } = look(r); if (kids.length) { keys.push(foldOf(path)); go(kids, path); } }); go(all, above); glop.remember(keys, { open: to }); };
  const put = (all, above, depth) => {
    for (const r of all) {
      const path = `${above}/${tree.link(r)}`, { kids } = look(r), open = kids.length ? opens(r, path) : null;
      out.push({ r, path, depth, open, fold: foldOf(path), all: (to, beside) => every(beside ? all : [r], above, to) });
      if (open) put(sort.rows(kids), path, depth + 1);
    }
  };
  put(rows, '', 0);
  return out;
};
/* How a row starts in every view that has rows: in a tree its arrow and the icon of its kind, and otherwise the small picture of the record. */
glop.lead = ({ tree, pictured }, { r, open, fold, all }) => {
  if (!tree) return pictured ? glop.tiny(r) : null;
  const arrow = open == null ? el('span', { class: 'leaf' }) : glop.fold(fold, open, all);
  if (open != null) arrow.setAttribute('aria-label', r.name);
  return [arrow, glop.sign(r)];
};

/* However many rows there are, only those near what you see are made, and an empty one before and after them keeps the room of the rest. A row says how tall it is once it was there, and until then it counts as tall as the others are.
   Every run of rows in a view, such as each group, does this by itself. `all` is about the view: how many rows it has in `count`, and how far down this run starts in `y`. `across` is for rows of a table with that many columns, and `find` tells a row that has to be made because the view goes there. */
const MANY = 150, runs = new Map();
glop.run = (key, lines, draw, all, { across, find } = {}) => {
  if (all.count <= MANY) return lines.map(draw);
  const run = runs.get(key) || { tall: new Map(), usual: 40, from: 0, to: 2 * innerHeight - all.y }, shown = [], tall = l => run.tall.get(l.path) ?? run.usual;
  runs.set(key, run);
  const total = lines.reduce((n, l) => n + tall(l), 0), found = find ? lines.findIndex(find) : -1;
  if (found >= 0) { const y = lines.slice(0, found).reduce((n, l) => n + tall(l), 0); run.from = y - innerHeight; run.to = y + innerHeight; }
  if (run.from >= total) { run.from = total - 2 * innerHeight; run.to = total; }
  let y = 0, before = 0, after = 0;
  for (const l of lines) { const end = y + tall(l); if (end <= run.from) before = after = end; else if (y < run.to) { shown.push(l); after = end; } y = end; }
  all.y += total;
  const gap = (name, height, state, make) => { const n = glop.still(name, { tag: across ? 'tr' : 'li', class: 'gap', style: `height:${height}px`, 'aria-hidden': 'true' }, state, make); if (across) n.append(el('td', { colspan: across })); return n; };
  return [gap('before', before, { run, shown, before, after, total }, watch), ...shown.map(draw), gap('after', total - after, null, () => ({}))];
};
/* Looks where the rows are whenever they scroll, and draws again when some that you could see are not made yet. */
function watch(node, state) {
  const box = node.closest('[data-place]');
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
