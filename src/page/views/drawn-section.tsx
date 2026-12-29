/** A section or a tab of an open record that lists nothing, as whoever brings it draws it. */
import { Suspense, type ReactNode } from 'react';
import { Guarded } from '#page/pieces/guarded.ts';
import { SaysInMiddle } from '#page/pieces/middle.tsx';
import { Says } from '#page/pieces/says.tsx';
import { LinesComing } from '#page/pieces/skeleton.tsx';
import { Brought } from '#page/viewer/brought.tsx';
import { tellFailure } from '#page/viewer/failures.ts';
import { valueOf } from './facts.tsx';
import { OWN_SECTIONS } from './own-sections.tsx';
import type { GivenSection, Section } from './section-code.ts';

/** Whether a record has it. The code of an extension isn't asked, or Glopper would have to load it for that. */
export function hasDrawn(
  { id, types, properties = [] }: Section,
  { known, record, shown }: Pick<GivenSection, 'known' | 'record' | 'shown'>,
): boolean {
  const own = OWN_SECTIONS[id];
  if (own) return own.has(known);
  if (types && !types.some((type) => type === record.type)) return false;
  return properties.some((one) => {
    const property = shown.byId.properties.get(one);
    return property !== undefined && valueOf(shown, record, property) !== null;
  });
}

interface Props {
  section: Section;
  given: GivenSection;
  /** Where the page remembers what somebody did in it. */
  place: string;
}

export const DrawnSection = (props: Props) => (
  <div className="in-section">
    <Watched {...props} what="section" failed={<Says>Could not display this section.</Says>} />
  </div>
);

/** It has all the room there is, and says itself how that scrolls. */
export const DrawnTab = (props: Props) => (
  <div className="flex min-h-0 flex-1 flex-col">
    <Watched {...props} what="tab" failed={<SaysInMiddle says="Could not display this tab." />} />
  </div>
);

function Watched({ section, given, place, what, failed }: Props & { what: 'section' | 'tab'; failed: ReactNode }) {
  const { id, name, drawn } = section;
  const { [id]: own } = OWN_SECTIONS;
  return (
    <Guarded
      key={drawn?.code}
      of={given.known}
      instead={failed}
      onFail={(error) => drawn && tellFailure(`${what} ${name}`, drawn, error, true)}
    >
      {own && <own.Code {...given} place={place} />}
      {drawn && (
        <Suspense fallback={<LinesComing />}>
          <Brought drawn={drawn} given={given} />
        </Suspense>
      )}
      {!own && !drawn && failed}
    </Guarded>
  );
}
