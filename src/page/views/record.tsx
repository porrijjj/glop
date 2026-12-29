/** A record of an answer, as a card and by its name. */
import type { Row } from '#calls/shapes/records.ts';
import type { Names } from '#page/data/lines.ts';
import { useYouAmong } from '#page/data/project.ts';
import { Card, Works } from '#page/pieces/card.tsx';
import { useSeen } from '#page/pieces/looks.ts';
import { RecordName } from '#page/pieces/record-name.tsx';
import { Cover } from './cover.tsx';
import { footOf, nameOf, progressOf, statusOf, type Shown } from './facts.tsx';
import { CardComing } from './line-coming.tsx';
import { marksOf, signOf, useLinks, useSetupById } from './named.ts';

/** What every view needs to draw the records of an answer. You are among them, for what you press before any answer names you. */
export function useShown(): (names: Names) => Shown {
  const byId = useSetupById();
  const links = useLinks();
  const you = useYouAmong();
  return (names) => ({ byId, names: { ...you, ...names }, ...links });
}

/** One that isn't here yet has the shape of a card. */
export const RecordCard = ({ shown, row }: { shown: Shown; row: Row | undefined }) =>
  row ? <Known shown={shown} row={row} /> : <CardComing />;

function Known({ shown, row }: { shown: Shown; row: Row }) {
  const { byId, names, hrefOf } = shown;
  const { fork, problem } = marksOf(byId, names, row);
  const cover = useSeen(row.cover);
  return (
    <Card
      name={row.name}
      href={hrefOf(row.id)}
      sign={signOf(byId, row)}
      {...(fork !== undefined && { fork })}
      {...(row.about !== undefined && { about: row.about })}
      {...(row.problems && problem !== undefined && { problem: { first: row.problems.first, says: problem } })}
      middle={
        cover ? (
          <Cover file={cover} place="card" href={hrefOf(row.id)} />
        ) : (
          row.works && <OpenWork shown={shown} works={row.works} />
        )
      }
      progress={progressOf(shown, row)}
      foot={footOf(shown, row)}
    />
  );
}

/** Its name after the sign of what it is. It opens the record, and pointing at it shows its card. */
export const RecordLink = ({ shown: { byId, hrefOf }, row }: { shown: Shown; row: Row }) => (
  <RecordName name={row.name} record={{ id: row.id, href: hrefOf(row.id), sign: signOf(byId, row) }} />
);

function OpenWork({ shown, works: { records, more } }: { shown: Shown; works: NonNullable<Row['works']> }) {
  const all = records.flatMap((id) => {
    const { name, record } = nameOf(shown, id);
    const { status } = statusOf(shown, shown.names[id] ?? {});
    return record && status ? [{ id, name, record, status }] : [];
  });
  return <Works records={all} more={more} />;
}
