/**
 * Asks once who somebody is, in the place of the box where they could write, since everything that is said is signed. An
 * agent says who it is by itself, so only people are asked.
 */
import { useProject } from '#page/data/project.ts';
import { useBeing } from '#page/data/you.ts';
import { Choose } from '#page/pieces/menu.tsx';

export function WhoAreYou() {
  const { users } = useProject().setup;
  const { be, sending, failed } = useBeing();
  const people = users.filter(({ userType }) => userType === 'person');
  if (people.length === 0) return null;
  return (
    <div className="grid gap-2">
      <div className="flex items-center justify-between gap-2" aria-busy={sending}>
        <span>Who are you?</span>
        <Choose name="Choose your name" options={people} picked={undefined} onPick={be} />
      </div>
      {failed !== undefined && (
        <p role="alert" className="text-2 text-red">
          {failed}
        </p>
      )}
    </div>
  );
}
