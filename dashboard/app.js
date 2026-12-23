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
  glop.shown.clear();
  const notices = [...glop.trouble, ...Object.values(glop.feeds).flatMap(f => f.notices || [])], unsent = glop.unsent(), count = unsent.reduce((n, [, r]) => n + r.length, 0);
  const shut = e => { e.currentTarget.closest('details').open = false; };
  return [
    el('header', { class: 'top' },
      el('span', { class: 'project' }, own?.name),
      pages.length > 1 ? el('details', { class: 'menu', key: 'menu' }, el('summary', {}, icon(page.icon || 'grid'), page.name, icon('down')),
        el('nav', { 'aria-label': 'Pages' }, pages.map(p => el('a', { href: glop.address({ page: p.id }), 'aria-current': p === page ? 'page' : null, onclick: shut }, icon(p.icon || 'grid'), p.name))))
        : page ? el('span', { class: 'only' }, icon(page.icon || 'grid'), page.name) : null,
      el('span', { class: 'push' }),
      count ? el('button', { type: 'button', onclick: () => glop.copy(unsent) }, icon('comment'), `Copy ${count} for your agent`) : null,
      el('span', { class: 'soft updated' }, 'Last updated ', glop.updated() ? glop.time(glop.updated(), 'full') : 'never'),
      el('button', { type: 'button', class: 'plain', 'aria-label': 'Look for changes now', title: 'Look for changes now', onclick: () => glop.check().then(() => glop.say('Up to date.')) }, icon('refresh'))),
    page?.tabs.length > 1 ? el('nav', { key: 'tabs', class: 'tabs', 'aria-label': page.name }, page.tabs.map(t => el('a', { href: glop.address({ page: page.id, tab: t.id }), 'aria-current': t === tab ? 'page' : null }, t.icon ? icon(t.icon) : null, t.name))) : null,
    notices.length ? el('details', { key: 'notices', class: 'notices' }, el('summary', {}, icon('open'), notices.length === 1 ? '1 thing to look at' : `${notices.length} things to look at`), el('ul', {}, notices.map(n => el('li', {}, n)))) : null,
    el('main', { key: `${page?.id}/${tab?.id}` }, !page ? el('p', { class: 'empty' }, 'Nothing here yet. Assets and boards show up as soon as they are saved.')
      : page.missing ? el('p', { class: 'empty' }, `No page called ${page.id} is available. The skill it comes from may not be installed.`)
      : el('div', { class: 'panels', style: `--across:${tab.columns || 1}` }, tab.panels.map(p => glop.panel(p, page.id, tab.id)))),
    over(place), glop.zoomed ? sheet('zoom', () => { glop.zoomed = null; glop.draw(); }, 'zoom', glop.full(glop.zoomed, {}, 'zoom'), [glop.zoomed.name]) : null,
    el('p', { class: 'said', role: 'status', hidden: !message }, message)];
};

const sheet = (key, close, kind, body, bar) => el('dialog', { key, class: 'sheet ' + kind, oncancel: e => { e.preventDefault(); close(); }, onclick: e => { if (e.target === e.currentTarget) close(); } },
  el('div', { class: 'over' }, bar, el('span', { class: 'push' }), el('button', { type: 'button', class: 'plain', 'aria-label': 'Close', onclick: close }, icon('close'))), el('div', { class: 'inside' }, body));
function over(place) {
  if (!place.open) return null;
  const found = glop.find(place.open), close = () => glop.go({ open: null, 'o-step': null, 'o-side': null, 'o-file': null, 'o-against': null });
  const row = [...glop.shown.values()].find(r => r.includes(place.open)) || [], at = row.indexOf(place.open);
  const step = (by, name, label) => el('button', { type: 'button', class: 'plain', 'aria-label': label, title: label, disabled: !row[at + by], onclick: () => { location.replace(glop.linkTo(row[at + by])); document.querySelector('dialog[open]')?.scrollTo(0, 0); } }, icon(name));
  return sheet('open', close, found?.record.detail?.steps ? 'big' : '', found ? glop.detail(found, 'o-') : el('p', { class: 'empty' }, 'This is no longer here.'),
    row.length > 1 ? [step(-1, 'left', 'Previous'), step(1, 'right', 'Next'), `${at + 1} of ${row.length}`] : null);
}
document.addEventListener('pointerdown', e => document.querySelectorAll('details.menu[open]').forEach(d => { if (!d.contains(e.target)) d.open = false; }));
});
