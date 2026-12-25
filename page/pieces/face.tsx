import type { Face as Shown } from '#calls/shapes/records.ts';
import { colorOf } from './colors.ts';

interface Props {
  face: Shown;
  /** What a screen reader says for it. */
  kind?: string | undefined;
  /** In a place of its own, such as the start of a row, where it is larger and its letters are calmer. */
  alone?: boolean;
}

/** The picture of a user: two letters on their own color, round for a person. */
export const Face = ({ face: { letters, color, shape }, kind, alone = false }: Props) => (
  <span
    className={`inline-block flex-none ${alone ? 'icon-4' : 'icon-3'}`}
    {...(kind === undefined ? { 'aria-hidden': true } : { role: 'img', 'aria-label': kind })}
  >
    <svg viewBox="0 0 24 24" className={`sign ${alone ? 'block' : 'face-on-line inline'} ${colorOf(color).face}`}>
      <rect width={24} height={24} rx={shape === 'circle' ? 12 : 6} />
      <text x={12} y={12} className={`fill-current ${alone ? 'letters-calm' : 'letters'}`}>
        {letters}
      </text>
    </svg>
  </span>
);
