/** The one file of a step, which fills its stage. */
import type { File } from '#calls/shapes/files.ts';
import type { RecordId } from '#calls/shapes/ids.ts';
import { useFile } from '#page/data/file.ts';
import { memory, useMemory } from '#page/data/memory.ts';
import { Says } from '#page/pieces/says.tsx';
import { madeFor, mainOf, type Step } from '#page/views/steps.ts';
import { FileIn } from './file-in.tsx';
import { isAtTwo, Moment } from './file-moment.tsx';
import { NoAnswer } from './no-answer.tsx';
import { useKept } from '#page/views/file-kept.ts';

interface Props {
  record: RecordId;
  step: Step;
  /** Where the page remembers what somebody did in the asset. */
  place: string;
  /** Where its buttons go. */
  above: Element | null;
}

export function StepFile({ step, ...props }: Props) {
  const [moment, turn] = useMemory(memory.moment, `${props.record}/${step.id}`);
  const all = madeFor(step);
  const chosen = isAtTwo(step) && moment ? mainOf(moment === 'working' ? step.live : step.files) : undefined;
  const file = chosen ?? mainOf(all);
  if (!file) return null;
  const tools = isAtTwo(step) ? (
    <Moment isWorking={step.live.includes(file)} onTurn={(isWorking) => turn(isWorking ? 'working' : 'handed-in')} />
  ) : undefined;
  return <Filled {...props} {...{ file, tools }} step={step.id} />;
}

type FilledProps = Omit<Props, 'step'> & { file: File; step: Step['id']; tools: React.ReactNode };

function Filled({ file: { path }, record, step, place, above, tools }: FilledProps) {
  const { data, error } = useFile({ kind: 'file', path, record, step });
  const own = `${place}/${path}`;
  const kept = useKept(place, own);
  if (error) return <Says alone>This file is no longer available.</Says>;
  if (!data) return <NoAnswer isPicture />;
  return <FileIn corner place={own} known={data} {...{ kept, above, tools }} />;
}
