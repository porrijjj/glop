import type { Before, TakesOf } from '#backend/calls/does.ts';
import type { Change } from '#backend/files/change.ts';
import * as formats from '#backend/files/formats.ts';
import type { Inherited } from '#backend/files/fork.ts';
import { leftOutOfFork } from '#backend/files/left-out.ts';
import { madeOf, partAt } from '#backend/files/places.ts';
import type { StagedHere } from './staged-here.ts';
import { checkStaged } from './checked.ts';
import type { filesOf, fixedBefore } from './fixed.ts';
import { signedIfKnown } from './signed.ts';

type LeftOut = ReturnType<typeof leftOutOfFork>[number];
type Plan = formats.StagedWork['steps'];

interface Forked {
  readonly name: string;
  /** None for one whose files are beside what it says. */
  readonly folder: string | undefined;
  readonly stage: string;
  /** The steps that it has from its origin. */
  readonly steps: ReturnType<typeof fixedBefore>;
  readonly inherited: Inherited;
  readonly files: ReturnType<typeof filesOf>;
}

/** The plan and everything it says about itself stay, but what was written for the steps that start again. Gives its ID, and what was wrong in what it has from there. */
export function saveFork(
  now: Before,
  { saved, here }: StagedHere,
  { name, folder, stage, steps, inherited, files }: Forked,
  takes: TakesOf<'fork'>,
  all: Change,
): { id: string; leftOut: LeftOut[] } {
  const fixed = new Set(Array.from(steps.values(), ({ step }) => step.stage));
  const planOf = (plan: Plan): Plan =>
    plan.map(({ data, ...step }) => Object.assign(step, data !== undefined && fixed.has(step.stage) && { data }));
  const { events, fixed: prints, madeFrom, sets } = inherited;
  const text = {
    ...saved.text,
    name,
    properties: { ...saved.text.properties, epic: null },
    steps: planOf(saved.text.steps),
    fork: {
      origin: { id: saved.id, name: saved.text.name },
      stage,
      fixed: prints,
      ...(madeFrom.length > 0 && { made_from: madeFrom }),
    },
  };
  const parts = new Map(Array.from(saved.parts, ([id, part]) => [id, { ...part, steps: planOf(part.steps) }]));
  const { id, place } = all.record(text, { what: 'created', ...signedIfKnown(now, takes) }, takes.id);
  for (const [property, value] of Object.entries(sets))
    all.happened(place, { what: 'set', property, value, ...signedIfKnown(now, takes) });
  const home = folder ?? madeOf(place);
  checkStaged(now, here, { ...saved, id, place, text, parts, events, folder: home, leftOut: [] }, undefined, files);
  if (folder === undefined) all.keep(home, id);
  else all.own(folder, id);
  for (const [part, said] of parts) all.add(formats.part, partAt(place, part), said);
  for (const { id: event, at: _, order: _order, ...said } of events) all.happened(place, said, event);
  for (const file of files) all.bring(saved.folder ?? '', home, file);
  return { id, leftOut: leftOutOfFork(saved, inherited) };
}
