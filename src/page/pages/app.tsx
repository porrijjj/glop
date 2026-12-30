/** The page: which project it is about, and what it says until that is there. */
import { readProject } from '#page/data/address.ts';
import { useLost } from '#page/data/connection.ts';
import { useComputer } from '#page/data/settings.ts';
import { Alone, LostAlone } from './alone.tsx';
import { Project } from './project.tsx';
import { WindowComing } from './page-coming.tsx';
import { NO_PROJECTS } from './projects.tsx';
import { SetUp } from './set-up.tsx';
import { Start } from './start.tsx';

export function App() {
  const lost = useLost();
  const wanted = readProject();
  const { data, error } = useComputer();
  if (error) return <Alone says={error.message} />;
  if (!data) return lost ? <LostAlone /> : <WindowComing />;
  if (!data.you) return <SetUp />;

  const { projects } = data;
  const project = wanted === null ? projects[0] : projects.find(({ id }) => id === wanted);
  if (!project) {
    return <Start you={data.you}>{wanted === null ? NO_PROJECTS : `Project ${wanted} was not found.`}</Start>;
  }
  const { id, name, state } = project;
  if (state === 'missing') return <Start you={data.you}>The folder for {name} could not be found.</Start>;
  if (state === 'closed')
    return <Start you={data.you}>The folder for {name} is still there, but Glopper could not open it.</Start>;
  return <Project id={id} name={name} you={data.you} />;
}
