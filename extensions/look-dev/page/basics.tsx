import type { ComponentType } from 'react';
import { Sections } from './look-dev.tsx';
import { BASICS } from './order.ts';

const sections = import.meta.glob<ComponentType>('./basics/*.tsx', { eager: true, import: 'default' });

export default function Basics() {
  return <Sections of={BASICS} from={sections} />;
}
