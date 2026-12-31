/** Adds, changes and removes the parts of a record. */
import { Refused } from '#backend/cache/refused.ts';
import type { Changes } from '#backend/calls/does.ts';
import { partIdFor } from '#backend/files/parts.ts';
import type { calls } from '#calls/list.ts';
import { stagedGoingOn } from './staged-here.ts';
import { partCalled, refuseTwice, stepsWith } from './part-text.ts';
import { savePart } from './save-plan.ts';
import { shownStaged } from './shown-step.ts';
import { takenOut } from './taken-out.ts';

export const addPart: Changes<typeof calls.addPart> = (now, { name, part: called, stages, inside }, all) => {
  const own = stagedGoingOn(now, name);
  refuseTwice(own, called);
  const parent = inside === undefined ? null : partCalled(own, inside).id;
  const id = partIdFor(all, own.saved.place, called);
  const text = { name: called, parent, steps: stepsWith(now, own, stages), deleted: false };
  const isNew = savePart(now, own, id, text, all);
  return (after) => ({ ...shownStaged(own.saved.id)(after), part: id, isNew });
};

export const setPart: Changes<typeof calls.setPart> = (now, takes, all) => {
  const { name, part: called, rename, inside, stages } = takes;
  if (rename === undefined && inside === undefined && stages === undefined)
    throw new Refused('Specify at least one field to update');
  const own = stagedGoingOn(now, name);
  const { id, text } = partCalled(own, called);
  if (rename !== undefined) refuseTwice(own, rename, id);
  const steps = stages ? stepsWith(now, own, stages, text.steps) : text.steps;
  const stays = new Set(steps.map(({ stage }) => `${id}.${stage}`));
  const kept = takenOut(now, own, (step) => step.startsWith(`${id}.`) && !stays.has(step));
  const above = typeof inside === 'string' ? partCalled(own, inside).id : inside;
  const isNew = savePart(
    now,
    own,
    id,
    { ...text, name: rename ?? text.name, parent: above === undefined ? text.parent : above, steps },
    all,
  );
  return (after) => ({ ...shownStaged(own.saved.id)(after), part: id, isNew, kept });
};

export const removePart: Changes<typeof calls.removePart> = (now, { name, part: called }, all) => {
  const own = stagedGoingOn(now, name);
  const { id, text } = partCalled(own, called);
  const within = [...own.saved.parts.values()].find(({ parent }) => parent === id);
  if (within) throw new Refused(`${within.name} is nested inside ${text.name}. Move or remove it first`);
  const kept = takenOut(now, own, (step) => step.startsWith(`${id}.`));
  const isNew = savePart(now, own, id, { ...text, deleted: true }, all);
  return (after) => ({ ...shownStaged(own.saved.id)(after), part: id, isNew, kept });
};
