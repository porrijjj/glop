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
};

const typed: readonly (readonly [RegExp, string])[] = [
  [
    /(Extension (\S+) isn’t [^.]+\.) Open Settings > Extensions to (install|add) it\./gu,
    '$1 Run glopper install $2 to $3 it.',
  ],
  [/Open Settings > Extensions to update it\./gu, 'Run glopper install to update it.'],
  [/(Ask whoever added it where to get [^.]+)\./gu, '$1, then install it with glopper install.'],
  [/(hasn’t published a version tag yet [^)]+\)\.)/gu, '$1 Add /tree/COMMIT to install a specific commit.'],
];

export const forTerminal = (text: string): string =>
  typed.reduce((said, [inApp, command]) => said.replace(inApp, command), text);
