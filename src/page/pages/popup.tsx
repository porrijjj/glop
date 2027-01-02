/**
 * What is open over the page. There is one popup, and it shows the last link of the address. Those under it stay as they
 * are, only hidden, so going back shows each as it was left. Settings hides all of these the same way.
 */
import { Activity, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useAskAhead } from '#page/data/ahead.ts';
import { isInProject, nameLink, placeOver, type Link, type LinkInProject } from '#page/data/address.ts';
import { startAnew } from '#page/data/memory.ts';
import { useProject } from '#page/data/project.ts';
import { useMoment } from '#page/pieces/skeleton.tsx';
import { Opened } from './opened.tsx';
import { PopupFrame } from './popup-frame.tsx';
import { sizeSoFar, useSize } from './popup-size.ts';

export function Popup({ links: all }: { links: readonly Link[] }) {
  const links = useMemo(() => all.filter(isInProject), [all]);
  const { id } = useProject();
  useAskAhead();
  // One that is closed starts anew when it is opened again
  const open = useRef<string[]>([]);
  useEffect(() => {
    const now = links.map(placeOver);
    for (const place of open.current.filter((one) => !now.includes(one))) startAnew(id, place);
    open.current = now;
  }, [id, links]);
  const last = links.at(-1);
  return (
    last && (
      <Activity mode={last === all.at(-1) ? 'visible' : 'hidden'}>
        <Dialog all={all} links={links} last={last} />
      </Activity>
    )
  );
}

interface DialogProps {
  /** With Settings, wherever that is among them. */
  all: readonly Link[];
  links: readonly LinkInProject[];
  last: LinkInProject;
}

function Dialog({ all, links, last }: DialogProps) {
  const [here, setHere] = useState<string>();
  const size = useSize(last, here);
  // Until the size of the next one is known, it is as wide as before and as high as most
  const [{ size: kept, depth }, keep] = useState({ size, depth: 0 });
  if (size !== null && (size !== kept || depth !== links.length)) keep({ size, depth: links.length });
  // What comes at once shows only when all of it is there, and anything else says that it is coming
  const isSlow = useMoment(size === null);
  // The size of a file is known without drawing it, so what is under it stays until then, unless a file was there before
  const isUnder =
    depth < links.length && size === null && !isSlow && kept !== null && last.kind === 'file' && links.length > 1;
  const shown = links.length - (isUnder ? 2 : 1);
  return (
    <PopupFrame
      title={titleId(shown)}
      keepsEscape={last.kind === 'run'}
      size={size ?? (isUnder ? kept : sizeSoFar(last, kept, isSlow))}
    >
      {/* A file can take the place of another one, and what is around them stays */}
      {links.map((link, i) => (
        <Activity key={link.kind === 'file' ? `file ${i}` : nameLink(link)} mode={i === shown ? 'visible' : 'hidden'}>
          <Layer link={link} before={all[all.indexOf(link) - 1]} title={titleId(i)} onHere={setHere} />
        </Activity>
      ))}
    </PopupFrame>
  );
}

const titleId = (at: number) => `popup-${at}`;

interface LayerProps {
  link: LinkInProject;
  before: Link | undefined;
  title: string;
  /** Told the place of what is as high as all it holds, each time that shows. */
  onHere: (place: string) => void;
}

function Layer({ link, before, title, onHere }: LayerProps) {
  const name = placeOver(link);
  const tell = useCallback(() => onHere(name), [onHere, name]);
  const layer = useRef<HTMLDivElement>(null);
  const focus = useRef<Element>(null);
  useLayoutEffect(() => {
    const { current } = layer;
    const last = focus.current instanceof HTMLElement && focus.current.isConnected ? focus.current : null;
    (last ?? current?.querySelector<HTMLElement>('[data-first]'))?.focus({ preventScroll: true });
    return () => {
      focus.current = current?.contains(document.activeElement) === true ? document.activeElement : null;
    };
  }, []);
  return (
    <div ref={layer} className="flex min-h-0 flex-1 flex-col">
      <Opened link={link} before={before} title={title} onHere={tell} />
    </div>
  );
}
