/** A file in small as its type draws it. */
import { use, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import type { Cover as File } from '#calls/shapes/files.ts';
import type { FileTypeId } from '#calls/shapes/ids.ts';
import { load } from '#page/data/load.ts';
import { usePreview } from '#page/data/previews.ts';
import type { FileType } from '#page/pieces/file-type.ts';
import { useNear } from '#page/pieces/near.ts';
import { usePointed } from '#page/pieces/pointed.ts';
import { Thumb } from '#page/pieces/thumb.tsx';
import { lookOf } from '#page/viewer/types.ts';

export type Kind = Required<Pick<ComponentProps<typeof Thumb>, 'icon' | 'place'>>;

/** Why it can't be shown. A tile has its name under it already. */
export const absentOf = ({ place }: Kind, { name }: File, says: string) => ({
  says,
  ...(place === 'card' && { name }),
});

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
  const { Small, Alive, behind, badge, draw } = look;
  const box = useRef<HTMLSpanElement>(null);
  const [broken, setBroken] = useState<string>();
  const [alive, setAlive] = useState(false);
  const preview = usePreview(file, draw, useNear(box));
  const isPointed = usePointed(box) && href !== undefined;
  if (!isPointed && alive) setAlive(false);
  const at = preview === 'damaged' ? undefined : preview?.at;
  const isBad = preview === 'damaged' || (at !== undefined && at === broken);
  return (
    <Thumb
      {...kind}
      ref={box}
      preview={at ?? null}
      coming={draw !== undefined}
      {...(isBad && { absent: { ...absentOf(kind, file, 'Unreadable file'), bad: true } })}
      {...(behind !== undefined && { behind })}
      {...(badge && { badge: badge(file) })}
      {...(Small && kind.place !== 'row' && { instead: <Small file={file} load={load} /> })}
      alive={alive}
      onBroken={() => setBroken(at)}
    >
      {isPointed && Alive && (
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
