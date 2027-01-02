/** A small made-up project with everything there is to ask about it, for tests. */
import type { Finds, Installed } from '#backend/cache/from.ts';
import { EXTENSION, installed, INSTALLED, OURS } from '#backend/cache/sample-extension.ts';
import { broughtBy } from '#backend/extensions/brought.ts';
import type { InstalledExtension } from '#backend/files/extension.ts';
import { RandomProject } from '#backend/cache/sample.ts';
import { putUsers, remove } from '#backend/files/sample.ts';
import { event } from '#calls/shapes/activity.ts';
import { Asking } from './ask-all.ts';
import { Here } from './here.ts';

/** What there is on the computer of whoever uses it. */
export { EXTENSION, INSTALLED, OURS } from '#backend/cache/sample-extension.ts';
export { zipOf } from '#backend/extensions/sample.ts';
export { linkTo, NEEDED, newProject, put, putProject, putUsers, remove } from '#backend/files/sample.ts';
export { shut } from '#backend/files/sample-shut.ts';

/** The one that brings the asset types, in a folder of its own and with files that its validation shows. */
export const extensionAt = (folder: string, files: string[]): InstalledExtension =>
  extensionWith(folder, { validations: EXTENSION.validations.map((one) => Object.assign({}, one, { files })) });

/** The same with something else in it. */
const extensionWith = (folder: string, other: object): InstalledExtension => ({ ...installed(other), folder });

/** A computer that has only this extension, for `bakery`. */
export function findsWith(folder: string, other: object): Finds {
  const all = computerWith(extensionWith(folder, other));
  return () => all;
}
/** A computer that has what comes with Glopper for work, and these extensions that somebody installed. */
export function computerWith(...others: readonly InstalledExtension[]): Installed {
  const extensions = [...OURS, ...others.map((one) => Object.assign({}, one, { origin: 'elsewhere' as const }))];
  return { ...broughtBy(extensions, []), extensions, outside: [], types: INSTALLED().types };
}

/** What adds a cake to the project. */
export const aCake = (name: string, folder: string) => ({
  type: 'asset',
  name,
  properties: { 'requested-by': 'ann', 'asset-type': 'cake' },
  folder,
  by: 'ann',
});

/** The events in an answer about activity. */
export const eventsIn = ({ lines }: { readonly lines: readonly object[] }) =>
  lines.map((line) => event.parse(Reflect.get(line, 'event')));

/** With Theo on its team, who made nothing and can so review all of it. `finds` gives other extensions on that computer. */
export function bakery(finds: Finds = INSTALLED) {
  const made = new RandomProject(1);
  putUsers(made.root, 'Theo');
  return { ...opened(made.root, finds), made };
}

export type Bakery = ReturnType<typeof opened>;
export function opened(root: string, finds: Finds) {
  const here = new Here([{ id: 'bakery', folder: root }], finds, root);
  const end = () => {
    here.close();
    remove(root);
  };
  return { root, here, asking: new Asking(here, 'bakery'), end };
}
