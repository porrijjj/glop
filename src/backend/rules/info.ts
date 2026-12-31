/** What is written with a file about where it came from: its sources, tools and properties. */
import { addressOf, withoutLinks } from './files.ts';
import { together, walk } from './graph.ts';
import { joined } from './lists.ts';
import { fits, quoted, whyNoValue } from './properties.ts';
import type { ListedFile, Property } from './shapes.ts';

/** Its sources can also be "none", which says that somebody looked and there are none. */
export const originsOf = ({ sources = [], tools = [] }: ListedFile) => [
  ...(sources === 'none' ? [] : sources),
  ...tools,
];

/** The files it was made from or with. */
export const pathsIn = (file: ListedFile) => originsOf(file).flatMap((origin) => origin.path ?? []);

/** The saved copies of licenses a file needs. */
export const licenseCopies = (file: ListedFile): string[] =>
  originsOf(file).flatMap((origin) => origin.license?.copy ?? []);

/** Whose files these are, and which properties they can have. */
interface Owner {
  /** One word for what they are of, such as task. */
  readonly kind: string;
  readonly definedBy: string;
  readonly properties: readonly Property[];
}

/** `place` says where a file is listed, for whoever has to correct it. */
export interface Place {
  readonly place: string;
  readonly file: ListedFile;
}

function originProblems({ place, file }: Place, known: ReadonlySet<string>, kind: string): string[] {
  const own = addressOf(file);
  return pathsIn(file).flatMap((path) => {
    if (path === own) return `${place}: ${own} cannot list itself as a source or tool, so remove that path`;
    if (known.has(path)) return [];
    return `${place}: ${own} references ${path}, which is not a file of this ${kind}, so name a file of this ${kind} or use link for something outside`;
  });
}

function valueProblems({ place, file }: Place, { definedBy, properties }: Owner): string[] {
  const at = `${place}: ${addressOf(file)} has`;
  return Object.entries(file.properties ?? {}).flatMap(([id, value]) => {
    if (properties.length === 0) return `${at} file property ${id}, which ${definedBy} does not define, so remove it`;
    const property = properties.find((one) => one.id === id);
    if (!property)
      return `${at} unknown file property ${id}, so use ${joined(properties.map((one) => one.id))} or remove it`;
    if (fits(property, value)) return [];
    return property.kind === 'choice'
      ? `${place}: ${addressOf(file)}: ${whyNoValue(property, value)}`
      : `${at} ${property.name} ${quoted(value)}, which is not a valid ${property.kind} value`;
  });
}

/** A file listed twice, such as evidence that was also attached, needs its sources and tools only once. */
function pathsByFile(places: readonly Place[]): Map<string, string[]> {
  const known = new Map<string, Pick<ListedFile, 'sources' | 'tools'>>();
  for (const { file } of places) if (!('link' in file)) known.set(file.path, { ...file, ...known.get(file.path) });
  return new Map([...known].map(([path, file]) => [path, pathsIn({ path, ...file }).filter((to) => to !== path)]));
}

/** Every loop that one of the files in `some` is in, or that shares a file with such a one. */
function loopProblems(some: readonly Place[], all: readonly Place[]): string[] {
  const paths = pathsByFile(all);
  const own = new Set(some.map(({ file }) => addressOf(file)));
  const reached = new Set(
    together(paths)
      .filter((group) => group.some((path) => own.has(path)))
      .flat(),
  );
  return walk(paths)
    .loops.filter(([path = '']) => reached.has(path))
    .map(([path = '', ...others]) => {
      const place = all.find(({ file }) => addressOf(file) === path)?.place ?? '';
      return `${place}: ${path} references itself through ${others.join(' -> ')}, so remove the loop in its sources or tools`;
    });
}

export const pathsOf = (places: readonly Place[]): ReadonlySet<string> =>
  new Set(withoutLinks(places.map(({ file }) => file)).map((file) => file.path));

/**
 * What is wrong with the sources, tools and properties of files that are listed together. They are made from each other, or
 * from others that are `known`. `all` are these and the others that a loop can lead through. Nothing here judges a license.
 */
export function infoProblems(
  places: readonly Place[],
  owner: Owner,
  known = pathsOf(places),
  all: readonly Place[] = places,
): string[] {
  const each = places.flatMap((place) => [...originProblems(place, known, owner.kind), ...valueProblems(place, owner)]);
  return [...new Set([...each, ...loopProblems(places, all)])];
}
