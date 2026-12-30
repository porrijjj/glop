/** What somebody says about a file, the way it is saved. */
import type { z } from 'zod';
import { licenseCopies } from '#backend/rules/info.ts';
import { listedWithStaged, pathIn } from './staged-files.ts';
import type { Files } from './attach.ts';
import type { Change } from './change.ts';
import type { CurrentStaged } from './current.ts';
import { pathBelow } from './from-below.ts';
import type { kept } from './pieces.ts';
import type { SavedStaged } from './read.ts';

/** All that can be said about a file. */
type Info = Omit<z.infer<typeof kept>, 'path' | 'sha256'>;
type Origin = NonNullable<Info['tools']>[number];

/** The same, with files by a path from the folder of the record or of the project. */
interface Told extends Omit<Origin, 'path'> {
  readonly file?: string;
}
export interface ToldInfo extends Omit<Info, 'sources' | 'tools'> {
  readonly sources?: 'none' | readonly Told[];
  readonly tools?: readonly Told[];
}

/** The record whose files somebody says something about. */
interface Its extends Pick<CurrentStaged, 'work' | 'ever'> {
  readonly saved: SavedStaged;
}

/** The path of a source or a tool. An earlier file of the record can be gone by now, and any other has to be there. */
function namedIn({ saved, work, ever }: Its, place: string, root: string): string {
  const start = `${saved.folder ?? ''}/`;
  const own = place.startsWith(start) ? place.slice(start.length) : place;
  const earlier = [place, own].find((path) => ever.paths.has(path));
  return earlier ?? pathBelow(saved, work, place, root) ?? pathIn(saved, place, root);
}

function infoOf(its: Its, { sources, tools, ...said }: ToldInfo, root: string): Info {
  const origin = ({ file, license, ...one }: Told): Origin => {
    const copy = license?.copy === undefined ? {} : { copy: pathIn(its.saved, license.copy, root) };
    return {
      ...one,
      ...(file !== undefined && { path: namedIn(its, file, root) }),
      ...(license && { license: { ...license, ...copy } }),
    };
  };
  return {
    ...said,
    ...(sources !== undefined && { sources: sources === 'none' ? sources : sources.map((one) => origin(one)) }),
    ...(tools && { tools: tools.map((one) => origin(one)) }),
  };
}

/** The files with this said about them, in place of all that was, and the copies of licenses that names. */
export function saying(
  its: Its,
  { files, supporting }: Files,
  told: ReadonlyMap<string, ToldInfo>,
  all: Change,
): { files: Files; copies: ReturnType<typeof listedWithStaged>[] } {
  const said = new Map(Array.from(told, ([called, info]) => [called, infoOf(its, info, all.root)]));
  const copies = Array.from(said, ([path, info]) => licenseCopies({ path, ...info })).flat();
  const main = files?.map((file) =>
    'link' in file
      ? { link: file.link, ...(said.get(file.link) ?? file) }
      : { ...(said.get(file.path) ?? file), path: file.path },
  );
  const others = supporting?.map((file) => ({ ...(said.get(file.path) ?? file), path: file.path }));
  return {
    files: { ...(main && { files: main }), ...(others && { supporting: others }) },
    copies: copies.map((copy) => listedWithStaged(its.saved, copy, all)),
  };
}
