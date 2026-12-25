/** What makes each change of a step of an asset. */
import type { All, Does } from '#backend/calls/does.ts';
import { changing } from './changing.ts';
import { handIn } from './hand-in.ts';
import { live } from './live.ts';
import { result } from './result.ts';
import { review } from './review.ts';

export const ofSteps: Pick<Does<'change'>, 'live' | 'handIn' | 'result' | 'review'> = {
  live: changing<All['live']>(live),
  handIn: changing<All['handIn']>(handIn),
  result: changing<All['result']>(result),
  review: changing<All['review']>(review),
};
