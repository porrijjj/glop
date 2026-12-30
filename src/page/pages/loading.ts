/** The setup of a project. Glopper reads all of a project the first time, and says so for as long as that takes. */
import type { ProjectId } from '#calls/shapes/ids.ts';
import { useLost } from '#page/data/connection.ts';
import { useGoesOn } from '#page/data/notifications.ts';
import { useSetup } from '#page/data/project.ts';

export function useLoading(project: ProjectId, name: string) {
  const { setup, error, stopped, read } = useSetup(project);
  const lost = useLost();
  const why = error?.message ?? stopped?.why;
  const job = {
    id: 'loading',
    project,
    title: `Loading ${name}`,
    share: read,
    done: `${name} loaded`,
    failed: `Couldn’t load ${name}`,
  };
  useGoesOn(setup || why !== undefined ? null : job, { isFailed: !setup, why });
  return { setup, stopped, read, why, isLost: lost && !error };
}
