import { groupIcons, icons } from './icons.ts';

/** How wide and high it is. The names are the sizes in `style.css`. */
const sizes = { 1: 'icon-1', 2: 'icon-2', 3: 'icon-3', 4: 'icon-4' };

interface Props {
  name: string;
  size?: keyof typeof sizes;
  /** What it says when no word beside it does. */
  label?: string;
  /** It starts at its drawing and not at the empty edge around that, so it stands on the margin like words do. */
  flush?: boolean;
  /** Its lines are thicker, as a tick has them. */
  bold?: boolean;
  /** Its color or place, when it isn't that of the words. */
  className?: string;
}

const STROKE = 1.7;

const toDrawing = (svg: SVGSVGElement | null) => {
  if (!svg) return;
  svg.style.marginLeft = `calc(var(--drawn) * ${(STROKE / 2 - svg.getBBox().x) / 24})`;
};

/** One of the smallest size is an arrow, whose line is one whole pixel there. */
const strokeOf = (size: keyof typeof sizes, bold: boolean) => {
  if (bold) return 3;
  return size === 1 ? 2 : STROKE;
};

/** The icon of a group of pills has a little air around its 13 pixels, and a line of one. */
const drawingOf = (name: string, size: keyof typeof sizes, bold: boolean) => {
  const group = groupIcons[name];
  return group === undefined
    ? { path: icons[name] ?? icons['grid'], viewBox: '0 0 24 24', stroke: strokeOf(size, bold) }
    : { path: group, viewBox: '-1 -1 16 16', stroke: 1 };
};

export function Icon({ name, size = 2, label, flush = false, bold = false, className = '' }: Props) {
  const { path, viewBox, stroke } = drawingOf(name, size, bold);
  return (
    <span
      className={`inline-block flex-none ${sizes[size]} ${className}`}
      {...(label === undefined ? { 'aria-hidden': true } : { role: 'img', 'aria-label': label })}
    >
      <svg
        ref={flush ? toDrawing : null}
        viewBox={viewBox}
        className="sign inline overflow-visible"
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
