import type { Pin } from '#page/for-pieces.ts';

export const pinOf = (id: string, number: string, text: string, resolved = false): Pin => ({
  id,
  number,
  text,
  spot: {},
  resolved,
});
