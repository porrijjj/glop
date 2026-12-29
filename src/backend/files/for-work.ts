/** What an extension says about records with stages, in the lists at the top of its `extension.json`. */
import { z } from 'zod';
import type { ChoiceProperty } from '#backend/rules/shapes.ts';
import { filterOf } from './filter.ts';
import { anyIcon } from './icon.ts';
import { anything, anyWord, file, link, path, text, ownWord, word } from './pieces.ts';
import { askableIn, fileProperty } from './property.ts';
import { command } from './run.ts';

const isOnce = (all: readonly unknown[]) => new Set(all.map((one) => JSON.stringify(one))).size === all.length;
const once = <Of extends z.ZodType>(one: Of) => z.array(one).refine(isOnce, 'contains duplicate values');
const some = <Of extends z.ZodType>(one: Of) => z.array(one).min(1).refine(isOnce, 'contains duplicate values');
/** The IDs of some of its own stages or types. */
const owns = some(ownWord);
const named = { id: word, name: text };
const choice = z.string();
/** What a validation or a tool fits. Without `types` it is for every type with one of its stages. */
const fits = {
  types: owns.exactOptional(),
  stages: owns,
  /** The choices a record needs for it: any of these of a property, and one of every property. In `not` those it must not have. */
  filter: filterOf(z.union([choice, some(choice)])).exactOptional(),
  files: once(z.union([path, link, file])).exactOptional(),
};

const ofAnyType = {
  ...named,
  about: text,
  stages: owns,
  optional: owns.exactOptional(),
  approval: z.strictObject({
    by: some(z.enum(['person', 'agent'])),
    open_results: z.enum(['allowed', 'block']),
  }),
};
/** A finer type of asset, or a type of its own, which is then beside Epic, Task and Asset everywhere. */
const type = z.discriminatedUnion(
  'of',
  [
    z.strictObject({ ...ofAnyType, of: z.literal('asset') }),
    z.strictObject({
      ...ofAnyType,
      of: z.undefined().optional(),
      many: z.string('missing; add the plural name, such as Stories').regex(/\S/u, 'cannot be empty'),
      icon: anyIcon,
    }),
  ],
  'must be asset, or remove it',
);
const stage = z.strictObject({
  ...named,
  links: z.boolean().exactOptional(),
  goal: text,
  done: text,
  holds: z.enum(['one', 'several']),
  requires: some(anyWord).exactOptional(),
  /** Nobody approves it. Somebody moves it by hand. */
  approval: z.null('must be null, or remove it').exactOptional(),
});
const METHODS = ['automatic', 'assisted', 'manual'] as const;
const validation = z.strictObject({
  ...named,
  ...fits,
  proves: text,
  on: some(z.enum(['whole', 'part'])),
  method: z.enum(METHODS, {
    error: ({ input }) => (input === undefined ? 'missing; add automatic, assisted, or manual' : undefined),
  }),
  tools: owns.exactOptional(),
  required: z.boolean(),
  evidence: z.boolean(),
  /** What a result is about: the files of its own step, or also those of every earlier one. Without it, it is all of them. */
  looks_at: z.enum(['step', 'below']).exactOptional(),
});
const tool = z.strictObject({
  ...named,
  ...fits,
  use: text,
  run: command,
  /** What starts it when it has to decide an automatic validation, with a question after it. Without it, it can't answer. */
  validate: command.exactOptional(),
  /** What to write after its ID, for whoever starts it. */
  args: text.exactOptional(),
});
/** Each of these can be left out. */
export const forWork = {
  types: z.array(type).exactOptional(),
  stages: z.array(stage).exactOptional(),
  validations: z.array(validation).exactOptional(),
  tools: z.array(tool).exactOptional(),
  file_properties: z.array(fileProperty).exactOptional(),
  /** JSON Schemas for fields of its own. */
  data: z
    .strictObject({
      asset: anything.exactOptional(),
      step: anything.exactOptional(),
      result: anything.exactOptional(),
      review: anything.exactOptional(),
    })
    .exactOptional(),
};
type Said = z.infer<z.ZodObject<typeof forWork>>;

/** With every list, and with the types that everything fits. */
type Fitting<Of extends { readonly types?: unknown }> = Omit<Of, 'types'> & { readonly types: readonly string[] };
export interface ForWork extends Pick<Said, 'file_properties' | 'data'> {
  readonly id: string;
  readonly name: string;
  readonly types: readonly z.infer<typeof type>[];
  readonly stages: readonly z.infer<typeof stage>[];
  readonly validations: readonly Fitting<z.infer<typeof validation>>[];
  readonly tools: readonly Fitting<z.infer<typeof tool>>[];
  readonly properties: readonly ChoiceProperty[];
}

export function broughtForWork({
  id,
  name,
  properties,
  choices,
  ...said
}: Said & Parameters<typeof askableIn>[2] & { readonly id: string; readonly name: string }): ForWork {
  const { types = [], stages = [], validations = [], tools = [] } = said;
  const { file_properties, data } = said;
  const withStage = (wanted: readonly string[]) =>
    types.filter((its) => its.stages.some((one) => wanted.includes(one))).map(({ id: own }) => own);
  return {
    id,
    name,
    types,
    stages,
    validations: validations.map((one) => Object.assign({ types: withStage(one.stages) }, one)),
    tools: tools.map((one) => Object.assign({ types: withStage(one.stages) }, one)),
    properties: askableIn(id, types, { ...(properties && { properties }), ...(choices && { choices }) }),
    ...(file_properties && { file_properties }),
    ...(data && { data }),
  };
}
