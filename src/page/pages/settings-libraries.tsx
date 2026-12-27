/** The libraries that extensions can be installed from. Adding one is trusting it, which only a command does. */
import { useLibraries, whyAll } from '#page/data/settings.ts';
import { Entries, Entry } from '#page/pieces/entry.tsx';
import { Section } from '#page/pieces/section.tsx';
import { Facts, RepoLink } from './facts.tsx';
import { Failed } from './updates.tsx';

const count = (all: readonly unknown[]) => (all.length === 1 ? '1 extension' : `${all.length} extensions`);

export function Libraries() {
  const { data, error } = useLibraries();
  const same = whyAll(data?.libraries ?? []);
  return (
    <Section title="Libraries" first>
      <div className="grid gap-4 text-2">
        <p className="text-soft">
          A library is a public repo with a list of extensions. Only add one from people you trust, with glopper
          add-library.
        </p>
        <Failed why={error?.message ?? data?.why} />
        <Failed why={same} />
        <Entries loading={!data && !error} icon="layers">
          {data?.libraries.map(({ id, name = id, repo, extensions, why }) => (
            <Entry
              key={id}
              name={name}
              quiet={
                <Facts all={[why === undefined ? count(extensions) : undefined, <RepoLink key="repo" repo={repo} />]} />
              }
              notice={<Failed why={same === undefined ? why : undefined} />}
            />
          ))}
        </Entries>
      </div>
    </Section>
  );
}
