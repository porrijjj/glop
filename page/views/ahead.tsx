/** What a reviewer has to know about a step, before anything that was found. */
import type { ReactNode } from 'react';
import { Markdown } from '#page/pieces/markdown.tsx';
import { Notice } from '#page/pieces/notice.tsx';
import type { Shown } from './facts.tsx';
import { backInReview, isOutdated, waitsFor, type Asset, type Step } from './steps.ts';

const Together = ({ children }: { children: ReactNode }) => (
  <div className="grid justify-items-start gap-2 pb-3 text-2">{children}</div>
);

/** What somebody wrote for whoever reviews it. */
export const Told = ({ text }: { text: string }) => (
  <div className="max-w-reading text-3">
    <Markdown text={text} wide />
  </div>
);

/** What its maker says about it. */
export const Ahead = ({ note }: { note: string }) => (
  <Together>
    <Told text={note} />
  </Together>
);

interface Props {
  shown: Shown;
  asset: Asset;
  /** `of` is only there when there are several. */
  steps: readonly { step: Step; of?: string }[];
}

/** What keeps each of its steps from being reviewed, or asks for it again. */
export function Before({ shown, asset, steps }: Props) {
  const all = steps.flatMap(({ step, of }) => {
    const { waiting, reopened } = step;
    return [
      ...(waiting.length > 0 ? [{ tone: 'plain', says: waitsFor(shown, asset, step) }] : []),
      ...(reopened.length > 0 ? [{ tone: 'amber', says: backInReview(step) }] : []),
      ...(isOutdated(step)
        ? [{ tone: 'amber', says: 'Files changed after this report, so it needs to be reviewed again.' }]
        : []),
    ].map(({ tone, says }) => ({
      id: `${step.id} ${says}`,
      tone,
      says: step.part === undefined || of === undefined ? says : `${of}: ${says}`,
    }));
  });
  if (all.length === 0) return null;
  return (
    <Together>
      {all.map(({ id, tone, says }) =>
        tone === 'plain' ? (
          <p key={id} className="text-soft">
            {says}
          </p>
        ) : (
          <Notice key={id} tone="amber">
            {says}
          </Notice>
        ),
      )}
    </Together>
  );
}
