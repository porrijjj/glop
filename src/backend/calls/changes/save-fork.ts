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
  /** The steps that it has from its origin. */
  readonly steps: readonly { readonly stage: string }[];
  readonly inherited: Inherited;
  readonly files: ReturnType<typeof filesOf>;
}

/** The plan and everything it says about itself stay, but what was written for the steps that start again. Gives its ID, and what was wrong in what it has from there. */
export function saveFork(
  now: Before,
  { saved, here }: AssetHere,
  { name, folder, stage, steps, inherited, files }: Forked,
  takes: TakesOf<'fork'>,
  all: Change,
): { id: string; leftOut: LeftOut[] } {
  const fixed = new Set(steps.map((step) => step.stage));
  const planOf = (plan: Plan): Plan =>
    plan.map(({ data, ...step }) => Object.assign(step, data !== undefined && fixed.has(step.stage) && { data }));
  const { events, handIns, madeFrom, sets } = inherited;
  const text = {
    ...saved.text,
    name,
    properties: { ...saved.text.properties, epic: null },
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
  for (const [property, value] of Object.entries(sets))
    all.happened(place, { what: 'set', property, value, ...signedIfKnown(now, takes) });
  checkAsset(
    now,
    here,
    { type: saved.type, subtype: saved.subtype, id, place, text, parts, events, folder },
    undefined,
    files,
  );
  all.own(folder, id);
  for (const [part, said] of parts) all.add(formats.part, partAt(place, part), said);
  for (const { id: event, at: _, order: _order, ...said } of events) all.happened(place, said, event);
  for (const file of files) all.bring(saved.folder ?? '', folder, file);
  return { id, leftOut: leftOutOfFork(saved, inherited) };
}
