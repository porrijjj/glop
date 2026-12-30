/** Takes one line of text, such as a name or an address. */
import type { ComponentProps } from 'react';

export const Field = (props: Omit<ComponentProps<'input'>, 'className'>) => (
  <span className="field flex min-h-control-2 items-center rounded-2 border border-line bg-raised px-3">
    <input {...props} className="w-full outline-none" />
  </span>
);
