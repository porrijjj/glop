/** The page: which project it is about, and what it says until that is there. */
import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import type { ProjectId } from '#calls/shapes/ids.ts';
import { readProject } from '#page/data/address.ts';
import { useConnection, useLost } from '#page/data/connection.ts';
import { ProjectContext, useSetup } from '#page/data/project.ts';
import { Says } from '#page/pieces/says.tsx';
import { Frame } from './frame.tsx';

export function App() {
  const { ask } = useConnection();
  const lost = useLost();
  const { data, error } = useQuery(ask.projects.queryOptions({}));
  if (error) return <Says>{error.message}</Says>;
  if (!data) return lost ? <NotRunning /> : null;

  const wanted = readProject();
  const project = wanted === null ? data.projects[0] : data.projects.find(({ id }) => id === wanted);
  if (!project) {
    return <Says>{wanted === null ? 'No projects yet.' : `glop doesn’t know a project ${wanted}.`}</Says>;
  }
  return project.state === 'missing' ? (
    <Says>The folder of {project.name} isn’t there any more.</Says>
  ) : (
    <Project id={project.id} name={project.name} />
  );
}

function Project({ id, name }: { id: ProjectId; name: string }) {
  const { setup, error, read } = useSetup(id);
  const lost = useLost();
  const project = useMemo(() => setup && { id, setup }, [id, setup]);
  if (project) {
    return (
      <ProjectContext value={project}>
        <Frame />
      </ProjectContext>
    );
  }
  if (error) return <Says>{error.message}</Says>;
  if (lost) return <NotRunning />;
  return read === undefined ? null : (
    <Says>
      Reading {name} for the first time, {Math.floor(read * 100)}%
    </Says>
  );
}

const NotRunning = () => <Says>glop isn’t running. This page goes on by itself once it is.</Says>;
