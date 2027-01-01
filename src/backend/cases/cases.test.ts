/**
 * Every rule with the cases it has to get right: a line of `questions/RULE.jsonl` has made-up work or a made-up extension, and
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
import { byHand, calculated, comments, questions, under } from './records.ts';
import { files, staged } from './staged.ts';

/** By the name of the file with its questions. */
const ask = {
  'by-hand': byHand,
  calculated,
  comments,
  extension: (one: Parameters<typeof rowsProblems>[0]) => [...extensionProblems(one), ...rowsProblems(one)],
  face: faceOf,
  files,
  properties: (all: Parameters<typeof addedProblems>[0]) => addedProblems(all, [], 'extension'),
  questions,
  staged,
  under,
};

const read = (file: string) => readFileSync(join(import.meta.dirname, 'questions', file), 'utf8');

/** They only name the type that a finer one is of, as an extension does. */
const ITEM: Above = {
  id: 'shelf/item',
  many: 'items',
  property: { id: 'shelf/item-kind', name: 'Item kind' },
  files: 'project',
};
const withAbove = (key: string, value: unknown) => (key === 'of' && value === ITEM.id ? ITEM : value);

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
