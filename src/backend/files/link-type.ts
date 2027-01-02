/**
 * What an extension says of each kind of address it knows, in the `link_types` of its `extension.json`, and what Glopper finds
 * out with that. It decides nothing about a record: a review covers the address that is saved, whoever found it.
 */
import { z } from 'zod';
import { address } from '#calls/shapes/address.ts';
import { atOnce } from './at-once.ts';
import type { Entry } from './entries.ts';
import type { Code } from './file-type.ts';
import { anyIcon } from './icon.ts';
import { Unreadable } from './json.ts';
import { path, text, word } from './pieces.ts';
import { inWords, reasons } from './reasons.ts';
import { stumbled } from './stumbled.ts';

/** Written like this, `https://video.example` can't also be the start of `https://video.example.com`. */
const isAsShown = (start: string) => !URL.canParse(start) || new URL(start).href === start;

export const linkType = z.strictObject({
  id: word,
  /** What people call what is there, such as "Video". */
  name: text,
  icon: anyIcon,
  /** How its addresses begin, such as `https://video.example/`. */
  addresses: z
    .array(
      address.refine(isAsShown, {
        error: 'write it as a browser shows it, such as https://video.example/',
      }),
    )
    .min(1),
  /** The JavaScript that knows which address always means the same. */
  backend: path,
});

const linkCode = z.strictObject({
  /** Gives the address that always means what this one means now. None when it can't tell. It can't ask a website. */
  lasting: z
    .custom<(link: { readonly address: string }) => string | undefined>(
      (one) => typeof one === 'function',
      'must be a function',
    )
    .exactOptional(),
});
export type LinkCode = z.output<typeof linkCode>;

const module = z.object({ default: linkCode });
/** Refuses one with anything that isn't above. */
export function linkCodeIn(given: unknown): LinkCode {
  const { data, error } = module.safeParse(given, { error: inWords });
  if (error) throw new Unreadable(reasons(error));
  return data.default;
}

export interface LinkType extends Omit<z.output<typeof linkType>, 'id'>, Entry {
  /** The files it names that aren't there, one sentence each. */
  readonly missing: readonly string[];
  /** What its `backend` does. */
  readonly code: () => Code<LinkCode>;
}

/** The longest beginning wins, and then the first type. */
function typeOfLink(types: readonly LinkType[], link: string): LinkType | undefined {
  const { href } = new URL(link);
  return types
    .flatMap((type) => type.addresses.filter((start) => href.startsWith(start)).map((start) => ({ type, start })))
    .toSorted((a, b) => b.start.length - a.start.length)[0]?.type;
}

function found(type: LinkType, link: string): string | undefined {
  const code = type.code();
  if (code === 'coming') return undefined;
  if ('broken' in code) throw new Unreadable(code.broken);
  const said = atOnce(code.lasting?.({ address: link }), 'lasting');
  if (said === undefined) return undefined;
  const { data, error } = address.safeParse(said, { error: inWords });
  if (error) throw new Unreadable(`invalid lasting() return value: ${reasons(error)}`);
  return data;
}

/** The address that always means what this link means now. It is the same one while nobody can tell. */
export function lastingOf(types: readonly LinkType[], link: string): string {
  const type = typeOfLink(types, link);
  if (!type) return link;
  try {
    return found(type, link) ?? link;
  } catch (error) {
    stumbled(type, link, error); // nobody is kept from attaching it by that
    return link;
  }
}
