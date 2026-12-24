/* Small widgets every view is built from. */
glop.extend((add, glop) => {
'use strict';
const { el } = glop;

const ICONS = {
  board: 'M4 4h4v16H4zM10 4h4v10h-4zM16 4h4v13h-4z', check: 'm5 12.250 4.5 4.5L19 7.250', shapes: 'm12 3 8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9',
  wrench: 'M14.500 6.770a4 4 0 0 1 5-3l-2.7 2.7 1 2 2 1L22 6.770a4 4 0 0 1-5.500 4.500L8 19.770a2.100 2.100 0 0 1-3-3l8.500-8.500a4 4 0 0 1 1-1.500Z', clock: 'M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z',
  folder: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z', sound: 'M4 10v4M8 7v10M12 4v16M16 8v8M20 10.500v3', grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  fork: 'M6 8v8M18 8v1a3 3 0 0 1-3 3H9a3 3 0 0 0-3 3M8.500 5.500a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0ZM20.500 5.500a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0ZM8.500 18.500a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0Z',
  refresh: 'M20 11.340a8 8 0 1 0-2.300 6.300M20 5.340v6h-6', search: 'm20 20-4.500-4.500M17 10.500a6.500 6.500 0 1 1-13 0 6.500 6.500 0 0 1 13 0Z', down: 'm6 9 6 6 6-6', up: 'm6 15 6-6 6 6', table: 'M4 5.250h4M11 5.250h9M4 11.250h4M11 11.250h9M4 17.250h4M11 17.250h9', left: 'm15 6-6 6 6 6', right: 'm9 6 6 6-6 6', close: 'M6 6l12 12M18 6 6 18',
  play: 'M8 5.500v13l10.500-6.500z', pause: 'M8 5.500v13M16 5.500v13', stop: 'M6.500 6.500h11v11h-11z', details: 'M5 3h14v18H5zM8.500 8h7M8.500 12h7M8.500 16h4', comment: 'M20 5H4v11h4v4l5-4h7z', reset: 'M4 11.340a8 8 0 1 1 2.300 6.300M4 5.340v6h6',
  sliders: 'M4 7h9M19 7h1M4 17h1M11 17h9M16 4.500v5M8 14.500v5', shown: 'M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12ZM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z', hidden: 'M4 4l16 16M9.500 5.900A9 9 0 0 1 12 5.500c6 0 9.500 6.500 9.500 6.500a17 17 0 0 1-2.700 3.400M6 7.600A16 16 0 0 0 2.500 12S6 18.500 12 18.500a9 9 0 0 0 4-1', full: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5', fit: 'M3 9V4h5M16 4h5v5M21 15v5h-5M8 20H3v-5M8 9h8v6H8z', actual: 'M5 8.500 7.500 7v10M16.500 8.500 19 7v10M12 10v.010M12 15v.010',
  globe: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM3 12h18M12 3c5 5.500 5 12.500 0 18M12 3c-5 5.500-5 12.500 0 18',
  people: 'M12.500 7.500a3.500 3.500 0 1 1-7 0 3.500 3.500 0 0 1 7 0ZM3 19.500c0-3.300 2.700-5.500 6-5.500s6 2.200 6 5.500M15.500 4.300a3.500 3.500 0 0 1 0 6.400M17.500 14.300c2.100.700 3.500 2.700 3.500 5.200',
  layers: 'm12 4 9 5-9 5-9-5zM3 14l9 5 9-5', task: 'M7 4h10a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3ZM8.500 12.250l2.500 2.500 4.500-5', stage: 'M12 4v4M12 16v4M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
  person: 'M15.500 8a3.500 3.500 0 1 1-7 0 3.500 3.500 0 0 1 7 0ZM5.500 20c0-3.600 2.900-6 6.500-6s6.500 2.400 6.500 6', agent: 'M7 8h10a3 3 0 0 1 3 3v5a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3v-5a3 3 0 0 1 3-3ZM12 4.500V8M9 12.500v2M15 12.500v2',
  file: 'M6 3h8l4 4v14H6zM14 3v4h4', info: 'M12 11v5M12 8v.010M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z', passed: 'm8.500 12.300 2.500 2.500 4.500-5M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z', warning: 'M12 10v4M12 17v.010M12 4 3 20h18z', failed: 'M12 8v5M12 16v.010M8.300 3h7.400L21 8.300v7.400L15.700 21H8.300L3 15.700V8.300z', open: 'M14 4h6v6M20 4l-9 9M18 14v6H4V6h6', list: 'M4 5h16v14H4zM10 5v14M6.500 9h1M6.500 12h1M6.500 15h1', descending: 'M12 5v14M6.500 13.500 12 19l5.500-5.500', ascending: 'M12 19V5M6.500 10.500 12 5l5.500 5.500', target: 'M12 2.500v5M12 16.500v5M2.500 12h5M16.500 12h5M18.500 12a6.500 6.500 0 1 1-13 0 6.500 6.500 0 0 1 13 0Z', copy: 'M9 9h11v11H9zM5 15H4V4h11v1',
};
glop.icon = (name, label) => {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  s.setAttribute('viewBox', '0 0 24 24'); p.setAttribute('d', ICONS[name] || ICONS.grid); s.append(p);
  return el('span', label ? { class: 'icon', role: 'img', 'aria-label': label } : { class: 'icon', 'aria-hidden': 'true' }, s);
};
glop.icons = Object.keys(ICONS);
/* How large one pixel of the screen is here, which follows its scale and the zoom of the browser. */
const pixel = () => document.documentElement.style.setProperty('--pixel', 1 / devicePixelRatio + 'px');
pixel(); addEventListener('resize', pixel);

/* "Copies" to "copy" and back, for the words around a view. */
glop.one = w => w.toLowerCase().replace(/ies$/, 'y').replace(/(x|ch|sh|ss)es$/, '$1').replace(/([^s])s$/, '$1');
glop.many = w => w.endsWith('y') ? w.slice(0, -1) + 'ies' : /(s|x|ch|sh)$/.test(w) ? w + 'es' : w + 's';

/* The edge of an area that can be dragged to give it more or less room. Its size is kept for the next visit and every place it is used. With `where`, the key of a memory, it belongs to that place alone and lasts until the page is loaded again. It lies in that area, at its `right` or `left` side or along its top, `above`. The styles of what holds the area say how far it can go, and take the size from `--` and its name.
   What you drag is the line and what is right after it. A scroll bar is at the right or lower end of what it moves, so it ends before the line and is never under it. */
const sized = (name, at) => at ? glop.memory(at).passing?.[name] : glop.lasting.get('size:' + name, null), resize = (name, at, to) => at ? glop.remember(at, { passing: { ...glop.memory(at).passing, [name]: to } }) : glop.lasting.set('size:' + name, to);
glop.edge = (name, label, side = 'right', where) => {
  const up = side === 'above', back = side !== 'right', size = node => node.parentNode[up ? 'offsetHeight' : 'offsetWidth'], set = (node, to) => node.parentNode.parentNode.style.setProperty('--' + name, to + 'px');
  const at = e => (up ? e.clientY : e.clientX) * (back ? -1 : 1), keep = node => resize(name, where, size(node)), less = up ? 'ArrowDown' : back ? 'ArrowRight' : 'ArrowLeft', more = up ? 'ArrowUp' : back ? 'ArrowLeft' : 'ArrowRight';
  return el('div', { key: 'edge:' + name, class: 'edge ' + side, role: 'separator', 'aria-orientation': up ? 'horizontal' : 'vertical', 'aria-label': label, title: label, tabindex: 0,
    onpointerdown: e => { if (e.button) return; e.preventDefault(); const n = e.currentTarget; n.setPointerCapture(e.pointerId); n._from = size(n) - at(e); n._moved = false; },
    onpointermove: e => { const n = e.currentTarget; if (n.hasPointerCapture(e.pointerId) && (n._moved ||= Math.abs(n._from + at(e) - size(n)) > 1)) set(n, n._from + at(e)); },
    onpointerup: e => { const n = e.currentTarget; if (n.hasPointerCapture(e.pointerId) && n._moved) keep(n); },
    ondblclick: () => resize(name, where, null),
    onkeydown: e => { const n = e.currentTarget, way = { [less]: -20, [more]: 20 }[e.key]; if (way) { e.preventDefault(); set(n, size(n) + way); keep(n); } } });
};
glop.edge.kept = (names, at) => names.map(name => [name, sized(name, at)]).filter(([, size]) => size).map(([name, size]) => `--${name}:${size}px`).join(';') || null;

/* The way back, an arrow that says where to when you point at it. `to` is an address or what to do. */
glop.back = (name, to) => { const says = name ? `Back to ${name}` : 'Back', does = typeof to === 'function'; return el(does ? 'button' : 'a', { key: 'back', class: 'button plain back', ...does ? { type: 'button', onclick: to } : { href: to }, title: says, 'aria-label': says }, glop.icon('left')); };

/* A name that opens what is known about it, with an icon for that right beside it. Another click puts it away. `opens` tells it from other buttons, `what` it opens is in words, `of` says whose when there are several, and `marks` are those of its record. */
glop.naming = (name, { opens, icon, what, of, on, run, marks = [] }) => {
  const does = (on ? 'close ' : '') + what, says = does[0].toUpperCase() + does.slice(1);
  return el('button', { key: opens, type: 'button', class: 'plain naming', 'data-opens': opens, 'aria-pressed': String(!!on), title: of ? `${says} for ${of}` : says, 'aria-label': [name, does, ...marks.filter(Boolean).map(m => m.title)].join(', '), onclick: run }, el('strong', {}, name), glop.icon(icon), marks);
};

/* Words cut short with "…" are there in full when you point at them, whatever draws them. It is found out only while the pointer moves, so drawing and resizing do nothing for it.
   The link of a row or a card lies over all of it, so what counts is what lies under the pointer there, and what the pointer touches gets the words. */
let told = null;
addEventListener('pointermove', e => {
  if (e.buttons) return;
  const on = e.target, cut = document.elementsFromPoint(e.clientX, e.clientY).find(n => n.scrollWidth > n.clientWidth && (on.contains(n) || on.offsetParent?.contains(n)) && getComputedStyle(n).textOverflow === 'ellipsis'), words = cut?.textContent;
  if (told && (told.on !== on || told.words !== words || on.title !== words)) { if (told.on.title === told.words) told.on.removeAttribute('title'); told = null; }
  if (cut && !told && !on.title && !on.closest('[title]')?.title.includes(words)) { on.title = words; told = { on, words }; }
}, { passive: true });

/* A button and the menu it opens, for every list to choose from. The button says `says`, and keeps the width of the longest of `all` it could say. Escape or a click outside puts the menu away. */
const menu = (id, label, says, all, off, rows) => {
  const walk = e => {
    const rows = [...e.currentTarget.querySelectorAll('button')], at = rows.indexOf(document.activeElement), to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: -1 }[e.key];
    if (e.key === 'Tab') e.currentTarget.hidePopover();
    else if (to != null) { e.preventDefault(); rows.at(to % rows.length).focus(); }
    else if (e.key.length === 1 && e.key !== ' ' && !e.ctrlKey && !e.metaKey) [...rows.slice(at + 1), ...rows].find(r => r.innerText.toLowerCase().startsWith(e.key.toLowerCase()))?.focus();
  };
  return el('span', { key: id, class: 'chooser', 'data-choices': all.join('\n') },
    el('button', { type: 'button', class: 'pick', 'aria-label': says.startsWith(label) ? says : `${label}: ${says}`, 'aria-haspopup': 'menu', popovertarget: id, disabled: off, onkeydown: e => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); document.getElementById(id).showPopover({ source: e.currentTarget }); } } }, el('span', {}, says), glop.icon('down')),
    el('div', { id, class: 'picks', popover: 'auto', role: 'menu', 'aria-label': label, onkeydown: walk, ontoggle: e => { if (e.newState === 'open') (e.currentTarget.querySelector('[aria-checked=true]') || e.currentTarget.firstChild).focus(); } }, rows));
};
const choice = (key, role, checked, run, ...inside) => el('button', { key, type: 'button', role, tabindex: -1, 'aria-checked': checked == null ? null : String(checked), onclick: run }, inside, checked ? glop.icon('check') : null);
/* A filter: tick any of `options`, and the menu stays open. `every` is what it says without a tick, `kinds` names several of them, and `picked` holds the ids of the ticked ones, which `set` changes. A group is only a shortcut: it ticks its choices in place of what was ticked. `names` are all it could ever say. */
glop.picks = ({ id, label, every, kinds, options, groups = [], picked, set, names, off }) => {
  const on = options.filter(o => picked.includes(o.id)), group = groups.find(g => g.choices.length === picked.length && g.choices.every(c => picked.includes(c)));
  const says = !picked.length ? every : group ? group.name : on.length === 1 ? on[0].name : `${on.length} ${kinds}`;
  return menu(id, label, says, [every, ...names, ...groups.map(g => g.name), `${options.length} ${kinds}`], off, [
    choice('all', 'menuitemcheckbox', !picked.length, () => set(() => []), el('span', {}, every)),
    groups.map(g => choice('group:' + g.id, 'menuitem', null, () => set(() => g.choices), el('span', {}, g.name), el('span', { class: 'dots' }, g.tones.map(t => el('i', { class: 'status ' + t }))))),
    groups.length ? el('hr', { key: 'line' }) : null,
    options.map(o => choice('choice:' + o.id, 'menuitemcheckbox', picked.includes(o.id), () => set(now => now.includes(o.id) ? now.filter(id => id !== o.id) : [...now, o.id]), el('span', { class: o.tone ? 'status ' + o.tone : null }, o.name)))]);
};
/* Choose exactly one of `options`, each { id, name }, and the menu closes. An option can have `full` words for the button once it is chosen, in place of its name. Without a choice the button says its label. `end` is a way to have none again, { name, run }, under a line. */
glop.choose = ({ id, label, options, picked, set, end }) => {
  const done = run => e => { e.currentTarget.parentNode.hidePopover(); run(); }, says = o => o.full ?? o.name, on = options.find(o => o.id === picked);
  return menu(id, label, on ? says(on) : label, [...options.map(says), ...picked == null || end ? [label] : []], false, [
    options.map(o => choice('choice:' + o.id, 'menuitemradio', o.id === picked, done(() => set(o.id)), el('span', {}, o.name))),
    end ? [el('hr', { key: 'line' }), choice('end', 'menuitem', null, done(end.run), el('span', {}, end.name))] : null]);
};

