/** What to do about an extension that a project can't use: in Settings for the page, and what to type for the command. */
import type { Sentence } from './sentence.ts';

const goTo = (what: string) => `Open Settings > Extensions to ${what} it.`;
const UPDATE = 'Run glopper install to update it.';
const asking = (what: string): Sentence => ({
  page: `Ask whoever added it where to get ${what}.`,
  typed: `Ask whoever added it where to get ${what}, then install it with glopper install.`,
});

type Brings = Readonly<Record<'id' | 'name', string>>;

export const wayOut = {
  install: (id: string): Sentence => ({
    page: goTo('install'),
    typed: `Run glopper install ${id} to install it.`,
  }),
  add: (id: string): Sentence => ({ page: goTo('add'), typed: `Run glopper install ${id} to add it.` }),
  /** The button for it stands there. */
  update: { page: goTo('update'), typed: UPDATE, there: '' },
  ask: asking('it'),
  askForNewer: asking('the newer version'),
  /** The command then says what to type to get the one of the project in its place. */
  askWhoGave: (name: string): Sentence => ({
    page: `Ask whoever gave you ${name} for a newer version.`,
    typed: UPDATE,
  }),
  /** What to type when the version that the project names is no newer, since only an address gets another one. */
  newest: (repo: string, replaces = false) =>
    `Run glopper install ${repo}${replaces ? ' --replace' : ''} to get the newest version.`,
  /** For one that nobody can get from a repo. */
  askForAnother: (name: string): Sentence => ({
    page: `Ask whoever gave you ${name} for a newer version.`,
    typed: `Ask whoever gave you ${name} for a newer version, then install it with glopper install.`,
  }),
  /** For the one that the project gets from another repo. */
  takeOther: (id: string): Sentence => ({
    page: 'To switch, uninstall yours and install the project’s extension in Settings > Extensions.',
    typed: `To replace yours for all projects on this computer, run glopper install ${id} --replace.`,
  }),
  updateGlopper: 'Update Glopper.',
  /** For one that another extension needs, which has to go before it. */
  leaveFirst: ({ id, name }: Brings): Sentence => ({
    page: `Remove ${name} from this project first.`,
    typed: `To remove ${name} first, run glopper uninstall ${id} --from-project.`,
  }),
  uninstallFirst: ({ id, name }: Brings): Sentence => ({
    page: `Uninstall ${name} first.`,
    typed: `To uninstall ${name} first, run glopper uninstall ${id}.`,
  }),
  /** In Settings itself. An extension that the open project uses can only be uninstalled once it is removed from there. */
  uninstall: (isUsed: boolean) => (isUsed ? 'Remove it from this project, then uninstall it.' : 'Uninstall it first.'),
};

/** What has to go before another one can be installed. `used` are those of them that the open project uses. */
export function goesFirst(all: readonly string[], used: readonly string[]): string {
  if (used.length === 0) return `Uninstall ${all.join(' and ')} in Settings > Extensions first`;
  const same = all.length === 1 ? 'it' : 'them';
  const then = used.length === all.length ? same : all.join(' and ');
  return `In Settings > Extensions, remove ${used.join(' and ')} from this project and uninstall ${then} first`;
}
