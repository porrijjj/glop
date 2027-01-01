/** How everything in Look dev is shown: what it is for, examples, rules, and where it is used. */
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { useNear } from '#page/for-pieces.ts';

interface Example {
  name: string;
  shows: ReactNode;
  /** Left out for one that is as wide as what it shows. `card` puts three side by side and `half` two, and `most` is two of three. */
  size?: 'own' | 'card' | 'half' | 'most' | 'wide';
}

/** What the file of a component or a pattern gives. */
export interface Part {
  name: string;
  /** What it is for, in one sentence. */
  about: string;
  examples: readonly Example[];
  rules: readonly string[];
}

interface BoxProps {
  name: string;
  about: string;
  /** Tells where it is, so somebody can go there. */
  id: string;
  children: ReactNode;
}

/** One part, with a line above all but the first. */
export const Box = ({ name, about, id, children }: BoxProps) => (
  <section aria-label={name} data-part={id} className="part">
    <header>
      <h2>{name}</h2>
      <p>{about}</p>
    </header>
    {children}
  </section>
);

interface BlockProps {
  name: string;
  about?: string;
  children: ReactNode;
}

export const Block = ({ name, about, children }: BlockProps) => (
  <div className="block-of">
    <div>
      <h3>{name}</h3>
      {about !== undefined && <p className="about">{about}</p>}
    </div>
    {children}
  </div>
);

export const Examples = ({ of }: { of: readonly Example[] }) => (
  <div className="examples">
    {of.map(({ name, shows, size = 'own' }) => (
      <section key={name} aria-label={name} className={`example ${size}`}>
        <h4>{name}</h4>
        <div className="shown">{shows}</div>
      </section>
    ))}
  </div>
);

export const Rules = ({ of }: { of: readonly string[] }) => (
  <Block name="Rules">
    <ul className="rules">
      {of.map((rule) => (
        <li key={rule}>{rule}</li>
      ))}
    </ul>
  </Block>
);

interface ShownProps {
  part: Part;
  id: string;
  /** The names of the patterns it is part of. */
  usedIn?: readonly string[];
}

export const Shown = ({ part: { name, about, examples, rules }, id, usedIn }: ShownProps) => (
  <Box {...{ name, about, id }}>
    <Block name="Examples">
      <Examples of={examples} />
    </Block>
    <Rules of={rules} />
    {usedIn !== undefined && usedIn.length > 0 && (
      <Block name="Used in">
        <p className="quiet">{usedIn.join(', ')}</p>
      </Block>
    )}
  </Box>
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
