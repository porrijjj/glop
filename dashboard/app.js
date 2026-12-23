/* The frame around every page: which page, which tab, what is open on top, and when it last changed. */
glop.extend((add, glop) => {
'use strict';
const { el, icon } = glop;
let message;
glop.say = text => { message = text; glop.draw(); setTimeout(() => { if (message === text) { message = null; glop.draw(); } }, 4000); };

glop.frame = () => {
  const own = glop.feeds.project, pages = glop.pages(), place = glop.place();
  const page = pages.find(p => p.id === place.page) || pages[0], tab = page?.tabs.find(t => t.id === place.tab) || page?.tabs[0];
  document.title = [own?.name, page?.name].filter(Boolean).join(', ') || 'Dashboard';
  const notices = [...glop.trouble, ...Object.values(glop.feeds).flatMap(f => f.notices || [])], unsent = glop.unsent(), count = unsent.reduce((n, [, r]) => n + r.length, 0);
  const shut = e => { e.currentTarget.closest('details').open = false; };
  return [
    el('header', { class: 'top' },
      el('span', { class: 'project' }, own?.name),
      pages.length > 1 ? el('details', { class: 'menu', key: 'menu' }, el('summary', {}, icon(page.icon || 'grid'), page.name, icon('down')),
        el('nav', { 'aria-label': 'Pages' }, pages.map(p => el('a', { href: glop.address({ page: p.id }), 'aria-current': p === page ? 'page' : null, onclick: shut }, icon(p.icon || 'grid'), p.name))))
        : page ? el('span', { class: 'only' }, icon(page.icon || 'grid'), page.name) : null,
      el('span', { class: 'push' }),
      count ? el('button', { type: 'button', onclick: () => glop.copy(unsent) }, icon('comment'), `Copy ${count} ${count === 1 ? 'comment' : 'comments'}`) : null,
      el('span', { class: 'soft updated' }, 'Updated ', glop.updated() ? glop.time(glop.updated(), 'full') : 'never'),
      el('button', { type: 'button', class: 'plain', 'aria-label': 'Refresh now', title: 'Refresh now', onclick: () => glop.check().then(() => glop.say('Up to date.')) }, icon('refresh'))),
    page?.tabs.length > 1 ? glop.tabs(`tabs:${page.id}`, page.name, page.tabs.map(t => ({ name: t.name, icon: t.icon, href: glop.address({ page: page.id, tab: t.id }), on: t === tab && 'page' }))) : null,
    notices.length ? el('details', { key: 'notices', class: 'notices' }, el('summary', {}, icon('warning'), notices.length === 1 ? '1 warning' : `${notices.length} warnings`), el('ul', {}, notices.map(n => el('li', {}, n)))) : null,
    el('main', { key: `${page?.id}/${tab?.id}`, 'data-place': `${page?.id}/${tab?.id}` }, !page ? el('p', { class: 'empty' }, 'No assets or boards yet. They appear here once saved.')
      : page.missing ? el('p', { class: 'empty' }, `Page ${page.id} is not available. The skill that provides it may not be installed.`)
      : el('div', { class: ['panels', ...glop.lies(tab)].join(' '), style: `--across:${tab.columns || 1}` }, tab.panels.map(p => glop.panel(p, page.id, tab.id)))),
    over(place), glop.zoomed ? alone('zoom', () => { glop.zoomed = null; glop.draw(); }, glop.zoomed, 'zoom') : null,
    el('p', { class: 'said', role: 'status', hidden: !message }, message)];
};

const dialog = glop.dialog = (key, close, kind, ...inside) => el('dialog', { key, class: kind || null, 'data-place': key, oncancel: e => { e.preventDefault(); close(); }, onclick: e => { if (e.target === e.currentTarget) close(); } }, inside);
/* A file on its own needs no second bar: its viewer fills the dialog, and the viewer's header closes it. */
const alone = (key, close, file, name, foot) => dialog(key, close, 'zoom', glop.full(file, { close }, name), foot);
function over(place) {
  if (!place.open) return null;
  const found = glop.find(place.open), close = () => glop.go({ open: null, 'o-step': null, 'o-file': null });
  if (found?.collection.type === 'file' && found.record.files.length === 1) return alone('open', close, found.record.files[0], found.link, glop.foot(glop.properties(found.collection, found.record, null, found.record.at)));
  return dialog('open', close, found?.record.detail?.steps ? 'big' : '',
    el('div', { class: 'over' }, el('button', { type: 'button', class: 'plain', title: 'Close', 'aria-label': 'Close', onclick: close }, icon('close'))),
    el('div', { class: 'inside' }, found ? glop.detail(found, 'o-') : el('p', { class: 'empty' }, 'This record is no longer available.')));
}
document.addEventListener('pointerdown', e => document.querySelectorAll('details.menu[open]').forEach(d => { if (!d.contains(e.target)) d.open = false; }));
});
