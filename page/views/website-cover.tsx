/** In small, a file that can only be seen on its own website. */
import { useState } from 'react';
import type { Cover } from '#calls/shapes/files.ts';
import { Icon } from '#page/pieces/icon.tsx';
import { Thumb } from '#page/pieces/thumb.tsx';
import { Website } from '#page/pieces/website.tsx';
import { absentOf, type Kind } from './absent-of.ts';

export function WebsiteCover({ file, ...kind }: Kind & { file: Cover }) {
  const [broken, setBroken] = useState<string | null>(null);
  const isBroken = broken !== null && broken === file.preview;
  return (
    <Thumb
      {...kind}
      preview={null}
      badge={<Icon name="open" size={1} label="Opens in a new tab" />}
      {...(isBroken && { absent: absentOf(kind, file, true) })}
      instead={<Website file={file} small={kind.place === 'row'} onBroken={() => setBroken(file.preview)} />}
    />
  );
}
