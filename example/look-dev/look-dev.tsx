/** Every piece of the page, with what each is for. Which pieces there are comes from the code, so none can be forgotten. */
import { useSyncExternalStore } from 'react';
import { useTitles } from '#page/pieces/titles.ts';
import { Glance } from '#page/pieces/glance.tsx';
import { Room } from '#page/pieces/room.tsx';
import { Tabs } from '#page/pieces/tabs.tsx';
import { drawCard } from './examples/glance.tsx';
import { Styles } from './styles.tsx';
import { Shown, type Topic } from './topic.tsx';

const nameOf = (path: string) => path.replaceAll(/^.*\/|\.tsx$/gu, '');
const pieces = Object.keys(import.meta.glob('../../page/pieces/*.tsx')).map(nameOf);
const examples = new Map(
  Object.entries(import.meta.glob<Topic[]>('./examples/*.tsx', { eager: true, import: 'default' })).map(
    ([path, topics]) => [nameOf(path), topics],
  ),
);

/** The pieces in the order they stand here. */
const TABS = [
  {
    id: 'basics',
    name: 'Basics',
    icon: 'shapes',
    of: [
      'icon',
      'status',
      'progress',
      'pill',
      'face',
      'record-name',
      'facts',
      'time',
      'value',
      'named-facts',
      'web-link',
      'markdown',
      'button',
      'joined',
      'either',
      'search',
      'text-box',
      'menu',
      'chip',
      'panel',
      'notice',
      'absent',
      'thumb',
      'website',
      'spots',
      'play-button',
      'time-bar',
      'loading',
      'coming',
    ],
  },
  {
    id: 'records',
    name: 'Records',
    icon: 'grid',
    of: [
      'card',
      'row',
      'table',
      'heading',
      'timeline',
      'event-line',
      'comment',
      'finding',
      'section',
      'shelf',
      'glance',
      'fold',
      'edge',
      'tabs',
      'room',
      'says',
    ],
  },
  { id: 'styles', name: 'Styles', icon: 'sliders', of: [] },
] as const;

const forgotten = pieces.filter(
  (piece) => !examples.has(piece) || !TABS.some(({ of }) => of.some((one) => one === piece)),
);

const useHash = () =>
  useSyncExternalStore(
    (changed) => {
      addEventListener('hashchange', changed);
      return () => removeEventListener('hashchange', changed);
    },
    () => location.hash.slice(1),
  );

export function LookDev() {
  const hash = useHash();
  useTitles();
  const tab = TABS.find(({ id }) => id === hash) ?? TABS[0];
  return (
    <>
      <Tabs
        label="Look dev"
        open={tab?.id}
        tabs={TABS.map(({ id, name, icon }) => ({ id, name, icon, href: `#${id}` }))}
      />
      {forgotten.length > 0 && (
        <p role="alert" className="mx-side mt-3 text-red">
          Without an example: {forgotten.join(', ')}
        </p>
      )}
      <main className="flex min-h-0 flex-1 flex-col">
        <Room key={tab?.id}>
          <div className="mx-auto max-w-reading">
            {tab?.id === 'styles' && <Styles />}
            {tab?.of
              .flatMap((piece) => examples.get(piece) ?? [])
              .map((topic) => (
                <Shown key={topic.name} {...topic} />
              ))}
          </div>
        </Room>
      </main>
      <Glance draw={drawCard} />
    </>
  );
}
