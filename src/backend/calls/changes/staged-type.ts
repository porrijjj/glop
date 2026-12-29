/** Finds the type of a new record. */
import { allCalled } from '#backend/rules/names.ts';
import type { Now } from '#backend/cache/now.ts';
import { Refused } from '#backend/cache/refused.ts';
import type { ExtensionHere } from '#backend/cache/setup.ts';
import { definitions } from '#backend/rules/definitions.ts';
import { idsOf, toUse } from '#backend/rules/lists.ts';
import type { StagedType } from '#backend/rules/shapes.ts';
import { allBrought, wholeId } from '#backend/rules/whole-ids.ts';
import { isWork } from '#backend/rules/work.ts';
import { usable } from './checked.ts';

/** A type with the extension it is from. */
export interface Found {
  readonly here: ExtensionHere;
  readonly type: StagedType;
}

/** The types that a property lists, with the names it has for them. Two extensions can have one with the same name. */
function listed({ setup }: Now, property: 'asset-type' | 'type') {
  const { choices = [] } = setup.collections.properties.find(({ id }) => id === property) ?? {};
  const names = new Map(choices.map(({ id, name }) => [id, name]));
  const all = [...setup.withTypes.values()].flatMap((here) =>
    here.extension.types.map(({ id: own, name }) => {
      const id = wholeId(here.extension.id, own);
      return { id, name, here, type: here.types.get(id) };
    }),
  );
  return all.flatMap((one) => {
    const shown = names.get(one.id);
    return shown === undefined ? [] : [{ ...one, shown }];
  });
}
type Listed = ReturnType<typeof listed>;

/** All that somebody can mean, by what their extensions call them or else by the names they have here. */
function calledIn(all: Listed, called: string): Listed {
  const own = allBrought(all, called);
  if (own.length > 0) return own;
  const shown = all.map((one) => ({ id: one.id, name: one.shown, one }));
  return allCalled(shown, called).map(({ one }) => one);
}

function onlyOne([found, ...others]: Listed, what: string, called: string): Listed[number] | undefined {
  if (found && others.length > 0)
    throw new Refused(`Multiple extensions define ${what} ${called}. Use ${idsOf([found, ...others]).join(' or ')}`);
  return found;
}

/** Nobody can add anything while something is wrong with the extension of its type. */
export function usableType(found: Found): Found {
  usable(found.here);
  return found;
}

/** The one asset type somebody means. */
export function stagedTypeCalled(now: Now, called: string): Found {
  const all = listed(now, 'asset-type');
  const without = [...now.setup.without.values()];
  if (all.length === 0) {
    const none = 'This project has no extension with asset types yet. Add one with glopper install';
    throw new Refused(without.length > 0 ? without : none);
  }
  const found = onlyOne(calledIn(all, called), 'asset type', called);
  if (found?.type) return usableType({ ...found, type: found.type });
  throw new Refused([`${called} is not an asset type here${toUse(all.map(({ shown }) => shown))}`, ...without]);
}

/** Those of Glopper that somebody can add. */
const OWN = definitions.types.filter(({ id }) => id === 'user' || isWork(id));

/** The type of a new record: one that an extension brings with stages, or the ID of any other. */
export function typeCalled(now: Now, called: string): string | Found {
  const [own] = allCalled(OWN, called);
  if (own) return own.id;
  const all = listed(now, 'type');
  const found = onlyOne(calledIn(all, called), 'type', called);
  if (found?.type) return { ...found, type: found.type };
  if (found) {
    usable(found.here);
    return found.id;
  }
  const names = [...OWN.map(({ id }) => id), ...all.map(({ shown }) => shown.toLowerCase())];
  throw new Refused([`${called} is not a type here${toUse(names)}`, ...now.setup.without.values()]);
}
