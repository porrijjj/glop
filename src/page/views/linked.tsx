/** The records that a text links to, as far as an answer names them. */
import type { ComponentProps } from 'react';
import { recordId } from '#calls/shapes/ids.ts';
import { linkIn } from '#calls/shapes/record-link.ts';
import type { Inside } from '#page/data/address.ts';
import type { Linked } from '#page/pieces/linked-record.tsx';
import { Markdown } from '#page/pieces/markdown.tsx';
import { under } from '#page/pieces/under.ts';
import { statusOf, type Shown } from './facts.tsx';
import { signOf } from './named.ts';

/** One of them by its ID, and where it opens. */
export function linkedTo(shown: Shown, id: string, inside?: Inside): Linked | undefined {
  const known = under(shown.names, id);
  if (!known) return undefined;
  const { name, about } = known;
  return {
    id,
    name,
    href: shown.linkTo(recordId.parse(id), inside),
    sign: signOf(shown.byId, known),
    ...statusOf(shown, known),
    ...(about !== undefined && { about }),
  };
}

/** What a record link leads to. One for a comment opens there. */
export const linkedIn =
  (shown: Shown) =>
  (to: string): Linked | undefined => {
    const link = linkIn(to);
    return link && linkedTo(shown, link.record, link.comment === undefined ? undefined : { at: link.comment });
  };

/** What somebody wrote about a record, which can lead to others. */
export const Text = ({ shown, ...written }: { shown: Shown } & ComponentProps<typeof Markdown>) => (
  <Markdown {...written} record={linkedIn(shown)} />
);
