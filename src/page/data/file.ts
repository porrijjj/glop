/** What Glopper knows about a file. */
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type { Link } from './address.ts';
import { useConnection, type Connection } from './connection.ts';
import { useProject } from './project.ts';

type FileLink = Extract<Link, { kind: 'file' }>;

/** The question about the file of a link. */
export const askedFile = (ask: Connection['ask'], project: string, link: FileLink | undefined) =>
  ask.file.queryOptions(
    { project, path: link?.path ?? '', name: link?.record, step: link?.step },
    { enabled: link !== undefined, meta: { told: true } },
  );

/** The one a link opens. What shows it says when it isn't there any more. With `stays`, the one before stays until it is there. */
export function useFile(link: FileLink | undefined, stays = false) {
  const { ask } = useConnection();
  const { id: project } = useProject();
  return useQuery({ ...askedFile(ask, project, link), ...(stays && { placeholderData: keepPreviousData }) });
}
