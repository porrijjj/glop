/** Looks at projects of tests the way a command does, in this thread. */
import { INSTALLED } from '#backend/cache/sample-extension.ts';
import { Lookers, type LookersOptions } from './lookers.ts';
import { type AsksOther, Looks } from './looks.ts';

export const looksOf = (options?: LookersOptions, asksOther?: AsksOther): Looks =>
  new Looks(new Lookers(INSTALLED, options), asksOther);
