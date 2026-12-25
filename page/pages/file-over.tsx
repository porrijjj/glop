/** A file that is open over the page: what glop knows about it, and what the page remembers of it there. */
import { useState } from 'react';
import { nameLink, type Link } from '#page/data/address.ts';
import { useFile } from '#page/data/file.ts';
import { Says } from '#page/pieces/says.tsx';
import { FileName } from '#page/viewer/file-name.tsx';
import { FileIn } from './file-in.tsx';
import { useKept } from './file-kept.ts';
import { PopupTitle } from './popup-title.tsx';

interface Props {
  link: Extract<Link, { kind: 'file' }>;
  before: Link | undefined;
  title: string;
}

export function FileOver({ link, before, title }: Props) {
  const { data, error } = useFile(link);
  const place = `over/${nameLink(link)}`;
  const kept = useKept(place);
  const [above, setAbove] = useState<Element | null>(null);
  return (
    <>
      <PopupTitle id={title} before={before} buttons={<span ref={setAbove} className="popup-buttons" />}>
        {data ? (
          <FileName file={data.file} kept={kept} />
        ) : (
          <span className="text-2 font-2">{link.path.split('/').at(-1)}</span>
        )}
      </PopupTitle>
      {error ? (
        <Says>This file is no longer available.</Says>
      ) : (
        data && <FileIn place={place} known={data} kept={kept} above={above} />
      )}
    </>
  );
}
