/* Comments on a file, all read and written beside it, and on a task, in its Activity. On a file you can point at a spot to say what one is about, and choose a pin to go to its comment.
   They are kept in this browser until an agent saves them in the project. */
glop.extend((add, glop) => {
'use strict';
const { el, icon } = glop;

/* ---------- where they are kept ---------- */

const drafts = () => glop.lasting.get('drafts', {});
/* Nothing counts as arrived while the saved comments cannot be read, so what you wrote stays here until they can. */
const arrived = (record, x) => { if (record.detail.commentsUnknown) return false; const c = record.detail.comments.find(c => c.id === x.id); return x.answer ? !c || [...(c.replies || []), c.resolved].some(r => r?.at === x.at) : !!c; };
const unsent = link => { const f = glop.find(link); return f && glop.typeOf(f.record).opens && f.record.detail?.file ? (drafts()[link] || []).filter(x => !arrived(f.record, x)) : []; };
const keep = (link, rows) => { const all = drafts(); rows.length ? all[link] = rows : delete all[link]; glop.lasting.set('drafts', all); };
const add_ = (link, row) => keep(link, [...unsent(link), row]);
glop.unsent = () => Object.keys(drafts()).map(link => [link, unsent(link)]).filter(([, rows]) => rows.length);

/* ---------- where they are written ---------- */

const now = () => new Date().toISOString();
/* Enter sends, Shift and Enter starts a new line. */
const keys = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); e.target.form.requestSubmit(); } };
/* A box to write in. `write` keeps the words until they are sent. The box notes what it holds, so sending empties it. */
const writing = (label, value, write, more) => el('textarea', { rows: 2, 'aria-label': label, value, onkeydown: keys, oninput: e => { e.target._value = e.target.value; write(e.target.value); }, ...more });
const sending = (n, copy) => n ? el('div', { class: 'send' }, el('span', {}, `${n} not sent`), el('button', { type: 'button', onclick: copy }, icon('copy'), 'Copy for agent')) : null;

/* The box for a new comment. What you write stays in it, by its name, until you add it. */
glop.commentBox = (at, add) => {
  const send = () => { const text = (glop.memory(at).text || '').trim(); if (!text) return; glop.remember(at, { text: '' }, true); add(text, now()); };
  return el('form', { class: 'say', onsubmit: e => { e.preventDefault(); send(); } }, writing('Write a comment', glop.memory(at).text || '', text => glop.remember(at, { text }, true), { placeholder: 'Write a comment' }), el('div', { class: 'row' }, el('button', {}, 'Add comment')));
};

/* What stands above the log of a task: a box for a new comment, and what is not sent yet. The log then starts with those. */
glop.journal = (link, collection, record) => {
  const mine = unsent(link), all = collection.properties.find(p => p.id === 'status').choices;
  /* Its id is when it was written and something no other has, as glop.py makes it. */
  const add = (text, time) => add_(link, { id: `${time.slice(0, 19).replace(/[-:]/g, '').replace('T', '-')}-${Math.random().toString(36).slice(2, 10)}`, at: time, text, status: record.status.id });
  return {
    top: el('div', { class: 'journal' }, glop.commentBox('say:' + link, add), sending(mine.length, () => glop.copy([[link, mine]]))),
    events: [...mine.map(x => { const status = all.find(c => c.id === x.status); return { id: x.id, name: 'Comment', at: x.at, about: x.text, status, tone: status?.tone, properties: { kind: 'comment', by: 'You' }, remove: () => keep(link, mine.filter(o => o !== x)) }; }).reverse(), ...record.activity],
  };
};

/* ---------- on a file ---------- */

/* What is needed to show and change some comments of an asset. `about` picks them, and `step` is the one a new comment is on. Look dev passes its own, kept in memory. */
glop.remarks = (link, record, about, step) => {
  const all = unsent(link), rows = [...record.detail.comments, ...all.filter(x => !x.answer)].filter(about).map(c => record.detail.comments.includes(c) ? c : { ...c, by: 'You', unsent: true, mine: true }).sort((a, b) => !!a.resolved - !!b.resolved), mine = all.filter(x => rows.some(c => c.id === x.id));
  return {
    rows: rows.map((c, i) => ({ ...c, n: i + 1, waiting: mine.filter(x => x.answer && x.id === c.id) })),
    add: row => add_(link, { id: 'c-' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36), step: step.id, status: step.status, ...row }),
    answer: row => add_(link, { ...row, status: step.status }), remove: id => keep(link, all.filter(x => x.id !== id)),
    unsent: mine.length, copy: () => glop.copy([[link, mine]]),
  };
};
/* `clips` are the animations of the model it is on. With only one, there is no need to say which. */
const said = (s, clips = []) => [s.time != null ? glop.clock(s.time) + (s.until ? ` to ${glop.clock(s.until)}` : '') + (s.clip && clips.some(c => c !== s.clip) ? ` of ${s.clip}` : '') : null, s.object, s.box && s.time == null ? (s.box[2] ? 'Region' : 'Spot') : null, s.position && !s.object ? 'Surface' : null].filter(Boolean).join(', ');
const HOW = { image: 'Click a spot or drag a box.', gif: 'Click a spot or drag a box.', video: 'Click or drag on the frame, or mark the time bar.', sound: 'Click a moment or drag across a range.', '3d': 'Click a point on the surface. Dragging still rotates the model.' };
const MISSED = { '3d': 'Missed the model. Click on its surface.' };

