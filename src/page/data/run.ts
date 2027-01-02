/** Has Glopper run an HTML file for as long as this is on the page. */
import { useSubscription } from '@trpc/tanstack-react-query';
import type { Path } from '#calls/shapes/ids.ts';
import { useConnection } from './connection.ts';
import { useProject } from './project.ts';

/** Gives where its frame is once it runs, why it doesn't, and how to ask for it again. */
export function useRun(path: Path) {
  const { ask } = useConnection();
  const { id: project } = useProject();
  const { data, error, reset } = useSubscription(ask.play.subscriptionOptions({ project, path }));
  return { shown: data?.shown, why: error?.message, reset };
}
