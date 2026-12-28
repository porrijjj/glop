/** What two people do at the same time, and what has to be there afterwards. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { addressOf, asFile } from '#backend/rules/files.ts';
import { History } from './history.ts';
import { earlier, folder, goneOn, type Merged, named, partsOf, read, stepOf, taskOf, verdict } from './merge.asked.ts';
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
  instead,
  partCalled,
  callTop,
  deleteEggs,
  deleteTop,
  showPicture,
  say,
  give,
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
import { commentsOf } from './now.ts';
import * as places from './places.ts';
import { isDeleted, readTask } from './read.ts';
import * as samples from './sample.ts';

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
    name: 'one goes from red to blue, and the other from blue to red',
    one: both(instead('red', '2'), instead('blue', '3'), approveNow),
    other: both(instead('blue', '3'), instead('red', '2'), approveNow),
    after: (sample) => [verdict(sample), new History(read(sample).asset?.events).problems('base.bake')],
    is: [
      undefined,
      [
        'base.bake: handed in on two branches, once with blue.txt and once with red.txt, so hand in again with all that should stay',
      ],
    ],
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
    after: (sample) => [taskOf(sample)?.status, taskOf(sample)?.properties?.['assignee']],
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
    one: give({ branch: 'eggs' }),
    other: give({ epic: samples.ANN }),
    after: (sample) => [taskOf(sample)?.properties?.['branch'], taskOf(sample)?.properties?.['epic']],
    is: ['eggs', samples.ANN],
  },
  {
    name: 'two properties, one below the other, get their first value',
    one: give({ cost: 3 }),
    other: give({ due: '2026-01-02' }),
  },
  {
    name: 'a task is deleted and another one added, and somebody changes the first',
    one: both(deleteEggs, newTask),
    other: give({ branch: 'eggs' }),
    after: (sample) => {
      const { tasks } = sample.merged.found;
      const all = [...tasks.values()].flatMap((found) => readTask(sample.merged.files, found).value ?? []);
      const own = all.filter(({ place, text }) => place.includes(sample.name) && !text.name.startsWith('Buy milk'));
      return own.map((one) => [one.text.name.split(' ').at(1), one.text.properties['branch'], isDeleted(one)]);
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
  { name: 'two tasks with the same name', one: newTask, other: newTask, after: named('glopper/tasks'), is: 4 },
  {
    name: 'two parts',
    one: newPart('lid'),
    other: newPart('ring'),
    after: (sample) => read(sample).asset?.parts.size,
    is: 4,
  },
  {
    name: 'a part with the name of a removed one is that part again, on both branches',
    one: both(deleteTop, partCalled('top')),
    other: both(deleteTop, partCalled('Top')),
    after: partsOf,
    is: ['base', 'Top'],
  },
  {
    name: 'two other parts after a removed one stay two',
    one: both(deleteTop, partCalled('Lid')),
    other: both(deleteTop, partCalled('Ring')),
    after: partsOf,
    is: ['base', 'Lid', 'Ring'],
  },
  {
    name: 'also when no letter of theirs can be in an ID',
    one: both(partCalled('冠'), partCalled('Creme')),
    other: both(partCalled('蓋'), partCalled('Crème')),
    after: (sample) => partsOf(sample).toSorted(),
    is: ['Creme', 'Crème', 'base', 'top', '冠', '蓋'],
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
