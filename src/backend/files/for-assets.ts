/** What an extension says about assets, in the lists at the top of its `extension.json`. */
import { z } from 'zod';
import { chosenIcon } from '#calls/shapes/icons.ts';
import { anything, file, link, path, text, ownWord, word } from './pieces.ts';
import { fileProperty } from './property.ts';
import { command } from './run.ts';

const isOnce = (all: readonly unknown[]) => new Set(all.map((one) => JSON.stringify(one))).size === all.length;
const once = <Of extends z.ZodType>(one: Of) => z.array(one).refine(isOnce, 'contains duplicate values');
const some = <Of extends z.ZodType>(one: Of) => z.array(one).min(1).refine(isOnce, 'contains duplicate values');
/** The IDs of some of its own stages, asset types, tags or tag groups. */
const owns = some(ownWord);
const named = { id: word, name: text };
/** What a validation or a tool fits. Without `types` it is for every asset type with one of its stages. */
const fits = {
  types: owns.exactOptional(),
  stages: owns,
  tags: owns.exactOptional(),
  files: once(z.union([path, link, file])).exactOptional(),
};

const assetType = z.strictObject({
  ...named,
  about: text,
  stages: owns,
  optional: owns.exactOptional(),
  approval: z.strictObject({
    by: some(z.enum(['person', 'agent'])),
    open_results: z.enum(['allowed', 'block']),
  }),
});
const stage = z.strictObject({
  ...named,
  links: z.boolean().exactOptional(),
  goal: text,
  done: text,
  holds: z.enum(['one', 'several']),
  requires: owns.exactOptional(),
});
const validation = z.strictObject({
  ...named,
  ...fits,
  proves: text,
  on: some(z.enum(['whole', 'part'])),
  required: z.boolean(),
  evidence: z.boolean(),
});
const tool = z.strictObject({
  ...named,
  ...fits,
  use: text,
  run: command,
  /** What to write after its ID, for whoever starts it. */
  args: text.exactOptional(),
});
/** Without `types` it is for every asset type of the extension. */
const tag = z.strictObject({ ...named, about: text, types: owns.exactOptional(), group: ownWord.exactOptional() });
const tagGroup = z.strictObject({
  ...named,
  about: text,
  icon: chosenIcon.exactOptional(),
  several: z.boolean().exactOptional(),
});

/** Each of these can be left out. */
export const forAssets = {
  asset_types: z.array(assetType).exactOptional(),
  stages: z.array(stage).exactOptional(),
  validations: z.array(validation).exactOptional(),
  tools: z.array(tool).exactOptional(),
  tags: z.array(tag).exactOptional(),
  tag_groups: z.array(tagGroup).exactOptional(),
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
type Said = z.infer<z.ZodObject<typeof forAssets>>;

/** With every list, and with the asset types that everything fits. */
type Fitting<Of extends { readonly types?: unknown }> = Omit<Of, 'types'> & { readonly types: readonly string[] };
export interface ForAssets extends Pick<Said, 'tag_groups' | 'file_properties' | 'data'> {
  readonly id: string;
  readonly name: string;
  readonly asset_types: readonly z.infer<typeof assetType>[];
  readonly stages: readonly z.infer<typeof stage>[];
  readonly validations: readonly Fitting<z.infer<typeof validation>>[];
  readonly tools: readonly Fitting<z.infer<typeof tool>>[];
  readonly tags: readonly Fitting<z.infer<typeof tag>>[];
}

export function broughtForAssets({
  id,
  name,
  ...said
}: Said & { readonly id: string; readonly name: string }): ForAssets {
  const { asset_types: types = [], stages = [], validations = [], tools = [], tags = [] } = said;
  const { tag_groups, file_properties, data } = said;
  const withStage = (wanted: readonly string[]) =>
    types.filter((type) => type.stages.some((one) => wanted.includes(one))).map((type) => type.id);
  const every = types.map((type) => type.id);
  return {
    id,
    name,
    asset_types: types,
    stages,
    validations: validations.map((one) => Object.assign({ types: withStage(one.stages) }, one)),
    tools: tools.map((one) => Object.assign({ types: withStage(one.stages) }, one)),
    tags: tags.map((one) => Object.assign({ types: every }, one)),
    ...(tag_groups && { tag_groups }),
    ...(file_properties && { file_properties }),
    ...(data && { data }),
  };
}
