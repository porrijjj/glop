/** A record of an answer, as a card and as a row of the list. */
import type { Row } from '#calls/shapes/records.ts';
import type { Names } from '#page/data/lines.ts';
import { Card, Works } from '#page/pieces/card.tsx';
import { Cover } from './cover.tsx';
import { footOf, nameOf, progressOf, statusOf, type Shown } from './facts.tsx';
import { marksOf, signOf, useLinks, useSetupById } from './named.ts';

/** What every view needs to draw the records of an answer. */
export function useShown(): (names: Names) => Shown {
  const byId = useSetupById();
  const linkTo = useLinks();
  return (names) => ({ byId, names, linkTo });
}

export function RecordCard({ shown, row }: { shown: Shown; row: Row }) {
  const { byId, names, linkTo } = shown;
  const { fork, problem } = marksOf(byId, names, row);
  return (
    <Card
      name={row.name}
      href={linkTo(row.id)}
      sign={signOf(byId, row)}
      {...(fork !== undefined && { fork })}
      {...(row.about !== undefined && { about: row.about })}
      {...(row.problems && problem !== undefined && { problem: { first: row.problems.first, says: problem } })}
      middle={
        row.cover ? (
          <Cover file={row.cover} place="card" href={linkTo(row.id)} />
        ) : (
          row.works && <OpenWork shown={shown} works={row.works} />
        )
      }
      progress={progressOf(shown, row)}
      foot={footOf(shown, row)}
    />
  );
}

function OpenWork({ shown, works: { records, more } }: { shown: Shown; works: NonNullable<Row['works']> }) {
  const all = records.flatMap((id) => {
    const { name, record } = nameOf(shown, id);
    const { status } = statusOf(shown, shown.names[id]?.status);
    return record && status ? [{ id, name, record, status }] : [];
  });
  return <Works records={all} more={more} />;
}
