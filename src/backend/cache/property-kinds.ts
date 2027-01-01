/** What the values of a property are and where they come from. Its kind can be one that an extension brings. */
import { PROPERTIES } from '#backend/files/places.ts';
import {
  type BroughtProperty,
  kindOfGlopper,
  type OwnProperty,
  type PropertyKind,
  whyUnusable,
} from '#backend/files/property.ts';
import { typesIn } from '#backend/files/value-from.ts';
import { extensionOf, ownId } from '#backend/rules/whole-ids.ts';
import { saidForEach, typesMeant } from '#backend/rules/work.ts';
import type { Added } from './added.ts';
import type { AddedProperties } from './record-properties.ts';

type Why = AddedProperties['whyWithout'];
type Kind = Pick<Added, 'kind' | 'drawing' | 'fixed'>;

/** Without the extension of its kind, a value stays as it is and is shown as text. So does that of a property that is wrong itself. */
export function kindOf(one: OwnProperty | BroughtProperty, kinds: readonly PropertyKind[], why: Why) {
  const { kind, name } = one;
  const unusable = whyUnusable(one);
  if (unusable !== undefined) {
    const place = 'extension' in one ? `Extension ${one.extension}` : PROPERTIES;
    return { is: { kind: 'text', fixed: `${place}: ${unusable}` } satisfies Kind };
  }
  const own = kindOfGlopper(kind);
  if (own) return { is: { kind: own } satisfies Kind };
  const found = kinds.find(({ id }) => id === kind);
  if (found) return { is: { kind: found.as, drawing: found } satisfies Kind };
  const extension = extensionOf(kind);
  const wrong = why(extension) ?? `Extension ${extension} has no property kind ${ownId(kind)}`;
  return {
    is: { kind: 'text', fixed: wrong } satisfies Kind,
    notice: { name, why: wrong },
    extension,
  };
}

/** The types of records that can have it, those that can have several, and those that it can name. */
export function typesFrom({ types: all, several, of }: Pick<OwnProperty, 'types' | 'several' | 'of'>) {
  const { from: said, why } = typesIn(all);
  const from = saidForEach(said);
  const types = Object.keys(from);
  const calculated = types.filter((type) => from[type] !== 'saved');
  return {
    types,
    calculated,
    from,
    ...(several && { several: typesMeant(several) }),
    ...(of && { of: typesMeant(of) }),
    ...(why !== undefined && { wrong: why }),
  };
}
