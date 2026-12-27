/**
 * Has glopper look what a website says about a link. Nobody waits for it, since a new version comes with what it found.
 */
import { useCallback } from 'react';
import type { ProjectId } from '#calls/shapes/ids.ts';

export const useLooks = (project: ProjectId): ((link: string) => void) =>
  useCallback(
    (link) => {
      const address = `/websites/${encodeURIComponent(project)}?link=${encodeURIComponent(link)}`;
      fetch(address, { method: 'PUT' }).catch(() => {}); // the link is there without it
    },
    [project],
  );
