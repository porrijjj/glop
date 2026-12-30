/** Says it when Glopper could not be updated, or somebody could think that it worked. */
import { useEffect } from 'react';
import { memory } from '#page/data/memory.ts';
import { hush, say } from '#page/data/notifications.ts';
import { notUpdatedTo, type useNewGlopper } from '#page/data/updates.ts';

const FAILED = 'failed-update';

/** Said once, it only comes back when the next try fails. Somebody who sees it in the list, which `isListed` says, needs no toast. */
export function useFailedUpdate({ isTold, stopped }: ReturnType<typeof useNewGlopper>, isListed: boolean) {
  const { version, why } = stopped ?? {};
  useEffect(() => {
    if (!isTold) return;
    if (version === undefined) memory.failedUpdate.forget('', '');
    else if (memory.failedUpdate.recall('', '') !== true) {
      say({ id: FAILED, title: notUpdatedTo(version), says: why, isProblem: true, isLoud: true });
      memory.failedUpdate.remember('', '', true);
    }
    if (version === undefined || isListed) hush(FAILED);
  }, [isTold, version, why, isListed]);
}
