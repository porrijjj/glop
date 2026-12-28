/** What Glopper looks like on this computer, and which one it is. */
import { useSettings } from '#page/data/settings.ts';
import { isTheme, type Theme } from '#page/data/theme.ts';
import { useNewGlopper } from '#page/data/updates.ts';
import { Either } from '#page/pieces/either.tsx';
import { Entries, Entry } from '#page/pieces/entry.tsx';
import { Section } from '#page/pieces/section.tsx';
import { QuickEmoji } from './settings-emoji.tsx';
import { Facts, WhatsNew } from './facts.tsx';
import { Failed, GLOPPER, UpdateGlopper } from './updates.tsx';

const THEMES: readonly { id: Theme; name: string }[] = [
  { id: 'system', name: 'System' },
  { id: 'light', name: 'Light' },
  { id: 'dark', name: 'Dark' },
];

export function General() {
  const { theme, version, change, failed } = useSettings();
  const { ready: update, failed: last } = useNewGlopper();
  return (
    <>
      <Section title="Theme" first>
        <div className="grid justify-items-start gap-3">
          <Either
            label="Theme"
            options={THEMES}
            picked={theme ?? ''}
            onPick={(id) => {
              if (isTheme(id)) change({ theme: id });
            }}
          />
          <Failed why={failed} />
        </div>
      </Section>
      <Section title="Quick reactions" first={false}>
        <QuickEmoji />
      </Section>
      <Section title="Glopper" first={false}>
        <Entries>
          <Entry
            name={`Version ${version ?? ''}`}
            quiet={
              update ? (
                <Facts all={[`Version ${update.version} available`, <WhatsNew key="new" repo={GLOPPER} />]} />
              ) : undefined
            }
            notice={<Failed why={(update ?? last)?.why} />}
          >
            {update && <UpdateGlopper />}
          </Entry>
        </Entries>
      </Section>
    </>
  );
}
