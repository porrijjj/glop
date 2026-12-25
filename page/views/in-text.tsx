/** The files of something to read, such as a tool, each as a part of its text. */
import { Suspense } from 'react';
import type { File } from '#calls/shapes/files.ts';
import { load } from '#page/data/load.ts';
import { Guarded } from '#page/pieces/guarded.ts';
import { inText } from '#page/viewer/in-text.tsx';
import { Part } from '#page/viewer/part.tsx';
import { useFileLinks } from './file-links.ts';
import { Files } from './files.tsx';

/** Those that another of them shows already don't come again. */
export function InText({ files }: { files: readonly File[] }) {
  const linkTo = useFileLinks();
  const names = inText({ load, linkTo, shelf: (some) => <Files files={some} /> });
  const shown = new Set(files.flatMap(({ shows = {} }) => Object.values(shows).map(({ path }) => path)));
  return files
    .filter(({ path }) => !shown.has(path))
    .map((file) => {
      const plain = <Files files={[file]} />;
      return (
        <div key={file.path} className="mt-4">
          {file.type === null || file.state ? (
            plain
          ) : (
            <Guarded instead={plain}>
              <Suspense>
                <Part
                  file={file}
                  type={file.type}
                  load={load}
                  href={linkTo(file.path)}
                  document={names}
                  otherwise={plain}
                />
              </Suspense>
            </Guarded>
          )}
        </div>
      );
    });
}
