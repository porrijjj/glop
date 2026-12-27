/**
 * What to do about an extension that a project can't use. The page and the command show the same sentences, and only the page
 * has Settings. So they are written for the page, and `forTerminal` alone says what to type instead.
 */
const IN_SETTINGS = 'Open Settings > Extensions to';

export const wayOut = {
  install: `${IN_SETTINGS} install it.`,
  add: `${IN_SETTINGS} add it.`,
  update: `${IN_SETTINGS} update it.`,
  ask: 'Ask whoever added it where to get it.',
  askForNewer: 'Ask whoever added it where to get the newer version.',
  askWhoGave: (name: string) => `Ask whoever gave you ${name} for a newer version.`,
  updateGlopper: 'Update Glopper.',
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

const typed: readonly (readonly [RegExp, string])[] = [
  [
    /(Extension (\S+) isn’t [^.]+\.) Open Settings > Extensions to (install|add) it\./gu,
    '$1 Run glopper install $2 to $3 it.',
  ],
  [/Open Settings > Extensions to update it\./gu, 'Run glopper install to update it.'],
  // It then says what to type to get the one of the project in its place
  [/(, but you have \S+\.) Ask whoever gave you .+? for a newer version\./gu, '$1 Run glopper install to update it.'],
  [/(Ask whoever added it where to get [^.]+)\./gu, '$1, then install it with glopper install.'],
  [/(hasn’t published a version tag yet [^)]+\)\.)/gu, '$1 Add /tree/COMMIT to install a specific commit.'],
];

export const forTerminal = (text: string): string =>
  typed.reduce((said, [inApp, command]) => said.replace(inApp, command), text);
