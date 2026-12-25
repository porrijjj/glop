/* Small widgets every view is built from. */
glop.extend((add, glop) => {
'use strict';
const { el } = glop;

const ICONS = {
  filter: 'M4 7h16M7 12h10M10 17h4', arrange: 'M4 7h16M4 12h11M4 17h6',
  board: 'M4 4h4v16H4zM10 4h4v10h-4zM16 4h4v13h-4z', check: 'm5 12.250 4.5 4.5L19 7.250', shapes: 'm12 3 8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9',
  wrench: 'M14.500 6.770a4 4 0 0 1 5-3l-2.7 2.7 1 2 2 1L22 6.770a4 4 0 0 1-5.500 4.500L8 19.770a2.100 2.100 0 0 1-3-3l8.500-8.500a4 4 0 0 1 1-1.500Z', clock: 'M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z',
  folder: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z', sound: 'M4 10v4M8 7v10M12 4v16M16 8v8M20 10.500v3', grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  fork: 'M6 8v8M18 8v1a3 3 0 0 1-3 3H9a3 3 0 0 0-3 3M8.500 5.500a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0ZM20.500 5.500a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0ZM8.500 18.500a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0Z',
  repeat: 'M4 11V9.500a3 3 0 0 1 3-3h13M17 3.500l3 3-3 3M20 13v1.500a3 3 0 0 1-3 3H4M7 20.500l-3-3 3-3', refresh: 'M20 11.340a8 8 0 1 0-2.300 6.300M20 5.340v6h-6', search: 'm20 20-4.500-4.500M17 10.500a6.500 6.500 0 1 1-13 0 6.500 6.500 0 0 1 13 0Z', down: 'm6 9 6 6 6-6', up: 'm6 15 6-6 6 6', table: 'M4 5.250h4M11 5.250h9M4 11.250h4M11 11.250h9M4 17.250h4M11 17.250h9', left: 'm15 6-6 6 6 6', right: 'm9 6 6 6-6 6', close: 'M6 6l12 12M18 6 6 18',
  play: 'M8 5.500v13l10.500-6.500z', pause: 'M8 5.500v13M16 5.500v13', stop: 'M6.500 6.500h11v11h-11z', text: 'M5 3h14v18H5zM8.500 8h7M8.500 12h7M8.500 16h4', comment: 'M20 5H4v11h4v4l5-4h7z', reset: 'M4 11.340a8 8 0 1 1 2.300 6.300M4 5.340v6h6',
  sliders: 'M4 7h9M19 7h1M4 17h1M11 17h9M16 4.500v5M8 14.500v5', shown: 'M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12ZM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z', hidden: 'M4 4l16 16M9.500 5.900A9 9 0 0 1 12 5.500c6 0 9.500 6.500 9.500 6.500a17 17 0 0 1-2.700 3.400M6 7.600A16 16 0 0 0 2.500 12S6 18.500 12 18.500a9 9 0 0 0 4-1', full: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5', fit: 'M3 9V4h5M16 4h5v5M21 15v5h-5M8 20H3v-5M8 9h8v6H8z', actual: 'M5 8.500 7.500 7v10M16.500 8.500 19 7v10M12 10v.010M12 15v.010',
  globe: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM3 12h18M12 3c5 5.500 5 12.500 0 18M12 3c-5 5.500-5 12.500 0 18',
  people: 'M12.500 7.500a3.500 3.500 0 1 1-7 0 3.500 3.500 0 0 1 7 0ZM3 19.500c0-3.300 2.700-5.500 6-5.500s6 2.200 6 5.500M15.500 4.300a3.500 3.500 0 0 1 0 6.400M17.500 14.300c2.100.700 3.500 2.700 3.500 5.200',
  layers: 'm12 4 9 5-9 5-9-5zM3 14l9 5 9-5', house: 'M3 11.500 12 3.750l9 7.750M5.250 9.750v10.500h13.500V9.750M9.750 20.250v-6h4.500v6', task: 'M7 4h10a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3ZM8.500 12.250l2.500 2.500 4.500-5',
  person: 'M15.500 8a3.500 3.500 0 1 1-7 0 3.500 3.500 0 0 1 7 0ZM5.500 20c0-3.600 2.900-6 6.500-6s6.500 2.400 6.500 6',
  image: 'M4 5h16v14H4zM4 16.500l5-5 4.500 4.500 2.500-2.500 4 4M15.500 9v.010',
  file: 'M6 3h8l4 4v14H6zM14 3v4h4', info: 'M12 11v5M12 8v.010M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z', passed: 'm8.500 12.300 2.500 2.500 4.500-5M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z', warning: 'M12 10v4M12 17v.010M12 4 3 20h18z', failed: 'M12 8v5M12 16v.010M8.300 3h7.400L21 8.300v7.400L15.700 21H8.300L3 15.700V8.300z', open: 'M14 4h6v6M20 4l-9 9M18 14v6H4V6h6', list: 'M4 5h16v14H4zM10 5v14M6.500 9h1M6.500 12h1M6.500 15h1', descending: 'M12 5v14M6.500 13.500 12 19l5.500-5.500', ascending: 'M12 19V5M6.500 10.500 12 5l5.500 5.500', target: 'M12 2.500v5M12 16.500v5M2.500 12h5M16.500 12h5M18.500 12a6.500 6.500 0 1 1-13 0 6.500 6.500 0 0 1 13 0Z', copy: 'M9 9h11v11H9zM5 15H4V4h11v1',
};
const draw = (tag, at, ...inside) => { const n = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const k in at) n.setAttribute(k, at[k]); n.append(...inside); return n; };
glop.icon = (name, label) => {
  return el('span', label ? { class: 'icon', role: 'img', 'aria-label': label } : { class: 'icon', 'aria-hidden': 'true' }, draw('svg', { viewBox: '0 0 24 24' }, draw('path', { d: ICONS[name] || ICONS.grid })));
};
glop.icons = Object.keys(ICONS);
/* The icons for groups of pills, drawn on the 13 pixels they are shown at, so every line is one of them. A property says which is its own. The PLAIN ones go to those that say none. */
const GROUP_ICONS = {
  type: 'M6.500 1.500 9 5.500H4zM1.500 7.500h4v4h-4zM11.500 9.500a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z', stage: 'M1.500 10.500h3v-4h4v-4h3', requirement: 'M6.500 2.500v8M3 4.500l7 4M10 4.500l-7 4', scope: 'M5.500 2.500v5h5a5 5 0 1 1-5-5ZM8.500 1.500a3 3 0 0 1 3 3h-3z',
  tag: 'M1.500 1.500h5l5 5-5 5-5-5zM4 3.990v.020', 'file-type': 'M1.500 2.500h10v8h-10zM1.500 9l3-3 3 3 2-2 2 2',
  flag: 'M3.500 11.500v-10h7l-2 2.500 2 2.500h-7', pin: 'M6.500 11.500s4-3.500 4-6a4 4 0 0 0-8 0c0 2.500 4 6 4 6ZM6.500 5.490v.020', ruler: 'M1.500 4.500h10v4h-10zM4.500 4.500v2M6.500 4.500v2M8.500 4.500v2', code: 'M4.500 3.500l-3 3 3 3M8.500 3.500l3 3-3 3', star: 'M6.500 1.500 8 4.800l3.500.400L8.900 7.600l.700 3.600-3.100-1.800-3.100 1.800.700-3.600L1.500 5.200 5 4.800z', bolt: 'M7.500 1.500l-5 6h4l-1 4 5-6h-4z',
  diamond: 'M6.500 1.500l5 5-5 5-5-5z', hash: 'M4.500 2.500v8M8.500 2.500v8M2.500 4.500h8M2.500 8.500h8', drop: 'M6.500 1.500S3 5.100 3 7.700a3.500 3.500 0 0 0 7 0c0-2.600-3.500-6.200-3.500-6.200Z', wave: 'M1.500 5c1.700-2 3.300 1.500 5 0s3.300-1.500 5 0M1.500 9c1.700-2 3.300 1.500 5 0s3.300-1.500 5 0',
}, PLAIN = ['diamond', 'hash', 'drop', 'wave'];
glop.groupIcons = Object.keys(GROUP_ICONS);
/* What a name in style.css stands for: a size in pixels, or the text of a color. */
glop.style = name => { const own = getComputedStyle(document.documentElement).getPropertyValue('--' + name).trim(); return own.endsWith('px') ? parseFloat(own) : own; };
/* How large one pixel of the screen is here, which follows its scale and the zoom of the browser. */
const pixel = () => document.documentElement.style.setProperty('--pixel', 1 / devicePixelRatio + 'px');
pixel(); addEventListener('resize', pixel);

/* A name as it stands inside a line: "Asset type" is "asset type" there, while an abbreviation such as "PNG" stays as it is. */
glop.lower = name => name.replace(/\S+/g, w => /[A-Z]{2}/.test(w) ? w : w.toLowerCase());
/* "Copies" to "copy" and back, for the words around a view. */
glop.one = w => glop.lower(w).replace(/ies$/, 'y').replace(/(x|ch|sh|ss)es$/, '$1').replace(/([^s])s$/, '$1');
glop.many = w => w.endsWith('y') ? w.slice(0, -1) + 'ies' : /(s|x|ch|sh)$/.test(w) ? w + 'es' : w + 's';

/* The choices for everything and for nothing of a property, in Filter and above a group. It can say its own words for each where its name would read badly in them. */
glop.all = p => { const name = glop.lower(p.name); return p.all || `All ${/[^su]s$/.test(name) ? name : glop.many(name)}`; };
glop.none = p => p.none || `No ${glop.lower(p.name)}`;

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

/* A name that opens what is known about it, with an icon for that right beside it. Another click puts it away. `opens` tells it from other buttons, `what` it opens is in words and `of` says whose when there are several. */
glop.naming = (name, { opens, icon, what, of, on, run }) => {
  const does = (on ? 'close ' : '') + what, says = does[0].toUpperCase() + does.slice(1);
  return el('button', { key: opens, type: 'button', class: 'plain naming', 'data-opens': opens, 'aria-pressed': String(!!on), title: of ? `${says} for ${of}` : says, 'aria-label': `${name}, ${does}`, onclick: run }, el('strong', {}, name), glop.icon(icon));
};

/* Words cut short with "…" are there in full when you point at them, whatever draws them. It is found out only while the pointer moves, so drawing and resizing do nothing for it.
   The link of a card lies over all of it, so what counts is what lies under the pointer there, and what the pointer touches gets the words. */
let told = null;
addEventListener('pointermove', e => {
  if (e.buttons) return;
  const on = e.target, cut = document.elementsFromPoint(e.clientX, e.clientY).find(n => n.scrollWidth > n.clientWidth && (on.contains(n) || on.offsetParent?.contains(n)) && getComputedStyle(n).textOverflow === 'ellipsis'), words = cut?.textContent;
  if (told && (told.on !== on || told.words !== words || on.title !== words)) { if (told.on.title === told.words) told.on.removeAttribute('title'); told = null; }
  if (cut && !told && !on.title && !on.closest('[title]')?.title.includes(words)) { on.title = words; told = { on, words }; }
}, { passive: true });

/* Whatever opens from a button and lies over the page at it: a menu, or facts to read. Escape, a click outside or on that button puts it away, and so does going on with Tab. */
const panel = (props, ...inside) => el('div', { class: 'picks', popover: 'auto', ...props }, inside), away = () => document.querySelectorAll('.picks:popover-open').forEach(n => n.hidePopover());
/* A menu: a list to choose from, walked with the arrows, their letters, Home and End. Left goes back to the row that opened it, and Escape or a click outside puts it away. `rows` are made by `choice`, or open a list of their own, see glop.within. */
const walk = e => {
  e.stopPropagation();  // so the list around this one stays where it is
  const list = e.currentTarget, typing = e.target.nodeName === 'INPUT', rows = [...list.querySelectorAll('button')].filter(b => b.closest('.picks') === list && b.checkVisibility({ visibilityProperty: true })), at = rows.indexOf(document.activeElement), to = { ArrowDown: at + 1, ArrowUp: Math.max(at, 0) - 1, ...typing ? {} : { Home: 0, End: -1 } }[e.key];
  if (e.key === 'Tab') away();
  else if (to != null) { e.preventDefault(); (at === 0 && to < 0 && finder(list) || rows.at(to % rows.length))?.focus(); }
  else if (typing) return;
  else if (e.key === 'ArrowLeft' && list.parentNode.closest('.picks')) { e.preventDefault(); list.hidePopover(); list.parentNode.firstChild.focus(); }
  else if (e.key.length === 1 && e.key !== ' ' && !e.ctrlKey && !e.metaKey) [...rows.slice(at + 1), ...rows].find(r => r.innerText.toLowerCase().startsWith(e.key.toLowerCase()))?.focus();
};
/* A menu with more rows to choose from than this starts with a search field, whatever menu it is. Neither the one for all or none, above the line, nor a heading counts. */
const MANY = 10, finder = menu => menu?.querySelector(':scope > .finder input');
const among = menu => [...menu.querySelectorAll(':scope > :is(button, .opener):not(:has(~ hr))')], leading = n => !n.matches('.under') && !!n.nextElementSibling?.matches('.under');
/* Leaves the rows with these words in their name, and a heading while a row under it is left. */
const narrow = menu => {
  const words = finder(menu).value.toLowerCase().split(/\s+/).filter(Boolean); let under = false, any = false;
  for (const n of among(menu).toReversed()) {
    const name = [...(n.matches('button') ? n : n.firstChild).children].filter(c => !c.matches('.chosen')).map(c => c.textContent).join(' ').toLowerCase(), is = leading(n) ? under : words.every(w => name.includes(w));
    n.classList.toggle('out', !is); under = n.matches('.under') && (under || is); any ||= is;
  }
  menu.classList.toggle('sought', words.length > 0); menu.lastChild.hidden = any;
};
const list = (id, label, rows) => {
  const menu = panel({ id, role: 'menu', 'aria-label': label, onkeydown: walk, ontoggle: e => {
    const n = e.currentTarget, field = finder(n);
    if (e.newState === 'open') (field || n.querySelector(':scope > [aria-checked=true]') || n.querySelector('button')).focus();
    else {
      if (field) { field.value = ''; narrow(n); }
      if (n.parentNode.closest('.picks') && (n.contains(document.activeElement) || document.activeElement === document.body)) n.parentNode.firstChild.focus();  // a browser gives the focus back only for the first menu
    }
  } }, rows);
  if (among(menu).filter(n => !leading(n)).length <= MANY) return menu;
  menu.prepend(el('div', { key: 'finder', class: 'finder' }, el('label', { class: 'search' }, glop.icon('search'), el('input', { type: 'search', placeholder: 'Find', 'aria-label': 'Find', oninput: e => narrow(e.target.closest('.picks')) }))));
  menu.append(el('p', { key: 'none', class: 'soft', hidden: true }, 'No matches'));
  finder(menu).value = finder(document.getElementById(id))?.value || ''; narrow(menu);  // drawn again, it still shows what the words in its field leave
  return menu;
};
const opens = (id, ...keys) => ({ type: 'button', 'aria-haspopup': 'menu', popovertarget: id, onkeydown: e => { if (keys.includes(e.key)) { e.preventDefault(); e.stopPropagation(); document.getElementById(id).showPopover({ source: e.currentTarget }); } } });
const choice = (key, role, checked, run, ...inside) => el('button', { key, type: 'button', role, tabindex: -1, 'aria-checked': checked == null ? null : String(checked), onclick: run }, inside), line = key => el('hr', { key });
/* A button of any look with its menu. `props` are the button's own. */
glop.menu = (id, label, props, face, rows) => el('span', { key: id, class: 'opener' }, el('button', { 'aria-label': label, ...props, ...opens(id, 'ArrowDown', 'ArrowUp') }, face), list(id, label, rows));
/* Facts, each value beside its name, leaving out those without one. */
glop.pairs = rows => el('dl', {}, rows.filter(([, v]) => v != null && v !== '').map(([k, v]) => el('div', {}, el('dt', {}, k), el('dd', {}, v))));
/* The button that ends the quiet line of an event, and what it opens: every property types.json gives an event, but for who did it, since the line says that. There is none when nothing more is known. The two belong together without an id, as one event can be in several places at once. */
glop.eventInfo = own => {
  const known = (glop.feeds.project?.types?.calculated || []).filter(p => p.for?.event && p.id !== 'by').map(p => [p.name, glop.property(p, { properties: own })]).filter(([, v]) => v), name = 'Event info';
  if (!known.length) return null;
  const facts = panel({ role: 'dialog', 'aria-label': name }, el('div', { class: 'facts' }, glop.pairs(known))), button = el('button', { type: 'button', class: 'plain', title: name, 'aria-label': name, 'aria-haspopup': 'dialog', onkeydown: e => { if (e.key === 'Tab') away(); } }, glop.icon('info'));
  button.popoverTargetElement = facts;
  return el('span', { key: 'info', class: 'opener' }, button, facts);
};
/* A button with its menu, and once something of its own differs from how it started, a reset joined to its right end. `run` puts back `what` it is about, and there is none without it. */
glop.resets = (menu, what, run) => el('span', { key: menu._key, class: 'joined' }, menu, run ? el('button', { key: 'reset', type: 'button', title: `Reset ${what}`, 'aria-label': `Reset ${what}`, onclick: e => { e.currentTarget.parentNode.querySelector('button').focus(); run(); } }, glop.icon('reset')) : null);
/* A row of a menu that opens a menu of its own beside it. It says what is chosen in there. */
glop.within = (id, name, says, rows, sign) => el('span', { key: id, class: 'opener deeper' }, el('button', { role: 'menuitem', tabindex: -1, ...opens(id, 'ArrowRight') }, sign, el('span', {}, name), el('span', { class: 'chosen' }, says), glop.icon('right')), list(id, name, rows));
/* The rows of a filter: tick any of `options`, and the menu stays open. `every` is the first, for no tick at all. `picked` holds the ids of the ticked ones, which `set` changes. Options one after the other can stand `under` the same heading, { id, name }, which ticks all of them or none. */
glop.ticks = ({ every, options, picked, set }) => {
  const box = (key, ids, face) => { const all = ids.every(id => picked.includes(id)); return choice(key, 'menuitemcheckbox', all, () => set(now => all ? now.filter(id => !ids.includes(id)) : [...new Set([...now, ...ids])]), face); }, inside = row => { row.classList.add('under'); return row; };
  return [choice('all', 'menuitemcheckbox', !picked.length, () => set(() => []), el('span', {}, every)), line('first'), options.map((o, i) => {
    const row = box('choice:' + o.id, [o.id], el('span', { class: o.tone ? 'status ' + glop.dot(o) : null }, o.name));
    return !o.under ? row : [o.under === options[i - 1]?.under ? null : box('head:' + o.under.id, options.filter(c => c.under === o.under).map(c => c.id), el('strong', {}, o.under.name)), inside(row)];
  })];
};
/* What ticks come to in a few words: one or two names, or the first and how many more. */
glop.ticked = ({ options, picked }) => {
  const on = options.filter(o => picked.includes(o.id)).map(o => o.name);
  return on.length > 2 ? `${on[0]} and ${on.length - 1} more` : on.join(', ');
};
/* The icons for some rows, with the room of one where a row has none and another has. */
glop.signs = all => { const own = all.map(p => glop.iconOf(p)); return own.map(i => i || (own.some(Boolean) ? el('span', { class: 'icon group-icon none' }) : null)); };
/* The rows to choose exactly one of `options`, each { id, name, sign }, and the menu closes. A choice for none, `none`, comes first. */
glop.radios = ({ options, picked, set, none }) => {
  const row = o => choice('choice:' + o.id, 'menuitemradio', o.id === picked, e => { e.currentTarget.closest('.picks').hidePopover(); set(o.id); }, o.sign, el('span', {}, o.name));
  return [none ? [row(none), line('first')] : null, options.map(row)];
};
/* The same as a button of its own, which says what is chosen and keeps the width of the longest it could say. Without a choice it says its label. `end` is a way to have none again, { name, run }. */
glop.choose = ({ id, label, options, picked, set, end }) => {
  const says = options.find(o => o.id === picked)?.name || label;
  return el('span', { key: id, class: 'chooser', 'data-choices': [...options.map(o => o.name), ...picked == null || end ? [label] : []].join('\n') },
    el('button', { class: 'pick', 'aria-label': says === label ? says : `${label}: ${says}`, ...opens(id, 'ArrowDown', 'ArrowUp') }, el('span', {}, says), glop.icon('down')),
    list(id, label, glop.radios({ options, picked, set: v => v === '' ? end.run() : set(v), none: end && { id: '', name: end.name } })));
};

/* One row whatever its width. When what it holds needs more room than there is, it gives way step by step, which its styles say: the buttons lose their words, then `fold` hides what is only a shortcut, then the rest gets short. It is found out from the room there is, after each drawing and when the width changes. */
const FOLDS = 4, folded = new Map(), fold = bar => {
  const key = bar.dataset.row, says = bar.clientWidth + bar.textContent + bar.getElementsByTagName('button').length;
  if (!bar.clientWidth || bar._says === says && bar.dataset.fold === String(folded.get(key) || 0)) return;
  let n = 0; bar._says = says;
  do bar.dataset.fold = n; while (bar.scrollWidth > bar.clientWidth && n++ < FOLDS);
  n = Math.min(n, FOLDS);
  if (n !== (folded.get(key) || 0)) { folded.set(key, n); glop.draw(); }
};
const rows = new ResizeObserver(all => all.forEach(r => fold(r.target)));
/* `make` is told how far the row has given way. */
glop.oneRow = (key, props, make) => {
  queueMicrotask(() => document.querySelectorAll('[data-row]').forEach(n => { if (!n._seen) { n._seen = true; rows.observe(n); } fold(n); }));
  return el('div', { key, 'data-row': key, 'data-fold': folded.get(key) || 0, ...props }, make(folded.get(key) || 0));
};

/* The times of everything that loads, in milliseconds: how long before it says so, how long the ring then stays at least, so it never blinks, and how long one thing takes to fade into the next. */
const TIMES = { wait: 250, stay: 500, fade: 170 }, calm = matchMedia('(prefers-reduced-motion: reduce)');
const fade = (node, to) => node.animate([{ opacity: 1 - to }, { opacity: to }], { duration: calm.matches ? 0 : TIMES.fade, fill: 'both' });
/* Lies over the place of something until it is there, in the background of that place, and then fades away from it. So what loads quickly only fades in. When it takes longer than a moment, a ring turns around the icon of its kind. It turns by itself, also while the page is busy. It stays long enough to be seen, counted from the first frame that shows it, and when none has shown it yet it doesn't come at all. A `small` one has only the icon, and a `clear` one leaves what is under it in sight.
   `show` puts a picture in place of the icon, which fades in when it comes `late`. `to(share)` says how much is done, and that only shows when it goes on for long. Whoever put `node` in place ends it with `end`, or with `end(true)` when there is nothing to fade to. */
glop.loading = (icon, { small, clear } = {}) => {
  const done = el('span', { 'aria-hidden': 'true' }), says = el('span', { class: 'unseen', role: 'status' }), ring = small ? null : el('div', { class: 'turning' }, el('i'), done);
  let sign = icon ? el('div', { class: 'sign' }, glop.icon(icon)) : null, coming = [], since = null, long = false, counts = false;
  const node = el('div', { class: 'loading' + (small ? ' small' : '') + (clear ? ' clear' : '') }, ring, sign, small ? null : says), parts = [ring, sign].filter(Boolean);
  const count = () => { const to = long && !!done.textContent; if (to === counts) return; counts = to; fade(done, +to); if (sign) fade(sign, +!to); };
  for (const n of [...parts, done]) n.style.opacity = 0;
  let timer = setTimeout(() => {
    says.textContent = 'Loading'; coming = parts.filter(n => n.isConnected).map(n => fade(n, 1));
    coming[0]?.ready.then(() => { since = performance.now(); timer = setTimeout(() => { long = true; count(); }, TIMES.stay); }, () => {});  // a busy page can draw that frame much later
  }, TIMES.wait);
  return {
    node, to(share) { done.textContent = share < 1 ? Math.floor(share * 100) + '%' : ''; count(); },  // once all of it is unpacked there is more to do
    show(image, late) { sign?.remove(); sign = null; node.prepend(image); if (late) fade(image, 1); },
    end(now) {
      clearTimeout(timer); if (since == null) for (const a of coming) a.cancel();
      if (now) return node.remove();
      setTimeout(() => { fade(node, 0).onfinish = () => node.remove(); }, ring && since != null ? Math.max(0, since + TIMES.stay - performance.now()) : 0);
    },
  };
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
  const on = row.querySelector('[aria-current]'), a = row.getBoundingClientRect(), b = on?.getBoundingClientRect(), fade = side => row.parentNode.classList.contains(side) ? glop.style('fade') : 0;
  if (b && (b.left < a.left + fade('before') || b.right > a.right - fade('after'))) { row.scrollLeft += (b.left + b.right - a.left - a.right) / 2; ends(row); }
};
/* The open tab comes into view when another opens or the row gets a new width. Otherwise a row you moved stays where you put it. */
const sizes = new ResizeObserver(rows => rows.forEach(r => reveal(r.target)));
const settle = () => document.querySelectorAll('.tabs').forEach(row => {
  /* An icon's drawing starts a little inside its box, each at its own place. The first one is moved by that much, so what you see starts on the margin. */
  const first = row.querySelector(':scope > :first-child > .icon > svg'), box = first?.getBBox();
  if (box?.width) first.style.marginLeft = `calc(var(--icon-2) * ${(.85 - box.x) / 24})`;  // half of its line, in a drawing of 24
  const at = [...row.children].findIndex(n => n.hasAttribute('aria-current'));
  if (row._at == null) sizes.observe(row);
  if (row._at !== at) { row._at = at; reveal(row); } else ends(row);
});

/* Every pill belongs to a group, and the group sets its color and its icon. A group is a property, known by the name people read, so it looks the same on every page.
   Those in ALWAYS are the same on every dashboard, with gray only for the plain tags. Any other starts at a color made from its name and moves on while that one is taken. With more groups than colors some share one, and the order they choose in keeps those off the same card. A card with more than eight groups has to repeat a color anyway, and in rare layouts a smaller one does too.
   The icon is the one the property names, and when it names none, or another on the same card has it already, a plain one. */
const COLORS = ['violet', 'teal', 'pink', 'olive', 'orchid', 'cyan', 'indigo', 'lime'], ALWAYS = { stage: 'violet', requirement: 'teal', 'file type': 'pink', tags: 'gray' };
const turns = group => { const from = [...group].reduce((n, c) => (n * 31 + c.codePointAt(0)) % 9973, 0); return COLORS.map((_, i) => COLORS[(from + i) % COLORS.length]); };
const groups = () => glop.once('groups', () => {
  const labels = c => c.properties.filter(p => p.kind === 'choice' && p.id !== 'status' && !p.names).map(p => p.name.toLowerCase()), all = [...Object.values(glop.feeds).flatMap(f => Object.values(f.collections)), glop.collection('activity')];
  /* The groups one record can show together. */
  const together = all.map(labels);
  /* Groups found in the most places choose first, since they have the most others to differ from. */
  const places = name => together.filter(t => t.includes(name)).length, color = new Map(Object.entries(ALWAYS)), icon = new Map(), own = new Map(all.flatMap(c => c.properties).filter(p => p.icon).map(p => [p.name.toLowerCase(), p.icon]));
  const every = [...new Set(together.flat())].sort().sort((a, b) => places(b) - places(a)), near = name => together.filter(t => t.includes(name)).flat();
  for (const name of every.toSorted((a, b) => own.has(b) - own.has(a))) {
    const beside = new Set(near(name).map(o => icon.get(o))), free = i => GROUP_ICONS[i] && !beside.has(i);
    icon.set(name, [own.get(name), ...PLAIN, ...glop.groupIcons.toReversed()].find(free) || PLAIN[0]);
  }
  for (const name of every.filter(name => !color.has(name))) {
    const taken = new Set(color.values()), beside = new Set(near(name).map(o => color.get(o)));
    color.set(name, turns(name).find(c => !taken.has(c)) || turns(name).find(c => !beside.has(c)) || turns(name)[0]);
  }
  return { color, icon };
});
/* The icon of a group, by its name. In a pill it says that name, to whoever points at it or has it read out, and beside the name it only repeats. `icon` is for a group no record shows, such as a fact about a file. */
glop.groupIcon = (group, { icon, says } = {}) => el('span', { class: 'icon group-icon', ...says ? { role: 'img', 'aria-label': group } : { 'aria-hidden': 'true' } }, draw('svg', { viewBox: '-1 -1 16 16' }, draw('path', { d: GROUP_ICONS[groups().icon.get(String(group).toLowerCase()) || icon] || GROUP_ICONS[PLAIN[0]] })));
/* The same for a property. One whose values are all records of one type has the icon of that type, and any other that isn't shown as pills has none. */
glop.iconOf = p => {
  if (p.kind !== 'choice' || p.id === 'status') return null;
  const icons = new Set((p.choices || []).map(c => glop.typeOf(glop.find(c.record)?.record).icon)), [icon] = icons;
  return icon && icons.size === 1 ? glop.icon(icon) : p.names ? null : glop.groupIcon(p.name);
};
glop.pill = (text, group, icon) => { const name = String(group).toLowerCase(); return el('span', { class: 'pill ' + (groups().color.get(name) || turns(name)[0]), title: `${group}: ${text}` }, glop.groupIcon(group, { icon, says: true }), text); };
/* Where something stands. Never a pill: pills are labels, and a status is the one thing about a record that moves. */
glop.status = (text, status) => el('span', { class: 'status ' + glop.dot(status) }, text);
/* The classes for the color of a status, a whole one or only its `tone`. Everything that shows a status has them. Only that of a record can be hollow, and only that of a step weak, which both say themselves. */
glop.dot = status => ((typeof status === 'string' ? status : status?.tone) || 'plain') + (status?.hollow ? ' hollow' : status?.weak ? ' weak' : '');
/* The arrow of anything that opens and closes and stays that way. A click turns this one, with Alt also everything under it, and with Shift and Alt everything in the view, seen or not. `inside` is what it holds, or a function that turns more than this one: it is told where to, and whether that is the whole view. `name` says what it opens, and `face` is what stands beside the arrow as part of the button, for a heading that has no record to open. */
const ALT = /Mac|iP/.test(navigator.platform) ? 'Option' : 'Alt', folds = n => n?.querySelectorAll ? [n, ...n.querySelectorAll('[aria-expanded]')] : [], VIEW = '.under, .room, dialog, main';
glop.fold = (key, now, inside, name, ...face) => {
  const turn = (e, whole) => {
    if (!e.altKey) return glop.remember(key, { open: !now });
    if (typeof inside === 'function') return inside(!now, whole);
    folds(e.currentTarget.closest(whole ? VIEW : '.group, .finding')).forEach(b => b.onfold?.(!now)); glop.draw();
  };
  const does = now ? 'close' : 'open';
  return el('button', { type: 'button', class: 'plain fold' + (face.length ? ' wide' : ''), 'aria-expanded': String(now), 'aria-label': name, title: `${ALT}+click to ${does} all under this\nShift+${ALT}+click to ${does} all in this view`,
    onfold: to => { if (typeof inside === 'function') return inside(to); glop.remember(key, { open: to }, true); if (!now) [inside].flat(9).flatMap(folds).forEach(b => b.onfold?.(to)); },
    onmousedown: e => { if (e.shiftKey) e.preventDefault(); },  // or the words on the way would be selected
    onclick: e => turn(e, e.shiftKey), onkeydown: e => { if (e.altKey && (e.key === 'Enter' || e.code === 'Space')) { e.preventDefault(); turn(e, e.shiftKey); } } }, glop.icon('right'), face);
};
/* What a click on a row does, wherever one stands: it opens its record, as its name does, which is the first link in it. Its arrow opens and closes what is under it, and nothing else on the row does. Any other link or button does what it always does, and selecting words is no click. */
glop.pressed = {
  onclick: e => {
    const link = e.currentTarget.querySelector('a'), named = link?.contains(e.target);
    if (named ? !e.altKey : e.target.closest('a, button') || String(getSelection())) return;
    e.preventDefault(); glop.through(e, link);  // with Alt a browser would save the page instead
  },
};
/* What a heading over some records says: what they have in common and how many there are. One that is a record works like a row, so all of it is one piece that opens the record. */
glop.heads = ({ link, name, look }, count) => link ? el('span', { class: 'content', ...glop.pressed }, el('a', { class: 'named fact', href: glop.linkTo(link) }, glop.picture(glop.find(link).record, true), el('span', {}, name)), count) : [look, count];
/* The same with an arrow, wherever they stand under it. One that is a record has the arrow beside it, and any other is one button with it. */
const heads = (line, fold) => { const says = glop.heads(line, many(line.count)); return fold && !line.link ? fold(says) : [fold ? fold() : el('span', { class: 'leaf' }), says]; };
/* Things that have something in common, under one heading. The heading is a status, or whatever `look` draws. */
glop.group = (key, { link, name, tone, hollow, weak, look = glop.status(name, { tone, hollow, weak }), count, open = true }, ...inside) => {
  const can = count > 0, now = can && (glop.memory(key).open ?? open);
  return el('section', { key, class: 'group', 'aria-label': name }, el('h3', {}, heads({ link, name, look, count }, can && ((...face) => glop.fold(key, now, inside, name, ...face)))), now ? el('div', { class: 'inside-group' }, inside) : null);
};
/* Whether a group is there: something has its value, or it is a record that is among them itself. */
glop.holds = g => g.rows.length > 0 || !!g.itself;
/* Several groups, leaving out the empty ones: { id, name, tone with hollow or weak, or look, rows, open } each, and `draw` for the rows of one. */
glop.groups = (key, all, draw) => all.filter(glop.holds).map(g => glop.group(`${key}:${g.id}`, { ...g, count: g.rows.length }, draw(g.rows, g.id)));

/* "full" adds the year and time zone, for places where the exact moment matters. "clock" leaves out the date, for places under a day's own heading. "date" is only the day. The year is there when it is not this one. */
glop.time = (at, how) => {
  const d = new Date(at), date = how === 'clock' ? {} : { month: 'short', day: 'numeric', ...d.getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' } }, full = how === 'full' ? { year: 'numeric', timeZoneName: 'short' } : {};
  if (how === 'date') return el('time', { datetime: at, title: d.toLocaleString() }, d.toLocaleDateString(undefined, date));
  return el('time', { datetime: at, title: d.toLocaleString() }, d.toLocaleString(undefined, { ...date, hour: 'numeric', minute: '2-digit', ...full }));
};
glop.clock = s => { const all = Math.round(s * 10); return `${Math.floor(all / 600)}:${(all % 600 / 10).toFixed(1).padStart(4, '0')}`; };
glop.size = n => n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';

/* A record can hold one choice or several. */
glop.chosen = (def, record) => { if (def.id === 'status') return record.status ? [record.status] : []; const own = [record.properties[def.id] ?? []].flat(); return (def.choices || []).filter(c => own.includes(c.id)); };

/* The card of a record, beside whatever has its link in `data-look`. That is any name that leads to another record, but no row or heading of its own, which says most of it already. It waits a moment, and closes when you move away or on Escape. It is the usual card, `inert`, so it only shows: a click on the name opens the record. */
let small = null, soon = 0;
const over = card => el('div', { class: 'glance', popover: 'manual', role: 'tooltip', inert: true }, card), glance = document.body.appendChild(over());
const shut = () => { clearTimeout(soon); if (small) { small = null; glance.hidePopover(); glop.morph(glance, over()); } };
const peek = on => {
  shut();
  const found = on.isConnected && glop.find(on.dataset.look);
  if (!found) return;
  small = on; glance.showPopover(); glop.morph(glance, over([glop.card({ data: found.name, collection: found.collection }, found.record)]));
  /* Below the name, above it where there is more room, and beside it where neither is enough. */
  const a = on.getBoundingClientRect(), b = glance.getBoundingClientRect(), gap = glop.style('space-1'), edge = glop.style('space-2'), below = a.bottom + gap + b.height <= innerHeight - edge, above = a.top - gap - b.height >= edge, within = (at, size, room) => Math.max(edge, Math.min(at, room - size - edge));
  glance.style.left = `${within(below || above ? a.left : a.right + gap, b.width, innerWidth)}px`; glance.style.top = `${below ? a.bottom + gap : above ? a.top - gap - b.height : within(a.top, b.height, innerHeight)}px`;
};
const near = e => { const on = e.target.closest?.('[data-look]'); if (on && on === small) return; shut(); if (on && e.pointerType !== 'touch' && (e.type !== 'focusin' || on.matches(':focus-visible'))) soon = setTimeout(peek, 400, on); };
for (const type of ['pointerover', 'focusin']) addEventListener(type, near, { passive: true });
for (const type of ['pointerdown', 'scroll', 'hashchange', 'blur']) addEventListener(type, shut, { capture: true, passive: true });
document.documentElement.addEventListener('pointerleave', shut);
/* It goes before anything else that Escape closes. */
addEventListener('keydown', e => { if (e.key === 'Escape' && small) { e.preventDefault(); e.stopImmediatePropagation(); shut(); } }, true);

/* What follows a name wherever it stands: that it is a fork, then that its data has a problem. Each says more when you point at it. */
glop.marks = record => {
  const [bad, ...more] = record.problems || [], mark = (name, says, kind) => el('span', { class: 'mark ' + kind, title: says }, glop.icon(name, says));
  return [glop.staged(record)?.fork ? mark('fork', glop.forked(record), 'fork') : null, bad ? mark('failed', bad.split('\n')[0] + (more.length ? ` (and ${more.length} more)` : ''), 'bad') : null];
};
/* How one choice of a property looks wherever it stands: a status has its dot, the name of a thing is plain text, and anything else is a pill. */
glop.look = (def, choice) => def.id === 'status' ? glop.status(choice.name, choice) : !def.names ? glop.pill(choice.name, def.name) : choice.record ? glop.record(choice.record, choice.name) : el('span', { class: 'fact', title: choice.about }, choice.name);
/* The name of a record wherever a line names it, always with its sign in front: the picture of a user, or the icon of its type. It opens the record, at `to` when that isn't its usual address, and pointing at it shows its card. Only where its picture or icon stands already, such as at the start of its row, its name goes without. */
glop.record = (link, name, to) => { const r = glop.find(link)?.record; return r ? el('a', { class: 'fact named-record', href: to || glop.linkTo(link), 'data-look': link }, glop.typeIcon(r), el('span', {}, r.name)) : el('span', { class: 'fact' }, name); };
/* Who did something, as who.schema.json has it: a user of the team by ID, and anyone else by a name that is only text. */
glop.user = ({ by }) => glop.find('team/' + by) ? glop.record('team/' + by) : by;
/* The picture of a user: two letters on their own color. Its shape says what they are, and a screen reader hears that and no letters. */
glop.face = r => { const own = sort(r); return el('span', { class: `icon face ${r.face.color}`, role: 'img', 'aria-label': own.name }, draw('svg', { viewBox: '0 0 24 24' }, draw('rect', { width: 24, height: 24, rx: own.shape === 'circle' ? 12 : 6 }), draw('text', { x: 12, y: 12 }, r.face.letters))); };
const sort = r => glop.typeOf(r).types?.find(t => t.id === r.properties['user-type']) || {};
/* A property whose value alone doesn't say what it is comes after its name, wherever no heading says that already. */
glop.named = (def, record) => { const own = [glop.property(def, record)].flat().filter(Boolean); return own.length && (def.names || ['link', 'share', 'number'].includes(def.kind)) ? el('span', { class: 'fact' }, def.name, ' ', own) : own; };
/* Whether a choice is the record that has it, such as the epic of an epic. */
const itself = glop.itself = (c, r) => !!c.record && (c.record === r.id || glop.find(c.record)?.record === r);
/* One property, shown the way its kind calls for. */
glop.property = (def, record) => {
  const value = glop.value(record, def.id);
  if (def.id === 'status') return record.status ? glop.look(def, record.status) : null;
  if (value == null || value === '') return null;
  /* What leads others is its own value of that property, which goes without saying where the record itself is shown. */
  if (def.kind === 'choice') { const all = [value].flat().map(v => def.choices?.find(c => c.id === v) || { name: v }).filter(c => !itself(c, record)); return all.length ? all.map(c => glop.look(def, c)) : null; }
  if (def.kind === 'link') return el('a', { href: value.link, target: '_blank', rel: 'noopener', title: value.link }, value.name);
  if (def.kind === 'share') return glop.share(value, def.name);
  if (def.kind === 'date') return el('span', { class: 'fact' }, def.name, ' ', glop.time(value + 'T00:00', 'date'));
  if (def.kind === 'date-time') return el('span', { class: 'fact' }, def.name, ' ', glop.time(value));
  if (def.kind === 'number') return value ? el('span', { class: 'fact' }, value.toLocaleString()) : null;
  return el('span', { class: 'fact' }, value);
};
/* A number from 0 to 1 as a bar. Its percent shows when you point at it. It is blue until all of it is done and then green, also when the percent only rounds to 100. */
glop.share = (value, name) => { const done = Math.round(value * 100); return el('span', { class: `share ${value < 1 ? 'blue' : 'green'}`, title: `${done}%`, role: 'meter', 'aria-label': name, 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': done, 'aria-valuetext': `${done}%` }, el('i', { style: `--of:${value}` })); };
/* When a record began and last changed stands at its end on its own, so it is never among the rest. */
const DATES = ['at', 'created'];
/* Each on its own row, and only when there is something to say: where it stands and `beside`, such as its stage, its labels, then the rest as quiet text ending with when it last changed. */
glop.properties = (collection, record, only, at, beside) => {
  const wanted = only.map(id => collection.properties.find(p => p.id === id)).filter(Boolean), kind = p => p.id === 'status' ? 'status' : p.kind === 'choice' && !p.names ? 'label' : 'fact';
  const all = which => wanted.filter(p => kind(p) === which).flatMap(p => glop.named(p, record)).filter(Boolean), status = all('status'), labels = all('label'), facts = [...all('fact'), ...at ? [glop.time(at)] : []];
  const rows = [status.length || beside ? el('div', { class: 'standing' }, status, beside ? el('span', { class: 'soft' }, beside) : null) : null, labels.length ? el('div', { class: 'pills' }, labels) : null, facts.length ? el('p', { class: 'quiet' }, facts) : null];
  return rows.some(Boolean) ? el('div', { class: 'properties' }, rows) : null;
};
glop.problems = list => list?.length ? glop.notice('red', el('ul', {}, list.map(p => el('li', {}, p)))) : null;

/* Text with a little formatting. Everything is added as text, so nothing written in a file can run here. */
const INLINE = /(`[^`]+`)|\*\*([^*]+)\*\*|\*([^*\s][^*]*)\*|!\[([^\]]*)\]\(([^)]+)\)|\[([^\[\]]+)\]\(([^)]+?)(?:\s+"[^"]*")?\)/g;
function inline(text, show, leads) {
  const out = []; let last = 0;
  for (const m of text.matchAll(INLINE)) {
    out.push(text.slice(last, m.index));
    const web = /^(https?:\/\/|#)/.test(m[7]), to = web ? m[7] : m[7] && leads?.(m[7]);
    out.push(m[1] ? el('code', {}, m[1].slice(1, -1)) : m[2] ? el('strong', {}, m[2]) : m[3] ? el('em', {}, m[3]) : m[5] ? show ? show(m[5], m[4]) : m[0] : to ? el('a', { href: to, target: to[0] === '#' ? null : '_blank', rel: 'noopener' }, inline(m[6])) : inline(m[6]));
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
/* `asked_for` in records.py reads a document the same way, so change both together. `show` draws a file at its place in the text, from its path and the words that go with it. `shelf` draws a block marked `files`, which has one [name](path) on each line. `leads` is the address a link to a file goes to, and without one only its words show. */
glop.text = (source, show, shelf, leads) => {
  const out = [], words = text => inline(text, show, leads), lines = String(source || '').replace(/\r/g, '').split('\n');
  for (let i = 0; i < lines.length;) {
    const l = lines[i];
    const run = (test, strip) => { const rows = []; while (i < lines.length && test.test(lines[i])) rows.push(lines[i++].replace(strip, '')); return rows; };
    /* Items with blank lines between them are one list, or each would start counting again. One after a blank line stands apart. */
    const list = (tag, mark, props) => {
      const rows = [];
      for (let next = i; mark.test(lines[next] || '');) {
        const apart = next > i; i = next;
        rows.push(...run(mark, mark).map((t, n) => el('li', { class: apart && !n ? 'apart' : null }, words(t))));
        for (next = i; next < lines.length && !lines[next].trim();) next++;
      }
      out.push(el(tag, props, rows));
    };
    if (!l.trim()) { i++; continue; }
    if (l.startsWith('```')) { const code = []; for (i++; i < lines.length && !lines[i].startsWith('```'); i++) code.push(lines[i]); i++; out.push(shelf && /^```\s*files\s*$/.test(l) ? shelf(code.filter(c => c.trim()).map(c => c.match(/\[([^\]]*)\]\(([^)]+)\)/)?.slice(1) || ['', c.trim()])) : el('pre', {}, code.join('\n'))); }
    else if (/^#{1,4} /.test(l)) { out.push(el('h4', {}, words(l.replace(/^#+ /, '')))); i++; }
    else if (/^\s*[-*] /.test(l)) list('ul', /^\s*[-*] /);
    else if (/^\s*\d+\. /.test(l)) list('ol', /^\s*\d+\. /, { start: parseInt(l) });
    else if (l.startsWith('>')) out.push(el('blockquote', {}, words(run(/^>/, /^> ?/).join(' '))));
    else if (/^\|.*\|\s*$/.test(l)) {
      const rows = run(/^\|/, /^$/).map(r => r.trim().slice(1, -1).split('|').map(c => c.trim())), body = rows.filter(r => !r.every(c => /^:?-+:?$/.test(c)));
      out.push(el('div', { class: 'scroll' }, el('table', {}, body.map((r, n) => el('tr', {}, r.map(c => el(n ? 'td' : 'th', {}, words(c))))))));
    } else { const p = []; while (i < lines.length && lines[i].trim() && !/^(#{1,4} |\s*[-*] |\s*\d+\. |>|```|\|)/.test(lines[i])) p.push(lines[i++]); if (!p.length) p.push(lines[i++]); out.push(...paragraphs(words(p.join(' ')).flat())); }
  }
  return el('div', { class: 'text' }, out);
};
glop.plain = source => String(source || '').replace(/^[ \t]*\|[ \t|:-]+\|[ \t]*\r?\n?/gm, '').replace(/^[ \t]*\|(.*)\|[ \t]*$/gm, (_, row) => row.split('|').map(c => c.trim()).join(', ')).replace(/^(```.*\n?|#{1,4} |> ?)/gm, '').replace(/^\s*[-*] /gm, '· ').replace(/!?\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/`([^`]+)`|\*\*([^*]+)\*\*|\*([^*\s][^*]*)\*/g, '$1$2$3').trim();

/* The stages of an asset, each with its status in words and that status's color. An optional one nobody has started has neither. */
glop.stages = record => {
  const all = glop.workflow();
  return (glop.staged(record)?.stages || []).map(g => { const now = all.find(c => c.id === g.status); return { ...g, tone: now ? glop.dot(now) : 'none', says: now ? now.name + (g.planned > 1 ? ` · ${g.finished} of ${g.planned} done` : '') : 'Optional · not started' }; });
};
/* How far a record is, as the strip of its card. An asset has one piece for each stage that counts, which an optional one does once it has a step. Anything else with progress has one bar. */
glop.progress = (collection, record) => {
  const all = glop.stages(record).filter(g => !g.optional).map(g => [g.tone, `${g.name}: ${g.says}`]);
  if (all.length) return el('div', { class: 'mini', role: 'img', 'aria-label': all.map(([, says]) => says).join(', ') }, all.map(([tone, says]) => el('i', { class: tone, title: says })));
  const done = collection.properties.find(p => p.id === 'progress'), value = done && glop.value(record, 'progress');
  return value == null ? null : glop.share(value, done.name);
};
/* A record is drawn as a card, a list row or a table row. A list shows the open one beside it, and anywhere else it opens over the page. */
/* A click on one thing that counts as a click on another, in a new tab if asked. */
glop.through = (e, to, altKey = false) => to?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, altKey, ctrlKey: e.ctrlKey, metaKey: e.metaKey, shiftKey: e.shiftKey }));
/* What stands before the name of a record in a row, in Activity and in a heading that is a record. It is `inert` where it only shows, see style.css. Its type says in types.json what that is, and one that has none yet shows the icon of its type. A type without an icon has neither. All in one view take the same room, so names stand under each other. */
const PICTURES = { face: r => r.face && glop.face(r), cover: r => r.cover && glop.cover(r.cover, 'tiny:' + r.id) };
glop.picture = (r, inert) => { const { icon, name, picture } = glop.typeOf(r); return icon ? el('div', { class: 'tiny', inert }, PICTURES[picture](r) || el('span', { class: 'sign', title: name }, glop.icon(icon, name))) : null; };
/* How much room that is in a list or a table: as wide as the widest picture among its records and those that head them, also the ones under a closed arrow. None when none of them has one. */
const WIDE = { cover: 'thumb', face: 'icon-4' };
glop.pictured = ({ rows }, lines) => [...rows, ...lines.map(l => l.r).filter(Boolean)].reduce((most, r) => { const { icon, picture } = glop.typeOf(r); return Math.max(most, !icon ? 0 : glop.style(r[picture] ? WIDE[picture] : 'icon-2')); }, 0);
/* The picture of a row, or its place left empty where only others have one. */
const placed = ({ pictured }, r) => glop.picture(r) || (pictured ? el('div', { class: 'tiny' }) : null);
const title = r => el('span', { class: 'name' }, el('span', {}, r.name), glop.marks(r));
/* What a row of the list is beside: the open record, chosen in the address. */
const beside = to => { const [on, more] = to.split('?'); return glop.address({ ...glop.place(), step: null, sub: null, ...Object.fromEntries(new URLSearchParams(more)), on }); };
const row = (tag, { path, depth, open, look }, ...inside) => el(tag, { key: path, class: look ? 'nested heading' : open === undefined ? null : 'nested', style: depth ? `--depth:${depth}` : null, ...look ? {} : glop.pressed }, inside);
/* A value that isn't a record, which has nothing to open but what is under it. */
const heading = line => heads(line, (...face) => glop.fold(line.fold, line.open, line.turn, line.name, ...face)), many = count => count ? el('span', { class: 'soft' }, String(count)) : null;
/* One row of a list or a table, from glop.lines. In both the small picture of a sound plays it. Everything after the arrow is its `content`. `value` is what the list is sorted by, which ends the second line. */
glop.listRow = (ctx, line, on, value) => {
  if (line.look) return row('li', line, heading(line));
  const { r, link } = line, named = el('a', { class: 'named', href: beside(line.on), 'aria-current': on ? 'true' : null }, title(r));
  return row('li', line, glop.lead(ctx, line), el('div', { class: 'content' }, placed(ctx, r), el('div', { class: 'entry' }, el('div', { class: 'titled' }, named, many(line.count)), r.status || value ? el('div', { class: 'second' }, r.status ? glop.status(r.status.name, r.status) : null, value ? el('span', { class: 'value' }, value) : null) : null)));
};
glop.tableRow = (ctx, line, columns) => {
  if (line.look) return row('tr', line, el('th', { scope: 'row', colspan: columns.length }, el('div', {}, heading(line))));
  const { r, link } = line;
  return row('tr', line, columns.map(c => c.id === 'name'
    ? el('th', { scope: 'row' }, el('div', {}, glop.lead(ctx, line), el('div', { class: 'content' }, placed(ctx, r), el('a', { class: 'named', href: glop.linkTo(link) }, title(r)), many(line.count)))) : c.text ? el('td', { class: 'prose' }, el('div', {}, c.show(r))) : el('td', {}, c.show(r))));
};
/* What stands left of the title of a record, on its card and where it is open: the icon of its type, or the picture of a user. */
glop.typeIcon = r => { const { icon, name } = glop.typeOf(r); return !icon ? null : r.face ? glop.face(r) : el('span', { class: 'of', title: name }, glop.icon(icon, name)); };
/* A card reads top to bottom by how much it matters: the icon of its type and its name, words, its middle, anything added, then the small facts. The middle is its picture and how far it is, or what a user has on their hands. What it holds comes from its collection, so it is the same wherever it stands. */
glop.card = (ctx, r) => {
  const { name: data, collection, record, link } = glop.origin(ctx, r), inner = { ...ctx, data, collection, record };
  const shown = collection.shows || glop.tells(collection).map(p => p.id), stage = shown.includes('stage') && collection.properties.find(p => p.id === 'stage');
  const middle = record.cover ? glop.cover(record.cover, link) : record.works?.length ? working(record.works) : null, progress = glop.progress(collection, record), to = e => glop.through(e, e.currentTarget.closest('.card').querySelector('h3 a'));
  return el('article', { key: link, class: 'card' + (record.problems?.length ? ' bad' : '') },
    el('h3', glop.pressed, glop.typeIcon(record), el('a', { href: glop.linkTo(link) }, record.name, glop.marks(record))),
    record.about ? el('p', { class: 'about' }, glop.plain(record.about)) : null,
    record.problems?.length ? el('p', { class: 'about red-text' }, record.problems[0]) : null,
    middle || progress ? el('div', { class: 'middle' }, middle, progress ? el('div', { class: 'track', onclick: to }, progress) : null) : null, glop.slot('card', inner),
    glop.foot(glop.properties(collection, record, shown.filter(id => !['stage', 'progress', ...DATES].includes(id)), shown.includes('at') && record.at, stage && glop.chosen(stage, record)[0]?.name)));
};
/* What a user has on their hands, the first few by name, one on each line. */
const FEW = 3, working = links => {
  const all = links.map(l => glop.find(l)).filter(Boolean), more = all.length - FEW;
  return el('div', { class: 'works' }, el('ul', {}, all.slice(0, FEW).map(({ link, record: r }) => el('li', {}, glop.record(link), glop.status(r.status.name, r.status)))), more > 0 ? el('p', {}, `${more} more`) : null);
};
/* In the place of a card, for an asset that something points to and the project does not have. */
glop.lost = link => el('article', { key: link, class: 'card lost' }, el('h3', {}, link.replace('.assets/', '.')), el('div', { class: 'middle' }, glop.cover({ kind: 'no-asset' }, link)));
/* Pills and dates, always together and always last. */
glop.foot = (...rows) => rows.some(Boolean) ? el('div', { class: 'foot' }, rows) : null;
glop.forked = record => `Forked from ${record.detail.fork.origin.name} at ${record.detail.fork.stageName}`;

/* What happened, newest first, under a heading for each day. A log about `many` things, which is their collection, leads with the picture of the one an event is about, which is one link with its name, and all words stand beside it: its name, what happened, then anything longer. In a log of its own that would repeat, so there who wrote something leads, a review like a comment, and anything else is one quiet line. The dot has the color of where the thing stood then, and says so when you point at it. */
const day = at => new Date(at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
glop.timeline = (events, many) => {
  const days = new Map();
  for (const e of events) { const name = day(e.at); days.has(name) ? days.get(name).push(e) : days.set(name, [e]); }
  return el('div', { class: 'days' }, [...days].map(([name, own]) => el('section', { key: name }, el('h4', {}, name), el('ol', { class: 'timeline' }, own.map(e => happened(e, many))))));
};
function happened(e, many) {
  const dot = el('i', { title: e.status?.name, role: e.status ? 'img' : null, 'aria-label': e.status?.name });
  if (e.draw) return el('li', { key: e.id, class: glop.dot(e.status || e.tone) }, dot, e.draw());
  const from = many && glop.find(e.mentions?.[0]), about = many && (from?.record.name || e.properties.of), written = e.about || e.files?.length, { by } = e.properties;
  /* Whoever it was given to is named at its end. */
  const whom = glop.find(e.whom)?.record, what = el('span', { class: 'what' }, whom && e.name.endsWith(whom.name) ? [e.name.slice(0, -whom.name.length), glop.record(e.whom)] : e.name), where = many ? many.properties.filter(p => p.id === 'area').map(p => glop.property(p, e)) : [], who = by && (many || !written) ? el('span', {}, glop.user(e.properties)) : null;
  return el('li', { key: e.id, class: glop.dot(e.status || e.tone) }, dot, el('div', { class: many ? 'about' : null },
    many ? el('strong', {}, from ? el('a', { href: glop.linkTo(from.link), 'data-look': from.link }, glop.picture(from.record, true), el('span', {}, about)) : about) : written ? el('strong', {}, by ? glop.user(e.properties) : e.name) : null,
    many && written ? el('p', {}, what) : null, e.about ? glop.text(e.about) : null, e.files?.length ? glop.shelf(e.files, e.id) : null, e.results ? glop.results(e.results, e.id) : null,
    el('p', { class: 'quiet' }, many && written || !many && written && !by ? null : what, who, where, el('span', {}, glop.time(e.at, 'clock'), glop.eventInfo(e.properties)))));
}
});
