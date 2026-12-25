/** Finds the asset type of a new asset, and what it has to go through. */
import { isCalled } from '#backend/rules/names.ts';
import type { Now } from '#backend/cache/now.ts';
import { Refused } from '#backend/cache/refused.ts';
import type { ExtensionHere } from '#backend/cache/setup.ts';
import type { Asset } from '#backend/files/formats.ts';
import { neededIn } from '#backend/rules/asset-type.ts';
import { joined } from '#backend/rules/lists.ts';
import type { AssetType } from '#backend/rules/shapes.ts';
import { usable } from './checked.ts';

/** An asset type with the extension it is from. */
interface Found {
  readonly here: ExtensionHere;
  readonly type: AssetType;
}

/** The one asset type somebody means. Two extensions can have one with the same name. */
export function assetTypeCalled(now: Now, called: string, area: string | undefined): Found {
  const all = [...now.setup.withAssets.values()];
  const without = [...now.setup.without.values()];
  if (all.every(({ unknown }) => unknown !== undefined)) {
    const none = 'This project has no extension with asset types yet. Add one with glop install';
    throw new Refused(without.length > 0 ? without.join('\n') : none);
  }
  const inside = area === undefined ? all : [areaCalled(all, area)];
  const kinds = inside.flatMap((here) => Array.from(here.types.values(), (type) => ({ here, type })));
  const [found, ...others] = kinds.filter(
    ({ type }) => type.id === called || isCalled(called, { id: type.own, name: type.name }),
  );
  if (!found) {
    const names = new Set(kinds.map(({ type }) => type.name));
    const why = `${called} is not an asset type here. Use ${joined(names)}`;
    throw new Refused([why, ...without].join('\n'));
  }
  if (others.length > 0) {
    const names = [found, ...others].map(({ here }) => here.extension.name);
    throw new Refused(`Several areas have the asset type ${called}, so say which area: ${joined(names)}`);
  }
  usable(found.here);
  return found;
}

function areaCalled(all: readonly ExtensionHere[], area: string): ExtensionHere {
  const found = all.find((one) => isCalled(area, one.extension));
  if (found) return found.unknown === undefined ? found : usable(found);
  throw new Refused(`${area} is not an area of this project. Use ${joined(all.map((one) => one.extension.name))}`);
}

/** With every stage its type has to go through, and at least one. */
export function stepsFor(type: AssetType): Asset['steps'] {
  const needed = neededIn(type);
  return (needed.length > 0 ? needed : type.stages.slice(0, 1)).map(({ id }) => ({ stage: id }));
}
