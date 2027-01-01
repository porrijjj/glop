import { join } from 'node:path';
import { currentStaged } from '#backend/files/current.ts';
import type { StagedEvent } from '#backend/files/events.ts';
import { contentOf, isThere } from '#backend/files/sample-files.ts';
import { fill, lookAt, savedAt } from '#backend/files/sample.ts';
import { goesThroughStages } from '#backend/files/read.ts';
import { Content } from './content.ts';
import { standingOf } from './made/standing.ts';
import type { Random } from './random.ts';
import { SETUP } from './sample-extension.ts';

const lookIn = (root: string) => ({
  look: (place: string) => {
    const content = new Content();
    if (isThere(join(root, place))) content.add(contentOf(join(root, place)));
    return isThere(join(root, place)) ? content.end() : undefined;
  },
});

interface Placed {
  readonly id: string;
  readonly place: string;
}

/** What a step has now, and the tags of its record, if anybody can say it. */
function stepIn(root: string, id: string, key: string) {
  const { files, found } = lookAt(root);
  const saved = savedAt(files, found, id);
  if (!saved || !goesThroughStages(saved)) throw new Error(`${id} can't be read`);
  const others = {
    ...lookIn(root),
    shut: new Map<string, string>(),
    record: (other: string) => {
      const value = savedAt(files, found, other);
      return value && { value, problems: [] };
    },
  };
  const here = { ...SETUP.extensionOf(saved), setup: SETUP };
  const { now } = standingOf(saved, here, { ...lookIn(root), others });
  return { about: now?.steps.get(key)?.given, tags: currentStaged(saved).work.properties?.['assets/tags'] ?? null };
}

/** Sets a step to Done with what it has now, or to anything else, whatever a rule says about that. */
export function setTo(root: string, { id, place }: Placed, step: string, to: 'done' | 'in progress'): void {
  const { about, tags } = stepIn(root, id, step);
  if (!about) return;
  const said = { what: 'moved', who: { name: 'Bo' }, step, to } as const;
  const done = {
    note: 'Seen.',
    given: { ...about, values: { 'assets/tags': tags } },
    required: { review: true, validations: [], properties: { 'assets/tags': null }, later: [] },
    user_type: 'person',
    results: [],
  } as const;
  fill(root, (all) => all.happened(place, { ...said, ...(to === 'done' && done) }));
}

/** Says something about what a step has now, and sets a status. No rule keeps anybody from it here, as with files from Git. */
export function goOn(root: string, { id, place }: Placed, step: string, random: Random): void {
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
    const given = to === 'done' ? { ...about, values: { 'assets/tags': tags } } : about;
    const checked = to === 'done' && {
      required: { review: true, validations: [], properties: { 'assets/tags': null }, later: [] },
    };
    happened({ what: 'moved', who, step, to, note: 'Seen.', given, ...checked, user_type: 'person', results: [] });
  };
  for (const act of random.one([[], [ask], [ask, validate], [ask, validate, review], [ask, review, validate]])) act();
}
