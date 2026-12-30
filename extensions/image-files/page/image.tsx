/** Shows pictures. */
import { useCallback, useEffect, useEffectEvent, useLayoutEffect, useState, useSyncExternalStore } from 'react';
import { z } from 'zod';
import {
  Fitted,
  Spots,
  type Box,
  type Cover,
  type File,
  type FileType,
  type Full,
  type Given,
  type Pane,
  type Pin,
} from '#page/for-extensions.ts';
import { Lens } from './lens.ts';
import { Linked } from './linked.tsx';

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
  // Its frame has another height right away, so nobody sees the one without the other
  useLayoutEffect(() => {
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

const Sheet = ({ url, says }: { url: string; says: string }) => (
  <img src={url} alt={says} draggable={false} decoding="sync" className="image-whole" />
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
  const hand = `${wheel || away ? 'image-hand' : ''} ${away ? 'image-held' : ''}`;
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
    shows: (
      <Fitted ref={open} width={both?.[0]} height={both?.[1]} className={hand}>
        <div className="image-sheet">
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
      </Fitted>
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
    goBack: (was) => lens.goBack(seen.safeParse(was).data),
  };
}

/** The browser has it decoded for as long as somebody holds it. */
async function ahead({ url }: File, { signal }: Bringing): Promise<void> {
  if (url === undefined) return;
  const image = new Image();
  image.src = url;
  signal.addEventListener('abort', () => {
    image.src = '';
  });
  await image.decode();
}

type Bringing = Parameters<NonNullable<FileType['draw']>>[1];

/** Another thread draws it, and gives back all the memory a large picture took. */
async function draw({ url }: Cover, { load, signal }: Bringing): Promise<Blob | undefined> {
  if (url === undefined) return undefined;
  const content = await load(url, { signal });
  const worker = new Worker(new URL('draw.ts', import.meta.url), { type: 'module' });
  try {
    return await new Promise<Blob | undefined>((resolve, reject) => {
      worker.addEventListener('message', ({ data }: MessageEvent<Blob | null>) => resolve(data ?? undefined));
      worker.addEventListener('error', () => reject(new Error('Could not generate thumbnail')));
      worker.postMessage(content);
    });
  } finally {
    worker.terminate();
  }
}

export default {
  badge: ({ moves }) => moves === true && 'GIF',
  Linked,
  Alive: ({ file, there }) =>
    file.moves === true && <img src={file.url} alt={file.name} onLoad={there} className="image-whole" />,
  Inline: ({ file: { url, name, width, height }, href, broken }) => (
    <a href={href} aria-label={`Open ${name}`} className="image-link">
      <img src={url} alt="" width={width} height={height} onError={broken} />
    </a>
  ),
  useFull,
  compares: true,
  fullScreen: true,
  hint: 'Click a point or drag to select a region.',
  ahead,
  draw,
} satisfies FileType;