/* Buttons and menus that belong to one thing, in one outline with a line between them. One that is only an icon gets a square part. */
glop.joined = (...controls) => el('span', { class: 'joined' }, controls);

/* Pick one of a few. They look like one control, so they read as one choice. Change what is picked with `node.pick(value)`. */
glop.either = (label, options, picked, run) => {
  const buttons = options.map(o => { const { id, name, icon } = o.id ? o : { id: o, name: o }; return el('button', { type: 'button', value: id, title: icon ? name : null, 'aria-label': icon ? name : null, onclick: () => { node.pick(id); run(id); } }, icon ? glop.icon(icon) : name); });
  const node = el('div', { class: 'either', role: 'group', 'aria-label': label }, buttons);
  node.pick = value => buttons.forEach(b => b.setAttribute('aria-pressed', b.value === value));
  node.pick(picked);
  return node;
};

/* One row of tabs, never more than one line: a page's tabs, an asset's stages and the subtabs of a stage. Each is { name, href, on, icon, title }, and one with a `tone` stands for work: a line under it shows how far that is, in the color of its status. One without an `href` cannot be opened yet.
   While there is more that way an end fades and gets an arrow, and the row moves by arrow, drag or wheel. What you put at its right `end` stays in view. */
let held = null;
const FADE = 56;  // how wide a faded end is in style.css
glop.tabs = (key, label, all, end) => {
  const arrow = (name, says, way) => el('button', { type: 'button', class: 'plain ' + name, 'aria-label': says, tabindex: -1, onclick: e => { const row = e.currentTarget.parentNode.querySelector('nav'); row.scrollBy({ left: way * row.clientWidth * .6, behavior: 'smooth' }); } }, glop.icon(name));
  queueMicrotask(settle);  // once this drawing is in the page
  return el('div', { key, class: 'strip' }, el('div', { class: 'run' }, el('nav', { class: 'tabs', 'aria-label': label, 'data-place': key,
    onpointerdown: e => { held = e.button || e.pointerType !== 'mouse' ? null : { x: e.clientX, from: e.currentTarget.scrollLeft }; },
    onpointermove: e => {
      if (!held || !(e.buttons & 1)) return;
      if (!held.moved && Math.abs(e.clientX - held.x) > 4) { held.moved = true; e.currentTarget.setPointerCapture(e.pointerId); }
      if (held.moved) e.currentTarget.scrollLeft = held.from + held.x - e.clientX;
    },
    onclick: e => { if (held?.moved) e.preventDefault(); held = null; },
    onscroll: e => ends(e.currentTarget),
    onwheel: e => { const row = e.currentTarget, was = row.scrollLeft; if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { row.scrollLeft += e.deltaY; if (row.scrollLeft !== was) e.preventDefault(); } },
  }, all.map(t => el(t.href ? 'a' : 'span', { draggable: 'false', class: t.tone == null ? null : 'step ' + t.tone, href: t.href, ...t.href ? {} : { role: 'link', 'aria-disabled': 'true' }, 'aria-current': t.on || null, title: t.title, onfocus: clear }, t.icon ? glop.icon(t.icon) : null, t.name))),
    arrow('left', 'Scroll tabs left', -1), arrow('right', 'Scroll tabs right', 1)), end ? el('div', { class: 'end' }, end) : null);
};
const ends = row => { row.parentNode.classList.toggle('before', row.scrollLeft > 1); row.parentNode.classList.toggle('after', row.scrollLeft < row.scrollWidth - row.clientWidth - 1); };
/* A tab reached with the keyboard comes clear of both ends. The browser itself leaves one that is partly in view where it is. A click has it in view already. */
const clear = e => { if (e.currentTarget.matches(':focus-visible')) e.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest' }); };
const reveal = row => {
  ends(row);
  const on = row.querySelector('[aria-current]'), a = row.getBoundingClientRect(), b = on?.getBoundingClientRect(), fade = side => row.parentNode.classList.contains(side) ? FADE : 0;
  if (b && (b.left < a.left + fade('before') || b.right > a.right - fade('after'))) { row.scrollLeft += (b.left + b.right - a.left - a.right) / 2; ends(row); }
};
/* The open tab comes into view when another opens or the row gets a new width. Otherwise a row you moved stays where you put it. */
const sizes = new ResizeObserver(rows => rows.forEach(r => reveal(r.target)));
const settle = () => document.querySelectorAll('.tabs').forEach(row => {
  /* An icon's drawing starts a little inside its box, each at its own place. The first one is moved by that much, so what you see starts on the margin. */
  const first = row.querySelector(':scope > :first-child > .icon > svg'), box = first?.getBBox();
  if (box?.width) first.style.marginLeft = `${(.85 - box.x) * 16 / 24}px`;  // half of its line, in a drawing of 24 shown at 16
  const at = [...row.children].findIndex(n => n.hasAttribute('aria-current'));
  if (row._at == null) sizes.observe(row);
  if (row._at !== at) { row._at = at; reveal(row); } else ends(row);
});

/* Every pill belongs to a group, and the group sets its color. A group is a property, known by the name people read, so it looks the same on every page.
   The first three are on every dashboard and never change. Any other starts at a color made from its name and moves on while that one is taken. With more groups than colors some share one, and the order they choose in keeps those off the same card. A card with more than eight groups has to repeat a color anyway, and in rare layouts a smaller one does too. */
const COLORS = ['violet', 'teal', 'pink', 'olive', 'orchid', 'cyan', 'indigo', 'lime'], ALWAYS = ['stage', 'requirement', 'file type'];
const turns = group => { const from = [...group].reduce((n, c) => (n * 31 + c.codePointAt(0)) % 9973, 0); return COLORS.map((_, i) => COLORS[(from + i) % COLORS.length]); };
const groups = () => glop.once('groups', () => {
  const labels = (c, own) => c.properties.filter(p => p.kind === 'choice' && p.id !== 'status' && !p.names && (!own || own.has(p.id))).map(p => p.name.toLowerCase());
  const { boards = [], collections = {} } = glop.feeds.project || {}, all = [...Object.values(glop.feeds).flatMap(f => Object.values(f.collections)), glop.collection('activity')];
  /* The groups one record can show together. A task only has the properties of its own board. */
  const together = all.flatMap(c => (c === collections.tasks ? boards.map(b => new Set([...(b.properties || []).map(p => p.id)])) : [null]).map(own => labels(c, own)));
  /* Groups found in the most places choose first, since they have the most others to differ from. */
  const places = name => together.filter(t => t.includes(name)).length, color = new Map(ALWAYS.map((name, i) => [name, COLORS[i]]));
  for (const name of [...new Set(together.flat())].sort().sort((a, b) => places(b) - places(a)).filter(name => !color.has(name))) {
    const taken = new Set(color.values()), beside = new Set(together.filter(t => t.includes(name)).flat().map(o => color.get(o)));
    color.set(name, turns(name).find(c => !taken.has(c)) || turns(name).find(c => !beside.has(c)) || turns(name)[0]);
  }
  return color;
});
glop.pill = (text, group) => { const name = String(group).toLowerCase(); return el('span', { class: 'pill ' + (groups().get(name) || turns(name)[0]) }, text); };
/* Where something stands. Never a pill: pills are labels, and a status is the one thing about a record that moves. */
glop.status = (text, tone = 'plain') => el('span', { class: 'status ' + tone }, text);
/* The heading of anything that opens and closes and stays that way. `inside` is what it holds. With Alt, everything in the same list goes the way this one does, and so does whatever opens and closes inside, seen or not. What is inside can also be a function that does it, told where to and whether what is beside it goes along. */
const ALT = /Mac|iP/.test(navigator.platform) ? 'Option' : 'Alt', folds = n => n?.querySelectorAll ? [n, ...n.querySelectorAll('[aria-expanded]')] : [];
glop.fold = (key, now, inside, ...face) => {
  const turn = (e, all) => {
    if (!all) return glop.remember(key, { open: !now });
    if (typeof inside === 'function') return inside(!now, true);
    folds(e.currentTarget.closest('.group, .finding').parentNode).forEach(b => b.onfold?.(!now)); glop.draw();
  };
  return el('button', { type: 'button', class: 'plain', 'aria-expanded': String(now), title: `${ALT}+click to ${now ? 'close' : 'open'} all`,
    onfold: to => { if (typeof inside === 'function') return inside(to); glop.remember(key, { open: to }, true); if (!now) [inside].flat(9).flatMap(folds).forEach(b => b.onfold?.(to)); },
    onclick: e => turn(e, e.altKey), onkeydown: e => { if (e.altKey && (e.key === 'Enter' || e.code === 'Space')) { e.preventDefault(); turn(e, true); } } }, glop.icon('right'), face);
};
/* Things that have something in common, under one heading with how many there are. The heading is a status, or whatever `look` draws. A click on it closes or opens the group, and it stays that way. In a table with `across` columns the group is some of its rows. */
glop.group = (key, { name, tone, look = glop.status(name, tone), count, open = true, across }, ...inside) => {
  const now = count > 0 && (glop.memory(key).open ?? open), face = [look, el('span', { class: 'soft' }, String(count))], heading = el('h3', {}, count > 0 ? glop.fold(key, now, inside, face) : el('span', { class: 'nothing' }, face));
  return across ? el('tbody', { key, class: 'group', 'aria-label': name }, el('tr', { class: 'heading' }, el('th', { colspan: across, scope: 'rowgroup' }, heading)), now ? inside : null)
    : el('section', { key, class: 'group', 'aria-label': name }, heading, now ? el('div', { class: 'inside-group' }, inside) : null);
};
/* Several groups, leaving out the empty ones: { id, name, tone or look, rows, open } each, and `draw` for the rows of one. */
glop.groups = (key, all, draw, across) => all.filter(g => g.rows.length).map(g => glop.group(`${key}:${g.id}`, { ...g, across, count: g.rows.length }, draw(g.rows, g.id)));

/* "full" adds the year and time zone, for places where the exact moment matters. "clock" leaves out the date, for places under a day's own heading. "date" is only the day, with its year when that is not this one. */
glop.time = (at, how) => {
  const d = new Date(at), date = how === 'clock' ? {} : { month: 'short', day: 'numeric' }, full = how === 'full' ? { year: 'numeric', timeZoneName: 'short' } : {};
  if (how === 'date') return el('time', { datetime: at, title: d.toLocaleString() }, d.toLocaleDateString(undefined, { ...date, ...d.getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' } }));
  return el('time', { datetime: at, title: d.toLocaleString() }, d.toLocaleString(undefined, { ...date, hour: 'numeric', minute: '2-digit', ...full }));
};
glop.clock = s => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;
glop.size = n => n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';

/* What a choice can be. Two boards may use one id for different things, so a task follows its own board. */
glop.choices = (def, board) => {
  const b = board && glop.feeds.project?.boards.find(b => b.id === board);
  return (b && (def.id === 'status' ? b.status.choices : b.properties?.find(p => p.id === def.id)?.choices)) || def.choices || [];
};
/* A record can hold one choice or several. */
glop.chosen = (def, record) => { if (def.id === 'status') return record.status ? [record.status] : []; const own = [record.properties[def.id] ?? []].flat(); return glop.choices(def, record?.properties.board).filter(c => own.includes(c.id)); };

/* What follows a name wherever it stands: that it is a fork, then that its data has a problem. Each says more when you point at it. */
glop.marks = record => {
  const [bad, ...more] = record.problems || [], mark = (name, says, kind) => el('span', { class: 'mark ' + kind, title: says }, glop.icon(name, says));
  return [record.detail?.fork ? mark('fork', glop.forked(record), 'fork') : null, bad ? mark('failed', bad.split('\n')[0] + (more.length ? ` (and ${more.length} more)` : ''), 'bad') : null];
};
/* How one choice of a property looks wherever it stands: a status has its dot, the name of a thing is plain text, and anything else is a pill. */
glop.look = (def, choice) => def.id === 'status' ? glop.status(choice.name, choice.tone) : def.names ? choice.record ? el('a', { class: 'fact', href: glop.linkTo(choice.record), title: choice.about }, choice.name) : el('span', { class: 'fact', title: choice.about }, choice.name) : glop.pill(choice.name, def.name);
/* A property whose value alone doesn't say what it is comes after its name, wherever no heading says that already. */
glop.named = (def, record) => { const own = [glop.property(def, record)].flat().filter(Boolean); return own.length && (def.names || def.kind === 'link') ? el('span', { class: 'fact' }, def.name, ' ', own) : own; };
/* One property, shown the way its kind calls for. */
glop.property = (def, record) => {
  const value = glop.value(record, def.id);
  if (def.id === 'status') return record.status ? glop.look(def, record.status) : null;
  if (value == null || value === '') return null;
  if (def.kind === 'choice') { const all = glop.choices(def, record.properties.board); return [value].flat().map(v => glop.look(def, all.find(c => c.id === v) || { name: v })); }
  if (def.kind === 'link') return el('a', { href: value.link, target: '_blank', rel: 'noopener', title: value.link }, value.name);
  if (def.kind === 'share') return el('span', { class: 'fact' }, `${Math.round(value * 100)}% ${def.name.toLowerCase()}`);
  if (def.kind === 'date') return el('span', { class: 'fact' }, def.name + ' ' + new Date(value + 'T00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' }));
  if (def.kind === 'number') return value ? el('span', { class: 'fact' }, `${value.toLocaleString()} ${value === 1 ? glop.one(def.name) : def.name.toLowerCase()}`) : null;
  return el('span', { class: 'fact' }, value);
};
/* When a record began and last changed stands at its end on its own, so it is never among the rest. */
const DATES = glop.dates = ['at', 'created'];
/* What the records of a tab show, the same on a card and in a table: what the tab says, or everything. */
glop.shown = (tab, collection) => tab?.shows || collection.properties.map(p => p.id);
/* What is left of it for one record under a heading that says a part of it already. A heading says all of a property only when the record has no second choice of it. */
const unsaid = ({ by }, r, ids) => ids.filter(id => id !== by?.id || glop.chosen(by, r).length > 1);
/* Each on its own row, and only when there is something to say: where it stands and `beside`, such as its stage, its labels, then the rest as quiet text ending with when it last changed. */
glop.properties = (collection, record, only, at, beside) => {
  const wanted = only.map(id => collection.properties.find(p => p.id === id)).filter(Boolean), kind = p => p.id === 'status' ? 'status' : p.kind === 'choice' && !p.names ? 'label' : 'fact';
  const all = which => wanted.filter(p => kind(p) === which).flatMap(p => glop.named(p, record)).filter(Boolean), status = all('status'), labels = all('label'), facts = [...all('fact'), ...at ? [glop.time(at)] : []];
  const rows = [status.length || beside ? el('div', { class: 'standing' }, status, beside ? el('span', { class: 'soft' }, beside) : null) : null, labels.length ? el('div', { class: 'pills' }, labels) : null, facts.length ? el('p', { class: 'quiet' }, facts) : null];
  return rows.some(Boolean) ? el('div', { class: 'properties' }, rows) : null;
};
glop.problems = list => list?.length ? glop.notice('red', el('ul', {}, list.map(p => el('li', {}, p)))) : null;

/* Text with a little formatting. Everything is added as text, so nothing written in a file can run here. */
const INLINE = /(`[^`]+`)|\*\*([^*]+)\*\*|\*([^*\s][^*]*)\*|!\[([^\]]*)\]\(([^)]+)\)|\[([^\]]+)\]\(((?:https?:\/\/|#)[^\s)]+)\)/g;
function inline(text, show) {
  const out = []; let last = 0;
  for (const m of text.matchAll(INLINE)) {
    out.push(text.slice(last, m.index));
    out.push(m[1] ? el('code', {}, m[1].slice(1, -1)) : m[2] ? el('strong', {}, m[2]) : m[3] ? el('em', {}, m[3]) : m[5] ? show ? show(m[5], m[4]) : m[0] : el('a', { href: m[7], target: m[7][0] === '#' ? null : '_blank', rel: 'noopener' }, m[6]));
    last = m.index + m[0].length;
  }
  return [...out, text.slice(last)];
}
/* Words and the files among them, each in a block of its own. */
const paragraphs = all => {
  const out = [];
  for (const n of all.filter(n => n != null)) {
    if (n.nodeName === 'FIGURE') out.push(n); else if (Array.isArray(out.at(-1))) out.at(-1).push(n); else if (n.nodeType || n.trim()) out.push([n]);
  }
  return out.map(n => Array.isArray(n) ? el('p', {}, n) : n);
};
/* `asked_for` in records.py reads a document the same way, so change both together. `show` draws a file at its place in the text, from its path and the words that go with it. `shelf` draws a block marked `files`, which has one [name](path) on each line. */
glop.text = (source, show, shelf) => {
  const out = [], lines = String(source || '').replace(/\r/g, '').split('\n');
  for (let i = 0; i < lines.length;) {
    const l = lines[i];
    const run = (test, strip) => { const rows = []; while (i < lines.length && test.test(lines[i])) rows.push(lines[i++].replace(strip, '')); return rows; };
    if (!l.trim()) { i++; continue; }
    if (l.startsWith('```')) { const code = []; for (i++; i < lines.length && !lines[i].startsWith('```'); i++) code.push(lines[i]); i++; out.push(shelf && /^```\s*files\s*$/.test(l) ? shelf(code.filter(c => c.trim()).map(c => c.match(/\[([^\]]*)\]\(([^)]+)\)/)?.slice(1) || ['', c.trim()])) : el('pre', {}, code.join('\n'))); }
    else if (/^#{1,4} /.test(l)) { out.push(el('h4', {}, inline(l.replace(/^#+ /, ''), show))); i++; }
    else if (/^\s*[-*] /.test(l)) out.push(el('ul', {}, run(/^\s*[-*] /, /^\s*[-*] /).map(t => el('li', {}, inline(t, show)))));
    else if (/^\s*\d+\. /.test(l)) out.push(el('ol', {}, run(/^\s*\d+\. /, /^\s*\d+\. /).map(t => el('li', {}, inline(t, show)))));
    else if (l.startsWith('>')) out.push(el('blockquote', {}, inline(run(/^>/, /^> ?/).join(' '), show)));
    else if (/^\|.*\|\s*$/.test(l)) {
      const rows = run(/^\|/, /^$/).map(r => r.trim().slice(1, -1).split('|').map(c => c.trim())), body = rows.filter(r => !r.every(c => /^:?-+:?$/.test(c)));
      out.push(el('div', { class: 'scroll' }, el('table', {}, body.map((r, n) => el('tr', {}, r.map(c => el(n ? 'td' : 'th', {}, inline(c, show))))))));
    } else { const p = []; while (i < lines.length && lines[i].trim() && !/^(#{1,4} |\s*[-*] |\s*\d+\. |>|```|\|)/.test(lines[i])) p.push(lines[i++]); if (!p.length) p.push(lines[i++]); out.push(...paragraphs(inline(p.join(' '), show))); }
  }
  return el('div', { class: 'text' }, out);
};
glop.plain = source => String(source || '').replace(/^[ \t]*\|[ \t|:-]+\|[ \t]*\r?\n?/gm, '').replace(/^[ \t]*\|(.*)\|[ \t]*$/gm, (_, row) => row.split('|').map(c => c.trim()).join(', ')).replace(/^\s*[-*] /gm, '· ').replace(/[`*#>]/g, '').replace(/!?\[([^\]]+)\]\([^)]*\)/g, '$1').trim();

/* The stages of an asset, each with its status in words and that status's color. An optional one nobody has started has neither. */
glop.stages = (collection, record) => {
  const all = collection.properties.find(p => p.id === 'status')?.choices || [];
  return (record.detail?.stages || []).map(g => { const now = all.find(c => c.id === g.status); return { ...g, tone: now?.tone || 'none', says: now ? now.name + (g.planned > 1 ? ` · ${g.finished} of ${g.planned} done` : '') : 'Optional · not started' }; });
};
/* The same small, one piece for each stage that counts, which an optional one does once it has a step. */
glop.progress = (collection, record) => {
  const all = glop.stages(collection, record).filter(g => !g.optional).map(g => [g.tone, `${g.name}: ${g.says}`]);
  return all.length ? el('div', { class: 'mini', role: 'img', 'aria-label': all.map(([, says]) => says).join(', ') }, all.map(([tone, says]) => el('i', { class: tone, title: says }))) : null;
};
/* A record is drawn as a card, a list row or a table row. A list shows the open one beside it, and anywhere else it opens over the page. */
/* A click on one thing that counts as a click on another, in a new tab if asked. */
glop.through = (e, to) => to?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey: e.ctrlKey, metaKey: e.metaKey, shiftKey: e.shiftKey }));
glop.tiny = r => el('div', { class: 'tiny' }, r.cover ? glop.cover(r.cover, 'tiny:' + r.id) : el('div', { class: 'thumb' }, glop.icon('shapes')));
const title = r => el('span', { class: 'name' }, el('span', {}, r.name), glop.marks(r));
/* The icon of what kind of record it is. */
glop.sign = r => { const kind = glop.kind(r), own = kind.sorts?.find(s => [r.properties.is].flat().includes(s.id)) || kind, icon = glop.icon(own.icon, own.name); icon.title = own.name; icon.classList.add('sign'); return icon; };
/* Where a row leads: to its record, or for one without a page of its own, such as a stage, to its place in another. That is nowhere while there is nothing to open. */
const leads = (ctx, r) => r.opens === undefined ? glop.origin(ctx, r).link : r.opens;
/* In both kinds of row the small picture of a sound plays it, and anywhere else opens the record. `value` is what the list is sorted by. */
/* What a row of the list is beside: the open record, chosen in the address. */
const beside = to => { const [on, more] = to.split('?'); return glop.address({ ...glop.place(), step: null, sub: null, ...Object.fromEntries(new URLSearchParams(more)), on }); };
const row = (tag, { r, path, depth, open }, props, ...inside) => el(tag, { key: path, class: open === undefined ? null : 'nested', style: depth ? `--depth:${depth}` : null, ...props }, inside);
/* One row of a list or a table, from glop.lines. Only the rows right under a heading leave out what it says. */
glop.listRow = (ctx, line, on, value) => {
  const { r, depth } = line, to = r.opens === undefined ? r.id : r.opens, says = [title(r), glop.properties(ctx.collection, r, unsaid(depth ? {} : ctx, r, ['status']))];
  return row('li', line, {}, glop.lead(ctx, line), to ? el('a', { class: 'named', href: beside(to), 'aria-current': on ? 'true' : null }, says) : el('span', { class: 'named' }, says), value ? el('span', { class: 'value' }, value) : null);
};
glop.tableRow = (ctx, line, columns) => {
  const { r } = line, to = leads(ctx, r);
  return row('tr', line, { onclick: e => { if (!e.target.closest('a, button')) glop.through(e, e.currentTarget.querySelector('th a')); } }, columns.map(c => c.id === 'name'
    ? el('th', { scope: 'row' }, el('div', {}, glop.lead(ctx, line), to ? el('a', { href: glop.linkTo(to) }, title(r)) : title(r))) : c.text ? el('td', { class: 'prose' }, el('div', {}, c.show(r))) : el('td', {}, c.show(r))));
};
/* A card reads top to bottom by how much it matters: name, words, picture, anything added, then the small facts. It never repeats what the heading above it says. */
glop.card = (ctx, r) => {
  const { name: data, collection, record, link } = glop.origin(ctx, r), how = ctx.tab?.card || {}, inner = { ...ctx, data, collection, record };
  const shown = unsaid(ctx, r, glop.shown(ctx.tab, ctx.collection)), stage = shown.includes('stage') && ctx.collection.properties.find(p => p.id === 'stage');
  const cover = how.cover !== false && record.cover ? glop.cover(record.cover, link) : null, progress = glop.progress(collection, record);
  return el('article', { key: link, class: 'card' + (record.problems?.length ? ' bad' : '') },
    el('h3', {}, el('a', { href: glop.linkTo(link) }, record.name, glop.marks(record))),
    how.about !== false && record.about ? el('p', { class: 'about' }, glop.plain(record.about)) : null,
    record.problems?.length ? el('p', { class: 'about red-text' }, record.problems[0]) : null,
    cover || progress ? el('div', { class: 'cover' }, cover, progress) : null,
    (how.body || []).map(p => glop.widget(p, inner)), glop.slot('card', inner),
    glop.foot(glop.properties(ctx.collection, r, shown.filter(id => id !== 'stage' && !DATES.includes(id)), shown.includes('at') && r.at, stage && glop.chosen(stage, r)[0]?.name)));
};
/* In the place of a card, for an asset that something points to and the project does not have. */
glop.lost = link => el('article', { key: link, class: 'card lost' }, el('h3', {}, link.replace('.assets/', '.')), el('div', { class: 'cover' }, glop.cover({ kind: 'no-asset' }, link)));
/* Pills and dates, always together and always last. */
glop.foot = (...rows) => rows.some(Boolean) ? el('div', { class: 'foot' }, rows) : null;
glop.forked = record => `Forked from ${record.detail.fork.origin.name} at ${record.detail.fork.stageName}`;

/* Widgets a layout can add to a card by name. */
add.widget('activity', ({ record }) => record.activity?.length ? el('p', { class: 'latest' }, glop.icon('clock'), record.activity[0].about ? glop.plain(record.activity[0].about) : record.activity[0].name) : null);

/* What happened, newest first, under a heading for each day. A log about `many` things, which is their collection, leads with which one an event is about. In a log of its own that would repeat, so there who wrote something leads, and anything else is one quiet line. The dot has the color of where the thing stood then, and says so when you point at it. */
const day = at => new Date(at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
glop.timeline = (events, many) => {
  const days = new Map();
  for (const e of events) { const name = day(e.at); days.has(name) ? days.get(name).push(e) : days.set(name, [e]); }
  return el('div', { class: 'days' }, [...days].map(([name, own]) => el('section', { key: name }, el('h4', {}, name), el('ol', { class: 'timeline' }, own.map(e => happened(e, many))))));
};
function happened(e, many) {
  const from = many && glop.find(e.mentions?.[0]), about = many && (from?.record.name || e.properties.of), written = e.about || e.files?.length, { by } = e.properties;
  const what = el('span', { class: 'what' }, e.name), source = many && many.properties.find(p => p.id === 'source'), who = by && (many || !written) ? el('span', {}, by) : null;
  return el('li', { key: e.id, class: e.tone || 'plain' }, el('i', { title: e.status?.name, role: e.status ? 'img' : null, 'aria-label': e.status?.name }),
    many ? el('strong', {}, from ? el('a', { href: glop.linkTo(from.link) }, about) : about) : written ? el('strong', {}, by || e.name) : null,
    many && written ? el('p', {}, what) : null, e.about ? glop.text(e.about) : null, e.files?.length ? glop.shelf(e.files, e.id) : null,
    el('p', { class: 'quiet' }, many && written || !many && written && !by ? null : what, who, source ? glop.property(source, e) : null, glop.time(e.at, 'clock'),
      e.remove ? [glop.status('Not sent', 'amber'), el('button', { type: 'button', class: 'link', onclick: e.remove }, 'Remove')] : null));
}
});
