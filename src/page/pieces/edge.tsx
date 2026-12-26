/** The edge of an area that can be dragged to give it more or less room. It lies in that area. */
import { useEffect, useRef, type KeyboardEvent, type PointerEvent } from 'react';

type Side = 'right' | 'left' | 'above';

interface Props {
  /** What it changes, such as "Width of the list". */
  label: string;
  /** Where in its area it is. */
  side: Side;
  /** While it is dragged, in pixels. The styles of the area say how far it can go. */
  onSize: (size: number) => void;
  /** Once it is let go, and without a size after a double click, which goes back to the usual one. */
  onKeep: (size?: number) => void;
}

/** How far one press of an arrow goes. */
const STEP = 20;
const steps: Record<Side, Record<string, number>> = {
  right: { ArrowLeft: -STEP, ArrowRight: STEP },
  left: { ArrowRight: -STEP, ArrowLeft: STEP },
  above: { ArrowDown: -STEP, ArrowUp: STEP },
};
const looks = {
  right: 'edge edge-right cursor-col-resize',
  left: 'edge edge-left cursor-col-resize',
  above: 'edge edge-above cursor-row-resize',
};

const along = (box: Element | null | undefined, side: Side) => {
  const { width = 0, height = 0 } = box?.getBoundingClientRect() ?? {};
  return side === 'above' ? height : width;
};
const sizeOf = (edge: Element, side: Side) => along(edge.parentElement, side);

/** Says which part of the room around its area the area has, in percent. */
function useSaid(side: Side) {
  const edge = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const { current } = edge;
    const area = current?.parentElement;
    const around = area?.parentElement;
    if (!area || !around) return () => {};
    const sizes = new ResizeObserver(() => {
      const share = along(area, side) / Math.max(1, along(around, side));
      current.ariaValueNow = String(Math.round(share * 100));
    });
    for (const one of [area, around]) sizes.observe(one);
    return () => sizes.disconnect();
  }, [side]);
  return edge;
}

/** Where the pointer is, counted in the way the area grows. */
const placeOf = ({ clientX, clientY }: PointerEvent, side: Side) =>
  side === 'right' ? clientX : -(side === 'left' ? clientX : clientY);

export function Edge({ label, side, onSize, onKeep }: Props) {
  const drag = useDrag(side, onSize, onKeep);
  const edge = useSaid(side);
  const press = (event: KeyboardEvent) => {
    const step = steps[side][event.key];
    if (step === undefined) return;
    event.preventDefault();
    onKeep(sizeOf(event.currentTarget, side) + step);
  };
  return (
    <div
      ref={edge}
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- `hr` never moves, and this does
      role="separator"
      aria-orientation={side === 'above' ? 'horizontal' : 'vertical'}
      aria-label={label}
      title={label}
      // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- the same
      tabIndex={0}
      {...drag}
      onDoubleClick={() => onKeep()}
      onKeyDown={press}
      className={`touch-none ring-inside ${looks[side]}`}
    />
  );
}

function useDrag(side: Side, onSize: Props['onSize'], onKeep: Props['onKeep']) {
  /** How much larger the area is than where the pointer is, while it is held. */
  const from = useRef<number>(null);
  const hasMoved = useRef(false);
  return {
    onPointerDown: (event: PointerEvent) => {
      if (event.button !== 0) return;
      event.preventDefault();
      event.currentTarget.setPointerCapture(event.pointerId);
      from.current = sizeOf(event.currentTarget, side) - placeOf(event, side);
      hasMoved.current = false;
    },
    onPointerMove: (event: PointerEvent) => {
      if (from.current === null) return;
      const to = Math.max(0, from.current + placeOf(event, side));
      hasMoved.current ||= Math.abs(to - sizeOf(event.currentTarget, side)) > 1;
      if (hasMoved.current) onSize(to);
    },
    onLostPointerCapture: ({ currentTarget }: PointerEvent) => {
      from.current = null;
      if (hasMoved.current) onKeep(sizeOf(currentTarget, side)); // as far as it could go
    },
  };
}
