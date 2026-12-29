import { isDeepStrictEqual } from 'node:util';
import type { Result, Who } from '#backend/rules/shapes.ts';

type Said = Omit<Result, 'id' | 'at' | 'about'>;

const saidIn = ({ validation, file, where, outcome, finding, evidence, looks_at }: Said) => ({
  validation,
  file,
  where,
  outcome,
  finding,
  evidence,
  looks_at,
});

/** Whether one of these results says the same, about as many steps. The same from somebody else is news. */
export const isSaid = (results: readonly Result[], said: Said, who: Who | undefined): boolean =>
  results.some((one) => isDeepStrictEqual(saidIn(one), saidIn(said)) && one.who?.by === who?.by);
