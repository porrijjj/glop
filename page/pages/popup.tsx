/**
 * What is open over the page. There is one popup, and it shows the last link of the address. Those under it stay as they
 * are, only hidden, so going back shows each as it was left.
 */
import { useQuery } from '@tanstack/react-query';
import { Activity, useEffect, useLayoutEffect, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { closeLink, nameLink, type Link } from '#page/data/address.ts';
import { useConnection } from '#page/data/connection.ts';
import { memory } from '#page/data/memory.ts';
import { useProject } from '#page/data/project.ts';
import { Icon } from '#page/pieces/icon.tsx';
import { Room } from '#page/pieces/room.tsx';
import { Says } from '#page/pieces/says.tsx';
import { Kept } from './kept.tsx';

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
      className="popup flex-col overflow-hidden rounded-3 bg-page text-ink shadow-2 backdrop:bg-veil open:flex"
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
  const { name, gone } = useNamed(link);
  return (
    <div ref={layer} className="flex min-h-0 flex-col">
      <header className="flex min-h-title flex-none items-center gap-4 border-b border-line px-5 py-1">
        {before && <Back to={before} />}
        <h2 id={title} className="text-4 leading-1 font-2 tracking-snug wrap-anywhere">
          {name}
        </h2>
        <span className="flex-1" />
        <Button label="Close" icon="close" />
      </header>
      <Room>
        {gone ? <Says>This {link.kind} is no longer available.</Says> : <Says>{name}</Says>}
        <Kept place={placeOf(link)} />
      </Room>
    </div>
  );
}

function Back({ to }: { to: Link }) {
  const { name } = useNamed(to);
  return <Button label={name === undefined ? 'Back' : `Back to ${name}`} icon="left" />;
}

/** The way back and Close do the same: they take away what is on top. */
const Button = ({ label, icon }: { label: string; icon: string }): ReactNode => (
  <button
    type="button"
    title={label}
    aria-label={label}
    onClick={closeLink}
    className="flex min-h-control-2 flex-none cursor-pointer items-center rounded-2 px-2 text-2 hover:bg-sunk"
  >
    <Icon name={icon} />
  </button>
);

/** What a link opens is called, and whether it isn't there any more. */
function useNamed(link: Link) {
  const { ask } = useConnection();
  const { id: project } = useProject();
  const asks = link.kind === 'file' ? undefined : link.record;
  const { data, error } = useQuery(
    ask.show.queryOptions({ project, name: asks ?? '' }, { enabled: asks !== undefined, meta: { told: true } }),
  );
  if (link.kind === 'file') return { name: link.path.split('/').at(-1), gone: false };
  if (error) return { name: undefined, gone: true };
  if (link.kind === 'record') return { name: data?.row.name, gone: false };
  const step = data?.asset?.steps.find(({ id }) => id === link.step);
  return { name: data?.asset?.parts.find(({ id }) => id === step?.part)?.name, gone: Boolean(data) && !step };
}
