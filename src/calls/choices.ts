import { z } from 'zod';
import { call, version } from './call.ts';
import { ignored, TAKEN, wanted } from './find.ts';
import { choiceId, propertyId, recordId } from './shapes/ids.ts';
import { names } from './shapes/records.ts';

export const choices = call({
  kind: 'ask',
  help: 'Show available filters, groups, and sorts, or the choices of a property and when to use each',
  words: ['properties...'],
  others: 'filters',
  onlyPage: ['take'],
  takes: z.strictObject({
    ...wanted,
    properties: z.array(propertyId).optional().describe('Properties to list choices for, such as asset-type or tags'),
    matching: z.string().optional().describe('Only choices with these words in their name (all must match)'),
    take: z
      .int()
      .min(1)
      .or(z.literal('all'))
      .default(TAKEN)
      .describe('For the page: all of them, since its menus have a search of their own'),
  }),
  gives: z.object({
    version,
    /** Those whose records differ in it, and those that are on. */
    filters: z.array(propertyId),
    groups: z.array(propertyId),
    sorts: z.array(propertyId),
    /**
     * The first choices of the properties asked for, in order. Everything a record can be given, also what none has yet.
     * With a tab, words or filters it is what the records there have, and an empty one is for having none. The same goes for
     * a property that can have any text.
     */
    choices: z.record(propertyId, z.array(choiceId)),
    /** How many more there are of each. Only of those with more. */
    more: z.record(propertyId, z.number()),
    /** What those of them that are records are for, such as when to read a guide. */
    abouts: z.record(recordId, z.string()),
    ignored,
    names,
  }),
});
