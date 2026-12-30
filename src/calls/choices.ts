import { z } from 'zod';
import { call, version } from './call.ts';
import { ignored, wanted } from './find.ts';
import { choiceId, propertyId, recordId } from './shapes/ids.ts';
import { names } from './shapes/records.ts';

export const choices = call({
  kind: 'ask',
  help: 'Show available filters, groups, and sorts, or the choices of a property and when to use each',
  words: ['properties...'],
  others: 'filters',
  takes: z.strictObject({
    ...wanted,
    properties: z.array(propertyId).optional().describe('Properties to list choices for, such as asset-type or tags'),
  }),
  gives: z.object({
    version,
    /** Those whose records differ in it, and those that are on. */
    filters: z.array(propertyId),
    groups: z.array(propertyId),
    sorts: z.array(propertyId),
    /** Those of the properties asked for that fit the other filters, in order. An empty one is for having none. */
    choices: z.record(propertyId, z.array(choiceId)),
    /** Everything a record can be given for the same properties, also what none has yet. Only without a tab, and not of those that can have any text. */
    all: z.record(propertyId, z.array(choiceId)),
    /** What those of them that are records are for, such as when to read a guide. */
    abouts: z.record(recordId, z.string()),
    ignored,
    names,
  }),
});
