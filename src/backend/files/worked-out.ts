/** Works out a change with all that it depends on. */
import { AskedFor, type Asks } from './asked-for.ts';
import { Change } from './change.ts';
import { type Fingerprints, ofDownloaded } from './fingerprints.ts';
import type { Flushing } from './flushed.ts';

/** Nothing was saved yet, because the large files of the change have to be read first. */
export class Unread extends Error {
  override name = 'Unread';
}

/** Where a project is, and what says what is in it. */
export interface Stored {
  readonly root: string;
  readonly asks: Asks;
}

/** What came out, which can also be a refusal. */
type Tried<Of> = { readonly gives: Of } | { readonly refuses: unknown };

function tried<Of>(work: () => Of): Tried<Of> {
  try {
    return { gives: work() };
  } catch (error) {
    return { refuses: error };
  }
}

export interface WorkedOut<Of> {
  readonly all: Change;
  readonly gives: Of;
}

/**
 * What was decided without all that it depends on counts for nothing, also when it was to refuse. So `work` can run a few
 * times, and only what it does the last time counts.
 */
export function* workedOut<Of>(
  { root, asks }: Stored,
  work: (all: Change) => Of,
  fingerprints?: Fingerprints,
): Flushing<WorkedOut<Of>> {
  const known = new AskedFor(asks);
  while (true) {
    const all = new Change(root, known, ofDownloaded(root, fingerprints?.of));
    const result = tried(() => work(all));
    if (known.isMissing) yield known.fetch();
    else if (fingerprints?.isMissing === true) throw new Unread();
    else if ('refuses' in result) throw result.refuses;
    else return { all, gives: result.gives };
  }
}
