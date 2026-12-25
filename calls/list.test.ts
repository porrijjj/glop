import { expect, expectTypeOf, test } from 'vitest';
import { z } from 'zod';
import { calls } from './list.ts';
import type { Row } from './shapes/records.ts';

const every = Object.entries(calls);

function silentOptions(takes: z.ZodType): string[] {
  const options = Object.entries(z.toJSONSchema(takes, { io: 'input' }).properties ?? {});
  return options.flatMap(([name, option]) => (typeof option === 'object' && 'description' in option ? [] : [name]));
}

/** Whoever uses a command or MCP knows no more about an option than what it says. */
test.each(every)('%s explains all it takes', (_, { takes }) => {
  expect(silentOptions(takes)).toEqual([]);
});

/** Ways in outside of TypeScript get the shapes as JSON Schema. */
test.each(every)('%s can be described as JSON Schema', (_, { gives }) => {
  expect(() => z.toJSONSchema(gives)).not.toThrow();
});

test('no code can ask for a status by its name', () => {
  expectTypeOf<string>().not.toExtend<NonNullable<Row['status']>>();
  expectTypeOf<NonNullable<Row['status']>>().not.toExtend<string>();
});

const signedBy = { project: 'p', name: 'lantern', by: 'ada' };
const about = (more: object) => ({ ...signedBy, text: 'Too dark', about: { path: 'final/lantern.png', ...more } });

test.each([
  ['a file by its name', about({ path: 'lantern.png' })],
  ['a moment', about({ spot: { time: 2, until: 3 } })],
  ['only files', { ...signedBy, files: ['notes/a.png', 'https://example.com/a'] }],
])('a comment can have %s', (_, takes) => {
  expect(calls.comment.takes.safeParse(takes).success).toBe(true);
});

test.each([
  ['nothing to say', signedBy],
  ['an empty text', { ...signedBy, text: ' ' }],
  ['a spot no type knows', about({ spot: { tile: [3, 4] } })],
  ['an end without a start', about({ spot: { until: 3 } })],
  ['a field nobody knows', about({ page: 3 })],
  ['a file outside of the project', { ...signedBy, files: ['a/../../b.png'] }],
  ['one outside behind another line', { ...signedBy, files: ['a\n/../b.png'] }],
  ['one from the top of a disk', { ...signedBy, files: ['C:/a.png'] }],
])('a comment is refused with %s', (_, takes) => {
  expect(calls.comment.takes.safeParse(takes).success).toBe(false);
});
