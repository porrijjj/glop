/** All files that a step holds, small and in groups. */
import type { File } from '#calls/shapes/files.ts';
import { FileTile } from './files.tsx';
import { Grouped } from './grouped.tsx';
import type { Step } from './steps.ts';

function tileOf(file: File, kind: string) {
  const id = `${kind} ${file.path}`;
  return <FileTile key={id} file={file} />;
}

export function StepShelf({ place, step }: { place: string; step: Step }) {
  const all = [
    ...step.live.map((file) => ({ id: file.path, workflowProgress: undefined, tile: tileOf(file, 'live') })),
    ...step.files.map((file) => ({
      id: file.path,
      workflowProgress: file.workflowProgress,
      tile: tileOf(file, 'handed in'),
    })),
  ];
  return <Grouped place={place} all={all} />;
}
