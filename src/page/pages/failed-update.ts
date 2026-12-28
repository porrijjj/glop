/** Says it when Glopper is open again after an update that failed, or somebody could think that it worked. */
import { useEffect } from 'react';
import { memory } from '#page/data/memory.ts';
import { notUpdatedTo, type Update } from '#page/data/updates.ts';
import { showToast } from '#page/pieces/toasts.ts';

/** Once somebody has closed it, it doesn't come back in this window. */
export function useFailedUpdate({ version, why }: Partial<NonNullable<Update['stopped']>> = {}) {
  useEffect(() => {
    if (version === undefined || memory.failedUpdate.recall('', '') === true) return;
    const onClose = () => memory.failedUpdate.remember('', '', true);
    showToast('failed-update', { title: notUpdatedTo(version), says: why, onClose });
  }, [version, why]);
}
