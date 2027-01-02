/** Files that belong to something: a picture of each, then the names of those nobody can show. */
import type { File } from '#calls/shapes/files.ts';
import { useElsewhere } from '#page/pieces/elsewhere.ts';
import { PlainFiles, Tile, Tiles } from '#page/pieces/shelf.tsx';
import { gone, sayBytes } from '#page/pieces/words.ts';
import { Cover } from './cover.tsx';
import { useFileType } from './file-icon.ts';
import { useFilePlaces } from './file-links.ts';

type Known = Pick<File, 'type' | 'state' | 'link' | 'program'>;

const canShow = ({ type, state, link, program }: Known) =>
  (type !== null || (link ?? program) !== undefined) && state === undefined;

/** Those that open, in the order they stand in here. */
export const inOrder = <Of extends Known>(files: readonly Of[]): Of[] =>
  [...files.filter(canShow), ...files.filter((file) => !canShow(file))].filter(({ state }) => state === undefined);

interface TileProps {
  file: File;
  name?: string;
  href?: string;
  comments?: number | undefined;
}

/** One in small. It opens where that file does, unless this says where. */
export function FileTile({ file, name = file.name, href: to, comments = file.comments }: TileProps) {
  const own = useFilePlaces()(file);
  const { site = '', program } = file;
  const isPage = useElsewhere()(file);
  const type = useFileType()(file)?.name;
  const website = isPage && !name.includes(site) ? site : undefined; // one without a title is called by its address
  const { href, isAway } = to === undefined ? own : { href: to, isAway: false };
  return (
    <Tile
      name={name}
      about={name === file.title ? type : (website ?? program)}
      href={href}
      {...(isAway && { away: 'Open link' })}
      {...(comments !== undefined && { comments })}
    >
      <Cover file={file} place="tile" href={href} />
    </Tile>
  );
}

export function Files({ files }: { files: readonly File[] }) {
  const placeOf = useFilePlaces();
  const others = files.filter((file) => !canShow(file));
  return (
    <div className="grid gap-3">
      {files.length > others.length && (
        <Tiles>
          {files.filter(canShow).map((file) => (
            <FileTile key={file.path} file={file} />
          ))}
        </Tiles>
      )}
      {others.length > 0 && (
        <PlainFiles
          files={others.map((file) => {
            const { path: id, name, state, bytes, url, link } = file;
            if (state) return { id, name: `${name} ${gone[state]}`, isGone: true };
            const canOpen = (url ?? link) !== undefined;
            const size = bytes === undefined ? {} : { size: sayBytes(bytes) };
            return canOpen
              ? Object.assign(size, { id, name, href: placeOf(file).href })
              : Object.assign(size, { id, name });
          })}
        />
      )}
    </div>
  );
}
