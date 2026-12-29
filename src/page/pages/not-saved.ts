/** Says it when something could not be saved that the page had shown already, wherever somebody is by then. */
import { useEffect, useEffectEvent } from 'react';
import { useNotSaved } from '#page/data/pressed.ts';
import { hideToast, showToast } from '#page/pieces/toasts.ts';

const toastOf = (id: number) => `not-saved ${id}`;

export function useNotSavedToasts() {
  const { failed, forget } = useNotSaved();
  const close = useEffectEvent(forget);
  useEffect(() => {
    for (const { id, title, why } of failed)
      if (title !== undefined) showToast(toastOf(id), { title, says: why, onClose: () => close(id) });
    return () => {
      for (const { id } of failed) hideToast(toastOf(id));
    };
  }, [failed]);
}
