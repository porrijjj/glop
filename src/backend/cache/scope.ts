/** Which items a list is about. */
import type { Column } from './column.ts';

export type Test = (item: number) => boolean;

export const every =
  (tests: readonly Test[]): Test =>
  (item) =>
    tests.every((test) => test(item));

export const some =
  (tests: readonly Test[]): Test =>
  (item) =>
    tests.some((test) => test(item));

/** Has at least one of these values. An empty one is for having none at all. */
export function has(column: Column, values: readonly string[]): Test {
  const isNoneFine = values.includes('');
  const wanted = new Set(values.flatMap((value) => column.number(value) ?? []));
  return (item) => {
    const own = column.of(item);
    if (own === undefined) return isNoneFine;
    return typeof own === 'number' ? wanted.has(own) : own.some((number) => wanted.has(number));
  };
}
