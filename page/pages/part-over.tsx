import { placeOver, type Link } from '#page/data/address.ts';
import { Room } from '#page/pieces/room.tsx';
import { Says } from '#page/pieces/says.tsx';
import { Kept } from '#page/views/kept.tsx';
import { PopupTitle, useNamed } from './popup-title.tsx';

/** A part has only its name until its stage is here. */
export function PartOver({
  link,
  before,
  title,
}: {
  link: Extract<Link, { kind: 'part' }>;
  before: Link | undefined;
  title: string;
}) {
  const { name, gone } = useNamed(link);
  return (
    <>
      <PopupTitle id={title} before={before}>
        <span className="text-4 leading-1 font-2 tracking-snug">{name}</span>
      </PopupTitle>
      <Room>
        {gone ? <Says>This part is no longer available.</Says> : <Says>{name}</Says>}
        <Kept place={placeOver(link)} />
      </Room>
    </>
  );
}
