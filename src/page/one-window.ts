/**
 * The app has one window. So whatever opens a link of Glopper in another one in a browser does what a click does there.
 */
function asClick(event: MouseEvent): void {
  const isElsewhere = event.button === 1 || (event.button === 0 && (event.ctrlKey || event.metaKey || event.shiftKey));
  const link = event.target instanceof Element ? event.target.closest('a') : null;
  if (!isElsewhere || link?.origin !== location.origin || link.target === '_blank') return;
  event.preventDefault();
  event.stopPropagation();
  link.click();
}

export function stayInOne(): void {
  // Before anything on the page hears of it, which would leave these to the browser
  addEventListener('click', asClick, { capture: true });
  addEventListener('auxclick', asClick, { capture: true }); // the middle button
}
