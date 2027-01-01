import { LookDev } from './look-dev.tsx';
import { COMPONENTS, type Component, PATTERNS } from './order.ts';
import { type Part, Shown } from './part.tsx';
import { partsOf } from './parts.ts';

const all = partsOf(import.meta.glob<Part>('./components/*.tsx', { eager: true, import: 'default' }));
const patterns = partsOf(import.meta.glob<Part>('./patterns/*.tsx', { eager: true, import: 'default' }));

const usedIn = (id: string) =>
  Object.entries(PATTERNS).flatMap(([pattern, { of }]) => {
    const made: readonly Component[] = of;
    return made.some((one) => one === id) ? (patterns.get(pattern)?.name ?? []) : [];
  });

const GROUPS = Object.entries(COMPONENTS).map(([name, group]) => ({
  name,
  parts: Object.keys(group).flatMap((id) => {
    const part = all.get(id);
    return part ? [{ id, name: part.name, part }] : [];
  }),
}));

export default function Components() {
  return (
    <LookDev label="Components" groups={GROUPS}>
      {GROUPS.flatMap(({ parts }) =>
        parts.map(({ id, part }) => <Shown key={id} id={id} part={part} usedIn={usedIn(id)} />),
      )}
    </LookDev>
  );
}
