/* The frame around every page: which page, which tab, what is open on top, and when it last changed. */
glop.extend((add, glop) => {
'use strict';
const { el, icon } = glop;
let message;
glop.say = text => { message = text; glop.draw(); setTimeout(() => { if (message === text) { message = null; glop.draw(); } }, 4000); };

glop.frame = () => {
  const own = glop.feeds.project, pages = glop.pages(), place = glop.place();
  const page = pages.find(p => p.id === place.page) || pages[0], tab = page?.tabs.find(t => t.id === place.tab) || page?.tabs[0];
  glop.here = `${page?.id}/${tab?.id}`;
  /* The project's name leads to Overview, or to the first page without one, at the address it had when you left it. */
  const home = pages.find(p => p.id === 'overview') || pages[0], left = `home:${home?.id}`;
  if (home && page === home) {
    const at = glop.address({ ...place, page: page.id, tab: tab?.id, over: [] });
    if (glop.memory(left).at !== at) glop.remember(left, { at }, true);
  }
  document.title = [own?.name, page?.name].filter(Boolean).join(', ') || 'Dashboard';
  const notices = [...glop.trouble, ...glop.misnamed(), ...Object.values(glop.feeds).flatMap(f => f.notices || [])], unsent = glop.unsent(), count = unsent.reduce((n, [, r]) => n + r.length, 0);
  const shut = e => { e.currentTarget.closest('details').open = false; }, leave = { onkeydown: e => { if (e.key === 'Escape' && e.currentTarget.open) { e.preventDefault(); shut(e); e.currentTarget.firstChild.focus(); } }, onfocusout: e => { if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) shut(e); } };
  return [
    el('header', { class: 'top' },
      el('span', { class: 'project' }, home ? el('a', { href: glop.memory(left).at || glop.address({ page: home.id }) }, own?.name) : own?.name),
      pages.length > 1 ? el('details', { class: 'menu', key: 'menu', ...leave }, el('summary', {}, icon(page.icon || 'grid'), page.name, icon('down')),
        el('nav', { 'aria-label': 'Pages' }, pages.map(p => el('a', { href: glop.address({ page: p.id }), 'aria-current': p === page ? 'page' : null, onclick: shut }, icon(p.icon || 'grid'), p.name))))
        : page ? el('span', { class: 'only' }, icon(page.icon || 'grid'), page.name) : null,
      el('span', { class: 'push' }),
      count ? el('button', { type: 'button', onclick: () => glop.copy(unsent) }, icon('comment'), `Copy ${count} ${count === 1 ? 'comment' : 'comments'}`) : null,
      el('span', { class: 'soft updated' }, 'Updated ', glop.updated() ? glop.time(glop.updated(), 'full') : 'never'),
      el('button', { type: 'button', class: 'plain', 'aria-label': 'Refresh now', title: 'Refresh now', onclick: () => glop.check().then(done => glop.say(done ? 'Up to date.' : 'Could not refresh.')) }, icon('refresh'))),
    page?.tabs.length > 1 ? glop.tabs(`tabs:${page.id}`, page.name, page.tabs.map(t => ({ name: t.name, icon: t.icon, href: glop.address({ page: page.id, tab: t.id }), on: t === tab && 'page' }))) : null,
    notices.length ? el('details', { key: 'notices', class: 'notices' }, el('summary', {}, icon('warning'), notices.length === 1 ? '1 warning' : `${notices.length} warnings`), el('ul', {}, notices.map(n => el('li', {}, n)))) : null,
    el('main', { key: glop.here }, !page ? el('p', { class: 'empty' }, 'No assets or tasks yet. They appear here once saved.')
      : page.missing ? el('p', { class: 'empty' }, `Page ${page.id} is not available. The skill that provides it may not be installed.`)
      : glop.view(tab, page.id)),
    glop.over(),
    el('p', { class: 'said', role: 'status', hidden: !message }, message)];
};

glop.draws('record', (link, id) => {
  const found = glop.find(id);
  return found && { name: found.record.name, look: glop.staged(found.record) ? 'big' : glop.typeOf(found.record).document ? 'document' : null, show: () => ({ title: glop.title(found.record), body: el('div', { class: 'inside' }, glop.detail(found, glop.inside(link))) }) };
});
document.addEventListener('pointerdown', e => document.querySelectorAll('details.menu[open]').forEach(d => { if (!d.contains(e.target)) d.open = false; }));
});
