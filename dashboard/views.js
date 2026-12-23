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
      return here?.length > 1 || picks[id] ? el('select', { 'aria-label': p.name, value: picks[id] || '', onchange: e => glop.remember(key, { picks: { ...picks, [id]: e.target.value } }) },
        el('option', { value: '' }, `All ${many(p.name.toLowerCase())}`), here.map(c => el('option', { value: c.id }, c.name))) : null;
    }),
    el('label', { class: 'search' }, icon('search'), el('input', { type: 'search', placeholder: hint, 'aria-label': hint, value: mine.search || '', oninput: e => glop.remember(key, { search: e.target.value }) })),
    el('span', { class: 'count', role: 'status' }, `${found.length === rows.length ? '' : `${found.length} of `}${rows.length} ${collection.type === 'event' ? 'in all' : rows.length === 1 ? one(collection) : many(one(collection))}`));
  glop.shown.set(key, found.map(r => `${ctx.data}/${r.id}`));
  return { found, bar };
}
/* "Tools" to "tool" and back, for the words around a view. */
const one = c => c.name.toLowerCase().replace(/s$/, ''), many = w => w.endsWith('y') ? w.slice(0, -1) + 'ies' : /(s|x|ch)$/.test(w) ? w + 'es' : w + 's';
const none = (ctx, found) => found.length ? null : el('p', { class: 'empty' }, ctx.rows.length ? 'Nothing matches.' : ctx.collection.type === 'event' ? 'Nothing has happened yet.' : `No ${many(one(ctx.collection))} yet.`);

add.view('cards', ctx => {
  const { found, bar } = narrow(ctx);
  return el('div', {}, bar, none(ctx, found), el('div', { class: 'cards' }, found.map(r => glop.card(ctx, r))));
});

/* Columns come from any choice property. Tasks use their column, assets could use their status. */
add.view('board', ctx => {
  const { panel, collection } = ctx, id = panel.group || 'column', by = collection.properties.find(p => p.id === id);
  if (!by?.choices) return glop.broken(`A board needs a property with choices, and ${collection.name} has none called ${id}`);
  const only = panel.filter?.[id] && [panel.filter[id]].flat(), { found, bar } = narrow(ctx);
  const boards = collection.type === 'task' ? [panel.filter?.board ?? []].flat() : [], all = new Map((boards.length ? boards : [null]).flatMap(b => glop.choices(by, b)).toReversed().map(c => [c.id, c]));
  const columns = [...all.values()].toReversed().filter(c => !only || only.includes(c.id));
  const lost = found.filter(r => !all.has(r.properties[id]));
  glop.shown.set(ctx.key, [...lost, ...columns.flatMap(c => found.filter(r => r.properties[id] === c.id))].map(r => `${ctx.data}/${r.id}`));
  return el('div', {}, bar, lost.map(r => glop.card(ctx, r)), el('div', { class: 'board', style: `--columns:${columns.length}` }, columns.map(c => {
    const rows = found.filter(r => r.properties[id] === c.id);
    return el('section', { key: c.id, class: 'column', 'aria-label': c.name }, el('h3', {}, glop.pill(c.name, c.tone), el('span', { class: 'soft' }, String(rows.length))),
      rows.length ? rows.map(r => glop.card(ctx, r)) : el('p', { class: 'soft' }, `No ${many(one(collection))}`));
  })));
});

add.view('list', ctx => {
  const { found, bar } = narrow(ctx);
  return el('div', {}, ctx.rows.length ? bar : null, none(ctx, found), found.length ? el('ul', { class: 'rows' }, found.map(r => el('li', { key: r.id },
    el('h3', {}, r.detail || r.files || r.activity ? el('a', { href: glop.linkTo(`${ctx.data}/${r.id}`) }, r.name) : r.name), r.about ? el('p', {}, r.about) : null, glop.properties(ctx.collection, r, ctx.panel.card?.properties)))) : null);
});

/* Everything that happened, newest first. */
add.view('log', ctx => {
  const { found, bar } = narrow(ctx, 'Find in activity'), shown = glop.memory(ctx.key).more || 60;
  return el('div', { class: 'log' }, bar, none(ctx, found), glop.log(found.slice(0, shown), true),
    found.length > shown ? el('button', { type: 'button', onclick: () => glop.remember(ctx.key, { more: shown + 100 }) }, 'Show older') : null);
});

