import type { ComponentType } from 'react';
import { Sections } from './look-dev.tsx';
import { RECORDS } from './order.ts';

const sections = import.meta.glob<ComponentType>('./records/*.tsx', { eager: true, import: 'default' });

export default function Records() {
  return (
    <Sections
      of={RECORDS}
      from={sections}
      note="Everything here works, except that records don’t open: they are only made up."
    />
  );
}
