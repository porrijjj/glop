/**
 * What is open over the page. There is one popup, and it shows the last link of the address. Those under it stay as they
 * are, only hidden, so going back shows each as it was left.
 */
import { Activity, useEffect, useLayoutEffect, useRef, type KeyboardEvent } from 'react';
import { closeLink, nameLink, type Link } from '#page/data/address.ts';
import { memory } from '#page/data/memory.ts';
import { useProject } from '#page/data/project.ts';
import { Room } from '#page/pieces/room.tsx';
import { Says } from '#page/pieces/says.tsx';
import { Kept } from '#page/views/kept.tsx';
import { FileOver } from './file-over.tsx';
import { PopupTitle, useNamed } from './popup-title.tsx';

const placeOf = (link: Link) => `over/${nameLink(link)}`;

export function Popup({ links }: { links: readonly Link[] }) {
  const { id } = useProject();
  // One that is closed starts anew when it is opened again
  const open = useRef<string[]>([]);
  useEffect(() => {
    const now = links.map(placeOf);
    for (const place of open.current) if (!now.includes(place)) memory.scroll.forget(id, place);
    open.current = now;
  }, [id, links]);
  return links.length > 0 && <Dialog links={links} />;
}

function Dialog({ links }: { links: readonly Link[] }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const { current } = dialog;
    const closed = () => current?.open === false && closeLink(); // by the browser itself
    current?.addEventListener('close', closed);
    return () => {
      current?.removeEventListener('close', closed);
      current?.close(); // which gives the focus back to what opened it
    };
  }, []);
  useLayoutEffect(() => {
    if (dialog.current?.open === false) dialog.current.showModal(); // also when one more was under the one it closed
  });
  return (
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- Escape and a click beside it close any popup
    <dialog
      ref={dialog}
      aria-labelledby={titleId(links.length - 1)}
      onKeyDown={escape}
      onCancel={(event) => {
        event.preventDefault();
        closeLink();
      }}
      onClick={({ target, currentTarget }) => target === currentTarget && closeLink()}
      className={`flex-col overflow-hidden rounded-3 bg-page text-ink shadow-2 backdrop:bg-veil open:flex ${links.at(-1)?.kind === 'file' ? 'popup-file' : 'popup'}`}
    >
      {links.map((link, i) => (
        <Activity key={nameLink(link)} mode={i === links.length - 1 ? 'visible' : 'hidden'}>
          <Layer link={link} before={links[i - 1]} title={titleId(i)} />
        </Activity>
      ))}
    </dialog>
  );
}

const titleId = (at: number) => `popup-${at}`;

/** An open menu and the whole screen take Escape first, and so does whatever is open inside and says so. */
function escape(event: KeyboardEvent) {
  if (event.key !== 'Escape' || event.defaultPrevented || event.nativeEvent.isComposing) return;
  if (document.fullscreenElement || document.querySelector(':popover-open')) return;
  event.preventDefault();
  closeLink();
}

function Layer({ link, before, title }: { link: Link; before: Link | undefined; title: string }) {
  const layer = useRef<HTMLDivElement>(null);
  const focus = useRef<Element>(null);
  useLayoutEffect(() => {
    const { current } = layer;
    const last = focus.current instanceof HTMLElement && focus.current.isConnected ? focus.current : null;
    (last ?? current?.querySelector('button'))?.focus({ preventScroll: true });
    return () => {
      focus.current = current?.contains(document.activeElement) === true ? document.activeElement : null;
    };
  }, []);
  return (
    <div ref={layer} className="flex min-h-0 flex-1 flex-col">
      {link.kind === 'file' ? (
        <FileOver link={link} before={before} title={title} />
      ) : (
        <Named link={link} before={before} title={title} />
      )}
    </div>
  );
}

/** Only its name, until Details are here. */
function Named({ link, before, title }: { link: Link; before: Link | undefined; title: string }) {
  const { name, gone } = useNamed(link);
  return (
    <>
      <PopupTitle id={title} before={before}>
        <span className="text-4 leading-1 font-2 tracking-snug">{name}</span>
      </PopupTitle>
      <Room>
        {gone ? <Says>This {link.kind} is no longer available.</Says> : <Says>{name}</Says>}
        <Kept place={placeOf(link)} />
      </Room>
    </>
  );
}
