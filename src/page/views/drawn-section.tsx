/** A section that lists nothing, as whoever brings it draws it. */
import { Suspense } from 'react';
import { Guarded } from '#page/pieces/guarded.ts';
import { Says } from '#page/pieces/says.tsx';
import { Brought } from '#page/viewer/brought.tsx';
import { tellFailure } from '#page/viewer/failures.ts';
import { valueOf } from './facts.tsx';
import { OWN_SECTIONS } from './own-sections.tsx';
import type { GivenSection, Section } from './section-code.ts';

/** Whether a record has it. The code of an extension isn't asked, or Glopper would have to load it for that. */
export function hasDrawn({ id, types, properties = [] }: Section, { known, record, shown }: GivenSection): boolean {
  const own = OWN_SECTIONS[id];
  if (own) return own.has(known);
  if (types && !types.some((type) => type === record.type)) return false;
  return properties.some((one) => {
    const property = shown.byId.properties.get(one);
    return property !== undefined && valueOf(shown, record, property) !== null;
  });
}

const failed = <Says>Could not display this section.</Says>;

export function DrawnSection({ section, ...given }: GivenSection & { section: Section }) {
  const { id, name, drawn } = section;
  const { [id]: own } = OWN_SECTIONS;
  return (
    <div className="in-section">
      <Guarded
        key={drawn?.code}
        of={given.known}
        instead={failed}
        onFail={(error) => drawn && tellFailure(`section ${name}`, drawn, error, true)}
      >
        {own && <own.Code {...given} />}
        {drawn && (
          <Suspense fallback={null}>
            <Brought drawn={drawn} given={given} />
          </Suspense>
        )}
        {!own && !drawn && failed}
      </Guarded>
    </div>
  );
}
