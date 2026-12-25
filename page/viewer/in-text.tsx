/** Another file as a part of one, such as a picture between the words of a text. */
import { Suspense, use, type ComponentProps, type ReactNode } from 'react';
import type { File } from '#calls/shapes/files.ts';
import { Absent } from '#page/pieces/absent.tsx';
import type { Given } from '#page/pieces/file-type.ts';
import { Guarded } from '#page/pieces/guarded.ts';
import { sayAbsent } from '#page/pieces/words.ts';
import type { FileInfoProps } from './file-info.tsx';
import { lookOf } from './types.ts';

export interface Around extends Pick<Given, 'load'>, Pick<FileInfoProps, 'linkTo'> {
  /** Draws several files side by side. */
  shelf: (files: readonly File[]) => ReactNode;
}

const sayUnlisted = (path: string) => `${path} is not listed with this document, so it is not shown.`;

/** What a type needs to draw the files that one names. */
export const inText = ({ load, linkTo, shelf }: Around): Pick<Given, 'show' | 'shelf' | 'linkTo'> => ({
  show: ({ shows }, path, words) => {
    const file = shows?.[path];
    return (
      <figure className="my-4 first:mt-0 last:mb-0">
        {file ? (
          <Part file={file} load={load} linkTo={linkTo} />
        ) : (
          <Gone says="File not listed" name={sayUnlisted(path)} />
        )}
        {words !== '' && <figcaption className="mt-2 text-2 text-soft">{words}</figcaption>}
      </figure>
    );
  },
  shelf: ({ shows }, files) => (
    <div className="my-4 first:mt-0 last:mb-0">
      {shelf(
        files.flatMap(({ path, words }) => {
          const file = shows?.[path];
          return file ? { ...file, name: words === '' ? file.name : words } : [];
        }),
      )}
      {files.map(({ path }) =>
        shows?.[path] ? null : (
          <p key={path} className="mt-2 text-2 text-soft">
            {sayUnlisted(path)}
          </p>
        ),
      )}
    </div>
  ),
  linkTo: ({ leads }, path) => {
    const place = leads?.[path];
    return place === undefined ? undefined : linkTo(place);
  },
});

const Gone = (props: ComponentProps<typeof Absent>) => (
  <div className="overflow-hidden rounded-2">
    <Absent {...props} />
  </div>
);

function Part({ file, ...around }: { file: File } & Pick<Around, 'load' | 'linkTo'>) {
  const none = <Gone says={sayAbsent(file.state)} name={file.name} />;
  if (file.state || file.type === null) return none;
  return (
    <Guarded of={file.type} instead={none}>
      <Suspense>
        <Drawn {...around} file={file} type={file.type} otherwise={none} />
      </Suspense>
    </Guarded>
  );
}

interface DrawnProps extends Pick<Around, 'load' | 'linkTo'> {
  file: File;
  type: NonNullable<File['type']>;
  otherwise: ReactNode;
}

function Drawn({ file, type, load, linkTo, otherwise }: DrawnProps) {
  const look = use(lookOf(type));
  return look ? <look.Inline file={file} load={load} href={file.link ?? linkTo(file.path)} /> : otherwise;
}
