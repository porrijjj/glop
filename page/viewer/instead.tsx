/** What stands in the place of a file that can't be shown here: the way to its website, or why it isn't there. */
import { useState } from 'react';
import type { File } from '#calls/shapes/files.ts';
import { Absent } from '#page/pieces/absent.tsx';
import { useElsewhere } from '#page/pieces/elsewhere.ts';
import { Website } from '#page/pieces/website.tsx';
import { sayAbsent, sayBroken } from '#page/pieces/words.ts';

export function Instead({ file }: { file: File }) {
  const [broken, setBroken] = useState<string | null>(null);
  if (!useElsewhere()(file)) return <Absent says={sayAbsent(file.state)} name={file.name} />;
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
      {isBroken ? (
        <Absent {...sayBroken(file)} name={file.name} />
      ) : (
        <Website file={file} onBroken={() => setBroken(file.preview)} />
      )}
    </a>
  );
}
