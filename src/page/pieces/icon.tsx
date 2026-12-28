import { createContext, use } from 'react';
import { type Drawings, drawnAt, type IconSize, iconSizes } from '#calls/shapes/icons.ts';
import { icons, type IconName } from './icons.ts';

/** Those that the extensions of the project bring, by their whole names. */
export const BroughtIcons = createContext<Readonly<Record<string, Drawings>>>({});

/** How wide and high it is. The names are the sizes in `style.css`. */
const sizes = { 1: 'icon-1', 2: 'icon-2', 3: 'icon-3', 4: 'icon-4' };

interface Props {
  name: IconName;
  size?: keyof typeof sizes;
  /** The size it should be drawn for. */
  drawnFor?: IconSize;
  /** What it says when no word beside it does. */
  label?: string;
  /** It starts at its drawing and not at the empty edge around that, so it stands on the margin like words do. */
  flush?: boolean;
  /** Its lines are thicker, as a tick has them. */
  bold?: boolean;
  /** Its color or place, when it isn't that of the words. */
  className?: string;
}

const STROKE = drawnAt[24].line;

const toDrawing = (svg: SVGSVGElement | null) => {
  if (!svg) return;
  svg.style.marginLeft = `calc(var(--drawn) * ${(STROKE / 2 - svg.getBBox().x) / 24})`;
};

/** One of the smallest size is an arrow, whose line is one whole pixel there. */
const strokeOf = (size: keyof typeof sizes, bold: boolean) => {
  if (bold) return 3;
  return size === 1 ? 2 : STROKE;
};

/** Every size, from the nearest to this one. */
const nearestTo = (wanted: IconSize) => iconSizes.toSorted((a, b) => Math.abs(a - wanted) - Math.abs(b - wanted));

/** None for one that nobody has. */
function drawingOf(all: Drawings, wanted: IconSize, size: keyof typeof sizes, bold: boolean) {
  const drawn = nearestTo(wanted).find((one) => all[one] !== undefined) ?? wanted;
  const [before, after] = drawnAt[drawn].air;
  const side = before + drawn + after;
  return {
    path: all[drawn],
    viewBox: `${-before} ${-before} ${side} ${side}`,
    stroke: drawn === 24 ? strokeOf(size, bold) : drawnAt[drawn].line,
  };
}

const isOwn = (name: string): name is keyof typeof icons => Object.hasOwn(icons, name);

export function Icon({ name, size = 2, drawnFor = 24, label, flush = false, bold = false, className = '' }: Props) {
  const brought = use(BroughtIcons);
  const own = isOwn(name);
  const { path, viewBox, stroke } = drawingOf(own ? icons[name] : (brought[name] ?? {}), drawnFor, size, bold);
  return (
    <span
      className={`inline-block flex-none ${sizes[size]} ${className}`}
      {...(label === undefined ? { 'aria-hidden': true } : { role: 'img', 'aria-label': label })}
    >
      <svg
        ref={flush ? toDrawing : null}
        viewBox={viewBox}
        className={`sign inline ${own ? 'overflow-visible' : 'overflow-hidden'}`} // nobody looked at every curve of the others
        fill="none"
        stroke="currentColor"
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d={path} />
      </svg>
    </span>
  );
}
