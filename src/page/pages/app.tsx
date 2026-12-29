/** The page: which project it is about, and what it says until that is there. */
import { readProject } from '#page/data/address.ts';
import { useLost } from '#page/data/connection.ts';
import type { Gives } from '#page/data/router.ts';
import { useComputer } from '#page/data/settings.ts';
import { Alone, LostAlone } from './alone.tsx';
import { Project } from './project.tsx';
import { WindowComing } from './page-coming.tsx';
import { NO_PROJECTS } from './projects.tsx';
import { SetUp } from './set-up.tsx';
import { Start } from './start.tsx';

type Projects = Gives<'projects'>['projects'];

export function App() {
  const lost = useLost();
  const wanted = readProject();
  const choose = (projects: Projects) => (wanted === null ? projects[0] : projects.find(({ id }) => id === wanted));
  const { data, error } = useComputer();
  if (error) return <Alone says={error.message} />;
  if (!data) return lost ? <LostAlone /> : <WindowComing />;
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