/* A list beside the one you are working on. */
add.view('browse', ctx => {
  const { found, bar } = narrow(ctx), at = 'on-' + ctx.panel.id, place = glop.place();
  const record = ctx.rows.find(r => r.id === place[at]) || found[0];
  return el('div', { class: 'browse' },
    el('nav', { class: 'side', 'aria-label': ctx.collection.name }, bar, none(ctx, found), el('ul', {}, found.map(r => el('li', { key: r.id }, el('a', { href: glop.address({ ...place, [at]: r.id, step: keepStep(record, r, place.step), file: null, against: null }), 'aria-current': r === record ? 'true' : null },
      r.cover ? glop.cover(r.cover, 'side:' + r.id) : el('div', { class: 'thumb none' }), el('span', { class: 'name' }, r.name, r.detail?.fork ? icon('fork', `Forked from ${r.detail.fork.parent.name}`) : null),
      r.problems?.length ? glop.pill('Broken', 'red') : r.properties.live ? el('b', { class: 'dot blue beat', role: 'img', 'aria-label': 'Live', title: 'Live' }) : null, r.properties.approved != null ? el('span', { class: 'share-text', title: 'Steps approved' }, Math.round(r.properties.approved * 100) + '%') : null))))),
    record ? glop.detail({ name: ctx.data, collection: ctx.collection, record, link: `${ctx.data}/${record.id}` }, '') : null);
});
/* Moving to another asset stays on the same step when it has one, so alternatives are easy to flick through. */
const keepStep = (from, to, step) => to.detail?.steps.some(s => s.id === (step || (from?.detail && usualStep(from.detail).id))) ? step || usualStep(from.detail).id : null;

/* ---------- one record ---------- */

glop.detail = (found, mark) => el('article', { key: found.link, class: 'detail' + (found.record.detail?.steps ? ' asset' : '') },
  glop.safe('This could not be shown', () => found.record.detail?.steps ? asset(found, mark) : plain(found)));

function plain({ collection, record, link, name }) {
  const linked = (record.links || []).map(l => [l, glop.find(l)]), ctx = { data: name, collection, record };
  return [el('h2', {}, record.name), glop.problems(record.problems),
    record.about ? glop.text(record.about) : null,
    record.files?.length === 1 && collection.type === 'file' ? glop.full(record.files[0], {}, link) : record.files?.length ? glop.shelf(record.files, link) : null,
    linked.length ? el('section', {}, el('h3', {}, 'Assets'), el('div', { class: 'cards small' }, linked.map(([l, f]) => f ? glop.card({ data: f.name, collection: f.collection, panel: { card: { about: false, properties: ['status'] } } }, f.record) : el('p', { class: 'soft', key: l }, `${l.replace('.assets/', ', ')} is not in this project`)))) : null,
    glop.slot('detail', ctx),
    glop.foot(glop.properties(collection, record, collection.type === 'task' ? collection.properties.map(p => p.id) : undefined), dates(record)),
    record.activity ? el('section', { class: 'activity' }, el('h3', {}, 'Activity'), record.activity.length ? glop.log(record.activity) : el('p', { class: 'soft' }, 'Nothing yet.')) : null];
}

const dates = r => r.at ? el('p', { class: 'dates' }, r.created ? el('span', {}, 'Created ', glop.time(r.created, 'full')) : null, el('span', {}, 'Last modified ', glop.time(r.at, 'full'))) : null;

const there = m => m.kind !== 'missing', has = s => s.files.some(there) || s.live.some(there);
/* Open on work in progress, then the furthest step with anything to see. */
const usualStep = d => d.steps.findLast(s => s.live.some(there)) || d.stages.toReversed().map(g => d.steps.find(s => s.stage === g.id && has(s))).find(Boolean) || d.steps[0];
const TONE = { 'needs changes': 'red', changed: 'amber', 'in review': 'amber', ready: 'blue', waiting: 'plain', approved: 'green' };
const tree = parts => { const out = [], put = (p, depth) => { out.push({ ...p, depth }); parts.filter(c => c.parent === p.id && c !== p).forEach(c => put(c, depth + 1)); }; parts.filter(p => !p.parent || !parts.some(q => q.id === p.parent)).forEach(p => put(p, 0)); return out; };
/* The original and everything forked from it, however far back. */
function family(collection, record) {
  const up = r => { const p = r.detail?.fork && collection.records.find(x => x.id === r.detail.fork.parent.id); return p && p !== r ? up(p) : r; }, top = up(record);
  return collection.records.filter(r => r.detail && up(r) === top);
}

