/** The validations and tools that extensions of a project bring for types of other ones. */
import { isOlder } from '#backend/files/version.ts';
import { type Sentence, within } from '#backend/rules/sentence.ts';
import type { Extension, StagedType } from '#backend/rules/shapes.ts';
import { extensionOf, wholeId } from '#backend/rules/whole-ids.ts';
import { namedAs, type Rows, withOthers } from '#backend/rules/with-others.ts';
import type { WantedHere } from './wanted.ts';

/** What one brings for types that aren't its own. */
export interface Adding {
  readonly rows: Extension;
  /** The same the way events and steps name them. */
  readonly named: Rows;
  /** Those that nobody can go by, of all that matter to the types of this extension. */
  readonly wrongFor: (extension: string) => StagedType['wrong'];
}

/** None while nobody here can use it, or when it has only something for its own types. */
export function addedBy({ found, why }: WantedHere): Adding[] {
  const { forWork } = found ?? {};
  if (!found || !forWork || why !== undefined || forWork.others.types.length === 0) return [];
  const rows = withOthers(forWork);
  const { id, validations } = rows;
  const wrongFor = (extension: string) => {
    const its = validations.filter((one) => [...one.types, ...one.stages].some((of) => extensionOf(of) === extension));
    return found.wrong
      .filter((one) => its.some((row) => row.id === one.id))
      .map((one) => Object.assign({}, one, { id: wholeId(id, one.id) }));
  };
  return [{ rows, named: namedAs(rows, { validations: id, tools: id }), wrongFor }];
}

/** Why nobody can tell what one brings. None when somebody can. */
function whyUnsure({ found, why }: WantedHere): Sentence | undefined {
  if (why !== undefined || !found || found.stopping.length === 0) return why;
  return `Fix this in ${found.name} first: ${found.stopping.join('; ')}`;
}

/**
 * Gives why nobody can tell on this computer which validations others add to the types of an extension. Without that, a step
 * could be Done here although somebody else sees that it lacks a result.
 */
export function unsureFor(wanted: readonly WantedHere[]): (extension: string) => Sentence[] {
  const all = wanted.flatMap((one) => {
    const { id, found, version } = one;
    const why = whyUnsure(one);
    if (why === undefined) return [];
    // Only one that is new enough says for sure which others it can add to
    const isKnown = found?.version !== undefined && !found.isOutdated && !isOlder(found.version, version);
    const says = within(why, (its) => `${found?.name ?? id} might add validations to this step. ${its}`);
    return [{ id, to: isKnown ? found.needs.map((its) => its.id) : undefined, says }];
  });
  return (extension) =>
    all.filter(({ id, to }) => id !== extension && (to?.includes(extension) ?? true)).map(({ says }) => says);
}
