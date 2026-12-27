/**
 * The sections of Glopper that list nothing. An extension names a file for this, and the properties that a record needs
 * for it.
 */
import type { Known } from '#page/data/record.ts';
import { Problems } from '#page/pieces/notice.tsx';
import { Description, isDescribed } from './description.tsx';
import { Properties } from './properties.tsx';
import type { SectionCode } from './section-code.ts';

interface OwnSection {
  /** Whether a record has it. */
  has: (known: Known) => boolean;
  Code: SectionCode;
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
  properties: { has: () => true, Code: Properties },
};
