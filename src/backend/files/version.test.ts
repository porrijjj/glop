import { expect, test } from 'vitest';
import { isOlder } from './version.ts';

test('a beta is older than its release, and newer than everything before', () => {
  const inOrder = [
    '0.0.0',
    '0.0.10',
    '0.1.0-beta.1',
    '0.1.0-beta.2',
    '0.1.0-beta.10',
    '0.1.0',
    '0.1.1',
    '0.10.0-beta.1',
  ];
  for (const [at, one] of inOrder.entries())
    expect(inOrder.map((other) => isOlder(other, one))).toEqual(inOrder.map((_, other) => other < at));
});
