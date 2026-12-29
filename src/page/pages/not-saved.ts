/** Says it when something could not be saved that the page had shown already, wherever somebody is by then. */
import { useEffect, useEffectEvent } from 'react';
import { usePlaceIn } from '#page/data/address.ts';
import { toLine } from '#page/data/line-link.ts';
import { useNotSaved } from '#page/data/pressed.ts';
import { hideToast, showToast } from '#page/pieces/toasts.ts';

const toastOf = (id: number) => `not-saved ${id}`;

export function useNotSavedToasts() {
  const { failed, forget } = useNotSaved();
  const place = usePlaceIn();
  const close = useEffectEvent(forget);
  useEffect(
    () => () => {
      for (const { id } of failed) hideToast(toastOf(id));
    },
    [failed],
  );
  // Each stays where it is when somebody goes elsewhere, and then leads to its record from there
  useEffect(() => {
    for (const { id, title, about, why } of failed)
      if (title !== undefined)
        showToast(toastOf(id), {
          title,
          about: about && { name: about.name, ...toLine(place, about) },
          says: why,
          onClose: () => close(id),
        });
  }, [failed, place]);
}
