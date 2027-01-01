/** What a record is about: its words, then its files. */
import type { Known } from '#page/data/record.ts';
import { Files } from './files.tsx';
import { InText } from './in-text.tsx';
import { Text } from './linked.tsx';
import type { GivenSection } from './section-code.ts';

const attachedTo = ({ workflow }: Known) => workflow?.steps.flatMap(({ supporting }) => supporting) ?? [];

/** Whether there is something to say. */
export const isDescribed = (known: Known): boolean =>
  known.about !== undefined || (known.files ?? []).length + attachedTo(known).length > 0;

export function Description({ shown, record, files, known }: GivenSection) {
  const { about } = known;
  const attached = attachedTo(known);
  const explains = shown.byId.typeOf(record)?.document === true;
  return (
    <div className="text-4 leading-2">
      {about !== undefined && <Text shown={shown} text={about} />}
      {explains && <InText shown={shown} files={files} />}
      {[...(explains ? [] : [files]), attached].map(
        (some) =>
          some[0] && (
            <div key={some[0].path} className="mt-2">
              <Files files={some} />
            </div>
          ),
      )}
    </div>
  );
}
