import type { ReactNode } from 'react';

/** What a piece is and what it is for, and the real thing beside it. */
export interface Topic {
  name: string;
  about: string;
  shown: ReactNode;
}

/** Where every link in an example leads, so nobody who tries one gets away from here. */
export const HERE = '#here';

export const Shown = ({ name, about, shown }: Topic) => (
  <section aria-label={name} className="topic">
    <header>
      <h2>{name}</h2>
      <p>{about}</p>
    </header>
    <div className="examples">{shown}</div>
  </section>
);

/** Examples with what each is beside it. */
export const Named = ({ rows }: { rows: readonly (readonly [label: string, example: ReactNode])[] }) => (
  <dl className="stack">
    {rows.map(([label, example]) => (
      <div key={label} className="named">
        <dt>{example}</dt>
        <dd>{label}</dd>
      </div>
    ))}
  </dl>
);
