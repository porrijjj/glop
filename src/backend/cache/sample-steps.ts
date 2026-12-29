import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { currentStaged } from '#backend/files/current.ts';
import type { StagedEvent } from '#backend/files/events.ts';
import { fill, lookAt, savedAt } from '#backend/files/sample.ts';
import { goesThroughStages } from '#backend/files/read.ts';
import { contentOf } from './content.ts';
import { standingOf } from './made/standing.ts';
import type { Random } from './random.ts';
import { SETUP } from './sample-extension.ts';

const lookIn = (root: string) => ({
  look: (place: string) => (existsSync(join(root, place)) ? contentOf(join(root, place)) : undefined),
});

/** What a step has now, and the tags of its record, if anybody can say it. */
function stepIn(root: string, id: string, key: string) {
  const { files, found } = lookAt(root);
  const saved = savedAt(files, found, id);
  if (!saved || !goesThroughStages(saved)) throw new Error(`${id} can't be read`);
  const { now } = standingOf(saved, { ...SETUP.extensionOf(saved.stagedType), setup: SETUP }, lookIn(root));
  return { about: now?.steps.get(key)?.given, tags: currentStaged(saved).work.properties?.['tags'] ?? null };
}

/** Says something about what a step has now, and sets a status. No rule keeps anybody from it here, as with files from Git. */
export function goOn(
  root: string,
  { id, place }: { readonly id: string; readonly place: string },
  step: string,
  random: Random,
): void {
  const happened = (event: StagedEvent) => fill(root, (all) => all.happened(place, event));
  const { about, tags } = stepIn(root, id, step);
  if (!about) return;
  const who = random.one([{ name: 'Cy' }, { name: 'Bo' }]);
  const ask = () => happened({ what: 'moved', who, step, to: 'in review', given: about });
  const validate = () => {
    const outcome = random.one(['pass', 'fail', 'open'] as const);
    happened({ what: 'validated', who, step, about, validation: 'taste', outcome, finding: 'Tried.' });
  };
  const review = () => {
    const to = random.one(['done', 'done', 'needs changes'] as const);
    const given = to === 'done' ? { ...about, values: { tags } } : about;
    const checked = to === 'done' && {
      required: { review: true, validations: [], properties: { tags: null }, later: [] },
    };
    happened({ what: 'moved', who, step, to, note: 'Seen.', given, ...checked, user_type: 'person', results: [] });
  };
  for (const act of random.one([[], [ask], [ask, validate], [ask, validate, review], [ask, review, validate]])) act();
}
