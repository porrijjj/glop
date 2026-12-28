/** Says it when Glopper could not be updated, or somebody could think that it worked. */
import { useEffect } from 'react';
import { memory } from '#page/data/memory.ts';
import { notUpdatedTo, type useNewGlopper } from '#page/data/updates.ts';
import { hideToast, showToast } from '#page/pieces/toasts.ts';

const TOAST = 'failed-update';

/** Once somebody has closed it or seen it in the list, which `isListed` says, it only comes back when the next try fails. */
export function useFailedUpdate({ isTold, stopped }: ReturnType<typeof useNewGlopper>, isListed: boolean) {
  const { version, why } = stopped ?? {};
  useEffect(() => {
    if (!isTold) return;
    const onClose = () => memory.failedUpdate.remember('', '', true);
    if (version === undefined) memory.failedUpdate.forget('', '');
    else if (isListed) onClose();
    if (version === undefined || memory.failedUpdate.recall('', '') === true) hideToast(TOAST);
    else showToast(TOAST, { title: notUpdatedTo(version), says: why, onClose });
  }, [isTold, version, why, isListed]);
}
