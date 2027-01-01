import { LookDev } from './look-dev.tsx';
import { PATTERNS } from './order.ts';
import { type Part, Shown } from './part.tsx';
import { partsOf } from './parts.ts';

const all = partsOf(import.meta.glob<Part>('./patterns/*.tsx', { eager: true, import: 'default' }));

const PARTS = Object.keys(PATTERNS).flatMap((id) => {
  const part = all.get(id);
  return part ? [{ id, name: part.name, part }] : [];
});

export default function Patterns() {
  return (
    <LookDev label="Patterns" groups={[{ parts: PARTS }]}>
      {PARTS.map(({ id, part }) => (
        <Shown key={id} id={id} part={part} />
      ))}
    </LookDev>
  );
}
