/** What two people do at the same time, and what has to be there afterwards. */
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, renameSync } from 'node:fs';
import { basename, join } from 'node:path';
import type { Change } from './change.ts';
import * as formats from './formats.ts';
import { History } from './history.ts';
import { assetNow, commentsOf, taskNow } from './now.ts';
import * as places from './places.ts';
import * as samples from './sample.ts';
import { change } from './save.ts';

type Sample = samples.Sample;
type Work = (sample: Sample) => void;

const who = { user: samples.ANN };

// ---------- what somebody can do ----------

const saving =
  (work: (all: Change, sample: Sample) => void): Work =>
  (sample) => {
    change(sample.root, (all) => {
      work(all, sample);
    });
  };
const both =
  (...all: readonly Work[]): Work =>
  (sample) => {
    for (const work of all) work(sample);
  };

/** What a hand-in of a step follows. The sample has one for its first part. */
const following = (step: string, { handIn: id }: Sample) => (step === 'base.bake' ? { follows: [id] } : {});
const handIn = (step: string, name: string, text: string) =>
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
const again = handIn('base.bake', 'base', 'base, once more\n');
const renamed = saving((all, { lantern, handIn: id }) => {
  const files = [{ path: 'bottom.txt', sha256: samples.HASH }];
  all.happened('assets', lantern.place, { what: 'handed in', who, step: 'base.bake', follows: [id], files });
});
const openTaste = saving((all, { lantern, handIn: id, taste }) => {
  const about = { step: 'base.bake', hand_in: id, follows: [taste] };
  const found = { validation: 'taste', outcome: 'open', finding: 'Too salty? Somebody has to decide.' } as const;
  all.happened('assets', lantern.place, { what: 'validated', ...about, ...found });
});
const review = (verdict: 'approved' | 'needs changes') =>
  saving((all, { lantern, handIn: id, taste }) => {
    const about = { step: 'base.bake', hand_in: id, results: [taste] };
    all.happened('assets', lantern.place, {
      what: 'reviewed',
      who,
      ...about,
      type: 'person',
      verdict,
      finding: 'Seen.',
    });
  });
/** Records the first result again, and approves with only that. */
const passAgain = saving((all, { lantern, handIn: id, taste }) => {
  const about = { step: 'base.bake', hand_in: id } as const;
  const found = { validation: 'taste', outcome: 'pass', finding: 'Better than before.' } as const;
  const result = all.happened('assets', lantern.place, { what: 'validated', ...about, follows: [taste], ...found });
  const said = { type: 'person', verdict: 'approved', finding: 'Seen.' } as const;
  all.happened('assets', lantern.place, { what: 'reviewed', who, ...about, ...said, results: [result] });
});
const comment = saving((all, { lantern }) => {
  all.happened('assets', lantern.place, { what: 'commented', who, text: 'Nice.' });
});
const move = (task: 'eggs' | 'milk', to: string) =>
  saving((all, sample) => {
    all.happened('tasks', sample[task].place, { what: 'moved', to });
  });
const assign = saving((all, { eggs }) => {
  all.happened('tasks', eggs.place, { what: 'assigned', to: who });
});
const say = (words: Partial<formats.Task>) =>
  saving((all, { eggs }) => {
    all.edit(formats.task, places.textOf('tasks', eggs.place), (now) => ({ ...now, ...words }));
  });
const tag = (id: string) =>
  saving((all, { lantern }) => {
    all.edit(formats.asset, places.textOf('assets', lantern.place), (now) => ({ ...now, tags: [...now.tags, id] }));
  });
const newTag = (id: string) =>
  saving((all, { name }) => {
    const row = { id, name: id, about: 'For it.' };
    all.edit(formats.tagGroup, places.tagGroupAt(name), (now) => ({ ...now, tags: [...now.tags, row] }));
  });
const newTask = saving((all, { name }) => {
  all.record('tasks', samples.taskNamed(`Fix the door ${name}`), { what: 'created', to: 'to-do' });
});
const newPart = (id: string) =>
  saving((all, { lantern }) => {
    samples.addPart(all, lantern.place, id);
  });
const newUser = saving((all, { name }) => {
  samples.addUser(all, `Bo ${name}`);
});
const newGroup = saving((all, { name }) => {
  samples.addTags(all, `${name}-size`);
});
const renameTo =
  (to: string): Work =>
  ({ root, name }) => {
    renameSync(join(root, 'art', name), join(root, `art/${name}-${to}`));
  };
const newFile: Work = ({ root, name }) => {
  samples.put(root, `art/${name}/new.txt`, 'new\n');
};
// ---------- what is there afterwards ----------

/** A sample in the project that Git put together, which is looked at once for all of them. */
type Merged = Sample & { readonly merged: samples.Project };
const read = (sample: Merged) => samples.read(sample, sample.merged);

function stepOf(sample: Merged, name = 'base.bake') {
  const { asset } = read(sample);
  return asset && assetNow(asset).steps.find((one) => `${one.part ?? ''}.${one.stage}` === name);
}
function taskOf(sample: Merged) {
  const { task: saved } = read(sample);
  return saved && taskNow(saved);
}
const verdict = (sample: Merged) => stepOf(sample)?.report?.review?.verdict;
const earlier = (sample: Merged) => new History(read(sample).asset?.events ?? []).earlierReviews().length;
const folder = (sample: Merged) => read(sample).asset?.folder?.replace(sample.name, '');
const named = (folders: string) => (sample: Merged) =>
  readdirSync(join(sample.root, folders), { recursive: true }).filter((one) =>
    basename(String(one)).includes(sample.name),
  ).length;

