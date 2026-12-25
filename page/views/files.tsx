/** Files that belong to something: a picture of each, then the names of those nobody can show. */
import type { File } from '#calls/shapes/files.ts';
import { toAddress, usePlace, withLink } from '#page/data/address.ts';
import { PlainFiles, Tile, Tiles } from '#page/pieces/shelf.tsx';
import { sayBytes } from '#page/pieces/words.ts';
import { Cover } from './cover.tsx';

const gone = { missing: 'is missing', changed: 'has changed since' };

const canShow = ({ type, state }: File) => type !== null && state === undefined;

export function Files({ files }: { files: readonly File[] }) {
  const place = usePlace();
  const hrefOf = ({ link, path }: File) => link ?? toAddress(withLink(place, { kind: 'file', path }));
  const others = files.filter((file) => !canShow(file));
  return (
    <div className="mt-2 grid gap-3">
      {files.length > others.length && (
        <Tiles>
          {files.filter(canShow).map((file) => (
            <Tile
              key={file.path}
              name={file.name}
              href={hrefOf(file)}
              {...(file.link !== undefined && { away: 'Open link' })}
              {...(file.comments !== undefined && { comments: file.comments })}
            >
              <Cover file={file} place="tile" href={hrefOf(file)} />
            </Tile>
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
