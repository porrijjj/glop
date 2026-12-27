import type { ComponentType } from 'react';
import { Sections } from './look-dev.tsx';
import { VIEWS } from './order.ts';

const sections = import.meta.glob<ComponentType>('./views/*.tsx', { eager: true, import: 'default' });

export default function Views() {
  return (
    <Sections
      of={VIEWS}
      from={sections}
      note="Everything here works, except that records don’t open: they are only made up."
    />
  );
}
