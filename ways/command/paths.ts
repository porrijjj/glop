import { statSync } from 'node:fs';
import { isAbsolute, relative, resolve } from 'node:path';
import type { Options } from './options.ts';

/**
 * A file that is there, seen from the folder somebody is in, by its path from the folder of the project, or by its full one
 * when it lies outside. Anything else stays as they typed it, since a call also knows a file by less.
 */
function pathOf(typed: string, folder: string, root: string): string {
  const file = resolve(folder, typed);
  if (typed.includes('://') || statSync(file, { throwIfNoEntry: false })?.isFile() !== true)
    return typed.replaceAll('\\', '/');
  const inside = relative(root, file);
  const isInside = !isAbsolute(inside) && !/^\.\.(?:[\\/]|$)/u.test(inside);
  return (isInside ? inside : file).replaceAll('\\', '/');
}

/** What a call takes, with the path of every file as the call knows it. */
export function withPaths(
  takes: Readonly<Record<string, unknown>>,
  { words, named }: Options,
  { folder, root }: { readonly folder: string; readonly root: string },
): Record<string, unknown> {
  const all = [...words, ...named];
  const fieldsOf = (some: typeof all) => new Set(some.map(({ field }) => field));
  const paths = fieldsOf(all.filter(({ isPath }) => isPath));
  const byPath = fieldsOf(all.filter(({ isByPath }) => isByPath));
  const place = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(place);
    return typeof value === 'string' ? pathOf(value, folder, root) : value;
  };
  return Object.fromEntries(
    Object.entries(takes).map(([field, value]) => {
      if (byPath.has(field) && typeof value === 'object' && value !== null)
        return [
          field,
          Object.fromEntries(Object.entries(value).map(([name, one]) => [pathOf(name, folder, root), one])),
        ];
      return [field, paths.has(field) ? place(value) : value];
    }),
  );
}
