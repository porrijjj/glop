/** What makes each change of the parts and steps of an asset. */
import type { All, Does } from '#backend/calls/does.ts';
import { changing } from './changing.ts';
import { handIn } from './hand-in.ts';
import { addPart, removePart, setPart } from './parts.ts';
import { plan, unplan } from './plan.ts';
import { live } from './live.ts';
import { result } from './result.ts';
import { review } from './review.ts';

export const ofSteps: Pick<
  Does<'change'>,
  'addPart' | 'setPart' | 'removePart' | 'plan' | 'unplan' | 'live' | 'handIn' | 'result' | 'review'
> = {
  addPart: changing<All['addPart']>(addPart),
  setPart: changing<All['setPart']>(setPart),
  removePart: changing<All['removePart']>(removePart),
  plan: changing<All['plan']>(plan),
  unplan: changing<All['unplan']>(unplan),
  live: changing<All['live']>(live),
  handIn: changing<All['handIn']>(handIn),
  result: changing<All['result']>(result),
  review: changing<All['review']>(review),
};
