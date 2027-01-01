/** All there is to know about a record, in sections of the same rank, whatever its type is. */
import type { Known } from '#page/data/record.ts';
import { HeadingContext } from '#page/pieces/headings.ts';
import { Room } from '#page/pieces/room.tsx';
import { Section } from '#page/pieces/section.tsx';
import { DrawnSection, hasDrawn } from '#page/views/drawn-section.tsx';
import { useShown } from '#page/views/record.tsx';
import { hasList } from '#page/views/section-code.ts';
import { UntilHere, useAllHere } from './all-here.tsx';
import { drawList, listIn } from './sections-listed.tsx';
import { useWantedHeading } from './wanted-heading.ts';

interface Props {
  known: Known;
  /** Where the page remembers what somebody did in it. */
  place: string;
  /** The line of its own Activity that has to be seen. */
  at: string | undefined;
  /** The heading of its text that has to be seen. */
  heading: string | undefined;
}

export function Details({ known, place, at, heading }: Props) {
  const shown = useShown()(known.names);
  const { row, files = [] } = known;
  const { sections } = shown.byId.setup;
  // What belongs to it can also be in one of its tabs, which isn't here
  const full = known.sections.filter(({ id, count }) => count > 0 && sections.some((one) => one.id === id));
  const { areHere, isDrawn, onHere } = useAllHere(
    full.map(({ id }) => id),
    at !== undefined,
  );
  const wanted = useWantedHeading(row.id, heading);
  const given = { record: row, files, shown, known };
  // One with nothing in it isn't there
  const all = sections.flatMap((section) => {
    const { id, name: title, tab } = section;
    if (!tab)
      return hasDrawn(section, given)
        ? { id, title, holds: <DrawnSection {...{ section, given }} place={`${place}/${id}`} /> }
        : [];
    if (!hasList(shown, known, section)) return [];
    return drawList(listIn(shown, known, { ...section, tab }), { shown, row, place, at, isDrawn, onHere });
  });
  return (
    <Room kind="sections">
      <UntilHere {...{ areHere, isDrawn, place }} />
      <HeadingContext value={isDrawn ? wanted : undefined}>
        <div className={isDrawn ? '' : 'hidden'}>
          {all.map(({ id, holds, ...section }, i) => (
            <Section key={id} first={i === 0} {...section}>
              {holds}
            </Section>
          ))}
        </div>
      </HeadingContext>
    </Room>
  );
}
