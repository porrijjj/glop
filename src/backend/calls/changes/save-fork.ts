import type { Before, TakesOf } from '#backend/calls/does.ts';
import type { Change } from '#backend/files/change.ts';
import * as formats from '#backend/files/formats.ts';
import type { Inherited } from '#backend/files/fork.ts';
import { leftOutOfFork } from '#backend/files/left-out.ts';
import { partAt } from '#backend/files/places.ts';
import type { AssetHere } from './asset-here.ts';
import { checkAsset } from './checked.ts';
import type { filesOf } from './fixed.ts';
import { signedIfKnown } from './signed.ts';

type LeftOut = ReturnType<typeof leftOutOfFork>[number];
type Plan = formats.Asset['steps'];

interface Forked {
  readonly name: string;
  readonly folder: string;
  readonly stage: string;
  /** The stages of what it has from its origin. */
  readonly fixed: ReadonlySet<string>;
  readonly inherited: Inherited;
  readonly files: ReturnType<typeof filesOf>;
}

/** The plan and everything it says about itself stay, but what was written for the steps that start again. Gives its ID, and what was wrong in what it has from there. */
export function saveFork(
  now: Before,
  { saved, here }: AssetHere,
  { name, folder, stage, fixed, inherited, files }: Forked,
  takes: TakesOf<'fork'>,
  all: Change,
): { id: string; leftOut: LeftOut[] } {
  const planOf = (plan: Plan): Plan =>
    plan.map(({ data, ...step }) => Object.assign(step, data !== undefined && fixed.has(step.stage) && { data }));
  const { events, handIns, madeFrom } = inherited;
  const text = {
    ...saved.text,
    name,
    epics: [],
    steps: planOf(saved.text.steps),
    fork: {
      origin: { id: saved.id, name: saved.text.name },
      stage,
      inherited: handIns,
      ...(madeFrom.length > 0 && { made_from: madeFrom }),
    },
  };
  const parts = new Map(Array.from(saved.parts, ([id, part]) => [id, { ...part, steps: planOf(part.steps) }]));
  const { id, place } = all.record('assets', text, { what: 'created', ...signedIfKnown(now, takes) }, takes.id);
  checkAsset(now, here, { kind: 'assets', id, place, text, parts, events, folder }, undefined, files);
  all.own(folder, id);
  for (const [part, said] of parts) all.add(formats.part, partAt(place, part), said);
  for (const { id: event, at: _, order: _order, ...said } of events) all.happened('assets', place, said, event);
  for (const file of files) all.bring(saved.folder ?? '', folder, file);
  return { id, leftOut: leftOutOfFork(saved, inherited) };
}
