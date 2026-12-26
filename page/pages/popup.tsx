/**
 * What is open over the page. There is one popup, and it shows the last link of the address. Those under it stay as they
 * are, only hidden, so going back shows each as it was left.
 */
import { Activity, useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { useAskAhead } from '#page/data/ahead.ts';
import { closeLink, nameLink, placeOver, type Link } from '#page/data/address.ts';
import { memory } from '#page/data/memory.ts';
import { useProject } from '#page/data/project.ts';
import { Loading } from '#page/pieces/loading.tsx';
import { FileOver } from './file-over.tsx';
import { PartOver } from './part-over.tsx';
import { HereContext, useSize } from './popup-size.ts';
import { RecordOver } from './record-over.tsx';

export function Popup({ links }: { links: readonly Link[] }) {
  const { id } = useProject();
  useAskAhead();
  // One that is closed starts anew when it is opened again
  const open = useRef<string[]>([]);
  useEffect(() => {
    const now = links.map(placeOver);
    for (const place of open.current.filter((one) => !now.includes(one))) {
      memory.scroll.leave(id, place);
      memory.row.leave(id, place);
    }
    open.current = now;
  }, [id, links]);
  const last = links.at(-1);
  return last && <Dialog links={links} last={last} />;
}

function Dialog({ links, last }: { links: readonly Link[]; last: Link }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [here, setHere] = useState<string>();
  const size = useSize(last, here);
  // Until the size of the next one is known, it is as wide as before and as high as most
  const [kept, keep] = useState(size);
  if (size !== null && size !== kept) keep(size);
  // The size of a file is known without drawing it, so what is under it stays until then
  const isUnder = size === null && kept !== null && last.kind === 'file' && links.length > 1;
  const shown = links.length - (isUnder ? 2 : 1);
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
      aria-labelledby={titleId(shown)}
      onKeyDown={escape}
      onCancel={(event) => {
        event.preventDefault();
        closeLink();
      }}
      onClick={({ target, currentTarget }) => target === currentTarget && closeLink()}
      className={`over-page flex-col overflow-hidden rounded-3 bg-page text-ink shadow-2 backdrop:bg-veil open:flex ${size ?? (kept === null ? 'popup opacity-none' : isUnder ? kept : `${kept} popup-coming`)}`}
    >
      {links.map((link, i) => (
        <Activity key={nameLink(link)} mode={i === shown ? 'visible' : 'hidden'}>
          <Layer link={link} before={links[i - 1]} title={titleId(i)} onHere={setHere} />
        </Activity>
      ))}
      {/* A file says itself that it is coming, in its own place */}
      <Loading loading={size === null && last.kind !== 'file'} icon="file" clear>
        {null}
      </Loading>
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

interface LayerProps {
  link: Link;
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
    (last ?? current?.querySelector('button'))?.focus({ preventScroll: true });
    return () => {
      focus.current = current?.contains(document.activeElement) === true ? document.activeElement : null;
    };
  }, []);
  return (
    <div ref={layer} className="flex min-h-0 flex-1 flex-col">
      {link.kind === 'file' ? (
        <FileOver link={link} before={before} title={title} />
      ) : link.kind === 'record' ? (
        <HereContext value={tell}>
          <RecordOver link={link} before={before} title={title} />
        </HereContext>
      ) : (
        <PartOver link={link} before={before} title={title} />
      )}
    </div>
  );
}
