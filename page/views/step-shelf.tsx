/** All files that a step holds, small and in groups. */
import type { File } from '#calls/shapes/files.ts';
import { useFileLinks } from './file-links.ts';
import { FileTile } from './files.tsx';
import { Grouped } from './grouped.tsx';
import type { Step } from './steps.ts';

export function StepShelf({ place, step }: { place: string; step: Step }) {
  const linkTo = useFileLinks();
  const tileOf = (file: File, kind: string) => {
    const id = `${kind} ${file.path}`;
    return <FileTile key={id} file={file} href={file.link ?? linkTo(file.path)} />;
  };
  const all = [
    ...step.live.map((file) => ({ id: file.path, workflow: undefined, tile: tileOf(file, 'live') })),
    ...step.files.map((file) => ({ id: file.path, workflow: file.workflow, tile: tileOf(file, 'handed in') })),
  ];
  return <Grouped place={place} all={all} />;
}
