/* Comments on a task, an epic or an asset, read and answered in its Activity, and those on a file also beside it, where you can point at a spot to say what one is about and choose a pin to go to its comment.
   They are kept in this browser until an agent saves them in the project. */
glop.extend((add, glop) => {
'use strict';
const { el, icon } = glop;

/* ---------- where they are kept ---------- */

const drafts = () => glop.lasting.get('drafts', {});
/* Both what is saved and what is not sent yet, as comment.schema.json has it. The words of a saved one are in the activity of its record. */
const saved = record => (record.activity || []).filter(e => e.comment).map(e => ({ id: e.comment, at: e.at, who: e.properties.by && e.properties, text: e.about, files: e.files, about: e.on, answers: e.answers, resolved: e.resolved, status: e.status })).reverse();
const unsent = link => { const r = glop.find(link)?.record; if (!r || !glop.typeOf(r).comments || !r.detail?.file || !drafts()[link]) return []; const there = new Set(saved(r).map(c => c.id)); return drafts()[link].filter(x => !there.has(x.id)); };
const keep = (link, rows) => { const all = drafts(); rows.length ? all[link] = rows : delete all[link]; glop.lasting.set('drafts', all); };
glop.unsent = () => Object.keys(drafts()).map(link => [link, unsent(link)]).filter(([, rows]) => rows.length);
glop.unsent.count = () => glop.unsent().reduce((n, [, rows]) => n + rows.length, 0);

/* Every comment on a record with its `replies`, oldest first. The last saved answer that says so decides whether it is `resolved`. */
const threads = (link, record) => {
  const step = id => record.detail.steps?.find(s => s.id === id), all = glop.find(link)?.collection.properties.find(p => p.id === 'status')?.choices || [];
  const mine = unsent(link).map(x => ({ ...x, who: { by: 'You' }, unsent: true, status: (x.about ? glop.workflow() : all).find(s => s.id === x.status) })), rows = [...saved(record), ...mine];
  return rows.filter(c => !c.answers).map(c => { const replies = rows.filter(r => r.answers === c.id).sort((a, b) => Date.parse(a.at) - Date.parse(b.at)); return { ...c, replies, resolved: !!replies.findLast(r => !r.unsent && r.resolved != null)?.resolved, stands: c.about ? step(c.about.step)?.status : record.status.id }; });
};
/* What is needed to show and change the comments on a record, or only those on one file of a `step`. Look dev passes its own, kept in memory. */
glop.commentsOn = (link, record, step, m) => {
  /* An ID is when it was written and something no other has, as comments.py makes it. */
  const write = row => { const at = new Date().toISOString(), id = `${at.slice(0, 19).replace(/[-:]/g, '').replace('T', '-')}-${Math.random().toString(36).slice(2, 10)}`; keep(link, [...unsent(link), JSON.parse(JSON.stringify({ id, at, ...row }))]); };
  return {
    at: link, rows: threads(link, record).filter(c => !step || c.about?.step === step.id && c.about.path === m.listed),
    add: (text, spot) => write({ text, status: step ? step.status : record.status.id, about: step ? { step: step.id, path: m.listed, sha256: m.sha256, spot } : undefined }),
    answer: record.detail.file && ((c, how, text) => write({ text: text || undefined, status: c.stands, answers: c.id, resolved: { resolve: true, reopen: false }[how] })),
    remove: id => keep(link, unsent(link).filter(x => x.id !== id)),
    where: c => glop.commentedFile(link, record, c),
  };
};

/* ---------- where they are written ---------- */

/* Enter sends, Shift and Enter starts a new line. */
const keys = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); e.target.form.requestSubmit(); } };
/* A box to write in. `write` keeps the words until they are sent. The box notes what it holds, so sending empties it. */
const writing = (label, value, write, more) => el('textarea', { rows: 2, 'aria-label': label, value, onkeydown: keys, oninput: e => { e.target._value = e.target.value; write(e.target.value); }, ...more });
/* One button takes everything that is not sent, wherever it was written. It is there while some of it was written here. */
const sending = rows => rows.some(c => c.unsent || c.replies.some(r => r.unsent)) ? (n => n ? el('div', { class: 'send' }, el('span', {}, `${n} not sent`), el('button', { type: 'button', onclick: glop.copy }, icon('copy'), 'Copy for agent')) : null)(glop.unsent.count()) : null;

/* The box for a new comment. What you write stays in it, by its name, until you add it. */
glop.commentBox = (at, add) => {
  const send = () => { const text = (glop.memory(at).text || '').trim(); if (!text) return; glop.remember(at, { text: '' }, true); add(text); };
  return el('form', { class: 'say', onsubmit: e => { e.preventDefault(); send(); } }, writing('Write a comment', glop.memory(at).text || '', text => glop.remember(at, { text }, true), { placeholder: 'Write a comment' }), el('div', { class: 'row' }, el('button', {}, 'Add comment')));
};

