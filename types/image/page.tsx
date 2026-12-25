/** Shows pictures. */
import { useCallback, useEffect, useEffectEvent, useState, useSyncExternalStore } from 'react';
import { z } from 'zod';
import type { Cover, File } from '#calls/shapes/files.ts';
import type { FileType, Full, Given, Pane, Pin } from '#page/pieces/file-type.ts';
import { Spots, type Box } from '#page/pieces/spots.tsx';
import { Lens } from './page/lens.ts';
import { Linked } from './page/linked.tsx';

const share = z.number().min(0).max(1);
const place = z.object({ box: z.tuple([share, share, share, share]) });
const seen = z.object({ scale: z.number(), x: z.number(), y: z.number(), room: z.tuple([z.number(), z.number()]) });

type Size = readonly [width: number, height: number];
interface Shown {
  url: string;
  size: Size;
}

/** A picture is loaded out of sight first, so an earlier save stays until the new one is there. */
function usePicture(file: File | undefined) {
  const [shown, setShown] = useState<Shown>();
  const [damaged, setDamaged] = useState<string>();
  const url = file?.url;
  useEffect(() => {
    if (url === undefined) return () => {};
    const image = new Image();
    let left = false;
    image.src = url;
    image.decode().then(
      () => left || setShown({ url, size: [image.naturalWidth, image.naturalHeight] }),
      () => left || setDamaged(url),
    );
    return () => {
      left = true;
      image.src = '';
    };
  }, [url]);
  const state: Pane['state'] = url !== undefined && damaged === url ? 'damaged' : shown ? 'there' : {};
  const known =
    file?.width !== undefined && file.height !== undefined ? ([file.width, file.height] as const) : undefined;
  return { url: shown?.url, size: shown?.url === url ? shown?.size : (known ?? shown?.size), state };
}

const larger = (one: Size | undefined, other: Size | undefined) =>
  one && other && other[0] * other[1] > one[0] * one[1] ? other : (one ?? other);

/** Zooming and moving, and going to the spot of the chosen comment. */
function useLens({ before, chosen, point, wheel }: Given, spots: readonly { pin: Pin; box: Box }[], size?: Size) {
  const [lens] = useState(() => new Lens(seen.safeParse(before).data));
  const [width, height] = size ?? [];
  useEffect(() => {
    if (width !== undefined && height !== undefined) lens.load([width, height]);
  }, [lens, width, height]);
  useEffect(() => lens.set({ wheel, pointing: point !== undefined }), [lens, wheel, point]);
  const goTo = useEffectEvent((id: string | undefined) => {
    const box = spots.find(({ pin }) => pin.id === id)?.box;
    if (box) lens.show([box[0] + box[2] / 2, box[1] + box[3] / 2]);
  });
  useEffect(() => goTo(chosen), [chosen]);
  return lens;
}

const HAND = 'cursor-grab active:cursor-grabbing';
const Sheet = ({ url, says }: { url: string; says: string }) => (
  <img src={url} alt={says} draggable={false} decoding="sync" className="size-full object-contain" />
);

function useFull(given: Given): Full {
  const { files, frame, pins, chosen, choose, point, wheel } = given;
  const [first, second] = files;
  const pictures = [usePicture(first), usePicture(second)] as const;
  const spots = pins.flatMap((pin) => {
    const { data } = place.safeParse(pin.spot);
    return data ? [{ pin, box: data.box }] : [];
  });
  const both = larger(pictures[0].size, pictures[1].size); // two are drawn at the same size
  const lens = useLens(given, spots, both);
  const { away, whole } = useSyncExternalStore(lens.follow, lens.now);
  const open = useCallback(
    (glass: HTMLElement | null) => {
      const sheet = glass?.firstElementChild;
      return glass && sheet instanceof HTMLElement ? lens.open(glass, sheet) : undefined;
    },
    [lens],
  );
  const paneOf = (file: File, { url, size, state }: ReturnType<typeof usePicture>, on: boolean): Pane => ({
    state,
    ...(size && { measured: { width: size[0], height: size[1] } }),
    ...(both && !away && { rest: both }),
    shows: (
      <div ref={open} className={`lens ${wheel || away ? HAND : ''} ${away ? 'touch-none' : 'touch-pan'}`}>
        <div className="absolute">
          <Spots
            spots={on ? spots : []}
            chosen={chosen}
            choose={choose}
            point={on && point ? (box) => point({ box: [...box] }) : undefined}
          >
            {url !== undefined && (
              <Sheet url={url} says={`${file.name}${wheel ? '. Drag to pan, scroll to zoom' : ''}`} />
            )}
          </Spots>
        </div>
      </div>
    ),
  });
  return {
    view: frame([paneOf(first, pictures[0], true), ...(second ? [paneOf(second, pictures[1], false)] : [])]),
    buttons: [
      away
        ? { icon: 'fit', label: 'Fit to view', press: () => lens.rest() }
        : { icon: 'actual', label: 'Actual size', press: () => lens.actual(), off: whole },
    ],
    seen: () => lens.seen,
  };
}

type Bringing = Parameters<NonNullable<FileType['draw']>>[1];

/** Another thread draws it, and gives back all the memory a large picture took. */
async function draw({ url }: Cover, { load, signal }: Bringing): Promise<Blob | undefined> {
  if (url === undefined) return undefined;
  const content = await load(url, { signal });
  const worker = new Worker(new URL('page/draw.ts', import.meta.url), { type: 'module' });
  try {
    return await new Promise<Blob | undefined>((resolve, reject) => {
      worker.addEventListener('message', ({ data }: MessageEvent<Blob | null>) => resolve(data ?? undefined));
      worker.addEventListener('error', () => reject(new Error("The small picture can't be drawn")));
      worker.postMessage(content);
    });
  } finally {
    worker.terminate();
  }
}

/** Nobody measures one on another website, so there its address has to say it. */
const doesMove = ({ moves, link, url }: Cover) =>
  moves ?? (link !== undefined && url !== undefined && /\.gif$/iu.test(new URL(url).pathname));

export default {
  badge: (file) => doesMove(file) && 'GIF',
  Linked,
  Alive: ({ file, there }) =>
    doesMove(file) && <img src={file.url} alt={file.name} onLoad={there} className="size-full object-contain" />,
  Inline: ({ file: { url, name, width, height }, href }) => (
    <a href={href} aria-label={`Open ${name}`} className="block w-fit cursor-zoom-in">
      <img src={url} alt="" width={width} height={height} className="h-auto max-w-full rounded-2" />
    </a>
  ),
  useFull,
  compares: true,
  fullScreen: true,
  hint: 'Click a spot or drag a box.',
  draw,
} satisfies FileType;
