/** A file in small as its type draws it. */
import { use, useRef, useState, type ReactNode } from 'react';
import type { Cover as File } from '#calls/shapes/files.ts';
import type { FileTypeId } from '#calls/shapes/ids.ts';
import { load } from '#page/data/load.ts';
import { DrawnBy } from '#page/viewer/drawn-by.tsx';
import { smallPlaces, Thumb } from '#page/pieces/thumb.tsx';
import { useLookOf, type Look } from '#page/viewer/types.ts';
import { absentOf, type Kind } from './absent-of.ts';
import { LinkedCover } from './linked-cover.tsx';
import { useSmallPicture } from './small-picture.ts';

interface Props extends Kind {
  file: File;
  href: string | undefined;
}

/** Finds its type first. `otherwise` is for one that nobody can show. */
export function DrawnCover({ type, otherwise, ...props }: Props & { type: FileTypeId; otherwise: ReactNode }) {
  const look = use(useLookOf()(type));
  return look ? <Drawn {...props} look={look} /> : otherwise;
}

function Drawn({ file, look, href, ...kind }: Props & { look: Look }) {
  const { Linked, Alive, behind, badge, draw, by } = look;
  const { hasRoom, inside } = smallPlaces[kind.place];
  const Small = hasRoom ? look.Small : look.Row;
  const box = useRef<HTMLSpanElement>(null);
  const { at, why, again, fail, near, isPointed } = useSmallPicture(file, look, box);
  const [alive, setAlive] = useState(false);
  if (!isPointed && alive) setAlive(false);
  return (
    <DrawnBy extension={by}>
      <Thumb
        {...kind}
        ref={box}
        preview={(draw && at) ?? null} // the one there can be from a type that the file had before
        coming={draw !== undefined}
        {...(why && { absent: absentOf(kind, file, why) })}
        {...(behind !== undefined && { behind })}
        {...(badge && { badge: badge(file) })}
        {...(Small && { instead: <Small key={again} file={file} load={load} broken={fail} /> })}
        {...(file.link !== undefined &&
          Linked && { instead: <LinkedCover key={again} {...{ ...kind, file, near, alive, Linked }} broken={fail} /> })}
        alive={alive}
        onBroken={fail}
      >
        {isPointed && Alive && href !== undefined && (
          <a
            href={href}
            tabIndex={-1}
            aria-label={`Open ${file.name}`}
            className={`absolute inset-0 z-beside ${inside}`}
          >
            <Alive file={file} load={load} there={() => setAlive(true)} />
          </a>
        )}
      </Thumb>
    </DrawnBy>
  );
}
