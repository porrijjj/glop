/** What makes each change of the parts and steps of a record. */
import { changing } from './changing.ts';
import { attach } from './attach.ts';
import { detach } from './detach.ts';
import { addPart, removePart, setPart } from './parts.ts';
import { plan } from './plan.ts';
import { unplan } from './unplan.ts';
import { result } from './result.ts';

export const ofSteps = {
  addPart: changing(addPart),
  setPart: changing(setPart),
  removePart: changing(removePart),
  plan: changing(plan),
  unplan: changing(unplan),
  attach: changing(attach),
  detach: changing(detach),
  result: changing(result),
};
