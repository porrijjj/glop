/** The project the page is about. */
import { useQuery } from '@tanstack/react-query';
import { useSubscription } from '@trpc/tanstack-react-query';
import { createContext, use } from 'react';
import type { ProjectId } from '#calls/shapes/ids.ts';
import { useConnection } from './connection.ts';
import type { Gives } from './router.ts';

export type Setup = Gives<'project'>;

export const ProjectContext = createContext<{ id: ProjectId; setup: Setup } | null>(null);

export function useProject() {
  const project = use(ProjectContext);
  if (!project) throw new Error('Nothing here is inside a ProjectContext');
  return project;
}

/** Hears of every change, and of how far glop is with reading it the first time. */
export function useSetup(project: ProjectId) {
  const { ask, refresh } = useConnection();
  const { data: change } = useSubscription(
    ask.watch.subscriptionOptions({ project }, { onData: ({ version }) => version !== null && refresh(version) }),
  );
  const { data: setup, error } = useQuery(ask.project.queryOptions({ project }, { enabled: Boolean(change?.version) }));
  return { setup, error, read: change?.read };
}
