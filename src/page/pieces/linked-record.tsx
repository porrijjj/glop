/** A record that somebody links to in a text: its name among the words, and a small card where it stands alone on a line. */
import type { ComponentProps, ReactNode } from 'react';
import { TypeIcon, type Sign } from './record-name.tsx';
import { Status } from './status.tsx';

export interface Linked {
  id: string;
  name: string;
  href: string;
  sign: Sign;
  status?: ComponentProps<typeof Status>;
  /** What it is for, of one that stands nowhere, such as when to read a guide. */
  about?: string;
}

/** With the words that somebody gave it. Pointing at it shows its card. */
export const LinkedName = ({ record: { id, href }, children }: { record: Linked; children: ReactNode }) => (
  <a href={href} data-glance={id} className="text-blue underline">
    {children}
  </a>
);

export const LinkedCard = ({ record: { name, href, sign, status, about } }: { record: Linked }) => (
  <a
    href={href}
    className="flex w-fit max-w-full min-w-glance items-center gap-3 rounded-3 border border-line bg-raised px-3 py-2 text-2 hover:border-line-strong"
  >
    <TypeIcon {...sign} />
    <span className="grid gap-1">
      <span className="font-2 text-ink">{name}</span>
      {status ? <Status {...status} /> : about !== undefined && <span className="text-soft">{about}</span>}
    </span>
  </a>
);
