/** What a record has for one property, the same wherever it stands. */
import { Fragment, type ComponentProps, type ReactNode } from 'react';
import { Pill } from './pill.tsx';
import { Share } from './progress.tsx';
import { RecordName } from './record-name.tsx';
import { Status } from './status.tsx';
import { Time } from './time.tsx';
import { WebLink } from './web-link.tsx';

type Named<T> = T & { id: string };

export type Shown =
  | { kind: 'text'; text: string }
  /** What an extension draws. */
  | { kind: 'drawn'; drawn: ReactNode }
  | { kind: 'number'; number: number }
  /** A day, or a moment. */
  | { kind: 'time'; at: string }
  | { kind: 'share'; share: number; name: string }
  | { kind: 'link'; name: string; href: string }
  /** Several of one of those above. */
  | { kind: 'several'; all: readonly Named<Shown>[] }
  | { kind: 'status'; status: ComponentProps<typeof Status> }
  | { kind: 'pills'; pills: readonly Named<ComponentProps<typeof Pill>>[] }
  | { kind: 'records'; records: readonly Named<ComponentProps<typeof RecordName>>[] };

/** Several things in a line of text, each with its key. */
const inWords = (all: readonly (readonly [key: string, drawn: ReactNode])[]) => (
  <span>
    {all.map(([key, drawn], i) => (
      <Fragment key={key}>
        {i > 0 && ', '}
        {drawn}
      </Fragment>
    ))}
  </span>
);

/** Pills go on in another line when there is no room, unless it is `oneLine`, as in a table or a quiet line. */
export function Value({ value, oneLine = false }: { value: Shown; oneLine?: boolean }) {
  switch (value.kind) {
    case 'text':
      return value.text;
    case 'drawn':
      return value.drawn;
    case 'number':
      return value.number.toLocaleString();
    case 'time':
      return <Time at={value.at} />;
    case 'share':
      return <Share value={value.share} name={value.name} />;
    case 'link':
      return <WebLink href={value.href}>{value.name}</WebLink>;
    case 'several':
      return inWords(value.all.map((one) => [one.id, <Value key={one.id} value={one} oneLine={oneLine} />]));
    case 'status':
      return <Status {...value.status} />;
    case 'pills':
      return (
        <span className={oneLine ? 'space-x-1 whitespace-nowrap' : 'inline-flex max-w-full flex-wrap gap-1'}>
          {value.pills.map(({ id, ...pill }, i) => (
            <Fragment key={id}>
              {i > 0 && <span className="sr-only">, </span>}
              <Pill {...pill} />
            </Fragment>
          ))}
        </span>
      );
    case 'records':
      return inWords(value.records.map(({ id, ...record }) => [id, <RecordName key={id} {...record} />]));
  }
}