export interface Row {
  readonly name: string;
  readonly one: Work;
  /** What somebody else does, a moment later. */
  readonly other: Work;
  /** The kind of conflict Git finds, if any. */
  readonly conflict?: string;
  readonly after?: (sample: Merged) => unknown;
  readonly is?: unknown;
}

export const ROWS: readonly Row[] = [
  {
    name: 'two parts are handed in',
    one: handIn('top.bake', 'top', 'top, new\n'),
    other: again,
    after: (sample) => [stepOf(sample, 'top.bake')?.files?.length, stepOf(sample)?.files?.length],
    is: [1, 1],
  },
  {
    name: 'a review, and another part is handed in',
    one: review('approved'),
    other: handIn('top.bake', 'top', 'top, new\n'),
    after: verdict,
    is: 'approved',
  },
  {
    name: 'a review of files that are handed in again no longer counts',
    one: review('approved'),
    other: again,
    after: (sample) => [verdict(sample), earlier(sample)],
    is: [undefined, 1],
  },
  {
    name: 'nor does one that comes later',
    one: again,
    other: review('approved'),
    after: (sample) => [verdict(sample), earlier(sample)],
    is: [undefined, 1],
  },
  {
    name: 'but one of files that are only renamed does',
    one: renamed,
    other: review('approved'),
    after: (sample) => [verdict(sample), earlier(sample)],
    is: ['approved', 0],
  },
  {
    name: 'the last of two reviews counts, and both stay',
    one: review('approved'),
    other: review('needs changes'),
    after: (sample) => [verdict(sample), earlier(sample)],
    is: ['needs changes', 1],
  },
  {
    name: 'a review that comes after a result its reviewer never saw',
    one: openTaste,
    other: review('approved'),
    after: (sample) => [verdict(sample), earlier(sample)],
    is: [undefined, 1],
  },
  {
    name: 'a result that a reviewer on the other branch never saw still counts',
    one: openTaste,
    other: passAgain,
    after: (sample) => {
      const { results, review: last } = stepOf(sample)?.report ?? {};
      return [results?.map((one) => one.outcome), last?.validations];
    },
    is: [['open', 'pass'], []],
  },
  {
    name: 'nothing is approved while two hand-ins follow the same one',
    one: both(renamed, review('approved')),
    other: again,
    after: (sample) => [verdict(sample), new History(read(sample).asset?.events).problems('base.bake').length],
    is: [undefined, 1],
  },
  {
    name: 'a review, and a comment',
    one: review('approved'),
    other: comment,
    after: (sample) => commentsOf(read(sample).asset ?? { events: [] }).length,
    is: 1,
  },
  { name: 'two tasks are moved', one: move('eggs', 'done'), other: move('milk', 'done') },
  {
    name: 'a task is moved twice, and the last one counts',
    one: move('eggs', 'in-review'),
    other: move('eggs', 'done'),
    after: (sample) => [taskOf(sample)?.status, read(sample).task?.events.length],
    is: ['done', 3],
  },
  {
    name: 'a task is moved, and assigned',
    one: move('eggs', 'done'),
    other: assign,
    after: (sample) => [taskOf(sample)?.status, taskOf(sample)?.assignee],
    is: ['done', samples.ANN],
  },
  {
    name: 'a name, and a description',
    one: say({ name: 'Buy ten eggs' }),
    other: say({ about: 'Ten.' }),
    after: (sample) => [taskOf(sample)?.name, taskOf(sample)?.about],
    is: ['Buy ten eggs', 'Ten.'],
  },
  {
    name: 'a branch, and an epic',
    one: say({ branch: 'eggs' }),
    other: say({ epic: samples.ANN }),
    after: (sample) => [taskOf(sample)?.branch, taskOf(sample)?.epic],
    is: ['eggs', samples.ANN],
  },
  { name: 'two tasks with the same name', one: newTask, other: newTask, after: named('glop/tasks'), is: 4 },
  {
    name: 'two parts',
    one: newPart('lid'),
    other: newPart('ring'),
    after: (sample) => read(sample).asset?.parts.size,
    is: 4,
  },
  { name: 'two users with the same name', one: newUser, other: newUser, after: named(places.TEAM), is: 2 },
  { name: 'tags in two groups', one: newTag('red'), other: newGroup, after: named(places.TAGS), is: 2 },
  {
    name: 'the folder is moved, and somebody comments and reviews',
    one: renameTo('new'),
    other: both(comment, review('approved')),
    after: (sample) => [folder(sample), verdict(sample)],
    is: ['art/-new', 'approved'],
  },
  {
    name: 'the folder is moved, and a file in it is changed',
    one: renameTo('new'),
    other: ({ root, name }) => {
      samples.put(root, `art/${name}/base.txt`, `${`base of ${name}\n`.repeat(9)}more\n`);
    },
    after: (sample) => [
      folder(sample),
      readFileSync(join(sample.root, `art/${sample.name}-new/base.txt`), 'utf8').endsWith('more\n'),
    ],
    is: ['art/-new', true],
  },
  {
    name: 'one description in two ways',
    one: say({ about: 'Ten.' }),
    other: say({ about: 'Two.' }),
    conflict: 'content',
  },
  { name: 'two tags for one asset', one: tag('red'), other: tag('blue'), conflict: 'content' },
  { name: 'two tags in one group', one: newTag('red'), other: newTag('blue'), conflict: 'content' },
  { name: 'one file with two contents', one: handIn('base.bake', 'base', 'red\n'), other: again, conflict: 'content' },
  { name: 'a folder is moved to two places', one: renameTo('red'), other: renameTo('blue'), conflict: 'rename/rename' },
  { name: 'a folder is moved, and gets a new file', one: renameTo('new'), other: newFile, conflict: 'file location' },
];
