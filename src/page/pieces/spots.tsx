/** Comments on a picture, also on one that moves: a pin with its number, and the frame somebody drew around a part. */
import { useRef, useState, type PointerEvent, type ReactNode } from 'react';
import type { Pin } from './file-type.ts';

/** Left, top, width and height, each as a share of the picture. One without a size is a point. */
export type Box = readonly [left: number, top: number, width: number, height: number];

interface PinProps {
  pin: Pin;
  chosen: boolean;
  choose: (id: string) => void;
}

const PIN =
  'pin pointer-events-auto grid h-control-1 w-control-1 cursor-pointer place-items-center rounded-full text-1 font-2 shadow-3';
const pinLooks = {
  chosen: 'bg-mark text-over-ink',
  resolved: 'bg-pin-done text-over hover:bg-pin-point',
  open: 'bg-pin text-over hover:bg-pin-point',
};

export function PinButton({ pin: { id, number, text, resolved }, chosen, choose }: PinProps) {
  const look = chosen ? 'chosen' : resolved ? 'resolved' : 'open';
  return (
    <button
      type="button"
      title={text}
      aria-current={chosen}
      onClick={() => choose(id)}
      className={`${PIN} ${pinLooks[look]}`}
    >
      {number}
    </button>
  );
}

interface Props {
  /** The picture. */
  children: ReactNode;
  spots: readonly { pin: Pin; box: Box }[];
  chosen: string | undefined;
  choose: (id: string) => void;
  /** What to do with a click or a drawn frame. Nobody is pointing without it. */
  point: ((box: Box) => void) | undefined;
}

type Point = readonly [x: number, y: number];
const between = ([a, b]: Point, [c, d]: Point): Box => [
  Math.min(a, c),
  Math.min(b, d),
  Math.abs(a - c),
  Math.abs(b - d),
];
/** A picture seen from close by shows the difference. */
const fine = (share: number) => Math.round(share * 1e5) / 1e5;
const percent = (share: number) => `${share * 100}%`;
const placeOf = ([left, top, width, height]: Box) => ({
  left: percent(left),
  top: percent(top),
  width: percent(width),
  height: percent(height),
});

const share = (at: number) => Math.max(0, Math.min(1, at));
const shareOf = ({ clientX, clientY, currentTarget }: PointerEvent): Point => {
  const { left, top, width, height } = currentTarget.getBoundingClientRect();
  return [share((clientX - left) / width), share((clientY - top) / height)];
};

const Spot = ({ box, ...pin }: PinProps & { box: Box }) => (
  <>
    {(box[2] > 0 || box[3] > 0) && (
      <i
        className={`pointer-events-none spot-frame ${pin.chosen ? 'z-above border-mark' : 'border-over'}`}
        style={placeOf(box)}
      />
    )}
    <span
      className={`pin-place ${pin.chosen ? 'z-above' : ''}`}
      style={{ left: percent(box[0]), top: percent(box[1]) }}
    >
      <PinButton {...pin} />
    </span>
  </>
);

export function Spots({ children, spots, chosen, choose, point }: Props) {
  const [draft, setDraft] = useState<Box>();
  const from = useRef<{ share: Point; at: Point }>(null);
  const hold = (event: PointerEvent) => {
    if (!point || event.button !== 0 || event.target !== event.currentTarget) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    from.current = { share: shareOf(event), at: [event.clientX, event.clientY] };
  };
  const letGo = (event: PointerEvent) => {
    if (!from.current) return;
    const { share: start, at } = from.current;
    const isClick = Math.hypot(event.clientX - at[0], event.clientY - at[1]) < 5;
    const [left, top, width, height] = isClick ? ([...start, 0, 0] as const) : between(start, shareOf(event));
    stop();
    point?.([fine(left), fine(top), fine(width), fine(height)]);
  };
  const stop = () => {
    from.current = null;
    setDraft(undefined);
  };
  return (
    <>
      {children}
      <div
        className={`absolute inset-0 isolate ${point ? 'cursor-crosshair touch-none' : 'pointer-events-none'}`}
        onPointerDown={hold}
        onPointerMove={(event) => from.current && setDraft(between(from.current.share, shareOf(event)))}
        onPointerUp={letGo}
        onPointerCancel={stop} // the finger scrolls the page instead
      >
        {spots.map(({ pin, box }) => (
          <Spot key={pin.id} pin={pin} box={box} chosen={pin.id === chosen} choose={choose} />
        ))}
        {draft && <i className="spot-frame border-mark" style={placeOf(draft)} />}
      </div>
    </>
  );
}
