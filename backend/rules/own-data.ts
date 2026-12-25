/** The fields an area adds to its assets, steps, results and reviews. It says with a JSON Schema what they have to be. */
import { Ajv2020, type ValidateFunction } from 'ajv/dist/2020.js';
import type { Area } from './shapes.ts';

type Schemas = NonNullable<Area['data']>;
type Schema = NonNullable<Schemas[keyof Schemas]>;

interface Read {
  readonly check?: ValidateFunction;
  /** Why nobody can use it. */
  readonly why?: string;
}
/** A schema takes much longer to read than to use. */
const known = new WeakMap<Schema, Read>();

/** Reads every schema by itself, so two areas can give theirs the same name. */
function readSchema(schema: Schema): Read {
  const ajv = new Ajv2020({ strict: false, allErrors: true, validateFormats: false, logger: false });
  try {
    return { check: ajv.compile(schema) };
  } catch (error) {
    return { why: error instanceof Error ? error.message : String(error) };
  }
}

function read(schema: Schema): Read {
  const found = known.get(schema) ?? readSchema(schema);
  known.set(schema, found);
  return found;
}

const KINDS = ['asset', 'step', 'result', 'review'] as const;

export const schemaProblems = ({ data = {} }: Area): string[] =>
  KINDS.flatMap((kind) => {
    const { why } = data[kind] ? read(data[kind]) : {};
    return why === undefined ? [] : [`Invalid ${kind} data schema: ${why}`];
  });

/** What is wrong with these fields of an asset, a step, a result or a review. Having none is the same as an empty object. */
export function dataProblems(
  { data: schemas = {} }: Area,
  kind: (typeof KINDS)[number],
  { data }: { readonly data?: unknown },
  place: string,
): string[] {
  const schema = schemas[kind];
  if (!schema) return data === undefined ? [] : [`${place}: area does not allow ${kind} data`];
  const { check } = read(schema);
  if (!check || check(data ?? {})) return [];
  // An error of a choice only repeats those of what was chosen
  const own = (check.errors ?? []).filter(({ keyword }) => keyword !== 'if');
  return own.map(({ instancePath, message = '', keyword, params }) => {
    const field = instancePath.replaceAll('/', '.');
    const extra = keyword === 'additionalProperties' ? `: ${String(params['additionalProperty'])}` : '';
    return `${place}: data${field} ${message}${extra}`;
  });
}
