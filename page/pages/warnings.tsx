/** What somebody should know before anything else on the page. */
import { useLost } from '#page/data/connection.ts';
import { Icon } from '#page/pieces/icon.tsx';

export function Warnings({ notices }: { notices: readonly string[] }) {
  const lost = useLost();
  return (
    <>
      {lost && <NotRunning />}
      <Notices notices={notices} />
    </>
  );
}

const NotRunning = () => (
  <output className="mx-side mt-3 block flex-none text-amber">
    <Icon name="warning" className="mr-1" />
    glop isn’t running. What you see may be old, and this page goes on by itself once glop is back.
  </output>
);

function Notices({ notices }: { notices: readonly string[] }) {
  if (notices.length === 0) return null;
  return (
    <details className="mx-side mt-3 max-h-2/5 flex-none overflow-auto text-amber">
      <summary className="cursor-pointer">
        <Icon name="warning" className="mr-1" />
        {notices.length === 1 ? '1 warning' : `${notices.length} warnings`}
      </summary>
      <ul className="mt-2 ml-5 list-disc text-ink">
        {notices.map((notice) => (
          <li key={notice}>{notice}</li>
        ))}
      </ul>
    </details>
  );
}