function asset({ name, collection, record, link }, mark) {
  const d = record.detail, place = glop.place(), get = k => place[mark + k], to = (change) => glop.address({ ...place, ...Object.fromEntries(Object.entries(change).map(([k, v]) => [mark + k, v])) });
  const step = d.steps.find(s => s.id === get('step')) || usualStep(d), side = get('side') === 'validation' ? 'validation' : 'work', parts = tree(d.parts), stage = d.stages.find(s => s.id === step.stage);
  const label = id => { const s = d.steps.find(s => s.id === id); return s ? `${d.parts.find(p => p.id === s.part).name}, ${d.stages.find(g => g.id === s.stage).name}` : id; };
  const go = s => to({ step: s?.id, file: null, against: null }), ctx = { data: name, collection, record, step };
  return [
    el('header', { class: 'title' }, el('h2', {}, record.name, d.fork ? el('span', { title: glop.forked(record) }, icon('fork', glop.forked(record))) : null),
      el('div', { class: 'switch', role: 'tablist' }, [['work', 'Work'], ['validation', 'Validation']].map(([k, n]) => el('a', { role: 'tab', 'aria-selected': String(side === k), href: to({ side: k === 'work' ? null : k }) }, n)))),
    glop.problems(record.problems),
    el('nav', { class: 'stages', 'aria-label': 'Stages' }, d.stages.map(g => {
      const own = d.steps.filter(s => s.stage === g.id), done = own.filter(s => s.status === 'approved').length, next = own.find(s => s.part === step.part) || own[0];
      const share = own.length ? Math.max(done, own.some(has) ? 0.35 : 0) / own.length * 100 : 0;
      return el(own.length ? 'a' : 'span', { class: 'step ' + (own.some(s => s.status === 'needs changes') ? 'red' : own.length && done === own.length ? 'green' : share ? 'blue' : ''), style: `--share:${share}%`, href: own.length ? go(next) : null, 'aria-current': g.id === step.stage ? 'step' : null, title: own.length ? `${done} of ${own.length} approved` : 'Not planned' }, g.name);
    })),
    el('nav', { class: 'parts', 'aria-label': 'Parts' }, parts.map(p => {
      const s = d.steps.find(s => s.part === p.id && s.stage === step.stage);
      const tone = !s || !has(s) && s.status !== 'approved' ? '' : TONE[s.status] === 'plain' ? 'blue' : TONE[s.status];
      return el(s ? 'a' : 'span', { class: 'step ' + tone, style: `--share:${tone === 'blue' ? 50 : tone ? 100 : 0}%`, href: s ? go(s) : null, 'aria-current': s === step ? 'step' : null, title: s ? named(s.status) : 'Not planned at this stage' }, p.name);
    })),
    step.waiting.length ? el('p', { class: 'notice' }, `Waits for ${step.waiting.map(label).join(' and ')} to be approved.`) : null,
    step.inherited ? el('p', { class: 'notice' }, `Fixed when this was forked from ${d.fork.parent.name}. Fork again at this stage to change it.`) : null,
    side === 'work' ? [work({ name, collection, record, link, step, get, to }), glop.slot('step', ctx)] : validation(step, link, ctx),
    glop.foot(el('div', { class: 'facts' }, glop.pill(named(step.status), TONE[step.status]), step.maker ? `Made by ${step.maker}` : null,
      d.fork ? el('span', {}, 'Forked from ', d.fork.parent.known ? el('a', { href: mark ? glop.linkTo(`${name}/${d.fork.parent.id}`) : browseTo(place, d.fork.parent.id) }, d.fork.parent.name) : d.fork.parent.name, ` at ${d.fork.stageName}`) : null,
      el('span', { class: 'push' }), dates(record))),
    el('details', { class: 'about-stage' }, el('summary', {}, `What ${stage.name} is for`), el('p', {}, stage.goal), el('p', { class: 'soft' }, 'Done when: ' + stage.done)),
    record.activity?.length ? el('section', { class: 'activity' }, el('h3', {}, 'Activity'), glop.log(record.activity.slice(0, 40))) : null];
}
const named = s => s[0].toUpperCase() + s.slice(1);
const browseTo = (place, id) => { const at = Object.keys(place).find(k => k.startsWith('on-')) || 'on-assets'; return glop.address({ ...place, [at]: id, file: null, against: null }); };

