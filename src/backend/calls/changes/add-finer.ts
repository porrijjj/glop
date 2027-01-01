/** Adds a record whose finer type says which stages it goes through, such as an asset. */
import { Refused } from '#backend/cache/refused.ts';
import type { Before, TakesOf } from '#backend/calls/does.ts';
import { calledIn } from '#backend/calls/meant.ts';
import { isOf } from '#backend/rules/properties.ts';
import { withArticle } from '#backend/rules/type-names.ts';
import type { Above } from '#backend/rules/types-of-extensions.ts';
import { isWhole } from '#backend/rules/whole-ids.ts';
import { keepWith, refuseHeld } from './add-staged.ts';
import { refusePlace } from './place-of-files.ts';
import { finerCalled } from './staged-type.ts';

/** What somebody says for the finer type, and for everything else. Only for an asset there is an option of its own. */
function finerSaid(now: Before, { id, property }: Above, takes: TakesOf<'add'>) {
  const { name, assetType, properties = {} } = takes;
  const lacks = `Choose ${withArticle(property.name.toLowerCase())} for ${name}`;
  if (!isWhole(id)) return { called: assetType, lacks, field: 'assetType', properties };
  const known = [property, ...now.setup.properties.withOwn.filter((one) => isOf({ types: one.types }, { type: id }))];
  const isIt = ([called]: readonly [string, unknown]) => calledIn(known, called)?.id === property.id;
  const all = Object.entries(properties);
  const said = all.filter(isIt).flatMap(([, value]) => value);
  return {
    called: said.length > 1 ? undefined : said[0]?.toString(),
    lacks: { page: lacks, typed: `Specify --${property.id} for ${name}` },
    properties: Object.fromEntries(all.filter((one) => !isIt(one))),
  };
}

/** It is of a finer type, which says what it goes through. Gives its ID. */
export function addFiner(
  now: Before,
  above: Above,
  takes: TakesOf<'add'>,
  all: Parameters<typeof keepWith>[3],
): string {
  refuseHeld(takes, above.many);
  const { called, lacks, field, properties } = finerSaid(now, above, takes);
  if (called === undefined) throw new Refused(lacks, field);
  refusePlace(takes, above);
  return keepWith(now, finerCalled(now, above, called), { takes: { ...takes, properties } }, all);
}
