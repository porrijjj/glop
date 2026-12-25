/** What failed while the code of an extension drew a file. Only the page finds that out. */
import { use, useSyncExternalStore } from 'react';
import { DrawingContext, type Drawn } from './types.ts';

/** One sentence for each address of such code. */
let failures: ReadonlyMap<string, string> = new Map();
const changes = new EventTarget();

const listen = (changed: () => void) => {
  changes.addEventListener('change', changed);
  return () => changes.removeEventListener('change', changed);
};

export function tellFailure(type: string, { by, code }: Drawn, error: unknown): void {
  const why = error instanceof Error ? error.message : String(error);
  failures = new Map(failures).set(code, `The extension ${by} can’t show a file of its type ${type}. ${why}`);
  changes.dispatchEvent(new Event('change'));
}

/** Until the code is another one, or the page is loaded anew. */
export function useFailures(): string[] {
  const all = useSyncExternalStore(listen, () => failures);
  const types = use(DrawingContext)?.types ?? [];
  return types.flatMap(({ drawn }) => all.get(drawn?.code ?? '') ?? []);
}
