/** Takes one line of text, such as a name or an address. */
import type { ComponentProps, Ref } from 'react';
import { Icon } from './icon.tsx';

const BOX = 'field flex min-h-control-2 items-center rounded-2 border border-line bg-raised';

export const Field = (props: Omit<ComponentProps<'input'>, 'className'>) => (
  <span className={`${BOX} px-3`}>
    <input {...props} className="w-full outline-none" />
  </span>
);

interface SearchProps {
  /** What it looks for, which stands in it while it is empty. */
  label: string;
  value: string;
  onChange: (value: string) => void;
  ref?: Ref<HTMLInputElement>;
}

/** Looks for something while somebody types. */
export const Search = ({ label, value, onChange, ref }: SearchProps) => (
  <label className={`${BOX} gap-2 px-2 text-2 text-soft`}>
    <Icon name="search" />
    <input
      ref={ref}
      type="search"
      placeholder={label}
      aria-label={label}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className="w-full text-ink outline-none"
    />
  </label>
);
