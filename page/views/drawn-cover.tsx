/** A file in small as its type draws it. */
import { use, useRef, useState, type ReactNode } from 'react';
import type { Cover as File } from '#calls/shapes/files.ts';
import type { FileTypeId } from '#calls/shapes/ids.ts';
import { load } from '#page/data/load.ts';
import type { FileType } from '#page/pieces/file-type.ts';
import { Thumb } from '#page/pieces/thumb.tsx';
import { lookOf } from '#page/viewer/types.ts';
import { absentOf, type Kind } from './absent-of.ts';
import { LinkedCover } from './linked-cover.tsx';
import { useSmallPicture } from './small-picture.ts';

interface Props extends Kind {
  file: File;
  href: string | undefined;
}

/** Finds its type first. `otherwise` is for one that nobody can show. */
export function DrawnCover({ type, otherwise, ...props }: Props & { type: FileTypeId; otherwise: ReactNode }) {
  const look = use(lookOf(type));
  return look ? <Drawn {...props} look={look} /> : otherwise;
}

function Drawn({ file, look, href, ...kind }: Props & { look: FileType }) {
  const { Small, Linked, Alive, behind, badge, draw } = look;
  const box = useRef<HTMLSpanElement>(null);
  const { at, isBad, again, fail, near, isPointed } = useSmallPicture(file, draw, box);
  const [alive, setAlive] = useState(false);
  if (!isPointed && alive) setAlive(false);
  return (
    <Thumb
      {...kind}
      ref={box}
      preview={at ?? null}
      coming={draw !== undefined}
      {...(isBad && { absent: absentOf(kind, file, true) })}
      {...(behind !== undefined && { behind })}
      {...(badge && { badge: badge(file) })}
      {...(Small && kind.place !== 'row' && { instead: <Small key={again} file={file} load={load} broken={fail} /> })}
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
          className={`absolute inset-0 z-beside ${kind.place === 'tile' ? '*:object-cover' : ''}`}
        >
          <Alive file={file} load={load} there={() => setAlive(true)} />
        </a>
      )}
    </Thumb>
  );
}
