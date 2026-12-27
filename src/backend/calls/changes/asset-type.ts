/** Finds the asset type of a new asset, and what it has to go through. */
import { allCalled } from '#backend/rules/names.ts';
import type { Now } from '#backend/cache/now.ts';
import { Refused } from '#backend/cache/refused.ts';
import type { ExtensionHere } from '#backend/cache/setup.ts';
import type { Asset } from '#backend/files/formats.ts';
import { neededIn } from '#backend/rules/asset-type.ts';
import { idsOf, toUse } from '#backend/rules/lists.ts';
import type { AssetType } from '#backend/rules/shapes.ts';
import { allBrought } from '#backend/rules/whole-ids.ts';
import { usable } from './checked.ts';

/** An asset type with the extension it is from. */
interface Found {
  readonly here: ExtensionHere;
  readonly type: AssetType;
}

/** The one asset type somebody means. Two extensions can have one with the same name. */
export function assetTypeCalled(now: Now, called: string): Found {
  const all = [...now.setup.withAssets.values()];
  const without = [...now.setup.without.values()];
  if (all.every(({ unknown }) => unknown !== undefined)) {
    const none = 'This project has no extension with asset types yet. Add one with glopper install';
    throw new Refused(without.length > 0 ? without.join('\n') : none);
  }
  const { choices = [] } = now.setup.collections.properties.find(({ id }) => id === 'asset-type') ?? {};
  const names = new Map(choices.map(({ id, name }) => [id, name]));
  const kinds = all.flatMap((here) =>
    Array.from(here.types.values(), (type) => ({ id: type.id, name: type.name, here, type })),
  );
  const shown = kinds.map((one) => ({ id: one.id, name: names.get(one.id) ?? one.name, one }));
  const own = allBrought(kinds, called);
  const [found, ...others] = own.length > 0 ? own : allCalled(shown, called).map(({ one }) => one);
  if (!found) {
    const why = `${called} is not an asset type here${toUse(shown.map(({ name }) => name))}`;
    throw new Refused([why, ...without].join('\n'));
  }
  if (others.length > 0) {
    const whole = idsOf([found, ...others]).join(' or ');
    throw new Refused(`Multiple extensions define asset type ${called}. Use ${whole}`);
  }
  usable(found.here);
  return found;
}

/** With every stage its type has to go through, and at least one. */
export function stepsFor(type: AssetType): Asset['steps'] {
  const needed = neededIn(type);
  return (needed.length > 0 ? needed : type.stages.slice(0, 1)).map(({ id }) => ({ stage: id }));
}
