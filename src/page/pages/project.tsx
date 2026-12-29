/** One project, and what it says until that is there. */
import { useMemo } from 'react';
import { useLost } from '#page/data/connection.ts';
import { ProjectContext, useSetup } from '#page/data/project.ts';
import type { Gives } from '#page/data/router.ts';
import { BroughtIcons } from '#page/pieces/icon.tsx';
import { LostAlone } from './alone.tsx';
import { Frame } from './frame.tsx';
import { ProjectComing } from './page-coming.tsx';
import { ProjectHeader } from './project-header.tsx';
import { Start } from './start.tsx';

type Projects = Gives<'projects'>;
interface Props {
  id: Projects['projects'][number]['id'];
  name: string;
  you: NonNullable<Projects['you']>;
}

const NO_ICONS = {};

export function Project({ id, name, you }: Props) {
  const { setup, error, stopped, read } = useSetup(id);
  const lost = useLost();
  const project = useMemo(() => setup && { id, setup, you }, [id, setup, you]);
  if (!project && lost && !error) return <LostAlone />;
  const why = error?.message ?? stopped?.why;
  // The app begins with the last project, so there has to be a way to the others from here
  if (!project && why !== undefined) return <Start you={you}>{why}</Start>;
  return (
    <BroughtIcons value={setup?.icons ?? NO_ICONS}>
      <ProjectHeader {...{ id, name, you, setup }} />
      {project ? (
        <ProjectContext value={project}>
          <Frame stopped={stopped} />
        </ProjectContext>
      ) : (
        <ProjectComing {...{ id, name, read }} />
      )}
    </BroughtIcons>
  );
}
