/** The setup of a project. Glopper reads a project once before it can say anything of it, and Notifications says how far that is. */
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
  const job = {
    id: 'loading',
    project,
    title: `Loading ${name}`,
    share: read,
    done: `${name} loaded`,
    failed: `Couldn’t load ${name}`,
  };
  useGoesOn(isReading ? job : null, { isFailed: !setup, why });
  return { setup, stopped, read, why, isLost: lost && !error };
}
