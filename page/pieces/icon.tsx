import { icons } from './icons.ts';

/** How wide and high it is. The names are the sizes in `style.css`. */
const sizes = { 1: 'icon-1', 2: 'icon-2', 3: 'icon-3', 4: 'icon-4' };

interface Props {
  name: string;
  size?: keyof typeof sizes;
  /** What it says when no word beside it does. */
  label?: string;
  /** It starts at its drawing and not at the empty edge around that, so it stands on the margin like words do. */
  flush?: boolean;
  /** Its color or thickness, when it isn't that of the words. */
  className?: string;
}

const STROKE = 1.7;

const toDrawing = (svg: SVGSVGElement | null) => {
  if (!svg) return;
  svg.style.marginLeft = `calc(var(--drawn) * ${(STROKE / 2 - svg.getBBox().x) / 24})`;
};

export function Icon({ name, size = 2, label, flush = false, className = '' }: Props) {
  return (
    <span
      className={`inline-block flex-none ${sizes[size]} ${className}`}
      {...(label === undefined ? { 'aria-hidden': true } : { role: 'img', 'aria-label': label })}
    >
      <svg
        ref={flush ? toDrawing : null}
        viewBox="0 0 24 24"
        className="sign inline overflow-visible"
        fill="none"
        stroke="currentColor"
        strokeWidth={STROKE}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d={icons[name] ?? icons['grid']} />
      </svg>
    </span>
  );
}
