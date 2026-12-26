/** The page: which project it is about, and what it says until that is there. */
import { useQuery } from '@tanstack/react-query';
import { readProject } from '#page/data/address.ts';
import { useConnection, useLost } from '#page/data/connection.ts';
import type { Gives } from '#page/data/router.ts';
import { Alone } from './alone.tsx';
import { NOT_RUNNING } from './no-answer.tsx';
import { Project } from './project.tsx';
import { NO_PROJECTS } from './projects.tsx';
import { SetUp } from './set-up.tsx';
import { Start } from './start.tsx';

type Projects = Gives<'projects'>['projects'];

const AGAIN = 2000;

export function App() {
  const { ask } = useConnection();
  const lost = useLost();
  const wanted = readProject();
  const choose = (projects: Projects) => (wanted === null ? projects[0] : projects.find(({ id }) => id === wanted));
  const { data, error } = useQuery({
    ...ask.projects.queryOptions({}),
    // Nothing says when a project comes, goes or is back, or that somebody has become another user in another window
    refetchInterval: AGAIN,
  });
  if (error) return <Alone says={error.message} />;
  if (!data) return lost ? <Alone says={NOT_RUNNING} /> : null;
  if (!data.you) return <SetUp />;

  const project = choose(data.projects);
  if (!project) {
    return <Start you={data.you}>{wanted === null ? NO_PROJECTS : `Project ${wanted} was not found.`}</Start>;
  }
  return project.state === 'missing' ? (
    <Start you={data.you}>The folder for {project.name} could not be found.</Start>
  ) : (
    <Project id={project.id} name={project.name} you={data.you} />
  );
}
