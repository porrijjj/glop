/** A file that is open over the page: what Glopper knows about it, and what the page remembers of it there. */
import { useState } from 'react';
import { placeOver, type Link } from '#page/data/address.ts';
import { useFile } from '#page/data/file.ts';
import { FileIn } from './file-in.tsx';
import { useKept } from '#page/views/file-kept.ts';
import { useOfStep } from './file-of-step.tsx';
import { TitleIn } from './file-title-in.tsx';
import { useNext } from './next-arrows.tsx';
import { NoAnswer } from './no-answer.tsx';
import { PopupTitle } from './popup-title.tsx';

interface Props {
  link: Extract<Link, { kind: 'file' }>;
  before: Link | undefined;
  title: string;
}

export function FileOver({ link, before, title }: Props) {
  const { data, error } = useFile(link, true);
  const { count, arrows } = useNext(link, data);
  const { name, beside, under, tools } = useOfStep(data);
  const place = placeOver(link);
  const kept = useKept(place);
  const [above, setAbove] = useState<Element | null>(null);
  return (
    <>
      <PopupTitle
        id={title}
        before={before}
        beside={beside}
        buttons={<span ref={setAbove} className="popup-buttons" />}
      >
        {data ? (
          <TitleIn known={data} kept={kept} part={name} count={count} />
        ) : (
          <span className="text-2 font-2">{link.path.split('/').at(-1)}</span>
        )}
      </PopupTitle>
      {data && !error ? (
        <FileIn place={place} known={data} {...{ kept, above, tools }} />
      ) : (
        <NoAnswer gone={error !== null && 'file'} isPicture />
      )}
      {under && <div className="max-h-2/5 flex-none overflow-auto px-side py-3">{under}</div>}
      {arrows}
    </>
  );
}
