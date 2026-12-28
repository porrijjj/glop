/** Says in plain words why a file has the wrong form. A format words its own rules itself, and this has the words for the rest. */
import type { z } from 'zod';

type Issue = z.core.$ZodIssue;

const FORMS: Readonly<Record<string, string>> = {
  string: 'text in quotes',
  number: 'a number',
  int: 'a whole number',
  boolean: 'true or false',
  array: 'a list in [ ]',
  tuple: 'a list in [ ]',
  object: 'fields in { }',
  record: 'fields in { }',
};
const either = (choices: readonly unknown[]) =>
  [choices.slice(0, -1).join(', '), choices.at(-1)].filter((one) => one !== '').join(' or ');
/** Several forms fit, so `reasonsIn` has to look which one is meant. */
const UNWORDED = 'use another form';
const formOf = (expected: string) => `use ${FORMS[expected] ?? expected}`;

const isNumber = (origin: string) => origin === 'number' || origin === 'int';

function smallest({ origin, minimum, inclusive }: z.core.$ZodRawIssue<z.core.$ZodIssueTooSmall>): string {
  if (isNumber(origin)) return inclusive === false ? `use more than ${minimum}` : `use ${minimum} or more`;
  return minimum === 1 ? 'cannot be empty' : `too short; use at least ${minimum}`;
}

function largest({ origin, maximum, inclusive }: z.core.$ZodRawIssue<z.core.$ZodIssueTooBig>): string {
  if (isNumber(origin)) return inclusive === false ? `use less than ${maximum}` : `use ${maximum} or less`;
  return `too long; use at most ${maximum}`;
}

/** The words for what no format words itself. */
export const inWords: z.core.$ZodErrorMap = (issue) => {
  if (issue.input === undefined && issue.code !== 'custom') return 'required field is missing';
  if (issue.code === 'invalid_type') return formOf(issue.expected);
  if (issue.code === 'invalid_value') return `use ${either(issue.values)}`;
  if (issue.code === 'too_small') return smallest(issue);
  if (issue.code === 'too_big') return largest(issue);
  if (issue.code === 'unrecognized_keys') return `unknown field ${either(issue.keys)}; remove it`;
  return issue.code === 'invalid_union' ? UNWORDED : undefined;
};

/** Whether this choice isn't even meant, since it wants another form of value. */
const isOther = (issues: readonly Issue[]): boolean =>
  issues.some(
    (one) =>
      one.path.length === 0 &&
      (one.code === 'invalid_type' || (one.code === 'invalid_union' && one.errors.every(isOther))),
  );

/** Every form that such a value can have. */
const formsOf = (issues: readonly Issue[]): string[] =>
  issues.flatMap((one) => {
    if (one.code === 'invalid_union') return one.errors.flatMap(formsOf);
    return one.code === 'invalid_type' ? [FORMS[one.expected] ?? one.expected] : [];
  });

/** What is really wrong where a value can have several forms: the mistakes in the one that comes nearest, or all the forms. */
function reasonsIn(issue: Issue, above: readonly PropertyKey[]): string[] {
  const path = [...above, ...issue.path];
  const at = (why: string) => [path.length > 0 ? `${path.join('.')}: ${why}` : why];
  if (issue.code !== 'invalid_union') return at(issue.message);
  if (issue.message === UNWORDED && 'options' in issue && Array.isArray(issue.options))
    return at(`use ${either(issue.options)}`);
  const [nearest, ...others] = issue.errors
    .filter((issues) => !isOther(issues))
    .toSorted((a, b) => a.length - b.length);
  if (nearest && (others.length === 0 || issue.message === UNWORDED))
    return nearest.flatMap((one) => reasonsIn(one, path));
  return at(issue.message === UNWORDED ? `use ${either([...new Set(formsOf([issue]))])}` : issue.message);
}

/** One line for each reason. */
export const reasons = ({ issues }: Pick<z.ZodError, 'issues'>): string =>
  issues.flatMap((one) => reasonsIn(one, [])).join('\n');
