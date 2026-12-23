/* Comments on a file. Point at a spot and write, choose a pin to read, answer or remove. The list below the file is optional.
   They are kept in this browser until an agent saves them beside the asset. */
glop.extend((add, glop) => {
'use strict';
const { el, icon } = glop;

/* ---------- where they are kept ---------- */

const drafts = () => glop.lasting.get('drafts', {});
const arrived = (record, x) => { const c = record.detail.comments.find(c => c.id === x.id); return x.answer ? !c || [...(c.replies || []), c.resolved].some(r => r?.at === x.at) : !!c; };
const unsent = link => { const f = glop.find(link); return f?.record.detail ? (drafts()[link] || []).filter(x => !arrived(f.record, x)) : []; };
const keep = (link, rows) => { const all = drafts(); rows.length ? all[link] = rows : delete all[link]; glop.lasting.set('drafts', all); };
const add_ = (link, row) => keep(link, [...unsent(link), row]);
glop.unsent = () => Object.keys(drafts()).map(link => [link, unsent(link)]).filter(([, rows]) => rows.length);


/* What the viewer needs to show and change the comments on one file of a step. `about` says whether a path is that file. Look dev passes its own, kept in memory. */
glop.remarks = (link, record, step, about) => {
  const all = unsent(link), rows = [...record.detail.comments, ...all.filter(x => !x.answer)].filter(c => c.step === step.id && about(c.file.path)).map(c => record.detail.comments.includes(c) ? c : { ...c, by: 'You', unsent: true, mine: true }).sort((a, b) => !!a.resolved - !!b.resolved), mine = all.filter(x => rows.some(c => c.id === x.id));
  return {
    rows: rows.map((c, i) => ({ ...c, n: i + 1, waiting: mine.filter(x => x.answer && x.id === c.id) })),
    add: row => add_(link, { id: 'c-' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36), step: step.id, ...row }),
    answer: row => add_(link, row), remove: id => keep(link, all.filter(x => x.id !== id)),
    unsent: mine.length, copy: () => glop.copy([[link, mine]]),
  };
};
/* `clips` are the animations of the model it is on. With only one, there is no need to say which. */
const said = (s, clips = []) => [s.time != null ? glop.clock(s.time) + (s.until ? ` to ${glop.clock(s.until)}` : '') + (s.clip && clips.some(c => c !== s.clip) ? ` of ${s.clip}` : '') : null, s.object, s.box && s.time == null ? (s.box[2] ? 'Region' : 'Spot') : null, s.position && !s.object ? 'Surface' : null].filter(Boolean).join(', ');
const HOW = { image: 'Click a spot or drag a box.', gif: 'Click a spot or drag a box.', video: 'Click or drag on the frame, or mark the time bar.', sound: 'Click a moment or drag across a range.', '3d': 'Click a point on the surface. Dragging still rotates the model.' };

/* ---------- how they look ---------- */

/* A click anywhere else puts an open bubble away, whatever kind of file it is on. Turning a model, scrubbing and playing do not. */
let pressed;
addEventListener('pointerdown', e => { pressed = [e.clientX, e.clientY]; }, true);
addEventListener('pointerup', e => {
  if (!pressed || Math.hypot(e.clientX - pressed[0], e.clientY - pressed[1]) > 4 ) return;
  const row = e.target.closest?.('.record .end'), card = row ? row.closest('.record').querySelector('.full') : e.target.closest?.('.full'), busy = e.target.closest?.('.bubble, .pin, :is(.full, .end) :is(button, a, input, select)');  // the buttons of a file can sit in the row above it
  document.querySelectorAll('.bubble').forEach(b => { if (!busy || b.closest('.full') !== card) b.onclose(); });
}, true);
/* Everything one file's viewer draws for its comments: pins, the bubble at a pin, the list, and what the buttons do. */
glop.talk = (notes, m, key, clips) => {
  const at = 'say:' + key, say = glop.memory(at), set = (change, quiet) => glop.remember(at, change, quiet), now = () => new Date().toISOString();
  const pane = 'list:' + key, listed = !!glop.memory(pane).open, here = c => c.file.path === m.listed;
  const rest = { focus: null, picking: false, answering: null, answer: '' };
  /* Leaving a new comment with nothing written drops its pin too. */
  const away = () => ({ ...rest, ...(say.note || '').trim() ? {} : { spot: null } }), shut = () => set(away());
  /* The chosen comment is brought into view, in its bubble or in the list. */
  const reveal = id => setTimeout(() => { const b = [...document.querySelectorAll('.bubble, .comment.on')].findLast(n => n._key === id || n._key === 'bubble:' + id); b?.querySelector('textarea')?.focus({ preventScroll: true }); b?.scrollIntoView({ block: 'nearest' }); });
  const send = (text, spot, done) => { if (!text?.trim()) return; set(done, true); notes.add({ file: { path: m.listed, sha256: m.sha256 }, ...(spot ? { spot } : {}), at: now(), text: text.trim() }); };
  /* Enter sends, Shift and Enter starts a new line. */
  const keys = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); e.target.form.requestSubmit(); } };
  const box = (label, name, rows = 2, more) => el('textarea', { rows, 'aria-label': label, value: say[name] || '', onkeydown: keys, oninput: e => set({ [name]: e.target.value }, true), ...more });

  const words = c => {
    const old = here(c) && m.sha256 && c.file.sha256 !== m.sha256;
    return el('div', {}, el('p', { class: 'soft' }, el('strong', {}, c.by), ' ', glop.time(c.at), c.spot ? ` · ${said(c.spot, clips)}` : null, !here(c) ? ` · ${c.file.path}` : old ? ' · earlier file' : null, c.unsent ? [' ', glop.status('Not sent', 'amber')] : null),
      glop.text(c.text), [...(c.replies || []), ...(c.resolved ? [{ ...c.resolved, done: true }] : [])].map(r => el('div', { class: 'reply' }, el('p', { class: 'soft' }, r.done ? icon('check') : null, el('strong', {}, r.by), r.done ? ' resolved this ' : ' ', glop.time(r.at)), glop.text(r.text))),
      (c.waiting || []).map(x => el('div', { class: 'reply' }, el('p', { class: 'soft' }, el('strong', {}, 'You'), x.answer === 'resolve' ? ' resolved this ' : x.answer === 'reopen' ? ' reopened this ' : ' ', glop.status('Not sent', 'amber')), glop.text(x.text))),
      say.answering === c.id ? el('form', { class: 'say', onsubmit: e => { e.preventDefault(); const how = e.submitter?.value || 'reply', text = (say.answer || '').trim() || { resolve: 'Resolved.', reopen: 'Reopened.' }[how]; if (!text) return; set({ answering: null, answer: '' }, true); notes.answer({ id: c.id, answer: how, at: now(), text }); } },
        box('Reply', 'answer'), el('div', { class: 'row' }, el('button', { value: 'reply' }, 'Reply'), c.resolved ? el('button', { value: 'reopen' }, 'Reopen') : el('button', { value: 'resolve' }, 'Resolve'), el('button', { type: 'button', class: 'plain', onclick: () => set({ answering: null }) }, 'Cancel')))
      : c.mine ? el('button', { type: 'button', class: 'link', onclick: () => { set(rest, true); notes.remove(c.id); } }, 'Remove') : el('button', { type: 'button', class: 'link', onclick: () => set({ answering: c.id }) }, 'Reply'));
  };
  const line = c => el('li', { key: c.id, class: 'comment' + (say.focus === c.id ? ' on' : '') },
    el('button', { type: 'button', class: 'pin' + (say.focus === c.id ? ' on' : '') + (c.resolved ? ' done' : ''), 'aria-label': `Show comment ${c.n}`, onclick: () => set({ ...away(), focus: say.focus === c.id ? null : c.id }) }, String(c.n)), words(c));

  const chosen = notes.rows.find(c => c.id === say.focus && c.spot && here(c)), open = notes.rows.filter(c => !c.resolved), done = notes.rows.filter(c => c.resolved);
  const bubble = inside => el('div', { class: 'bubble', key: 'bubble:' + say.focus, onclose: shut, onkeydown: e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); shut(); } } }, inside);
  return {
    open: open.length, listed, picking: !!say.picking, hint: say.picking ? HOW[m.kind] : null,
    point: HOW[m.kind] ? () => set({ ...away(), picking: !say.picking }) : null, list: () => glop.remember(pane, { open: !listed }),
    state: {
      /* A resolved comment leaves the file. Choosing it in the list brings its pin back while it is chosen. */
      spots: [...notes.rows.filter(c => c.spot && here(c) && (!c.resolved || say.focus === c.id)).map(c => ({ id: c.id, n: c.n, spot: c.spot, text: c.text, done: !!c.resolved })), ...say.spot ? [{ id: 'draft', n: '+', spot: say.spot, text: 'New comment' }] : []],
      picking: !!say.picking, focus: say.focus, onpick: spot => { set({ ...rest, spot, focus: 'draft' }); reveal('draft'); }, onaway: () => { if (say.focus) shut(); },
      onspot: id => say.focus === id ? shut() : (set({ ...away(), focus: id }), reveal(id)),
    },
    bubble: say.focus === 'draft' && say.spot ? bubble(el('form', { class: 'say', onsubmit: e => { e.preventDefault(); send(say.note, say.spot, { ...rest, note: '', spot: null }); } },
        box('New comment', 'note', 2, { placeholder: 'What should change?' }), el('div', { class: 'row' }, el('span', { class: 'soft' }, said(say.spot, clips)), el('span', { class: 'push' }), el('button', { type: 'button', class: 'plain', onclick: () => set({ ...rest, note: '', spot: null }) }, 'Cancel'), el('button', { class: 'main' }, 'Add'))))
      : chosen && !listed ? bubble(words(chosen)) : null,
    aside: !listed ? null : el('aside', { class: 'comments', key: 'comments', 'aria-label': 'Comments' }, glop.edge('comments', 'Resize comments', true), el('div', { class: 'remarks' },
      !m.sha256 ? null : el('form', { class: 'say', onsubmit: e => { e.preventDefault(); send(say.text, null, { text: '' }); } }, box('Comment on the whole file', 'text', 2, { placeholder: 'Comment on the whole file' }), el('div', { class: 'row' }, el('button', {}, 'Add comment'))),
      notes.unsent ? el('div', { class: 'send' }, el('span', {}, `${notes.unsent} not sent`), el('button', { type: 'button', onclick: notes.copy }, icon('copy'), 'Copy for agent')) : null,
      open.length ? el('ol', {}, open.map(line)) : el('p', { class: 'soft' }, 'No open comments.'),
      done.length ? el('details', {}, el('summary', {}, `${done.length} resolved`), el('ol', {}, done.map(line))) : null)),
  };
};

/* The page cannot save files, so comments travel as text an agent can hand to comments.py. */
glop.copy = async groups => {
  const text = groups.map(([link, rows]) => { const r = glop.find(link).record; return `Comments on ${r.name}\nSave these with the skill's core/comments.py, then fix each one and resolve it with what changed:\npython core/comments.py "${r.detail.file}" add\n\n\`\`\`json\n${JSON.stringify({ asset: link.replace('.assets/', '.').replace(/~\d+$/, ''), comments: rows }, null, 1)}\n\`\`\``; }).join('\n\n');
  try { await navigator.clipboard.writeText(text); } catch { const t = el('textarea', { value: text, class: 'away' }); (document.querySelector('dialog[open]') || document.body).append(t); t.select(); document.execCommand('copy'); t.remove(); }
  glop.copied = text; glop.say('Copied for your agent.');
};
});
