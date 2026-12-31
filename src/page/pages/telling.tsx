/** What the page has to say wherever somebody is, also before it knows the project. */
import { useEffect, useRef } from 'react';
import { usePlaceIn } from '#page/data/address.ts';
import { toLine } from '#page/data/line-link.ts';
import { hush, type Job, useGoesOn, useLoud } from '#page/data/notifications.ts';
import { useNewGlopper } from '#page/data/updates.ts';
import { Toasts } from '#page/pieces/toast.tsx';
import { hideToast, showToast } from '#page/pieces/toasts.ts';
import { sayPart } from '#page/pieces/words.ts';

const WAITING: Job = { id: 'waiting', title: 'Waiting to update Glopper', done: () => {} };

export function Telling() {
  useLoudToasts();
  useDownload();
  useWaiting();
  return <Toasts />;
}

/** Every loud notification has a toast. One that has happened stays until somebody closes it. */
function useLoudToasts() {
  const loud = useLoud();
  const place = usePlaceIn();
  const before = useRef<readonly string[]>([]);
  // Each stays where it is when somebody goes elsewhere, and then leads to its record from there
  useEffect(() => {
    const ids = loud.map(({ id }) => id);
    for (const id of before.current) if (!ids.includes(id)) hideToast(id);
    for (const one of loud) {
      const { id, title, says } = one;
      const about = 'about' in one ? one.about : undefined;
      showToast(id, {
        title,
        says,
        about: about && { name: about.name, ...toLine(place, about) },
        onClose: 'at' in one ? () => hush(id) : undefined,
      });
    }
    before.current = ids;
  }, [loud, place]);
}

/** A newer Glopper is downloaded by itself, so nobody else would say why the computer is busy. */
function useDownload() {
  const { coming, ready } = useNewGlopper();
  const { version, got } = coming ?? {};
  useGoesOn(
    version === undefined
      ? null
      : {
          id: 'download',
          title: `Downloading Glopper ${version}`,
          says: got && sayPart(got.bytes, got.of),
          share: got && got.bytes / got.of,
          done: `Glopper ${version} downloaded`,
          failed: `Couldn’t download Glopper ${version}`,
        },
    { isFailed: !ready },
  );
}

/** An update that waits for commands closes the page later, when somebody may do something else. */
function useWaiting() {
  const { isWaiting } = useNewGlopper();
  useGoesOn(isWaiting ? WAITING : null);
}
