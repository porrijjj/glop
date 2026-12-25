/** The page: which project it is about, and what it says until that is there. */
import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import type { ProjectId } from '#calls/shapes/ids.ts';
import { readProject } from '#page/data/address.ts';
import { useConnection, useLost } from '#page/data/connection.ts';
import { ProjectContext, useSetup } from '#page/data/project.ts';
import type { Gives } from '#page/data/router.ts';
import { Says } from '#page/pieces/says.tsx';
import { Frame } from './frame.tsx';
import { SetUp } from './set-up.tsx';

type Projects = Gives<'projects'>['projects'];
type You = NonNullable<Gives<'projects'>['you']>;

const AGAIN = 2000;

export function App() {
  const { ask } = useConnection();
  const lost = useLost();
  const wanted = readProject();
  const choose = (projects: Projects) => (wanted === null ? projects[0] : projects.find(({ id }) => id === wanted));
  const { data, error } = useQuery({
    ...ask.projects.queryOptions({}),
    // Nothing says when a project comes or is back, so it is asked for while there is none to show
    refetchInterval: ({ state }) => (choose(state.data?.projects ?? [])?.state ?? 'missing') === 'missing' && AGAIN,
  });
  if (error) return <Says>{error.message}</Says>;
  if (!data) return lost ? <NotRunning /> : null;
  if (!data.you) return <SetUp />;

  const project = choose(data.projects);
  if (!project) {
    return <Says>{wanted === null ? 'No projects yet.' : `glop doesn’t know a project ${wanted}.`}</Says>;
  }
  return project.state === 'missing' ? (
    <Says>The folder of {project.name} isn’t there any more.</Says>
  ) : (
    <Project id={project.id} name={project.name} you={data.you} />
  );
}

function Project({ id, name, you }: { id: ProjectId; name: string; you: You }) {
  const { setup, error, stopped, read } = useSetup(id);
  const lost = useLost();
  const project = useMemo(() => setup && { id, setup, you }, [id, setup, you]);
  if (project) {
    return (
      <ProjectContext value={project}>
        <Frame stopped={stopped} />
      </ProjectContext>
    );
  }
  if (error) return <Says>{error.message}</Says>;
  if (lost) return <NotRunning />;
  if (stopped?.why !== undefined) return <Says>{stopped.why}</Says>;
  return read === undefined ? null : (
    <Says>
      Reading {name} for the first time, {Math.floor(read * 100)}%
    </Says>
  );
}

const NotRunning = () => <Says>glop isn’t running. This page goes on by itself once it is.</Says>;
