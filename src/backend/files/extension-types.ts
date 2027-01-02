/** The types of records that an extension brings, in the `types` of its `extension.json`. */
import { z } from 'zod';
import { aboveFor, aboveIn } from '#backend/rules/finer.ts';
import { eitherOf } from '#backend/rules/lists.ts';
import type { Above, TypeOfExtension } from '#backend/rules/types-of-extensions.ts';
import { extensionOf, ownId, wholeIn } from '#backend/rules/whole-ids.ts';
import { anyIcon } from './icon.ts';
import { anyWord, ownWord, some, text, word } from './pieces.ts';

/** The IDs of some of its own stages. */
const owns = some(ownWord);
const approval = z.strictObject({
  by: some(z.enum(['person', 'agent'])),
  open_results: z.enum(['allowed', 'block']),
});
const anyType = z.strictObject({
  id: word,
  name: text,
  about: text,
  /** The type with `subtype` that it is a finer one of, which another extension can bring. Without it, it is a type of its own. */
  of: anyWord.exactOptional(),
  many: z.string().regex(/\S/u, 'cannot be empty').exactOptional(),
  icon: anyIcon.exactOptional(),
  /** The property for its finer types. Each of its records is of one of those, and they have the stages. */
  subtype: z.strictObject({ id: ownWord, name: text }).exactOptional(),
  /** Each of its records has a folder of the project for its files. Without it, they are beside what the record says. */
  files: z.literal('project', 'must be project, or remove it').exactOptional(),
  /** The tab that each of its records that has it opens on: one of its own extension, or `EXTENSION/ID` for one of another. */
  opens: anyWord.exactOptional(),
  /** Without any, somebody moves each record by hand. */
  stages: owns.exactOptional(),
  optional: owns.exactOptional(),
  approval: approval.exactOptional(),
});
type SaidType = z.output<typeof anyType>;
type Issue = z.core.$ZodRawIssue;

/** Nobody can use a type without this, so it is as wrong as one without a name. */
const lacks = (field: keyof SaidType): Issue => ({
  code: 'invalid_type',
  expected: 'string',
  input: undefined,
  path: [field],
  ...(field === 'many' && { message: 'missing; add the plural name, such as Stories' }),
});
const missing = (said: SaidType, fields: readonly (keyof SaidType)[]): Issue[] =>
  fields.filter((field) => said[field] === undefined).map(lacks);

/** What a type of its own says, and a finer one has from the type it belongs to. */
const OF_ITS_OWN = ['many', 'icon', 'subtype', 'files', 'opens'] as const;
const whyNotFiner = (said: SaidType): Issue[] => {
  const keys = OF_ITS_OWN.filter((field) => said[field] !== undefined);
  return [
    ...missing(said, ['stages', 'approval']),
    ...(keys.length > 0 ? [{ code: 'unrecognized_keys' as const, keys: [...keys], input: said, path: [] }] : []),
  ];
};

const WITHOUT_STAGES = 'only for a type with stages; remove it or add stages';
function whyNotOwn(said: SaidType): Issue[] {
  const { stages, optional, approval: by, subtype, files } = said;
  const say = (field: keyof SaidType, message: string, isWrong: boolean): Issue[] =>
    isWrong ? [{ code: 'custom', input: said, path: [field], message }] : [];
  const needed = missing(said, ['many', 'icon']);
  if (subtype)
    return [
      ...needed,
      ...(['stages', 'optional', 'approval'] as const).flatMap((field) =>
        say(field, 'only for a type without a subtype; remove it', said[field] !== undefined),
      ),
    ];
  return [
    ...needed,
    ...say('approval', 'missing; a type with stages needs it', stages !== undefined && !by),
    ...say('approval', WITHOUT_STAGES, !stages && by !== undefined),
    ...say('optional', WITHOUT_STAGES, !stages && optional !== undefined),
    ...say('files', 'only for a type with stages or a subtype; remove it', !stages && files !== undefined),
  ];
}
/** A finer type of one that is there, or a type of its own. */
export const type = anyType.check(({ value, issues }) => {
  issues.push(...(value.of === undefined ? whyNotOwn(value) : whyNotFiner(value)));
});

/** None of a type that nobody knows, which whoever reads the extension refuses. */
export function typeFrom(extension: string, said: SaidType, all: readonly Above[]): TypeOfExtension[] {
  const { id, name, about, of, many, icon, subtype, files, opens, stages, optional, approval: by } = said;
  const its = { id, name, about };
  const staged = stages && by && { ...its, stages, approval: by, ...(optional && { optional }) };
  if (of !== undefined) {
    const above = aboveIn(extension, of, all);
    return above && staged ? [{ ...staged, of: above }] : [];
  }
  if (many === undefined || icon === undefined) return [];
  const own = { many, icon, ...(files && { files }), ...(opens !== undefined && { opens: wholeIn(extension, opens) }) };
  return [staged && !subtype ? { ...staged, ...own } : { ...its, ...own, ...(subtype && { subtype }) }];
}

interface Said {
  readonly id: string;
  readonly types?: readonly SaidType[] | undefined;
}
/** An extension that it needs, as far as anybody knows it. */
interface Other {
  readonly id: string;
  readonly forWork: { readonly id: string; readonly types: readonly TypeOfExtension[] } | undefined;
}
/** What its types can be finer ones of. `others` are the extensions that it needs. */
export const aboveOf = ({ id, types = [] }: Said, others: readonly Other[]): Above[] =>
  aboveFor([{ id, types }, ...others.flatMap(({ forWork: its }) => its ?? [])]);

/** One sentence for each of its types that is a finer one of something that can't have any. Without what a needed one is, nobody can tell. */
export function strangeTypes(
  said: Said,
  { needs, others }: { readonly needs: readonly { readonly id: string }[]; readonly others: readonly Other[] },
): string[] {
  const all = aboveOf(said, others);
  const isOpen = (of: string) =>
    needs.some(({ id }) => id === extensionOf(of)) && others.every(({ id }) => id !== extensionOf(of));
  return (said.types ?? []).flatMap(({ id, of }) => {
    if (of === undefined || isOpen(of) || aboveIn(said.id, of, all)) return [];
    const known = all.map((one) => (extensionOf(one.id) === said.id ? ownId(one.id) : one.id));
    const instead = known.length === 0 ? 'Add the extension with that type to needs' : `Use ${eitherOf(known)}`;
    return `Type ${id}: of cannot be ${of}. ${instead}, or remove of`;
  });
}
