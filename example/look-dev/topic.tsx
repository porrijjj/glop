import type { ReactNode } from 'react';

/** What a piece is and what it is for, and the real thing beside it. */
export interface Topic {
  name: string;
  about: string;
  shown: ReactNode;
}

export const Shown = ({ name, about, shown }: Topic) => (
  <section aria-label={name} className="topic border-t border-line py-6 first:border-t-0 first:pt-2">
    <header>
      <h2 className="text-4 leading-1 font-3 tracking-snug">{name}</h2>
      <p className="mt-1 text-soft">{about}</p>
    </header>
    <div className="shown grid content-start gap-4">{shown}</div>
  </section>
);

/** Examples with what each is beside it. */
export const Named = ({ rows }: { rows: readonly (readonly [label: string, example: ReactNode])[] }) => (
  <dl className="grid gap-3">
    {rows.map(([label, example]) => (
      <div key={label} className="named">
        <dt>{example}</dt>
        <dd className="text-soft">{label}</dd>
      </div>
    ))}
  </dl>
);
