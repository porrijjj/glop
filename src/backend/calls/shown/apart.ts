/** What a property is called among all others that a project has. */
import { type Property, sameName } from '#backend/cache/properties.ts';
import type { Setup, WholeSetup } from '#backend/cache/setup.ts';
import { RESERVED } from '#backend/rules/properties.ts';
import { extensionOf, isWhole } from '#backend/rules/whole-ids.ts';

const GLOPPER = 'glopper';
const ownerOf = (id: string) => (RESERVED.has(id) ? GLOPPER : extensionOf(id));

/** Two with one name on the same list each say who brings them, such as "Epic (Tasks)". Those of Glopper are always plain. */
export function namesApart({
  collections,
  extensions,
}: Pick<Setup, 'collections'> & Pick<WholeSetup, 'extensions'>): (one: Property) => string {
  const shared = Array.from(collections.all.values(), ({ order, properties }) =>
    Array.from(Map.groupBy([order, ...properties], ({ name }) => sameName(name)).values()),
  )
    .flat()
    .filter((all) => new Set(all.map(({ id }) => ownerOf(id))).size > 1);
  const ids = new Set(shared.flat().map(({ id }) => id));
  const called = new Map(extensions.map(({ id, name }) => [id, name]));
  return ({ id, name }) => {
    if (!ids.has(id) || RESERVED.has(id)) return name;
    return `${name} (${isWhole(id) ? (called.get(extensionOf(id)) ?? extensionOf(id)) : 'This project'})`;
  };
}
