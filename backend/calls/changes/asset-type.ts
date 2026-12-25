/** Finds the asset type of a new asset, and what it has to go through. */
import { isCalled } from '#backend/rules/names.ts';
import type { Now } from '#backend/cache/now.ts';
import { Refused } from '#backend/cache/refused.ts';
import type { AreaHere } from '#backend/cache/setup.ts';
import type { Asset } from '#backend/files/formats.ts';
import { joined } from '#backend/rules/lists.ts';
import { withMissing } from '#backend/rules/plan.ts';
import { usable } from './checked.ts';

/** An area with one of its asset types. */
export interface AssetType {
  readonly here: AreaHere;
  readonly type: AreaHere['area']['types'][number];
}

/** The one asset type somebody means. Two areas can have one with the same name. */
export function assetTypeCalled(now: Now, called: string, area: string | undefined): AssetType {
  const all = [...now.setup.areas.values()];
  const without = [...now.setup.without.values()];
  if (all.every(({ unknown }) => unknown !== undefined)) {
    const none = 'This project has no extension with an area yet, so it has no asset types. Add one with glop install';
    throw new Refused(without.length > 0 ? without.join('\n') : none);
  }
  const inside = area === undefined ? all : [areaCalled(all, area)];
  const kinds = inside.flatMap((here) => here.area.types.map((type) => ({ here, type })));
  const [found, ...others] = kinds.filter(({ type }) => isCalled(called, type));
  if (!found) {
    const names = new Set(kinds.map(({ type }) => type.name));
    const why = `${called} is not an asset type here. Use ${joined(names)}`;
    throw new Refused([why, ...without].join('\n'));
  }
  if (others.length > 0) {
    const names = [found, ...others].map(({ here }) => here.area.name);
    throw new Refused(`Several areas have the asset type ${called}, so say which area: ${joined(names)}`);
  }
  usable(found.here);
  return found;
}

function areaCalled(all: readonly AreaHere[], area: string): AreaHere {
  const found = all.find((one) => isCalled(area, one.area));
  if (found) return found.unknown === undefined ? found : usable(found);
  throw new Refused(`${area} is not an area of this project. Use ${joined(all.map((one) => one.area.name))}`);
}

/** With every stage its type has to go through, and at least one. */
export function stepsFor({ here: { area }, type }: AssetType, name: string): Asset['steps'] {
  const none = { format: 6, id: name, area: area.id, type: type.id, name, tags: [], steps: [] } as const;
  const { steps } = withMissing(area, none);
  const stages = steps.length > 0 ? steps.map(({ stage }) => stage) : type.stages.slice(0, 1);
  return stages.map((stage) => ({ stage }));
}
