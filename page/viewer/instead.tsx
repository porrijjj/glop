/** What stands in the place of a file that can't be shown here: the way to its website, or why it isn't there. Its name is above it or in its corner. */
import { useState } from 'react';
import type { File } from '#calls/shapes/files.ts';
import { Absent } from '#page/pieces/absent.tsx';
import { useElsewhere } from '#page/pieces/elsewhere.ts';
import { Website } from '#page/pieces/website.tsx';
import { sayAbsent, sayBroken } from '#page/pieces/words.ts';

interface Props {
  file: File;
  /** Why its type doesn't show this one. */
  refused?: string | undefined;
}

export function Instead({ file, refused }: Props) {
  const [broken, setBroken] = useState<string | null>(null);
  const how = file.state === 'not downloaded' ? { name: 'Run git lfs pull to download it' } : {};
  if (!useElsewhere()(file)) return <Absent says={refused ?? sayAbsent(file.state)} {...how} />;
  const isBroken = broken !== null && broken === file.preview;
  return (
    <a
      href={file.link}
      target="_blank"
      rel="noreferrer"
      title="Open link"
      aria-label={`Open link: ${file.name}`}
      className="absolute inset-0 bg-deep text-blue"
    >
      {isBroken ? <Absent {...sayBroken(file)} /> : <Website file={file} onBroken={() => setBroken(file.preview)} />}
    </a>
  );
}
