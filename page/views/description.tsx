/** What a record is about: its words, then its files. */
import type { ReactNode } from 'react';
import type { Known } from '#page/data/record.ts';
import { Markdown } from '#page/pieces/markdown.tsx';
import type { Shown } from './facts.tsx';
import { Files } from './files.tsx';
import { InText } from './in-text.tsx';

/** None when there is nothing to say. */
export function descriptionOf({ byId }: Shown, { row, about, files = [], asset }: Known): ReactNode {
  const attached = asset?.steps.flatMap(({ attachments }) => attachments) ?? [];
  if (about === undefined && files.length + attached.length === 0) return null;
  const explains = byId.typeOf(row)?.document === true;
  return (
    <div className="in-section text-4 leading-2">
      {about !== undefined && <Markdown text={about} />}
      {explains && <InText files={files} />}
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
