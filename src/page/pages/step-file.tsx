/** The one file of a step, which fills its stage. */
import type { File } from '#calls/shapes/files.ts';
import type { RecordId } from '#calls/shapes/ids.ts';
import { useFile } from '#page/data/file.ts';
import { Says } from '#page/pieces/says.tsx';
import { useKept } from '#page/views/file-kept.ts';
import { mainOf, type Step } from '#page/views/steps.ts';
import { FileSoon } from './file-soon.tsx';

interface Props {
  record: RecordId;
  step: Step;
  /** Where the page remembers what somebody did in the record. */
  place: string;
  /** Where its buttons go. */
  above: Element | null;
}

export function StepFile({ step: { id, files }, ...props }: Props) {
  const file = mainOf(files);
  return file ? <Filled {...props} file={file} step={id} /> : null;
}

type FilledProps = Omit<Props, 'step'> & { file: File; step: Step['id'] };

function Filled({ file, record, step, place, above }: FilledProps) {
  const { path } = file;
  const { data, error } = useFile({ kind: 'file', path, record, step });
  const own = `${place}/${path}`;
  const kept = useKept(place, own);
  if (error) return <Says alone>This file is no longer available.</Says>;
  return <FileSoon corner place={own} known={data} {...{ file, kept, above }} />;
}
