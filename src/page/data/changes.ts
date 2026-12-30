/**
 * What Notifications says of each change that the page has Glopper make. Glopper tells every page how those go that take long,
 * so none is lost when a page is loaded again. Those that often do have words of their own, and all others the same few.
 */
import { useSubscription } from '@trpc/tanstack-react-query';
import type { calls } from '#calls/list.ts';
import type { Notification } from '#calls/notifications.ts';
import type { ProjectId } from '#calls/shapes/ids.ts';
import { useConnection } from './connection.ts';
import { listed, sayOnce, type Job } from './notifications.ts';
import { useAgain } from './again.ts';

type Calls = typeof calls;
type Change = { [Name in keyof Calls]: Calls[Name]['kind'] extends 'change' ? Name : never }[keyof Calls];

/** Without `failed` its own place says that. */
interface Words extends Pick<Job, 'title' | 'failed'> {
  readonly done: string;
}
type Say = (about: { readonly name: string; readonly version: string | undefined }) => Words;

const SAYS: { readonly [Name in Change]?: Say } = {
  installListed: ({ name }) => ({
    title: `Installing ${name}`,
    done: `${name} installed`,
    failed: `Couldn’t install ${name}`,
  }),
  uninstallExtension: ({ name }) => ({
    title: `Uninstalling ${name}`,
    done: `${name} uninstalled`,
    failed: `Couldn’t uninstall ${name}`,
  }),
  updateExtension: ({ name, version }) => {
    const to = version === undefined ? '' : ` to ${version}`;
    return { title: `Updating ${name}${to}`, done: `${name} updated${to}`, failed: `Couldn’t update ${name}${to}` };
  },
  addExtension: ({ name }) => ({
    title: `Adding ${name} to the project`,
    done: `${name} added to the project`,
    failed: `Couldn’t add ${name} to the project`,
  }),
  leaveExtension: ({ name }) => ({
    title: `Removing ${name} from the project`,
    done: `${name} removed from the project`,
    failed: `Couldn’t remove ${name} from the project`,
  }),
  addLibrary: ({ name }) => ({
    title: 'Adding library',
    done: `Library ${name} added`,
    failed: 'Couldn’t add library',
  }),
  open: () => ({ title: 'Opening project', done: 'Project opened', failed: 'Couldn’t open project' }),
  init: () => ({ title: 'Creating project', done: 'Project created', failed: 'Couldn’t create project' }),
  comment: () => ({
    title: 'Sending your comment',
    done: 'Comment sent',
    failed: 'Couldn’t send your comment',
  }),
  reply: () => ({ title: 'Sending your reply', done: 'Reply sent', failed: 'Couldn’t send your reply' }),
  editComment: () => ({
    title: 'Saving your comment',
    done: 'Comment saved',
    failed: 'Couldn’t save your comment',
  }),
};
const ANY: Say = () => ({ title: 'Saving your change', done: 'Change saved' });

const WAITS = 'Waiting while Glopper checks for changes';

function wordsOf({ id, what, name = '', version, waits }: Notification): Words & Job {
  const all: Readonly<Record<string, Say | undefined>> = SAYS;
  return { id, ...(waits === true && { says: WAITS }), ...(all[what] ?? ANY)({ name, version }) };
}

function hear(all: readonly Notification[]): void {
  listed(all.filter(({ ended }) => !ended).map(wordsOf));
  for (const one of all) {
    const { id, project, ended } = one;
    if (!ended) continue;
    const { at, isFailed, why } = ended;
    const { done, failed } = wordsOf(one);
    const title = isFailed ? failed : done;
    if (title !== undefined) sayOnce({ id, title, says: why, isProblem: isFailed, at }, project);
  }
}

/** Lists what Glopper is doing and has just done, for all projects and for this one, whichever page asked for it. */
export function useChanges(project: ProjectId | undefined): void {
  const { ask } = useConnection();
  useAgain(
    useSubscription(
      ask.notifications.subscriptionOptions({ project }, { onData: ({ notifications }) => hear(notifications) }),
    ),
  );
}
