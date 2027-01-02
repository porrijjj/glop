/** The programs that start in the open project without asking first. */
import { useEffect, useState } from 'react';
import type { ProjectId } from '#calls/shapes/ids.ts';
import { useUnasked } from '#page/data/programs.ts';
import { Button } from '#page/pieces/button.tsx';
import { Entries, Entry, EntryComing } from '#page/pieces/entry.tsx';
import { Failed } from '#page/pieces/notice.tsx';
import { Says } from '#page/pieces/says.tsx';
import { Section } from '#page/pieces/section.tsx';
import { Skeleton } from '#page/pieces/skeleton.tsx';
import { Moved, useMoving } from './extension-rows.tsx';

export function Programs({ project }: { project: ProjectId }) {
  const { programs, error, askAgain } = useUnasked(project);
  const [moved] = useState(() => new Moved());
  useEffect(() => moved.are(programs ?? []));
  if (programs?.length === 0) return <Says>No programs start without asking.</Says>;
  return (
    <Section title="Programs" first>
      <div className="grid gap-3">
        <Failed why={error?.message} />
        {!programs && !error && (
          <Skeleton>
            <Entries>
              <EntryComing />
            </Entries>
          </Skeleton>
        )}
        {programs && (
          <>
            <p className="text-2 text-soft">These start without asking first.</p>
            <Entries>
              {programs.map((name) => (
                <Row key={name} {...{ name, moved }} onAskAgain={() => askAgain(name)} />
              ))}
            </Entries>
          </>
        )}
      </div>
    </Section>
  );
}

function Row({ name, moved, onAskAgain }: { name: string; moved: Moved; onAskAgain: () => void }) {
  const { row, moving } = useMoving(name, moved);
  return (
    <Entry ref={row} name={name}>
      <Button onClick={moving(onAskAgain)}>Ask again</Button>
    </Entry>
  );
}
