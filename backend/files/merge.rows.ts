/** What two people do at the same time, and what has to be there afterwards. */
import { readdirSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { addressOf, asFile } from '#backend/rules/files.ts';
import { History } from './history.ts';
import {
  both,
  handIn,
  again,
  renamed,
  openTaste,
  review,
  approveNow,
  passAgain,
  comment,
  move,
  assign,
  better,
  callTop,
  deleteEggs,
  deleteTop,
  showPicture,
  say,
  tag,
  newTag,
  newTask,
  newPart,
  newUser,
  newGroup,
  renameTo,
  newFile,
  type Work,
} from './merge.work.ts';
import { assetNow, commentsOf, taskNow } from './now.ts';
import * as places from './places.ts';
import { isDeleted, readTask } from './read.ts';
import * as samples from './sample.ts';

type Sample = samples.Sample;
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

/** What there is to say about the first part after somebody handed in again. */
const goneOn = (sample: Merged) => [
  verdict(sample),
  stepOf(sample)?.files?.map(addressOf),
  new History(read(sample).asset?.events).problems('base.bake'),
];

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
    name: 'of two reviews the one that needs changes counts, and both stay',
    one: review('approved'),
    other: review('needs changes'),
    after: (sample) => [verdict(sample), earlier(sample)],
    is: ['needs changes', 1],
  },
  {
    name: 'also when the approval comes later',
    one: review('needs changes'),
    other: review('approved'),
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
    name: 'exactly the same files are handed in twice, and one of them is approved',
    one: both(again, approveNow),
    other: again,
    after: (sample) => [verdict(sample), new History(read(sample).asset?.events).problems('base.bake')],
    is: ['approved', []],
  },
  {
    name: 'exactly the same files are handed in twice, and one goes on from them',
    one: both(again, better),
    other: again,
    after: goneOn,
    is: ['approved', ['better.txt'], []],
  },
  {
    name: 'also when that one comes later',
    one: again,
    other: both(again, better),
    after: goneOn,
    is: ['approved', ['better.txt'], []],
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
  {
    name: 'a task is deleted and another one added, and somebody changes the first',
    one: both(deleteEggs, newTask),
    other: say({ branch: 'eggs' }),
    after: (sample) => {
      const { tasks } = sample.merged.found;
      const all = [...tasks.values()].flatMap((found) => readTask(sample.merged.files, found).value ?? []);
      const own = all.filter(({ place, text }) => place.includes(sample.name) && !text.name.startsWith('Buy milk'));
      return own.map((one) => [one.text.name.split(' ').at(1), one.text.branch, isDeleted(one)]);
    },
    is: [
      ['eggs', 'eggs', true],
      ['the', null, false],
    ],
  },
  {
    name: 'a part is deleted and another one added, and somebody changes the first',
    one: both(deleteTop, newPart('lid')),
    other: callTop('Crown'),
    after: (sample) => Array.from(read(sample).asset?.parts ?? [], ([id, { name }]) => [id, name]),
    is: [
      ['base', 'base'],
      ['lid', 'lid'],
    ],
  },
  {
    name: 'two pictures with the same name',
    one: showPicture('red'),
    other: showPicture('blue'),
    after: (sample) => {
      const { task } = read(sample);
      const shown = commentsOf(task ?? { events: [] }).flatMap(({ files = [] }) => files.map(asFile).map(addressOf));
      return shown.map((path) => readFileSync(join(sample.root, task?.place ?? '', path), 'utf8'));
    },
    is: ['red', 'blue'],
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
