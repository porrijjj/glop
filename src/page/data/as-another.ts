/** Asks again once whoever uses this computer is somebody else. */
import type { QueryClient } from '@tanstack/react-query';
import type { TRPCOptionsProxy } from '@trpc/tanstack-react-query';
import type { Gives, Router } from './router.ts';

/** What says something about a project comes from one version of it. Updates and libraries don't, and would ask websites. */
export const isOfVersion = (data: unknown): data is { readonly version: unknown } =>
  typeof data === 'object' && data !== null && 'version' in data;

/**
 * Who you are is part of no project, so what Glopper says of a project is still of the same version. This asks again for
 * all that can say it or filter by it, however the page has learned it: here, in another window or by a command.
 */
export function askAsAnother(queries: QueryClient, ask: TRPCOptionsProxy<Router>): void {
  const all = ask.projects.queryKey({});
  let last: Gives<'projects'>['you'] | undefined;
  queries.getQueryCache().subscribe(({ type }) => {
    if (type !== 'updated') return;
    const known = queries.getQueryData(all);
    if (known === undefined || known.you === last) return; // it stays the same one for as long as nothing in it changes
    const isAnother = last !== undefined;
    last = known.you;
    if (!isAnother) return;
    queries.removeQueries({ queryKey: ['more'] }); // they are for one version, which is still the same
    void queries.invalidateQueries({ predicate: ({ state }) => isOfVersion(state.data) });
  });
}
