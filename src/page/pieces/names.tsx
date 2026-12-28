/** Everybody who chose something, for when you point at it. */
import type { ComponentProps } from 'react';
import { besideIt } from './glance.tsx';
import { RecordName } from './record-name.tsx';

export type Somebody = ComponentProps<typeof RecordName>;

/** With the names of all of them, for whoever can't see that list. */
export const saying = (text: string, joined: string, who: readonly Somebody[]): string =>
  who.length === 0 ? text : text + joined + who.map(({ name }) => name).join(', ');

/** The names of all of them beside it, as its props. */
export const listOf = (who: readonly Somebody[]) =>
  who.length === 0
    ? {}
    : besideIt(
        <div className="grid w-fit max-w-full gap-1 rounded-3 border border-line bg-raised px-3 py-2 text-2">
          {who.map((one) => (
            <RecordName key={one.record?.id ?? one.name} {...one} />
          ))}
        </div>,
      );