/* The Activity of a record that can be commented on: a box for a new comment at its top, then what happened. Each comment stands in it with its replies. */
glop.journal = (link, record) => {
  const notes = glop.commentsOn(link, record);
  return {
    top: record.detail.file ? el('div', { class: 'journal' }, glop.commentBox('say:' + link, text => notes.add(text)), sending(notes.rows)) : null,
    events: [...notes.rows.map(c => ({ id: c.id, at: c.at, status: c.status, tone: c.status?.tone, draw: () => glop.comment(notes, c) })), ...record.activity.filter(e => !e.comment)].sort((a, b) => Date.parse(b.at) - Date.parse(a.at)),
  };
};

/* ---------- on a file ---------- */

/* `clips` are the animations of the model it is on. With only one, there is no need to say which. */
const said = (s, clips = []) => [s.time != null ? glop.clock(s.time) + (s.until ? ` to ${glop.clock(s.until)}` : '') + (s.clip && clips.some(c => c !== s.clip) ? ` of ${s.clip}` : '') : null, s.object, s.box && s.time == null ? (s.box[2] ? 'Region' : 'Spot') : null, s.position && !s.object ? 'Surface' : null].filter(Boolean).join(', ');
const HOW = { image: 'Click a spot or drag a box.', gif: 'Click a spot or drag a box.', video: 'Click or drag on the frame, or mark the time bar.', sound: 'Click a moment or drag across a range.', '3d': 'Click a point on the surface. Dragging still rotates the model.' };
const MISSED = { '3d': 'Missed the model. Click on its surface.' };

/* ---------- how they look ---------- */

