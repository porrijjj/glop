/** Refuses an asset whose old revisions come out in another way here, so nobody could tell what was said about which files. */
import { oldContentOf, oldRevisions } from '#backend/answers/old-revisions.ts';
import { Unreadable } from '#backend/files/json.ts';
import { handedIn } from '#backend/rules/files.ts';
import { Invalid } from '#backend/rules/invalid.ts';
import { keyOf } from '#backend/rules/plan.ts';
import { type AssetTypes, assetTypesOf, typeWith } from '#backend/rules/asset-type.ts';
import type { Asset, AssetType, Extension } from '#backend/rules/shapes.ts';
import { wholeId } from '#backend/rules/whole-ids.ts';
import type { OldAsset, OldRecordOfAsset } from './old.ts';

/** A number that the old version wrote in another way, such as 1.0 for 1, so its revisions were others too. */
class OtherNumber {
  readonly written: string;
  constructor(written: string) {
    this.written = written;
  }
}

/** Those among what is recorded about the files of an asset. Nothing else with a number is in a revision. */
function otherNumbers(text: string): string[] {
  const { steps } = JSON.parse(text, (_, value: unknown, context?: { readonly source?: string }) =>
    typeof value === 'number' && context?.source !== String(value) ? new OtherNumber(context?.source ?? '') : value,
  ) as Asset;
  const values = steps.flatMap(handedIn).flatMap(({ properties }): unknown[] => Object.values(properties ?? {}));
  return [...new Set(values.flatMap((one) => (one instanceof OtherNumber ? [one.written] : [])))];
}

/** The steps whose report or origin is about other files than they have now. */
function changedSteps(type: AssetType, asset: OldAsset): string[] {
  const revisions = oldRevisions(type, asset);
  const inherited = asset.fork?.inherited ?? {};
  return asset.steps
    .filter((step) => {
      const [revision, content] = [revisions.get(keyOf(step)), oldContentOf(step)];
      return (step.report?.revision ?? revision) !== revision || (inherited[keyOf(step)] ?? content) !== content;
    })
    .map(keyOf);
}

/** By the ID of each area. */
export type TypesOfAreas = ReadonlyMap<string, AssetTypes>;
export const typesOf = (extensions: readonly Extension[]): TypesOfAreas =>
  new Map(extensions.map((extension) => [extension.id, assetTypesOf(extension)]));

/** The type of an asset whose revisions the old version would work out in the same way. */
export function typeOf({ said, text }: OldRecordOfAsset, areas: TypesOfAreas): AssetType {
  const types = areas.get(said.area);
  if (!types) throw new Unreadable(`it belongs to the area ${said.area}, so name the area.json of that area too`);
  try {
    const type = typeWith(types, wholeId(said.area, said.type));
    const changed = changedSteps(type, said);
    const numbers = otherNumbers(text);
    if (numbers.length > 0 && changed.length > 0)
      throw new Unreadable(
        `its files have ${numbers.join(' and ')} among their properties, which is written ${numbers.map(Number).join(' and ')} from now on, so what was said about ${changed.join(' and ')} would count no longer. Write it like that yourself and have it looked at again`,
      );
    return type;
  } catch (error) {
    throw error instanceof Invalid ? new Unreadable(error.message) : error;
  }
}
