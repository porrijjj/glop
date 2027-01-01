/** What two people do at the same time, and what has to be there afterwards. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { addressOf, asFile } from '#backend/rules/files.ts';
import {
  filesOf,
  folder,
  isForSame,
  type Merged,
  named,
  partsOf,
  read,
  statusOf,
  stepOf,
  taskOf,
} from './sample-merge-asked.ts';
import {
  both,
  makeAgain,
  again,
  attach,
  detach,
  review,
  comment,
  move,
  assign,
  partCalled,
  callTop,
  deleteEggs,
  deleteTop,
  showPicture,
  say,
  give,
  tag,
  newTask,
  newPart,
  newUser,
  renameTo,
  newFile,
  type Work,
} from './sample-merge-work.ts';
import { commentsOf } from './now.ts';
import * as places from './places.ts';
import { isDeleted } from './read.ts';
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
    name: 'two parts are set to In review',
    one: makeAgain('top.bake', 'top', 'top, new\n'),
    other: again,
    after: (sample) => [stepOf(sample, 'top.bake')?.files?.length, filesOf(sample)?.length],
    is: [1, 1],
  },
  {
    name: 'a review, and another part is set to In review',
    one: review('done'),
    other: makeAgain('top.bake', 'top', 'top, new\n'),
    after: (sample) => statusOf(sample)[0],
    is: 'done',
  },
  {
    name: 'a review of files that were set to In review again no longer counts',
    one: review('done'),
    other: again,
    after: statusOf,
    is: ['in review', 3],
  },
  {
    name: 'and one that comes later is about others than those there are now',
    one: again,
    other: review('done'),
    after: (sample) => [...statusOf(sample), isForSame(sample)],
    is: ['done', 3, false],
  },
  {
    name: 'of two reviews the last one counts, and both stay',
    one: review('done'),
    other: review('needs changes'),
    after: statusOf,
    is: ['needs changes', 3],
  },
  {
    name: 'files that two people attached are all there',
    one: attach('left'),
    other: attach('right'),
    after: filesOf,
    is: ['base.txt', 'left.txt', 'right.txt'],
  },
  {
    name: 'one takes a file away, and the other adds one',
    one: detach('base'),
    other: attach('right'),
    after: filesOf,
    is: ['right.txt'],
  },
  {
    name: 'a review, and a comment',
    one: review('done'),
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
    other: give({ 'tasks/epic': samples.ANN }),
    after: (sample) => [taskOf(sample)?.properties?.['branch'], taskOf(sample)?.properties?.['tasks/epic']],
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
      const { files, found } = sample.merged;
      const all = Array.from(found.records.keys(), (id) => samples.savedAt(files, found, id) ?? []).flat();
      const own = all.filter(
        ({ place, text }) => place.includes(sample.name) && !/^(?:Buy milk|Lantern)/u.test(text.name),
      );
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
  { name: 'two tasks with the same name', one: newTask, other: newTask, after: named('glopper/work'), is: 5 },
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
  {
    name: 'the folder is moved, and somebody comments and reviews',
    one: renameTo('new'),
    other: both(comment, review('done')),
    after: (sample) => [folder(sample), statusOf(sample)[0]],
    is: ['art/-new', 'done'],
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
  {
    name: 'one file with two contents',
    one: makeAgain('base.bake', 'base', 'red\n'),
    other: again,
    conflict: 'content',
  },
  { name: 'a folder is moved to two places', one: renameTo('red'), other: renameTo('blue'), conflict: 'rename/rename' },
  { name: 'a folder is moved, and gets a new file', one: renameTo('new'), other: newFile, conflict: 'file location' },
];
