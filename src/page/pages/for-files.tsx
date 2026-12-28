/** What everything that shows a file needs: how each type draws one, how to load it, and how to learn what is behind a link. */
import { useMemo, type ReactNode } from 'react';
import type { ProjectId } from '#calls/shapes/ids.ts';
import { load } from '#page/data/load.ts';
import type { Setup } from '#page/data/project.ts';
import { reach } from '#page/data/reach.ts';
import { useLooks } from '#page/data/websites.ts';
import { LookContext } from '#page/pieces/looks.ts';
import { DrawingContext } from '#page/viewer/types.ts';

interface Props {
  project: ProjectId;
  setup: Setup;
  children: ReactNode;
}

export function ForFiles({ project, setup, children }: Props) {
  const drawing = useMemo(() => {
    const { fileTypes: types, views, sections, recordTabs, properties } = setup;
    return { types, others: [...views, ...sections, ...recordTabs, ...properties], load, reach };
  }, [setup]);
  return (
    <DrawingContext value={drawing}>
      <LookContext value={useLooks(project)}>{children}</LookContext>
    </DrawingContext>
  );
}
