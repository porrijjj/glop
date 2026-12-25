/**
 * What an area says about its assets. Its `area.json` is in the folder of an extension, and people write it by hand, so
 * unlike the files of a project it leaves out what isn't there.
 */
import { z } from 'zod';
import { areaProblems } from '#backend/rules/area.ts';
import { chosenIcon, iconName, noIcon } from '#calls/shapes/icons.ts';
import { property } from './formats.ts';
import { parsed, Unreadable } from './json.ts';
import { anything, file, link, path, text, word } from './pieces.ts';
import { Problems } from './problems.ts';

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

const area = z.strictObject({
  ...named,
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
      script: path.regex(/\.py$/u, 'use a Python script'),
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
export type SavedArea = z.infer<typeof area>;

/** An area on this computer. */
export interface InstalledArea {
  /** Its file, from the folder that its extension is in. */
  readonly place: string;
  /** None while nobody can read even that. */
  readonly id: string | undefined;
  /** None while it isn't what an area has to be. */
  readonly area: SavedArea | undefined;
  /** What has to be corrected before anybody changes one of its assets. */
  readonly problems: readonly string[];
}

function idIn(content: string): string | undefined {
  try {
    const said = parsed(content);
    return typeof said === 'object' && said !== null && 'id' in said && typeof said.id === 'string'
      ? said.id
      : undefined;
  } catch (error) {
    if (error instanceof Unreadable) return undefined;
    throw error;
  }
}

/** `content` is what the file at `place` says. */
export function areaIn(content: string, place: string): InstalledArea {
  const problems = new Problems();
  const said = problems.read(area, { text: () => content }, place);
  const found = [...problems.all.map(({ why }) => why), ...(said ? areaProblems(said) : [])];
  return { place, id: said?.id ?? idIn(content), area: said, problems: found };
}
