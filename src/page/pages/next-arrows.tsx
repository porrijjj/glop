/** The two arrows below an open file, which lead to those around it, and which one it is. The arrow keys do the same. */
import { useEffect, useEffectEvent } from 'react';
import type { Path } from '#calls/shapes/ids.ts';
import { Icon } from '#page/pieces/icon.tsx';
import { useNextFile, type NextFile } from './next-file.ts';

/** Whatever goes left and right itself. */
const WALKS = 'input, textarea, select, [contenteditable], [role=slider], [role=separator], [role=toolbar]';

function scrollsAlong(from: Element): boolean {
  for (let one: Element | null = from; one; one = one.parentElement)
    if (one.scrollWidth > one.clientWidth && /auto|scroll/u.test(getComputedStyle(one).overflowX)) return true;
  return false;
}

/** Whether the keys belong to something else now. */
function isTaken(event: KeyboardEvent): boolean {
  const { target, defaultPrevented, altKey, ctrlKey, metaKey, shiftKey } = event;
  if (defaultPrevented || altKey || ctrlKey || metaKey || shiftKey) return true;
  if (document.fullscreenElement || document.querySelector(':popover-open')) return true;
  return target instanceof Element && (target.closest(WALKS) !== null || scrollsAlong(target));
}

interface Props {
  link: Parameters<typeof useNextFile>[0];
  known: Parameters<typeof useNextFile>[1];
}

/** Nothing for a file that has no others beside it. */
export function NextArrows({ link, known }: Props) {
  const around = useNextFile(link, known);
  return around && <Arrows {...around} />;
}

function Arrows({ says, previous, next, go }: NextFile) {
  const press = useEffectEvent((event: KeyboardEvent) => {
    const isLeft = event.key === 'ArrowLeft';
    if ((!isLeft && event.key !== 'ArrowRight') || isTaken(event)) return;
    event.preventDefault();
    void go(isLeft ? previous : next);
  });
  useEffect(() => {
    const hear = (event: KeyboardEvent) => press(event);
    document.addEventListener('keydown', hear);
    return () => document.removeEventListener('keydown', hear);
  }, []);
  return (
    <div className="next-arrows">
      <Arrow side="left" label="Previous file" to={previous} go={go} />
      <span className="px-2 text-2 font-2 whitespace-nowrap tabular-nums">{says}</span>
      <Arrow side="right" label="Next file" to={next} go={go} />
    </div>
  );
}

interface ArrowProps extends Pick<NextFile, 'go'> {
  side: 'left' | 'right';
  label: string;
  to: Path | undefined;
}

/** One that leads nowhere keeps the focus, so the keyboard stays here. */
const Arrow = ({ side, label, to, go }: ArrowProps) => (
  <button
    type="button"
    title={label}
    aria-label={label}
    aria-disabled={to === undefined}
    onClick={() => void go(to)}
    className="next-arrow group"
  >
    <span
      className={`flex h-control-2 w-control-2 items-center justify-center rounded-2 ${to === undefined ? '' : 'group-hover:bg-point'}`}
    >
      <span className={`flex ${to === undefined ? 'opacity-off' : ''}`}>
        <Icon name={side} />
      </span>
    </span>
  </button>
);
