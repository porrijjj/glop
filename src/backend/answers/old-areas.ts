/** The old version had the types of an area where an extension has its asset types now, and looked for the one of an asset itself. */
import { assetTypesOf } from '#backend/rules/asset-type.ts';
import type { Formats } from '#backend/rules/formats.ts';
import { Invalid } from '#backend/rules/invalid.ts';
import { idsOf, joined } from '#backend/rules/lists.ts';
import type { Asset, AssetType, Extension } from '#backend/rules/shapes.ts';
import { wholeId } from '#backend/rules/whole-ids.ts';

export type OldArea = Formats['area'];
type OldAsset = Formats['asset'];

/** Whoever could approve in an area can for each of its types. */
export const extensionOf = ({ types, approval, ...area }: OldArea): Extension => ({
  ...area,
  asset_types: types.map((type) => Object.assign({}, type, { approval })),
});

/** An asset as the rules of today take it. */
export function assetFrom({ area, type, ...asset }: OldAsset): Asset {
  return { ...asset, type: wholeId(area, type) };
}

export function typeFor(area: OldArea, asset: OldAsset | Omit<OldAsset, 'type'>): AssetType {
  if (!('type' in asset)) throw new Invalid([`Asset has no type, so set type to ${idsOf(area.types).join(' or ')}`]);
  if (asset.area !== area.id) throw new Invalid([`Asset belongs to ${asset.area}, expected ${area.name}`]);
  const found = assetTypesOf(extensionOf(area)).get(wholeId(area.id, asset.type));
  if (!found)
    throw new Invalid([`Unknown asset type ${asset.type} for ${area.id}, so use ${joined(idsOf(area.types))}`]);
  return found;
}
