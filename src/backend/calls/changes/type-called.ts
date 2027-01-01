/** Finds out what somebody means by the type of a new record. */
import { Refused } from '#backend/cache/refused.ts';
import type { Now } from '#backend/cache/now.ts';
import { definitions } from '#backend/rules/definitions.ts';
import { OF_GLOPPER, withFiner } from '#backend/rules/finer.ts';
import { toUse } from '#backend/rules/lists.ts';
import { allCalled } from '#backend/rules/names.ts';
import type { Above } from '#backend/rules/types-of-extensions.ts';
import { isWork } from '#backend/rules/work.ts';
import { usable } from './checked.ts';
import { calledIn, type Found, listed, onlyOne } from './staged-type.ts';

/** Those of Glopper that somebody can add. */
const OWN = definitions.types.filter(({ id }) => id === 'user' || isWork(id));

/** What somebody means by the type of a new record. */
interface Meant {
  readonly id: string;
  /** Set when it has stages. */
  readonly found?: Found;
  /** Set when each of its records is of a finer type, which has them. */
  readonly above?: Above;
}

const aboveWith = (all: readonly Above[], id: string): Pick<Meant, 'above'> => {
  const above = all.find((one) => one.id === id);
  return above ? { above } : {};
};

/** The type of a new record. */
export function typeCalled(now: Now, called: string): Meant {
  const [own] = allCalled(OWN, called);
  if (own) return { id: own.id, ...aboveWith(OF_GLOPPER, own.id) };
  const all = listed(now, 'type');
  const found = onlyOne(calledIn(all, called), 'type', called);
  if (found?.type) return { id: found.id, found: { ...found, type: found.type } };
  if (found) {
    usable(found.here);
    return { id: found.id, ...aboveWith(withFiner(found.here.extension), found.id) };
  }
  const names = [...OWN.map(({ id }) => id), ...all.map(({ shown }) => shown.toLowerCase())];
  throw new Refused([`${called} is not a type here${toUse(names)}`, ...now.setup.without.values()]);
}
