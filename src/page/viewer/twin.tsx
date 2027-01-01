/** Two files that are compared: side by side, split by a line, or laid over each other. */
import type { CSSProperties, PointerEvent, ReactNode } from 'react';
import { Corner } from './corner.tsx';
import type { Kept } from './kept.ts';
import { wayOf, type Way } from './sides.ts';

interface Side {
  name: string;
  shows: ReactNode;
}

interface Props {
  sides: readonly [Side, Side];
  kept: Pick<Kept, 'side' | 'turnTo' | 'comparison' | 'keepComparison'>;
  /** They can be seen as one. Without it they only stand side by side. */
  asOne?: boolean;
}

const HALF = 50;
const FULL = 100;

/** The second one lies over the first, and this much of it shows. */
const looks: Record<Way, (cut: number) => CSSProperties> = {
  beside: () => ({}),
  split: (cut) => ({ clipPath: `inset(0 0 0 ${cut}%)` }),
  overlay: (cut) => ({ opacity: 1 - cut / FULL }),
};

export function Twin({ sides, kept, asOne = false }: Props) {
  const { comparison, keepComparison } = kept;
  const { cut = HALF } = comparison ?? {};
  const way = asOne ? wayOf(comparison?.way) : 'beside';
  const move = (to: number) => keepComparison({ ...comparison, cut: to });
  const [first, second] = sides;
  const isOver = way !== 'beside';
  return (
    <div className="flex size-full flex-col">
      <div className="min-h-0 flex-1">
        <div className={`twin ${isOver ? 'grid-cols-1' : 'twin-beside'}`}>
          <section aria-label={first.name} className="twin-pane twin-first">
            {first.shows}
          </section>
          <section aria-label={second.name} className="twin-pane twin-second" style={looks[way](cut)}>
            {second.shows}
          </section>
          {way === 'split' && <Divider cut={cut} move={move} />}
          <div className="twin-first file-corner left-2">
            <Corner name={first.name} opens="info" kept={kept} />
          </div>
          <div className={`twin-second file-corner ${isOver ? 'right-2' : 'left-2'}`}>
            <Corner name={second.name} opens="info:2" kept={kept} />
          </div>
        </div>
      </div>
      {isOver && <Ends names={[first.name, second.name]} cut={cut} move={move} />}
    </div>
  );
}

interface Cut {
  cut: number;
  move: (cut: number) => void;
}

/** Only for the mouse and a finger. For the keyboard there is the slider. */
function Divider({ cut, move }: Cut) {
  const follow = ({ currentTarget, pointerId, clientX }: PointerEvent) => {
    const around = currentTarget.parentElement?.getBoundingClientRect();
    if (!around || !currentTarget.hasPointerCapture(pointerId)) return;
    move(Math.min(FULL, Math.max(0, (FULL * (clientX - around.left)) / around.width)));
  };
  return (
    <div
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        follow(event);
      }}
      onPointerMove={follow}
      className="divider"
      style={{ left: `${cut}%` }}
    />
  );
}

const Ends = ({ names: [first, second], cut, move }: Cut & { names: readonly [string, string] }) => (
  <div className="flex h-control-3 flex-none items-center gap-3 bg-raised px-4 py-2">
    <span>{first}</span>
    <input
      type="range"
      min={0}
      max={FULL}
      value={cut}
      aria-label={`Compare ${first} and ${second}`}
      onChange={(event) => move(event.target.valueAsNumber)}
      className="min-w-0 flex-1 accent-firm"
    />
    <span>{second}</span>
  </div>
);
