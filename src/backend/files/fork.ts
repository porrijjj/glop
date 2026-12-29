/** What a fork gets from the record it comes from: everything that counts now for the steps it starts after. */
import type { StepWorkflow } from '#backend/rules/step.ts';
import type { CurrentStaged } from './current.ts';
import { filesIn } from './ever.ts';
import type { StagedEvent } from './events.ts';
import { newId } from './ids.ts';
import type { Placed, SavedStaged } from './read.ts';
import { setIn } from './values.ts';

type MadeFrom = NonNullable<NonNullable<SavedStaged['text']['fork']>['made_from']>;
type Behind = ReturnType<CurrentStaged['ever']['behind']>;

export interface Inherited {
  /** They are its own, with the people and moments of the first record. */
  readonly events: readonly Placed<StagedEvent>[];
  /** The events of the first record that they come from. */
  readonly told: ReadonlySet<string>;
  /** The values of properties that only the events of the first record say. */
  readonly sets: ReturnType<typeof setIn>;
  readonly fixed: Readonly<Record<string, string | null>>;
  /** What the files were made from, also through others, as far as the second record doesn't get it. */
  readonly behind: Behind;
  /** The same, the way it is saved. */
  readonly madeFrom: MadeFrom;
}

/** Everything that was attached, what was found about the files there are now, and each status that was set for them. */
function isAboutNow(event: Placed<StagedEvent>, found: StepWorkflow): boolean {
  if (event.what === 'attached') return true;
  if (event.what === 'validated')
    return found.results.some(({ id }) => id === event.id) || found.step.status?.results?.includes(event.id) === true;
  if (event.what !== 'moved') return false;
  return event.id === found.step.status?.id || (event.to === 'in review' && event.given?.files === found.given.files);
}

/** Whoever set it for files that it had before can still be one of its makers, and nobody may review their own work in a fork either. */
const saysWhoMade = (event: Placed<StagedEvent>) =>
  event.what === 'moved' && (event.files ?? event.supporting) !== undefined;

/** Whatever finished the first record didn't finish the second. */
const withoutStages = (event: Placed<StagedEvent>): Placed<StagedEvent> => {
  if (event.what !== 'moved') return event;
  const { stages: _, ...said } = event;
  return said;
};

const calledOf = ({ path, sha256 = '' }: { readonly path: string; readonly sha256?: string }) => `${sha256} ${path}`;

/** `steps` are done, and so is everything they are built on. */
export function inheritedFrom(
  { ever }: Pick<CurrentStaged, 'ever'>,
  saved: SavedStaged,
  steps: ReadonlyMap<string, StepWorkflow>,
): Inherited {
  const isNow = (event: Placed<StagedEvent>) => {
    const found = 'step' in event ? steps.get(event.step) : undefined;
    return found !== undefined && isAboutNow(event, found);
  };
  const isFrom = (event: Placed<StagedEvent>) => 'step' in event && steps.has(event.step);
  const kept = saved.events.filter((event) => isNow(event) || (isFrom(event) && saysWhoMade(event)));
  const files = kept.filter(isNow).flatMap(filesIn);
  const own = new Set(files.flatMap((file) => ('path' in file ? [calledOf(file)] : [])));
  const behind = ever.behind(files).filter(({ file }) => !own.has(calledOf(file)));
  const ids = new Map(kept.map(({ id }) => [id, newId()]));
  const order = new Date();
  return {
    events: kept.map((event) => {
      const said = withoutStages(event);
      const results =
        said.what === 'moved' && said.results ? said.results.flatMap((id) => ids.get(id) ?? []) : undefined;
      const here = { id: ids.get(event.id) ?? '', order, happened_at: event.at.toISOString() };
      return Object.assign({}, said, results && { results }, here);
    }),
    told: new Set(ids.keys()),
    sets: setIn(saved),
    fixed: Object.fromEntries(
      Array.from(steps, ([key, { step, given }]) => [key, (step.files ?? step.supporting) ? given.files : null]),
    ),
    behind,
    madeFrom: behind
      .toSorted((a, b) => a.at.getTime() - b.at.getTime())
      .map(({ at, file }) => {
        const { note: _, properties: _own, ...said } = file;
        return Object.assign(said, { at: at.toISOString() });
      }),
  };
}
