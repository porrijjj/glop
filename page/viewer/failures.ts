/** What failed while the code of an extension drew something. Only the page finds that out. */
import { use, useSyncExternalStore } from 'react';
import type { Drawn } from './code.ts';
import { DrawingContext } from './types.ts';

/** One sentence for each address of such code. */
let failures: ReadonlyMap<string, string> = new Map();
const changes = new EventTarget();

const listen = (changed: () => void) => {
  changes.addEventListener('change', changed);
  return () => changes.removeEventListener('change', changed);
};

/** `what` it can't show, such as a type of file. */
export function tellFailure(what: string, { by, code }: Drawn, error: unknown): void {
  const why = error instanceof Error ? error.message : String(error);
  failures = new Map(failures).set(code, `Extension ${by} couldn’t display ${what}. ${why}`);
  changes.dispatchEvent(new Event('change'));
}

/** Until the code is another one, or the page is loaded anew. */
export function useFailures(): string[] {
  const all = useSyncExternalStore(listen, () => failures);
  const { types = [], others = [] } = use(DrawingContext) ?? {};
  return [...types, ...others].flatMap(({ drawn }) => all.get(drawn?.code ?? '') ?? []);
}
