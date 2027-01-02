/** Checks that the code of an extension gave its answer, rather than a promise of one. Nobody waits for that. */
import { Unreadable } from './json.ts';

export function atOnce<Said>(said: Said, name: string): Said {
  if (!(said instanceof Promise)) return said;
  said.catch(() => {}); // or one that fails later would end everything
  throw new Unreadable(`${name}() must return a value directly, not a Promise`);
}
