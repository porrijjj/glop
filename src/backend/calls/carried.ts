/** Carries what went wrong from one thread to another, where whoever asked has to know what kind of mistake it is. */
import { Refused } from '#backend/cache/refused.ts';
import { NotSaved } from '#backend/files/write.ts';

interface Carried {
  readonly kind: 'refused' | 'not saved' | 'other';
  readonly message: string;
  readonly typed: string;
  readonly isFinal: boolean;
  /** See `NotSaved`. */
  readonly isBusy: boolean;
  readonly field?: string | undefined;
  readonly stack?: string | undefined;
  /** What SQLite calls it. */
  readonly errcode?: number;
  readonly cause?: Carried;
}

export function packed(error: unknown): Carried {
  if (!(error instanceof Error))
    return { kind: 'other', message: String(error), typed: '', isFinal: false, isBusy: false };
  const isWorded = error instanceof Refused || error instanceof NotSaved;
  return {
    kind: error instanceof Refused ? 'refused' : error instanceof NotSaved ? 'not saved' : 'other',
    message: error.message,
    typed: isWorded ? error.typed : '',
    isFinal: isWorded && error.isFinal,
    isBusy: error instanceof NotSaved && error.isBusy,
    field: error instanceof Refused ? error.field : undefined,
    stack: error.stack,
    ...('errcode' in error && { errcode: Number(error.errcode) }),
    ...(error.cause !== undefined && { cause: packed(error.cause) }),
  };
}

export function unpacked({ kind, message, typed, isFinal, isBusy, field, stack, errcode, cause }: Carried): Error {
  const [said, options] = [
    { page: message, typed },
    { isFinal, ...(cause && { cause: unpacked(cause) }) },
  ];
  if (kind === 'refused') return new Refused(said, field, options);
  if (kind === 'not saved') return new NotSaved(said, { ...options, isBusy });
  const error = new Error(message, options);
  if (stack !== undefined) error.stack = stack;
  return errcode === undefined ? error : Object.assign(error, { errcode });
}

export type { Carried };
