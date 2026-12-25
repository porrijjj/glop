/** What glop knows about a file. */
import { useQuery } from '@tanstack/react-query';
import type { Link } from './address.ts';
import { useConnection } from './connection.ts';
import { useProject } from './project.ts';

/** The one a link opens. What shows it says when it isn't there any more. */
export function useFile({ path, record, step }: Extract<Link, { kind: 'file' }>) {
  const { ask } = useConnection();
  const { id: project } = useProject();
  return useQuery(ask.file.queryOptions({ project, path, name: record, step }, { meta: { told: true } }));
}
