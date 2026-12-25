/** One project, and what it says until that is there. */
import { useMemo } from 'react';
import { useLost } from '#page/data/connection.ts';
import { ProjectContext, useSetup } from '#page/data/project.ts';
import type { Gives } from '#page/data/router.ts';
import { Says } from '#page/pieces/says.tsx';
import { ForFiles } from './for-files.tsx';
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
  if (project) {
    return (
      <ProjectContext value={project}>
        <ForFiles project={project.id} setup={project.setup}>
          <Frame stopped={stopped} />
        </ForFiles>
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
