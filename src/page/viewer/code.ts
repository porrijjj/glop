/** Loads what an extension draws with, once for each address of its code. */
import type { Reach } from '#page/pieces/again.ts';
import type { Load } from '#page/pieces/file-type.ts';
import { styled } from './styled.ts';

export interface Drawn {
  /** The extension that brings it. */
  readonly by: string;
  /** The address of its code, which is another one as soon as that changed. */
  readonly code: string;
  readonly style?: string;
}

/** How it gets there. */
export interface Bring {
  readonly load: Load;
  readonly reach: Reach;
}

/** Glopper can be back before anybody asks, so only code that fails twice in a row is broken. */
const MOST = 2;
const loading = new Map<string, Promise<unknown>>();
const going = new Set<string>();
const there = new Map<string, unknown>();
/** How often it was loaded anew, and who hears once it is there. */
const anew = new Map<string, { readonly times: number; readonly told: () => void }>();

/**
 * A browser never loads an address again whose code failed, and neither does that code with its own parts. So all of them get
 * another one, by the part of it that Glopper doesn't read.
 */
const addressOf = (code: string) => {
  const { times = 0 } = anew.get(code) ?? {};
  return times === 0 ? code : code.replace(/^\/drawn\/[^/]+\/[^/]+/u, (start) => `${start}+${times}`);
};

async function once({ by, code, style }: Drawn, load: Load): Promise<never> {
  const [found] = await Promise.all([
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- whoever writes it follows what `for-extensions.ts` says
    import(/* @vite-ignore */ addressOf(code)) as Promise<{ default: never }>,
    style === undefined ? undefined : styled(by, style, load),
  ]);
  return found.default;
}

/** While Glopper is away it waits. */
async function codeFrom(drawn: Drawn, { load, reach }: Bring): Promise<never> {
  for (let failed = 0; ;)
    try {
      return await once(drawn, load);
    } catch (error) {
      failed = (await reach('glopper')) ? 0 : failed + 1;
      if (failed >= MOST) throw error;
    }
}

/** What `as` makes of its default export. It is the same promise each time, so `use` can wait for it. */
export function codeOf<Of>(drawn: Drawn, bring: Bring, as: (given: never) => Of): Promise<Of> {
  const { code } = drawn;
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- an address is always loaded for the same purpose
  const known = loading.get(code) as Promise<Of> | undefined;
  if (known) return known;
  const look = codeFrom(drawn, bring)
    .then(as)
    .then((made) => {
      there.set(code, made);
      anew.get(code)?.told();
      return made;
    });
  loading.set(code, look);
  going.add(code);
  const over = () => going.delete(code);
  look.then(over, over);
  return look;
}

/** After it failed, whoever asks for it next loads it once more, since a file can be missing for a moment. `told` hears when it is there. */
export function loadAnew({ code }: Drawn, told: () => void): void {
  if (going.has(code)) return; // somebody else has asked for it since
  loading.delete(code);
  there.delete(code);
  anew.set(code, { times: (anew.get(code)?.times ?? 0) + 1, told });
}

/** The same without waiting, once it has been loaded. */
// oxlint-disable-next-line typescript/no-unsafe-type-assertion, typescript/no-unnecessary-type-parameters -- as above
export const codeHere = <Of>({ code }: Drawn) => there.get(code) as Of | undefined;
