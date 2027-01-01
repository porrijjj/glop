/**
 * The room for the button to the top at the end of whatever scrolls, or that would stay over the last line. What fits
 * without it gets none, since only the room would make it scroll then. `styles/page.css` says how much it is.
 */
const SCROLLS = 'data-scrolls';

function measure(scroller: Element): void {
  const { scrollTop, scrollHeight, clientHeight } = scroller;
  // Only without the room can it tell whether all fits, since the scroll bar can be gone then too
  if (scrollHeight < 2 * clientHeight) scroller.removeAttribute(SCROLLS);
  scroller.toggleAttribute(SCROLLS, scroller.scrollHeight > scroller.clientHeight);
  if (scroller.scrollTop !== scrollTop) scroller.scrollTop = scrollTop;
}

const watched = new WeakSet<Element>();
/** Hears of everything together, once a frame, so nothing is measured while the page changes. */
const sizes = new ResizeObserver((all) => {
  const changed = all.flatMap(({ target }) => [target, target.parentElement]);
  for (const one of new Set(changed)) if (one && watched.has(one)) measure(one);
});
const contents = new MutationObserver((all) => {
  for (const { target, addedNodes } of all)
    for (const one of [target, ...addedNodes]) if (one instanceof Element) sizes.observe(one);
});

/** From now on it has its room whenever it scrolls. */
export function giveRoom(scroller: Element): void {
  if (watched.has(scroller)) return;
  watched.add(scroller);
  for (const one of [scroller, ...scroller.children]) sizes.observe(one);
  contents.observe(scroller, { childList: true });
  measure(scroller);
}
