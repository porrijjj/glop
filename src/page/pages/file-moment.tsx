/** Which of two moments of a file somebody sees. */
import { useEffect, useRef } from 'react';
import { Either } from '#page/pieces/either.tsx';
import type { Step } from '#page/views/steps.ts';

/** Its maker's own file and the one that was handed in are the same thing at two moments, so you see one and can switch. */
export const isAtTwo = ({ live, files }: Step) => live.length > 0 && files.length > 0;

/** Somebody has just used one. It goes with the file it was above, so the next one has the focus instead. */
let hasTurned = false;

interface MomentProps {
  isWorking: boolean;
  onTurn: (isWorking: boolean) => void;
}

export function Moment({ isWorking, onTurn }: MomentProps) {
  const around = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!hasTurned) return;
    hasTurned = false;
    around.current?.querySelector<HTMLElement>('[aria-pressed=true]')?.focus({ preventScroll: true });
  }, []);
  return (
    <span ref={around} className="flex">
      <Either
        label="File version"
        options={[
          { id: 'working', name: 'Working' },
          { id: 'handed-in', name: 'Handed in' },
        ]}
        picked={isWorking ? 'working' : 'handed-in'}
        onPick={(id) => {
          const toWorking = id === 'working';
          if (toWorking === isWorking) return;
          hasTurned = true;
          onTurn(toWorking);
        }}
      />
    </span>
  );
}
