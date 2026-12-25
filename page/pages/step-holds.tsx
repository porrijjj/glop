/** All the files of a step, or why there are none. */
import type { ComponentProps } from 'react';
import { StepShelf } from '#page/views/step-shelf.tsx';
import { madeFor } from '#page/views/steps.ts';
import { NoFile } from './no-file.tsx';

export const StepHolds = ({ place, step, ...known }: ComponentProps<typeof NoFile> & { place: string }) =>
  step && madeFor(step).length > 0 ? <StepShelf place={place} step={step} /> : <NoFile {...known} step={step} />;
