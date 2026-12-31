/** Vitest runs this before the tests in each file that have their projects in memory. */
import { beforeEach } from 'vitest';
import { mixFor } from '#backend/storage/memory/late.ts';

beforeEach(({ task }) => {
  mixFor(task.name);
});
