/** The files of something to read, such as a tool, each as a part of its text. */
import { Suspense, use } from 'react';
import type { File } from '#calls/shapes/files.ts';
import { load } from '#page/data/load.ts';
import { Guarded } from '#page/pieces/guarded.ts';
import { lookOf } from '#page/viewer/types.ts';
import { useFileLinks } from './file-links.ts';
import { Files } from './files.tsx';

/** Those that another of them shows already don't come again. */
export function InText({ files }: { files: readonly File[] }) {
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
                <Drawn type={file.type} file={file} />
              </Suspense>
            </Guarded>
          )}
        </div>
      );
    });
}

function Drawn({ type, file }: { type: NonNullable<File['type']>; file: File }) {
  const linkTo = useFileLinks();
  const look = use(lookOf(type));
  return look ? <look.Inline file={file} load={load} href={linkTo(file.path)} /> : <Files files={[file]} />;
}
