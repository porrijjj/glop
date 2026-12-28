/** What somebody says about a file, the way it is saved. */
import type { z } from 'zod';
import { licenseCopies } from '#backend/rules/info.ts';
import { listedWithStaged, pathIn } from './staged-files.ts';
import type { Change } from './change.ts';
import type { CurrentStaged } from './current.ts';
import type { Made } from './hand-in.ts';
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

/** The path of a source or a tool. An `earlier` file of the record can be gone by now, and any other has to be there. */
function namedIn(saved: SavedStaged, place: string, root: string, earlier: ReadonlySet<string>): string {
  const start = `${saved.folder ?? ''}/`;
  const own = place.startsWith(start) ? place.slice(start.length) : place;
  return [place, own].find((path) => earlier.has(path)) ?? pathIn(saved, place, root);
}

function infoOf(
  saved: SavedStaged,
  { sources, tools, ...said }: ToldInfo,
  root: string,
  earlier: ReadonlySet<string>,
): Info {
  const origin = ({ file, license, ...one }: Told): Origin => {
    const copy = license?.copy === undefined ? {} : { copy: pathIn(saved, license.copy, root) };
    return {
      ...one,
      ...(file !== undefined && { path: namedIn(saved, file, root, earlier) }),
      ...(license && { license: { ...license, ...copy } }),
    };
  };
  return {
    ...said,
    ...(sources !== undefined && { sources: sources === 'none' ? sources : sources.map((one) => origin(one)) }),
    ...(tools && { tools: tools.map((one) => origin(one)) }),
  };
}

/** What somebody made with this said about its files, in place of all that was, and the copies of licenses that names. */
export function saying(
  { saved, ever }: Pick<CurrentStaged, 'ever'> & { readonly saved: SavedStaged },
  made: Made,
  told: ReadonlyMap<string, ToldInfo>,
  all: Change,
) {
  const said = new Map(Array.from(told, ([called, info]) => [called, infoOf(saved, info, all.root, ever.paths)]));
  const copies = Array.from(said, ([path, info]) => licenseCopies({ path, ...info })).flat();
  const files = made.files.map((file) =>
    'link' in file
      ? Object.assign({ link: file.link }, said.get(file.link) ?? file)
      : Object.assign({ path: file.path, sha256: file.sha256 }, said.get(file.path) ?? file),
  );
  const attachments = made.attachments?.map((file) =>
    Object.assign({ path: file.path, sha256: file.sha256 }, said.get(file.path) ?? file),
  );
  return {
    made: { ...made, files, ...(attachments && { attachments }) },
    copies: copies.map((copy) => listedWithStaged(saved, copy, all)),
  };
}
