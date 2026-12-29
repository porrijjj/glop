import { Icon } from './icon.tsx';
import type { IconName } from './icons.ts';
import { Press, type Does } from './press.tsx';

interface Props {
  /** What is chosen here. */
  label: string;
  options: readonly { id: string; name: string; icon?: IconName }[];
  picked: string;
  onPick: Does<[string]>;
  /** From edge to edge of its place, with the same width for each. */
  wide?: boolean;
}

/** One of a few. They look like one control, so they read as one choice. */
export const Either = ({ label, options, picked, onPick, wide = false }: Props) => (
  <fieldset
    aria-label={label}
    className={`gap-1 rounded-3 bg-sunk p-1 ${wide ? 'grid auto-cols-fr grid-flow-col' : 'inline-flex flex-wrap'}`}
  >
    {options.map(({ id, name, icon }) => (
      <Press
        key={id}
        title={icon === undefined ? undefined : name}
        aria-label={icon === undefined ? undefined : name}
        aria-pressed={id === picked}
        onClick={() => onPick(id)}
        className={`flex min-h-control-1 cursor-pointer items-center justify-center rounded-2 px-2 text-2 font-2 ${id === picked ? 'bg-deep text-blue' : 'text-firm hover:text-ink'}`}
      >
        {icon === undefined ? name : <Icon name={icon} />}
      </Press>
    ))}
  </fieldset>
);
