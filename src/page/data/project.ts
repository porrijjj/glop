/** The project the page is about. */
import { useQuery } from '@tanstack/react-query';
import { useSubscription } from '@trpc/tanstack-react-query';
import { createContext, use, useState } from 'react';
import { typeId, type ProjectId, type RecordId } from '#calls/shapes/ids.ts';
import type { User } from '#calls/shapes/records.ts';
import { useAgain } from './again.ts';
import { useConnection } from './connection.ts';
import type { Gives } from './router.ts';

export type Setup = Gives<'project'>;

interface Project {
  id: ProjectId;
  setup: Setup;
  /** The user of this computer, the same in every project. */
  you: User;
}

export const ProjectContext = createContext<Project | null>(null);

/** Whether the first look at its files goes on, so what it shows is what was known last and can be old. */
export const EarlyContext = createContext(false);

export function useProject() {
  const project = use(ProjectContext);
  if (!project) throw new Error('Nothing here is inside a ProjectContext');
  return project;
}

const USER = typeId.parse('user');

/** You, as an answer names a user. */
export function useYouAmong() {
  const { id, name, face } = useProject().you;
  return { [id]: { type: USER, name, face } };
}

/** Everything that is said is signed. */
export function useSigned(record: RecordId) {
  const { id: project, you } = useProject();
  return { project, name: record, by: you.id };
}

/**
 * Hears of every change, and of how far Glopper is with reading it the first time. `stopped` is there while Glopper
 * says nothing of changes or can't read them although it can be reached, and holds the reason if there is one.
 */
export function useSetup(project: ProjectId) {
  const { ask, refresh } = useConnection();
  const [stopped, setStopped] = useState<{ why?: string } | null>(null);
  const watch = ask.watch.subscriptionOptions(
    { project },
    {
      onData: ({ version, why }) => {
        setStopped(why === undefined ? null : { why });
        if (version !== null) void refresh(version);
      },
      onError: ({ message }) => setStopped({ why: message }),
      onComplete: () => setStopped({}),
    },
  );
  const watching = useSubscription(watch);
  useAgain(watching);
  const { data: change } = watching;
  const { data: setup, error } = useQuery(ask.project.queryOptions({ project }, { enabled: Boolean(change?.version) }));
  return { setup, error, stopped, read: change?.read };
}
