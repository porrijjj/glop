/** What the activity of an asset says happened. */
import { expect, test } from 'vitest';
import { withNames } from '#backend/cache/said-names.ts';
import { EXTENSION, SETUP } from '#backend/cache/sample-extension.ts';
import { currentStaged } from '#backend/files/current.ts';
import type { StagedEvent } from '#backend/files/events.ts';
import type { SavedStaged } from '#backend/files/read.ts';
import { fingerprintOf } from '#backend/rules/fingerprint.ts';
import { stagedEvents } from './staged.ts';

const part = (name: string) => ({ name, parent: null, steps: [{ stage: 'bake' }], deleted: false });
const text = {
  type: 'asset',
  subtype: 'cakes/cake',
  name: 'Layer cake',
  about: null,
  mentions: [],
  files: [],
  properties: {},
};

/** What it says after these events. */
function saidAfter(...events: readonly StagedEvent[]) {
  const saved: SavedStaged = {
    type: text.type,
    subtype: text.subtype,
    stagedType: text.subtype,
    id: 'layer-cake',
    place: 'layer-cake',
    text: { ...text, steps: [{ stage: 'bake' }], data: null, fork: null },
    parts: new Map([
      ['base', part('Base')],
      ['top', part('Top')],
    ]),
    folder: undefined,
    events: events.map((event, n) => Object.assign({ id: String(n), at: new Date(n), order: new Date(n) }, event)),
  };
  const here = SETUP.withTypes.get(EXTENSION.id);
  const all = here && stagedEvents(saved, currentStaged(saved), here, SETUP);
  return all?.map(({ name, row }) => ({ name: withNames(name, SETUP), row }));
}
const inReview = (step: string, letter: string, ...sources: readonly string[]): StagedEvent => {
  const files = [
    {
      path: `${step}-${letter}.txt`,
      sha256: letter.repeat(64),
      ...(sources.length > 0 && { sources: sources.map((path) => ({ path })) }),
    },
  ];
  return {
    what: 'moved',
    who: { name: 'Ann' },
    step,
    to: 'in review',
    given: { files: fingerprintOf({ files }) },
    files,
  };
};

test('a mistake in one step never hides what happened to the others', () => {
  const notThereYet = 'top.bake-b.txt';
  expect(
    saidAfter(
      { what: 'created' },
      inReview('base.bake', 'a', notThereYet),
      inReview('top.bake', 'a'),
      { what: 'attached', who: { name: 'Ann' }, step: 'bake', files: [{ path: 'whole.txt' }] },
      inReview('top.bake', 'b'),
    ),
  ).toMatchObject([
    { name: 'Asset added' },
    { name: 'Base, bake: in review', row: { workflowProgress: 'in review' } },
    { name: 'Top, bake: in review', row: { workflowProgress: 'in review' } },
    { name: 'bake: files attached', row: { workflowProgress: 'waiting' } },
    { name: 'Top, bake: in review', row: { workflowProgress: 'in review' } },
  ]);
});
