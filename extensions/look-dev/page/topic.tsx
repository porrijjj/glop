/** How everything stands here: a tab has sections, and a section has examples, each with what it is beside it. */
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { useNear } from '#page/for-pieces.ts';

interface Props {
  name: string;
  /** What it is for and when to use it. */
  about: string;
  children: ReactNode;
}

export const Topic = ({ name, about, children }: Props) => (
  <section aria-label={name} className="topic">
    <header>
      <h2>{name}</h2>
      <p>{about}</p>
    </header>
    {children}
  </section>
);

interface ExampleProps extends Omit<Props, 'about'> {
  about?: ReactNode;
  /** It needs all the room from side to side, so what it is stands above it. */
  wide?: boolean;
}

/** One kind of what the section is about. */
export const Example = ({ name, about, wide = false, children }: ExampleProps) => (
  <section aria-label={name} className={wide ? 'example wide' : 'example'}>
    <header>
      <h3>{name}</h3>
      {about !== undefined && <p>{about}</p>}
    </header>
    <div className="shown">{children}</div>
  </section>
);

interface NamedProps {
  rows: readonly (readonly [label: string, example: ReactNode])[];
  /** They get higher and lower while somebody tries them. */
  grows?: boolean;
}

/** Examples with what each is beside it. */
export const Named = ({ rows, grows = false }: NamedProps) => (
  <dl className="stack">
    {rows.map(([label, example]) => (
      <div key={label} className={grows ? 'named grows' : 'named'}>
        <dt>{example}</dt>
        <dd>{label}</dd>
      </div>
    ))}
  </dl>
);

/** The same thing in several ways, each with what it is under it. */
export const Captioned = ({
  of,
}: {
  of: readonly (readonly [name: string, example: ReactNode, says?: string | undefined])[];
}) => (
  <div className="looks">
    {of.map(([name, example, says]) => (
      <figure key={name}>
        {example}
        <figcaption>
          <strong>{name}</strong>
          {says !== undefined && <span>{says}</span>}
        </figcaption>
      </figure>
    ))}
  </div>
);

/**
 * Menus and popovers stand here as they open, but in the page, where they stay. Their button only shows, or it would open and
 * close them for real.
 */
export function Open({ children }: { children: ReactNode }) {
  const place = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    place.current?.querySelector('button')?.setAttribute('inert', '');
    const own = place.current?.querySelector('[popover]');
    own?.dispatchEvent(new ToggleEvent('beforetoggle', { newState: 'open', oldState: 'closed' }));
  }, []);
  return (
    <div ref={place} className="stays-open">
      {children}
    </div>
  );
}

/** Its place, and what is in it once that comes near the screen, so a tab opens at once whatever is in it. */
export function Soon({ children, size }: { children: ReactNode; size: 'file' | 'text' }) {
  const place = useRef<HTMLDivElement>(null);
  const isNear = useNear(place);
  const [isThere, setThere] = useState(false);
  if (isNear && !isThere) setThere(true);
  return (
    <div ref={place} className={isThere ? undefined : `soon ${size}`}>
      {isThere && children}
    </div>
  );
}

/** Where every link in an example leads, so nobody who tries one gets away from here. */
export const HERE = '#here';
