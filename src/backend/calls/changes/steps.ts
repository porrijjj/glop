/** What makes each change of the parts and steps of a record. */
import type { All, Does } from '#backend/calls/does.ts';
import { changing } from './changing.ts';
import { attach } from './attach.ts';
import { detach } from './detach.ts';
import { addPart, removePart, setPart } from './parts.ts';
import { plan, unplan } from './plan.ts';
import { result } from './result.ts';

export const ofSteps: Pick<
  Does<'change'>,
  'addPart' | 'setPart' | 'removePart' | 'plan' | 'unplan' | 'attach' | 'detach' | 'result'
> = {
  addPart: changing<All['addPart']>(addPart),
  setPart: changing<All['setPart']>(setPart),
  removePart: changing<All['removePart']>(removePart),
  plan: changing<All['plan']>(plan),
  unplan: changing<All['unplan']>(unplan),
  attach: changing<All['attach']>(attach),
  detach: changing<All['detach']>(detach),
  result: changing<All['result']>(result),
};
