/** What glop knows about a file. */
import { skipToken, useQuery } from '@tanstack/react-query';
import type { Link } from './address.ts';
import { useConnection } from './connection.ts';
import { useProject } from './project.ts';

type FileLink = Extract<Link, { kind: 'file' }>;

/** The one a link opens. What shows it says when it isn't there any more. */
export function useFile(link: FileLink | undefined) {
  const { ask } = useConnection();
  const { id: project } = useProject();
  const asked = link ? { project, path: link.path, name: link.record, step: link.step } : skipToken;
  return useQuery(ask.file.queryOptions(asked, { meta: { told: true } }));
}
