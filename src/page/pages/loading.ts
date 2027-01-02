/**
 * The setup of a project. Glopper looks at all its files once before anything can be changed, and Notifications says how far that
 * is. What it knew last shows meanwhile, if there is anything.
 */
import { useState } from 'react';
import type { ProjectId } from '#calls/shapes/ids.ts';
import { useLost } from '#page/data/connection.ts';
import { useGoesOn } from '#page/data/notifications.ts';
import { useSetup } from '#page/data/project.ts';

export function useLoading(project: ProjectId, name: string) {
  const { setup, error, stopped, read } = useSetup(project);
  const lost = useLost();
  const [isFirst, setFirst] = useState(false);
  if (read !== undefined && !isFirst) setFirst(true);
  const why = error?.message ?? stopped?.why;
  const isReading = isFirst && !setup && why === undefined;
  const isLooking = setup !== undefined && read !== undefined;
  const words = setup // when that goes wrong, `useOldData` says so
    ? { title: `Checking ${name} for changes`, done: `${name} is up to date` }
    : { title: `Loading ${name}`, done: `${name} loaded`, failed: `Couldn’t load ${name}` };
  const job = { id: 'loading', project, share: read, ...words };
  useGoesOn(isReading || isLooking ? job : null, { isFailed: !setup || why !== undefined, why });
  return { setup, stopped, read, why, isLooking, isLost: lost && !error };
}
