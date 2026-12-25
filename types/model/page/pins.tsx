/** The comments on a model. */
import { useCallback, useEffect, useEffectEvent, useState } from 'react';
import { z } from 'zod';
import type { Given, Pin } from '#page/pieces/file-type.ts';
import { PinButton } from '#page/pieces/spots.tsx';
import type { Place, Stage } from './stage.ts';

const point = z.tuple([z.number(), z.number(), z.number()]);
export const view = z.object({ position: point, target: point });
/** The spot of a comment, as the page reads it. What it has to be, `backend.ts` says. */
const place = z.object({
  position: point.optional(),
  object: z.string().optional(),
  camera: view.optional(),
  time: z.number().optional(),
  until: z.number().optional(),
  clip: z.string().optional(),
});
export type Spots = readonly { readonly pin: Pin; readonly place: Place }[];

interface PinsProps {
  stage: Stage;
  spots: Spots;
  chosen: string | undefined;
  choose: (pin: string) => void;
}

/** The stage puts each at its place, and hides it until then. */
export function Pins({ stage, spots, chosen, choose }: PinsProps) {
  const hold = useCallback((layer: HTMLElement | null) => (layer ? stage.hold(layer) : undefined), [stage]);
  useEffect(() => stage.point(new Map(spots.map(({ pin, place: at }) => [pin.id, at]))), [stage, spots]);
  return (
    <div ref={hold} className="pointer-events-none absolute inset-0 isolate overflow-hidden">
      {spots.map(({ pin }) => (
        <span key={pin.id} data-pin={pin.id} hidden className={`pin-place ${pin.id === chosen ? 'on-top' : ''}`}>
          <PinButton pin={pin} chosen={pin.id === chosen} choose={choose} />
        </span>
      ))}
    </div>
  );
}

/** Reads their places, and goes to the one that is chosen. */
export function useSpots(stage: Stage, { pins, chosen }: Given, showAll: () => void): Spots {
  const [last, setLast] = useState<{ pins: readonly Pin[]; spots: Spots }>({ pins: [], spots: [] });
  let { spots } = last;
  if (last.pins !== pins) {
    spots = pins.flatMap((pin) => {
      const { data } = place.safeParse(pin.spot);
      return data ? [{ pin, place: data }] : [];
    });
    setLast({ pins, spots });
  }
  const goTo = useEffectEvent((id: string | undefined) => {
    const at = spots.find(({ pin }) => pin.id === id)?.place;
    if (!at) return;
    if (stage.hides(at)) showAll();
    stage.goTo(at);
  });
  useEffect(() => goTo(chosen), [chosen]);
  return spots;
}
