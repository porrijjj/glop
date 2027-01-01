/** Lists each change that the page asks for among what Glopper is doing. All of them pass here, so none can be left out. */
import { list } from '#backend/extensions/installed.ts';
import { librariesIn } from '#backend/files/libraries.ts';
import { nameOf, repoIn } from '#backend/files/repo.ts';
import { allOf } from '#backend/rules/lists.ts';
import type { AnyCall, Given, Taken } from '#calls/call.ts';
import type { calls } from '#calls/list.ts';
import type { Here } from './here.ts';
import type { About } from './notifications.ts';

type Calls = typeof calls;
type Change = { [Name in keyof Calls]: Calls[Name]['kind'] extends 'change' ? Name : never }[keyof Calls];
type Of<Name extends Change> = Calls[Name] & AnyCall;

const installed = (here: Here, { id }: { id: string }): About => ({
  name: here.installed.extensions.find((one) => one.id === id)?.name ?? id,
});

/** What each is about, as far as somebody can say it better than its project. It never asks a website for that. */
const ABOUT: { readonly [Name in Change]?: (here: Here, takes: Taken<Of<Name>>) => About | Promise<About> } = {
  installListed: async ({ keeps, outside }, { library, id }) => {
    const address = (await librariesIn(keeps)).all.find((one) => nameOf(one) === library) ?? '';
    return { name: outside.lastLibrary(address)?.extensions.find((one) => one.id === id)?.name ?? id };
  },
  updateExtension: (here, takes) => {
    const from = list.tried(here.home).saved.find(({ id }) => id === takes.id)?.from;
    return { ...installed(here, takes), version: here.outside.lastNewest(repoIn(from) ?? '')?.version };
  },
  addExtension: installed,
  leaveExtension: installed,
  uninstallExtension: installed,
};

/** What is known only from the answer. None when nothing came of it, which the page then says where somebody pressed. */
const CAME: { readonly [Name in Change]?: (gives: Given<Of<Name>['gives']>) => About | null } = {
  installListed: ({ name, also = [] }) => ({ name: allOf([name, ...also]) }),
  updateExtension: ({ version }) => ({ version }),
  addLibrary: ({ isAdded, name }) => (isAdded ? { name } : null),
  open: ({ project }) => (project === null ? null : {}),
};

/** These are about this computer, or about a project that no page shows yet, so the one that they name says nothing. */
const FOR_ALL: ReadonlySet<string> = new Set<Change>([
  'installListed',
  'updateExtension',
  'you',
  'open',
  'forget',
  'init',
]);
/** Nobody asks for these, and the page says it when one fails. */
const UNSAID: ReadonlySet<string> = new Set<Change>(['keepDraft']);

type Loosely<Table> = Readonly<Record<string, Table | undefined>>;

/** Does it before Glopper can end, and lists it when that takes long. */
export function followed<Gives>(
  here: Here,
  what: string,
  takes: { readonly project?: string },
  work: () => Promise<Gives>,
): Promise<Gives> {
  if (UNSAID.has(what)) return here.unsaved.during(work);
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- both only forget what the call takes and gives
  const [about, came] = [ABOUT, CAME] as unknown as [
    Loosely<(here: Here, takes: object) => About | Promise<About>>,
    Loosely<(gives: Gives) => About | null>,
  ];
  const project = FOR_ALL.has(what) ? undefined : takes.project;
  return here.unsaved.during(async () => {
    const known = { about: (await about[what]?.(here, takes)) ?? {}, came: came[what] ?? (() => ({})) };
    return here.notifications.follow({ what, project, ...known }, work);
  });
}
