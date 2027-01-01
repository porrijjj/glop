/** Another file as a part of one, such as a picture between the words of a text. */
import type { ReactNode } from 'react';
import type { File } from '#calls/shapes/files.ts';
import type { Given, Names } from '#page/pieces/file-type.ts';
import { under } from '#page/pieces/under.ts';
import { sayAbsent } from '#page/pieces/words.ts';
import type { FileInfoProps } from './file-info.tsx';
import { IfDrawn } from './if-drawn.tsx';
import { Gone, Part } from './part.tsx';

export interface Around extends Pick<Given, 'load'>, Pick<FileInfoProps, 'linkTo'>, Pick<Names, 'record'> {
  /** Draws several files side by side. */
  shelf: (files: readonly File[]) => ReactNode;
}

const sayUnlisted = (path: string) => `${path} is not listed with this document and cannot be shown.`;

/** What a type needs to draw the files that one names. */
export const inText = ({ load, linkTo, record, shelf }: Around): Names => ({
  ...(record && { record }),
  show: ({ shows }, path, words) => {
    const file = under(shows, path);
    return (
      <figure className="my-4 first:mt-0 last:mb-0">
        {file ? (
          <Listed file={file} load={load} linkTo={linkTo} />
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
          const file = under(shows, path);
          return file ? { ...file, name: words === '' ? file.name : words } : [];
        }),
      )}
      {files.map(({ path }) =>
        under(shows, path) ? null : (
          <p key={path} className="mt-2 text-2 text-soft">
            {sayUnlisted(path)}
          </p>
        ),
      )}
    </div>
  ),
  linkTo: ({ leads }, path) => {
    const place = under(leads, path);
    return place === undefined ? undefined : linkTo(place);
  },
});

function Listed({ file, load, linkTo }: { file: File } & Pick<Around, 'load' | 'linkTo'>) {
  const none = <Gone says={sayAbsent(file.state)} name={file.name} />;
  if (file.state || file.type === null) return none;
  return (
    <IfDrawn type={file.type} instead={none}>
      <Part file={file} type={file.type} load={load} href={linkTo(file.path)} otherwise={none} />
    </IfDrawn>
  );
}
