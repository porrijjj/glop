/** The page: which project it is about, and what it says until that is there. */
import { useQuery } from '@tanstack/react-query';
import { readProject } from '#page/data/address.ts';
import { useConnection } from '#page/data/connection.ts';
import type { Gives } from '#page/data/router.ts';
import { Says } from '#page/pieces/says.tsx';
import { NoAnswer } from './no-answer.tsx';
import { Project } from './project.tsx';
import { SetUp } from './set-up.tsx';

type Projects = Gives<'projects'>['projects'];

const AGAIN = 2000;

export function App() {
  const { ask } = useConnection();
  const wanted = readProject();
  const choose = (projects: Projects) => (wanted === null ? projects[0] : projects.find(({ id }) => id === wanted));
  const { data, error } = useQuery({
    ...ask.projects.queryOptions({}),
    // Nothing says when a project comes or is back, or that somebody has set up their user in another window
    refetchInterval: ({ state: { data: known } }) =>
      (!known?.you || (choose(known.projects)?.state ?? 'missing') === 'missing') && AGAIN,
  });
  if (error) return <Says>{error.message}</Says>;
  if (!data) return <NoAnswer />;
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
