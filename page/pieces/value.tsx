/** What a record has for one property, the same wherever it stands. */
import type { ComponentProps, ReactNode } from 'react';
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
  | { kind: 'status'; status: ComponentProps<typeof Status> }
  | { kind: 'pills'; pills: readonly Named<ComponentProps<typeof Pill>>[] }
  | { kind: 'records'; records: readonly Named<ComponentProps<typeof RecordName>>[] };

/** Pills and names go on in another line when there is no room, unless it is `oneLine`, as in a table or a quiet line. */
export function Value({ value, oneLine = false }: { value: Shown; oneLine?: boolean }) {
  const row = `inline-flex max-w-full gap-1 ${oneLine ? '' : 'flex-wrap'}`;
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
    case 'status':
      return <Status {...value.status} />;
    case 'pills':
      return (
        <span className={row}>
          {value.pills.map(({ id, ...pill }) => (
            <Pill key={id} {...pill} />
          ))}
        </span>
      );
    case 'records':
      return (
        <span className={oneLine ? 'space-x-1' : row}>
          {value.records.map(({ id, ...record }) => (
            <RecordName key={id} {...record} />
          ))}
        </span>
      );
  }
}
