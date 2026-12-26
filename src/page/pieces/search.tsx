import type { Ref } from 'react';
import { Icon } from './icon.tsx';

interface Props {
  /** What it looks for, which stands in it while it is empty. */
  label: string;
  value: string;
  onChange: (value: string) => void;
  ref?: Ref<HTMLInputElement>;
}

export const Search = ({ label, value, onChange, ref }: Props) => (
  <label className="field flex min-h-control-2 items-center gap-2 rounded-2 border border-line bg-raised px-2 text-2 text-soft">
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
