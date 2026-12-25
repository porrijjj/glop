/** What an area says about its assets, in the `extension.json` of the extension that brings it. */
import { z } from 'zod';
import { chosenIcon, iconName, noIcon } from '#calls/shapes/icons.ts';
import { property } from './formats.ts';
import { anything, file, link, path, text, word } from './pieces.ts';
import { command } from './run.ts';

const isOnce = (all: readonly unknown[]) => new Set(all.map((one) => JSON.stringify(one))).size === all.length;
const once = <Of extends z.ZodType>(one: Of) => z.array(one).refine(isOnce, 'this has something twice');
const some = <Of extends z.ZodType>(one: Of) => z.array(one).min(1).refine(isOnce, 'this has something twice');
const words = some(word);
const named = { id: word, name: text };
/** What a validation or a tool fits. */
const fits = {
  types: words,
  stages: words,
  tags: words.exactOptional(),
  files: once(z.union([path, link, file])).exactOptional(),
};

/** Its ID and its name are those of the extension. */
export const area = z.strictObject({
  /** For its page. Whatever else is wrong with an area, its assets can still be shown, so a name nobody knows is too. */
  icon: z.string().refine((name) => iconName.safeParse(name).success, { error: ({ input }) => noIcon(String(input)) }),
  types: z.array(z.strictObject({ ...named, about: text, stages: words, optional: words.exactOptional() })).min(1),
  stages: z
    .array(
      z.strictObject({
        ...named,
        links: z.boolean().exactOptional(),
        goal: text,
        done: text,
        holds: z.enum(['one', 'several']),
        requires: words.exactOptional(),
      }),
    )
    .min(1),
  tags: z.array(z.strictObject({ ...named, about: text, types: words, group: word.exactOptional() })),
  tag_groups: z
    .array(
      z.strictObject({
        ...named,
        about: text,
        icon: chosenIcon.exactOptional(),
        several: z.boolean().exactOptional(),
      }),
    )
    .exactOptional(),
  validations: z.array(
    z.strictObject({
      ...named,
      ...fits,
      proves: text,
      on: some(z.enum(['whole', 'part'])),
      required: z.boolean(),
      evidence: z.boolean(),
    }),
  ),
  tools: z.array(
    z.strictObject({
      ...named,
      ...fits,
      use: text,
      run: command,
      /** What to write after its ID, for whoever starts it. */
      args: text.exactOptional(),
    }),
  ),
  file_properties: z.array(property).exactOptional(),
  approval: z.strictObject({
    by: some(z.enum(['person', 'agent'])),
    open_results: z.enum(['allowed', 'block']),
  }),
  /** JSON Schemas for fields of its own. */
  data: z
    .strictObject({
      asset: anything.exactOptional(),
      step: anything.exactOptional(),
      result: anything.exactOptional(),
      review: anything.exactOptional(),
    })
    .exactOptional(),
});
export type SavedArea = z.infer<typeof area> & { readonly id: string; readonly name: string };
