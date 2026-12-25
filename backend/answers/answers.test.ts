/**
 * Compares the rules with an answer sheet: one file for each rule, with a question and its answer on each line. GLOP_ANSWERS
 * can name the folder of another sheet.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { areaProblems } from '#backend/rules/area.ts';
import { Invalid, refuse } from '#backend/rules/invalid.ts';
import { byCharacter } from '#backend/rules/lists.ts';
import type { Area } from '#backend/rules/shapes.ts';
import { askAsset } from './asset.ts';
import { askComments, askFiles, askTags, askTask, askTasks, askTeam } from './project.ts';
import { askCalculated, askUnder } from './records.ts';

const FOLDER = process.env['GLOP_ANSWERS'] ?? join(import.meta.dirname, 'sheet');
const read = (file: string) => readFileSync(join(FOLDER, file), 'utf8');

const ASK = {
  area({ area }: { area: Area }) {
    refuse(areaProblems(area));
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
const areas = JSON.parse(read('areas.json')) as Area[];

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

const LOOPS = [
  { pattern: /^Circular step dependency: (.*)$/u, says: 'Circular step dependency' },
  { pattern: /^.*?: (\S+ references itself through .*), so remove the loop/u, says: 'References itself' },
];

/** Where a loop starts is chance, so only the names in it count. */
function plain(line: string): string {
  const [found] = LOOPS.flatMap(({ pattern, says }) => {
    const names = pattern.exec(line)?.[1]?.split(/ -> | references itself through /u) ?? [];
    return names.length > 0 ? [`${says}: ${[...new Set(names)].toSorted(byCharacter).join(', ')}`] : [];
  });
  return found ?? line;
}

function answerOf(ask: (asked: never) => unknown, asked: unknown) {
  try {
    return { out: ask(asked as never) };
  } catch (error) {
    if (!(error instanceof Invalid)) throw error;
    return { refused: [...new Set(error.problems.map(plain))].toSorted(byCharacter) };
  }
}

// The sheet of a project asks nothing about what the project doesn't have
const rules = Object.entries(ASK).flatMap(([rule, ask]) => {
  const entries = entriesOf(rule);
  return entries.length > 0 ? [{ rule, ask, entries }] : [];
});

describe.each(rules)('$rule', ({ ask, entries }) => {
  test.each(entries)('line $line', ({ asked, answer }) => {
    expect(answerOf(ask, asked)).toEqual(answer);
  });
});
