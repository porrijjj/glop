/** What makes each change of a step of an asset. */
import type { All, Does } from '#backend/calls/does.ts';
import { changing } from './changing.ts';
import { handIn } from './hand-in.ts';
import { result } from './result.ts';
import { review } from './review.ts';

export const ofSteps: Pick<Does<'change'>, 'handIn' | 'result' | 'review'> = {
  handIn: changing<All['handIn']>(handIn),
  result: changing<All['result']>(result),
  review: changing<All['review']>(review),
};
