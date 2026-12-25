/** How far something is: one bar for a share, or a piece for each stage. */
import { fillOf, type Tone } from './tone.ts';

interface ShareProps {
  /** From 0 to 1. */
  value: number;
  /** What it is a share of. */
  name: string;
  /** From edge to edge, as the strip of a card. */
  wide?: boolean;
}

/** What you point at is higher than what you see. */
const HIGHER = '-my-1 block py-1';

/** Blue until all of it is done, also when the percent only rounds to 100. */
export function Share({ value, name, wide = false }: ShareProps) {
  const percent = `${Math.round(value * 100)}%`;
  return (
    <span title={percent} className={wide ? HIGHER : 'inline-block'}>
      <meter value={value} aria-label={name} aria-valuetext={percent} className="sr-only" />
      <span
        aria-hidden
        className={`h-strip overflow-hidden bg-line ${wide ? 'block' : 'bar-on-line inline-block w-share rounded-full'}`}
      >
        <span
          className={`block h-full ${value < 1 ? 'bg-blue-fill' : 'bg-green-fill'}`}
          style={{ width: `${value * 100}%` }}
        />
      </span>
    </span>
  );
}

export interface Stage extends Tone {
  name: string;
  /** How far it is, in words. */
  says: string;
}

export const Stages = ({ stages }: { stages: readonly Stage[] }) => (
  <span className="flex gap-thick">
    {stages.map(({ name, says, ...tone }) => (
      <span key={name} title={`${name}: ${says}`} className={`flex-1 ${HIGHER}`}>
        <span className={`block h-strip bg-current ${fillOf(tone)}`} />
        <span className="sr-only">
          {name}: {says}
        </span>
      </span>
    ))}
  </span>
);
