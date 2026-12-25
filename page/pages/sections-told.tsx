/** The sections of Details that say something about the record itself. */
import type { ReactNode } from 'react';
import type { Known } from '#page/data/record.ts';
import { Problems } from '#page/pieces/notice.tsx';
import { descriptionOf } from '#page/views/description.tsx';
import type { Shown } from '#page/views/facts.tsx';
import { propertiesOf } from '#page/views/properties.tsx';

/** One section. What holds nothing isn't there. */
interface Part {
  id: string;
  title: string;
  holds: ReactNode;
}

/** What is wrong with it, and what it is about. */
export function aboutIt(shown: Shown, known: Known): Part[] {
  const { problems } = known;
  const wrong = (
    <div className="in-section py-3">
      <Problems problems={problems} />
    </div>
  );
  const words = descriptionOf(shown, known);
  return [
    ...(problems.length > 0 ? [{ id: 'problems', title: 'Problems', holds: wrong }] : []),
    ...(words === null ? [] : [{ id: 'description', title: 'Description', holds: words }]),
  ];
}

/** Everything else that is known about it. */
export function tellsOf(asked: Parameters<typeof propertiesOf>[0]): Part[] {
  const sheet = propertiesOf(asked);
  return sheet === null
    ? []
    : [{ id: 'properties', title: 'Properties', holds: <div className="in-section">{sheet}</div> }];
}
