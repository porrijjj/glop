/** The old version looked for the type of an asset in the rules, and the rules of today get it with everything that fits it. */
import { assetTypesOf, typeWith } from '#backend/rules/asset-type.ts';
import { Invalid } from '#backend/rules/invalid.ts';
import { idsOf } from '#backend/rules/lists.ts';
import type { Area, Asset, AssetType } from '#backend/rules/shapes.ts';

export function typeFor(area: Area, asset: Asset | Omit<Asset, 'type'>): AssetType {
  if (!('type' in asset)) throw new Invalid([`Asset has no type, so set type to ${idsOf(area.types).join(' or ')}`]);
  if (asset.area !== area.id) throw new Invalid([`Asset belongs to ${asset.area}, expected ${area.name}`]);
  return typeWith(assetTypesOf(area), asset.type, area.id);
}
