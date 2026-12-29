/** All files that a step holds, small and in groups. */
import { FileTile } from './files.tsx';
import { Grouped } from './grouped.tsx';
import type { Step } from './steps.ts';

export const StepShelf = ({ place, step: { files, workflowProgress } }: { place: string; step: Step }) => (
  <Grouped
    place={place}
    all={files.map((file) => ({
      id: file.path,
      workflowProgress: file.workflowProgress ?? workflowProgress,
      tile: <FileTile key={file.path} file={file} />,
    }))}
  />
);
