import type { ReactNode } from 'react';
import { Icon } from './icon.tsx';

/** What each color means, for those who don't see it. */
const kinds = {
  plain: { icon: 'info', says: 'Note', className: 'bg-sunk' },
  green: { icon: 'passed', says: 'Done', className: 'bg-green-wash text-green' },
  amber: { icon: 'warning', says: 'Warning', className: 'bg-amber-wash text-amber' },
  red: { icon: 'failed', says: 'Failed', className: 'bg-red-wash text-red' },
} as const;

interface Props {
  tone: keyof typeof kinds;
  children: ReactNode;
}

/** A note or a problem, where it happened. */
export function Notice({ tone, children }: Props) {
  const { icon, says, className } = kinds[tone];
  return (
    <div className={`flex items-start gap-2 rounded-2 px-3 py-2 ${className}`}>
      <Icon name={icon} label={says} />
      <div className="min-w-0 wrap-anywhere">{children}</div>
    </div>
  );
}

/** Why something that somebody did or asked for failed. It is told aloud as well. */
export const Failed = ({ why }: { why: string | undefined }) =>
  why !== undefined && (
    <div role="alert" className="text-2 font-1">
      <Notice tone="red">{why}</Notice>
    </div>
  );

/** Several problems at once, as a list. */
export const Problems = ({ problems }: { problems: readonly string[] }) => (
  <Notice tone="red">
    {problems.length === 1 ? (
      problems[0]
    ) : (
      <ul className="ml-4 list-disc">
        {problems.map((problem) => (
          <li key={problem}>{problem}</li>
        ))}
      </ul>
    )}
  </Notice>
);
