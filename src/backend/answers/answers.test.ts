/**
 * Compares the rules with an answer sheet: one file for each rule, with a question and its answer on each line. GLOPPER_ANSWERS
 * can name the folder of another sheet.
 */
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { extensionProblems } from '#backend/rules/extension.ts';
import { Invalid, refuse } from '#backend/rules/invalid.ts';
import { byCharacter } from '#backend/rules/lists.ts';
import { askAsset } from './asset.ts';
import { extensionOf, type OldArea } from './old-areas.ts';
import { readAnswers } from './old-files.ts';
import { askComments, askFiles, askTags, askTask, askTasks, askTeam } from './project.ts';
import { askCalculated, askUnder } from './records.ts';

const FOLDER = process.env['GLOPPER_ANSWERS'] ?? join(import.meta.dirname, 'sheet');
const read = (file: string) => readAnswers(join(FOLDER, file));

const ASK = {
  area({ area }: { area: OldArea }) {
    refuse(extensionProblems(extensionOf(area)));
    return {};
  },
  asset: askAsset,
  files: askFiles,
  tags: askTags,
  tasks: askTasks,
  task: askTask,
  team: askTeam,
  under: askUnder,
  calculated: askCalculated,
  comments: askComments,
};

/** Areas come up again and again, so a question only has the number of one. */
const areas = JSON.parse(read('areas.json')) as OldArea[];

interface Entry {
  readonly in: Readonly<Record<string, unknown>>;
  readonly out?: unknown;
  readonly refused?: readonly string[];
}

const entriesOf = (rule: string) =>
  read(`${rule}.jsonl`)
    .split('\n')
    .filter((line) => line !== '')
    .map((line, index) => {
      const { in: asked, ...answer } = JSON.parse(line) as Entry;
      const { area } = asked;
      return { line: index + 1, asked: typeof area === 'number' ? { ...asked, area: areas[area] } : asked, answer };
    });

/** A loop from the first of its names in order, since where a program enters one is chance. */
function fromFirst(names: readonly string[]): string[] {
  const at = names.indexOf(names.toSorted(byCharacter)[0] ?? '');
  return [...names.slice(at), ...names.slice(0, at)];
}

const CIRCLE = /^(Circular step dependency: )(.*)$/u;
/** It starts with the place of the file that the loop was entered at. */
const ITSELF = /^.*?: (\S+)( references itself through )(.*)(, so remove the loop .*)$/u;

function plain(line: string): string {
  const [, says = '', circle = ''] = CIRCLE.exec(line) ?? [];
  if (circle) {
    const names = circle.split(' -> ');
    const around = fromFirst(names.slice(0, -1));
    return says + [...around, names.at(-1) === names[0] ? around[0] : names.at(-1)].join(' -> ');
  }
  const [, own = '', through = '', others = '', end = ''] = ITSELF.exec(line) ?? [];
  const [first, ...rest] = fromFirst([own, ...others.split(' -> ')]);
  return own ? `${first}${through}${rest.join(' -> ')}${end}` : line;
}

function answerOf(ask: (asked: never) => unknown, asked: unknown) {
  try {
    return { out: ask(asked as never) };
  } catch (error) {
    if (!(error instanceof Invalid)) throw error;
    return { refused: [...new Set(error.problems.map(plain))].toSorted(byCharacter) };
  }
}

/** Two results in one place come from two branches now, and both count. */
const ALLOWED = / reported twice for the same location$/u;
const ANYTHING: unknown = expect.anything();

/** What the old version answered, without what is allowed today. */
function expected({ refused = [], ...answer }: Omit<Entry, 'in'>) {
  const problems = refused.filter((one) => !ALLOWED.test(one));
  if (problems.length > 0) return { refused: problems };
  return refused.length > 0 ? { out: ANYTHING } : answer;
}

// The sheet of a project asks nothing about what the project doesn't have
const rules = Object.entries(ASK).flatMap(([rule, ask]) => {
  const entries = entriesOf(rule);
  return entries.length > 0 ? [{ rule, ask, entries }] : [];
});

describe.each(rules)('$rule', ({ ask, entries }) => {
  test.each(entries)('line $line', ({ asked, answer }) => {
    expect(answerOf(ask, asked)).toEqual(expected(answer));
  });
});
