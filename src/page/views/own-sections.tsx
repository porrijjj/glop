/**
 * The sections and tabs of Glopper that list nothing. An extension names a file for this, and the properties that a record needs
 * for it.
 */
import type { ComponentType } from 'react';
import type { Known } from '#page/data/record.ts';
import { Markdown } from '#page/pieces/markdown.tsx';
import { Problems } from '#page/pieces/notice.tsx';
import { Description, isDescribed } from './description.tsx';
import { Properties } from './properties.tsx';
import type { GivenSection } from './section-code.ts';

interface OwnSection {
  /** Whether a record has it. */
  has: (known: Known) => boolean;
  /** It also gets where the page remembers what somebody did in it. */
  Code: ComponentType<GivenSection & { place: string }>;
}

export const OWN_SECTIONS: Readonly<Partial<Record<string, OwnSection>>> = {
  problems: {
    has: ({ problems }) => problems.length > 0,
    Code: ({ known }) => (
      <div className="py-3">
        <Problems problems={known.problems} />
      </div>
    ),
  },
  description: { has: isDescribed, Code: Description },
  instructions: {
    has: ({ instructions }) => instructions !== undefined,
    Code: ({ known: { instructions = '' } }) => (
      <div className="text-4 leading-2">
        <Markdown text={instructions} />
      </div>
    ),
  },
  properties: { has: () => true, Code: Properties },
};