/* One comment, the same in Activity and beside its file: who wrote it, the words, then the small facts and what you can do, and its replies under it. In Activity one about a file names it, and that opens the file at the spot. Each keeps the reply you are writing to it until you send or cancel it, in both places at once. `file` is the one it is beside. */
glop.comment = (notes, c, file, clips) => {
  const at = `reply:${notes.at}/${c.id}`, mine = glop.memory(at), write = (text, open, quiet) => glop.remember(at, { text, open }, quiet), can = notes.answer && !c.unsent;
  const old = file?.sha256 && c.about && c.about.sha256 !== file.sha256, spot = c.about?.spot && said(c.about.spot, clips), on = c.about && !file ? notes.where(c) : null;
  const words = (r, does) => [el('strong', {}, r.who ? glop.user(r.who) : 'Comment', does), r.text ? glop.text(r.text) : null, r.files?.length ? glop.shelf(r.files, r.id) : null];
  const facts = (r, ...first) => el('p', { class: 'quiet' }, first, el('span', {}, glop.time(r.at), r.who && glop.eventInfo(r.who)), r.unsent ? glop.status('Not sent', 'amber') : null), take = r => r.unsent ? el('button', { type: 'button', class: 'link', onclick: () => notes.remove(r.id) }, 'Remove') : null;
  return el('div', { class: 'said-here' }, words(c), facts(c, on, spot ? el('span', {}, spot) : null, old ? el('span', {}, 'Earlier file') : null), take(c),
    c.replies.map(r => el('div', { key: r.id, class: 'reply' }, words(r, r.resolved == null ? null : r.resolved ? ' resolved this' : ' reopened this'), facts(r), take(r))),
    !can ? null : mine.open || mine.text?.trim() ? el('form', { class: 'say', onsubmit: e => { e.preventDefault(); const how = e.submitter?.value || 'reply', text = (glop.memory(at).text || '').trim(); if (!text && how === 'reply') return; write('', false, true); notes.answer(c, how, text); } },
      writing('Reply', mine.text || '', text => write(text, true, true)), el('div', { class: 'row' }, el('button', { value: 'reply' }, 'Reply'), c.resolved ? el('button', { value: 'reopen' }, 'Reopen') : el('button', { value: 'resolve' }, 'Resolve'), el('button', { type: 'button', class: 'plain', onclick: () => write('', false) }, 'Cancel')))
      : el('button', { type: 'button', class: 'link', onclick: () => write('', true) }, 'Reply'));
};
/* Everything one file's viewer needs for its comments: its pins, what the hint says while you point, and what is beside it. `shown` says whether they are open there, and `show` opens them. */
glop.talk = (notes, m, key, clips, { shown, show }) => {
  const rows = notes.rows.toSorted((a, b) => a.resolved - b.resolved).map((c, i) => ({ ...c, n: i + 1 })), at = 'say:' + key, say = glop.memory(at), set = (change, quiet) => glop.remember(at, change, quiet);
  const picking = shown && !!say.picking, focus = shown ? say.focus : null, spot = say.spot;
  const quiet = { picking: false, missed: false }, rest = { ...quiet, focus: null };
  /* Leaving a new comment with nothing written lets go of its spot too. */
  const away = () => ({ ...rest, ...(say.text || '').trim() ? {} : { spot: null } });
  /* What you chose or pointed at is brought into view beside the file. */
  const reveal = id => setTimeout(() => { const own = [...document.querySelectorAll('.full')].findLast(n => n._key === key), n = own?.querySelector(id === 'draft' ? '.say textarea' : '.comment.on'); if (id === 'draft') n?.focus({ preventScroll: true }); n?.scrollIntoView({ block: 'nearest' }); });
  const choose = id => { if (focus === id) return set(away()); set({ ...id === 'draft' ? rest : away(), focus: id }, true); show(); reveal(id); };
  const send = () => { const text = (say.text || '').trim(); if (!text) return; set({ ...rest, text: '', spot: null }, true); notes.add(text, spot || undefined); };

  /* The button that points at a spot. Once it holds one it says so, joined with an X that lets go of it. */
  const point = () => {
    const held = spot && said(spot, clips), label = spot ? 'Point at another spot' : 'Point at a spot';
    const button = el('button', { type: 'button', class: held ? null : 'square', 'aria-pressed': String(picking), 'aria-label': held ? `${held}, ${label.replace('P', 'p')}` : label, title: picking ? 'Stop pointing (Esc)' : label, onclick: () => set(picking ? quiet : { ...rest, picking: true }) }, icon('target'), held ? el('span', {}, held) : null);
    return held ? glop.joined(button, el('button', { type: 'button', title: 'Clear spot', 'aria-label': 'Clear spot', onclick: () => { set({ ...rest, spot: null }); reveal('draft'); } }, icon('close'))) : button;
  };
  const line = c => el('li', { key: c.id, class: 'comment' + (focus === c.id ? ' on' : '') },
    el('button', { type: 'button', class: 'pin' + (focus === c.id ? ' on' : '') + (c.resolved ? ' done' : ''), 'aria-label': `Show comment ${c.n}`, 'aria-current': focus === c.id ? 'true' : null, onclick: () => choose(c.id) }, String(c.n)), glop.comment(notes, c, m, clips));

  const open = rows.filter(c => !c.resolved), done = rows.filter(c => c.resolved);
  return {
    open: open.length, hint: !picking ? null : say.missed && MISSED[m.kind] || HOW[m.kind], leave: () => set(away(), true),
    /* What Escape lets go of: pointing first, then the comment you chose, then the spot of a new one. */
    onshut: picking ? () => set(quiet) : focus && focus !== 'draft' ? () => set(rest) : shown && spot ? () => set({ ...rest, spot: null }) : null,
    state: {
      /* A resolved comment leaves the file. Choosing it in the list brings its pin back while it is chosen. */
      spots: [...rows.filter(c => c.about.spot && (!c.resolved || focus === c.id)).map(c => ({ id: c.id, n: c.n, spot: c.about.spot, text: c.text, done: c.resolved })), ...spot ? [{ id: 'draft', n: '+', spot, text: 'New comment' }] : []],
      picking, focus, onpick: spot => { set({ ...rest, spot, focus: 'draft' }); reveal('draft'); }, onmiss: () => set({ missed: true }), onspot: choose,
    },
    body: () => el('div', { class: 'remarks' },
      !m.sha256 ? null : el('form', { class: 'say', onsubmit: e => { e.preventDefault(); send(); } },
        writing(`Comment on ${spot ? said(spot, clips) : 'the whole file'}`, say.text || '', text => set({ text }, true), { placeholder: `Comment on ${spot ? 'this spot' : 'the whole file'}` }),
        el('div', { class: 'row' }, HOW[m.kind] ? point() : null, el('span', { class: 'push' }), el('button', { class: 'main', 'aria-label': 'Add comment' }, 'Add'))),
      sending(rows),
      open.length ? el('ol', {}, open.map(line)) : el('p', { class: 'soft' }, 'No open comments.'),
      done.length ? el('details', { open: done.some(c => c.id === focus) }, el('summary', {}, `${done.length} resolved`), el('ol', {}, done.map(line))) : null),
  };
};

/* The page cannot save files, so comments travel as text an agent can hand to `glop paste`: everything that is not sent yet. */
glop.copy = async () => {
  const text = ['Save these comments first, by putting this whole text in a file and giving that to glop in the skill\'s core folder:\npython core/glop.py paste copied.txt\nAdd --by with the name of whoever wrote them, if you know it.', ...glop.unsent().map(([link, rows]) => {
    const { name, detail } = glop.find(link).record, own = link.replace(/~\d+$/, '');
    const twins = own !== link || glop.find(`${own}~2`)?.record;  // two assets with one ID, so only the folder says which
    const id = twins ? detail.file.replace(/\/?asset\.json$/, '') || '.' : own.replace(/^tasks\//, '').replace('.assets/', '.');
    return `Comments on ${name}\nAct on each one, then resolve it with what changed:\npython core/glop.py resolve ${twins ? `"${id}"` : id} ID "What changed" --by NAME\n\n\`\`\`json\n${JSON.stringify({ on: id, comments: rows }, null, 1)}\n\`\`\``;
  })].join('\n\n');
  try { await navigator.clipboard.writeText(text); } catch { const t = el('textarea', { value: text, class: 'away' }); (document.querySelector('dialog[open]') || document.body).append(t); t.select(); document.execCommand('copy'); t.remove(); }
  glop.copied = text; glop.say('Copied for your agent.');
};
});
