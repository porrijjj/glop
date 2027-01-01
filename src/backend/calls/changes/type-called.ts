/** Finds out what somebody means by the type of a new record. */
import { Refused } from '#backend/cache/refused.ts';
import type { Now } from '#backend/cache/now.ts';
import { definitions } from '#backend/rules/definitions.ts';
import { withFiner } from '#backend/rules/finer.ts';
import { toUse } from '#backend/rules/lists.ts';
import type { Above } from '#backend/rules/types-of-extensions.ts';
import { allBrought, extensionOf, wholeId } from '#backend/rules/whole-ids.ts';
import { usable } from './checked.ts';
import { calledIn, type Found, listed, onlyOne } from './staged-type.ts';

/** What somebody can add that isn't work, whose types only extensions bring. */
const OWN = definitions.types.filter(({ id }) => id === 'user');

/** What somebody means by the type of a new record. */
interface Meant {
  readonly id: string;
  /** Set when it has stages. */
  readonly found?: Found;
  /** Set when each of its records is of a finer type, which has them. */
  readonly above?: Above;
}

/** The extensions on this computer that bring a type with this name, and that the project doesn't have. */
function elsewhere({ setup }: Now, called: string): string[] {
  const all = setup.unused.flatMap((one) =>
    one.types.filter(({ of }) => of === undefined).map(({ id, name }) => ({ id: wholeId(one.id, id), name })),
  );
  return allBrought(all, called).map(({ id }) => extensionOf(id));
}

/** The type of a new record. */
export function typeCalled(now: Now, called: string): Meant {
  const [own] = allBrought(OWN, called);
  if (own) return { id: own.id };
  const all = listed(now, 'type');
  const found = onlyOne(calledIn(all, called), 'type', called);
  if (found?.type) return { id: found.id, found: { ...found, type: found.type } };
  if (found) {
    usable(found.here);
    const above = withFiner(found.here.extension).find(({ id }) => id === found.id);
    return { id: found.id, ...(above && { above }) };
  }
  const names = [...OWN.map(({ id }) => id), ...all.map(({ shown }) => shown.toLowerCase())];
  const { without, properties } = now.setup;
  const why = elsewhere(now, called).map((id) => properties.whyWithout(id) ?? []);
  throw new Refused([`${called} is not a type here${toUse(names)}`, ...why.flat(), ...without.values()]);
}
