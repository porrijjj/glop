/**
 * Vitest runs this before the tests in each file. A test of the page starts with nothing remembered, like a new window, since the
 * files share one, and what one test had filtered or measured would change the lists of the next.
 */
import { beforeEach } from 'vitest';

beforeEach(() => {
  if (!('document' in globalThis)) return;
  for (const saved of [sessionStorage, localStorage]) saved.clear();
  dispatchEvent(new StorageEvent('storage')); // so the page lets go of what it held of them
});