function work({ collection, record, link, step, get, to }) {
  const files = [...step.live.map(m => ({ ...m, live: true })), ...step.files], m = files.find(f => (f.live ? 'live:' : '') + f.listed === get('file')) || files[0];
  if (!m) return el('p', { class: 'empty' }, step.status === 'waiting' ? 'Nothing yet.' : 'Ready to start. Nothing has been made yet.');
  const others = family(collection, record).filter(r => r !== record && r.detail.steps.some(s => s.id === step.id && has(s))), against = others.find(r => r.id === get('against'));
  const key = `${link}:${step.id}`, say = glop.memory('say:' + key), theirs = against && (s => [...s.live, ...s.files])(against.detail.steps.find(s => s.id === step.id)), other = theirs && (theirs.find(f => f.kind === m.kind) || theirs[0]);
  const { rows, spots } = remarks(record, link, step, m);
  const pick = spot => glop.remember('say:' + key, { spot, picking: false, focus: 'draft' });
  if (say.spot && say.file === m.listed) spots.push({ id: 'draft', n: '+', spot: say.spot, text: 'Your new comment' });
  return el('div', { class: 'work' + (against ? ' wide' : '') },
    el('div', { class: 'stage-box' },
      files.length > 1 || others.length || m.live ? el('div', { class: 'filebar' }, files.map(f => el('a', { class: 'file', href: to({ file: (f.live ? 'live:' : '') + f.listed }), 'aria-current': f === m ? 'true' : null }, f.live ? el('b', { class: 'dot blue beat' }) : null, f.live ? `Live: ${f.name}` : f.name)),
        el('span', { class: 'push' }), m.live && m.at ? el('span', { class: 'soft' }, 'Changed ', glop.time(m.at)) : null,
        others.length ? el('select', { 'aria-label': 'Compare with', value: against?.id || '', onchange: e => location.hash = to({ against: e.target.value }) }, el('option', { value: '' }, 'Compare with'), others.map(r => el('option', { value: r.id }, r.name))) : null) : null,
      against ? glop.compare(m, other, [record.name, against.name], 'compare:' + key) : glop.full(m, { spots, picking: say.picking, focus: say.focus, onpick: spot => { glop.memory('say:' + key).file = m.listed; pick(spot); }, onspot: id => glop.remember('say:' + key, { focus: id }) }, key + ':' + (m.live ? 'live:' : '') + m.listed),
      m.path ? el('p', { class: 'facts under' }, el('span', {}, m.name), glop.size(m.bytes), el('a', { href: m.path }, 'Open the file')) : null),
    against || m.kind === 'missing' ? null : comments({ record, link, step, m, rows, key, say }));
}

/* ---------- comments: written here, kept in this browser until an agent saves them beside the asset ---------- */

const POINTS = { image: 'Point at a spot', gif: 'Point at a spot', video: 'Point at a spot or moment', sound: 'Point at a moment', '3d': 'Point at a spot' };
const HOW = { image: 'Click a spot, or drag a box.', gif: 'Click a spot, or drag a box.', video: 'Click or drag on the picture, or on the time bar.', sound: 'Click a moment, or drag over a stretch.', '3d': 'Click the surface. Drag still turns it.' };
const drafts = () => glop.lasting.get('drafts', {});
const arrived = (record, x) => { const c = record.detail.comments.find(c => c.id === x.id); return x.answer ? !c || [...(c.replies || []), c.resolved].some(r => r?.at === x.at) : !!c; };
const unsent = link => { const f = glop.find(link); return f?.record.detail ? (drafts()[link] || []).filter(x => !arrived(f.record, x)) : []; };
const keep = (link, rows) => { const all = drafts(); rows.length ? all[link] = rows : delete all[link]; glop.lasting.set('drafts', all); };
const add_ = (link, row) => keep(link, [...unsent(link), row]);
glop.unsent = () => Object.keys(drafts()).map(link => [link, unsent(link)]).filter(([, rows]) => rows.length);

