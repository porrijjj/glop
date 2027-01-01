/**
 * Every rule with the cases it has to get right: a line of `questions/RULE.jsonl` has a made-up asset, task or extension, and
 * the same line of `answers/RULE.jsonl` what the rule says about it. This is the only test most rules have. When a rule is
 * meant to change, `npx vitest run src/backend/cases --update` writes the new answers. Look at each that differs.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { extensionProblems, rowsProblems } from '#backend/rules/extension.ts';
import { Invalid } from '#backend/rules/invalid.ts';
import { addedProblems } from '#backend/rules/properties.ts';
import { faceOf } from '#backend/rules/team.ts';
import type { Above } from '#backend/rules/types-of-extensions.ts';
import { asset, files } from './assets.ts';
import { calculated, comments, questions, task, under } from './records.ts';

/** By the name of the file with its questions. */
const ask = {
  asset,
  calculated,
  comments,
  extension: (one: Parameters<typeof rowsProblems>[0]) => [...extensionProblems(one), ...rowsProblems(one)],
  face: faceOf,
  files,
  properties: (all: Parameters<typeof addedProblems>[0]) => addedProblems(all, [], 'extension'),
  questions,
  task,
  under,
};

const read = (file: string) => readFileSync(join(import.meta.dirname, 'questions', file), 'utf8');

/** They only name the type that a finer one is of, as an extension does. */
const ASSET: Above = {
  id: 'assets/asset',
  many: 'assets',
  property: { id: 'assets/asset-type', name: 'Asset type' },
  files: 'project',
};
const withAbove = (key: string, value: unknown) => (key === 'of' && value === ASSET.id ? ASSET : value);

/** Many cases are about the same one, so they only have its number. */
const extensions = JSON.parse(read('extensions.json'), withAbove) as unknown[];

const questionsOf = (rule: string) =>
  read(`${rule}.jsonl`)
    .trimEnd()
    .split('\n')
    .map((line) => {
      const asked = JSON.parse(line, withAbove) as { readonly extension?: unknown };
      return typeof asked.extension === 'number'
        ? Object.assign(asked, { extension: extensions[asked.extension] })
        : asked;
    });

function answerTo(rule: (asked: never) => unknown, asked: unknown): unknown {
  try {
    return rule(asked as never);
  } catch (error) {
    if (!(error instanceof Invalid)) throw error;
    return { refused: error.problems };
  }
}

test.each(Object.entries(ask))('%s', async (name, rule) => {
  const answers = questionsOf(name).map((asked) => `${JSON.stringify(answerTo(rule, asked))}\n`);
  await expect(answers.join('')).toMatchFileSnapshot(`answers/${name}.jsonl`);
});
