/** A row that is wider than its place follows the mouse while you drag it, and the wheel while there is more that way. */
export function moveByHand(row: HTMLElement) {
  const controller = new AbortController();
  const { signal } = controller;
  let held: { x: number; from: number; moved: boolean } | null = null;

  const hold = ({ button, pointerType, clientX: x }: PointerEvent) => {
    held = button === 0 && pointerType === 'mouse' ? { x, from: row.scrollLeft, moved: false } : null;
  };
  const drag = ({ buttons, clientX, pointerId }: PointerEvent) => {
    if (!held || buttons % 2 === 0) return;
    if (!held.moved && Math.abs(clientX - held.x) > 4) {
      held.moved = true;
      row.setPointerCapture(pointerId);
    }
    if (held.moved) row.scrollLeft = held.from + held.x - clientX;
  };
  const click = (event: MouseEvent) => {
    if (held?.moved === true) event.preventDefault(); // it was a drag, so nothing opens
    held = null;
  };
  const wheel = (event: WheelEvent) => {
    if (event.ctrlKey) return; // that makes the page larger or smaller
    const was = row.scrollLeft;
    if (Math.abs(event.deltaY) > Math.abs(event.deltaX)) row.scrollLeft += event.deltaY;
    if (row.scrollLeft !== was) event.preventDefault();
  };
  row.addEventListener('pointerdown', hold, { signal });
  row.addEventListener('pointermove', drag, { signal });
  row.addEventListener('click', click, { signal });
  row.addEventListener('wheel', wheel, { signal, passive: false }); // React's own can't keep the page from scrolling
  return () => controller.abort();
}
