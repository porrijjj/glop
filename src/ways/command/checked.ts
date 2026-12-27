import type { z } from 'zod';
import type { AnyCall, Taken } from '#calls/call.ts';
import { Mistyped } from './mistyped.ts';
import { nameOf, type Options, wordFor } from './options.ts';

type Issue = z.core.$ZodIssue;

function messageOf(issue: Issue): string {
  if (issue.code === 'invalid_value') return `use ${issue.values.join(', ')}`;
  if (issue.code !== 'invalid_type') return issue.message;
  return `use ${/^[aeiou]/u.test(issue.expected) ? 'an' : 'a'} ${issue.expected}`;
}

const isObject = (value: unknown): value is Readonly<Record<PropertyKey, unknown>> =>
  typeof value === 'object' && value !== null;

/** What is wrong with something typed, after what it was typed as. */
function sentenceFor(issue: Issue, given: object, { words }: Options): string {
  const [field, under] = issue.path.map(String);
  const message = messageOf(issue);
  if (field === undefined) return message.charAt(0).toUpperCase() + message.slice(1);
  const name = words.some((word) => word.field === field) ? wordFor(field) : nameOf(field);
  const said = issue.path.reduce<unknown>((now, one) => (isObject(now) ? now[one] : undefined), given);
  if (said === undefined) return `${name} is missing`;
  const isOne = under === undefined || /^\d+$/u.test(under);
  return `${name}${isOne ? '' : ` ${under}`}: ${message}`;
}

/** What a call takes, once all of it is right. */
export function checked<Of extends AnyCall>(
  { takes, fromTerminal = takes }: Of,
  given: object,
  options: Options,
): Taken<Of> {
  const found = fromTerminal.safeParse(given);
  if (found.error) throw new Mistyped(found.error.issues.map((issue) => sentenceFor(issue, given, options)).join('\n'));
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- it was checked with this very definition
  return found.data as Taken<Of>;
}
