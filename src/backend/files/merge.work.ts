/** What somebody can do to a sample, for the rows of the merge test. */
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import type { Change } from './change.ts';
import * as formats from './formats.ts';
import { History } from './history.ts';
import { newId } from './ids.ts';
import { partIdFor, putPart } from './parts.ts';
import * as places from './places.ts';
import * as samples from './sample.ts';
import { change } from './save.ts';

type Sample = samples.Sample;
export type Work = (sample: Sample) => void;

export const who = { user: samples.ANN };

export const saving =
  (work: (all: Change, sample: Sample) => void): Work =>
  (sample) => {
    change(sample.root, (all) => {
      work(all, sample);
    });
  };
export const both =
  (...all: readonly Work[]): Work =>
  (sample) => {
    for (const work of all) work(sample);
  };

/** What a hand-in of a step follows. The sample has one for its first part. */
const following = (step: string, { handIn: id }: Sample) => (step === 'base.bake' ? { follows: [id] } : {});
export const handIn = (step: string, name: string, text: string) =>
  both(
    (sample) => {
      samples.put(sample.root, `art/${sample.name}/${name}.txt`, text);
    },
    saving((all, sample) => {
      const files = [{ path: `${name}.txt`, sha256: createHash('sha256').update(text).digest('hex') }];
      const event = { what: 'handed in', who, step, ...following(step, sample), files } as const;
      all.happened('assets', sample.lantern.place, event);
    }),
  );
export const again = handIn('base.bake', 'base', 'base, once more\n');
export const renamed = saving((all, { lantern, handIn: id }) => {
  const files = [{ path: 'bottom.txt', sha256: samples.HASH }];
  all.happened('assets', lantern.place, { what: 'handed in', who, step: 'base.bake', follows: [id], files });
});
export const openTaste = saving((all, { lantern, handIn: id, taste }) => {
  const about = { step: 'base.bake', hand_in: id, follows: [taste] };
  const found = { validation: 'taste', outcome: 'open', finding: 'Too salty? Somebody has to decide.' } as const;
  all.happened('assets', lantern.place, { what: 'validated', ...about, ...found });
});
export const review = (verdict: 'approved' | 'needs changes') =>
  saving((all, { lantern, handIn: id, taste }) => {
    const about = { step: 'base.bake', hand_in: id, results: [taste] };
    all.happened('assets', lantern.place, {
      what: 'reviewed',
      who,
      ...about,
      user_type: 'person',
      verdict,
      finding: 'Seen.',
    });
  });
/** Approves what the step has now. */
export const approveNow = saving((all, sample) => {
  const [id = ''] = new History(samples.read(sample).asset?.events).last('handed in', 'base.bake');
  const about = { step: 'base.bake', hand_in: id, results: [] };
  const said = { user_type: 'person', verdict: 'approved', finding: 'Seen.' } as const;
  all.happened('assets', sample.lantern.place, { what: 'reviewed', who, ...about, ...said });
});
/** Records the first result again, and approves with only that. */
export const passAgain = saving((all, { lantern, handIn: id, taste }) => {
  const about = { step: 'base.bake', hand_in: id } as const;
  const found = { validation: 'taste', outcome: 'pass', finding: 'Better than before.' } as const;
  const result = all.happened('assets', lantern.place, { what: 'validated', ...about, follows: [taste], ...found });
  const said = { user_type: 'person', verdict: 'approved', finding: 'Seen.' } as const;
  all.happened('assets', lantern.place, { what: 'reviewed', who, ...about, ...said, results: [result] });
});
/** Hands in one file in place of what the step has now. */
export const instead = (name: string, digit: string) =>
  saving((all, sample) => {
    const follows = new History(samples.read(sample).asset?.events).last('handed in', 'base.bake');
    const files = [{ path: `${name}.txt`, sha256: samples.HASH.replaceAll('1', digit) }];
    all.happened('assets', sample.lantern.place, { what: 'handed in', who, step: 'base.bake', follows, files });
  });
export const better = both(instead('better', '2'), approveNow);
/** Shows a picture that has the same name as that of somebody else. */
export const showPicture = (words: string) =>
  saving((all, { root, name, eggs }) => {
    const id = newId();
    const source = `elsewhere/${name}-${id}/shot.png`;
    samples.put(root, source, words);
    const path = all.copy(join(root, source), places.filesOf(eggs.place, id)).slice(eggs.place.length + 1);
    all.happened('tasks', eggs.place, { what: 'commented', who, text: words, files: [{ path }] }, id);
  });
export const deleteEggs = saving((all, { eggs }) => {
  all.happened('tasks', eggs.place, { what: 'deleted' });
});
export const deleteTop = saving((all, { lantern }) => {
  all.edit(formats.part, places.partAt(lantern.place, 'top'), (now) => ({ ...now, deleted: true }));
});
export const callTop = (name: string) =>
  saving((all, { lantern }) => {
    all.edit(formats.part, places.partAt(lantern.place, 'top'), (now) => ({ ...now, name }));
  });
export const comment = saving((all, { lantern }) => {
  all.happened('assets', lantern.place, { what: 'commented', who, text: 'Nice.' });
});
export const move = (task: 'eggs' | 'milk', to: string) =>
  saving((all, sample) => {
    all.happened('tasks', sample[task].place, { what: 'moved', to });
  });
export const assign = saving((all, { eggs }) => {
  all.happened('tasks', eggs.place, { what: 'set', property: 'assignee', value: samples.ANN });
});
export const say = (words: Partial<formats.Task>) =>
  saving((all, { eggs }) => {
    all.edit(formats.task, places.textOf('tasks', eggs.place), (now) => ({ ...now, ...words }));
  });
export const give = (values: formats.Task['properties']) =>
  saving((all, { eggs }) => {
    all.edit(formats.task, places.textOf('tasks', eggs.place), (now) => ({
      ...now,
      properties: { ...now.properties, ...values },
    }));
  });
export const tag = (id: string) =>
  saving((all, { lantern }) => {
    all.edit(formats.asset, places.textOf('assets', lantern.place), (now) => ({ ...now, tags: [...now.tags, id] }));
  });
export const newTag = (id: string) =>
  saving((all, { name }) => {
    const row = { id, name: id, about: 'For it.' };
    all.edit(formats.tagGroup, places.tagGroupAt(name), (now) => ({ ...now, tags: [...now.tags, row] }));
  });
export const newTask = saving((all, { name }) => {
  all.record('tasks', samples.taskNamed(`Fix the door ${name}`), { what: 'created', to: 'to-do' });
});
export const newPart = (id: string) =>
  saving((all, { lantern }) => {
    samples.addPart(all, lantern.place, id);
  });
export const partCalled = (name: string) =>
  saving((all, { lantern }) => {
    const part = { name, parent: null, steps: [{ stage: 'bake' }], deleted: false };
    putPart(all, lantern.place, partIdFor(all.root, lantern.place, name), part);
  });
export const newUser = saving((all, { name }) => {
  samples.addUser(all, `Bo ${name}`);
});
export const newGroup = saving((all, { name }) => {
  samples.addTags(all, `${name}-size`);
});
export const renameTo =
  (to: string): Work =>
  ({ root, name }) => {
    samples.rename(root, `art/${name}`, `art/${name}-${to}`);
  };
export const newFile: Work = ({ root, name }) => {
  samples.put(root, `art/${name}/new.txt`, 'new\n');
};
