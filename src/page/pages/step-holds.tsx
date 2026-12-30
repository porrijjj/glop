/** All the files of a step, or why there are none. */
import type { ComponentProps } from 'react';
import { StepShelf } from '#page/views/step-shelf.tsx';
import { ShelfBelow } from './shelf-below.tsx';
import { NoFile } from './no-file.tsx';

export const StepHolds = ({ place, step, ...known }: ComponentProps<typeof NoFile> & { place: string }) => (
  <>
    {step && step.empty === undefined ? <StepShelf place={place} step={step} /> : <NoFile {...known} step={step} />}
    <ShelfBelow place={place} workflow={known.workflow} stage={known.stage} />
  </>
);
