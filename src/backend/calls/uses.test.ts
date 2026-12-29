import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { Uses } from './uses.ts';

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

const MINUTE = 60_000;
const nothing = () => Promise.resolve();

test('of the projects that nobody uses only the last few stay open, whatever is in use', async () => {
  const over: string[] = [];
  const uses = new Uses((id) => over.push(id));
  void uses.during('used', () => new Promise(() => {}));
  for (const id of ['1', '2', '3', '4', '5', '6', '7']) await uses.during(id, nothing);
  await vi.advanceTimersByTimeAsync(MINUTE);
  expect(over).toEqual(['1', '2']);
  uses.close();
});
