/** Finds what is below a fork, and what the steps of that work say to it. */
import type { Media } from '#backend/cache/media.ts';
import type { ExtensionHere } from '#backend/cache/setup.ts';
import { goesThroughStages, isDeleted, type Read, type SavedRecord } from '#backend/files/read.ts';
import { saysFor, titleIn, type WorkSays } from '#backend/rules/fork.ts';
import type { StagedWork } from '#backend/rules/shapes.ts';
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

interface Stands extends Pick<ExtensionHere, 'extension'> {
  readonly work: StagedWork;
  readonly steps: NonNullable<Judged['now']>['steps'];
}

/** What each step says to the forks on it. */
export function stepsSay(
  { extension, work, steps }: Stands,
  folder: string | undefined,
  { look }: Pick<Media, 'look'>,
): WorkSays['steps'] {
  const has = (path: string) => look(placeIn(folder ?? '', path)) !== undefined;
  const all = Array.from(steps, ([key, { step, workflowProgress }]) => {
    const files = step.finished?.at(-1)?.files;
    const says = {
      title: titleIn(extension, work, step),
      isDone: workflowProgress === 'done',
      ...(files !== undefined && { files }),
      ...(goneFrom(step, { has }).length > 0 && { isLacking: true as const }),
    };
    return [key, says] as const;
  });
  return Object.fromEntries(all);
}
