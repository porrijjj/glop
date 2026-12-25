/** Files that belong to something: a picture of each, then the names of those nobody can show. */
import type { File } from '#calls/shapes/files.ts';
import { toAddress, usePlace, withLink } from '#page/data/address.ts';
import { useProject } from '#page/data/project.ts';
import { iconOf } from '#page/pieces/icons.ts';
import { PlainFiles, Tile, Tiles } from '#page/pieces/shelf.tsx';
import { Thumb } from '#page/pieces/thumb.tsx';
import { sayBytes } from '#page/pieces/words.ts';

const gone = { missing: 'is missing', changed: 'has changed since' };

const canShow = ({ type, state }: File) => type !== null && state === undefined;

export function Files({ files }: { files: readonly File[] }) {
  const place = usePlace();
  const { fileTypes } = useProject().setup;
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
              <Thumb
                place="tile"
                preview={file.preview}
                icon={iconOf(fileTypes.find(({ id }) => id === file.type)?.icon ?? 'file')}
              />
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
