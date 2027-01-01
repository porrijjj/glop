/** Properties of a project that somebody has to correct, and those that are called like another one of the same records. */
import type { OwnProperty } from '#backend/files/property.ts';
import type { Sentence } from '#backend/rules/sentence.ts';
import { extensionOf, isWhole } from '#backend/rules/whole-ids.ts';
import type { Collections } from './collections.ts';
import type { InstalledHere } from './for-page.ts';
import type { Lists } from './lists-of.ts';
import { sameName } from './properties.ts';

type Extensions = Pick<InstalledHere, 'extensions'>;

/** What has the same name as a property on the lists of work. Records have both, so nobody could tell them apart. */
export function twinsIn({ all }: Collections) {
  const { properties = [], order } = all.get('work') ?? {};
  const byName = Map.groupBy([...properties, ...(order ? [order] : [])], ({ name }) => sameName(name));
  return ({ id, name }: Pick<OwnProperty, 'id' | 'name'>) =>
    (byName.get(sameName(name)) ?? []).filter((other) => other.id !== id);
}
export const isOfGlopper = ({ extensions }: Extensions, extension: string) =>
  extensions.some(({ id, origin }) => id === extension && origin === 'Glopper');

interface Notice {
  readonly name: string;
  readonly why: Sentence;
}
/** What the project itself has to correct. That of an extension is for whoever makes it, except when that comes with Glopper. */
export function ofProject({ wrong, collections }: Lists, installed: Extensions, own: readonly OwnProperty[]): Notice[] {
  const twinsOf = twinsIn(collections);
  const ofGlopper = (one: OwnProperty) => twinsOf(one).filter(({ id }) => isOfGlopper(installed, extensionOf(id)));
  return [
    ...wrong.filter(({ id, isSaid }) => !isWhole(id) && isSaid !== true),
    ...own.flatMap((one) =>
      ofGlopper(one).map(({ id }) => ({ name: one.name, why: `${id} has the same name. Use a unique name` })),
    ),
  ];
}
