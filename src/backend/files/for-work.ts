/** What an extension says about records with stages, in the lists at the top of its `extension.json`. */
import { z } from 'zod';
import type { ChoiceProperty, TypeOfExtension } from '#backend/rules/shapes.ts';
import { recordsIn, withTypes } from '#backend/rules/staged-type.ts';
import { namedBy, type Others } from '#backend/rules/with-others.ts';
import { filterOf } from './filter.ts';
import { anyIcon } from './icon.ts';
import { anything, anyWord, file, link, path, text, ownWord, whole, word } from './pieces.ts';
import { askableIn, type Declares, type Declaring } from './more-choices.ts';
import { fileProperty } from './property.ts';
import { command } from './run.ts';

const isOnce = (all: readonly unknown[]) => new Set(all.map((one) => JSON.stringify(one))).size === all.length;
const once = <Of extends z.ZodType>(one: Of) => z.array(one).refine(isOnce, 'contains duplicate values');
const some = <Of extends z.ZodType>(one: Of) => z.array(one).min(1).refine(isOnce, 'contains duplicate values');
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

const described = { ...named, about: text };
const approval = z.strictObject({
  by: some(z.enum(['person', 'agent'])),
  open_results: z.enum(['allowed', 'block']),
});
/** A finer type of asset, or a type of its own, which is then beside Epic, Task and Asset everywhere. */
const type = z.discriminatedUnion(
  'of',
  [
    z.strictObject({ ...described, of: z.literal('asset'), stages: owns, optional: owns.exactOptional(), approval }),
    z
      .strictObject({
        ...described,
        of: z.undefined().optional(),
        many: z.string('missing; add the plural name, such as Stories').regex(/\S/u, 'cannot be empty'),
        icon: anyIcon,
        /** Without any, somebody moves each record by hand, as a task. */
        stages: owns.exactOptional(),
        optional: owns.exactOptional(),
        approval: approval.exactOptional(),
      })
      .check(({ value: { stages, optional, approval: by }, issues }) => {
        const say = (called: string, message: string) =>
          issues.push({ code: 'custom', input: undefined, path: [called], message });
        if (stages && !by) say('approval', 'missing; a type with stages needs it');
        if (!stages && by) say('approval', 'only for a type with stages; remove it or add stages');
        if (!stages && optional) say('optional', 'only for a type with stages; remove it or add stages');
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
  readonly types: readonly TypeOfExtension[];
  readonly stages: readonly z.infer<typeof stage>[];
  readonly validations: readonly Fitting<z.infer<typeof validation>>[];
  readonly tools: readonly Fitting<z.infer<typeof tool>>[];
  readonly properties: readonly ChoiceProperty[];
  /** The types and stages of other extensions that its validations and tools are for. */
  readonly others: Others;
}

function typeFrom(said: z.infer<typeof type>): TypeOfExtension {
  if (said.of !== undefined) return said;
  const { stages, optional, approval: by, ...its } = said;
  return stages && by ? { ...its, stages, ...(optional && { optional }), approval: by } : its;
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
  const types = (said.types ?? []).map(typeFrom);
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
