/** Gives an asset the revisions of today, in which a file has no name, so what was approved stays approved. */
import { renewed } from '#backend/answers/old-revisions.ts';
import { Unreadable } from '#backend/files/json.ts';
import { handedIn } from '#backend/rules/files.ts';
import { Invalid } from '#backend/rules/invalid.ts';
import { keyOf, planOf } from '#backend/rules/plan.ts';
import { contentOf, revisionsOf } from '#backend/rules/revision.ts';
import type { Area, Asset } from '#backend/rules/shapes.ts';
import type { OldRecordOfAsset } from './assets.ts';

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
function changedSteps(area: Area, asset: Asset): string[] {
  const revisions = revisionsOf(planOf(area, asset));
  const inherited = asset.fork?.inherited ?? {};
  return asset.steps
    .filter((step) => {
      const [revision, content] = [revisions.get(keyOf(step)), contentOf(step)];
      return (step.report?.revision ?? revision) !== revision || (inherited[keyOf(step)] ?? content) !== content;
    })
    .map(keyOf);
}

export function withRevisions(old: OldRecordOfAsset, areas: readonly Area[]): OldRecordOfAsset {
  const { text, reviews } = old;
  const area = areas.find((one) => one.id === old.said.area);
  if (!area) throw new Unreadable(`it belongs to the area ${old.said.area}, so name the area.json of that area too`);
  try {
    const said = renewed(old.said, area, old.said);
    const numbers = otherNumbers(text);
    const changed = numbers.length > 0 ? changedSteps(area, said) : [];
    if (changed.length > 0)
      throw new Unreadable(
        `its files have ${numbers.join(' and ')} among their properties, which is written ${numbers.map(Number).join(' and ')} from now on, so what was said about ${changed.join(' and ')} would count no longer. Write it like that yourself and have it looked at again`,
      );
    return { ...old, said, reviews: renewed(reviews, area, old.said) };
  } catch (error) {
    throw error instanceof Invalid ? new Unreadable(error.message) : error;
  }
}
