/** Attaches with each file what that needs to be shown, so that a review covers all of it. */
import type { Before } from '#backend/calls/does.ts';
import { type Files, filesAt } from '#backend/files/attach.ts';
import { aroundFile } from '#backend/files/beside.ts';
import type { Change } from '#backend/files/change.ts';
import { inFull } from '#backend/files/file-at.ts';
import { type Needed, neededBy } from '#backend/files/needed.ts';
import { addressOf, attachedTo, withoutLinks } from '#backend/rules/files.ts';
import { loadsMore } from './loads-more.ts';
import { placesOf } from './own-files.ts';
import type { StepHere } from './step-called.ts';

interface WithNeeded {
  readonly files: Files;
  /** What gives way to a new one. */
  readonly removed: readonly string[];
  /** The places of those that nobody named. */
  readonly brought: readonly string[];
  /** Why some can't come along, one sentence each. */
  readonly lacking: readonly string[];
}

/** In a stage that holds one main file, a new one takes the place of the one before. */
function replacedBy({ type, step }: StepHere, { files = [], supporting = [] }: Files): string[] {
  const holdsOne = type.stages.some(({ id, holds }) => id === step.stage && holds === 'one');
  if (!holdsOne || files.length === 0) return [];
  const names = new Set([...files, ...supporting].map(addressOf));
  return (step.files ?? []).map(addressOf).filter((one) => !names.has(one));
}

/** `folder` is the one that all of them have to be in, which is that of the project when it is empty. */
export function whyNot({ place, by, state }: Needed, folder: string, { outside }: Pick<Change, 'outside'>): string {
  const again = `then attach ${by} again`;
  if (state === 'missing') return `${by} needs ${place}, which is missing. Add it, ${again}`;
  if (typeof state === 'object')
    return 'called' in state
      ? `${by} needs ${place}, but that file is called ${state.called}. Use the same name in both, including capitals, ${again}`
      : `${by} needs ${place}: ${state.wrong}. Fix the path in ${by}, then attach it again`;
  const own = inFull({ outside }, aroundFile(by, folder)) || 'the project';
  return `${by} needs ${inFull({ outside }, place)}, which is outside ${own}. Move it into ${own}, ${again}`;
}

/** One that is attached already stays what it is, also a main file, unless a new one takes its place. `opened` are those that came with all of their folder. */
export function withNeeded(
  { types }: Before,
  own: StepHere,
  { opened, ...takes }: Parameters<typeof filesAt>[1] & { readonly opened: ReadonlySet<string> },
  all: Change,
): WithNeeded {
  const { folder = '' } = own.saved;
  const placed = (some: Parameters<typeof attachedTo>[0]) =>
    placesOf(
      own,
      withoutLinks(attachedTo(some)).map(({ path }) => path),
    );
  const named = filesAt(own, takes, all);
  const replaced = new Set(placesOf(own, replacedBy(own, named)));
  const had = new Set(placed(own.step).filter((one) => !replaced.has(one)));
  const needed = neededBy(types, all, { places: placed(named), folder }).filter(({ place }) => !had.has(place));
  const brought = needed.filter(({ state }) => state === 'there').map(({ place }) => place);
  const files =
    brought.length > 0 ? filesAt(own, { ...takes, supporting: [...(takes.supporting ?? []), ...brought] }, all) : named;
  const places = placed(files);
  const alone = { places: places.filter((one) => !opened.has(one)), folder, along: new Set([...places, ...had]) };
  const lacking = [
    ...needed.filter(({ state }) => state !== 'there').map((one) => whyNot(one, folder, all)),
    ...loadsMore({ types }, alone, all),
  ];
  return { files, removed: replacedBy(own, files), brought, lacking };
}
