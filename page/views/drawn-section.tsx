/** A section that lists nothing, as whoever brings it draws it. */
import { Suspense, use } from 'react';
import { Guarded } from '#page/pieces/guarded.ts';
import { Says } from '#page/pieces/says.tsx';
import { codeOf } from '#page/viewer/code.ts';
import { DrawnBy } from '#page/viewer/drawn-by.tsx';
import { tellFailure } from '#page/viewer/failures.ts';
import { DrawingContext } from '#page/viewer/types.ts';
import { valueOf } from './facts.tsx';
import { OWN_SECTIONS } from './own-sections.tsx';
import type { GivenSection, Section, SectionCode } from './section-code.ts';

/** Whether a record has it. The code of an extension isn't asked, or glop would have to load it for that. */
export function hasDrawn({ id, types, properties = [] }: Section, { known, record, shown }: GivenSection): boolean {
  const own = OWN_SECTIONS[id];
  if (own) return own.has(known);
  if (types && !types.some((type) => type === record.type)) return false;
  return properties.some((one) => {
    const property = shown.byId.properties.get(one);
    return property !== undefined && valueOf(shown, record, property) !== null;
  });
}

const failed = <Says>This section can’t be shown.</Says>;

export function DrawnSection({ section, ...given }: GivenSection & { section: Section }) {
  const { id, name, drawn } = section;
  const { [id]: own } = OWN_SECTIONS;
  return (
    <div className="in-section">
      <Guarded
        of={given.known}
        instead={failed}
        onFail={(error) => drawn && tellFailure(`section ${name}`, drawn, error)}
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

// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- whoever writes one follows what `for-extensions.ts` says
const sectionIn = (code: unknown) => ({ Code: code as SectionCode });

/** One that an extension brings. Its code is loaded once a record has it. */
function Brought({ drawn, given }: { drawn: NonNullable<Section['drawn']>; given: GivenSection }) {
  const drawing = use(DrawingContext);
  if (!drawing) return null;
  const { Code } = use(codeOf(drawn, drawing.load, sectionIn));
  return (
    <DrawnBy extension={drawn.by}>
      <Code {...given} />
    </DrawnBy>
  );
}
