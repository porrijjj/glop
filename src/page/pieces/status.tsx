import { fillOf, type Tone } from './tone.ts';

/** The same words and dot, larger beside a title and quieter in a list of small things. */
const sizes = {
  title: { words: 'text-4 font-2 text-ink', dot: 'icon-1' },
  /** As large as the heading it is in. */
  around: { words: 'text-ink', dot: 'dot' },
  usual: { words: 'text-2 font-2 text-ink', dot: 'dot' },
  small: { words: 'text-1 font-1 text-ink', dot: 'dot' },
};

interface Props extends Tone {
  name: string;
  size?: keyof typeof sizes;
}

/** Where something stands. Never a pill: pills are labels, and a status is the one thing about a record that moves. */
export function Status({ name, size = 'usual', ...tone }: Props) {
  const { words, dot } = sizes[size];
  return (
    <span className={`cut-short inline-block max-w-full ${words}`}>
      <Dot {...tone} className={`${dot} mr-2`} />
      {name}
    </span>
  );
}

/** Its dot alone, where the name stands beside it already. */
export const Dot = ({ className = 'dot', hollow = false, ...tone }: Tone & { className?: string }) => (
  <span
    aria-hidden
    className={`sign inline-block rounded-full ${hollow ? 'hollow' : 'bg-current'} ${fillOf(tone)} ${className}`}
  />
);
