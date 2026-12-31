/** Finds what a record uses, and what the steps of that work say to it. */
import type { Media } from '#backend/cache/media.ts';
import type { ExtensionHere } from '#backend/cache/setup.ts';
import { goesThroughStages, isDeleted, type Read, type SavedRecord, type SavedStaged } from '#backend/files/read.ts';
import { filesSaid, knownSaid } from '#backend/rules/says.ts';
import type { StagedWork } from '#backend/rules/shapes.ts';
import { typeWith } from '#backend/rules/staged-type.ts';
import { saysFor, shownIn, standingIn, titleIn, type WorkSays } from '#backend/rules/uses.ts';
import { hadBy } from './had.ts';
import type { Judged } from './judged.ts';
import { goneFrom, placeIn } from './on-disk.ts';

/** The records of a project, each as it is saved. */
export interface OthersSaved {
  /** What nobody can look into now, with the code that says why. */
  readonly shut: ReadonlyMap<string, string>;
  /** None when it is gone. It has no value when nobody can read it, or knows which one is meant. */
  readonly record: (id: string) => Read<SavedRecord | undefined> | undefined;
}

/** The work whose files a record uses. */
function usedBy(id: string, { record }: Pick<OthersSaved, 'record'>): string[] {
  const saved = record(id)?.value;
  if (!saved || !goesThroughStages(saved) || isDeleted(saved)) return [];
  return saved.text.steps.flatMap(({ uses = [] }) => uses.map((one) => one.id));
}

/** Whether some of these are this record, or use it through as many others as it takes. */
export function leadsTo(from: readonly string[], id: string, others: OthersSaved): boolean {
  const all = new Set(from);
  // A set also goes through what is added on the way
  for (const one of all) {
    if (one === id) return true;
    for (const other of usedBy(one, others)) all.add(other);
  }
  return false;
}

/** Whether a record uses itself. One that uses such a loop doesn't. */
export const isInLoop = (id: string, others: OthersSaved): boolean => leadsTo(usedBy(id, others), id, others);

/** Work with what everything that it uses says. */
export function withUses(
  work: StagedWork,
  others: OthersSaved,
  saysOf: (id: string) => WorkSays | undefined,
): StagedWork {
  const steps = work.steps.map((step) => {
    const uses = step.uses?.map((one) => {
      const says = saysOf(one.id);
      const isLoop = leadsTo([one.id], work.id, others);
      return Object.assign({}, one, says && { says: saysFor(says, one.step) }, isLoop && { isLoop });
    });
    return Object.assign({}, step, uses && { uses });
  });
  return { ...work, steps };
}

interface Stands extends Pick<ExtensionHere, 'extension' | 'types'> {
  readonly work: StagedWork;
  readonly steps: NonNullable<Judged['now']>['steps'];
}

/** What each step says to whatever uses it. */
export function stepsSay(
  { work, steps, ...here }: Stands,
  saved: Pick<SavedStaged, 'id' | 'events' | 'folder'>,
  { look }: Pick<Media, 'look'>,
): WorkSays['steps'] {
  const has = (path: string) => look(placeIn(saved.folder ?? '', path)) !== undefined;
  const type = typeWith(here, work.type);
  const had = hadBy(saved, work, type.stages);
  const all = Array.from(steps, ([key, found]) => {
    const { step, workflowProgress } = found;
    const [files, known] = [filesSaid(type, found), knownSaid(step)];
    const isLacking =
      goneFrom(step, { has }).length > 0 || standingIn(type, step).some(({ says }) => says?.step?.isLacking);
    const says = {
      title: titleIn(here.extension, work, step),
      isDone: workflowProgress === 'done',
      ...(files !== undefined && { files }),
      ...(known && { known }),
      ...(isLacking && { isLacking: true as const }),
      had: had.get(step.stage) ?? [],
      shows: shownIn(type, step, saved.folder ?? ''),
    };
    return [key, says] as const;
  });
  return Object.fromEntries(all);
}
