/** What a file says about where the value of a property comes from, in the `types` of that property. */
import { z } from 'zod';
import { definitions, type ValueFrom } from '#backend/rules/definitions.ts';
import { eitherOf } from '#backend/rules/lists.ts';
import { filterOf } from './filter.ts';
import { isWhole } from '#backend/rules/whole-ids.ts';
import { ALL_WORK } from '#backend/rules/work.ts';
import { anyWord, whole } from './pieces.ts';
import { inWords, reasons } from './reasons.ts';

const choice = z.union([z.string(), z.boolean()]);
const filter = filterOf(z.union([choice, z.array(choice).min(1)]));
const looks = {
  by: anyWord.exactOptional(),
  through: anyWord.exactOptional(),
  in: z.enum(['steps', 'comments']).exactOptional(),
  filter: filter.exactOptional(),
};
type Looks = z.output<z.ZodObject<typeof looks>>;

const isOneWay = ({ by, through, in: held }: Looks) =>
  [by, through, held].filter((one) => one !== undefined).length === 1;
const ONE_WAY = 'use exactly one of by, through, or in';

const WAYS = {
  count: z.strictObject(looks).refine(isOneWay, ONE_WAY),
  share: z.strictObject({ ...looks, done: filter, property: anyWord.exactOptional() }).refine(isOneWay, ONE_WAY),
  values: z.strictObject({ ...looks, property: anyWord }).refine(isOneWay, ONE_WAY),
};
const NONE = `use "saved", "itself", or an object with ${eitherOf(Object.keys(WAYS))}`;

type From = { readonly from: ValueFrom } | { readonly why: string };

function valueFrom(said: unknown): From {
  if (said === 'saved' || said === 'itself') return { from: said };
  const way = Object.entries(WAYS).find(([one]) => typeof said === 'object' && said !== null && one in said);
  if (way === undefined) return { why: NONE };
  const { data, error } = z.strictObject(Object.fromEntries([way])).safeParse(said, { error: inWords });
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- it has exactly this way, which TypeScript can't tell
  return data ? { from: data as unknown as ValueFrom } : { why: reasons(error).split('\n')[0] ?? NONE };
}

/** Nothing names a validation or a tool, and neither names a record, so there is nothing to work out anything from. */
const WITHOUT = new Set(definitions.types.filter(({ document }) => document).map(({ id }) => id));
const TYPES = definitions.types.map(({ id }) => id).filter((id) => !WITHOUT.has(id));
/** An event has no file that somebody could change. */
const SAVED = [
  ALL_WORK,
  ...definitions.types.filter(({ id, happened }) => TYPES.includes(id) && !happened).map(({ id }) => id),
];

function typeFrom(type: string, said: unknown): From {
  if (WITHOUT.has(type))
    return { why: `no record references a ${type}, so nothing can be calculated for it. Remove it` };
  if (![ALL_WORK, ...TYPES].includes(type) && !whole.safeParse(type).success)
    return { why: `unknown type. Use ${eitherOf([ALL_WORK, ...TYPES, 'EXTENSION/ID if it comes from an extension'])}` };
  const found = valueFrom(said);
  return 'from' in found && found.from === 'saved' && !isWhole(type) && !SAVED.includes(type)
    ? {
        why: `only ${new Intl.ListFormat('en-US').format(SAVED)} can have saved values. Calculate the value or remove this type`,
      }
    : found;
}

/**
 * Where the values of each type of record come from, and what is wrong with the first of the others. A file can say anything
 * there, and only that property is wrong then.
 */
export function typesIn(types: Readonly<Record<string, unknown>>) {
  const from: Record<string, ValueFrom> = {};
  let why: string | undefined;
  for (const [type, said] of Object.entries(types)) {
    const found = typeFrom(type, said);
    if ('from' in found) from[type] = found.from;
    else why ??= `types.${type}: ${found.why}`;
  }
  return { from, why };
}
