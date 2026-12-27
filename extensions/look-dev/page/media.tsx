import type { ComponentType } from 'react';
import { Sections } from './look-dev.tsx';
import { MEDIA } from './order.ts';

const sections = import.meta.glob<ComponentType>('./media/*.tsx', { eager: true, import: 'default' });

export default function Media() {
  return <Sections of={MEDIA} from={sections} />;
}
