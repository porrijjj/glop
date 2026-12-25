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
