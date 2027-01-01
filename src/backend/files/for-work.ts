/** What an extension says about records with stages, in the lists at the top of its `extension.json`. */
import { z } from 'zod';
import type { ChoiceProperty, Extension } from '#backend/rules/shapes.ts';
import { recordsIn, withTypes } from '#backend/rules/staged-type.ts';
import { namedBy, type Others } from '#backend/rules/with-others.ts';
import { filterOf } from './filter.ts';
import { aboveOf, type, typeFrom } from './extension-types.ts';
import { anything, anyWord, file, link, once, path, some, text, ownWord, whole, word } from './pieces.ts';
import { askableIn, type Declares, type Declaring } from './more-choices.ts';
import { fileProperty } from './property.ts';
import { command } from './run.ts';

/** The IDs of some of its own stages or types. */
const owns = some(ownWord);
/** The same, or those of an extension that it needs. */
const anys = some(anyWord);
const named = { id: word, name: text };
const choice = z.string();
/**
 * What a validation or a tool fits, by the IDs that its file has for types and stages. Without `types` it is for every type with
 * one of its stages.
 */
const fitting = (ids: typeof anys) => ({
  types: ids.exactOptional(),
  stages: ids,
  /** The choices a record needs for it: any of these of a property, and one of every property. In `not` those it must not have. */
  filter: filterOf(z.union([choice, some(choice)])).exactOptional(),
  files: once(z.union([path, link, file])).exactOptional(),
});
const fits = fitting(anys);

const stage = z.strictObject({
  ...named,
  links: z.boolean().exactOptional(),
  goal: text,
  done: text,
  holds: z.enum(['one', 'several']),
  file_types: some(anyWord).exactOptional(),
  requires: some(anyWord).exactOptional(),
  /** A part begins it only once the whole is done with the stage that it goes on from itself. */
  parts_wait_for: z.literal('whole', 'must be whole, or remove it').exactOptional(),
  /** Nobody approves it. Somebody moves it by hand. */
  approval: z.null('must be null, or remove it').exactOptional(),
});
const METHODS = ['automatic', 'assisted', 'manual'] as const;
/** What a validation is about, and how somebody decides it. */
const deciding = {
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
};
const validation = z.strictObject({ ...named, ...fits, ...deciding });
/** One of a project. It names the types and stages of every extension by their whole IDs. */
export const ownValidation = z.strictObject({ ...named, ...fitting(some(whole)), ...deciding });
/** What a tool does, and what starts it. */
const starting = {
  use: text,
  run: command,
  /** What starts it when it has to decide an automatic validation, with a question after it. Without it, it can't answer. */
  validate: command.exactOptional(),
  /** What to write after its ID, for whoever starts it. */
  args: text.exactOptional(),
};
const tool = z.strictObject({ ...named, ...fits, ...starting });
export const ownTool = z.strictObject({ ...named, ...fitting(some(whole)), ...starting });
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
      record: anything.exactOptional(),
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
  readonly types: Extension['types'];
  readonly stages: readonly z.infer<typeof stage>[];
  readonly validations: readonly Fitting<z.infer<typeof validation>>[];
  readonly tools: readonly Fitting<z.infer<typeof tool>>[];
  readonly properties: readonly ChoiceProperty[];
  /** The types and stages of other extensions that its validations and tools are for. */
  readonly others: Others;
}

/** `others` are the extensions that it needs. */
export function broughtForWork(
  {
    id,
    name,
    properties = [],
    choices = [],
    ...said
  }: Said & Declares & { readonly id: string; readonly name: string },
  others: readonly (Declaring & { readonly forWork: ForWork | undefined })[],
): ForWork {
  const { stages = [], validations = [], tools = [] } = said;
  const above = aboveOf({ id, ...said }, others);
  const types = (said.types ?? []).flatMap((one) => typeFrom(id, one, above));
  const { file_properties, data } = said;
  const ofOthers = namedBy(
    [...validations, ...tools],
    others.flatMap(({ forWork: its }) => its ?? []),
  );
  const all = [...types, ...ofOthers.types];
  const records = [...new Set(recordsIn({ id, types: all }).map(({ type: one }) => one))];
  return {
    id,
    name,
    types,
    stages,
    validations: withTypes(all, validations),
    tools: withTypes(all, tools),
    properties: askableIn(records, { id, properties, choices }, others),
    others: ofOthers,
    ...(file_properties && { file_properties }),
    ...(data && { data }),
  };
}
