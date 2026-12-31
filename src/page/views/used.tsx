/** What a stage has from other work, in words for its row of subtabs. */
import { RecordName } from '#page/pieces/record-name.tsx';
import { nameOf, type Shown } from './facts.tsx';
import type { Step, Used } from './steps.ts';

/** The record a stage is from, by its name. */
export const From = ({ shown, used }: { shown: Shown; used: Pick<Used, 'record'> }) => (
  <span className="flex items-baseline gap-1">
    From <RecordName {...nameOf(shown, used.record)} />
  </span>
);

/** What a stage is made from, for its row of subtabs. Nothing when that is only the same stage of others. */
export function MadeFrom({ shown, step }: { shown: Shown; step: Step | undefined }) {
  const all = step?.uses?.filter(({ same }) => same !== true) ?? [];
  if (all.length === 0) return null;
  return (
    <span className="flex items-baseline gap-3">
      {all.map((used) => (
        <span key={used.step} className="flex items-baseline gap-1">
          Uses {used.title} of <RecordName {...nameOf(shown, used.record)} />
        </span>
      ))}
    </span>
  );
}
