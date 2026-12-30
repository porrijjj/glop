/** The properties of Glopper itself that somebody can say a value for, with what to know about each. */
import { OF_GLOPPER } from '#backend/cache/added.ts';
import { BROUGHT, definitions } from '#backend/rules/definitions.ts';

const manyOf = (types: readonly string[], others: string) =>
  new Intl.ListFormat('en-US').format([
    ...definitions.types.flatMap(({ id, many }) => (types.includes(id) ? many : [])),
    ...(types.includes(BROUGHT) ? [others] : []),
  ]);

export const ownProperties = OF_GLOPPER.map((one) => {
  const { id, name, about, kind, choices, types, from, several = [], savedWithoutSteps = [], required } = one;
  const saved = types.filter((type) => from[type] === 'saved' || savedWithoutSteps.includes(type));
  const others = `other work${savedWithoutSteps.includes(BROUGHT) ? ' without stages' : ''}`;
  const repeated = several.filter((type) => from[type] === 'saved');
  const isListed = ['choice', 'user', 'record'].includes(kind) && choices !== 'any';
  const more = [
    ...(about === undefined ? [] : [about]),
    ...(isListed ? [`List values with glopper choices ${id}`] : []),
    ...(repeated.length > 0 ? [`Can be repeated for ${manyOf(repeated, others)}`] : []),
    ...(required === true ? ['Required when adding'] : []),
  ];
  return { id, help: [`${name}, for ${manyOf(saved, others)}`, ...more].join('. ') };
});
