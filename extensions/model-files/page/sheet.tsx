/** Where one model is drawn, and turned by dragging it. */
import { useCallback, useRef, type PointerEvent } from 'react';
import type { Spot } from '#page/for-extensions.ts';
import type { Stage } from './stage.ts';

const lookOfPointer = {
  turns: 'model-turns',
  points: 'model-points',
  opens: 'model-opens',
};

interface SheetProps {
  stage: Stage;
  n: 0 | 1;
  says: string;
  does?: keyof typeof lookOfPointer;
  /** What to do with the place somebody clicks. */
  point?: ((at: Spot | undefined) => void) | undefined;
  className: string;
}

/** How far the pointer may move in a click, which turns nothing. */
const CLICK = 4;

/** Somebody began to drag before it was there, so it turns from where the pointer is now. */
function takeOver({ currentTarget, pointerId, pointerType, clientX, clientY }: PointerEvent): void {
  const where = { pointerId, pointerType, clientX, clientY };
  currentTarget.dispatchEvent(new PointerEvent('pointerdown', { ...where, button: 0, buttons: 1, bubbles: true }));
}

export function Sheet({ stage, n, says, does = 'turns', point: tell, className }: SheetProps) {
  const open = useCallback(
    (canvas: HTMLCanvasElement | null) => (canvas ? stage.open(n, canvas) : undefined),
    [stage, n],
  );
  const from = useRef<{ x: number; y: number }>(null);
  const isClick = ({ clientX, clientY }: { clientX: number; clientY: number }) =>
    from.current !== null && Math.hypot(clientX - from.current.x, clientY - from.current.y) <= CLICK;
  const letGo = (event: PointerEvent) => {
    if (tell && isClick(event)) tell(stage.pick(event));
  };
  return (
    <canvas
      ref={open}
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- nothing can be drawn on an `img`
      role="img"
      tabIndex={0}
      aria-label={says}
      // It may stand in a link, which a browser would drag away instead of turning the model
      draggable
      onDragStart={(event) => event.preventDefault()}
      onPointerDown={(event) => {
        from.current = { x: event.clientX, y: event.clientY };
      }}
      onPointerMove={(event) => {
        if (does === 'opens' && from.current === null && event.buttons === 1) takeOver(event);
      }}
      onPointerUp={letGo}
      onClick={(event) => {
        if (!isClick(event)) event.preventDefault(); // somebody turned it, and it may stand in a link
      }}
      className={`ring-inside ${lookOfPointer[does]} ${className}`}
    />
  );
}
