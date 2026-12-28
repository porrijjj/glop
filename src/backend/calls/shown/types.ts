/** What the page knows of each type of record. */
import type { Collection } from '#backend/cache/collections.ts';
import type { Everything } from '#backend/cache/everything.ts';
import { definitions, placesOf } from '#backend/rules/definitions.ts';
import { hasComments } from '#backend/rules/comments.ts';
import type { Given } from '#calls/call.ts';
import type { project } from '#calls/project.ts';

type Shown = Given<(typeof project)['gives']>;

/** The collections that are about a type the most. One of several types shows what all of them do. */
function closest(type: string, collections: Iterable<Collection>): Collection[] {
  const own = [...collections].filter(({ types }) => types.includes(type));
  const few = Math.min(...own.map(({ types }) => types.length));
  return own.filter(({ types }) => types.length === few);
}

export function typesOf({ setup }: Everything): Shown['types'] {
  return definitions.types.map(({ id, name, article, many, icon, picture, document = false }) => {
    const own = closest(id, setup.collections.all.values());
    const column = own.find((one) => one.column !== undefined)?.column;
    const places = own.map((one) => one.places[id]).find((one) => one !== undefined) ?? placesOf(id);
    return Object.assign(
      { id, name, article, many, icon, picture, places, comments: hasComments(id), document },
      column !== undefined && { column },
    );
  });
}
