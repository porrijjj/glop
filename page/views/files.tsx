/** Files that belong to something: a picture of each, then the names of those nobody can show. */
import type { File } from '#calls/shapes/files.ts';
import { PlainFiles, Tile, Tiles } from '#page/pieces/shelf.tsx';
import { sayBytes } from '#page/pieces/words.ts';
import { Cover } from './cover.tsx';
import { useFileLinks } from './file-links.ts';

const gone = { missing: 'is missing', changed: 'has changed since' };

const canShow = ({ type, state }: File) => type !== null && state === undefined;

interface TileProps {
  file: File;
  name?: string;
  href?: string;
  comments?: number | undefined;
}

/** One in small. A file on another website opens there, unless this says where. */
export function FileTile({ file, name = file.name, href = file.link, comments = file.comments }: TileProps) {
  return (
    <Tile
      name={name}
      {...(href !== undefined && { href })}
      {...(href !== undefined && href === file.link && { away: 'Open link' })}
      {...(comments !== undefined && { comments })}
    >
      <Cover file={file} place="tile" {...(href !== undefined && { href })} />
    </Tile>
  );
}

export function Files({ files }: { files: readonly File[] }) {
  const linkTo = useFileLinks();
  const hrefOf = ({ link, path }: File) => link ?? linkTo(path);
  const others = files.filter((file) => !canShow(file));
  return (
    <div className="grid gap-3">
      {files.length > others.length && (
        <Tiles>
          {files.filter(canShow).map((file) => (
            <FileTile key={file.path} file={file} href={hrefOf(file)} />
          ))}
        </Tiles>
      )}
      {others.length > 0 && (
        <PlainFiles
          files={others.map((file) => {
            const { path: id, name, state, bytes } = file;
            if (state) return { id, name: `${name} ${gone[state]}` };
            const href = hrefOf(file);
            return bytes === undefined ? { id, name, href } : { id, name, href, size: sayBytes(bytes) };
          })}
        />
      )}
    </div>
  );
}
