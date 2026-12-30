/** Finds the step of a record that somebody goes on with, by the stage and the part they name. */
import type { Now } from '#backend/cache/now.ts';
import { Refused } from '#backend/cache/refused.ts';
import { keyBelow, nameBelow } from '#backend/rules/fork.ts';
import { toUse } from '#backend/rules/lists.ts';
import { keyOf } from '#backend/rules/plan.ts';
import type { Step } from '#backend/rules/shapes.ts';
import { attachedTo } from '#backend/rules/files.ts';
import { type StagedHere, stagedHere, planned, titleOf } from './staged-here.ts';
import { choose } from './choose.ts';
import type { GoingOn } from './part-text.ts';

interface Called {
  readonly name: string;
  readonly stage?: string | undefined;
  readonly part?: string | undefined;
}

export interface StepHere extends StagedHere {
  readonly key: string;
  /** With its files as somebody last saved them. Where it stands has what is in them now. */
  readonly step: Step;
  readonly title: string;
}

/** The ID of a stage of what is called `name`. The whole project can have another one for it, which is what the page knows. */
export function stageIn(
  now: Now,
  { here: { extension }, type, name }: Pick<GoingOn, 'here' | 'type'> & { readonly name: string },
  called: string,
): string {
  const all = type?.stages ?? [];
  const { ids } = now.setup.collections;
  const found = all.find((one) => ids.choice(extension.id, 'stage', one.id) === called);
  return (found ?? choose(all, called, `a stage of ${name}`)).id;
}

export const stageCalled = (
  now: Now,
  { here, saved, type }: Pick<GoingOn, 'here' | 'saved' | 'type'>,
  called: string,
): string => stageIn(now, { here, type, name: saved.text.name }, called);

/** The one that is named. An optional stage begins with its first files. */
function stepNamed(now: Now, own: StagedHere, stage: string, part: string | undefined): Step {
  const { saved } = own;
  const id = stageCalled(now, own, stage);
  const known = planned(own);
  const step = known.get(keyOf(part === undefined ? { stage: id } : { stage: id, part }));
  if (step) return step;
  if (part === undefined) return { stage: id };
  const names = Array.from(known.values())
    .filter((one) => one.part === part)
    .map((one) => titleOf(own, one));
  throw new Refused(
    `${saved.text.name} has no step planned for ${titleOf(own, { stage: id, part })}${toUse(names, '; ')}`,
  );
}

/** What somebody wants to do with a step, and what to say when it can't be done with any. */
const CANT = {
  attach: (about: string) => `Cannot attach files to ${about} right now`,
  detach: (about: string) => `${about} has no files to detach right now`,
  validate: (about: string) => `${about} has no files to validate right now`,
  move: (about: string) => `No stage of ${about} can be moved right now`,
  assign: (about: string) => `Cannot assign anyone to ${about} right now`,
  plan: (about: string) => `Cannot plan steps for ${about} right now`,
};
type Doing = keyof typeof CANT;

/** What a step waits for, in a sentence. */
export function waitingFor(own: StagedHere, step: Step, others: readonly string[]): string {
  const steps = planned(own);
  const { forked_from: on } = own.work;
  const names = others.flatMap((one) => {
    if (on && one === keyBelow(on)) return nameBelow(on);
    const other = steps.get(one);
    return other ? titleOf(own, other) : [];
  });
  return `${titleOf(own, step)} is waiting for ${names.join('; ')}`;
}

/** What the first step that can't begin yet waits for, on the whole record or on a part. */
function waitsFor(own: StagedHere, part: string | undefined): string[] {
  const waiting = [...planned(own)].find(
    ([key, step]) => step.part === part && own.stands?.get(key)?.workflowProgress === 'waiting',
  );
  if (!waiting) return [];
  const [key, step] = waiting;
  return [waitingFor(own, step, own.stands?.get(key)?.waiting ?? [])];
}

/** That nothing can be done on the whole record or on the part somebody named, and on which parts it can. */
function nothing(own: StagedHere, part: string | undefined, others: readonly string[], doing: Doing): Refused {
  const { saved, work } = own;
  const { name } = saved.text;
  const waiting = waitsFor(own, part);
  const isWhole = part === undefined && others.length > 0;
  const of = work.parts?.find(({ id }) => id === part);
  const about = `${of ? `${of.name} of ` : ''}${name}${isWhole ? ' as a whole' : ''}`;
  const says = [CANT[doing](about), ...waiting].join('\n');
  return new Refused(isWhole ? `${says}\nSpecify a part instead: ${others.join('; ')}` : says);
}

/** The only one that something can be done on now. Without a part it is always the whole record, never a part. */
function stepOpen(own: StagedHere, part: string | undefined, doing: Doing): Step {
  const isFor = (step: Step) => !['detach', 'validate'].includes(doing) || attachedTo(step).length > 0;
  const steps = [...planned(own)].filter(([, step]) => isFor(step));
  const isAt = (key: string, ...those: readonly string[]) =>
    those.includes(own.stands?.get(key)?.workflowProgress ?? '');
  const open = steps.filter(([key]) => !isAt(key, 'done', 'waiting'));
  const ofPart = (all: typeof steps) => all.filter(([, step]) => step.part === part);
  // Whoever names a part that is done means to change it
  const isMeant = ofPart(open).length === 0 && part !== undefined && ofPart(steps).some(([key]) => isAt(key, 'done'));
  const found = ofPart(isMeant ? steps : open).map(([, step]) => step);
  const [first] = found;
  const titles = (all: readonly Step[]) => all.map((step) => titleOf(own, step));
  const others = open.map(([, step]) => step).filter((step) => step.part !== undefined);
  if (!first) throw nothing(own, part, titles(others), doing);
  if (found.length === 1) return first;
  throw new Refused(
    `Matches ${found.length} steps of ${own.saved.text.name}. Specify a stage: ${titles(found).join('; ')}`,
  );
}

export function stepCalled(now: Now, { name, stage, part: called }: Called, doing: Doing): StepHere {
  const own = stagedHere(now, name);
  const part =
    called === undefined ? undefined : choose(own.work.parts ?? [], called, `a part of ${own.saved.text.name}`).id;
  const step = stage === undefined ? stepOpen(own, part, doing) : stepNamed(now, own, stage, part);
  const title = titleOf(own, step);
  return { ...own, step, key: keyOf(step), title };
}
