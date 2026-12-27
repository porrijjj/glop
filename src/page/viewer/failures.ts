/** What failed while the code of an extension drew something. Only the page finds that out. */
import { use, useSyncExternalStore } from 'react';
import { codeHere, type Drawn, loadAnew } from './code.ts';
import { DrawingContext } from './types.ts';

/** One sentence for each address of such code. */
let failures: ReadonlyMap<string, string> = new Map();
const changes = new EventTarget();

const listen = (changed: () => void) => {
  changes.addEventListener('change', changed);
  return () => changes.removeEventListener('change', changed);
};

function change(code: string, says?: string): void {
  const now = new Map(failures);
  if (says === undefined) now.delete(code);
  else now.set(code, says);
  failures = now;
  changes.dispatchEvent(new Event('change'));
}

/**
 * `what` it can't show, such as a type of file. Code that isn't there is loaded again once somebody looks at it. So is that of
 * something `large`, such as a view, since it can load its own parts later. Of anything else more can be on screen.
 */
export function tellFailure(what: string, drawn: Drawn, error: unknown, large = false): void {
  const { by, code } = drawn;
  const why = error instanceof Error ? error.message : String(error);
  change(code, `Extension ${by} couldn’t display ${what}. ${why}`);
  if (large || codeHere(drawn) === undefined) loadAnew(drawn, () => change(code));
}

/** Until the code is another one, or could be loaded after all. */
export function useFailures(): string[] {
  const all = useSyncExternalStore(listen, () => failures);
  const { types = [], others = [] } = use(DrawingContext) ?? {};
  return [...types, ...others].flatMap(({ drawn }) => all.get(drawn?.code ?? '') ?? []);
}
