import { z } from 'zod';
import { call, version } from './call.ts';
import { ignored, wanted } from './find.ts';
import { choiceId, propertyId } from './shapes/ids.ts';
import { names } from './shapes/records.ts';

export const choices = call({
  kind: 'ask',
  help: 'Say what a list can be filtered, grouped and sorted by',
  words: ['properties...'],
  others: 'filters',
  takes: z.strictObject({
    ...wanted,
    properties: z.array(propertyId).optional().describe('Say which choices of these properties there are'),
  }),
  gives: z.object({
    version,
    /** Those whose records differ in it, and those that are on. */
    filters: z.array(propertyId),
    groups: z.array(propertyId),
    sorts: z.array(propertyId),
    /** Those of the properties asked for that fit the other filters, in order. An empty one is for having none. */
    choices: z.record(propertyId, z.array(choiceId)),
    ignored,
    names,
  }),
});
