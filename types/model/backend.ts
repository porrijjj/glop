/** 3D models, as glTF in one file with everything inside. */
import { z } from 'zod';
import type { Content, FileType, Measured } from '#backend/files/file-type.ts';

const point = z.tuple([z.number(), z.number(), z.number()]);
const view = z.strictObject({ position: point, target: point });
const seconds = z.number().nonnegative();
/** A place on it, a moment or a stretch of one of its animations, or both. */
const place = z
  .strictObject({
    position: point.exactOptional(),
    object: z.string().exactOptional(),
    /** From where somebody saw it. */
    camera: view.exactOptional(),
    time: seconds.exactOptional(),
    until: seconds.exactOptional(),
    clip: z.string().exactOptional(),
  })
  .refine((one) => one.position !== undefined || one.time !== undefined, { error: 'it needs a position or a time' })
  .refine((one) => one.position !== undefined || (one.object ?? one.camera) === undefined, {
    error: 'an object or a camera needs a position',
  })
  .refine((one) => one.time !== undefined || (one.until ?? one.clip) === undefined, {
    error: 'an end or a clip needs a time',
  });

const beside = z.array(z.object({ uri: z.string().optional() })).default([]);
const inside = z.object({ animations: z.array(z.unknown()).default([]), images: beside, buffers: beside });

const HEAD = 20;
const JSON_CHUNK = 0x4e_4f_53_4a;

/** Its first piece says how long the file is once it is all there, and its second what is in it. */
function measure(file: Content): Measured | undefined {
  const head = file.read(0, HEAD);
  if (head.length < HEAD || head.toString('latin1', 0, 4) !== 'glTF' || head.readUInt32LE(8) !== file.size)
    return undefined;
  if (head.readUInt32LE(16) !== JSON_CHUNK) return {};
  const says = inside.safeParse(parsed(file.read(HEAD, head.readUInt32LE(12)).toString())).data;
  if (!says) return {};
  const names = [...says.images, ...says.buffers].flatMap(({ uri }) =>
    uri === undefined || uri.startsWith('data:') ? [] : [uri],
  );
  return { ...(says.animations.length > 0 && { moves: true }), ...(names.length > 0 && { names }) };
}

function parsed(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined; // a damaged file, which the page says when somebody opens it
  }
}

const fine = (at: readonly number[]) => at.map((one) => one.toFixed(3)).join(', ');
const clock = (time: number) => `${Math.floor(time / 60)}:${(time % 60).toFixed(2).padStart(5, '0')}`;

export default {
  name: '3D model',
  icon: 'shapes',
  endings: { '.glb': {} },
  cover: true,
  version: 2,
  measure,
  spot: (spot) => {
    const { position, object, camera, time, until, clip } = place.parse(spot);
    const end = until === undefined ? '' : ` to ${clock(until)}`;
    return [
      time !== undefined && `at ${clock(time)}${end}${clip === undefined ? '' : ` of ${clip}`}`,
      position && `${object === undefined ? '' : `on ${object} `}at ${fine(position)}`,
      camera && `seen from ${fine(camera.position)}`,
    ]
      .filter(Boolean)
      .join('; ');
  },
} satisfies Omit<FileType, 'id'>;
