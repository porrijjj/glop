/** What somebody says for the property that tells which finer type a new record is of. */
import type { Before, TakesOf } from '#backend/calls/does.ts';
import { calledIn, together } from '#backend/calls/meant.ts';
import { optionFor } from '#calls/option.ts';
import { isOf } from '#backend/rules/properties.ts';
import { withArticle } from '#backend/rules/type-names.ts';
import type { Above } from '#backend/rules/types-of-extensions.ts';
import { given } from './choose.ts';

/** What somebody says for the finer type, and for everything else. */
export function finerSaid(now: Before, { id, property }: Above, takes: TakesOf<'add'>) {
  const { name, properties = {} } = takes;
  const known = [property, ...now.setup.properties.withOwn.filter((one) => isOf({ types: one.types }, { type: id }))];
  const isIt = ([called]: readonly [string, unknown]) =>
    calledIn([property], called) !== undefined && calledIn(known, called)?.id === property.id;
  const all = Object.entries(properties);
  const [[, value] = [property.id, null]] = together(all.filter(isIt), [property]);
  return {
    called: given(value, property, false)[0]?.toString(),
    lacks: {
      page: `Choose ${withArticle(property.name.toLowerCase())} for ${name}`,
      typed: `Specify --${optionFor(property.id, [property, ...now.setup.properties.withOwn])} for ${name}`,
    },
    properties: Object.fromEntries(all.filter((one) => !isIt(one))),
  };
}
