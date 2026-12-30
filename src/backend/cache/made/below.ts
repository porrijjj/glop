/** Finds what is below a fork, and what the steps of that work say to it. */
import type { Media } from '#backend/cache/media.ts';
import type { ExtensionHere } from '#backend/cache/setup.ts';
import { filesIn } from '#backend/files/ever.ts';
import { goesThroughStages, isDeleted, type Read, type SavedRecord, type SavedStaged } from '#backend/files/read.ts';
import { withoutLinks } from '#backend/rules/files.ts';
import { type Had, hadBelow, saysFor, titleIn, type WorkSays } from '#backend/rules/fork.ts';
import type { StagedWork } from '#backend/rules/shapes.ts';
import { typeWith } from '#backend/rules/staged-type.ts';
import type { Judged } from './judged.ts';
import { goneFrom, placeIn } from './on-disk.ts';

/** The records of a project, each as it is saved. */
export interface OthersSaved {
  /** What nobody can look into now, with the code that says why. */
  readonly shut: ReadonlyMap<string, string>;
  /** None when it is gone. It has no value when nobody can read it, or knows which one is meant. */
  readonly record: (id: string) => Read<SavedRecord | undefined> | undefined;
}

/** The work that a record is forked from. */
function belowOf(id: string, { record }: Pick<OthersSaved, 'record'>): string | undefined {
  const saved = record(id)?.value;
  return saved && goesThroughStages(saved) && !isDeleted(saved) ? saved.text.forked_from?.origin.id : undefined;
}

/** Whether a record is this one, or comes from it through as many others as it takes. */
export function leadsTo(from: string | undefined, id: string, others: OthersSaved): boolean {
  const seen = new Set<string>();
  let below = from;
  while (below !== undefined && below !== id && !seen.has(below)) {
    seen.add(below);
    below = belowOf(below, others);
  }
  return below === id;
}

/** Whether a record comes from itself. One on top of such a loop isn't. */
export const isInLoop = (id: string, others: OthersSaved): boolean => leadsTo(belowOf(id, others), id, others);

/** Work with what the one below it says, if it is a fork. */
export function withBelow(
  work: StagedWork,
  others: OthersSaved,
  saysOf: (id: string) => WorkSays | undefined,
): StagedWork {
  const { forked_from: on } = work;
  if (!on) return work;
  const says = saysOf(on.origin.id);
  const isLoop = leadsTo(on.origin.id, work.id, others);
  return {
    ...work,
    forked_from: { ...on, ...(says && { says: saysFor(says, on.step) }), ...(isLoop && { isLoop }) },
  };
}

type Of = Pick<SavedStaged, 'id' | 'events' | 'folder'>;

interface Stands extends Pick<ExtensionHere, 'extension' | 'types'> {
  readonly work: StagedWork;
  readonly steps: NonNullable<Judged['now']>['steps'];
}

/** What was listed at any time for a stage or one before it, by the stage. */
function hadBy({ id: work, events, folder = '' }: Of, stages: readonly { readonly id: string }[]): Map<string, Had> {
  const named = Map.groupBy(
    events.flatMap((event) => ('step' in event ? { stage: event.step.split('.').at(-1), files: filesIn(event) } : [])),
    ({ stage }) => stage,
  );
  const paths = new Set<string>();
  const all = stages.map(({ id }) => {
    for (const { files } of named.get(id) ?? []) for (const { path } of withoutLinks(files)) paths.add(path);
    return [id, { id: work, folder, paths: [...paths] }] as const;
  });
  return new Map(all);
}

/** What each step says to the forks on it. */
export function stepsSay(
  { work, steps, ...here }: Stands,
  saved: Of,
  { look }: Pick<Media, 'look'>,
): WorkSays['steps'] {
  const has = (path: string) => look(placeIn(saved.folder ?? '', path)) !== undefined;
  const had = hadBy(saved, typeWith(here, work.type).stages);
  const all = Array.from(steps, ([key, { step, workflowProgress }]) => {
    const files = step.finished?.at(-1)?.files;
    const says = {
      title: titleIn(here.extension, work, step),
      isDone: workflowProgress === 'done',
      ...(files !== undefined && { files }),
      ...(goneFrom(step, { has }).length > 0 && { isLacking: true as const }),
      had: [had.get(step.stage) ?? [], hadBelow(work)].flat(),
    };
    return [key, says] as const;
  });
  return Object.fromEntries(all);
}
