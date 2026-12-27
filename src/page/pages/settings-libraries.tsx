/** The libraries that extensions can be installed from. Adding one is trusting it, which only a command does. */
import { useLibraries } from '#page/data/settings.ts';
import { Entry } from '#page/pieces/entry.tsx';
import { Loading } from '#page/pieces/loading.tsx';
import { Section } from '#page/pieces/section.tsx';
import { RepoLink } from './repo-link.tsx';
import { Failed } from './updates.tsx';

const count = (all: readonly unknown[]) => (all.length === 1 ? '1 extension' : `${all.length} extensions`);

export function Libraries() {
  const { data, error } = useLibraries();
  return (
    <Section title="Libraries" first>
      <div className="grid gap-4 text-2">
        <p className="text-soft">
          A library is a public repo with a list of extensions. Only add one from people you trust, with glopper
          add-library.
        </p>
        <Failed why={error?.message ?? data?.why} />
        <Loading loading={!data && !error} icon="layers">
          <ul>
            {data?.libraries.map(({ id, name = id, repo, extensions, why }) => (
              <Entry
                key={id}
                name={name}
                quiet={
                  <>
                    {why === undefined && `${count(extensions)} · `}
                    <RepoLink repo={repo} />
                  </>
                }
                notice={<Failed why={why} />}
              />
            ))}
          </ul>
        </Loading>
      </div>
    </Section>
  );
}
