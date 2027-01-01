/** What the page knows of each type of record. */
import type { Collection } from '#backend/cache/collection.ts';
import type { Everything } from '#backend/cache/everything.ts';
import { definitions, slotsOf } from '#backend/rules/definitions.ts';
import { hasComments } from '#backend/rules/comments.ts';
import { nameOf, sentence } from '#backend/rules/type-names.ts';
import { wholeId } from '#backend/rules/whole-ids.ts';
import { isWork } from '#backend/rules/work.ts';
import type { Given } from '#calls/call.ts';
import type { project } from '#calls/project.ts';

type Shown = Given<(typeof project)['gives']>;

/** The collections that are about a type the most. One of several types shows what all of them do. */
function closest(type: string, collections: Iterable<Collection>): Collection[] {
  const own = [...collections].filter(({ types }) => types.includes(type));
  const few = Math.min(...own.map(({ types }) => types.length));
  return own.filter(({ types }) => types.length === few);
}

type Named = Pick<(typeof definitions)['types'][number], 'id' | 'name' | 'many' | 'icon'>;

/** Those that the extensions of the project bring, each with the name it has here. */
export function broughtIn({ withTypes, collections }: Everything['setup']): Named[] {
  const { choices = [] } = collections.properties.find(({ id }) => id === 'type') ?? {};
  const names = new Map(choices.map(({ id, name }) => [id, name]));
  return Array.from(withTypes.values(), ({ extension }) =>
    extension.types.flatMap((type) => {
      if (type.of !== undefined) return [];
      const id = wholeId(extension.id, type.id);
      return { id, name: names.get(id) ?? type.name, many: type.many, icon: type.icon };
    }),
  ).flat();
}

/** Those that records still have while their extension is missing, so only their IDs are known. */
const lostIn = ({ db }: Everything['columns'], known: readonly Named[]): Named[] =>
  db
    .all<[string]>("select distinct type from items where kind = 'brought' and type is not null order by type")
    .filter(([id]) => !known.some((one) => one.id === id))
    .map(([id]) => ({ id, name: sentence(nameOf(id)), many: 'records', icon: 'shapes' }));

export function typesOf({ setup, columns }: Everything): Shown['types'] {
  const brought = broughtIn(setup);
  const others = [...brought, ...lostIn(columns, brought)].map((one) => Object.assign(one, definitions.brought));
  const last = definitions.types.findLastIndex(({ id }) => isWork(id));
  return definitions.types.toSpliced(last + 1, 0, ...others).map((type) => {
    const { id, name, many, icon, picture, document = false } = type;
    const own = closest(id, setup.collections.all.values());
    const column = own.find((one) => one.column !== undefined)?.column;
    const slots = own.map((one) => one.slots[id]).find((one) => one !== undefined) ?? slotsOf(id);
    return Object.assign(
      { id, name, many, icon, picture, slots, comments: hasComments(id), document },
      column !== undefined && { column },
    );
  });
}
