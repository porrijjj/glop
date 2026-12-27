/** The libraries that extensions can be installed from. Adding one is trusting it, which only a command does. */
import { useLibraries, whyAll } from '#page/data/settings.ts';
import { Entries, Entry, More } from '#page/pieces/entry.tsx';
import { Section } from '#page/pieces/section.tsx';
import { Facts } from './facts.tsx';
import { Failed } from './updates.tsx';

const count = (all: readonly unknown[]) => (all.length === 1 ? '1 extension' : `${all.length} extensions`);

export function Libraries() {
  const { data, error } = useLibraries();
  const same = whyAll(data?.libraries ?? []);
  return (
    <Section title="Libraries" first>
      <div className="grid gap-4 text-2">
        <p className="text-soft">
          A library is a public GitHub repo listing extensions. Only add libraries you trust, using glopper add-library.
        </p>
        <Failed why={error?.message ?? data?.why} />
        <Failed why={same} />
        <Entries loading={!data && !error} icon="layers">
          {data?.libraries.map(({ id, name = id, repo, extensions, why }) => (
            <Entry
              key={id}
              name={name}
              quiet={<Facts all={[why === undefined ? count(extensions) : undefined, name === id ? undefined : id]} />}
              notice={<Failed why={same === undefined ? why : undefined} />}
            >
              <More name={name} deeds={[{ name: 'Open repo', href: repo }]} />
            </Entry>
          ))}
        </Entries>
      </div>
    </Section>
  );
}
