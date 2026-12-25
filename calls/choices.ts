import { z } from 'zod';
import { call, version } from './call.ts';
import { ignored, wanted } from './find.ts';
import { choiceId, propertyId } from './shapes/ids.ts';
import { names } from './shapes/records.ts';

export const choices = call({
  kind: 'ask',
  help: 'Say what a list can be filtered, grouped and sorted by, or which choices a property has and when to choose each',
  words: ['properties...'],
  others: 'filters',
  takes: z.strictObject({
    ...wanted,
    properties: z
      .array(propertyId)
      .optional()
      .describe('Say which choices these properties have, such as asset-type or tags'),
  }),
  gives: z.object({
    version,
    /** Those whose records differ in it, and those that are on. */
    filters: z.array(propertyId),
    groups: z.array(propertyId),
    sorts: z.array(propertyId),
    /** Those of the properties asked for that fit the other filters, in order. An empty one is for having none. */
    choices: z.record(propertyId, z.array(choiceId)),
    /** All choices of the same properties, also those that no record has yet. Only of those whose choices don't come from records. */
    all: z.record(propertyId, z.array(choiceId)),
    ignored,
    names,
  }),
});
