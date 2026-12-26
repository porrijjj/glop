/**
 * What the page shows before anything else while nobody has said who they are on this computer. From then on they are that
 * user in every project here. There is no account and no password.
 */
import { usePeople } from '#page/data/you.ts';
import { Says } from '#page/pieces/says.tsx';
import { UserForm } from './user-form.tsx';

const GO = 'Continue';
const TITLE = 'set-up';

export function SetUp() {
  const { data, error } = usePeople();
  if (error) return <Says>{error.message}</Says>;
  if (!data) return null;
  return (
    <main className="keeps-place min-h-0 flex-1 overflow-auto px-side pt-4 pb-6">
      <div className="mx-auto max-w-glance">
        <UserForm
          labelledBy={TITLE}
          people={data.people}
          // It starts with those who are there, so nobody is on a team twice by mistake
          ways={[
            { id: 'known', name: 'Existing user', go: GO },
            { id: 'own', name: 'New user', go: GO },
          ]}
        >
          <h1 id={TITLE} className="text-4 leading-1 font-2 tracking-snug">
            Set up your user
          </h1>
        </UserForm>
      </div>
    </main>
  );
}
