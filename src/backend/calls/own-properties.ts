/** The properties of Glopper itself that somebody can say a value for, with what to know about each. */
import { OF_GLOPPER } from '#backend/cache/added.ts';
import { definitions } from '#backend/rules/definitions.ts';

const manyOf = (types: readonly string[]) =>
  new Intl.ListFormat('en-US').format(definitions.types.flatMap(({ id, many }) => (types.includes(id) ? many : [])));

export const ownProperties = OF_GLOPPER.map(({ id, name, types, from, several = [], required }) => {
  const saved = types.filter((type) => from[type] === 'saved');
  const repeated = several.filter((type) => saved.includes(type));
  const more = [
    ...(repeated.length > 0 ? [`Can be repeated for ${manyOf(repeated)}`] : []),
    ...(required === true ? [`Required for new ${manyOf(saved)}`] : []),
  ];
  return { id, help: [`${name}, for ${manyOf(saved)}`, ...more].join('. ') };
});
