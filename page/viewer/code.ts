/** Loads what an extension draws with, once for each address of its code. */
import type { Load } from '#page/pieces/file-type.ts';
import { styled } from './styled.ts';

export interface Drawn {
  /** The extension that brings it. */
  readonly by: string;
  /** The address of its code, which is another one as soon as that changed. */
  readonly code: string;
  readonly style?: string;
}

/** After how long somebody can try again to load code that failed, in milliseconds. Asking at once would never end. */
const LATER = 5000;
const loading = new Map<string, Promise<unknown>>();

async function codeFrom({ by, code, style }: Drawn, load: Load): Promise<never> {
  const [found] = await Promise.all([
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- whoever writes it follows what `for-extensions.ts` says
    import(/* @vite-ignore */ code) as Promise<{ default: never }>,
    style === undefined ? undefined : styled(by, style, load),
  ]);
  return found.default;
}

/** What `as` makes of its default export. It is the same promise each time, so `use` can wait for it. */
export function codeOf<Of>(drawn: Drawn, load: Load, as: (given: never) => Of): Promise<Of> {
  const { code } = drawn;
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- an address is always loaded for the same purpose
  const known = loading.get(code) as Promise<Of> | undefined;
  if (known) return known;
  const look = codeFrom(drawn, load).then(as);
  loading.set(code, look);
  look.catch(() => setTimeout(() => loading.delete(code), LATER));
  return look;
}
