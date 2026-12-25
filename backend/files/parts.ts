/** The parts an asset has or had. */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, parse } from 'node:path';
import * as formats from './formats.ts';
import { inWords } from './ids.ts';
import { read } from './json.ts';
import { word } from './pieces.ts';
import { partsOf } from './places.ts';

/** By their IDs, also those that somebody removed. */
export function everyPart(root: string, record: string): Map<string, formats.Part> {
  const folder = join(root, partsOf(record));
  const files = existsSync(folder) ? readdirSync(folder).filter((file) => file.endsWith('.json')) : [];
  return new Map(
    files.map((file) => [parse(file).name, read(formats.part, readFileSync(join(folder, file), 'utf8'), () => {})]),
  );
}

/** One that no other part has or had. People read it, so it comes from the name of the part. */
export function newPartId(name: string, taken: Pick<ReadonlySet<string>, 'has'>): string {
  const own = inWords(name) || 'part'; // such as a name in Japanese
  for (let n = 1; ; n += 1) {
    const id = n === 1 ? own : `${own}-${n}`;
    if (!taken.has(id) && word.safeParse(id).success) return id;
  }
}
