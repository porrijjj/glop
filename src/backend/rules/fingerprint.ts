/** Says what the files of a step are, in one fingerprint. The same files always have the same one, whatever they are called. */
import { createHash } from 'node:crypto';
import { withoutLinks } from './files.ts';
import { byCharacter } from './lists.ts';
import type { ListedFile } from './shapes.ts';

/** `sha256` is missing while nobody knows what is in the file, and then it is like no other. */
type Listed = ListedFile & { readonly sha256?: string };
export interface FilesOfStep {
  readonly files?: readonly Listed[];
  /** Such as the working file that a main file was made from. */
  readonly supporting?: readonly Listed[];
}
type Origin = NonNullable<ListedFile['tools']>[number];

/** JSON with a space after each comma and colon, and with keys in order, so the same words always come out the same. */
function written(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(written).join(', ')}]`;
  if (typeof value !== 'object' || value === null) return JSON.stringify(value);
  const rows = Object.entries(value).toSorted(([a], [b]) => byCharacter(a, b));
  return `{${rows.map(([key, row]) => `${JSON.stringify(key)}: ${written(row)}`).join(', ')}}`;
}

/** A file with something else in place of each path in its sources and tools. */
function withOrigins<Of extends ListedFile>(file: Of, instead: (path: string) => string): Of {
  const origin = ({ path, license, ...rest }: Origin): Origin => ({
    ...rest,
    ...(path !== undefined && { path: instead(path) }),
    ...(license && { license: { ...license, ...(license.copy !== undefined && { copy: instead(license.copy) }) } }),
  });
  return {
    ...file,
    ...(Array.isArray(file.sources) && { sources: file.sources.map(origin) }),
    ...(file.tools && { tools: file.tools.map(origin) }),
  };
}

/** What a file is, with what is recorded about where it came from. A link has its address and name instead of its contents. */
function lineOf(file: Listed): string {
  const { name, sources, tools, properties } = file;
  const isLink = 'link' in file;
  const said = Object.entries({ ...(isLink && { name }), sources, tools, properties }).filter(
    ([, value]) => value !== undefined,
  );
  const what = isLink ? file.link : (file.sha256 ?? `? ${file.path}`);
  return said.length > 0 ? `${what} ${written(Object.fromEntries(said))}` : what;
}

/**
 * One line for each file, so one that only supports the others from now on is something else. A file that was made from
 * another one of these names it by what is in it, so both can be called something else.
 */
export function fingerprintOf({ files = [], supporting = [] }: FilesOfStep): string {
  const known = new Map(withoutLinks([...files, ...supporting]).map(({ path, sha256 }) => [path, sha256 ?? path]));
  const linesOf = (all: readonly Listed[]) =>
    all.map((file) => lineOf(withOrigins(file, (path) => known.get(path) ?? path))).toSorted(byCharacter);
  const lines = [...linesOf(files), ...linesOf(supporting).map((line) => `supporting ${line}`)];
  return createHash('sha256').update(lines.join('\n')).digest('hex');
}