function remarks(record, link, step, m) {
  const mine = unsent(link), saved = record.detail.comments.filter(c => c.step === step.id);
  const rows = [...saved, ...mine.filter(x => !x.answer && x.step === step.id).map(x => ({ ...x, by: 'You', unsent: true }))].map((c, i) => ({ ...c, n: i + 1, waiting: mine.filter(x => x.answer && x.id === c.id) }));
  return { rows, spots: rows.filter(c => c.file.path === m.listed && c.spot).map(c => ({ id: c.id, n: c.n, spot: c.spot, text: c.text, done: !!c.resolved })) };
}
const said = s => [s.time != null ? glop.clock(s.time) + (s.until ? ` to ${glop.clock(s.until)}` : '') : null, s.object, s.box && s.time == null ? (s.box[2] ? 'Area' : 'Spot') : null, s.position && !s.object ? 'Surface' : null].filter(Boolean).join(', ');

function comments({ record, link, step, m, rows, key, say }) {
  const remember = c => glop.remember('say:' + key, c), now = () => new Date().toISOString(), mine = unsent(link);
  const one = c => {
    const old = c.file.path === m.listed && m.sha256 && c.file.sha256 !== m.sha256, focus = say.focus === c.id;
    return el('li', { key: c.id, class: 'comment' + (focus ? ' on' : '') },
      el('button', { type: 'button', class: 'pin' + (focus ? ' on' : '') + (c.resolved ? ' done' : ''), 'aria-label': `Show comment ${c.n}`, onclick: () => { if (c.file.path !== m.listed) { const f = [...step.live, ...step.files].find(f => f.listed === c.file.path); if (f) glop.go({ [glop.place().open === link ? 'o-file' : 'file']: (step.live.includes(f) ? 'live:' : '') + f.listed }); } glop.remember('say:' + key, { focus: focus ? null : c.id }); } }, String(c.n)),
      el('div', {}, el('p', { class: 'soft' }, el('strong', {}, c.by), ' ', glop.time(c.at), c.spot ? ` · ${said(c.spot)}` : null, c.file.path !== m.listed ? ` · ${c.file.path}` : old ? ' · on an earlier file' : null, c.unsent ? [' ', glop.pill('Not sent', 'amber')] : null),
        glop.text(c.text), [...(c.replies || []), ...(c.resolved ? [{ ...c.resolved, done: true }] : [])].map(r => el('div', { class: 'reply' }, el('p', { class: 'soft' }, r.done ? icon('check') : null, el('strong', {}, r.by), r.done ? ' resolved this ' : ' ', glop.time(r.at)), glop.text(r.text))),
        c.waiting.map(x => el('div', { class: 'reply' }, el('p', { class: 'soft' }, el('strong', {}, 'You'), x.answer === 'resolve' ? ' resolved this ' : x.answer === 'reopen' ? ' reopened this ' : ' ', glop.pill('Not sent', 'amber')), glop.text(x.text))),
        say.answering === c.id ? el('form', { class: 'say', onsubmit: e => { e.preventDefault(); const how = e.submitter.value, text = (say.answer || '').trim() || { resolve: 'Looks good.', reopen: 'Not fixed yet.' }[how]; if (!text) return; glop.remember('say:' + key, { answering: null, answer: '' }, true); add_(link, { id: c.id, answer: how, at: now(), text }); } },
          el('textarea', { rows: 2, 'aria-label': 'Reply', value: say.answer || '', oninput: e => glop.remember('say:' + key, { answer: e.target.value }, true) }),
          el('div', { class: 'row' }, el('button', { value: 'reply' }, 'Reply'), c.resolved ? el('button', { value: 'reopen' }, 'Reopen') : el('button', { value: 'resolve' }, 'Resolve'), el('button', { type: 'button', class: 'plain', onclick: () => remember({ answering: null }) }, 'Cancel')))
        : c.unsent ? el('button', { type: 'button', class: 'link', onclick: () => keep(link, mine.filter(x => x.id !== c.id)) }, 'Remove') : el('button', { type: 'button', class: 'link', onclick: () => remember({ answering: c.id }) }, 'Answer')));
  };
  const open = rows.filter(c => !c.resolved), done = rows.filter(c => c.resolved);
  return el('aside', { class: 'comments', 'aria-label': 'Comments' }, el('h3', {}, 'Comments', open.length ? el('span', { class: 'soft' }, `${open.length} open`) : null),
    el('form', { class: 'say', onsubmit: e => {
      e.preventDefault(); const text = (say.text || '').trim(); if (!text || !m.sha256) return;
      const row = { id: 'c-' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36), step: step.id, file: { path: m.listed, sha256: m.sha256 }, ...(say.spot && say.file === m.listed ? { spot: say.spot } : {}), at: now(), text };
      glop.remember('say:' + key, { text: '', spot: null, focus: null, picking: false }, true); add_(link, row);
    } },
      el('textarea', { rows: 3, placeholder: 'What should change?', 'aria-label': 'New comment', value: say.text || '', oninput: e => glop.remember('say:' + key, { text: e.target.value }, true) }),
      el('div', { class: 'row' }, el('button', { class: 'main' }, 'Add comment'),
        say.spot && say.file === m.listed ? el('button', { type: 'button', class: 'chip', title: 'Remove this spot', onclick: () => remember({ spot: null, focus: null }) }, icon('target'), said(say.spot), icon('close'))
        : POINTS[m.kind] ? el('button', { type: 'button', class: 'chip', 'aria-pressed': String(!!say.picking), onclick: () => remember({ picking: !say.picking }) }, icon('target'), POINTS[m.kind]) : null),
      say.picking ? el('p', { class: 'soft' }, HOW[m.kind]) : null),
    mine.length ? el('div', { class: 'send' }, el('span', {}, `${mine.length} not sent`), el('button', { type: 'button', onclick: () => glop.copy([[link, mine]]) }, icon('copy'), 'Copy for your agent')) : null,
    open.length ? el('ol', {}, open.map(one)) : el('p', { class: 'soft' }, 'No open comments on this step.'),
    done.length ? el('details', {}, el('summary', {}, `${done.length} resolved`), el('ol', {}, done.map(one))) : null);
}

