/** 3D models, as glTF in one file with everything inside. */
import { z } from 'zod';
import type { Content, Measured, TypeCode } from '#backend/files/type-code.ts';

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

export default { measure } satisfies TypeCode;
