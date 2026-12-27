/** Makes the types of what the rules take from the JSON schemas. `npm run formats` writes them to src/backend/rules/formats.ts. */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { format } from 'oxfmt';
import STYLE from '#.oxfmtrc.json' with { type: 'json' };

interface Schema {
  $ref?: string;
  const?: unknown;
  enum?: unknown[];
  type?: string | string[];
  items?: Schema;
  minItems?: number;
  maxItems?: number;
  properties?: Record<string, Schema>;
  required?: string[];
  additionalProperties?: boolean | Schema;
  allOf?: Schema[];
  anyOf?: Schema[];
  oneOf?: Schema[];
  then?: Schema;
  else?: Schema;
}

const FOLDER = join(import.meta.dirname, '../src/backend/rules/schema');
const SUFFIX = '.schema.json';

const names = readdirSync(FOLDER)
  .map((file) => file.replace(SUFFIX, ''))
  .toSorted();
const schemas = new Map(
  names.map((name) => [name, JSON.parse(readFileSync(join(FOLDER, name + SUFFIX), 'utf8')) as Schema]),
);

const union = (types: string[]) => [...new Set(types)].join(' | ');

/** The type a schema describes. `home` is the file it is in, which a reference without a file name means. */
function typeOf(schema: Schema, home: string): string {
  if (schema.$ref !== undefined) return typeAt(schema.$ref, home);
  if (schema.allOf?.[0]) return typeOf(schema.allOf[0], home); // the others only narrow it down
  if ('const' in schema) return JSON.stringify(schema.const);
  if (schema.enum) return union(schema.enum.map((value) => JSON.stringify(value)));
  if (Array.isArray(schema.type)) return union(schema.type.map((type) => typeOf({ ...schema, type }, home)));
  const choices = schema.oneOf ?? schema.anyOf ?? [schema.then, schema.else].filter((one) => one !== undefined);
  switch (schema.type) {
    case undefined:
      if (choices.length === 0) throw new Error(`${home}: cannot tell the type of ${JSON.stringify(schema)}`);
      return union(choices.map((one) => typeOf(one, home)));
    case 'array':
      return listOf(schema, home);
    case 'object':
      return objectOf(schema, home);
    case 'integer':
      return 'number';
    default:
      return schema.type;
  }
}

function typeAt(reference: string, home: string): string {
  const [file = '', path] = reference.split('#');
  const name = file.replace(SUFFIX, '') || home;
  if (path === undefined) return `Formats['${name}']`;
  let found: unknown = schemas.get(name);
  for (const key of path.split('/').slice(1)) found = (found as Record<string, unknown>)[key];
  return typeOf(found as Schema, name);
}

function listOf({ items, minItems, maxItems }: Schema, home: string): string {
  if (!items) return 'readonly unknown[]';
  const item = typeOf(items, home);
  if (minItems !== undefined && minItems === maxItems)
    return `readonly [${Array.from({ length: minItems }, () => item).join(', ')}]`;
  return `readonly (${item})[]`;
}

function objectOf({ properties, required = [], additionalProperties }: Schema, home: string): string {
  if (!properties) {
    const value = typeof additionalProperties === 'object' ? typeOf(additionalProperties, home) : 'unknown';
    return `Readonly<Record<string, ${value}>>`;
  }
  const rows = Object.entries(properties).map(
    ([key, value]) => `'${key}'${required.includes(key) ? '' : '?'}: ${typeOf(value, home)};`,
  );
  return `Readonly<{ ${rows.join(' ')} }>`;
}

/** The whole file, so a test can say when it is no longer what the schemas say. */
export async function formats(): Promise<string> {
  const rows = [...schemas].map(([name, schema]) => `'${name}': ${typeOf(schema, name)};`);
  const { code } = await format('formats.ts', `export interface Formats { ${rows.join(' ')} }`, STYLE);
  return `// Made from the schemas by scripts/formats.ts. Change those, then run \`npm run formats\`.\n${code}`;
}
