import { createElement as draw } from 'react';
import { CardsHeading, Lines, RecordLink, Room, recordOf } from 'glopper/page';

const WIDE = 220; // about as wide as each one gets
const heights = { heading: 60, row: 72 };

/** The records of a tab as small flags on a line. */
export default function Pennants({ list, place, width }) {
  const across = Math.max(1, Math.floor(width / WIDE));
  const heading = (group, at, shown) => draw(CardsHeading, { shown, group, at, place });
  const row = ({ lines, shown }) => {
    const records = lines.map(recordOf).filter(Boolean); // those further down are still on their way
    const pennants = records.map((record) => draw('li', { key: record.id }, draw(RecordLink, { shown, row: record })));
    return draw('ul', { className: 'pennants', style: { '--across': across } }, ...pennants);
  };
  return draw(Room, { kind: 'cards' }, draw(Lines, { list, across, heights, heading, row }));
}
