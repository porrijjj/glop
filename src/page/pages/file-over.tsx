/** A file that is open over the page: what Glopper knows about it, and what the page remembers of it there. */
import { useState } from 'react';
import { placeOver, type LinkInProject } from '#page/data/address.ts';
import { useFile } from '#page/data/file.ts';
import { FileSoon } from './file-soon.tsx';
import { useKept } from '#page/views/file-kept.ts';
import { useOfStep } from './file-of-step.tsx';
import { TitleIn } from './file-title-in.tsx';
import { NextArrows } from './next-arrows.tsx';
import { NoAnswer } from './no-answer.tsx';
import { PopupTitle } from './popup-title.tsx';

interface Props {
  link: Extract<LinkInProject, { kind: 'file' }>;
  before: LinkInProject | undefined;
  title: string;
}

export function FileOver({ link, before, title }: Props) {
  const { data, error } = useFile(link, true);
  const { name, beside, under } = useOfStep(data) ?? {};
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
          <TitleIn known={data} kept={kept} part={name} />
        ) : (
          <span className="text-2 font-2">{link.path.split('/').at(-1)}</span>
        )}
      </PopupTitle>
      {error ? <NoAnswer gone="file" /> : <FileSoon place={place} known={data} {...{ kept, above }} />}
      {under && <div className="max-h-2/5 flex-none overflow-auto px-side pt-3 ends-3">{under}</div>}
      <NextArrows link={link} known={data} />
    </>
  );
}
