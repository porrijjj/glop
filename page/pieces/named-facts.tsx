/** Facts, each under or beside its name. One without a value isn't given. */
import type { ReactNode } from 'react';

interface Props {
  facts: readonly { id: string; name: string; value: ReactNode }[];
}

/** Everything about a record: each under its name, in as many columns as fit. */
export const Sheet = ({ facts }: Props) => (
  <dl className="sheet gap-x-5 gap-y-4 text-2">
    {facts.map(({ id, name, value }) => (
      <div key={id}>
        <dt className="mb-1 text-1 text-soft">{name}</dt>
        <dd className="font-2 wrap-anywhere">{value}</dd>
      </div>
    ))}
  </dl>
);

/** A few to read, each beside its name. */
export const Pairs = ({ facts }: Props) => (
  <dl className="grid gap-1 text-2 wrap-anywhere">
    {facts.map(({ id, name, value }) => (
      <div key={id} className="flex gap-2">
        <dt className="w-fact-name flex-none text-soft">{name}</dt>
        <dd className="flex-1">{value}</dd>
      </div>
    ))}
  </dl>
);
