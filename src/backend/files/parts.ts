/** The parts a record has or had. */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, parse } from 'node:path';
import { isSameName, plain } from '#backend/rules/names.ts';
import * as formats from './formats.ts';
import { inWords } from '#calls/shapes/record-link.ts';
import { idFor } from './ids.ts';
import type { Change } from './change.ts';
import { saysIn } from './says.ts';
import { word } from './pieces.ts';
import { partAt, partsOf } from './places.ts';

/** By their IDs, also those that somebody removed. */
function everyPart(root: string, record: string): Map<string, formats.Part> {
  const folder = join(root, partsOf(record));
  const files = existsSync(folder) ? readdirSync(folder).filter((file) => file.endsWith('.json')) : [];
  return new Map(
    files.map((file) => {
      const says = readFileSync(join(folder, file), 'utf8');
      return [parse(file).name, saysIn(formats.part, `${partsOf(record)}/${file}`, says)];
    }),
  );
}

/**
 * The ID of a new part with this name. A removed one with that name comes back with all its files and reviews, and
 * one that got another name since is another part. Two branches give the same name the same ID, and two names never.
 */
export function partIdFor(root: string, record: string, name: string): string {
  const every = everyPart(root, record);
  const [before] = Array.from(every).find(([, one]) => isSameName(name, one.name)) ?? [];
  return before ?? newPartId(name, every);
}

/**
 * One that no other part has or had. People read it, so it comes from the name of the part. Where it can't say all of that,
 * such as one in Japanese, or another part has it, an ending does that always comes out the same for the same name.
 */
function newPartId(name: string, taken: Pick<ReadonlySet<string>, 'has'>): string {
  const [own, words] = [plain(name), inWords(name)];
  const isFree = (id: string) => !taken.has(id) && word.safeParse(id).success;
  if (own.replaceAll(' ', '-') === words && isFree(words)) return words;
  for (let n = 1; ; n += 1) {
    const id = `${words || 'part'}-${idFor(own, String(n))}`;
    if (isFree(id)) return id;
  }
}

/** Saves one with this ID, whether the record has it, had it or never did. */
export function putPart(all: Change, record: string, id: string, part: formats.Part): void {
  const place = partAt(record, id);
  if (everyPart(all.root, record).has(id)) all.edit(formats.part, place, () => part);
  else all.add(formats.part, place, part);
}