/* The page cannot save files, so comments travel as text an agent can hand to comments.py. */
glop.copy = async groups => {
  const text = groups.map(([link, rows]) => { const r = glop.find(link).record; return `Comments on ${r.name}\nSave these with the skill's core/comments.py, then fix each one and resolve it with what changed:\npython core/comments.py "${r.detail.file}" add\n\n\`\`\`json\n${JSON.stringify(rows, null, 1)}\n\`\`\``; }).join('\n\n');
  try { await navigator.clipboard.writeText(text); } catch { const t = el('textarea', { value: text, class: 'away' }); (document.querySelector('dialog[open]') || document.body).append(t); t.select(); document.execCommand('copy'); t.remove(); }
  glop.copied = text; glop.say('Copied. Paste it to your agent.');
};

/* ---------- what was found ---------- */

const OUTCOME = { pass: ['check', 'green', 'Pass'], fail: ['cross', 'red', 'Fail'], open: ['open', 'amber', 'Open'] };
function validation(step, link, ctx) {
  const r = step.report;
  if (!r) return el('p', { class: 'empty' }, has(step) ? 'Nobody has reported on this yet.' : 'Nothing to validate yet.');
  const v = r.review;
  return el('div', { class: 'validation' }, r.current ? null : el('p', { class: 'notice amber' }, 'Something changed after this report, so it no longer counts.'),
    v ? el('section', { class: 'finding' }, el('h3', {}, 'Review'), outcome(v.verdict === 'approved' ? ['check', 'green', 'Approved'] : ['cross', 'red', 'Needs changes'], v.finding), v.evidence.length ? glop.shelf(v.evidence, link + step.id + 'review') : null,
      el('p', { class: 'facts' }, `Reviewed by ${v.by}, ${v.kind === 'person' ? 'a person' : 'an agent'}`)) : el('p', { class: 'notice' }, 'Not reviewed yet.'),
    r.results.map((x, i) => el('section', { key: x.validation + (x.where || ''), class: 'finding' }, el('h3', {}, x.name, x.where ? el('span', { class: 'soft' }, x.where) : null),
      outcome(OUTCOME[x.outcome], x.finding), x.evidence.length ? glop.shelf(x.evidence, `${link}${step.id}${i}`) : null, glop.slot('validation', { ...ctx, result: x }))));
}
const outcome = ([sign, tone, name], finding) => el('div', { class: 'outcome ' + tone }, el('b', { title: name }, icon(sign, name)), glop.text(finding));
});
