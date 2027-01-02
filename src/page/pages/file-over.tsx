/** A file that is open over the page: what Glopper knows about it, and what the page remembers of it there. */
import { useState } from 'react';
import { type Link, type LinkInProject, nameFrom } from '#page/data/address.ts';
import { useFileSoFar } from './file-so-far.ts';
import { FileSoon } from './file-soon.tsx';
import { useKept } from '#page/views/file-kept.ts';
import { useOfStep } from './file-of-step.tsx';
import { TitleIn } from './file-title-in.tsx';
import { NextArrows } from './next-arrows.tsx';
import { NoAnswer } from './no-answer.tsx';
import { PopupTitle } from './popup-title.tsx';

interface Props {
  link: Extract<LinkInProject, { kind: 'file' }>;
  before: Link | undefined;
  title: string;
}

export function FileOver({ link, before, title }: Props) {
  const { around, known, drawn, place, error } = useFileSoFar(link);
  const { name, beside, under } = useOfStep(known) ?? {};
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
        {known ? (
          <TitleIn known={known} kept={kept} part={name} />
        ) : (
          <span className="text-2 font-2">{nameFrom(link.path)}</span>
        )}
      </PopupTitle>
      {error ? <NoAnswer gone="file" /> : <FileSoon place={place} known={drawn} {...{ kept, above }} />}
      {under && <div className="max-h-2/5 flex-none overflow-auto px-side pt-3 ends-3">{under}</div>}
      <NextArrows link={link} known={around} />
    </>
  );
}
