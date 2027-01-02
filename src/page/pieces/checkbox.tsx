/** A box to tick, with what that means beside it. */
import type { ReactNode } from 'react';

interface Props {
  on: boolean;
  onChange: (on: boolean) => void;
  children: ReactNode;
}

export const Checkbox = ({ on, onChange, children }: Props) => (
  <label className="flex items-center gap-2 wrap-anywhere">
    <input
      type="checkbox"
      checked={on}
      onChange={(event) => onChange(event.target.checked)}
      className="h-icon-2 w-icon-2 flex-none accent-blue-fill"
    />
    {children}
  </label>
);
