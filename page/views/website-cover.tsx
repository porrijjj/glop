/** In small, a file that can only be seen on its own website. */
import { useState } from 'react';
import type { Cover } from '#calls/shapes/files.ts';
import { Thumb } from '#page/pieces/thumb.tsx';
import { Website } from '#page/pieces/website.tsx';
import { sayBroken } from '#page/pieces/words.ts';
import { absentOf, type Kind } from './absent-of.ts';

export function WebsiteCover({ file, ...kind }: Kind & { file: Cover }) {
  const [broken, setBroken] = useState<string | null>(null);
  const isBroken = broken !== null && broken === file.preview;
  return (
    <Thumb
      {...kind}
      preview={null}
      {...(isBroken && { absent: absentOf(kind, file, sayBroken(file)) })}
      instead={<Website file={file} small={kind.place === 'row'} onBroken={() => setBroken(file.preview)} />}
    />
  );
}
