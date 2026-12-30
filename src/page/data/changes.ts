/**
 * Says in Notifications how each change goes that the page has Glopper make. All of them pass here on their way, so none can
 * be left out. Those that can take long have words of their own, and all others the same few.
 */
import type { QueryClient } from '@tanstack/react-query';
import type { TRPCLink } from '@trpc/client';
import type { TRPCOptionsProxy } from '@trpc/tanstack-react-query';
import { observable } from '@trpc/server/observable';
import { z } from 'zod';
import type { calls } from '#calls/list.ts';
import { projectId } from '#calls/shapes/ids.ts';
import { begin, whyOf, type Job } from './notifications.ts';
import type { Gives, Router, Takes } from './router.ts';

type Calls = typeof calls;
type Change = { [Name in keyof Calls]: Calls[Name]['kind'] extends 'change' ? Name : never }[keyof Calls];

/** What the page knows of an extension, which a change names only by its ID. */
type Known = (id: string) => { readonly name: string; readonly newest: string | undefined };

/** What to say of a change. Without `failed` its own place says that, and `done` can depend on what came of it. */
interface Words<Given> extends Pick<Job, 'title' | 'failed'> {
  /** Whether every project lists it, also when it names one: it is for this computer, or the page shows another project. */
  readonly isForAll?: true;
  readonly done: string | ((given: Given) => string | undefined);
}
type Say<Name extends Change> = (takes: Takes<Name>, known: Known) => Words<Gives<Name>>;

const SAYS: { readonly [Name in Change]?: Say<Name> | null } = {
  keepDraft: null, // nobody asks for it, and the box says when it can't be kept
  installListed: ({ id }, known) => {
    const { name } = known(id);
    return {
      isForAll: true,
      title: `Installing ${name}`,
      done: `${name} installed`,
      failed: `Couldn’t install ${name}`,
    };
  },
  uninstallExtension: ({ id }, known) => {
    const { name } = known(id);
    return { title: `Uninstalling ${name}`, done: `${name} uninstalled`, failed: `Couldn’t uninstall ${name}` };
  },
  updateExtension: ({ id }, known) => {
    const { name, newest } = known(id);
    const to = newest === undefined ? name : `${name} to ${newest}`;
    return {
      isForAll: true,
      title: `Updating ${to}`,
      done: newest === undefined ? `${name} updated` : `${name} updated to ${newest}`,
      failed: `Couldn’t update ${to}`,
    };
  },
  addExtension: ({ id }, known) => {
    const to = `${known(id).name} to the project`;
    return {
      title: `Adding ${to}`,
      done: `${known(id).name} added to the project`,
      failed: `Couldn’t add ${to}`,
    };
  },
  leaveExtension: ({ id }, known) => {
    const from = `${known(id).name} from the project`;
    return {
      title: `Removing ${from}`,
      done: `${known(id).name} removed from the project`,
      failed: `Couldn’t remove ${from}`,
    };
  },
  addLibrary: () => ({
    title: 'Adding library',
    done: ({ isAdded, name }) => (isAdded ? `Library ${name} added` : undefined),
    failed: 'Couldn’t add library',
  }),
  open: () => ({
    isForAll: true,
    title: 'Opening project',
    done: ({ project }) => (project === null ? undefined : 'Project opened'),
    failed: 'Couldn’t open project',
  }),
  init: () => ({
    isForAll: true,
    title: 'Creating project',
    done: 'Project created',
    failed: 'Couldn’t create project',
  }),
  comment: () => ({
    title: 'Sending your comment',
    done: 'Comment sent',
    failed: 'Couldn’t send your comment',
  }),
  reply: () => ({
    title: 'Sending your reply',
    done: 'Reply sent',
    failed: 'Couldn’t send your reply',
  }),
  editComment: () => ({
    title: 'Saving your comment',
    done: 'Comment saved',
    failed: 'Couldn’t save your comment',
  }),
};
const ANY: Words<unknown> = { title: 'Saving your change', done: 'Change saved' };

const inProject = z.object({ project: projectId });

/** What to say of the change that a path names. */
function wordsOf(path: string, takes: unknown, known: Known): Words<unknown> | null {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the client only sends what that call takes
  const all = SAYS as Readonly<Record<string, ((takes: unknown, known: Known) => Words<unknown>) | null | undefined>>;
  const say = all[path];
  return say === undefined ? ANY : (say?.(takes, known) ?? null);
}

/** What the answers so far say of extensions. */
export function knownIn(queries: QueryClient, ask: TRPCOptionsProxy<Router>): Known {
  return (id) => {
    const isIt = (one: { readonly id: string }) => one.id === id;
    const update = queries.getQueryData(ask.updates.queryKey({}))?.updates.find(isIt);
    const installed = queries
      .getQueriesData<Gives<'installed'>>({ queryKey: ask.installed.queryKey() })
      .flatMap(([, data]) => data?.extensions ?? []);
    const listed = queries.getQueryData(ask.libraries.queryKey({}))?.libraries.flatMap(({ extensions }) => extensions);
    const { name = id } = update ?? installed.find(isIt) ?? listed?.find(isIt) ?? {};
    return { name, newest: update?.version };
  };
}

export const telling =
  (known: Known): TRPCLink<Router> =>
  () =>
  ({ op, next }) =>
    observable((hearer) => {
      const { type, path, input } = op;
      const words = type === 'mutation' ? wordsOf(path, input, known) : null;
      let came: string | undefined;
      const project = words?.isForAll ? undefined : inProject.safeParse(input).data?.project;
      const going = words && begin({ ...words, project, id: crypto.randomUUID(), done: () => came });
      const sent = next(op).subscribe({
        next: (answer) => {
          const { done = '' } = words ?? {};
          if ('data' in answer.result) came = typeof done === 'string' ? done : done(answer.result.data);
          going?.end({ isFailed: false });
          hearer.next(answer);
        },
        error: (error) => {
          going?.end({ isFailed: true, why: whyOf(error) });
          hearer.error(error);
        },
        complete: () => hearer.complete(),
      });
      return () => {
        sent.unsubscribe();
        going?.end(); // when nothing came of it
      };
    });
