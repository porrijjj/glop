/** Adds a record whose finer type says which stages it goes through. */
import { Refused } from '#backend/cache/refused.ts';
import type { Before, TakesOf } from '#backend/calls/does.ts';
import { calledIn } from '#backend/calls/meant.ts';
import { optionFor } from '#calls/shapes/option.ts';
import { isOf } from '#backend/rules/properties.ts';
import { withArticle } from '#backend/rules/type-names.ts';
import type { Above } from '#backend/rules/types-of-extensions.ts';
import { keepWith, refuseHeld } from './add-staged.ts';
import { refusePlace } from './place-of-files.ts';
import { finerCalled } from './staged-type.ts';

/** What somebody says for the finer type, and for everything else. */
function finerSaid(now: Before, { id, property }: Above, takes: TakesOf<'add'>) {
  const { name, properties = {} } = takes;
  const known = [property, ...now.setup.properties.withOwn.filter((one) => isOf({ types: one.types }, { type: id }))];
  const isIt = ([called]: readonly [string, unknown]) =>
    calledIn([property], called) !== undefined && calledIn(known, called)?.id === property.id;
  const all = Object.entries(properties);
  const said = all.filter(isIt).flatMap(([, value]) => value);
  return {
    called: said.length > 1 ? undefined : said[0]?.toString(),
    lacks: {
      page: `Choose ${withArticle(property.name.toLowerCase())} for ${name}`,
      typed: `Specify --${optionFor(property.id, [property, ...now.setup.properties.withOwn])} for ${name}`,
    },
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
  const { called, lacks, properties } = finerSaid(now, above, takes);
  if (called === undefined) throw new Refused(lacks);
  refusePlace(takes, above);
  return keepWith(now, finerCalled(now, above, called), { takes: { ...takes, properties } }, all);
}