/* ---------- how they look ---------- */

/* Comments with no file to be beside. Each says which file it was about, and can be answered or removed. */
glop.loose = (notes, key) => notes.rows.length ? glop.talk(notes, {}, key, [], { shown: true, show() {} }).body() : null;
/* Everything one file's viewer needs for its comments: its pins, what the hint says while you point, and what is beside it. `shown` says whether they are open there, and `show` opens them. */
glop.talk = (notes, m, key, clips, { shown, show }) => {
  const at = 'say:' + key, say = glop.memory(at), set = (change, quiet) => glop.remember(at, change, quiet);
  const here = c => c.file.path === m.listed, picking = shown && !!say.picking, focus = shown ? say.focus : null, spot = say.spot;
  const quiet = { picking: false, missed: false }, rest = { ...quiet, focus: null, answering: null };
  /* Each comment keeps the reply you are writing to it until you send or cancel it, and its box stays open. */
  const reply = id => say.answers?.[id] || '', write = (id, text, open, quiet) => set({ answers: { ...say.answers, [id]: text }, answering: open ? id : null }, quiet);
  /* Leaving a new comment with nothing written lets go of its spot too. */
  const away = () => ({ ...rest, ...(say.text || '').trim() ? {} : { spot: null } });
  /* What you chose or pointed at is brought into view beside the file. */
  const reveal = id => setTimeout(() => { const own = [...document.querySelectorAll('.full')].findLast(n => n._key === key), n = own?.querySelector(id === 'draft' ? '.say textarea' : '.comment.on'); if (id === 'draft') n?.focus({ preventScroll: true }); n?.scrollIntoView({ block: 'nearest' }); });
  const choose = id => { if (focus === id) return set(away()); set({ ...id === 'draft' ? rest : away(), focus: id }, true); show(); reveal(id); };
  const send = () => { const text = (say.text || '').trim(); if (!text) return; set({ ...rest, text: '', spot: null }, true); notes.add({ file: { path: m.listed, sha256: m.sha256 }, ...(spot ? { spot } : {}), at: now(), text }); };

  /* The button that points at a spot. Once it holds one it says so, joined with an X that lets go of it. */
  const point = () => {
    const held = spot && said(spot, clips), label = spot ? 'Point at another spot' : 'Point at a spot';
    const button = el('button', { type: 'button', class: held ? null : 'square', 'aria-pressed': String(picking), 'aria-label': held ? `${held}, ${label.replace('P', 'p')}` : label, title: picking ? 'Stop pointing (Esc)' : label, onclick: () => set(picking ? quiet : { ...rest, picking: true }) }, icon('target'), held ? el('span', {}, held) : null);
    return held ? glop.joined(button, el('button', { type: 'button', title: 'Clear spot', 'aria-label': 'Clear spot', onclick: () => { set({ ...rest, spot: null }); reveal('draft'); } }, icon('close'))) : button;
  };
  const words = c => {
    const old = here(c) && m.sha256 && c.file.sha256 !== m.sha256;
    return el('div', {}, el('p', { class: 'soft' }, el('strong', {}, glop.user(c.by)), ' ', glop.time(c.at), c.spot ? ` · ${said(c.spot, clips)}` : null, !here(c) ? ` · ${c.file.path}` : old ? ' · earlier file' : null, c.unsent ? [' ', glop.status('Not sent', 'amber')] : null),
      glop.text(c.text), [...(c.replies || []), ...(c.resolved ? [{ ...c.resolved, done: true }] : [])].map(r => el('div', { class: 'reply' }, el('p', { class: 'soft' }, r.done ? icon('check') : null, el('strong', {}, glop.user(r.by)), r.done ? ' resolved this ' : ' ', glop.time(r.at)), glop.text(r.text))),
      (c.waiting || []).map(x => el('div', { class: 'reply' }, el('p', { class: 'soft' }, el('strong', {}, 'You'), x.answer === 'resolve' ? ' resolved this ' : x.answer === 'reopen' ? ' reopened this ' : ' ', glop.status('Not sent', 'amber')), glop.text(x.text))),
      say.answering === c.id || reply(c.id).trim() ? el('form', { class: 'say', onsubmit: e => { e.preventDefault(); const how = e.submitter?.value || 'reply', text = reply(c.id).trim() || { resolve: 'Resolved.', reopen: 'Reopened.' }[how]; if (!text) return; write(c.id, '', false, true); notes.answer({ id: c.id, answer: how, at: now(), text }); } },
        writing('Reply', reply(c.id), text => write(c.id, text, true, true)), el('div', { class: 'row' }, el('button', { value: 'reply' }, 'Reply'), c.resolved ? el('button', { value: 'reopen' }, 'Reopen') : el('button', { value: 'resolve' }, 'Resolve'), el('button', { type: 'button', class: 'plain', onclick: () => write(c.id, '') }, 'Cancel')))
      : c.mine ? el('button', { type: 'button', class: 'link', onclick: () => { set(rest, true); notes.remove(c.id); } }, 'Remove') : el('button', { type: 'button', class: 'link', onclick: () => set({ answering: c.id }) }, 'Reply'));
  };
  const line = c => el('li', { key: c.id, class: 'comment' + (focus === c.id ? ' on' : '') },
    el('button', { type: 'button', class: 'pin' + (focus === c.id ? ' on' : '') + (c.resolved ? ' done' : ''), 'aria-label': `Show comment ${c.n}`, onclick: () => choose(c.id) }, String(c.n)), words(c));

  const open = notes.rows.filter(c => !c.resolved), done = notes.rows.filter(c => c.resolved);
  return {
    open: open.length, hint: !picking ? null : say.missed && MISSED[m.kind] || HOW[m.kind], leave: () => set(away(), true),
    /* What Escape lets go of: pointing first, then the comment you chose, then the spot of a new one. */
    onshut: picking ? () => set(quiet) : focus && focus !== 'draft' ? () => set(rest) : shown && spot ? () => set({ ...rest, spot: null }) : null,
    state: {
      /* A resolved comment leaves the file. Choosing it in the list brings its pin back while it is chosen. */
      spots: [...notes.rows.filter(c => c.spot && here(c) && (!c.resolved || focus === c.id)).map(c => ({ id: c.id, n: c.n, spot: c.spot, text: c.text, done: !!c.resolved })), ...spot ? [{ id: 'draft', n: '+', spot, text: 'New comment' }] : []],
      picking, focus, onpick: spot => { set({ ...rest, spot, focus: 'draft' }); reveal('draft'); }, onmiss: () => set({ missed: true }), onspot: choose,
    },
    body: () => el('div', { class: 'remarks' },
      !m.sha256 ? null : el('form', { class: 'say', onsubmit: e => { e.preventDefault(); send(); } },
        writing(`Comment on ${spot ? said(spot, clips) : 'the whole file'}`, say.text || '', text => set({ text }, true), { placeholder: `Comment on ${spot ? 'this spot' : 'the whole file'}` }),
        el('div', { class: 'row' }, HOW[m.kind] ? point() : null, el('span', { class: 'push' }), el('button', { class: 'main', 'aria-label': 'Add comment' }, 'Add'))),
      sending(notes.unsent, notes.copy),
      open.length ? el('ol', {}, open.map(line)) : el('p', { class: 'soft' }, 'No open comments.'),
      done.length ? el('details', { open: done.some(c => c.id === focus) }, el('summary', {}, `${done.length} resolved`), el('ol', {}, done.map(line))) : null),
  };
};

/* The page cannot save files, so comments travel as text an agent can hand to `glop paste`. */
glop.copy = async groups => {
  const text = ['Save these comments first, by giving this whole text to glop in the skill\'s core folder:\npython core/glop.py paste < copied.txt', ...groups.map(([link, rows]) => {
    const r = glop.find(link).record, asset = glop.staged(r), id = asset ? link.replace('.assets/', '.').replace(/~\d+$/, '') : r.id;
    const next = asset ? `Fix each one and resolve it with what changed:\npython core/glop.py resolve ${id} ID "What changed" --by NAME` : `Act on them, then add a comment saying what you did:\npython core/glop.py comment ${id} "What you did" --by NAME`;
    return `Comments on ${asset ? '' : 'task '}${r.name}\n${next}\n\n\`\`\`json\n${JSON.stringify({ [asset ? 'asset' : 'task']: id, comments: rows }, null, 1)}\n\`\`\``;
  })].join('\n\n');
  try { await navigator.clipboard.writeText(text); } catch { const t = el('textarea', { value: text, class: 'away' }); (document.querySelector('dialog[open]') || document.body).append(t); t.select(); document.execCommand('copy'); t.remove(); }
  glop.copied = text; glop.say('Copied for your agent.');
};
});
