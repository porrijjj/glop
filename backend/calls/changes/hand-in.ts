import type { Changes } from '#backend/calls/does.ts';
import * as formats from '#backend/files/formats.ts';
import { isSameMade, madeOf } from '#backend/files/hand-in.ts';
import { textOf } from '#backend/files/places.ts';
import { addressOf, handedIn, withoutLinks } from '#backend/rules/files.ts';
import type { calls } from '#calls/list.ts';
import { shownStep } from './shown-step.ts';
import { signedBy } from './signed.ts';
import { type StepHere, stepCalled } from './step-called.ts';
import { addEvent, sentBefore } from './step-event.ts';

/** What an asset says about itself, with a line for a stage that begins only now. */
const planning = ({ step: { stage, part } }: StepHere, text: formats.Asset): formats.Asset =>
  part !== undefined || text.steps.some((one) => one.stage === stage)
    ? text
    : { ...text, steps: [...text.steps, { stage }] };

export const handIn: Changes<typeof calls.handIn> = (now, takes, all) => {
  const who = signedBy(now, takes);
  const before = sentBefore(now, takes, 'handed in');
  if (before) return (after) => ({ ...before(after), left: [] });

  const own = stepCalled(now, takes, false);
  const { saved, step, key, history } = own;
  const { folder = '' } = saved;
  const made = madeOf(saved, step, takes, all.root);
  const follows = history.last('handed in', key);
  // Two from different branches are brought together also by one that says the same as either
  if (follows.length <= 1 && isSameMade(made, step))
    return (after) => ({ ...shownStep(saved.id, key, false)(after), left: [] });

  const files = handedIn({ ...step, attachments: [], ...made });
  const event = { what: 'handed in', who, step: key, ...(follows.length > 0 && { follows }), ...made } as const;
  const text = planning(own, saved.text);
  if (text !== saved.text) all.edit(formats.asset, textOf('assets', saved.place), (one) => planning(own, one));
  addEvent(now, own, { event, id: takes.id, fresh: withoutLinks(files), text }, all);
  const names = new Set(files.map(addressOf));
  const left = withoutLinks(handedIn(step)).filter(({ path }) => !names.has(path));
  return (after) => ({
    ...shownStep(saved.id, key, true)(after),
    left: left.map(({ path }) => (folder === '' ? path : `${folder}/${path}`)),
  });
};
