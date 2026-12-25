/** The one file of a step, which fills its stage. */
import { useEffect, useRef, useState } from 'react';
import type { File } from '#calls/shapes/files.ts';
import type { RecordId } from '#calls/shapes/ids.ts';
import { useFile } from '#page/data/file.ts';
import { memory, useMemory } from '#page/data/memory.ts';
import { Either } from '#page/pieces/either.tsx';
import { Says } from '#page/pieces/says.tsx';
import { madeFor, mainOf, type Step } from '#page/views/steps.ts';
import { FileIn } from './file-in.tsx';
import { useKept } from './file-kept.ts';

interface Props {
  record: RecordId;
  step: Step;
  /** Where the page remembers what somebody did in the asset. */
  place: string;
  /** Where its buttons go. */
  above: Element | null;
}

export function StepFile({ step, ...props }: Props) {
  const [hasTurned, setTurned] = useState(false);
  const [moment, turn] = useMemory(memory.moment, `${props.record}/${step.id}`);
  const all = madeFor(step);
  const chosen = isAtTwo(step) && moment ? mainOf(moment === 'working' ? step.live : step.files) : undefined;
  const file = chosen ?? mainOf(all);
  if (!file) return null;
  const tools = isAtTwo(step) ? (
    <Moment
      isWorking={step.live.includes(file)}
      hasTurned={hasTurned}
      onTurn={(isWorking) => {
        setTurned(true);
        turn(isWorking ? 'working' : 'handed-in');
      }}
    />
  ) : undefined;
  return <Filled {...props} {...{ file, tools }} step={step.id} />;
}

type FilledProps = Omit<Props, 'step'> & { file: File; step: Step['id']; tools: React.ReactNode };

function Filled({ file: { path }, record, step, place, above, tools }: FilledProps) {
  const { data, error } = useFile({ kind: 'file', path, record, step });
  const own = `${place}/${path}`;
  const kept = useKept(place, own);
  if (error) return <Says alone>This file is no longer available.</Says>;
  return data ? <FileIn corner place={own} known={data} {...{ kept, above, tools }} /> : null;
}

/** Its maker's own file and the one that was handed in are the same thing at two moments, so you see one and can switch. */
export const isAtTwo = ({ live, files }: Step) => live.length > 0 && files.length > 0;

interface MomentProps {
  isWorking: boolean;
  /** Somebody has just used it. It goes with the file it was above, so this one has the focus instead. */
  hasTurned?: boolean;
  onTurn: (isWorking: boolean) => void;
}

export function Moment({ isWorking, hasTurned = false, onTurn }: MomentProps) {
  const around = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!hasTurned || document.activeElement !== document.body) return;
    around.current?.querySelector<HTMLElement>('[aria-pressed=true]')?.focus({ preventScroll: true });
  }, [hasTurned]);
  return (
    <span ref={around} className="flex">
      <Either
        label="File"
        options={[
          { id: 'working', name: 'Working' },
          { id: 'handed-in', name: 'Handed in' },
        ]}
        picked={isWorking ? 'working' : 'handed-in'}
        onPick={(id) => onTurn(id === 'working')}
      />
    </span>
  );
}
