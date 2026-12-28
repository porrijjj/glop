import { draftId, type DraftId } from '#calls/shapes/ids.ts';

const LETTERS = '23456789bcdfghjkmnpqrstvwxz';
/** For something that is written or added and not sent. */
export const newDraftId = (): DraftId =>
  draftId.parse(
    Array.from(crypto.getRandomValues(new Uint32Array(10)), (one) => LETTERS[one % LETTERS.length]).join(''),
  );
