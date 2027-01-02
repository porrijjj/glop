/** What somebody says about a file, the way it is saved. */
import type { z } from 'zod';
import { withoutLinks } from '#backend/rules/files.ts';
import { licenseCopies } from '#backend/rules/info.ts';
import { listedWithStaged, pathIn } from './staged-files.ts';
import type { Files } from './attach.ts';
import type { Change } from './change.ts';
import { WITH_PROGRAM } from './edition.ts';
import { needEdition } from './need-edition.ts';
import { fileUsed, type Its, ownListed } from './from-used.ts';
import type { kept } from './pieces.ts';

/** All that can be said about a file. */
type Info = Omit<z.infer<typeof kept>, 'path' | 'sha256' | 'program'>;
type Placed = NonNullable<Files['supporting']>[number];
type Origin = NonNullable<Info['tools']>[number];

/** The same, with files by a path from the folder of the record or of the project. */
interface Told extends Omit<Origin, 'path'> {
  readonly file?: string;
}
export interface ToldInfo extends Omit<Info, 'sources' | 'tools'> {
  readonly sources?: 'none' | readonly Told[];
  readonly tools?: readonly Told[];
}

/** What somebody can name beyond what the record has. */
interface Naming extends Pick<Change, 'root' | 'known'> {
  /** The paths of the files that they attach. */
  readonly attached: readonly string[];
}

/** The path of a source or a tool. An earlier file of the record can be gone by now, and any other has to be there. */
const namedIn = (its: Its, place: string, all: Naming): string =>
  ownListed(its, place, all.attached) ?? fileUsed(its, place) ?? pathIn(its.saved, place, all);

function infoOf(its: Its, { sources, tools, ...said }: ToldInfo, all: Naming): Info {
  const origin = ({ file, license, ...one }: Told): Origin => {
    const copy = license?.copy === undefined ? {} : { copy: pathIn(its.saved, license.copy, all) };
    return {
      ...one,
      ...(file !== undefined && { path: namedIn(its, file, all) }),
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
  const placed = withoutLinks([...(files ?? []), ...(supporting ?? [])]);
  if (placed.some(({ program }) => program !== undefined)) needEdition(all, WITH_PROGRAM);
  const attached = placed.map(({ path }) => path);
  const naming = { root: all.root, known: all.known, attached };
  const said = new Map(Array.from(told, ([called, info]) => [called, infoOf(its, info, naming)]));
  const copies = Array.from(said, ([path, info]) => licenseCopies({ path, ...info })).flat();
  /** What opens it isn't said about it, so that stays. */
  const toldOf = (file: Placed) => ({
    ...(said.get(file.path) ?? file),
    path: file.path,
    ...(file.program !== undefined && { program: file.program }),
  });
  const main = files?.map((file) =>
    'link' in file ? { link: file.link, ...(said.get(file.link) ?? file) } : toldOf(file),
  );
  const others = supporting?.map(toldOf);
  return {
    files: { ...(main && { files: main }), ...(others && { supporting: others }) },
    copies: copies.map((copy) => listedWithStaged(its.saved, copy, all)),
  };
}
