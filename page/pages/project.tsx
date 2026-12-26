/** One project, and what it says until that is there. */
import { useMemo } from 'react';
import { useLost } from '#page/data/connection.ts';
import { load } from '#page/data/load.ts';
import { ProjectContext, useSetup } from '#page/data/project.ts';
import { reach } from '#page/data/reach.ts';
import type { Gives } from '#page/data/router.ts';
import { Says } from '#page/pieces/says.tsx';
import { DrawingContext } from '#page/viewer/types.ts';
import { Frame } from './frame.tsx';
import { NoAnswer } from './no-answer.tsx';

type Projects = Gives<'projects'>;
interface Props {
  id: Projects['projects'][number]['id'];
  name: string;
  you: NonNullable<Projects['you']>;
}

export function Project({ id, name, you }: Props) {
  const { setup, error, stopped, read } = useSetup(id);
  const lost = useLost();
  const project = useMemo(() => setup && { id, setup, you }, [id, setup, you]);
  const drawing = useMemo(() => {
    if (!setup) return null;
    const { fileTypes: types, views, sections, properties } = setup;
    return { types, others: [...views, ...sections, ...properties], load, reach };
  }, [setup]);
  if (project) {
    return (
      <ProjectContext value={project}>
        <DrawingContext value={drawing}>
          <Frame stopped={stopped} />
        </DrawingContext>
      </ProjectContext>
    );
  }
  if (error) return <Says>{error.message}</Says>;
  if (lost) return <NoAnswer />;
  if (stopped?.why !== undefined) return <Says>{stopped.why}</Says>;
  return read === undefined ? null : (
    <Says>
      Reading {name} for the first time, {Math.floor(read * 100)}%
    </Says>
  );
}
